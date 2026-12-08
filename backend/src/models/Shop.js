import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    phone: { type: String, default: null },
    email: { type: String, default: null },
    address: { type: String, default: null },
    gstin: { type: String, default: null },
    logoUrl: { type: String, default: null },
    currency: { type: String, default: 'INR' },
  },
  { timestamps: true }
);

export const Shop = mongoose.model('Shop', shopSchema);
