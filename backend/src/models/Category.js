import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    description: { type: String, default: null },
  },
  { timestamps: true }
);

categorySchema.index({ shopId: 1, slug: 1 }, { unique: true });

export const Category = mongoose.model('Category', categorySchema);
