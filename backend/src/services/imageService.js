/**
 * Real-Time Agricultural Image Service
 * Priority:
 * 1. Unsplash API (when UNSPLASH_ACCESS_KEY is configured)
 * 2. Pexels API (when PEXELS_API_KEY is configured)
 * 3. Wikimedia Commons Public API (primary & secondary simplified query)
 * 4. Local crop image asset (/images/crops/<crop>.svg) — never returns "Image Unavailable"
 */

const CACHE_TTL_MS = 30 * 60 * 1000;
const imageCache = new Map();

const LOCAL_CROP_KEYS = new Set([
  'onion',
  'tomato',
  'potato',
  'wheat',
  'rice',
  'soybean',
  'cotton',
  'maize',
  'grapes',
  'pomegranate',
  'banana',
  'chilli'
]);

const QUERY_HINTS = {
  onion: ['Red onion', 'Onion'],
  tomato: ['Tomatoes', 'Tomato'],
  potato: ['Potatoes', 'Potato'],
  wheat: ['Wheat field', 'Wheat'],
  rice: ['Rice paddy', 'Rice'],
  soybean: ['Soybean', 'Soybeans'],
  cotton: ['Cotton plant', 'Cotton'],
  maize: ['Maize', 'Corn'],
  grapes: ['Grapes', 'Grape'],
  pomegranate: ['Pomegranate', 'Pomegranates'],
  banana: ['Bananas', 'Banana'],
  chilli: ['Chili pepper', 'Chilli'],
  'hero-farm': ['Indian farmer field', 'Agriculture India'],
  'mandi-market': ['Vegetable market India', 'Produce market'],
  'smart-farming': ['Agriculture technology', 'Precision agriculture'],
  'govt-schemes': ['Green crop field', 'Irrigation agriculture']
};

export function clearImageCache() {
  imageCache.clear();
}

export function getLocalCropAsset(rawQuery) {
  const q = String(rawQuery || '').toLowerCase();
  for (const key of LOCAL_CROP_KEYS) {
    if (q.includes(key)) {
      return `/images/crops/${key}.svg`;
    }
  }
  if (q.includes('paddy')) return '/images/crops/rice.svg';
  if (q.includes('corn')) return '/images/crops/maize.svg';
  if (q.includes('chili')) return '/images/crops/chilli.svg';
  return '/images/crops/default-crop.svg';
}

async function fetchFromWikimedia(searchTerm) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
    searchTerm
  )}&gsrlimit=5&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json&origin=*`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const res = await fetch(url, {
    signal: controller.signal,
    headers: { 'User-Agent': 'MandiSetu-AgriTech/1.0 (https://github.com/mandisetu)' }
  });
  clearTimeout(timeout);

  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    const imgUrl = info?.thumburl || info?.url;
    const mime = info?.mime || '';
    if (imgUrl && (mime.startsWith('image/jpeg') || mime.startsWith('image/png') || mime.startsWith('image/webp'))) {
      return {
        url: imgUrl,
        source: 'Wikimedia Commons',
        isLiveImage: true,
        fetchedAt: new Date().toISOString()
      };
    }
  }
  return null;
}

async function fetchFromUnsplash(searchTerm) {
  const key = process.env.UNSPLASH_ACCESS_KEY?.trim();
  if (!key) return null;

  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
    searchTerm
  )}&per_page=1&orientation=landscape`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const res = await fetch(url, {
    signal: controller.signal,
    headers: { Authorization: `Client-ID ${key}` }
  });
  clearTimeout(timeout);
  if (!res.ok) return null;
  const data = await res.json();
  const photo = data?.results?.[0];
  if (!photo?.urls?.small) return null;
  return {
    url: photo.urls.small,
    source: `Unsplash (${photo.user?.name || 'Verified'})`,
    isLiveImage: true,
    fetchedAt: new Date().toISOString()
  };
}

async function fetchFromPexels(searchTerm) {
  const key = process.env.PEXELS_API_KEY?.trim();
  if (!key) return null;

  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(searchTerm)}&per_page=1`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const res = await fetch(url, {
    signal: controller.signal,
    headers: { Authorization: key }
  });
  clearTimeout(timeout);
  if (!res.ok) return null;
  const data = await res.json();
  const photo = data?.photos?.[0];
  if (!photo?.src?.medium) return null;
  return {
    url: photo.src.medium,
    source: `Pexels (${photo.photographer || 'Verified'})`,
    isLiveImage: true,
    fetchedAt: new Date().toISOString()
  };
}

export async function resolveAgriImage(rawQuery) {
  const key = String(rawQuery || 'agriculture').trim().toLowerCase();
  const localFallbackUrl = getLocalCropAsset(key);

  const cached = imageCache.get(key);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return { ...cached.payload, cached: true };
  }

  const hints = QUERY_HINTS[key] || [String(rawQuery || 'agriculture').trim(), 'agriculture crop'];

  try {
    const result =
      (await fetchFromUnsplash(hints[0])) ||
      (await fetchFromPexels(hints[0])) ||
      (await fetchFromWikimedia(hints[0])) ||
      (hints[1] ? await fetchFromWikimedia(hints[1]) : null);

    if (result) {
      const payload = {
        query: rawQuery,
        localFallbackUrl,
        cached: false,
        ...result
      };
      imageCache.set(key, { cachedAt: Date.now(), payload });
      return payload;
    }
  } catch {
    // Fall through cleanly to local crop asset
  }

  return {
    query: rawQuery,
    url: localFallbackUrl,
    localFallbackUrl,
    source: 'MANDISETU Crop Library',
    isLiveImage: false,
    cached: false,
    fetchedAt: new Date().toISOString()
  };
}
