import {
  Invoice,
  ServiceJob,
  Expense,
  Product,
  Customer,
  CustomerBike,
  Supplier,
  Purchase,
} from '../models/index.js';
import { round2 } from '../utils/formatters.js';

function getDateRange(startDate, endDate, defaultDays = 30) {
  const end = endDate ? new Date(endDate) : new Date();
  end.setHours(23, 59, 59, 999);
  const start = startDate
    ? new Date(startDate)
    : new Date(end.getTime() - defaultDays * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);
  return { start, end };
}

export async function generateReport(shopId, { type = 'profit-loss', startDate, endDate }) {
  const { start, end } = getDateRange(startDate, endDate, type === 'yearly-revenue' ? 365 : 30);

  if (
    type === 'daily-sales' ||
    type === 'weekly-sales' ||
    type === 'monthly-sales' ||
    type === 'yearly-revenue'
  ) {
    const [invoices, services] = await Promise.all([
      Invoice.find({
        shopId,
        status: 'COMPLETED',
        invoiceDate: { $gte: start, $lte: end },
      }).sort({ invoiceDate: -1 }),
      ServiceJob.find({
        shopId,
        status: { $ne: 'CANCELLED' },
        serviceDate: { $gte: start, $lte: end },
      }).sort({ serviceDate: -1 }),
    ]);

    const buckets = {};
    const getKey = (date) => {
      const d = new Date(date);
      if (type === 'daily-sales') return d.toISOString().slice(0, 10);
      if (type === 'weekly-sales') {
        const first = new Date(d);
        first.setDate(d.getDate() - d.getDay());
        return `Week of ${first.toISOString().slice(0, 10)}`;
      }
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };

    for (const inv of invoices) {
      const k = getKey(inv.invoiceDate);
      if (!buckets[k])
        buckets[k] = {
          period: k,
          invoiceCount: 0,
          serviceCount: 0,
          grossRevenue: 0,
          gst: 0,
          discounts: 0,
          cogs: 0,
          netProfit: 0,
        };
      const cogs = (inv.items || []).reduce(
        (s, it) => s + Number(it.purchasePrice) * it.quantity,
        0
      );
      buckets[k].invoiceCount += 1;
      buckets[k].grossRevenue = round2(buckets[k].grossRevenue + Number(inv.totalAmount));
      buckets[k].gst = round2(buckets[k].gst + Number(inv.gstAmount));
      buckets[k].discounts = round2(buckets[k].discounts + Number(inv.discountAmount));
      buckets[k].cogs = round2(buckets[k].cogs + cogs);
      const exGst = Number(inv.subtotal) - Number(inv.discountAmount);
      buckets[k].netProfit = round2(buckets[k].netProfit + (exGst - cogs));
    }

    for (const srv of services) {
      const k = getKey(srv.serviceDate);
      if (!buckets[k])
        buckets[k] = {
          period: k,
          invoiceCount: 0,
          serviceCount: 0,
          grossRevenue: 0,
          gst: 0,
          discounts: 0,
          cogs: 0,
          netProfit: 0,
        };
      const cogs = (srv.parts || []).reduce(
        (s, pt) => s + Number(pt.purchasePrice) * pt.quantity,
        0
      );
      buckets[k].serviceCount += 1;
      buckets[k].grossRevenue = round2(buckets[k].grossRevenue + Number(srv.totalBill));
      buckets[k].gst = round2(buckets[k].gst + Number(srv.gstAmount));
      buckets[k].discounts = round2(buckets[k].discounts + Number(srv.discountAmount));
      buckets[k].cogs = round2(buckets[k].cogs + cogs);
      const exGst =
        Number(srv.partsTotal) +
        Number(srv.labourCharges) +
        Number(srv.additionalCharges) -
        Number(srv.discountAmount);
      buckets[k].netProfit = round2(buckets[k].netProfit + (exGst - cogs));
    }

    const rows = Object.values(buckets).sort((a, b) => a.period.localeCompare(b.period));
    return { type, start, end, rows };
  }

  if (type === 'profit-loss') {
    const [invoices, services, expenses] = await Promise.all([
      Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: start, $lte: end } }),
      ServiceJob.find({
        shopId,
        status: { $ne: 'CANCELLED' },
        serviceDate: { $gte: start, $lte: end },
      }),
      Expense.find({ shopId, expenseDate: { $gte: start, $lte: end } }),
    ]);

    let partsGrossBilled = 0;
    let serviceGrossBilled = 0;
    let totalGstCollected = 0;
    let totalDiscounts = 0;
    let netSalesExclGst = 0;
    let totalCogs = 0;

    for (const inv of invoices) {
      partsGrossBilled += Number(inv.totalAmount);
      totalGstCollected += Number(inv.gstAmount);
      totalDiscounts += Number(inv.discountAmount);
      netSalesExclGst += Number(inv.subtotal) - Number(inv.discountAmount);
      for (const it of inv.items || []) totalCogs += Number(it.purchasePrice) * it.quantity;
    }

    for (const srv of services) {
      serviceGrossBilled += Number(srv.totalBill);
      totalGstCollected += Number(srv.gstAmount);
      totalDiscounts += Number(srv.discountAmount);
      netSalesExclGst +=
        Number(srv.partsTotal) +
        Number(srv.labourCharges) +
        Number(srv.additionalCharges) -
        Number(srv.discountAmount);
      for (const pt of srv.parts || []) totalCogs += Number(pt.purchasePrice) * pt.quantity;
    }

    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const grossRevenue = round2(partsGrossBilled + serviceGrossBilled);
    const grossProfit = round2(netSalesExclGst - totalCogs);
    const netProfit = round2(grossProfit - totalExpenses);

    const expensesByCategory = {};
    for (const e of expenses) {
      expensesByCategory[e.category] = round2(
        (expensesByCategory[e.category] || 0) + Number(e.amount)
      );
    }

    return {
      type,
      start,
      end,
      summary: {
        grossRevenue,
        partsGrossBilled: round2(partsGrossBilled),
        serviceGrossBilled: round2(serviceGrossBilled),
        totalGstCollected: round2(totalGstCollected),
        totalDiscounts: round2(totalDiscounts),
        netRevenueExclGst: round2(netSalesExclGst),
        costOfGoodsSold: round2(totalCogs),
        grossProfit,
        operatingExpenses: round2(totalExpenses),
        netProfit,
        profitMarginPct: netSalesExclGst > 0 ? round2((netProfit / netSalesExclGst) * 100) : 0,
      },
      expensesByCategory: Object.entries(expensesByCategory).map(([category, amount]) => ({
        category,
        amount,
      })),
      expenses: expenses.map((e) => e.toJSON()),
    };
  }

  if (type === 'stock' || type === 'low-stock') {
    const products = await Product.find({ shopId, isActive: true })
      .populate('categoryId', 'name')
      .populate('supplierId', 'name')
      .sort({ availableQty: 1 });
    const rows =
      type === 'low-stock'
        ? products.filter((p) => p.availableQty <= p.minStockLevel)
        : products;
    return {
      type,
      rows: rows.map((p) => ({
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        brand: p.brand,
        category: p.categoryId?.name || '-',
        supplier: p.supplierId?.name || '-',
        availableQty: p.availableQty,
        minStockLevel: p.minStockLevel,
        purchasePrice: Number(p.purchasePrice),
        sellingPrice: Number(p.sellingPrice),
        stockCostValue: round2(Math.max(0, p.availableQty) * Number(p.purchasePrice)),
        stockRetailValue: round2(Math.max(0, p.availableQty) * Number(p.sellingPrice)),
      })),
    };
  }

  if (type === 'customer-outstanding') {
    const customers = await Customer.find({
      shopId,
      isActive: true,
      outstandingBalance: { $gt: 0 },
    }).sort({ outstandingBalance: -1 });
    const bikes = await CustomerBike.find({
      shopId,
      customerId: { $in: customers.map((c) => c._id) },
    });

    return {
      type,
      rows: customers.map((c) => {
        const cBikes = bikes.filter((b) => String(b.customerId) === String(c._id));
        return {
          id: String(c._id),
          name: c.name,
          phone: c.phone,
          bikes: cBikes.map((b) => `${b.brand} ${b.model} (${b.registrationNumber})`).join(', '),
          totalPurchases: Number(c.totalPurchases),
          totalPaid: Number(c.totalPaid),
          outstandingBalance: Number(c.outstandingBalance),
        };
      }),
    };
  }

  if (type === 'supplier-outstanding') {
    const suppliers = await Supplier.find({ shopId, isActive: true }).sort({
      outstandingBalance: -1,
    });
    return {
      type,
      rows: suppliers.map((s) => ({
        id: String(s._id),
        name: s.name,
        phone: s.phone,
        totalPurchased: Number(s.totalPurchased),
        totalPaid: Number(s.totalPaid),
        outstandingBalance: Number(s.outstandingBalance),
      })),
    };
  }

  if (type === 'purchases') {
    const purchases = await Purchase.find({ shopId, orderDate: { $gte: start, $lte: end } })
      .populate('supplierId', 'name')
      .sort({ orderDate: -1 });
    return {
      type,
      start,
      end,
      rows: purchases.map((p) => ({
        id: String(p._id),
        poNumber: p.poNumber,
        supplier: p.supplierId?.name,
        orderDate: p.orderDate,
        status: p.status,
        itemsCount: (p.items || []).length,
        totalAmount: Number(p.totalAmount),
        paidAmount: Number(p.paidAmount),
      })),
    };
  }

  if (type === 'services') {
    const jobs = await ServiceJob.find({ shopId, serviceDate: { $gte: start, $lte: end } })
      .populate('customerId', 'name phone')
      .populate('bikeId')
      .populate('assignedMechanicId', 'name')
      .sort({ serviceDate: -1 });
    return {
      type,
      start,
      end,
      rows: jobs.map((j) => ({
        id: String(j._id),
        jobCardNumber: j.jobCardNumber,
        customer: j.customerId?.name,
        bike: `${j.bikeId?.brand || ''} ${j.bikeId?.model || ''} (${
          j.bikeId?.registrationNumber || ''
        })`,
        serviceType: j.serviceType,
        mechanic: j.assignedMechanicId?.name || 'Unassigned',
        status: j.status,
        serviceDate: j.serviceDate,
        partsTotal: Number(j.partsTotal),
        labourCharges: Number(j.labourCharges),
        totalBill: Number(j.totalBill),
        pendingAmount: Number(j.pendingAmount),
      })),
    };
  }

  return { type, rows: [] };
}
