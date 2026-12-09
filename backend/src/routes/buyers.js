import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { broadcastEvent } from '../services/realtimeService.js';
import { logAudit } from '../db/database.js';

export function createBuyersRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const { verifiedOnly, commodity } = req.query;
    let sql = `
      SELECT
        bp.*,
        u.name AS contact_name,
        u.email,
        u.phone,
        u.state,
        u.district,
        u.village_or_city
      FROM buyer_profiles bp
      JOIN users u ON u.id = bp.user_id
      WHERE 1=1
    `;
    const params = [];
    if (verifiedOnly === 'true') {
      sql += ` AND bp.verification_status = 'verified'`;
    }
    if (commodity) {
      sql += ` AND LOWER(bp.commodities_interested) LIKE LOWER(?)`;
      params.push(`%${commodity}%`);
    }
    sql += ` ORDER BY CASE WHEN bp.verification_status = 'verified' THEN 0 ELSE 1 END, bp.rating DESC`;
    const buyers = db.prepare(sql).all(...params);
    res.json({ buyers });
  });

  router.get('/listings', (_req, res) => {
    const listings = db
      .prepare(
        `SELECT pl.*, u.name AS seller_name, u.role AS seller_role, c.name AS commodity_name, fg.name AS fpo_name
         FROM produce_listings pl
         JOIN users u ON u.id = pl.seller_user_id
         JOIN commodities c ON c.id = pl.commodity_id
         LEFT JOIN fpo_groups fg ON fg.id = pl.fpo_id
         ORDER BY pl.created_at DESC`
      )
      .all();
    res.json({ listings });
  });

  router.post('/listings', authenticateToken, (req, res) => {
    const { commodityName, variety = 'FAQ', grade = 'A', quantityQuintal, expectedPricePerQuintal, location, fpoId = null } =
      req.body || {};
    if (!commodityName || !quantityQuintal || !expectedPricePerQuintal || !location) {
      return res.status(400).json({ error: 'Commodity, quantity, expected price, and location are required' });
    }
    const comm = db.prepare('SELECT * FROM commodities WHERE LOWER(name) = LOWER(?)').get(commodityName);
    if (!comm) return res.status(400).json({ error: 'Unknown commodity' });

    const result = db
      .prepare(
        `INSERT INTO produce_listings (seller_user_id, fpo_id, commodity_id, variety, grade, quantity_quintal, expected_price_per_quintal, location, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`
      )
      .run(req.user.id, fpoId, comm.id, variety, grade, Number(quantityQuintal), Number(expectedPricePerQuintal), location);

    res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Produce listing published' });
  });

  router.post('/offers', authenticateToken, (req, res) => {
    const { sellingRequestId, offerPricePerQuintal, quantityQuintal, message = '' } = req.body || {};
    if (!sellingRequestId || !offerPricePerQuintal || !quantityQuintal) {
      return res.status(400).json({ error: 'sellingRequestId, offerPricePerQuintal, and quantityQuintal are required' });
    }

    const sr = db.prepare('SELECT * FROM selling_requests WHERE id = ?').get(sellingRequestId);
    if (!sr) return res.status(404).json({ error: 'Selling request not found' });

    const offerRes = db
      .prepare(
        `INSERT INTO buyer_offers (selling_request_id, buyer_user_id, offer_price_per_quintal, quantity_quintal, message, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`
      )
      .run(sellingRequestId, req.user.id, Number(offerPricePerQuintal), Number(quantityQuintal), message);

    db.prepare(`UPDATE selling_requests SET status = 'buyer_interest_received', updated_at = datetime('now') WHERE id = ?`).run(
      sellingRequestId
    );

    db.prepare(
      `INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'New Buyer Offer Received', ?, 'offer')`
    ).run(sr.farmer_user_id, `Offer of ₹${offerPricePerQuintal}/qtl received for ${quantityQuintal} Quintal.`);

    logAudit(db, { actorUserId: req.user.id, action: 'create_offer', entity: 'buyer_offers', entityId: Number(offerRes.lastInsertRowid) });
    broadcastEvent('offer_created', { sellingRequestId, offerId: Number(offerRes.lastInsertRowid) });

    res.status(201).json({ offerId: Number(offerRes.lastInsertRowid), message: 'Offer submitted to farmer' });
  });

  return router;
}
