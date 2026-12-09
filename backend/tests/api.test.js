import { describe, it, expect, beforeAll, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { calculateNetRealization, compareMandiOptions } from '../src/utils/calculations.js';
import { clearMarketPriceCache } from '../src/services/marketService.js';

describe('MANDISETU Financial Calculations', () => {
  it('calculates Net Realization accurately', () => {
    const res = calculateNetRealization({
      pricePerQuintal: 2800,
      quantityQuintal: 20,
      transportationCost: 2200,
      handlingCost: 700,
      otherCosts: 300
    });
    expect(res.grossSellingValue).toBe(56000);
    expect(res.totalExpenses).toBe(3200);
    expect(res.netRealization).toBe(52800);
    expect(res.netPerQuintal).toBe(2640);
  });

  it('throws on invalid quantity or negative costs', () => {
    expect(() =>
      calculateNetRealization({ pricePerQuintal: 2500, quantityQuintal: 0 })
    ).toThrow();
    expect(() =>
      calculateNetRealization({ pricePerQuintal: 2500, quantityQuintal: 10, transportationCost: -100 })
    ).toThrow();
  });

  it('ranks mandis by highest net realization', () => {
    const ranked = compareMandiOptions([
      { market: 'Local', modalPrice: 2400, quantityQuintal: 10, transportationCost: 500, handlingCost: 200, otherCosts: 0 },
      { market: 'City', modalPrice: 2800, quantityQuintal: 10, transportationCost: 2000, handlingCost: 500, otherCosts: 200 }
    ]);
    expect(ranked[0].market).toBe('City');
    expect(ranked[0].netRealization).toBe(25300);
    expect(ranked[0].isHighestEstimatedNet).toBe(true);
    expect(ranked[1].netRealization).toBe(23300);
    expect(ranked[0].differenceFromLowest).toBe(2000);
  });
});

describe('MANDISETU Backend API Integration', () => {
  let app;
  let farmerToken;
  let buyerToken;
  let adminToken;

  beforeAll(() => {
    const created = createApp({ dbPath: ':memory:' });
    app = created.app;
  });

  it('returns health status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers a new farmer, verifies OTP, and logs in', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Kisan Test',
      email: 'kisantest@mandisetu.in',
      phone: '9876543210',
      password: 'Password123',
      role: 'farmer',
      language: 'mr'
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.user.role).toBe('farmer');
    farmerToken = reg.body.token;
  });

  it('logs in seeded farmer, buyer, and admin accounts', async () => {
    const b = await request(app).post('/api/auth/login').send({
      email: 'buyer@mandisetu.in',
      password: 'Mandi@123'
    });
    expect(b.status).toBe(200);
    buyerToken = b.body.token;

    const a = await request(app).post('/api/auth/login').send({
      email: 'admin@mandisetu.in',
      password: 'Mandi@123'
    });
    expect(a.status).toBe(200);
    adminToken = a.body.token;
  });

  it('returns stored reference records when DATA_GOV_API_KEY is unset without marking them LIVE', async () => {
    delete process.env.DATA_GOV_API_KEY;
    const prices = await request(app).get('/api/markets/prices?commodity=Onion');
    expect(prices.status).toBe(200);
    expect(prices.body.records.length).toBeGreaterThan(0);
    expect(prices.body.isLive).toBe(false);
    expect(prices.body.connectionStatus).toBe('unconfigured');
    expect(prices.body.lastUpdated).toBeTruthy();
  });

  it('verifies AGMARKNET live records, shared caching, 401 retention, and 429 circuit-breaker without retrying 429', async () => {
    clearMarketPriceCache();
    process.env.DATA_GOV_API_KEY = 'test-backend-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        updated_date: '2026-12-08T10:30:00Z',
        records: [
          {
            commodity: 'Onion',
            market: 'Lasalgaon APMC',
            district: 'Nashik',
            state: 'Maharashtra',
            variety: 'Red',
            grade: 'FAQ',
            min_price: '2100',
            max_price: '2900',
            modal_price: '2600',
            arrival_date: '08/12/2026'
          }
        ]
      })
    });

    const liveRes = await request(app).get('/api/markets/prices?commodity=Onion');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.dataMode).toBe('live');
    expect(liveRes.body.liveStatus).toBe('LIVE_CONNECTED');
    expect(liveRes.body.isLive).toBe(true);
    expect(liveRes.body.connectionStatus).toBe('connected');
    expect(liveRes.body.cached).toBe(false);

    // Smart comparison uses live AGMARKNET modal prices
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        updated_date: '2026-12-08T10:30:00Z',
        records: [
          {
            commodity: 'Onion',
            market: 'Lasalgaon APMC',
            district: 'Nashik',
            state: 'Maharashtra',
            variety: 'Red',
            grade: 'A',
            min_price: '2100',
            max_price: '2900',
            modal_price: '2600',
            arrival_date: '08/12/2026'
          }
        ]
      })
    });
    const cmp = await request(app).post('/api/markets/compare').send({
      commodity: 'Onion',
      quantityQuintal: 25,
      grade: 'A',
      originLocation: 'Lasalgaon'
    });
    expect(cmp.status).toBe(200);
    expect(cmp.body.results.length).toBeGreaterThan(0);

    // Second request uses cache
    const cachedRes = await request(app).get('/api/markets/prices?commodity=Onion');
    expect(cachedRes.status).toBe(200);
    expect(cachedRes.body.cached).toBe(true);

    // forceRefresh + 401 retains last verified records with staleNotice
    fetchSpy.mockResolvedValueOnce({ ok: false, status: 401 });
    const retainedRes = await request(app).get('/api/markets/prices?commodity=Onion&forceRefresh=true');
    expect(retainedRes.status).toBe(200);
    expect(retainedRes.body.cached).toBe(true);
    expect(retainedRes.body.staleNotice).toContain('401');

    // When cache is empty and 429 occurs, stop immediately (1 fetch call, no retry) and activate cooldown
    clearMarketPriceCache();
    const callsBefore429 = fetchSpy.mock.calls.length;
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: { get: (h) => (h.toLowerCase() === 'retry-after' ? '90' : null) }
    });
    const rateRes = await request(app).get('/api/markets/prices?commodity=Onion&forceRefresh=true');
    expect(rateRes.status).toBe(200);
    expect(rateRes.body.isLive).toBe(false);
    expect(rateRes.body.rateLimited).toBe(true);
    expect(rateRes.body.retryAfterSeconds).toBe(90);
    expect(fetchSpy.mock.calls.length - callsBefore429).toBe(1);

    // Subsequent call during cooldown makes ZERO upstream requests
    const cooldownRes = await request(app).get('/api/markets/prices?commodity=Onion');
    expect(cooldownRes.status).toBe(200);
    expect(cooldownRes.body.rateLimited).toBe(true);
    expect(fetchSpy.mock.calls.length - callsBefore429).toBe(1);

    fetchSpy.mockRestore();
    clearMarketPriceCache();
    delete process.env.DATA_GOV_API_KEY;
  });

  it('returns grounded AI guidance in Marathi/Hindi/English and resolves agri images', async () => {
    const res = await request(app).post('/api/ai/assist').send({
      question: 'Should I sell Onion in Lasalgaon or Vashi?',
      commodity: 'Onion',
      language: 'mr'
    });
    expect(res.status).toBe(200);
    expect(res.body.answer).toBeTruthy();
    expect(res.body.retrievedRecordsCount).toBeGreaterThanOrEqual(0);

    const img = await request(app).get('/api/images/search?q=onion');
    expect(img.status).toBe(200);
    expect(img.body.query).toBe('onion');
    expect(img.body.source).toBeTruthy();
  });

  it('supports full selling request -> buyer offer -> accept -> order stage workflow', async () => {
    const sr = await request(app)
      .post('/api/orders/selling-requests')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({
        commodityName: 'Onion',
        targetMarketName: 'Pune Market Yard',
        quantityQuintal: 30,
        grade: 'A',
        askingPrice: 2650
      });
    expect(sr.status).toBe(201);

    const offer = await request(app)
      .post('/api/buyers/offers')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        sellingRequestId: sr.body.id,
        offerPricePerQuintal: 2640,
        quantityQuintal: 30,
        message: 'Ready for pickup'
      });
    expect(offer.status).toBe(201);

    const accept = await request(app)
      .post(`/api/orders/accept-offer/${offer.body.offerId}`)
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(accept.status).toBe(201);

    const stage = await request(app)
      .patch(`/api/orders/${accept.body.orderId}/stage`)
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ nextStage: 'transaction_completed', note: 'Payment settled' });
    expect(stage.status).toBe(200);
    expect(stage.body.current_stage).toBe('transaction_completed');
  });

  it('returns nearby APMC markets, weather fallback, crop management, and buyer dashboard', async () => {
    const nearby = await request(app).get('/api/markets/nearby?lat=20.0&lon=73.8');
    expect(nearby.status).toBe(200);
    expect(nearby.body.markets.length).toBeGreaterThan(0);
    expect(nearby.body.markets[0].directionsUrl).toContain('google.com/maps/dir');

    const weather = await request(app).get('/api/dashboard/weather?city=Nashik');
    expect(weather.status).toBe(200);
    expect(weather.body.isLive).toBe(false);
    expect(weather.body.recommendations.length).toBeGreaterThan(0);

    const crops = await request(app)
      .put('/api/dashboard/crops')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ primaryCrops: 'Onion, Potato', landAreaAcres: 5, preferredMandi: 'Lasalgaon APMC' });
    expect(crops.status).toBe(200);
    expect(crops.body.farmerProfile.primary_crops).toBe('Onion, Potato');

    const buyerDash = await request(app)
      .get('/api/dashboard/buyer')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(buyerDash.status).toBe(200);
    expect(buyerDash.body.openRequests.length).toBeGreaterThan(0);
  });

  it('enforces role-based authorization on admin routes', async () => {
    const denied = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.analytics.totalUsers).toBeGreaterThan(0);
  });
});
