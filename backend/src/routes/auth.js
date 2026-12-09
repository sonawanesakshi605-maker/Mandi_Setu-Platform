import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authenticateToken, signToken } from '../middleware/auth.js';
import { logAudit } from '../db/database.js';

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(15),
  password: z.string().min(6).max(100),
  role: z.enum(['farmer', 'buyer', 'fpo']),
  language: z.enum(['en', 'hi', 'mr']).optional().default('en'),
  state: z.string().optional().default('Maharashtra'),
  district: z.string().optional().default('Nashik'),
  villageOrCity: z.string().optional().default(''),
  companyName: z.string().optional(),
  gstNumber: z.string().optional(),
  apmcLicense: z.string().optional(),
  landAreaAcres: z.number().nonnegative().optional(),
  primaryCrops: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export function createAuthRouter(db) {
  const router = express.Router();

  router.post('/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid registration input', details: parsed.error.flatten() });
    }

    const data = parsed.data;
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ? OR phone = ?')
      .get(data.email, data.phone);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email or phone already exists' });
    }

    const passwordHash = bcrypt.hashSync(data.password, 10);
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const result = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, language, state, district, village_or_city, is_verified, otp_code, otp_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        data.name,
        data.email,
        data.phone,
        passwordHash,
        data.role,
        data.language,
        data.state,
        data.district,
        data.villageOrCity,
        otpCode,
        otpExpiresAt
      );

    const userId = Number(result.lastInsertRowid);

    if (data.role === 'farmer') {
      db.prepare(
        `INSERT INTO farmer_profiles (user_id, land_area_acres, primary_crops, kyc_status) VALUES (?, ?, ?, 'pending')`
      ).run(userId, data.landAreaAcres || 0, data.primaryCrops || '');
    } else if (data.role === 'buyer') {
      db.prepare(
        `INSERT INTO buyer_profiles (user_id, company_name, gst_number, apmc_license, verification_status)
         VALUES (?, ?, ?, ?, 'pending')`
      ).run(userId, data.companyName || data.name, data.gstNumber || '', data.apmcLicense || '');
      db.prepare(
        `INSERT INTO verification_records (target_user_id, entity_type, status, remarks) VALUES (?, 'buyer', 'pending', 'New buyer registration awaiting admin verification')`
      ).run(userId);
    }

    logAudit(db, { actorUserId: userId, action: 'register', entity: 'users', entityId: userId, details: `Role: ${data.role}` });

    const user = db
      .prepare('SELECT id, name, email, phone, role, language, state, district, village_or_city, is_verified FROM users WHERE id = ?')
      .get(userId);

    const token = signToken(user);

    res.status(201).json({
      message: 'Registration successful. Please verify OTP.',
      token,
      user,
      otpDemoHint: process.env.OTP_PROVIDER_API_KEY ? undefined : `Demo OTP (configure OTP_PROVIDER_API_KEY for SMS): ${otpCode}`
    });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required' });
    }

    const { email, password } = parsed.data;
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      role: userRow.role,
      language: userRow.language,
      state: userRow.state,
      district: userRow.district,
      village_or_city: userRow.village_or_city,
      is_verified: userRow.is_verified
    };

    const token = signToken(user);
    logAudit(db, { actorUserId: user.id, action: 'login', entity: 'users', entityId: user.id });
    res.json({ token, user });
  });

  router.post('/verify-otp', (req, res) => {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP code are required' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.otp_code !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid OTP code' });
    }
    if (user.otp_expires_at && new Date(user.otp_expires_at) < new Date()) {
      return res.status(400).json({ error: 'OTP has expired. Request a new one.' });
    }

    db.prepare(`UPDATE users SET is_verified = 1, otp_code = NULL, updated_at = datetime('now') WHERE id = ?`).run(user.id);
    res.json({ message: 'OTP verified successfully', is_verified: 1 });
  });

  router.post('/forgot-password', (req, res) => {
    const { email, newPassword, otp } = req.body || {};
    if (!email) return res.status(400).json({ error: 'Email is required' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.json({ message: 'If an account exists, a password reset OTP has been generated.' });
    }

    if (!otp || !newPassword) {
      const resetOtp = String(Math.floor(100000 + Math.random() * 900000));
      const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(resetOtp, expires, user.id);
      return res.json({
        message: 'Password reset OTP generated.',
        otpDemoHint: process.env.OTP_PROVIDER_API_KEY ? undefined : `Demo Reset OTP: ${resetOtp}`
      });
    }

    if (user.otp_code !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid reset OTP' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    const hash = bcrypt.hashSync(newPassword, 10);
    db.prepare(`UPDATE users SET password_hash = ?, otp_code = NULL, updated_at = datetime('now') WHERE id = ?`).run(hash, user.id);
    res.json({ message: 'Password updated successfully. You can now log in.' });
  });

  router.get('/me', authenticateToken, (req, res) => {
    const user = db
      .prepare('SELECT id, name, email, phone, role, language, state, district, village_or_city, is_verified, created_at FROM users WHERE id = ?')
      .get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const farmerProfile = db.prepare('SELECT * FROM farmer_profiles WHERE user_id = ?').get(req.user.id);
    const buyerProfile = db.prepare('SELECT * FROM buyer_profiles WHERE user_id = ?').get(req.user.id);
    res.json({ user, farmerProfile: farmerProfile || null, buyerProfile: buyerProfile || null });
  });

  router.put('/profile', authenticateToken, (req, res) => {
    const { name, language, state, district, village_or_city } = req.body || {};
    db.prepare(
      `UPDATE users SET
        name = COALESCE(?, name),
        language = COALESCE(?, language),
        state = COALESCE(?, state),
        district = COALESCE(?, district),
        village_or_city = COALESCE(?, village_or_city),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(name || null, language || null, state || null, district || null, village_or_city || null, req.user.id);

    const updated = db
      .prepare('SELECT id, name, email, phone, role, language, state, district, village_or_city, is_verified FROM users WHERE id = ?')
      .get(req.user.id);
    res.json({ user: updated });
  });

  return router;
}
