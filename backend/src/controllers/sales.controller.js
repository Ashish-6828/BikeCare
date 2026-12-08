import { asyncHandler } from '../utils/errors.js';
import * as salesService from '../services/sales.service.js';

export const listInvoices = asyncHandler(async (req, res) => {
  const data = await salesService.listInvoices(req.user.shopId, req.query);
  res.json({ success: true, data });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const data = await salesService.getInvoiceById(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const createInvoice = asyncHandler(async (req, res) => {
  const data = await salesService.createInvoice(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const cancelInvoice = asyncHandler(async (req, res) => {
  const data = await salesService.cancelInvoice(req.user.shopId, req.user.id, req.params.id);
  res.json({ success: true, data });
});
