import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { broadcastEvent } from '../services/realtimeService.js';
import { logAudit } from '../db/database.js';

export function createFpoRouter(db) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    const groups = db
      .prepare(
        `SELECT fg.*, u.name AS lead_name,
                COALESCE(SUM(fm.contributed_quantity_quintal), 0) AS total_quantity_quintal,
                COUNT(fm.id) AS member_count
         FROM fpo_groups fg
         JOIN users u ON u.id = fg.lead_user_id
         LEFT JOIN fpo_members fm ON fm.fpo_id = fg.id
         GROUP BY fg.id
         ORDER BY fg.created_at DESC`
      )
      .all();

    const members = db
      .prepare(
        `SELECT fm.*, u.name AS member_name, u.village_or_city
         FROM fpo_members fm
         JOIN users u ON u.id = fm.user_id`
      )
      .all();

    const enriched = groups.map((g) => ({
      ...g,
      members: members.filter((m) => m.fpo_id === g.id)
    }));
    res.json({ groups: enriched });
  });

  router.post('/', authenticateToken, (req, res) => {
    const { name, registrationNumber, state, district, focusCommodities, description, targetQuantityQuintal = 200 } =
      req.body || {};
    if (!name || !state || !district || !focusCommodities) {
      return res.status(400).json({ error: 'Name, state, district, and focusCommodities are required' });
    }

    const regNo = registrationNumber || `FPO-${Date.now().toString().slice(-6)}`;
    const result = db
      .prepare(
        `INSERT INTO fpo_groups (name, registration_number, state, district, lead_user_id, focus_commodities, description, target_quantity_quintal, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(name, regNo, state, district, req.user.id, focusCommodities, description || '', Number(targetQuantityQuintal) || 200);

    const fpoId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO fpo_members (fpo_id, user_id, role_in_fpo, contributed_commodity, contributed_quantity_quintal, quality_grade)
       VALUES (?, ?, 'leader', ?, 0, 'Grade A')`
    ).run(fpoId, req.user.id, focusCommodities.split(',')[0].trim());

    logAudit(db, { actorUserId: req.user.id, action: 'create_fpo', entity: 'fpo_groups', entityId: fpoId });
    broadcastEvent('fpo_updated', { fpoId, action: 'created' });

    const created = db.prepare('SELECT * FROM fpo_groups WHERE id = ?').get(fpoId);
    res.status(201).json({ group: created });
  });

  router.post('/:id/join', authenticateToken, (req, res) => {
    const fpoId = Number(req.params.id);
    const { commodity, quantityQuintal = 0, qualityGrade = 'Grade A' } = req.body || {};
    const group = db.prepare('SELECT * FROM fpo_groups WHERE id = ?').get(fpoId);
    if (!group) return res.status(404).json({ error: 'FPO group not found' });

    const existing = db.prepare('SELECT * FROM fpo_members WHERE fpo_id = ? AND user_id = ?').get(fpoId, req.user.id);
    if (existing) {
      db.prepare(
        `UPDATE fpo_members
         SET contributed_commodity = COALESCE(?, contributed_commodity),
             contributed_quantity_quintal = contributed_quantity_quintal + ?,
             quality_grade = COALESCE(?, quality_grade)
         WHERE id = ?`
      ).run(commodity || null, Number(quantityQuintal) || 0, qualityGrade || null, existing.id);
    } else {
      db.prepare(
        `INSERT INTO fpo_members (fpo_id, user_id, role_in_fpo, contributed_commodity, contributed_quantity_quintal, quality_grade)
         VALUES (?, ?, 'member', ?, ?, ?)`
      ).run(fpoId, req.user.id, commodity || group.focus_commodities.split(',')[0].trim(), Number(quantityQuintal) || 0, qualityGrade);
    }

    const totals = db
      .prepare('SELECT COALESCE(SUM(contributed_quantity_quintal), 0) AS total FROM fpo_members WHERE fpo_id = ?')
      .get(fpoId);

    broadcastEvent('fpo_updated', { fpoId, totalQuantityQuintal: totals.total });
    res.json({ message: 'Joined / updated FPO contribution successfully', totalQuantityQuintal: totals.total });
  });

  router.post('/:id/bulk-sell', authenticateToken, (req, res) => {
    const fpoId = Number(req.params.id);
    const { commodityName, askingPrice, targetMarketId = null, notes = '' } = req.body || {};
    const group = db.prepare('SELECT * FROM fpo_groups WHERE id = ?').get(fpoId);
    if (!group) return res.status(404).json({ error: 'FPO group not found' });

    const totals = db
      .prepare('SELECT COALESCE(SUM(contributed_quantity_quintal), 0) AS total FROM fpo_members WHERE fpo_id = ?')
      .get(fpoId);

    if (totals.total <= 0) {
      return res.status(400).json({ error: 'FPO group must have contributed produce (> 0 quintal) before bulk selling' });
    }

    const comm =
      db.prepare('SELECT * FROM commodities WHERE LOWER(name) = LOWER(?)').get(commodityName || 'Onion') ||
      db.prepare('SELECT * FROM commodities LIMIT 1').get();

    const sr = db
      .prepare(
        `INSERT INTO selling_requests (farmer_user_id, fpo_id, commodity_id, target_market_id, quantity_quintal, grade, asking_price, is_collective, notes, status)
         VALUES (?, ?, ?, ?, ?, 'A', ?, 1, ?, 'selling_request_created')`
      )
      .run(req.user.id, fpoId, comm.id, targetMarketId, totals.total, Number(askingPrice) || 2600, notes || `Collective FPO Bulk Lot from ${group.name}`);

    db.prepare(`UPDATE fpo_groups SET status = 'selling' WHERE id = ?`).run(fpoId);
    broadcastEvent('fpo_updated', { fpoId, action: 'bulk_sell_created', sellingRequestId: Number(sr.lastInsertRowid) });

    res.status(201).json({
      message: 'Bulk FPO selling request created',
      sellingRequestId: Number(sr.lastInsertRowid),
      totalQuantityQuintal: totals.total
    });
  });

  return router;
}
