import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, uppercase: true, trim: true },
    barcode: { type: String, default: null },
    brand: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, default: 18 },
    unit: { type: String, default: 'pcs' },
    availableQty: { type: Number, default: 0 },
    minStockLevel: { type: Number, default: 5 },
    storageLocation: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ shopId: 1, sku: 1 }, { unique: true });
productSchema.index({ shopId: 1, categoryId: 1 });
productSchema.index({ shopId: 1, availableQty: 1 });

export const Product = mongoose.model('Product', productSchema);
