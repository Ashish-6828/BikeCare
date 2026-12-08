import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().min(2, 'Category name is required'),
  description: z.string().optional().nullable(),
});

export const productSchema = z.object({
  name: z.string().min(2, 'Product name is required'),
  sku: z.string().min(2, 'SKU is required'),
  barcode: z.string().optional().nullable(),
  brand: z.string().min(1, 'Brand is required'),
  categoryId: z.string().min(1, 'Category is required'),
  supplierId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  purchasePrice: z.coerce.number().min(0, 'Purchase price must be >= 0'),
  sellingPrice: z.coerce.number().min(0, 'Selling price must be >= 0'),
  gstRate: z.coerce.number().min(0).max(28).default(18),
  unit: z.string().default('pcs'),
  availableQty: z.coerce.number().int().min(0).default(0),
  minStockLevel: z.coerce.number().int().min(0).default(5),
  storageLocation: z.string().optional().nullable(),
});

export const updateProductSchema = productSchema.partial();

export const stockAdjustSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  type: z.enum(['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'RETURN']),
  quantity: z.coerce.number().int().positive('Quantity must be greater than 0'),
  unitCost: z.coerce.number().min(0).optional(),
  notes: z.string().min(2, 'Reason / notes required for stock adjustment'),
});
