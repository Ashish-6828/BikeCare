import mongoose from 'mongoose';
import { runInTransaction, sessionOpts } from '../config/database.js';
import { Category, Product, Supplier, StockTransaction, Setting } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import {
  round2,
  slugify,
  escapeRegex,
  createNotificationIfNeeded,
  logAudit,
} from '../utils/formatters.js';

function formatProductDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  const cat = obj.categoryId && typeof obj.categoryId === 'object' ? obj.categoryId : null;
  const sup = obj.supplierId && typeof obj.supplierId === 'object' ? obj.supplierId : null;
  return {
    ...obj,
    id: String(obj.id || obj._id),
    categoryId: cat ? String(cat.id || cat._id) : obj.categoryId ? String(obj.categoryId) : null,
    supplierId: sup ? String(sup.id || sup._id) : obj.supplierId ? String(obj.supplierId) : null,
    category: cat ? { id: String(cat.id || cat._id), name: cat.name } : null,
    supplier: sup ? { id: String(sup.id || sup._id), name: sup.name } : null,
  };
}

export async function listCategories(shopId) {
  const [categories, counts] = await Promise.all([
    Category.find({ shopId }).sort({ name: 1 }),
    Product.aggregate([
      { $match: { shopId: new mongoose.Types.ObjectId(shopId), isActive: true } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return categories.map((c) => ({
    ...c.toJSON(),
    _count: { products: countMap.get(String(c._id)) || 0 },
  }));
}

export async function createCategory(shopId, data) {
  const slug = slugify(data.name);
  if (!slug) throw new AppError('Invalid category name', 400);

  const cat = await Category.create({
    shopId,
    name: data.name.trim(),
    slug,
    description: data.description || null,
  });
  return cat.toJSON();
}

export async function deleteCategory(shopId, categoryId) {
  const cat = await Category.findOne({ _id: categoryId, shopId });
  if (!cat) throw new AppError('Category not found', 404);

  const prodCount = await Product.countDocuments({ shopId, categoryId, isActive: true });
  if (prodCount > 0) {
    throw new AppError('Cannot delete category with existing products', 400);
  }
  await Category.deleteOne({ _id: categoryId });
}

export async function listProducts(shopId, query = {}) {
  const { search, categoryId, brand, stockStatus } = query;
  const filter = { shopId, isActive: true };

  if (categoryId && categoryId !== 'all') {
    filter.categoryId = categoryId;
  }
  if (brand && brand !== 'all') {
    filter.brand = { $regex: `^${escapeRegex(brand)}$`, $options: 'i' };
  }
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { sku: rx }, { barcode: rx }, { brand: rx }];
  }

  const docs = await Product.find(filter)
    .populate('categoryId', 'name')
    .populate('supplierId', 'name')
    .sort({ updatedAt: -1 });

  let products = docs.map(formatProductDoc);

  if (stockStatus === 'low') {
    products = products.filter((p) => p.availableQty > 0 && p.availableQty <= p.minStockLevel);
  } else if (stockStatus === 'out') {
    products = products.filter((p) => p.availableQty <= 0);
  } else if (stockStatus === 'in') {
    products = products.filter((p) => p.availableQty > p.minStockLevel);
  }

  return products;
}

export async function getProductById(shopId, productId) {
  const doc = await Product.findOne({ _id: productId, shopId })
    .populate('categoryId')
    .populate('supplierId');
  if (!doc) throw new AppError('Product not found', 404);

  const txs = await StockTransaction.find({ shopId, productId })
    .populate('userId', 'name')
    .sort({ createdAt: -1 })
    .limit(30);

  return {
    ...formatProductDoc(doc),
    stockTransactions: txs.map((t) => {
      const obj = t.toJSON();
      return {
        ...obj,
        user: obj.userId && typeof obj.userId === 'object' ? obj.userId : null,
      };
    }),
  };
}

export async function createProduct(shopId, userId, data) {
  const category = await Category.findOne({ _id: data.categoryId, shopId });
  if (!category) throw new AppError('Invalid category for this shop', 400);

  if (data.supplierId) {
    const supplier = await Supplier.findOne({ _id: data.supplierId, shopId });
    if (!supplier) throw new AppError('Invalid supplier for this shop', 400);
  }

  return runInTransaction(async (session) => {
    const [product] = await Product.create(
      [
        {
          shopId,
          categoryId: data.categoryId,
          supplierId: data.supplierId || null,
          name: data.name.trim(),
          sku: data.sku.trim().toUpperCase(),
          barcode: data.barcode || null,
          brand: data.brand.trim(),
          description: data.description || null,
          imageUrl: data.imageUrl || null,
          purchasePrice: Number(data.purchasePrice),
          sellingPrice: Number(data.sellingPrice),
          gstRate: data.gstRate ?? 18,
          unit: data.unit || 'pcs',
          availableQty: Number(data.availableQty ?? 0),
          minStockLevel: Number(data.minStockLevel ?? 5),
          storageLocation: data.storageLocation || null,
        },
      ],
      sessionOpts(session)
    );

    if (product.availableQty > 0) {
      await StockTransaction.create(
        [
          {
            shopId,
            productId: product._id,
            userId,
            type: 'OPENING',
            quantityChange: product.availableQty,
            previousQty: 0,
            newQty: product.availableQty,
            unitCost: product.purchasePrice,
            referenceType: 'PRODUCT_CREATE',
            referenceId: String(product._id),
            notes: 'Opening stock added on product creation',
          },
        ],
        sessionOpts(session)
      );
    }

    await createNotificationIfNeeded({ shopId, product, session });
    await logAudit({
      shopId,
      userId,
      action: 'PRODUCT_CREATE',
      entityType: 'Product',
      entityId: product._id,
      details: { sku: product.sku, name: product.name },
      session,
    });

    const populated = await Product.findById(product._id, null, sessionOpts(session))
      .populate('categoryId', 'name')
      .populate('supplierId', 'name');
    return formatProductDoc(populated);
  });
}

export async function updateProduct(shopId, userId, productId, data) {
  const existing = await Product.findOne({ _id: productId, shopId });
  if (!existing) throw new AppError('Product not found', 404);

  const updateData = { ...data };
  if (updateData.sku) updateData.sku = updateData.sku.trim().toUpperCase();
  if (updateData.supplierId === '') updateData.supplierId = null;
  delete updateData.availableQty;

  const updated = await Product.findByIdAndUpdate(productId, updateData, { new: true })
    .populate('categoryId', 'name')
    .populate('supplierId', 'name');

  await logAudit({
    shopId,
    userId,
    action: 'PRODUCT_UPDATE',
    entityType: 'Product',
    entityId: updated._id,
    details: { sku: updated.sku },
  });

  return formatProductDoc(updated);
}

export async function deleteProduct(shopId, userId, productId) {
  const existing = await Product.findOne({ _id: productId, shopId });
  if (!existing) throw new AppError('Product not found', 404);

  await Product.findByIdAndUpdate(productId, { isActive: false });
  await logAudit({
    shopId,
    userId,
    action: 'PRODUCT_ARCHIVE',
    entityType: 'Product',
    entityId: productId,
  });
}

export async function adjustStock(shopId, userId, { productId, type, quantity, unitCost, notes }) {
  return runInTransaction(async (session) => {
    const product = await Product.findOne(
      { _id: productId, shopId, isActive: true },
      null,
      sessionOpts(session)
    );
    if (!product) throw new AppError('Product not found', 404);

    const setting = await Setting.findOne({ shopId, userId }, null, sessionOpts(session));
    const allowNegative = Boolean(setting?.allowNegativeStock);

    const isAddition = type === 'ADJUSTMENT_IN' || type === 'RETURN';
    const quantityChange = isAddition ? quantity : -quantity;
    const previousQty = product.availableQty;
    const newQty = previousQty + quantityChange;

    if (!allowNegative && newQty < 0) {
      throw new AppError(
        `Insufficient stock for ${product.name}. Available: ${previousQty}, requested deduction: ${quantity}`,
        400
      );
    }

    product.availableQty = newQty;
    await product.save(sessionOpts(session));

    const [txRecord] = await StockTransaction.create(
      [
        {
          shopId,
          productId: product._id,
          userId,
          type,
          quantityChange,
          previousQty,
          newQty,
          unitCost: unitCost ?? product.purchasePrice,
          referenceType: 'MANUAL_ADJUSTMENT',
          notes,
        },
      ],
      sessionOpts(session)
    );

    await createNotificationIfNeeded({ shopId, product, session });
    await logAudit({
      shopId,
      userId,
      action: 'STOCK_ADJUST',
      entityType: 'Product',
      entityId: product._id,
      details: { type, quantityChange, previousQty, newQty, notes },
      session,
    });

    const populated = await Product.findById(product._id, null, sessionOpts(session))
      .populate('categoryId', 'name')
      .populate('supplierId', 'name');

    return { product: formatProductDoc(populated), transaction: txRecord.toJSON() };
  });
}

export async function getStockHistory(shopId, { productId, limit = 100 } = {}) {
  const filter = { shopId };
  if (productId) filter.productId = productId;

  const docs = await StockTransaction.find(filter)
    .populate('productId', 'name sku unit brand')
    .populate('userId', 'name')
    .sort({ createdAt: -1 })
    .limit(Number(limit));

  return docs.map((t) => {
    const obj = t.toJSON();
    return {
      ...obj,
      product: obj.productId && typeof obj.productId === 'object' ? obj.productId : null,
      user: obj.userId && typeof obj.userId === 'object' ? obj.userId : null,
    };
  });
}

export async function getInventoryValuation(shopId) {
  const products = await Product.find({ shopId, isActive: true }).populate('categoryId', 'name');

  let totalUnits = 0;
  let totalCostValue = 0;
  let totalRetailValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  const byCategory = {};

  for (const p of products) {
    const qty = Math.max(0, p.availableQty);
    const costVal = qty * Number(p.purchasePrice);
    const retailVal = qty * Number(p.sellingPrice);

    totalUnits += qty;
    totalCostValue += costVal;
    totalRetailValue += retailVal;

    if (p.availableQty <= 0) outOfStockCount += 1;
    else if (p.availableQty <= p.minStockLevel) lowStockCount += 1;

    const catName = p.categoryId?.name || 'Uncategorized';
    if (!byCategory[catName]) {
      byCategory[catName] = {
        category: catName,
        skuCount: 0,
        totalUnits: 0,
        costValue: 0,
        retailValue: 0,
      };
    }
    byCategory[catName].skuCount += 1;
    byCategory[catName].totalUnits += qty;
    byCategory[catName].costValue = round2(byCategory[catName].costValue + costVal);
    byCategory[catName].retailValue = round2(byCategory[catName].retailValue + retailVal);
  }

  return {
    totalSkus: products.length,
    totalUnits,
    totalCostValue: round2(totalCostValue),
    totalRetailValue: round2(totalRetailValue),
    potentialMargin: round2(totalRetailValue - totalCostValue),
    lowStockCount,
    outOfStockCount,
    byCategory: Object.values(byCategory),
  };
}

export async function exportInventoryCsv(shopId) {
  const products = await Product.find({ shopId, isActive: true })
    .populate('categoryId', 'name')
    .populate('supplierId', 'name')
    .sort({ name: 1 });

  const header = [
    'Name',
    'SKU',
    'Barcode',
    'Brand',
    'Category',
    'Supplier',
    'PurchasePrice',
    'SellingPrice',
    'GSTRate',
    'Unit',
    'AvailableQty',
    'MinStockLevel',
    'StorageLocation',
  ].join(',');

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = products.map((p) =>
    [
      p.name,
      p.sku,
      p.barcode || '',
      p.brand,
      p.categoryId?.name || '',
      p.supplierId?.name || '',
      p.purchasePrice,
      p.sellingPrice,
      p.gstRate,
      p.unit,
      p.availableQty,
      p.minStockLevel,
      p.storageLocation || '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

function parseCsvLines(csvText) {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const parseLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
}

export async function importInventoryCsv(shopId, userId, csvText) {
  const rows = parseCsvLines(csvText);
  if (!rows.length) {
    throw new AppError('CSV file has no data rows', 400);
  }

  return runInTransaction(async (session) => {
    let createdCount = 0;
    let updatedCount = 0;

    let defaultCat = await Category.findOne({ shopId }, null, sessionOpts(session));
    if (!defaultCat) {
      [defaultCat] = await Category.create(
        [{ shopId, name: 'Spare Parts', slug: 'spare-parts' }],
        sessionOpts(session)
      );
    }

    for (const row of rows) {
      const name = row.name || row.productname;
      const sku = (row.sku || '').toUpperCase();
      if (!name || !sku) continue;

      const catName = row.category || '';
      let categoryId = defaultCat._id;
      if (catName) {
        const catSlug = slugify(catName);
        let cat = await Category.findOne({ shopId, slug: catSlug }, null, sessionOpts(session));
        if (!cat) {
          [cat] = await Category.create(
            [{ shopId, name: catName, slug: catSlug }],
            sessionOpts(session)
          );
        }
        categoryId = cat._id;
      }

      const purchasePrice = Number(row.purchaseprice || 0);
      const sellingPrice = Number(row.sellingprice || 0);
      const qty = Math.max(0, parseInt(row.availableqty || row.quantity || '0', 10) || 0);
      const minStock = Math.max(0, parseInt(row.minstocklevel || '5', 10) || 5);

      const existing = await Product.findOne({ shopId, sku }, null, sessionOpts(session));

      if (existing) {
        const diff = qty - existing.availableQty;
        const prevQty = existing.availableQty;
        existing.name = name;
        existing.brand = row.brand || existing.brand;
        existing.categoryId = categoryId;
        if (purchasePrice) existing.purchasePrice = purchasePrice;
        if (sellingPrice) existing.sellingPrice = sellingPrice;
        existing.availableQty = qty;
        existing.minStockLevel = minStock;
        existing.storageLocation = row.storagelocation || existing.storageLocation;
        existing.isActive = true;
        await existing.save(sessionOpts(session));

        if (diff !== 0) {
          await StockTransaction.create(
            [
              {
                shopId,
                productId: existing._id,
                userId,
                type: diff > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
                quantityChange: diff,
                previousQty: prevQty,
                newQty: qty,
                unitCost: purchasePrice || existing.purchasePrice,
                referenceType: 'CSV_IMPORT',
                notes: 'Updated via CSV import',
              },
            ],
            sessionOpts(session)
          );
        }
        updatedCount++;
      } else {
        const [product] = await Product.create(
          [
            {
              shopId,
              categoryId,
              name,
              sku,
              barcode: row.barcode || null,
              brand: row.brand || 'Hero Genuine',
              purchasePrice,
              sellingPrice,
              gstRate: Number(row.gstrate || 18),
              unit: row.unit || 'pcs',
              availableQty: qty,
              minStockLevel: minStock,
              storageLocation: row.storagelocation || null,
            },
          ],
          sessionOpts(session)
        );
        if (qty > 0) {
          await StockTransaction.create(
            [
              {
                shopId,
                productId: product._id,
                userId,
                type: 'OPENING',
                quantityChange: qty,
                previousQty: 0,
                newQty: qty,
                unitCost: purchasePrice,
                referenceType: 'CSV_IMPORT',
                notes: 'Imported via CSV',
              },
            ],
            sessionOpts(session)
          );
        }
        createdCount++;
      }
    }

    return { createdCount, updatedCount, totalProcessed: createdCount + updatedCount };
  });
}
