import { asyncHandler } from '../utils/errors.js';
import * as supplierService from '../services/supplier.service.js';

export const listSuppliers = asyncHandler(async (req, res) => {
  const data = await supplierService.listSuppliers(req.user.shopId, req.query.search);
  res.json({ success: true, data });
});

export const getSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.getSupplierProfile(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const createSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.createSupplier(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.updateSupplier(req.user.shopId, req.params.id, req.body);
  res.json({ success: true, data });
});

export const deleteSupplier = asyncHandler(async (req, res) => {
  await supplierService.deleteSupplier(req.user.shopId, req.params.id);
  res.json({ success: true, message: 'Supplier archived successfully' });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const data = await supplierService.recordSupplierPayment(
    req.user.shopId,
    req.user.id,
    req.params.id,
    req.body
  );
  res.status(201).json({ success: true, data });
});
