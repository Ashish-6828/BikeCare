import mongoose from 'mongoose';

const stockTransactionSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: {
      type: String,
      enum: [
        'OPENING',
        'PURCHASE_RECEIVE',
        'SALE',
        'SERVICE_USE',
        'ADJUSTMENT_IN',
        'ADJUSTMENT_OUT',
        'RETURN',
      ],
      required: true,
    },
    quantityChange: { type: Number, required: true },
    previousQty: { type: Number, required: true },
    newQty: { type: Number, required: true },
    unitCost: { type: Number, default: null },
    referenceType: { type: String, default: null },
    referenceId: { type: String, default: null },
    notes: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockTransactionSchema.index({ shopId: 1, productId: 1 });
stockTransactionSchema.index({ shopId: 1, createdAt: -1 });

export const StockTransaction = mongoose.model('StockTransaction', stockTransactionSchema);
