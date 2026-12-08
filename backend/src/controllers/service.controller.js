import { asyncHandler } from '../utils/errors.js';
import * as serviceJobService from '../services/service.service.js';

export const listServiceJobs = asyncHandler(async (req, res) => {
  const data = await serviceJobService.listServiceJobs(req.user.shopId, req.query);
  res.json({ success: true, data });
});

export const getServiceJob = asyncHandler(async (req, res) => {
  const data = await serviceJobService.getServiceJobById(req.user.shopId, req.params.id);
  res.json({ success: true, data });
});

export const createServiceJob = asyncHandler(async (req, res) => {
  const data = await serviceJobService.createServiceJob(req.user.shopId, req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const updateServiceJob = asyncHandler(async (req, res) => {
  const data = await serviceJobService.updateServiceJob(
    req.user.shopId,
    req.user.id,
    req.params.id,
    req.body
  );
  res.json({ success: true, data });
});
