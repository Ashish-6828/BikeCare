import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { runInTransaction, sessionOpts } from '../config/database.js';
import { User, Shop, Setting, Category } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { slugify, logAudit } from '../utils/formatters.js';

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      shopId: String(user.shopId),
      role: user.role,
      email: user.email,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      shopId: String(user.shopId),
      type: 'refresh',
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

async function buildAuthPayload(userId) {
  const userDoc = await User.findById(userId).select(
    '-passwordHash -refreshTokenHash'
  );
  if (!userDoc) throw new AppError('User not found', 404);

  const [shopDoc, settingsDoc] = await Promise.all([
    Shop.findById(userDoc.shopId),
    Setting.findOne({ shopId: userDoc.shopId, userId: userDoc._id }),
  ]);

  const user = userDoc.toJSON();
  const shop = shopDoc ? shopDoc.toJSON() : null;
  const settings = settingsDoc ? settingsDoc.toJSON() : null;

  return { user: { ...user, shop }, shop, settings };
}

export async function loginUser({ email, password, ipAddress }) {
  const user = await User.findOne({ email: email.toLowerCase().trim() });

  if (!user || !user.isActive) {
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

  user.refreshTokenHash = refreshTokenHash;
  user.lastLoginAt = new Date();
  await user.save();

  await logAudit({
    shopId: user.shopId,
    userId: user._id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    ipAddress,
  });

  const payload = await buildAuthPayload(user._id);
  return { ...payload, accessToken, refreshToken };
}

export async function registerShopAndAdmin(data) {
  const email = data.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const role = data.role === 'STAFF' ? 'STAFF' : 'ADMIN';
  const passwordHash = await bcrypt.hash(data.password, 10);

  if (role === 'STAFF') {
    const code = (data.shopCode || '').trim().toLowerCase();
    const targetShop = await Shop.findOne({
      $or: [{ slug: code }, { email: code }],
    });
    if (!targetShop) {
      throw new AppError(
        'Workshop not found for that Shop Code / Email. Ask your Shop Admin for the Shop Code in Settings.',
        404
      );
    }

    const createdUser = await runInTransaction(async (session) => {
      const [user] = await User.create(
        [
          {
            shopId: targetShop._id,
            name: data.name.trim(),
            email,
            passwordHash,
            role: 'STAFF',
            phone: data.phone || null,
          },
        ],
        sessionOpts(session)
      );

      await Setting.create(
        [
          {
            shopId: targetShop._id,
            userId: user._id,
            dashboardTitle: 'MotoDesk Pro',
            shopName: targetShop.name,
            widgetVisibility: {
              kpis: true,
              salesOverview: true,
              monthlyRevenue: true,
              topProducts: true,
              recentTransactions: true,
              recentCustomers: true,
              recentServices: true,
              pendingPayments: true,
            },
            widgetOrder: [
              'kpis',
              'salesOverview',
              'monthlyRevenue',
              'topProducts',
              'recentTransactions',
              'recentServices',
              'pendingPayments',
              'recentCustomers',
            ],
          },
        ],
        sessionOpts(session)
      );

      return user;
    });

    const accessToken = signAccessToken(createdUser);
    const refreshToken = signRefreshToken(createdUser);
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

    await User.findByIdAndUpdate(createdUser._id, {
      refreshTokenHash,
      lastLoginAt: new Date(),
    });

    const payload = await buildAuthPayload(createdUser._id);
    return { ...payload, accessToken, refreshToken };
  }

  const baseSlug = slugify(data.shopName) || 'motodesk-shop';
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const created = await runInTransaction(async (session) => {
    const [shop] = await Shop.create(
      [
        {
          name: data.shopName.trim(),
          slug,
          phone: data.phone || null,
          email,
          address: data.address || null,
          gstin: data.gstin || null,
        },
      ],
      sessionOpts(session)
    );

    const [user] = await User.create(
      [
        {
          shopId: shop._id,
          name: data.name.trim(),
          email,
          passwordHash,
          role: 'ADMIN',
          phone: data.phone || null,
        },
      ],
      sessionOpts(session)
    );

    await Setting.create(
      [
        {
          shopId: shop._id,
          userId: user._id,
          dashboardTitle: 'MotoDesk Pro',
          shopName: shop.name,
          widgetVisibility: {
            kpis: true,
            salesOverview: true,
            monthlyRevenue: true,
            topProducts: true,
            recentTransactions: true,
            recentCustomers: true,
            recentServices: true,
            pendingPayments: true,
          },
          widgetOrder: [
            'kpis',
            'salesOverview',
            'monthlyRevenue',
            'topProducts',
            'recentTransactions',
            'recentServices',
            'pendingPayments',
            'recentCustomers',
          ],
        },
      ],
      sessionOpts(session)
    );

    await Category.insertMany(
      [
        { shopId: shop._id, name: 'Engine Oil & Lubricants', slug: 'engine-oil-lubricants' },
        { shopId: shop._id, name: 'Spare Parts', slug: 'spare-parts' },
      ],
      sessionOpts(session)
    );

    return { shop, user };
  });

  const accessToken = signAccessToken(created.user);
  const refreshToken = signRefreshToken(created.user);
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

  await User.findByIdAndUpdate(created.user._id, {
    refreshTokenHash,
    lastLoginAt: new Date(),
  });

  const payload = await buildAuthPayload(created.user._id);
  return { ...payload, accessToken, refreshToken };
}

export async function refreshAuthToken(token) {
  if (!token) {
    throw new AppError('Refresh token is missing', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtRefreshSecret);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw new AppError('Session invalid. Please login again.', 401);
  }

  const matches = await bcrypt.compare(token, user.refreshTokenHash);
  if (!matches) {
    throw new AppError('Refresh token mismatch. Please login again.', 401);
  }

  const accessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  const refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);

  user.refreshTokenHash = refreshTokenHash;
  await user.save();

  const payload = await buildAuthPayload(user._id);
  return { ...payload, accessToken, refreshToken: newRefreshToken };
}

export async function logoutUser(userId) {
  if (!userId) return;
  await User.findByIdAndUpdate(userId, { refreshTokenHash: null });
}

export async function getCurrentUser(userId) {
  return buildAuthPayload(userId);
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
}

export async function listShopStaff(shopId) {
  const docs = await User.find({ shopId })
    .select('name email role phone isActive lastLoginAt createdAt')
    .sort({ createdAt: 1 });
  return docs.map((d) => d.toJSON());
}

export async function createShopStaff(shopId, data) {
  const email = data.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('A user with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  return runInTransaction(async (session) => {
    const [user] = await User.create(
      [
        {
          shopId,
          name: data.name.trim(),
          email,
          passwordHash,
          role: data.role || 'STAFF',
          phone: data.phone || null,
        },
      ],
      sessionOpts(session)
    );

    const shop = await Shop.findById(shopId, null, sessionOpts(session));

    await Setting.create(
      [
        {
          shopId,
          userId: user._id,
          dashboardTitle: 'MotoDesk Pro',
          shopName: shop?.name || 'MotoDesk Pro',
          widgetVisibility: {
            kpis: true,
            salesOverview: true,
            monthlyRevenue: true,
            topProducts: true,
            recentTransactions: true,
            recentCustomers: true,
            recentServices: true,
            pendingPayments: true,
          },
          widgetOrder: [
            'kpis',
            'salesOverview',
            'monthlyRevenue',
            'topProducts',
            'recentTransactions',
            'recentServices',
            'pendingPayments',
            'recentCustomers',
          ],
        },
      ],
      sessionOpts(session)
    );

    const obj = user.toJSON();
    delete obj.passwordHash;
    delete obj.refreshTokenHash;
    return obj;
  });
}
