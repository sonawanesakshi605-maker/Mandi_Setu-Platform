import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Market Intelligence Service
 * Integrates with the official Government of India AGMARKNET API (data.gov.in).
 * - Resource ID: 9ef84268-d588-465a-a308-a864a43d0070
 * - Reads DATA_GOV_API_KEY from backend environment variables only.
 * - Circuit-breaker for HTTP 429: respects Retry-After header, stops repeated retries immediately.
 * - Exponential backoff ONLY for transient 5xx/network errors (never retries 429).
 * - Shared 5-minute server-side cache + persistent last-known-good AGMARKNET cache.
 * - Transparently falls back to stored Reference Dataset when AGMARKNET is rate-limited/unavailable
 *   and no cached live records exist (never marks fallback records as LIVE).
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LAST_GOOD_CACHE_PATH = path.join(__dirname, '../../data/agmarknet_last_good.json');

const AGMARKNET_RESOURCE_URL =
  'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';

const CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_429_COOLDOWN_MS = 120 * 1000;
const priceCache = new Map();
const inFlightRequests = new Map();
let rateLimitedUntil = 0;
let lastRateLimitMessage = '';

export function clearMarketPriceCache() {
  priceCache.clear();
  inFlightRequests.clear();
  rateLimitedUntil = 0;
  lastRateLimitMessage = '';
}

function redactUrl(url) {
  return url.replace(/api-key=[^&]+/i, 'api-key=***REDACTED***');
}

function parsePrice(val) {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function parseRetryAfterMs(headerVal) {
  if (!headerVal) return DEFAULT_429_COOLDOWN_MS;
  const seconds = Number(headerVal);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 15 * 60 * 1000);
  }
  const dateMs = Date.parse(headerVal);
  if (Number.isFinite(dateMs) && dateMs > Date.now()) {
    return Math.min(dateMs - Date.now(), 15 * 60 * 1000);
  }
  return DEFAULT_429_COOLDOWN_MS;
}

function saveLastGoodCache(key, payload) {
  try {
    fs.mkdirSync(path.dirname(LAST_GOOD_CACHE_PATH), { recursive: true });
    let store = {};
    if (fs.existsSync(LAST_GOOD_CACHE_PATH)) {
      store = JSON.parse(fs.readFileSync(LAST_GOOD_CACHE_PATH, 'utf-8'));
    }
    store[key] = payload;
    fs.writeFileSync(LAST_GOOD_CACHE_PATH, JSON.stringify(store));
  } catch {
    // ignore disk cache write errors
  }
}

function loadLastGoodCache(key) {
  try {
    if (!fs.existsSync(LAST_GOOD_CACHE_PATH)) return null;
    const store = JSON.parse(fs.readFileSync(LAST_GOOD_CACHE_PATH, 'utf-8'));
    return store[key] || store.__latest || null;
  } catch {
    return null;
  }
}

function filterRecordsLocally(records, { commodity, state, district, market, grade, variety, arrivalDate, search }) {
  let out = records;
  if (commodity) out = out.filter((r) => r.commodity.toLowerCase().includes(commodity.toLowerCase()));
  if (state) out = out.filter((r) => r.state.toLowerCase() === state.toLowerCase());
  if (district) out = out.filter((r) => r.district.toLowerCase() === district.toLowerCase());
  if (market) out = out.filter((r) => r.market.toLowerCase() === market.toLowerCase());
  if (grade) out = out.filter((r) => r.grade.toLowerCase() === grade.toLowerCase());
  if (variety) out = out.filter((r) => r.variety.toLowerCase() === variety.toLowerCase());
  if (arrivalDate) out = out.filter((r) => r.arrival_date === arrivalDate || r.price_date === arrivalDate);
  if (search) {
    const q = search.toLowerCase();
    out = out.filter(
      (r) =>
        r.commodity.toLowerCase().includes(q) ||
        r.market.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q)
    );
  }
  return out;
}

function queryStoredReferenceRecords(db, filters, pageLimit, pageOffset) {
  const { commodity, state, district, market, grade, variety, arrivalDate, search } = filters;
  let whereSql = ` WHERE 1=1`;
  const params = [];

  if (commodity) {
    whereSql += ` AND LOWER(c.name) = LOWER(?)`;
    params.push(commodity);
  }
  if (state) {
    whereSql += ` AND LOWER(m.state) = LOWER(?)`;
    params.push(state);
  }
  if (district) {
    whereSql += ` AND LOWER(m.district) = LOWER(?)`;
    params.push(district);
  }
  if (market) {
    whereSql += ` AND LOWER(m.name) = LOWER(?)`;
    params.push(market);
  }
  if (grade) {
    whereSql += ` AND LOWER(mp.grade) = LOWER(?)`;
    params.push(grade);
  }
  if (variety) {
    whereSql += ` AND LOWER(mp.variety) = LOWER(?)`;
    params.push(variety);
  }
  if (arrivalDate) {
    whereSql += ` AND mp.price_date = ?`;
    params.push(arrivalDate);
  }
  if (search) {
    whereSql += ` AND (LOWER(c.name) LIKE LOWER(?) OR LOWER(m.name) LIKE LOWER(?) OR LOWER(m.district) LIKE LOWER(?))`;
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total FROM market_prices mp
       JOIN commodities c ON c.id = mp.commodity_id
       JOIN markets m ON m.id = mp.market_id
       ${whereSql}`
    )
    .get(...params);

  const records = db
    .prepare(
      `SELECT
        mp.id,
        c.name AS commodity,
        c.name_hi AS commodity_hi,
        c.name_mr AS commodity_mr,
        c.category,
        m.name AS market,
        m.state,
        m.district,
        mp.variety,
        mp.grade,
        mp.min_price,
        mp.max_price,
        mp.modal_price,
        mp.unit,
        mp.currency,
        'Stored Reference Dataset (Not Live)' AS source,
        'fallback' AS data_mode,
        mp.price_date AS arrival_date,
        mp.price_date,
        mp.last_updated
      FROM market_prices mp
      JOIN commodities c ON c.id = mp.commodity_id
      JOIN markets m ON m.id = mp.market_id
      ${whereSql}
      ORDER BY mp.modal_price DESC
      LIMIT ? OFFSET ?`
    )
    .all(...params, pageLimit, pageOffset);

  return { total: countRow?.total || records.length, records };
}

async function fetchWithTransientRetry(url, { timeoutMs = 8000, retries = 1 } = {}) {
  let lastError;
  const safeUrl = redactUrl(url);

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      console.log(`[AGMARKNET] GET ${safeUrl} -> HTTP ${response.status} (attempt ${attempt + 1})`);

      // NEVER retry HTTP 429 — immediately respect rate limit
      if (response.status === 429) {
        return response;
      }
      if (response.status >= 500 && attempt < retries) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timeout);
      lastError = err;
      console.error(`[AGMARKNET] GET ${safeUrl} failed (attempt ${attempt + 1}): ${err.message}`);
      if (attempt < retries) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  throw lastError;
}

export async function getMarketPrices(db, filters = {}) {
  const {
    commodity,
    state,
    district,
    market,
    grade,
    variety,
    arrivalDate,
    search,
    forceRefresh,
    limit = 10,
    offset = 0
  } = filters;

  const pageLimit = Math.min(Math.max(Number(limit) || 10, 1), 100);
  const pageOffset = Math.max(Number(offset) || 0, 0);
  const apiKey = process.env.DATA_GOV_API_KEY?.trim();
  const cacheKey = JSON.stringify({
    commodity,
    state,
    district,
    market,
    grade,
    variety,
    arrivalDate,
    search,
    pageLimit,
    pageOffset
  });

  // 1. Serve from 5-minute shared cache unless forceRefresh
  if (apiKey && forceRefresh !== 'true' && forceRefresh !== true) {
    const cached = priceCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return { ...cached.payload, cached: true };
    }
    // Also try filtering from shared __all__ live cache before hitting AGMARKNET again
    const sharedAll = priceCache.get('__all__');
    if (sharedAll && Date.now() - sharedAll.cachedAt < CACHE_TTL_MS) {
      const matched = filterRecordsLocally(sharedAll.payload.records, filters);
      if (matched.length > 0) {
        return {
          ...sharedAll.payload,
          cached: true,
          total: matched.length,
          records: matched.slice(pageOffset, pageOffset + pageLimit)
        };
      }
    }
  }

  // 2. If in HTTP 429 cooldown window, do NOT call AGMARKNET at all
  if (apiKey && Date.now() < rateLimitedUntil) {
    const retryAfterSeconds = Math.max(1, Math.ceil((rateLimitedUntil - Date.now()) / 1000));
    const lastGood =
      priceCache.get(cacheKey)?.payload ||
      (process.env.NODE_ENV !== 'test' ? loadLastGoodCache(cacheKey) : null);

    if (lastGood && Array.isArray(lastGood.records) && lastGood.records.length > 0) {
      return {
        ...lastGood,
        cached: true,
        rateLimited: true,
        retryAfterSeconds,
        connectionStatus: 'rate_limited',
        staleNotice: `${lastRateLimitMessage} Next retry allowed in ${retryAfterSeconds}s.`
      };
    }

    const ref = queryStoredReferenceRecords(db, filters, pageLimit, pageOffset);
    return {
      dataMode: 'fallback',
      isLive: false,
      liveStatus: 'FALLBACK_MODE',
      connectionStatus: 'rate_limited',
      rateLimited: true,
      retryAfterSeconds,
      cached: false,
      sourceLabel: 'Stored Reference Dataset (AGMARKNET Rate Limit Cooldown)',
      lastUpdated: ref.records[0]?.last_updated || new Date().toISOString(),
      fallbackReason: `${lastRateLimitMessage} Next retry allowed in ${retryAfterSeconds}s.`,
      total: ref.total,
      limit: pageLimit,
      offset: pageOffset,
      hasMore: pageOffset + ref.records.length < ref.total,
      records: ref.records
    };
  }

  // 3. If API key is unconfigured, return stored reference records honestly
  if (!apiKey) {
    const ref = queryStoredReferenceRecords(db, filters, pageLimit, pageOffset);
    return {
      dataMode: 'fallback',
      isLive: false,
      liveStatus: 'FALLBACK_MODE',
      connectionStatus: 'unconfigured',
      cached: false,
      sourceLabel: 'Stored Reference Dataset (DATA_GOV_API_KEY not configured)',
      lastUpdated: ref.records[0]?.last_updated || new Date().toISOString(),
      fallbackReason: 'DATA_GOV_API_KEY is not configured in backend/.env',
      total: ref.total,
      limit: pageLimit,
      offset: pageOffset,
      hasMore: pageOffset + ref.records.length < ref.total,
      records: ref.records
    };
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const execPromise = (async () => {
    const params = new URLSearchParams({
      'api-key': apiKey,
      format: 'json',
      limit: String(pageLimit),
      offset: String(pageOffset)
    });
    if (commodity) params.set('filters[commodity]', commodity);
    if (state) params.set('filters[state]', state);
    if (district) params.set('filters[district]', district);
    if (market) params.set('filters[market]', market);
    if (arrivalDate) params.set('filters[arrival_date]', arrivalDate);

    const requestUrl = `${AGMARKNET_RESOURCE_URL}?${params.toString()}`;

    try {
      const response = await fetchWithTransientRetry(requestUrl, { timeoutMs: 8000, retries: 1 });

      if (response.status === 429) {
        const cooldownMs = parseRetryAfterMs(response.headers?.get?.('retry-after'));
        rateLimitedUntil = Date.now() + cooldownMs;
        const retryAfterSeconds = Math.ceil(cooldownMs / 1000);
        lastRateLimitMessage = 'AGMARKNET API quota/rate limit reached (HTTP 429).';
        throw Object.assign(new Error(lastRateLimitMessage), {
          connectionStatus: 'rate_limited',
          retryAfterSeconds
        });
      }

      if (response.status === 401 || response.status === 403) {
        throw Object.assign(
          new Error(`Invalid or unauthorized DATA_GOV_API_KEY (HTTP ${response.status})`),
          { connectionStatus: 'invalid_key' }
        );
      }

      if (!response.ok) {
        throw Object.assign(new Error(`AGMARKNET API responded with HTTP ${response.status}`), {
          connectionStatus: 'error'
        });
      }

      const json = await response.json();
      const rawRecords = Array.isArray(json?.records) ? json.records : [];
      const total = Number(json?.total) || rawRecords.length;
      const verifiedTimestamp = json?.updated_date || new Date().toISOString();

      let records = rawRecords
        .map((r, idx) => {
          const minP = parsePrice(r.min_price);
          const maxP = parsePrice(r.max_price);
          const modalP = parsePrice(r.modal_price);
          if (!r.commodity || !r.market || modalP === null || modalP <= 0) {
            return null;
          }
          return {
            id: `agmarknet-${pageOffset + idx}-${r.market}-${r.commodity}`,
            commodity: String(r.commodity).trim(),
            market: String(r.market).trim(),
            district: String(r.district || '').trim(),
            state: String(r.state || '').trim(),
            variety: String(r.variety || 'FAQ').trim(),
            grade: String(r.grade || 'FAQ').trim(),
            min_price: minP ?? modalP,
            max_price: maxP ?? modalP,
            modal_price: modalP,
            unit: 'Quintal',
            currency: 'INR',
            source: 'AGMARKNET (data.gov.in)',
            data_mode: 'live',
            arrival_date: r.arrival_date || verifiedTimestamp.slice(0, 10),
            price_date: r.arrival_date || verifiedTimestamp.slice(0, 10),
            last_updated: verifiedTimestamp
          };
        })
        .filter(Boolean);

      if (grade) records = records.filter((r) => r.grade.toLowerCase() === grade.toLowerCase());
      if (variety) records = records.filter((r) => r.variety.toLowerCase() === variety.toLowerCase());
      if (search) {
        const q = search.toLowerCase();
        records = records.filter(
          (r) =>
            r.commodity.toLowerCase().includes(q) ||
            r.market.toLowerCase().includes(q) ||
            r.district.toLowerCase().includes(q)
        );
      }

      console.log(`[AGMARKNET] Verified records count: ${records.length} (total: ${total})`);

      const livePayload = {
        dataMode: 'live',
        isLive: true,
        liveStatus: 'LIVE_CONNECTED',
        connectionStatus: 'connected',
        cached: false,
        sourceLabel: 'AGMARKNET Official Open Data API (data.gov.in)',
        lastUpdated: verifiedTimestamp,
        total,
        limit: pageLimit,
        offset: pageOffset,
        hasMore: pageOffset + records.length < total,
        records
      };

      priceCache.set(cacheKey, { cachedAt: Date.now(), payload: livePayload });
      if (!commodity && !state && !district && !market && pageOffset === 0) {
        priceCache.set('__all__', { cachedAt: Date.now(), payload: livePayload });
      }
      if (records.length > 0 && process.env.NODE_ENV !== 'test') {
        saveLastGoodCache(cacheKey, livePayload);
        saveLastGoodCache('__latest', livePayload);
      }
      return livePayload;
    } catch (err) {
      console.error(`[AGMARKNET] Error: ${err.message}`);
      const lastGood =
        priceCache.get(cacheKey)?.payload ||
        (process.env.NODE_ENV !== 'test' ? loadLastGoodCache(cacheKey) : null);

      if (lastGood && Array.isArray(lastGood.records) && lastGood.records.length > 0) {
        return {
          ...lastGood,
          cached: true,
          rateLimited: err.connectionStatus === 'rate_limited',
          retryAfterSeconds: err.retryAfterSeconds,
          connectionStatus: err.connectionStatus || 'cached',
          staleNotice: `Showing last verified AGMARKNET records (${err.message})`
        };
      }

      const ref = queryStoredReferenceRecords(db, filters, pageLimit, pageOffset);
      return {
        dataMode: 'fallback',
        isLive: false,
        liveStatus: err.connectionStatus === 'rate_limited' ? 'FALLBACK_MODE' : 'API_ERROR',
        connectionStatus: err.connectionStatus || 'error',
        rateLimited: err.connectionStatus === 'rate_limited',
        retryAfterSeconds: err.retryAfterSeconds,
        cached: false,
        sourceLabel: 'Stored Reference Dataset (AGMARKNET Unavailable)',
        lastUpdated: ref.records[0]?.last_updated || new Date().toISOString(),
        fallbackReason: err.message,
        total: ref.total,
        limit: pageLimit,
        offset: pageOffset,
        hasMore: pageOffset + ref.records.length < ref.total,
        records: ref.records
      };
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, execPromise);
  return execPromise;
}

export function getPriceHistory(db, { commodity, market, days = 14 }) {
  let sql = `
    SELECT
      ph.price_date,
      ph.modal_price,
      ph.min_price,
      ph.max_price,
      'Historical Price Trend' AS source,
      c.name AS commodity,
      m.name AS market
    FROM price_history ph
    JOIN commodities c ON c.id = ph.commodity_id
    JOIN markets m ON m.id = ph.market_id
    WHERE 1=1
  `;
  const params = [];
  if (commodity) {
    sql += ` AND LOWER(c.name) = LOWER(?)`;
    params.push(commodity);
  }
  if (market) {
    sql += ` AND LOWER(m.name) = LOWER(?)`;
    params.push(market);
  }
  sql += ` ORDER BY ph.price_date ASC LIMIT ?`;
  params.push(Math.min(Math.max(Number(days) || 14, 1), 90));

  return db.prepare(sql).all(...params);
}
