import { asyncHandler } from '../utils/errors.js';
import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';

const isProd = env.nodeEnv === 'production';
const cookieOptions = {
  httpOnly: true,
  sameSite: isProd ? 'none' : 'lax',
  secure: isProd,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser({
    ...req.body,
    ipAddress: req.ip,
  });

  res.cookie('refreshToken', result.refreshToken, cookieOptions);
  res.json({
    success: true,
    data: {
      user: result.user,
      shop: result.shop,
      settings: result.settings,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerShopAndAdmin(req.body);
  res.cookie('refreshToken', result.refreshToken, cookieOptions);
  res.status(201).json({
    success: true,
    data: {
      user: result.user,
      shop: result.shop,
      settings: result.settings,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  const result = await authService.refreshAuthToken(token);

  res.cookie('refreshToken', result.refreshToken, cookieOptions);
  res.json({
    success: true,
    data: {
      user: result.user,
      shop: result.shop,
      settings: result.settings,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user?.id) {
    await authService.logoutUser(req.user.id);
  }
  res.clearCookie('refreshToken', cookieOptions);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const me = asyncHandler(async (req, res) => {
  const data = await authService.getCurrentUser(req.user.id);
  res.json({ success: true, data });
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changeUserPassword(req.user.id, req.body);
  res.json({ success: true, message: 'Password updated successfully' });
});

export const listStaff = asyncHandler(async (req, res) => {
  const staff = await authService.listShopStaff(req.user.shopId);
  res.json({ success: true, data: staff });
});

export const createStaff = asyncHandler(async (req, res) => {
  const member = await authService.createShopStaff(req.user.shopId, req.body);
  res.status(201).json({ success: true, data: member });
});

export const branding = asyncHandler(async (_req, res) => {
  const data = await authService.getPublicBranding();
  res.json({ success: true, data });
});

export const toggleStaff = asyncHandler(async (req, res) => {
  const member = await authService.toggleStaffActive(
    req.user.shopId,
    req.user.id,
    req.params.id
  );
  res.json({ success: true, data: member });
});

export const regenerateShopCode = asyncHandler(async (req, res) => {
  const shop = await authService.regenerateShopInviteCode(req.user.shopId);
  res.json({ success: true, data: shop });
});
