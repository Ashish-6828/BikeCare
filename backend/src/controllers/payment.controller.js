import { asyncHandler } from '../utils/errors.js';
import * as paymentService from '../services/payment.service.js';

export const getReceivables = asyncHandler(async (req, res) => {
  const data = await paymentService.getReceivablesOverview(req.user.shopId);
  res.json({ success: true, data });
});

export const collectPayment = asyncHandler(async (req, res) => {
  const data = await paymentService.collectCustomerPayment(
    req.user.shopId,
    req.user.id,
    req.body
  );
  res.status(201).json({ success: true, data });
});

export const getReceipt = asyncHandler(async (req, res) => {
  const data = await paymentService.getPaymentReceipt(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const listExpenses = asyncHandler(async (req, res) => {
  const data = await paymentService.listExpenses(req.user.shopId, req.query);
  res.json({ success: true, data });
});

export const createExpense = asyncHandler(async (req, res) => {
  const data = await paymentService.createExpense(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  await paymentService.deleteExpense(req.user.shopId, req.params.id);
  res.json({ success: true, message: 'Expense deleted' });
});
