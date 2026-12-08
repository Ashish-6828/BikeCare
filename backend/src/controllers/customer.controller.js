import { asyncHandler } from '../utils/errors.js';
import * as customerService from '../services/customer.service.js';

export const listCustomers = asyncHandler(async (req, res) => {
  const data = await customerService.listCustomers(req.user.shopId, req.query);
  res.json({ success: true, data });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerProfile(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const createCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.createCustomer(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.updateCustomer(req.user.shopId, req.params.id, req.body);
  res.json({ success: true, data });
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  await customerService.deleteCustomer(req.user.shopId, req.params.id);
  res.json({ success: true, message: 'Customer archived successfully' });
});

export const addBike = asyncHandler(async (req, res) => {
  const data = await customerService.addCustomerBike(req.user.shopId, req.params.id, req.body);
  res.status(201).json({ success: true, data });
});
