import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as authController from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import {
  loginSchema,
  registerSchema,
  changePasswordSchema,
  createStaffSchema,
} from '../validators/auth.validator.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Try again shortly.' },
});

router.get('/branding', authController.branding);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword
);
router.get('/staff', authenticate, authorize('ADMIN'), authController.listStaff);
router.post(
  '/staff',
  authenticate,
  authorize('ADMIN'),
  validate(createStaffSchema),
  authController.createStaff
);
router.patch('/staff/:id/toggle', authenticate, authorize('ADMIN'), authController.toggleStaff);
router.post('/shop/regenerate-code', authenticate, authorize('ADMIN'), authController.regenerateShopCode);

export default router;
