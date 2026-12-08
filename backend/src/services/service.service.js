import { runInTransaction, sessionOpts } from '../config/database.js';
import {
  ServiceJob,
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

function formatServiceJob(doc) {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  const cust = obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null;
  const bike = obj.bikeId && typeof obj.bikeId === 'object' ? obj.bikeId : null;
  const mech =
    obj.assignedMechanicId && typeof obj.assignedMechanicId === 'object'
      ? obj.assignedMechanicId
      : null;

  return {
    ...obj,
    customerId: cust ? String(cust.id || cust._id) : String(obj.customerId),
    bikeId: bike ? String(bike.id || bike._id) : String(obj.bikeId),
    assignedMechanicId: mech
      ? String(mech.id || mech._id)
      : obj.assignedMechanicId
      ? String(obj.assignedMechanicId)
      : null,
    customer: cust,
    bike,
    assignedMechanic: mech,
    parts: (obj.parts || []).map((pt) => {
      const prod = pt.productId && typeof pt.productId === 'object' ? pt.productId : null;
      return {
        ...pt,
        id: String(pt.id || pt._id),
        productId: prod ? String(prod.id || prod._id) : String(pt.productId),
        product: prod,
      };
    }),
  };
}

export async function listServiceJobs(shopId, query = {}) {
  const { status, search } = query;
  const filter = { shopId };
  if (status && status !== 'all') filter.status = status;

  const docs = await ServiceJob.find(filter)
    .populate('customerId', 'name phone')
    .populate('bikeId')
    .populate('assignedMechanicId', 'name')
    .populate('parts.productId', 'name sku unit')
    .sort({ serviceDate: -1 });

  let list = docs.map(formatServiceJob);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (j) =>
        j.jobCardNumber.toLowerCase().includes(q) ||
        j.serviceType.toLowerCase().includes(q) ||
        j.customer?.name?.toLowerCase().includes(q) ||
        j.customer?.phone?.toLowerCase().includes(q) ||
        j.bike?.registrationNumber?.toLowerCase().includes(q) ||
        j.bike?.model?.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function getServiceJobById(shopId, jobId) {
  const doc = await ServiceJob.findOne({ _id: jobId, shopId })
    .populate('customerId')
    .populate('bikeId')
    .populate('assignedMechanicId', 'name phone')
    .populate('parts.productId');
  if (!doc) throw new AppError('Service job card not found', 404);

  const [shop, payments] = await Promise.all([
    Shop.findById(shopId),
    Payment.find({ shopId, serviceJobId: jobId }).sort({ paymentDate: -1 }),
  ]);

  return {
    ...formatServiceJob(doc),
    shop: shop ? shop.toJSON() : null,
    payments: payments.map((p) => p.toJSON()),
  };
}

export async function createServiceJob(shopId, userId, data) {
  return runInTransaction(async (session) => {
    const customer = await Customer.findOne(
      { _id: data.customerId, shopId },
      null,
      sessionOpts(session)
    );
    if (!customer) throw new AppError('Customer not found', 404);

    const bike = await CustomerBike.findOne(
      { _id: data.bikeId, shopId, customerId: customer._id },
      null,
      sessionOpts(session)
    );
    if (!bike) throw new AppError('Selected bike does not belong to this customer', 400);

    const setting = await Setting.findOne({ shopId, userId }, null, sessionOpts(session));
    const allowNegative = Boolean(setting?.allowNegativeStock);

    const jobCardNumber = await generateDocumentNumber(
      ServiceJob,
      'jobCardNumber',
      'JC',
      shopId,
      session
    );

    let partsTotal = 0;
    const preparedParts = [];

    for (const part of data.parts || []) {
      const product = await Product.findOne(
        { _id: part.productId, shopId, isActive: true },
        null,
        sessionOpts(session)
      );
      if (!product) throw new AppError(`Part ${part.productId} not found`, 404);

      if (!allowNegative && product.availableQty < part.quantity) {
        throw new AppError(
          `Insufficient stock for ${product.name}. Available: ${product.availableQty}`,
          400
        );
      }

      const unitPrice = part.unitPrice ?? Number(product.sellingPrice);
      const totalPrice = round2(unitPrice * part.quantity);
      partsTotal += totalPrice;

      const previousQty = product.availableQty;
      const newQty = previousQty - part.quantity;

      product.availableQty = newQty;
      await product.save(sessionOpts(session));

      await StockTransaction.create(
        [
          {
            shopId,
            productId: product._id,
            userId,
            type: 'SERVICE_USE',
            quantityChange: -part.quantity,
            previousQty,
            newQty,
            unitCost: product.purchasePrice,
            referenceType: 'SERVICE_JOB',
            notes: `Used in job card ${jobCardNumber}`,
          },
        ],
        sessionOpts(session)
      );

      await createNotificationIfNeeded({ shopId, product, session });

      preparedParts.push({
        productId: product._id,
        partName: product.name,
        quantity: part.quantity,
        unitPrice,
        purchasePrice: product.purchasePrice,
        totalPrice,
      });
    }

    const labourCharges = round2(data.labourCharges || 0);
    const additionalCharges = round2(data.additionalCharges || 0);
    const discountAmount = round2(data.discountAmount || 0);
    const taxable = Math.max(
      0,
      round2(partsTotal + labourCharges + additionalCharges - discountAmount)
    );
    const gstAmount = round2((taxable * (data.gstRate ?? 18)) / 100);
    const totalBill = round2(taxable + gstAmount);
    const paidAmount = Math.min(round2(data.paidAmount || 0), totalBill);
    const pendingAmount = round2(Math.max(0, totalBill - paidAmount));

    const [job] = await ServiceJob.create(
      [
        {
          shopId,
          customerId: customer._id,
          bikeId: bike._id,
          assignedMechanicId: data.assignedMechanicId || null,
          createdById: userId,
          jobCardNumber,
          odometerReading: data.odometerReading ?? null,
          serviceType: data.serviceType.trim(),
          complaints: data.complaints || null,
          workDone: data.workDone || null,
          status: data.status || 'RECEIVED',
          partsTotal: round2(partsTotal),
          labourCharges,
          additionalCharges,
          discountAmount,
          gstAmount,
          totalBill,
          paidAmount,
          pendingAmount,
          serviceDate: data.serviceDate ? new Date(data.serviceDate) : new Date(),
          completedAt: data.status === 'COMPLETED' ? new Date() : null,
          deliveredAt: data.status === 'DELIVERED' ? new Date() : null,
          notes: data.notes || null,
          parts: preparedParts,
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
            customerId: customer._id,
            serviceJobId: job._id,
            receivedById: userId,
            direction: 'INCOMING',
            amount: paidAmount,
            method: data.paymentMethod || 'CASH',
            paymentDate: job.serviceDate,
            notes: `Advance/payment for ${jobCardNumber}`,
            receiptNumber,
          },
        ],
        sessionOpts(session)
      );
    }

    await syncCustomerTotals(shopId, customer._id, session);

    await logAudit({
      shopId,
      userId,
      action: 'SERVICE_JOB_CREATE',
      entityType: 'ServiceJob',
      entityId: job._id,
      details: { jobCardNumber, totalBill },
      session,
    });

    const populated = await ServiceJob.findById(job._id, null, sessionOpts(session))
      .populate('customerId')
      .populate('bikeId')
      .populate('assignedMechanicId', 'name');
    return formatServiceJob(populated);
  });
}

export async function updateServiceJob(shopId, userId, jobId, data) {
  return runInTransaction(async (session) => {
    const job = await ServiceJob.findOne({ _id: jobId, shopId }, null, sessionOpts(session));
    if (!job) throw new AppError('Service job card not found', 404);

    const setting = await Setting.findOne({ shopId, userId }, null, sessionOpts(session));
    const allowNegative = Boolean(setting?.allowNegativeStock);

    let addedPartsTotal = 0;

    if (data.addParts && data.addParts.length > 0) {
      for (const part of data.addParts) {
        const product = await Product.findOne(
          { _id: part.productId, shopId, isActive: true },
          null,
          sessionOpts(session)
        );
        if (!product) throw new AppError(`Part ${part.productId} not found`, 404);

        if (!allowNegative && product.availableQty < part.quantity) {
          throw new AppError(
            `Insufficient stock for ${product.name}. Available: ${product.availableQty}`,
            400
          );
        }

        const unitPrice = part.unitPrice ?? Number(product.sellingPrice);
        const totalPrice = round2(unitPrice * part.quantity);
        addedPartsTotal += totalPrice;

        const previousQty = product.availableQty;
        const newQty = previousQty - part.quantity;

        product.availableQty = newQty;
        await product.save(sessionOpts(session));

        await StockTransaction.create(
          [
            {
              shopId,
              productId: product._id,
              userId,
              type: 'SERVICE_USE',
              quantityChange: -part.quantity,
              previousQty,
              newQty,
              unitCost: product.purchasePrice,
              referenceType: 'SERVICE_JOB',
              referenceId: String(job._id),
              notes: `Added to job card ${job.jobCardNumber}`,
            },
          ],
          sessionOpts(session)
        );

        await createNotificationIfNeeded({ shopId, product, session });

        job.parts.push({
          productId: product._id,
          partName: product.name,
          quantity: part.quantity,
          unitPrice,
          purchasePrice: product.purchasePrice,
          totalPrice,
        });
      }
    }

    const partsTotal = round2(Number(job.partsTotal) + addedPartsTotal);
    const labourCharges =
      data.labourCharges !== undefined ? round2(data.labourCharges) : Number(job.labourCharges);
    const additionalCharges =
      data.additionalCharges !== undefined
        ? round2(data.additionalCharges)
        : Number(job.additionalCharges);
    const discountAmount =
      data.discountAmount !== undefined ? round2(data.discountAmount) : Number(job.discountAmount);
    const gstRate = data.gstRate !== undefined ? data.gstRate : 18;

    const taxable = Math.max(
      0,
      round2(partsTotal + labourCharges + additionalCharges - discountAmount)
    );
    const gstAmount = round2((taxable * gstRate) / 100);
    const totalBill = round2(taxable + gstAmount);
    const pendingAmount = round2(Math.max(0, totalBill - Number(job.paidAmount)));

    const nextStatus = data.status || job.status;
    if (data.assignedMechanicId !== undefined) {
      job.assignedMechanicId = data.assignedMechanicId || null;
    }
    if (data.odometerReading !== undefined) job.odometerReading = data.odometerReading;
    if (data.serviceType !== undefined) job.serviceType = data.serviceType;
    if (data.complaints !== undefined) job.complaints = data.complaints;
    if (data.workDone !== undefined) job.workDone = data.workDone;
    if (data.notes !== undefined) job.notes = data.notes;

    job.status = nextStatus;
    job.partsTotal = partsTotal;
    job.labourCharges = labourCharges;
    job.additionalCharges = additionalCharges;
    job.discountAmount = discountAmount;
    job.gstAmount = gstAmount;
    job.totalBill = totalBill;
    job.pendingAmount = nextStatus === 'CANCELLED' ? 0 : pendingAmount;
    if (nextStatus === 'COMPLETED' && !job.completedAt) job.completedAt = new Date();
    if (nextStatus === 'DELIVERED' && !job.deliveredAt) job.deliveredAt = new Date();

    await job.save(sessionOpts(session));

    await syncCustomerTotals(shopId, job.customerId, session);

    await logAudit({
      shopId,
      userId,
      action: 'SERVICE_JOB_UPDATE',
      entityType: 'ServiceJob',
      entityId: job._id,
      details: { status: nextStatus, totalBill },
      session,
    });

    const populated = await ServiceJob.findById(job._id, null, sessionOpts(session))
      .populate('customerId')
      .populate('bikeId')
      .populate('assignedMechanicId', 'name');
    return formatServiceJob(populated);
  });
}
