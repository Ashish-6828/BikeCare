import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import * as reportController from '../controllers/report.controller.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/', reportController.getReport);

export default router;
