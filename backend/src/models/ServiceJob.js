import mongoose from 'mongoose';

const servicePartSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  partName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true },
  purchasePrice: { type: Number, required: true },
  totalPrice: { type: Number, required: true },
});

const serviceJobSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    bikeId: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomerBike', required: true },
    assignedMechanicId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    jobCardNumber: { type: String, required: true },
    odometerReading: { type: Number, default: null },
    serviceType: { type: String, required: true },
    complaints: { type: String, default: null },
    workDone: { type: String, default: null },
    status: {
      type: String,
      enum: ['RECEIVED', 'INSPECTION', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'CANCELLED'],
      default: 'RECEIVED',
    },
    partsTotal: { type: Number, default: 0 },
    labourCharges: { type: Number, default: 0 },
    additionalCharges: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    totalBill: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    pendingAmount: { type: Number, default: 0 },
    serviceDate: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    notes: { type: String, default: null },
    parts: [servicePartSchema],
  },
  { timestamps: true }
);

serviceJobSchema.index({ shopId: 1, jobCardNumber: 1 }, { unique: true });
serviceJobSchema.index({ shopId: 1, status: 1 });
serviceJobSchema.index({ shopId: 1, serviceDate: -1 });

export const ServiceJob = mongoose.model('ServiceJob', serviceJobSchema);
