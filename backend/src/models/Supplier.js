import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: null },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: null },
    address: { type: String, default: null },
    gstin: { type: String, default: null },
    notes: { type: String, default: null },
    totalPurchased: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    outstandingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

supplierSchema.index({ shopId: 1, name: 1 });

export const Supplier = mongoose.model('Supplier', supplierSchema);
