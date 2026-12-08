import { z } from 'zod';
import { asyncHandler } from '../utils/errors.js';
import { Shop } from '../models/index.js';
import * as aiService from '../services/ai.service.js';

export const aiAskSchema = z.object({
  message: z.string().min(1, 'Please enter a question'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
});

export const askAi = asyncHandler(async (req, res) => {
  const shop = await Shop.findById(req.user.shopId).select('name');
  const result = await aiService.askAiAssistant(
    req.user.shopId,
    shop?.name || 'MotoDesk Pro',
    req.body.message,
    req.body.history
  );
  res.json({ success: true, data: result });
});

export const getInsights = asyncHandler(async (req, res) => {
  const data = await aiService.getAiBusinessInsights(req.user.shopId);
  res.json({ success: true, data });
});
