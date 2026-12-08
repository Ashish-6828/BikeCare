import mongoose from 'mongoose';

const purchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  orderedQty: { type: Number, required: true, min: 1 },
  receivedQty: { type: Number, default: 0, min: 0 },
  purchasePrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, default: 18 },
  totalCost: { type: Number, required: true, min: 0 },
});

const purchaseSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    createdById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    poNumber: { type: String, required: true },
    orderDate: { type: Date, default: Date.now },
    expectedDeliveryDate: { type: Date, default: null },
    receivedDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
      default: 'DRAFT',
    },
    subtotal: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    notes: { type: String, default: null },
    items: [purchaseItemSchema],
  },
  { timestamps: true }
);

purchaseSchema.index({ shopId: 1, poNumber: 1 }, { unique: true });
purchaseSchema.index({ shopId: 1, status: 1 });

export const Purchase = mongoose.model('Purchase', purchaseSchema);
