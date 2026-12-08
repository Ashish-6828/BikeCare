import { runInTransaction, sessionOpts } from '../config/database.js';
import {
  Invoice,
  Customer,
  CustomerBike,
  Product,
  StockTransaction,
  Payment,
  Setting,
  Shop,
} from '../models/index.js';
import { AppError } from '../utils/errors.js';
import {
  round2,
  generateDocumentNumber,
  createNotificationIfNeeded,
  logAudit,
} from '../utils/formatters.js';
import { syncCustomerTotals } from './customer.service.js';

function formatInvoiceDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  const cust = obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null;
  const creator = obj.createdById && typeof obj.createdById === 'object' ? obj.createdById : null;
  return {
    ...obj,
    customerId: cust ? String(cust.id || cust._id) : obj.customerId ? String(obj.customerId) : null,
    customer: cust,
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

export async function listInvoices(shopId, query = {}) {
  const { search, paymentStatus, startDate, endDate } = query;
  const filter = { shopId };

  if (paymentStatus && paymentStatus !== 'all') {
    filter.paymentStatus = paymentStatus;
  }
  if (startDate || endDate) {
    filter.invoiceDate = {};
    if (startDate) filter.invoiceDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.invoiceDate.$lte = end;
    }
  }

  const docs = await Invoice.find(filter)
    .populate('customerId', 'name phone')
    .populate('createdById', 'name')
    .sort({ invoiceDate: -1 });

  let list = docs.map(formatInvoiceDoc);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customer?.name?.toLowerCase().includes(q) ||
        inv.customer?.phone?.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function getInvoiceById(shopId, invoiceId) {
  const doc = await Invoice.findOne({ _id: invoiceId, shopId })
    .populate('customerId')
    .populate('createdById', 'name')
    .populate('items.productId', 'name sku unit');
  if (!doc) throw new AppError('Invoice not found', 404);

  const formatted = formatInvoiceDoc(doc);
  const [shop, payments, bikes] = await Promise.all([
    Shop.findById(shopId),
    Payment.find({ shopId, invoiceId }).sort({ paymentDate: -1 }),
    formatted.customerId
      ? CustomerBike.find({ shopId, customerId: formatted.customerId })
      : Promise.resolve([]),
  ]);

  if (formatted.customer) {
    formatted.customer.bikes = bikes.map((b) => b.toJSON());
  }

  return {
    ...formatted,
    shop: shop ? shop.toJSON() : null,
    payments: payments.map((p) => p.toJSON()),
  };
}

export async function createInvoice(shopId, userId, data) {
  return runInTransaction(async (session) => {
    if (data.customerId) {
      const customer = await Customer.findOne(
        { _id: data.customerId, shopId },
        null,
        sessionOpts(session)
      );
      if (!customer) throw new AppError('Customer not found', 404);
    }

    const setting = await Setting.findOne({ shopId, userId }, null, sessionOpts(session));
    const allowNegative = Boolean(setting?.allowNegativeStock);

    const invoiceNumber = await generateDocumentNumber(
      Invoice,
      'invoiceNumber',
      'INV',
      shopId,
      session
    );

    let subtotal = 0;
    let totalGst = 0;
    const preparedItems = [];

    for (const reqItem of data.items) {
      const product = await Product.findOne(
        { _id: reqItem.productId, shopId, isActive: true },
        null,
        sessionOpts(session)
      );
      if (!product) {
        throw new AppError(`Product ${reqItem.productId} not found`, 404);
      }

      if (!allowNegative && product.availableQty < reqItem.quantity) {
        throw new AppError(
          `Insufficient stock for ${product.name}. Available: ${product.availableQty}, Requested: ${reqItem.quantity}`,
          400
        );
      }

      const unitPrice = reqItem.unitPrice ?? Number(product.sellingPrice);
      const gstRate = data.gstRate ?? reqItem.gstRate ?? Number(product.gstRate);
      const lineDiscount = round2(reqItem.discount || 0);
      const lineBase = Math.max(0, round2(unitPrice * reqItem.quantity - lineDiscount));
      const lineGst = round2((lineBase * gstRate) / 100);
      const totalPrice = round2(lineBase + lineGst);

      subtotal += lineBase;
      totalGst += lineGst;

      const previousQty = product.availableQty;
      const newQty = previousQty - reqItem.quantity;

      product.availableQty = newQty;
      await product.save(sessionOpts(session));

      await StockTransaction.create(
        [
          {
            shopId,
            productId: product._id,
            userId,
            type: 'SALE',
            quantityChange: -reqItem.quantity,
            previousQty,
            newQty,
            unitCost: product.purchasePrice,
            referenceType: 'INVOICE',
            notes: `Sold on ${invoiceNumber}`,
          },
        ],
        sessionOpts(session)
      );

      await createNotificationIfNeeded({ shopId, product, session });

      preparedItems.push({
        productId: product._id,
        productName: product.name,
        sku: product.sku,
        quantity: reqItem.quantity,
        unitPrice,
        purchasePrice: product.purchasePrice,
        gstRate,
        gstAmount: lineGst,
        discount: lineDiscount,
        totalPrice,
      });
    }

    const discountAmount = round2(data.discountAmount || 0);
    const totalAmount = Math.max(0, round2(subtotal + totalGst - discountAmount));
    const paidAmount = Math.min(round2(data.paidAmount || 0), totalAmount);
    const pendingAmount = round2(Math.max(0, totalAmount - paidAmount));

    if (!data.customerId && pendingAmount > 0) {
      throw new AppError('Please select a customer for credit or partial-payment sales', 400);
    }

    const paymentStatus =
      pendingAmount <= 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

    const [invoice] = await Invoice.create(
      [
        {
          shopId,
          customerId: data.customerId || null,
          createdById: userId,
          invoiceNumber,
          invoiceDate: data.invoiceDate ? new Date(data.invoiceDate) : new Date(),
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          subtotal: round2(subtotal),
          discountAmount,
          gstRate: data.gstRate ?? Number(setting?.gstDefaultRate ?? 18),
          gstAmount: round2(totalGst),
          totalAmount,
          paidAmount,
          pendingAmount,
          paymentStatus,
          notes: data.notes || null,
          items: preparedItems,
        },
      ],
      sessionOpts(session)
    );

    if (paidAmount > 0) {
      const receiptNumber = await generateDocumentNumber(
        Payment,
        'receiptNumber',
        'RCP',
        shopId,
        session
      );
      await Payment.create(
        [
          {
            shopId,
            customerId: data.customerId || null,
            invoiceId: invoice._id,
            receivedById: userId,
            direction: 'INCOMING',
            amount: paidAmount,
            method: data.paymentMethod || 'CASH',
            referenceNumber: data.referenceNumber || null,
            paymentDate: invoice.invoiceDate,
            notes: `Payment on invoice ${invoiceNumber}`,
            receiptNumber,
          },
        ],
        sessionOpts(session)
      );
    }

    if (data.customerId) {
      await syncCustomerTotals(shopId, data.customerId, session);
    }

    await logAudit({
      shopId,
      userId,
      action: 'INVOICE_CREATE',
      entityType: 'Invoice',
      entityId: invoice._id,
      details: { invoiceNumber, totalAmount, paidAmount, pendingAmount },
      session,
    });

    const populated = await Invoice.findById(invoice._id, null, sessionOpts(session)).populate(
      'customerId'
    );
    return formatInvoiceDoc(populated);
  });
}

export async function cancelInvoice(shopId, userId, invoiceId) {
  return runInTransaction(async (session) => {
    const invoice = await Invoice.findOne(
      { _id: invoiceId, shopId },
      null,
      sessionOpts(session)
    );
    if (!invoice) throw new AppError('Invoice not found', 404);
    if (invoice.status === 'CANCELLED') {
      throw new AppError('Invoice is already cancelled', 400);
    }

    for (const item of invoice.items) {
      const product = await Product.findOne(
        { _id: item.productId, shopId },
        null,
        sessionOpts(session)
      );
      if (product) {
        const prevQty = product.availableQty;
        const newQty = prevQty + item.quantity;
        product.availableQty = newQty;
        await product.save(sessionOpts(session));

        await StockTransaction.create(
          [
            {
              shopId,
              productId: product._id,
              userId,
              type: 'RETURN',
              quantityChange: item.quantity,
              previousQty: prevQty,
              newQty,
              unitCost: item.purchasePrice,
              referenceType: 'INVOICE_CANCEL',
              referenceId: String(invoice._id),
              notes: `Stock restored from cancelled ${invoice.invoiceNumber}`,
            },
          ],
          sessionOpts(session)
        );
      }
    }

    invoice.status = 'CANCELLED';
    invoice.pendingAmount = 0;
    await invoice.save(sessionOpts(session));

    if (invoice.customerId) {
      await syncCustomerTotals(shopId, invoice.customerId, session);
    }

    await logAudit({
      shopId,
      userId,
      action: 'INVOICE_CANCEL',
      entityType: 'Invoice',
      entityId: invoice._id,
      session,
    });

    return invoice.toJSON();
  });
}
