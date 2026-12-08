import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    recordedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true },
    category: { type: String, required: true },
    amount: { type: Number, required: true },
    expenseDate: { type: Date, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'],
      default: 'CASH',
    },
    notes: { type: String, default: null },
  },
  { timestamps: true }
);

expenseSchema.index({ shopId: 1, expenseDate: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
