import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getMarketPrices, getPriceHistory } from '../services/marketService.js';
import { getLocationWeather } from '../services/weatherService.js';

export function createDashboardRouter(db) {
  const router = express.Router();

  router.get('/farmer', authenticateToken, async (req, res) => {
    try {
      const user = db.prepare('SELECT id, name, district, state, language FROM users WHERE id = ?').get(req.user.id);
      const prices = await getMarketPrices(db, {});
      const history = getPriceHistory(db, { commodity: 'Onion', days: 14 });

      const activeRequests = db
        .prepare(
          `SELECT sr.*, c.name AS commodity_name, m.name AS market_name
           FROM selling_requests sr
           JOIN commodities c ON c.id = sr.commodity_id
           LEFT JOIN markets m ON m.id = sr.target_market_id
           WHERE sr.farmer_user_id = ?
           ORDER BY sr.created_at DESC LIMIT 5`
        )
        .all(req.user.id);

      const fpoOpportunities = db
        .prepare(
          `SELECT fg.*, COALESCE(SUM(fm.contributed_quantity_quintal), 0) AS total_contributed, COUNT(fm.id) AS member_count
           FROM fpo_groups fg
           LEFT JOIN fpo_members fm ON fm.fpo_id = fg.id
           GROUP BY fg.id
           ORDER BY fg.created_at DESC LIMIT 4`
        )
        .all();

      const recentTransactions = db
        .prepare(
          `SELECT t.*, o.commodity_name, o.quantity_quintal
           FROM transactions t
           JOIN orders o ON o.id = t.order_id
           WHERE t.payee_user_id = ? OR t.payer_user_id = ?
           ORDER BY t.created_at DESC LIMIT 5`
        )
        .all(req.user.id, req.user.id);

      const notifications = db
        .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8')
        .all(req.user.id);

      const weather = await getLocationWeather({ city: user?.district || 'Nashik' });
      const farmerProfile = db.prepare('SELECT * FROM farmer_profiles WHERE user_id = ?').get(req.user.id);

      res.json({
        user,
        farmerProfile: farmerProfile || null,
        dataMode: prices.dataMode,
        isLive: prices.isLive,
        sourceLabel: prices.sourceLabel,
        lastUpdated: prices.lastUpdated,
        fallbackReason: prices.fallbackReason,
        topPrices: prices.records.slice(0, 6),
        priceTrend: history,
        activeRequests,
        fpoOpportunities,
        recentTransactions,
        notifications,
        weather
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load dashboard', message: err.message });
    }
  });

  router.get('/weather', async (req, res) => {
    const { lat, lon, city } = req.query;
    const weather = await getLocationWeather({ lat, lon, city: city || 'Nashik' });
    res.json(weather);
  });

  router.put('/crops', authenticateToken, (req, res) => {
    const { landAreaAcres, primaryCrops, preferredMandi } = req.body || {};
    const existing = db.prepare('SELECT id FROM farmer_profiles WHERE user_id = ?').get(req.user.id);
    if (existing) {
      db.prepare(
        `UPDATE farmer_profiles
         SET land_area_acres = COALESCE(?, land_area_acres),
             primary_crops = COALESCE(?, primary_crops),
             preferred_mandi = COALESCE(?, preferred_mandi)
         WHERE user_id = ?`
      ).run(
        landAreaAcres !== undefined ? Number(landAreaAcres) : null,
        primaryCrops !== undefined ? String(primaryCrops) : null,
        preferredMandi !== undefined ? String(preferredMandi) : null,
        req.user.id
      );
    } else {
      db.prepare(
        `INSERT INTO farmer_profiles (user_id, land_area_acres, primary_crops, preferred_mandi) VALUES (?, ?, ?, ?)`
      ).run(req.user.id, Number(landAreaAcres) || 0, primaryCrops || '', preferredMandi || '');
    }
    const updated = db.prepare('SELECT * FROM farmer_profiles WHERE user_id = ?').get(req.user.id);
    res.json({ farmerProfile: updated });
  });

  router.get('/buyer', authenticateToken, (req, res) => {
    const buyerProfile = db.prepare('SELECT * FROM buyer_profiles WHERE user_id = ?').get(req.user.id);
    const openRequests = db
      .prepare(
        `SELECT sr.*, c.name AS commodity_name, u.name AS farmer_name, u.district
         FROM selling_requests sr
         JOIN commodities c ON c.id = sr.commodity_id
         JOIN users u ON u.id = sr.farmer_user_id
         ORDER BY sr.created_at DESC LIMIT 10`
      )
      .all();
    const myOffers = db
      .prepare(
        `SELECT bo.*, sr.quantity_quintal AS requested_qty, c.name AS commodity_name
         FROM buyer_offers bo
         JOIN selling_requests sr ON sr.id = bo.selling_request_id
         JOIN commodities c ON c.id = sr.commodity_id
         WHERE bo.buyer_user_id = ?
         ORDER BY bo.created_at DESC`
      )
      .all(req.user.id);
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8')
      .all(req.user.id);

    res.json({ buyerProfile: buyerProfile || null, openRequests, myOffers, notifications });
  });

  router.post('/notifications/:id/read', authenticateToken, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ ok: true });
  });

  return router;
}
