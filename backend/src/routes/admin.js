import express from 'express';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { logAudit } from '../db/database.js';
import { broadcastEvent } from '../services/realtimeService.js';

export function createAdminRouter(db) {
  const router = express.Router();

  router.use(authenticateToken, requireRole('admin'));

  router.get('/overview', (_req, res) => {
    const users = db
      .prepare('SELECT id, name, email, phone, role, state, district, is_verified, created_at FROM users ORDER BY created_at DESC')
      .all();

    const buyers = db
      .prepare(
        `SELECT bp.*, u.name AS contact_name, u.email, u.phone
         FROM buyer_profiles bp
         JOIN users u ON u.id = bp.user_id
         ORDER BY bp.created_at DESC`
      )
      .all();

    const fpos = db
      .prepare(
        `SELECT fg.*, u.name AS lead_name, COUNT(fm.id) AS member_count, COALESCE(SUM(fm.contributed_quantity_quintal), 0) AS total_quantity
         FROM fpo_groups fg
         JOIN users u ON u.id = fg.lead_user_id
         LEFT JOIN fpo_members fm ON fm.fpo_id = fg.id
         GROUP BY fg.id`
      )
      .all();

    const transactions = db
      .prepare(
        `SELECT t.*, o.commodity_name, o.quantity_quintal, s.name AS seller_name, b.name AS buyer_name
         FROM transactions t
         JOIN orders o ON o.id = t.order_id
         JOIN users s ON s.id = t.payee_user_id
         JOIN users b ON b.id = t.payer_user_id
         ORDER BY t.created_at DESC`
      )
      .all();

    const issues = db
      .prepare(
        `SELECT ri.*, u.name AS reporter_name
         FROM reported_issues ri
         LEFT JOIN users u ON u.id = ri.reporter_user_id
         ORDER BY ri.created_at DESC`
      )
      .all();

    const listings = db
      .prepare(
        `SELECT pl.*, u.name AS seller_name, c.name AS commodity_name
         FROM produce_listings pl
         JOIN users u ON u.id = pl.seller_user_id
         JOIN commodities c ON c.id = pl.commodity_id
         ORDER BY pl.created_at DESC`
      )
      .all();

    const dataSources = [
      {
        name: 'AGMARKNET / data.gov.in',
        status: process.env.DATA_GOV_API_KEY ? 'configured' : 'fallback_mode',
        detail: process.env.DATA_GOV_API_KEY ? 'DATA_GOV_API_KEY configured on backend' : 'Using Reference Fallback Dataset (key not configured)'
      },
      {
        name: 'Google Gemini AI',
        status: process.env.GEMINI_API_KEY ? 'configured' : 'fallback_mode',
        detail: process.env.GEMINI_API_KEY ? 'GEMINI_API_KEY configured on backend' : 'Grounded offline fallback mode'
      },
      {
        name: 'Weather API',
        status: process.env.WEATHER_API_KEY ? 'configured' : 'unconfigured',
        detail: process.env.WEATHER_API_KEY ? 'Configured' : 'Not configured'
      }
    ];

    res.json({
      analytics: {
        totalUsers: users.length,
        totalFarmers: users.filter((u) => u.role === 'farmer').length,
        verifiedBuyers: buyers.filter((b) => b.verification_status === 'verified').length,
        pendingBuyers: buyers.filter((b) => b.verification_status !== 'verified').length,
        totalFpos: fpos.length,
        totalTransactions: transactions.length
      },
      users,
      buyers,
      fpos,
      listings,
      transactions,
      issues,
      dataSources
    });
  });

  router.patch('/buyers/:userId/verify', (req, res) => {
    const { status, remarks = '' } = req.body || {};
    if (!['verified', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid verification status' });
    }
    const targetId = Number(req.params.userId);
    db.prepare('UPDATE buyer_profiles SET verification_status = ? WHERE user_id = ?').run(status, targetId);
    db.prepare('UPDATE users SET is_verified = ? WHERE id = ?').run(status === 'verified' ? 1 : 0, targetId);
    db.prepare(
      `INSERT INTO verification_records (target_user_id, reviewer_user_id, entity_type, status, remarks)
       VALUES (?, ?, 'buyer', ?, ?)`
    ).run(targetId, req.user.id, status, remarks);

    db.prepare(`INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'Buyer Verification Update', ?, 'verification')`).run(
      targetId,
      `Your buyer verification status is now: ${status}.`
    );

    logAudit(db, { actorUserId: req.user.id, action: 'verify_buyer', entity: 'buyer_profiles', entityId: targetId, details: status });
    broadcastEvent('verification_updated', { userId: targetId, status });
    res.json({ message: `Buyer marked as ${status}` });
  });

  router.patch('/issues/:id', (req, res) => {
    const { status } = req.body || {};
    if (!['open', 'investigating', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid issue status' });
    }
    db.prepare('UPDATE reported_issues SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ message: 'Issue status updated' });
  });

  return router;
}
