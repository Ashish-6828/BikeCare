import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z
  .object({
    role: z.enum(['ADMIN', 'STAFF']).default('ADMIN'),
    shopName: z.string().optional(),
    shopCode: z.string().optional(),
    name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Valid email is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    phone: z.string().optional(),
    address: z.string().optional(),
    gstin: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'ADMIN' && (!data.shopName || data.shopName.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shopName'],
        message: 'Shop name is required for Admin registration',
      });
    }
    if (data.role === 'STAFF' && (!data.shopCode || data.shopCode.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shopCode'],
        message: 'Shop Code or Shop Email is required to join as Staff',
      });
    }
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const createStaffSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
});
