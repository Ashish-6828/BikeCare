import { Notification, AuditLog } from '../models/index.js';
import { sessionOpts } from '../config/database.js';

export function round2(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function escapeRegex(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function generateDocumentNumber(Model, field, prefix, shopId, session = null) {
  const year = new Date().getFullYear();
  const basePrefix = `${prefix}-${year}-`;

  const latest = await Model.findOne(
    { shopId, [field]: { $regex: `^${escapeRegex(basePrefix)}` } },
    { [field]: 1 },
    sessionOpts(session)
  ).sort({ createdAt: -1 });

  let nextNum = 1;
  if (latest && latest[field]) {
    const parts = String(latest[field]).split('-');
    const parsed = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(parsed)) {
      nextNum = parsed + 1;
    }
  }

  return `${basePrefix}${String(nextNum).padStart(3, '0')}`;
}

export async function createNotificationIfNeeded({ shopId, product, session = null }) {
  if (!product) return;
  const prodId = String(product._id || product.id);
  if (product.availableQty <= 0) {
    await Notification.create(
      [
        {
          shopId,
          type: 'OUT_OF_STOCK',
          title: `Out of Stock: ${product.name}`,
          message: `${product.name} (${product.sku}) has reached 0 units. Reorder immediately.`,
          link: '/inventory',
          metadata: { productId: prodId, sku: product.sku },
        },
      ],
      sessionOpts(session)
    );
  } else if (product.availableQty <= product.minStockLevel) {
    await Notification.create(
      [
        {
          shopId,
          type: 'LOW_STOCK',
          title: `Low Stock Alert: ${product.name}`,
          message: `${product.name} has ${product.availableQty} ${product.unit} remaining (min: ${product.minStockLevel}).`,
          link: '/inventory',
          metadata: { productId: prodId, sku: product.sku },
        },
      ],
      sessionOpts(session)
    );
  }
}

export async function logAudit({
  shopId,
  userId,
  action,
  entityType,
  entityId,
  details,
  ipAddress,
  session = null,
}) {
  try {
    await AuditLog.create(
      [
        {
          shopId,
          userId: userId || null,
          action,
          entityType,
          entityId: entityId ? String(entityId) : null,
          details: details || null,
          ipAddress: ipAddress || null,
        },
      ],
      sessionOpts(session)
    );
  } catch {
    // Non-blocking audit log fallback
  }
}
