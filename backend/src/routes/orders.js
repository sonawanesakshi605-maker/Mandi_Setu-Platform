import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { broadcastEvent } from '../services/realtimeService.js';
import { logAudit } from '../db/database.js';

export const ORDER_STAGES = [
  'selling_request_created',
  'buyer_interest_received',
  'negotiation_started',
  'offer_accepted',
  'order_confirmed',
  'produce_dispatch',
  'delivery_confirmation',
  'transaction_completed'
];

export function createOrdersRouter(db) {
  const router = express.Router();

  router.get('/selling-requests', authenticateToken, (_req, res) => {
    const requests = db
      .prepare(
        `SELECT sr.*, c.name AS commodity_name, u.name AS farmer_name, u.district, m.name AS market_name, fg.name AS fpo_name
         FROM selling_requests sr
         JOIN commodities c ON c.id = sr.commodity_id
         JOIN users u ON u.id = sr.farmer_user_id
         LEFT JOIN markets m ON m.id = sr.target_market_id
         LEFT JOIN fpo_groups fg ON fg.id = sr.fpo_id
         ORDER BY sr.created_at DESC`
      )
      .all();

    const offers = db
      .prepare(
        `SELECT bo.*, u.name AS buyer_name, bp.company_name, bp.verification_status
         FROM buyer_offers bo
         JOIN users u ON u.id = bo.buyer_user_id
         LEFT JOIN buyer_profiles bp ON bp.user_id = bo.buyer_user_id
         ORDER BY bo.created_at DESC`
      )
      .all();

    const enriched = requests.map((r) => ({
      ...r,
      offers: offers.filter((o) => o.selling_request_id === r.id)
    }));

    res.json({ requests: enriched });
  });

  router.post('/selling-requests', authenticateToken, (req, res) => {
    const { commodityName, targetMarketName, quantityQuintal, grade = 'A', askingPrice, notes = '' } = req.body || {};
    if (!commodityName || !quantityQuintal || !askingPrice) {
      return res.status(400).json({ error: 'commodityName, quantityQuintal, and askingPrice are required' });
    }

    const comm = db.prepare('SELECT * FROM commodities WHERE LOWER(name) = LOWER(?)').get(commodityName);
    if (!comm) return res.status(400).json({ error: 'Invalid commodity' });

    const mkt = targetMarketName
      ? db.prepare('SELECT * FROM markets WHERE LOWER(name) = LOWER(?)').get(targetMarketName)
      : null;

    const result = db
      .prepare(
        `INSERT INTO selling_requests (farmer_user_id, commodity_id, target_market_id, quantity_quintal, grade, asking_price, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'selling_request_created')`
      )
      .run(req.user.id, comm.id, mkt?.id || null, Number(quantityQuintal), grade, Number(askingPrice), notes);

    const requestId = Number(result.lastInsertRowid);
    logAudit(db, { actorUserId: req.user.id, action: 'create_selling_request', entity: 'selling_requests', entityId: requestId });
    broadcastEvent('selling_request_created', { requestId });

    res.status(201).json({ id: requestId, message: 'Selling request created' });
  });

  router.post('/accept-offer/:offerId', authenticateToken, (req, res) => {
    const offer = db.prepare('SELECT * FROM buyer_offers WHERE id = ?').get(req.params.offerId);
    if (!offer) return res.status(404).json({ error: 'Offer not found' });

    const sr = db
      .prepare(
        `SELECT sr.*, c.name AS commodity_name
         FROM selling_requests sr
         JOIN commodities c ON c.id = sr.commodity_id
         WHERE sr.id = ?`
      )
      .get(offer.selling_request_id);
    if (!sr) return res.status(404).json({ error: 'Selling request not found' });

    db.prepare(`UPDATE buyer_offers SET status = 'accepted' WHERE id = ?`).run(offer.id);
    db.prepare(`UPDATE selling_requests SET status = 'offer_accepted', buyer_user_id = ?, updated_at = datetime('now') WHERE id = ?`).run(
      offer.buyer_user_id,
      sr.id
    );

    const totalAmount = Math.round(offer.offer_price_per_quintal * offer.quantity_quintal * 100) / 100;
    const history = [
      { stage: 'selling_request_created', timestamp: sr.created_at, note: 'Selling request created' },
      { stage: 'buyer_interest_received', timestamp: offer.created_at, note: 'Buyer submitted offer' },
      { stage: 'offer_accepted', timestamp: new Date().toISOString(), note: `Offer ₹${offer.offer_price_per_quintal}/qtl accepted` }
    ];

    const orderRes = db
      .prepare(
        `INSERT INTO orders (selling_request_id, buyer_user_id, seller_user_id, fpo_id, commodity_name, quantity_quintal, agreed_price_per_quintal, total_amount, current_stage, stage_history)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'offer_accepted', ?)`
      )
      .run(
        sr.id,
        offer.buyer_user_id,
        sr.farmer_user_id,
        sr.fpo_id,
        sr.commodity_name,
        offer.quantity_quintal,
        offer.offer_price_per_quintal,
        totalAmount,
        JSON.stringify(history)
      );

    const orderId = Number(orderRes.lastInsertRowid);
    const ref = `MS-TXN-${Date.now().toString().slice(-6)}`;
    db.prepare(
      `INSERT INTO transactions (order_id, payer_user_id, payee_user_id, amount, reference_number, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`
    ).run(orderId, offer.buyer_user_id, sr.farmer_user_id, totalAmount, ref);

    db.prepare(
      `INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'Offer Accepted — Order Created', ?, 'order')`
    ).run(offer.buyer_user_id, `Your offer for ${sr.commodity_name} (${offer.quantity_quintal} qtl) was accepted.`);

    broadcastEvent('order_updated', { orderId, stage: 'offer_accepted' });
    res.status(201).json({ orderId, message: 'Offer accepted and order created' });
  });

  router.get('/', authenticateToken, (req, res) => {
    let sql = `
      SELECT o.*, s.name AS seller_name, b.name AS buyer_name, t.reference_number, t.status AS payment_status
      FROM orders o
      JOIN users s ON s.id = o.seller_user_id
      JOIN users b ON b.id = o.buyer_user_id
      LEFT JOIN transactions t ON t.order_id = o.id
    `;
    const params = [];
    if (req.user.role !== 'admin') {
      sql += ` WHERE o.seller_user_id = ? OR o.buyer_user_id = ?`;
      params.push(req.user.id, req.user.id);
    }
    sql += ` ORDER BY o.updated_at DESC`;
    const orders = db.prepare(sql).all(...params).map((o) => ({
      ...o,
      stage_history: JSON.parse(o.stage_history || '[]')
    }));
    res.json({ orders, stages: ORDER_STAGES });
  });

  router.patch('/:id/stage', authenticateToken, (req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (req.user.role !== 'admin' && req.user.id !== order.seller_user_id && req.user.id !== order.buyer_user_id) {
      return res.status(403).json({ error: 'Not authorized to update this order' });
    }

    const { nextStage, note = '' } = req.body || {};
    if (!ORDER_STAGES.includes(nextStage)) {
      return res.status(400).json({ error: 'Invalid order stage' });
    }

    const history = JSON.parse(order.stage_history || '[]');
    history.push({ stage: nextStage, timestamp: new Date().toISOString(), note: note || `Moved to ${nextStage}` });

    db.prepare(`UPDATE orders SET current_stage = ?, stage_history = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextStage,
      JSON.stringify(history),
      order.id
    );

    if (nextStage === 'transaction_completed') {
      db.prepare(`UPDATE transactions SET status = 'settled', settled_at = datetime('now') WHERE order_id = ?`).run(order.id);
    }

    const notifyTarget = req.user.id === order.seller_user_id ? order.buyer_user_id : order.seller_user_id;
    db.prepare(`INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'Order Status Updated', ?, 'order')`).run(
      notifyTarget,
      `Order #${order.id} (${order.commodity_name}) moved to ${nextStage.replace(/_/g, ' ')}.`
    );

    logAudit(db, { actorUserId: req.user.id, action: 'update_order_stage', entity: 'orders', entityId: order.id, details: nextStage });
    broadcastEvent('order_updated', { orderId: order.id, stage: nextStage });

    res.json({ message: 'Order stage updated', current_stage: nextStage, stage_history: history });
  });

  return router;
}
