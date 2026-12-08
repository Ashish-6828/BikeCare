import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['ADMIN', 'STAFF'], default: 'STAFF' },
    phone: { type: String, default: null },
    avatarUrl: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    refreshTokenHash: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ shopId: 1, role: 1 });

export const User = mongoose.model('User', userSchema);
