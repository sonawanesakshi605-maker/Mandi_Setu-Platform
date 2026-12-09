import express from 'express';
import { getMarketPrices, getPriceHistory } from '../services/marketService.js';
import { getNearbyMarkets } from '../services/mapsService.js';
import { compareMandiOptions } from '../utils/calculations.js';

export function createMarketsRouter(db) {
  const router = express.Router();

  router.get('/meta', (_req, res) => {
    const commodities = db.prepare('SELECT * FROM commodities ORDER BY name ASC').all();
    const markets = db.prepare('SELECT * FROM markets ORDER BY state ASC, name ASC').all();
    const states = [...new Set(markets.map((m) => m.state))];
    const districts = [...new Set(markets.map((m) => m.district))];
    res.json({ commodities, markets, states, districts });
  });

  router.get('/prices', async (req, res) => {
    try {
      const result = await getMarketPrices(db, req.query);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch market prices', message: err.message });
    }
  });

  router.get('/history', (req, res) => {
    const { commodity, market, days } = req.query;
    const history = getPriceHistory(db, { commodity, market, days });
    res.json({ history });
  });

  router.get('/nearby', async (req, res) => {
    try {
      const { lat, lon } = req.query;
      const nearby = await getNearbyMarkets(db, { lat, lon });
      res.json(nearby);
    } catch (err) {
      res.status(500).json({ error: 'Failed to compute nearby markets', message: err.message });
    }
  });

  router.post('/compare', async (req, res) => {
    try {
      const {
        commodity,
        quantityQuintal,
        grade = 'A',
        originLocation = '',
        destinationMandis = []
      } = req.body || {};

      if (!commodity || !quantityQuintal || Number(quantityQuintal) <= 0) {
        return res.status(400).json({ error: 'Commodity and positive quantityQuintal are required' });
      }

      const marketData = await getMarketPrices(db, { commodity, grade });
      const priceMap = new Map();
      for (const rec of marketData.records) {
        if (!priceMap.has(rec.market)) {
          priceMap.set(rec.market, rec);
        }
      }

      let inputs = destinationMandis;
      if (!Array.isArray(inputs) || inputs.length === 0) {
        inputs = marketData.records.slice(0, 4).map((rec, idx) => ({
          market: rec.market,
          transportationCost: 1200 + idx * 850,
          handlingCost: Math.round(Number(quantityQuintal) * 35),
          otherCosts: 250
        }));
      }

      const options = inputs
        .map((item) => {
          const rec = priceMap.get(item.market) || marketData.records.find((r) => r.market === item.market);
          if (!rec) return null;
          return {
            market: rec.market,
            state: rec.state,
            district: rec.district,
            commodity: rec.commodity,
            grade: rec.grade,
            unit: rec.unit,
            modalPrice: rec.modal_price,
            quantityQuintal: Number(quantityQuintal),
            transportationCost: Number(item.transportationCost) || 0,
            handlingCost: Number(item.handlingCost) || 0,
            otherCosts: Number(item.otherCosts) || 0,
            source: rec.source,
            dataMode: rec.data_mode,
            lastUpdated: rec.last_updated,
            priceDate: rec.price_date
          };
        })
        .filter(Boolean);

      if (options.length === 0) {
        return res.status(404).json({ error: 'No matching mandi price records found for comparison' });
      }

      const compared = compareMandiOptions(options);
      res.json({
        originLocation,
        commodity,
        quantityQuintal: Number(quantityQuintal),
        grade,
        disclaimer:
          'Calculated net realization is an estimate based on entered expenses and current mandi modal prices. It is not a guaranteed selling outcome.',
        results: compared
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}
