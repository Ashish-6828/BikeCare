import { asyncHandler } from '../utils/errors.js';
import * as dashboardService from '../services/dashboard.service.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardData(req.user.shopId);
  res.json({ success: true, data });
});
