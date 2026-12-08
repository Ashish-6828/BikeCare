import { z } from 'zod';

export const customerBikeSchema = z.object({
  brand: z.string().min(1, 'Bike brand is required'),
  model: z.string().min(1, 'Bike model is required'),
  registrationNumber: z.string().min(3, 'Registration number is required'),
  year: z.coerce.number().int().min(1980).max(2035).optional().nullable(),
  color: z.string().optional().nullable(),
  chassisNumber: z.string().optional().nullable(),
  engineNumber: z.string().optional().nullable(),
});

export const customerSchema = z.object({
  name: z.string().min(2, 'Customer name is required'),
  phone: z.string().min(7, 'Phone number is required'),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  bike: customerBikeSchema.optional(),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().optional().nullable(),
  invoiceDate: z.string().optional(),
  dueDate: z.string().optional().nullable(),
  discountAmount: z.coerce.number().min(0).default(0),
  gstRate: z.coerce.number().min(0).max(28).optional(),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).default('CASH'),
  referenceNumber: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive('Quantity must be > 0'),
        unitPrice: z.coerce.number().min(0).optional(),
        gstRate: z.coerce.number().min(0).max(28).optional(),
        discount: z.coerce.number().min(0).default(0),
      })
    )
    .min(1, 'At least one item is required'),
});

export const collectPaymentSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  invoiceId: z.string().optional().nullable(),
  serviceJobId: z.string().optional().nullable(),
  amount: z.coerce.number().positive('Payment amount must be > 0'),
  method: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).default('CASH'),
  referenceNumber: z.string().optional().nullable(),
  paymentDate: z.string().optional(),
  dueDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const expenseSchema = z.object({
  title: z.string().min(2, 'Expense title is required'),
  category: z.string().min(2, 'Category is required'),
  amount: z.coerce.number().positive('Amount must be > 0'),
  expenseDate: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).default('CASH'),
  notes: z.string().optional().nullable(),
});

export const createServiceJobSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  bikeId: z.string().min(1, 'Bike is required'),
  assignedMechanicId: z.string().optional().nullable(),
  odometerReading: z.coerce.number().int().min(0).optional().nullable(),
  serviceType: z.string().min(2, 'Service type is required'),
  complaints: z.string().optional().nullable(),
  workDone: z.string().optional().nullable(),
  status: z
    .enum(['RECEIVED', 'INSPECTION', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED'])
    .default('RECEIVED'),
  labourCharges: z.coerce.number().min(0).default(0),
  additionalCharges: z.coerce.number().min(0).default(0),
  discountAmount: z.coerce.number().min(0).default(0),
  gstRate: z.coerce.number().min(0).max(28).default(18),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).default('CASH'),
  serviceDate: z.string().optional(),
  notes: z.string().optional().nullable(),
  parts: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        unitPrice: z.coerce.number().min(0).optional(),
      })
    )
    .default([]),
});

export const updateServiceJobSchema = z.object({
  assignedMechanicId: z.string().optional().nullable(),
  odometerReading: z.coerce.number().int().min(0).optional().nullable(),
  serviceType: z.string().min(2).optional(),
  complaints: z.string().optional().nullable(),
  workDone: z.string().optional().nullable(),
  status: z
    .enum(['RECEIVED', 'INSPECTION', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'CANCELLED'])
    .optional(),
  labourCharges: z.coerce.number().min(0).optional(),
  additionalCharges: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  gstRate: z.coerce.number().min(0).max(28).optional(),
  notes: z.string().optional().nullable(),
  addParts: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        unitPrice: z.coerce.number().min(0).optional(),
      })
    )
    .optional(),
});
