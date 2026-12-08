import { asyncHandler, AppError } from '../utils/errors.js';
import { saveUploadedImage } from '../config/cloudinary.js';
import * as inventoryService from '../services/inventory.service.js';

export const listCategories = asyncHandler(async (req, res) => {
  const categories = await inventoryService.listCategories(req.user.shopId);
  res.json({ success: true, data: categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await inventoryService.createCategory(req.user.shopId, req.body);
  res.status(201).json({ success: true, data: category });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  await inventoryService.deleteCategory(req.user.shopId, req.params.id);
  res.json({ success: true, message: 'Category deleted' });
});

export const listProducts = asyncHandler(async (req, res) => {
  const products = await inventoryService.listProducts(req.user.shopId, req.query);
  res.json({ success: true, data: products });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await inventoryService.getProductById(req.user.shopId, req.params.id);
  res.json({ success: true, data: product });
});

export const createProduct = asyncHandler(async (req, res) => {
  const imageUrl = req.file ? await saveUploadedImage(req.file) : req.body.imageUrl;
  const product = await inventoryService.createProduct(req.user.shopId, req.user.id, {
    ...req.body,
    imageUrl,
  });
  res.status(201).json({ success: true, data: product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const imageUrl = req.file ? await saveUploadedImage(req.file) : req.body.imageUrl;
  const product = await inventoryService.updateProduct(
    req.user.shopId,
    req.user.id,
    req.params.id,
    {
      ...req.body,
      ...(imageUrl !== undefined ? { imageUrl } : {}),
    }
  );
  res.json({ success: true, data: product });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  await inventoryService.deleteProduct(req.user.shopId, req.user.id, req.params.id);
  res.json({ success: true, message: 'Product archived successfully' });
});

export const adjustStock = asyncHandler(async (req, res) => {
  const result = await inventoryService.adjustStock(req.user.shopId, req.user.id, req.body);
  res.json({ success: true, data: result });
});

export const getStockHistory = asyncHandler(async (req, res) => {
  const history = await inventoryService.getStockHistory(req.user.shopId, req.query);
  res.json({ success: true, data: history });
});

export const getValuation = asyncHandler(async (req, res) => {
  const valuation = await inventoryService.getInventoryValuation(req.user.shopId);
  res.json({ success: true, data: valuation });
});

export const exportCsv = asyncHandler(async (req, res) => {
  const csv = await inventoryService.exportInventoryCsv(req.user.shopId);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="motodesk-inventory.csv"');
  res.send(csv);
});

export const importCsv = asyncHandler(async (req, res) => {
  let csvText = req.body?.csvText;
  if (req.file?.buffer) {
    csvText = req.file.buffer.toString('utf-8');
  }
  if (!csvText) {
    throw new AppError('Please upload a CSV file or provide CSV text', 400);
  }
  const result = await inventoryService.importInventoryCsv(req.user.shopId, req.user.id, csvText);
  res.json({ success: true, data: result });
});
