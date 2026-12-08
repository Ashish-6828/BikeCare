import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import * as aiController from '../controllers/ai.controller.js';

const router = Router();
router.use(authenticate);

router.post('/ask', validate(aiController.aiAskSchema), aiController.askAi);
router.get('/insights', aiController.getInsights);

export default router;
