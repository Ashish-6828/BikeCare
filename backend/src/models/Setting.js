import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dashboardTitle: { type: String, default: 'MotoDesk Pro' },
    shopName: { type: String, default: 'Shree Ganesh MotoCare' },
    shopLogoUrl: { type: String, default: null },
    themeMode: { type: String, default: 'dark' },
    accentColor: { type: String, default: '#f97316' },
    fontFamily: { type: String, default: 'Inter' },
    sidebarCollapsed: { type: Boolean, default: false },
    widgetVisibility: { type: mongoose.Schema.Types.Mixed, default: {} },
    widgetOrder: { type: [String], default: [] },
    currency: { type: String, default: 'INR' },
    language: { type: String, default: 'en' },
    gstDefaultRate: { type: Number, default: 18 },
    allowNegativeStock: { type: Boolean, default: false },
    notificationsEnabled: { type: Boolean, default: true },
    lowStockAlerts: { type: Boolean, default: true },
    paymentReminders: { type: Boolean, default: true },
  },
  { timestamps: true }
);

settingSchema.index({ shopId: 1, userId: 1 }, { unique: true });

export const Setting = mongoose.model('Setting', settingSchema);
