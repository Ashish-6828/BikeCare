import { runInTransaction, sessionOpts } from '../config/database.js';
import { Purchase, Supplier, Product, StockTransaction, Payment } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import {
  round2,
  escapeRegex,
  generateDocumentNumber,
  createNotificationIfNeeded,
  logAudit,
} from '../utils/formatters.js';

function formatPurchaseDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  const sup = obj.supplierId && typeof obj.supplierId === 'object' ? obj.supplierId : null;
  const creator = obj.createdById && typeof obj.createdById === 'object' ? obj.createdById : null;
  return {
    ...obj,
    supplierId: sup ? String(sup.id || sup._id) : String(obj.supplierId),
    supplier: sup,
    createdBy: creator,
    items: (obj.items || []).map((it) => {
      const prod = it.productId && typeof it.productId === 'object' ? it.productId : null;
      return {
        ...it,
        id: String(it.id || it._id),
        productId: prod ? String(prod.id || prod._id) : String(it.productId),
        product: prod,
      };
    }),
  };
}

export async function listPurchases(shopId, query = {}) {
  const { status, supplierId, search } = query;
  const filter = { shopId };

  if (status && status !== 'all') filter.status = status;
  if (supplierId && supplierId !== 'all') filter.supplierId = supplierId;

  const docs = await Purchase.find(filter)
    .populate('supplierId', 'name phone')
    .populate('createdById', 'name')
    .populate('items.productId', 'name sku unit availableQty')
    .sort({ createdAt: -1 });

  let list = docs.map(formatPurchaseDoc);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (po) =>
        po.poNumber.toLowerCase().includes(q) ||
        po.supplier?.name?.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function getPurchaseById(shopId, purchaseId) {
  const doc = await Purchase.findOne({ _id: purchaseId, shopId })
    .populate('supplierId')
    .populate('createdById', 'name')
    .populate('items.productId');
  if (!doc) throw new AppError('Purchase order not found', 404);

  const payments = await Payment.find({ shopId, purchaseId }).sort({ paymentDate: -1 });
  return {
    ...formatPurchaseDoc(doc),
    payments: payments.map((p) => p.toJSON()),
  };
}

export async function createPurchase(shopId, userId, data) {
  const supplier = await Supplier.findOne({ _id: data.supplierId, shopId });
  if (!supplier) throw new AppError('Supplier not found', 404);

  return runInTransaction(async (session) => {
    const poNumber = await generateDocumentNumber(
      Purchase,
      'poNumber',
      'PO',
      shopId,
      session
    );

    let subtotal = 0;
    let gstAmount = 0;
    const preparedItems = [];

    for (const item of data.items) {
      const product = await Product.findOne(
        { _id: item.productId, shopId },
        null,
        sessionOpts(session)
      );
      if (!product) throw new AppError(`Product ${item.productId} not found`, 404);

      const lineBase = round2(item.orderedQty * item.purchasePrice);
      const gstRate = item.gstRate ?? Number(product.gstRate);
      const lineGst = round2((lineBase * gstRate) / 100);
      const totalCost = round2(lineBase + lineGst);

      subtotal += lineBase;
      gstAmount += lineGst;

      preparedItems.push({
        productId: product._id,
        orderedQty: item.orderedQty,
        receivedQty: 0,
        purchasePrice: item.purchasePrice,
        gstRate,
        totalCost,
      });
    }

    const totalAmount = round2(subtotal + gstAmount);

    const [purchase] = await Purchase.create(
      [
        {
          shopId,
          supplierId: supplier._id,
          createdById: userId,
          poNumber,
          orderDate: data.orderDate ? new Date(data.orderDate) : new Date(),
          expectedDeliveryDate: data.expectedDeliveryDate
            ? new Date(data.expectedDeliveryDate)
            : null,
          status: data.status || 'ORDERED',
          subtotal: round2(subtotal),
          gstAmount: round2(gstAmount),
          totalAmount,
          notes: data.notes || null,
          items: preparedItems,
        },
      ],
      sessionOpts(session)
    );

    await logAudit({
      shopId,
      userId,
      action: 'PURCHASE_CREATE',
      entityType: 'Purchase',
      entityId: purchase._id,
      details: { poNumber, status: purchase.status, totalAmount },
      session,
    });

    const populated = await Purchase.findById(purchase._id, null, sessionOpts(session))
      .populate('supplierId', 'name')
      .populate('items.productId', 'name sku');
    return formatPurchaseDoc(populated);
  });
}

export async function updatePurchaseStatus(shopId, userId, purchaseId, status) {
  const purchase = await Purchase.findOne({ _id: purchaseId, shopId });
  if (!purchase) throw new AppError('Purchase order not found', 404);

  if (purchase.status === 'RECEIVED' && status === 'CANCELLED') {
    throw new AppError('Cannot cancel an already received purchase order', 400);
  }
  if (purchase.status === 'PARTIALLY_RECEIVED' && status === 'CANCELLED') {
    throw new AppError('Cannot cancel a partially received purchase order', 400);
  }

  const prevStatus = purchase.status;
  purchase.status = status;
  await purchase.save();

  await logAudit({
    shopId,
    userId,
    action: 'PURCHASE_STATUS_UPDATE',
    entityType: 'Purchase',
    entityId: purchaseId,
    details: { from: prevStatus, to: status },
  });

  return purchase.toJSON();
}

export async function receivePurchaseGoods(shopId, userId, purchaseId, { items, notes }) {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findOne(
      { _id: purchaseId, shopId },
      null,
      sessionOpts(session)
    );
    if (!purchase) throw new AppError('Purchase order not found', 404);

    if (purchase.status === 'CANCELLED') {
      throw new AppError('Cannot receive goods for a cancelled purchase order', 400);
    }
    if (purchase.status === 'RECEIVED') {
      throw new AppError('Purchase order is already fully received', 400);
    }

    let totalReceivedNowValue = 0;
    let totalUnitsReceivedNow = 0;

    for (const reqItem of items) {
      if (reqItem.receiveQty <= 0) continue;

      const poItem = purchase.items.find(
        (i) => String(i._id) === String(reqItem.purchaseItemId)
      );
      if (!poItem) {
        throw new AppError(`Purchase item ${reqItem.purchaseItemId} not found on this PO`, 400);
      }

      const pendingQty = poItem.orderedQty - poItem.receivedQty;
      if (reqItem.receiveQty > pendingQty) {
        throw new AppError(
          `Cannot receive ${reqItem.receiveQty} units; only ${pendingQty} units pending`,
          400
        );
      }

      poItem.receivedQty += reqItem.receiveQty;

      const product = await Product.findOne(
        { _id: poItem.productId, shopId },
        null,
        sessionOpts(session)
      );
      if (!product) throw new AppError('Associated product not found', 404);

      const previousQty = product.availableQty;
      const newQty = previousQty + reqItem.receiveQty;

      product.availableQty = newQty;
      product.purchasePrice = poItem.purchasePrice;
      await product.save(sessionOpts(session));

      await StockTransaction.create(
        [
          {
            shopId,
            productId: product._id,
            userId,
            type: 'PURCHASE_RECEIVE',
            quantityChange: reqItem.receiveQty,
            previousQty,
            newQty,
            unitCost: poItem.purchasePrice,
            referenceType: 'PURCHASE_ORDER',
            referenceId: String(purchase._id),
            notes: notes || `Received against ${purchase.poNumber}`,
          },
        ],
        sessionOpts(session)
      );

      await createNotificationIfNeeded({ shopId, product, session });

      const itemUnitWithGst =
        Number(poItem.purchasePrice) * (1 + Number(poItem.gstRate) / 100);
      totalReceivedNowValue += round2(itemUnitWithGst * reqItem.receiveQty);
      totalUnitsReceivedNow += reqItem.receiveQty;
    }

    if (totalUnitsReceivedNow === 0) {
      throw new AppError('Please specify at least 1 unit to receive', 400);
    }

    const allReceived = purchase.items.every((i) => i.receivedQty >= i.orderedQty);
    purchase.status = allReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
    if (allReceived) {
      purchase.receivedDate = new Date();
    }
    await purchase.save(sessionOpts(session));

    const supplier = await Supplier.findById(purchase.supplierId, null, sessionOpts(session));
    if (supplier) {
      supplier.totalPurchased = round2(Number(supplier.totalPurchased) + totalReceivedNowValue);
      supplier.outstandingBalance = round2(
        Number(supplier.outstandingBalance) + totalReceivedNowValue
      );
      await supplier.save(sessionOpts(session));
    }

    await logAudit({
      shopId,
      userId,
      action: 'PURCHASE_RECEIVE',
      entityType: 'Purchase',
      entityId: purchase._id,
      details: {
        poNumber: purchase.poNumber,
        unitsReceived: totalUnitsReceivedNow,
        valueReceived: round2(totalReceivedNowValue),
        newStatus: purchase.status,
      },
      session,
    });

    const populated = await Purchase.findById(purchase._id, null, sessionOpts(session))
      .populate('supplierId')
      .populate('items.productId', 'name sku');
    return formatPurchaseDoc(populated);
  });
}
