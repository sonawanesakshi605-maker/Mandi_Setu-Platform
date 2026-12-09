import express from 'express';
import { getMarketPrices } from '../services/marketService.js';
import { generateAiGuidance } from '../services/geminiService.js';

export function createAiRouter(db) {
  const router = express.Router();

  router.post('/assist', async (req, res) => {
    const { question, commodity, state, language = 'en' } = req.body || {};
    if (!question || String(question).trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a valid question for the AI assistant.' });
    }

    try {
      const marketData = await getMarketPrices(db, {
        commodity: commodity || undefined,
        state: state || undefined
      });
      const result = await generateAiGuidance({
        question: String(question).trim(),
        language,
        marketContext: marketData.records,
        dataMode: marketData.dataMode
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'AI Assistant error', message: err.message });
    }
  });

  return router;
}
