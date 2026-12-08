import { asyncHandler } from '../utils/errors.js';
import * as purchaseService from '../services/purchase.service.js';

export const listPurchases = asyncHandler(async (req, res) => {
  const data = await purchaseService.listPurchases(req.user.shopId, req.query);
  res.json({ success: true, data });
});

export const getPurchase = asyncHandler(async (req, res) => {
  const data = await purchaseService.getPurchaseById(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const createPurchase = asyncHandler(async (req, res) => {
  const data = await purchaseService.createPurchase(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const updatePurchaseStatus = asyncHandler(async (req, res) => {
  const data = await purchaseService.updatePurchaseStatus(
    req.user.shopId,
    req.user.id,
    req.params.id,
    req.body.status
  );
  res.json({ success: true, data });
});

export const receiveGoods = asyncHandler(async (req, res) => {
  const data = await purchaseService.receivePurchaseGoods(
    req.user.shopId,
    req.user.id,
    req.params.id,
    req.body
  );
  res.json({ success: true, data });
});
