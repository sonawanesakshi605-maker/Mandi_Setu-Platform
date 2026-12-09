import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createAuthRouter } from './routes/auth.js';
import { createMarketsRouter } from './routes/markets.js';
import { createAiRouter } from './routes/ai.js';
import { createFpoRouter } from './routes/fpo.js';
import { createBuyersRouter } from './routes/buyers.js';
import { createOrdersRouter } from './routes/orders.js';
import { createAdminRouter } from './routes/admin.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { resolveAgriImage } from './services/imageService.js';

export function createApp({ dbPath } = {}) {
  const db = getDb(dbPath);
  seedDatabase(db);

  const app = express();
  app.use(helmet());
  const allowedOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean)
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false
  });
  app.use('/api', limiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'mandisetu-api',
      timestamp: new Date().toISOString(),
      integrations: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        agmarknetConfigured: Boolean(process.env.DATA_GOV_API_KEY),
        weatherConfigured: Boolean(process.env.WEATHER_API_KEY),
        mapsConfigured: Boolean(process.env.MAPS_API_KEY),
        databaseConfigured: Boolean(process.env.DATABASE_URL)
      }
    });
  });

  app.get('/api/docs', (_req, res) => {
    res.json({
      service: 'MANDISETU REST API',
      version: '1.0.0',
      endpoints: [
        'GET /api/health',
        'POST /api/auth/register',
        'POST /api/auth/login',
        'GET /api/markets/prices',
        'GET /api/markets/history',
        'GET /api/markets/nearby',
        'POST /api/markets/compare',
        'POST /api/ai/assist',
        'GET /api/fpo',
        'POST /api/fpo',
        'GET /api/buyers',
        'GET /api/orders',
        'GET /api/dashboard/farmer',
        'GET /api/dashboard/weather',
        'GET /api/admin/overview',
        'GET /api/images/search'
      ]
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/markets', createMarketsRouter(db));
  app.use('/api/ai', createAiRouter(db));
  app.use('/api/fpo', createFpoRouter(db));
  app.use('/api/buyers', createBuyersRouter(db));
  app.use('/api/orders', createOrdersRouter(db));
  app.use('/api/admin', createAdminRouter(db));
  app.use('/api/dashboard', createDashboardRouter(db));

  app.get('/api/images/search', async (req, res) => {
    const q = String(req.query.q || 'agriculture').trim();
    const result = await resolveAgriImage(q);
    res.json(result);
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return { app, db };
}
