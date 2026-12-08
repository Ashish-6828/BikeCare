import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { uploadImage } from '../config/cloudinary.js';
import * as settingsController from '../controllers/settings.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', settingsController.getSettings);
router.put('/', settingsController.updateSettings);
router.post(
  '/logo',
  authorize('ADMIN'),
  uploadImage.single('logo'),
  settingsController.uploadLogo
);
router.get('/notifications', settingsController.getNotifications);
router.patch('/notifications/:id/read', settingsController.markRead);
router.post('/notifications/read-all', settingsController.markAllRead);

export default router;
