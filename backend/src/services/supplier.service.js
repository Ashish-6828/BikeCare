import mongoose from 'mongoose';
import { runInTransaction, sessionOpts } from '../config/database.js';
import { Supplier, Product, Purchase, Payment } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { round2, escapeRegex, generateDocumentNumber, logAudit } from '../utils/formatters.js';

export async function listSuppliers(shopId, search = '') {
  const filter = { shopId, isActive: true };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { contactPerson: rx }, { phone: rx }];
  }

  const shopObjId = new mongoose.Types.ObjectId(shopId);
  const [suppliers, poCounts, prodCounts] = await Promise.all([
    Supplier.find(filter).sort({ name: 1 }),
    Purchase.aggregate([
      { $match: { shopId: shopObjId } },
      { $group: { _id: '$supplierId', count: { $sum: 1 } } },
    ]),
    Product.aggregate([
      { $match: { shopId: shopObjId, isActive: true } },
      { $group: { _id: '$supplierId', count: { $sum: 1 } } },
    ]),
  ]);

  const poMap = new Map(poCounts.map((c) => [String(c._id), c.count]));
  const prodMap = new Map(prodCounts.map((c) => [String(c._id), c.count]));

  return suppliers.map((s) => ({
    ...s.toJSON(),
    _count: {
      purchases: poMap.get(String(s._id)) || 0,
      products: prodMap.get(String(s._id)) || 0,
    },
  }));
}

export async function getSupplierProfile(shopId, supplierId) {
  const supplier = await Supplier.findOne({ _id: supplierId, shopId });
  if (!supplier) throw new AppError('Supplier not found', 404);

  const [products, purchases, payments] = await Promise.all([
    Product.find({ shopId, supplierId, isActive: true }).limit(50),
    Purchase.find({ shopId, supplierId })
      .populate('items.productId', 'name sku')
      .sort({ orderDate: -1 }),
    Payment.find({ shopId, supplierId }).sort({ paymentDate: -1 }),
  ]);

  const ledger = [
    ...purchases
      .filter((p) => ['PARTIALLY_RECEIVED', 'RECEIVED'].includes(p.status))
      .map((p) => ({
        id: String(p._id),
        date: p.receivedDate || p.orderDate,
        type: 'PURCHASE',
        reference: p.poNumber,
        debit: 0,
        credit: Number(p.totalAmount),
        notes: p.notes || `Purchase Order ${p.poNumber}`,
      })),
    ...payments.map((pay) => ({
      id: String(pay._id),
      date: pay.paymentDate,
      type: 'PAYMENT',
      reference: pay.receiptNumber,
      debit: Number(pay.amount),
      credit: 0,
      notes: pay.notes || `${pay.method} payment`,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return {
    ...supplier.toJSON(),
    products: products.map((p) => p.toJSON()),
    purchases: purchases.map((p) => p.toJSON()),
    payments: payments.map((p) => p.toJSON()),
    ledger,
  };
}

export async function createSupplier(shopId, userId, data) {
  const supplier = await Supplier.create({
    shopId,
    name: data.name.trim(),
    contactPerson: data.contactPerson || null,
    phone: data.phone.trim(),
    email: data.email || null,
    address: data.address || null,
    gstin: data.gstin || null,
    notes: data.notes || null,
  });

  await logAudit({
    shopId,
    userId,
    action: 'SUPPLIER_CREATE',
    entityType: 'Supplier',
    entityId: supplier._id,
  });

  return supplier.toJSON();
}

export async function updateSupplier(shopId, supplierId, data) {
  const existing = await Supplier.findOne({ _id: supplierId, shopId });
  if (!existing) throw new AppError('Supplier not found', 404);

  const updated = await Supplier.findByIdAndUpdate(
    supplierId,
    { ...data, email: data.email || null },
    { new: true }
  );
  return updated.toJSON();
}

export async function deleteSupplier(shopId, supplierId) {
  const existing = await Supplier.findOne({ _id: supplierId, shopId });
  if (!existing) throw new AppError('Supplier not found', 404);

  await Supplier.findByIdAndUpdate(supplierId, { isActive: false });
}

export async function recordSupplierPayment(shopId, userId, supplierId, data) {
  return runInTransaction(async (session) => {
    const supplier = await Supplier.findOne(
      { _id: supplierId, shopId },
      null,
      sessionOpts(session)
    );
    if (!supplier) throw new AppError('Supplier not found', 404);

    const amount = round2(data.amount);
    const receiptNumber = await generateDocumentNumber(
      Payment,
      'receiptNumber',
      'PAY',
      shopId,
      session
    );

    const [payment] = await Payment.create(
      [
        {
          shopId,
          supplierId: supplier._id,
          purchaseId: data.purchaseId || null,
          receivedById: userId,
          direction: 'OUTGOING',
          amount,
          method: data.method || 'BANK_TRANSFER',
          referenceNumber: data.referenceNumber || null,
          paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
          notes: data.notes || `Payment to ${supplier.name}`,
          receiptNumber,
        },
      ],
      sessionOpts(session)
    );

    if (data.purchaseId) {
      const purchase = await Purchase.findOne(
        { _id: data.purchaseId, shopId, supplierId },
        null,
        sessionOpts(session)
      );
      if (purchase) {
        purchase.paidAmount = round2(Number(purchase.paidAmount) + amount);
        await purchase.save(sessionOpts(session));
      }
    }

    supplier.totalPaid = round2(Number(supplier.totalPaid) + amount);
    supplier.outstandingBalance = round2(Math.max(0, Number(supplier.outstandingBalance) - amount));
    await supplier.save(sessionOpts(session));

    await logAudit({
      shopId,
      userId,
      action: 'SUPPLIER_PAYMENT',
      entityType: 'Payment',
      entityId: payment._id,
      details: { supplierId, amount, method: payment.method },
      session,
    });

    return { payment: payment.toJSON(), supplier: supplier.toJSON() };
  });
}
