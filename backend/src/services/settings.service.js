import { runInTransaction, sessionOpts } from '../config/database.js';
import { User, Shop, Setting, Notification } from '../models/index.js';
import { AppError } from '../utils/errors.js';

export async function getUserSettings(shopId, userId) {
  const [user, shop, settings, notifications] = await Promise.all([
    User.findById(userId).select('name email phone role avatarUrl'),
    Shop.findById(shopId),
    Setting.findOne({ shopId, userId }),
    Notification.find({ shopId }).sort({ createdAt: -1 }).limit(25),
  ]);

  if (settings && settings.dashboardTitle === 'MotoDesk Pro') {
    settings.dashboardTitle = 'MV OIL';
    await settings.save();
  }

  return {
    user: user ? user.toJSON() : null,
    shop: shop ? shop.toJSON() : null,
    settings: settings ? settings.toJSON() : null,
    notifications: notifications.map((n) => n.toJSON()),
  };
}

export async function updateUserSettings(shopId, userId, role, data) {
  return runInTransaction(async (session) => {
    if (data.userName || data.userPhone !== undefined) {
      const userUpdate = {};
      if (data.userName) userUpdate.name = data.userName.trim();
      if (data.userPhone !== undefined) userUpdate.phone = data.userPhone;
      await User.findByIdAndUpdate(userId, userUpdate, sessionOpts(session));
    }

    if (
      role === 'ADMIN' &&
      (data.shopName ||
        data.shopPhone !== undefined ||
        data.shopEmail !== undefined ||
        data.shopAddress !== undefined ||
        data.shopGstin !== undefined)
    ) {
      const shopUpdate = {};
      if (data.shopName) shopUpdate.name = data.shopName.trim();
      if (data.shopPhone !== undefined) shopUpdate.phone = data.shopPhone;
      if (data.shopEmail !== undefined) shopUpdate.email = data.shopEmail;
      if (data.shopAddress !== undefined) shopUpdate.address = data.shopAddress;
      if (data.shopGstin !== undefined) shopUpdate.gstin = data.shopGstin;
      if (data.currency) shopUpdate.currency = data.currency;
      await Shop.findByIdAndUpdate(shopId, shopUpdate, sessionOpts(session));
    }

    const settingFields = {};
    const allowed = [
      'dashboardTitle',
      'shopName',
      'themeMode',
      'accentColor',
      'fontFamily',
      'sidebarCollapsed',
      'widgetVisibility',
      'widgetOrder',
      'currency',
      'language',
      'gstDefaultRate',
      'allowNegativeStock',
      'notificationsEnabled',
      'lowStockAlerts',
      'paymentReminders',
    ];
    for (const key of allowed) {
      if (data[key] !== undefined) settingFields[key] = data[key];
    }

    const settings = await Setting.findOneAndUpdate(
      { shopId, userId },
      { $set: settingFields },
      { new: true, upsert: true, ...sessionOpts(session) }
    );

    const [shop, user] = await Promise.all([
      Shop.findById(shopId, null, sessionOpts(session)),
      User.findById(userId, 'name email phone role avatarUrl', sessionOpts(session)),
    ]);

    return {
      user: user ? user.toJSON() : null,
      shop: shop ? shop.toJSON() : null,
      settings: settings ? settings.toJSON() : null,
    };
  });
}

export async function updateShopLogo(shopId, _userId, logoUrl) {
  if (!logoUrl) throw new AppError('Logo image is required', 400);
  const [shop] = await Promise.all([
    Shop.findByIdAndUpdate(shopId, { logoUrl }, { new: true }),
    Setting.updateMany({ shopId }, { shopLogoUrl: logoUrl }),
  ]);
  return shop ? shop.toJSON() : null;
}

export async function listNotifications(shopId) {
  const docs = await Notification.find({ shopId }).sort({ createdAt: -1 }).limit(40);
  return docs.map((n) => n.toJSON());
}

export async function markNotificationRead(shopId, notificationId) {
  await Notification.updateMany({ _id: notificationId, shopId }, { isRead: true });
}

export async function markAllNotificationsRead(shopId) {
  await Notification.updateMany({ shopId, isRead: false }, { isRead: true });
}
