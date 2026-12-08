import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import * as reportController from '../controllers/report.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', reportController.getReport);

export default router;
