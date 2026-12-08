import { runInTransaction, sessionOpts } from '../config/database.js';
import {
  Customer,
  CustomerBike,
  Invoice,
  ServiceJob,
  Payment,
  Expense,
  Shop,
} from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { round2, generateDocumentNumber, logAudit } from '../utils/formatters.js';
import { syncCustomerTotals } from './customer.service.js';

export async function getReceivablesOverview(shopId) {
  const customers = await Customer.find({
    shopId,
    isActive: true,
    outstandingBalance: { $gt: 0 },
  }).sort({ outstandingBalance: -1 });

  const custIds = customers.map((c) => c._id);

  const [bikes, pendingInvs, pendingJobs, paymentDocs] = await Promise.all([
    CustomerBike.find({ shopId, customerId: { $in: custIds } }),
    Invoice.find({
      shopId,
      customerId: { $in: custIds },
      status: 'COMPLETED',
      pendingAmount: { $gt: 0 },
    }).sort({ invoiceDate: 1 }),
    ServiceJob.find({
      shopId,
      customerId: { $in: custIds },
      status: { $ne: 'CANCELLED' },
      pendingAmount: { $gt: 0 },
    })
      .populate('bikeId')
      .sort({ serviceDate: 1 }),
    Payment.find({ shopId, direction: 'INCOMING' })
      .populate('customerId', 'name phone')
      .populate('invoiceId', 'invoiceNumber')
      .populate('serviceJobId', 'jobCardNumber')
      .populate('receivedById', 'name')
      .sort({ paymentDate: -1 })
      .limit(100),
  ]);

  const customersWithDues = customers.map((c) => {
    const cid = String(c._id);
    return {
      ...c.toJSON(),
      bikes: bikes.filter((b) => String(b.customerId) === cid).map((b) => b.toJSON()),
      invoices: pendingInvs.filter((i) => String(i.customerId) === cid).map((i) => i.toJSON()),
      serviceJobs: pendingJobs
        .filter((j) => String(j.customerId) === cid)
        .map((j) => {
          const obj = j.toJSON();
          return {
            ...obj,
            bike: obj.bikeId && typeof obj.bikeId === 'object' ? obj.bikeId : null,
          };
        }),
    };
  });

  const totalOutstanding = round2(
    customersWithDues.reduce((sum, c) => sum + Number(c.outstandingBalance), 0)
  );

  const payments = paymentDocs.map((p) => {
    const obj = p.toJSON();
    return {
      ...obj,
      customer: obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null,
      invoice: obj.invoiceId && typeof obj.invoiceId === 'object' ? obj.invoiceId : null,
      serviceJob:
        obj.serviceJobId && typeof obj.serviceJobId === 'object' ? obj.serviceJobId : null,
      receivedBy:
        obj.receivedById && typeof obj.receivedById === 'object' ? obj.receivedById : null,
    };
  });

  return {
    totalOutstanding,
    pendingCustomersCount: customersWithDues.length,
    customersWithDues,
    payments,
  };
}

export async function collectCustomerPayment(shopId, userId, data) {
  return runInTransaction(async (session) => {
    const customer = await Customer.findOne(
      { _id: data.customerId, shopId },
      null,
      sessionOpts(session)
    );
    if (!customer) throw new AppError('Customer not found', 404);

    const amount = round2(data.amount);
    if (amount <= 0) throw new AppError('Payment amount must be positive', 400);

    let invoiceId = data.invoiceId || null;
    let serviceJobId = data.serviceJobId || null;

    if (invoiceId) {
      const inv = await Invoice.findOne(
        { _id: invoiceId, shopId, customerId: customer._id, status: 'COMPLETED' },
        null,
        sessionOpts(session)
      );
      if (!inv) throw new AppError('Invoice not found for this customer', 404);
      if (amount > Number(inv.pendingAmount) + 0.01) {
        throw new AppError(
          `Payment ₹${amount} exceeds pending invoice balance ₹${inv.pendingAmount}`,
          400
        );
      }
      const newPaid = round2(Number(inv.paidAmount) + amount);
      const newPending = round2(Math.max(0, Number(inv.totalAmount) - newPaid));
      inv.paidAmount = newPaid;
      inv.pendingAmount = newPending;
      inv.paymentStatus = newPending <= 0 ? 'PAID' : 'PARTIAL';
      await inv.save(sessionOpts(session));
    } else if (serviceJobId) {
      const job = await ServiceJob.findOne(
        { _id: serviceJobId, shopId, customerId: customer._id },
        null,
        sessionOpts(session)
      );
      if (!job) throw new AppError('Service job card not found for this customer', 404);
      if (amount > Number(job.pendingAmount) + 0.01) {
        throw new AppError(
          `Payment ₹${amount} exceeds pending service balance ₹${job.pendingAmount}`,
          400
        );
      }
      const newPaid = round2(Number(job.paidAmount) + amount);
      const newPending = round2(Math.max(0, Number(job.totalBill) - newPaid));
      job.paidAmount = newPaid;
      job.pendingAmount = newPending;
      await job.save(sessionOpts(session));
    } else {
      let remaining = amount;
      const pendingInvoices = await Invoice.find(
        { shopId, customerId: customer._id, status: 'COMPLETED', pendingAmount: { $gt: 0 } },
        null,
        sessionOpts(session)
      ).sort({ invoiceDate: 1 });

      for (const inv of pendingInvoices) {
        if (remaining <= 0) break;
        const apply = Math.min(remaining, Number(inv.pendingAmount));
        const newPaid = round2(Number(inv.paidAmount) + apply);
        const newPending = round2(Math.max(0, Number(inv.totalAmount) - newPaid));
        inv.paidAmount = newPaid;
        inv.pendingAmount = newPending;
        inv.paymentStatus = newPending <= 0 ? 'PAID' : 'PARTIAL';
        await inv.save(sessionOpts(session));
        if (!invoiceId) invoiceId = inv._id;
        remaining = round2(remaining - apply);
      }

      const pendingJobs = await ServiceJob.find(
        {
          shopId,
          customerId: customer._id,
          status: { $ne: 'CANCELLED' },
          pendingAmount: { $gt: 0 },
        },
        null,
        sessionOpts(session)
      ).sort({ serviceDate: 1 });

      for (const job of pendingJobs) {
        if (remaining <= 0) break;
        const apply = Math.min(remaining, Number(job.pendingAmount));
        const newPaid = round2(Number(job.paidAmount) + apply);
        const newPending = round2(Math.max(0, Number(job.totalBill) - newPaid));
        job.paidAmount = newPaid;
        job.pendingAmount = newPending;
        await job.save(sessionOpts(session));
        if (!serviceJobId && !invoiceId) serviceJobId = job._id;
        remaining = round2(remaining - apply);
      }
    }

    const receiptNumber = await generateDocumentNumber(
      Payment,
      'receiptNumber',
      'RCP',
      shopId,
      session
    );

    const [payment] = await Payment.create(
      [
        {
          shopId,
          customerId: customer._id,
          invoiceId,
          serviceJobId,
          receivedById: userId,
          direction: 'INCOMING',
          amount,
          method: data.method || 'CASH',
          referenceNumber: data.referenceNumber || null,
          paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          notes: data.notes || 'Payment collected',
          receiptNumber,
        },
      ],
      sessionOpts(session)
    );

    const updatedCustomer = await syncCustomerTotals(shopId, customer._id, session);

    await logAudit({
      shopId,
      userId,
      action: 'PAYMENT_COLLECT',
      entityType: 'Payment',
      entityId: payment._id,
      details: { customerId: String(customer._id), amount, method: payment.method, receiptNumber },
      session,
    });

    const populated = await Payment.findById(payment._id, null, sessionOpts(session))
      .populate('customerId')
      .populate('invoiceId', 'invoiceNumber pendingAmount')
      .populate('serviceJobId', 'jobCardNumber pendingAmount');

    const payObj = populated.toJSON();
    return {
      payment: {
        ...payObj,
        customer: payObj.customerId,
        invoice: payObj.invoiceId,
        serviceJob: payObj.serviceJobId,
      },
      customer: updatedCustomer,
    };
  });
}

export async function getPaymentReceipt(shopId, paymentId) {
  const payment = await Payment.findOne({ _id: paymentId, shopId })
    .populate('customerId')
    .populate('supplierId')
    .populate('invoiceId')
    .populate('serviceJobId')
    .populate('receivedById', 'name');
  if (!payment) throw new AppError('Payment receipt not found', 404);

  const shop = await Shop.findById(shopId);
  const obj = payment.toJSON();

  let serviceJob = obj.serviceJobId && typeof obj.serviceJobId === 'object' ? obj.serviceJobId : null;
  if (serviceJob && serviceJob.bikeId) {
    const bike = await CustomerBike.findById(serviceJob.bikeId);
    serviceJob = { ...serviceJob, bike: bike ? bike.toJSON() : null };
  }

  return {
    ...obj,
    shop: shop ? shop.toJSON() : null,
    customer: obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null,
    supplier: obj.supplierId && typeof obj.supplierId === 'object' ? obj.supplierId : null,
    invoice: obj.invoiceId && typeof obj.invoiceId === 'object' ? obj.invoiceId : null,
    serviceJob,
    receivedBy:
      obj.receivedById && typeof obj.receivedById === 'object' ? obj.receivedById : null,
  };
}

export async function listExpenses(shopId, query = {}) {
  const { startDate, endDate, category } = query;
  const filter = { shopId };
  if (category && category !== 'all') filter.category = category;
  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.expenseDate.$lte = end;
    }
  }
  const docs = await Expense.find(filter)
    .populate('recordedById', 'name')
    .sort({ expenseDate: -1 });
  return docs.map((e) => {
    const obj = e.toJSON();
    return {
      ...obj,
      recordedBy:
        obj.recordedById && typeof obj.recordedById === 'object' ? obj.recordedById : null,
    };
  });
}

export async function createExpense(shopId, userId, data) {
  const exp = await Expense.create({
    shopId,
    recordedById: userId,
    title: data.title.trim(),
    category: data.category.trim(),
    amount: round2(data.amount),
    expenseDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
    paymentMethod: data.paymentMethod || 'CASH',
    notes: data.notes || null,
  });
  return exp.toJSON();
}

export async function deleteExpense(shopId, expenseId) {
  const exp = await Expense.findOne({ _id: expenseId, shopId });
  if (!exp) throw new AppError('Expense not found', 404);
  await Expense.deleteOne({ _id: expenseId });
}
