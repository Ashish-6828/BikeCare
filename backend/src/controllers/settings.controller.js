import { asyncHandler } from '../utils/errors.js';
import { saveUploadedImage } from '../config/cloudinary.js';
import * as settingsService from '../services/settings.service.js';

export const getSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.getUserSettings(req.user.shopId, req.user.id);
  res.json({ success: true, data });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.updateUserSettings(
    req.user.shopId,
    req.user.id,
    req.user.role,
    req.body
  );
  res.json({ success: true, data });
});

export const uploadLogo = asyncHandler(async (req, res) => {
  const logoUrl = await saveUploadedImage(req.file);
  const shop = await settingsService.updateShopLogo(req.user.shopId, req.user.id, logoUrl);
  res.json({ success: true, data: { logoUrl, shop } });
});

export const getNotifications = asyncHandler(async (req, res) => {
  const data = await settingsService.listNotifications(req.user.shopId);
  res.json({ success: true, data });
});

export const markRead = asyncHandler(async (req, res) => {
  await settingsService.markNotificationRead(req.user.shopId, req.params.id);
  res.json({ success: true });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await settingsService.markAllNotificationsRead(req.user.shopId);
  res.json({ success: true });
});
