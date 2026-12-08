import { z } from 'zod';

export const supplierSchema = z.object({
  name: z.string().min(2, 'Supplier name is required'),
  contactPerson: z.string().optional().nullable(),
  phone: z.string().min(7, 'Phone number is required'),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  address: z.string().optional().nullable(),
  gstin: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const supplierPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  method: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).default('BANK_TRANSFER'),
  purchaseId: z.string().optional().nullable(),
  referenceNumber: z.string().optional().nullable(),
  paymentDate: z.string().optional(),
  notes: z.string().optional().nullable(),
});

export const purchaseItemInputSchema = z.object({
  productId: z.string().min(1, 'Product is required'),
  orderedQty: z.coerce.number().int().positive('Ordered qty must be > 0'),
  purchasePrice: z.coerce.number().min(0, 'Purchase price must be >= 0'),
  gstRate: z.coerce.number().min(0).max(28).default(18),
});

export const createPurchaseSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  status: z.enum(['DRAFT', 'ORDERED']).default('ORDERED'),
  orderDate: z.string().optional(),
  expectedDeliveryDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z.array(purchaseItemInputSchema).min(1, 'At least one item is required'),
});

export const receivePurchaseSchema = z.object({
  items: z
    .array(
      z.object({
        purchaseItemId: z.string().min(1),
        receiveQty: z.coerce.number().int().min(0),
      })
    )
    .min(1, 'At least one receive item is required'),
  notes: z.string().optional().nullable(),
});
