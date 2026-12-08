import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import * as dashboardController from '../controllers/dashboard.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', dashboardController.getDashboard);

export default router;
