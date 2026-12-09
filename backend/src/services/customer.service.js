import mongoose from 'mongoose';
import { runInTransaction, sessionOpts } from '../config/database.js';
import { Customer, CustomerBike, Invoice, ServiceJob, Payment } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { round2, escapeRegex, logAudit } from '../utils/formatters.js';

export async function syncCustomerTotals(shopId, customerId, session = null) {
  if (!customerId) return null;
  const shopObjId = new mongoose.Types.ObjectId(shopId);
  const custObjId = new mongoose.Types.ObjectId(customerId);

  const invQuery = Invoice.aggregate([
    { $match: { shopId: shopObjId, customerId: custObjId, status: 'COMPLETED' } },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: '$totalAmount' },
        paidAmount: { $sum: '$paidAmount' },
        pendingAmount: { $sum: '$pendingAmount' },
      },
    },
  ]);
  const srvQuery = ServiceJob.aggregate([
    { $match: { shopId: shopObjId, customerId: custObjId, status: { $ne: 'CANCELLED' } } },
    {
      $group: {
        _id: null,
        totalBill: { $sum: '$totalBill' },
        paidAmount: { $sum: '$paidAmount' },
        pendingAmount: { $sum: '$pendingAmount' },
      },
    },
  ]);
  if (session) {
    invQuery.session(session);
    srvQuery.session(session);
  }

  const [invAgg, srvAgg] = await Promise.all([invQuery, srvQuery]);

  const inv = invAgg[0] || { totalAmount: 0, paidAmount: 0, pendingAmount: 0 };
  const srv = srvAgg[0] || { totalBill: 0, paidAmount: 0, pendingAmount: 0 };

  const totalPurchases = round2(Number(inv.totalAmount) + Number(srv.totalBill));
  const totalPaid = round2(Number(inv.paidAmount) + Number(srv.paidAmount));
  const outstandingBalance = round2(Number(inv.pendingAmount) + Number(srv.pendingAmount));

  const updated = await Customer.findByIdAndUpdate(
    customerId,
    { totalPurchases, totalPaid, outstandingBalance },
    { new: true, ...sessionOpts(session) }
  );
  return updated ? updated.toJSON() : null;
}

export async function listCustomers(shopId, query = {}) {
  const { search, balanceFilter } = query;
  const filter = { shopId, isActive: true };

  if (balanceFilter === 'pending') {
    filter.outstandingBalance = { $gt: 0 };
  } else if (balanceFilter === 'clear') {
    filter.outstandingBalance = { $lte: 0 };
  }

  let matchedBikeCustomerIds = null;
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    const bikes = await CustomerBike.find({
      shopId,
      $or: [{ registrationNumber: rx }, { model: rx }, { brand: rx }],
    }).select('customerId');
    matchedBikeCustomerIds = bikes.map((b) => b.customerId);

    filter.$or = [
      { name: rx },
      { phone: rx },
      ...(matchedBikeCustomerIds.length ? [{ _id: { $in: matchedBikeCustomerIds } }] : []),
    ];
  }

  const customers = await Customer.find(filter).sort({ updatedAt: -1 });
  const custIds = customers.map((c) => c._id);

  const [allBikes, invCounts, srvCounts, payCounts] = await Promise.all([
    CustomerBike.find({ shopId, customerId: { $in: custIds } }),
    Invoice.aggregate([
      { $match: { customerId: { $in: custIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    ServiceJob.aggregate([
      { $match: { customerId: { $in: custIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { customerId: { $in: custIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
  ]);

  const bikesByCust = new Map();
  for (const b of allBikes) {
    const cid = String(b.customerId);
    if (!bikesByCust.has(cid)) bikesByCust.set(cid, []);
    bikesByCust.get(cid).push(b.toJSON());
  }

  const invMap = new Map(invCounts.map((x) => [String(x._id), x.count]));
  const srvMap = new Map(srvCounts.map((x) => [String(x._id), x.count]));
  const payMap = new Map(payCounts.map((x) => [String(x._id), x.count]));

  return customers.map((c) => {
    const cid = String(c._id);
    return {
      ...c.toJSON(),
      bikes: bikesByCust.get(cid) || [],
      _count: {
        invoices: invMap.get(cid) || 0,
        serviceJobs: srvMap.get(cid) || 0,
        payments: payMap.get(cid) || 0,
      },
    };
  });
}

export async function getCustomerProfile(shopId, customerId) {
  const customer = await Customer.findOne({ _id: customerId, shopId });
  if (!customer) throw new AppError('Customer not found', 404);

  const [bikes, invoices, serviceJobs, payments] = await Promise.all([
    CustomerBike.find({ shopId, customerId }),
    Invoice.find({ shopId, customerId }).sort({ invoiceDate: -1 }),
    ServiceJob.find({ shopId, customerId })
      .populate('bikeId')
      .populate('assignedMechanicId', 'name')
      .sort({ serviceDate: -1 }),
    Payment.find({ shopId, customerId }).sort({ paymentDate: -1 }),
  ]);

  const formattedJobs = serviceJobs.map((j) => {
    const obj = j.toJSON();
    return {
      ...obj,
      bike: obj.bikeId && typeof obj.bikeId === 'object' ? obj.bikeId : null,
      assignedMechanic:
        obj.assignedMechanicId && typeof obj.assignedMechanicId === 'object'
          ? obj.assignedMechanicId
          : null,
    };
  });

  const ledger = [
    ...invoices
      .filter((inv) => inv.status === 'COMPLETED')
      .map((inv) => ({
        id: String(inv._id),
        date: inv.invoiceDate,
        type: 'INVOICE',
        reference: inv.invoiceNumber,
        debit: Number(inv.totalAmount),
        credit: 0,
        status: inv.paymentStatus,
        notes: `Sales Invoice ${inv.invoiceNumber}`,
      })),
    ...formattedJobs
      .filter((job) => job.status !== 'CANCELLED')
      .map((job) => ({
        id: job.id,
        date: job.serviceDate,
        type: 'SERVICE',
        reference: job.jobCardNumber,
        debit: Number(job.totalBill),
        credit: 0,
        status: Number(job.pendingAmount) <= 0 ? 'PAID' : 'PENDING',
        notes: `${job.serviceType} (${job.bike?.registrationNumber || ''})`,
      })),
    ...payments.map((pay) => ({
      id: String(pay._id),
      date: pay.paymentDate,
      type: 'PAYMENT',
      reference: pay.receiptNumber,
      debit: 0,
      credit: Number(pay.amount),
      status: pay.method,
      notes: pay.notes || `Payment via ${pay.method}`,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return {
    ...customer.toJSON(),
    bikes: bikes.map((b) => b.toJSON()),
    invoices: invoices.map((i) => i.toJSON()),
    serviceJobs: formattedJobs,
    payments: payments.map((p) => p.toJSON()),
    ledger,
  };
}

export async function createCustomer(shopId, userId, data) {
  return runInTransaction(async (session) => {
    const [customer] = await Customer.create(
      [
        {
          shopId,
          name: data.name.trim(),
          phone: data.phone.trim(),
          email: data.email || null,
          address: data.address || null,
          notes: data.notes || null,
        },
      ],
      sessionOpts(session)
    );

    const bikes = [];
    if (data.bike) {
      const [bike] = await CustomerBike.create(
        [
          {
            shopId,
            customerId: customer._id,
            brand: data.bike.brand.trim(),
            model: data.bike.model.trim(),
            registrationNumber: data.bike.registrationNumber.trim().toUpperCase(),
            year: data.bike.year || null,
            color: data.bike.color || null,
            chassisNumber: data.bike.chassisNumber || null,
            engineNumber: data.bike.engineNumber || null,
          },
        ],
        sessionOpts(session)
      );
      bikes.push(bike.toJSON());
    }

    await logAudit({
      shopId,
      userId,
      action: 'CUSTOMER_CREATE',
      entityType: 'Customer',
      entityId: customer._id,
      session,
    });

    return { ...customer.toJSON(), bikes };
  });
}

export async function updateCustomer(shopId, customerId, data) {
  const existing = await Customer.findOne({ _id: customerId, shopId });
  if (!existing) throw new AppError('Customer not found', 404);

  const updated = await Customer.findByIdAndUpdate(
    customerId,
    {
      name: data.name?.trim() ?? existing.name,
      phone: data.phone?.trim() ?? existing.phone,
      email: data.email !== undefined ? data.email || null : existing.email,
      address: data.address !== undefined ? data.address || null : existing.address,
      notes: data.notes !== undefined ? data.notes || null : existing.notes,
    },
    { new: true }
  );

  const bikes = await CustomerBike.find({ shopId, customerId });
  return { ...updated.toJSON(), bikes: bikes.map((b) => b.toJSON()) };
}

export async function deleteCustomer(shopId, customerId) {
  const existing = await Customer.findOne({ _id: customerId, shopId });
  if (!existing) throw new AppError('Customer not found', 404);

  if (Number(existing.outstandingBalance) > 0) {
    throw new AppError(
      'Cannot archive customer with an active outstanding balance. Settle dues first.',
      400
    );
  }

  await Customer.findByIdAndUpdate(customerId, { isActive: false });
}

export async function addCustomerBike(shopId, customerId, bikeData) {
  const customer = await Customer.findOne({ _id: customerId, shopId });
  if (!customer) throw new AppError('Customer not found', 404);

  const bike = await CustomerBike.create({
    shopId,
    customerId,
    brand: bikeData.brand.trim(),
    model: bikeData.model.trim(),
    registrationNumber: bikeData.registrationNumber.trim().toUpperCase(),
    year: bikeData.year || null,
    color: bikeData.color || null,
    chassisNumber: bikeData.chassisNumber || null,
    engineNumber: bikeData.engineNumber || null,
  });

  return bike.toJSON();
}
