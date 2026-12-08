import { asyncHandler } from '../utils/errors.js';
import * as reportService from '../services/report.service.js';

export const getReport = asyncHandler(async (req, res) => {
  const data = await reportService.generateReport(req.user.shopId, req.query);
  res.json({ success: true, data });
});
