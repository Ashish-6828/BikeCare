import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: null },
    address: { type: String, default: null },
    notes: { type: String, default: null },
    totalPurchases: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    outstandingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

customerSchema.index({ shopId: 1, phone: 1 }, { unique: true });
customerSchema.index({ shopId: 1, outstandingBalance: -1 });

export const Customer = mongoose.model('Customer', customerSchema);

const customerBikeSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    brand: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, uppercase: true, trim: true },
    year: { type: Number, default: null },
    chassisNumber: { type: String, default: null },
    engineNumber: { type: String, default: null },
    color: { type: String, default: null },
  },
  { timestamps: true }
);

customerBikeSchema.index({ shopId: 1, registrationNumber: 1 }, { unique: true });

export const CustomerBike = mongoose.model('CustomerBike', customerBikeSchema);
