import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    serviceJobId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceJob', default: null },
    purchaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', default: null },
    receivedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    direction: { type: String, enum: ['INCOMING', 'OUTGOING'], default: 'INCOMING' },
    amount: { type: Number, required: true },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'],
      default: 'CASH',
    },
    referenceNumber: { type: String, default: null },
    paymentDate: { type: Date, default: Date.now },
    dueDate: { type: Date, default: null },
    notes: { type: String, default: null },
    receiptNumber: { type: String, required: true },
  },
  { timestamps: true }
);

paymentSchema.index({ shopId: 1, receiptNumber: 1 }, { unique: true });
paymentSchema.index({ shopId: 1, direction: 1, paymentDate: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
