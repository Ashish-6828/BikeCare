import {
  Product,
  Invoice,
  ServiceJob,
  Expense,
  Customer,
  CustomerBike,
  Purchase,
  Payment,
} from '../models/index.js';
import { round2 } from '../utils/formatters.js';

export async function getDashboardData(shopId) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOf14Days = new Date(startOfToday.getTime() - 13 * 24 * 60 * 60 * 1000);
  const startOf6Months = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    products,
    invoices6M,
    services6M,
    expenses6M,
    customers,
    customerBikes,
    pendingPOs,
    recentPayments,
    todayServicesCount,
    recentServices,
  ] = await Promise.all([
    Product.find({ shopId, isActive: true }).populate('categoryId', 'name'),
    Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: startOf6Months } })
      .populate('customerId', 'name phone')
      .sort({ invoiceDate: -1 }),
    ServiceJob.find({
      shopId,
      status: { $ne: 'CANCELLED' },
      serviceDate: { $gte: startOf6Months },
    })
      .populate('customerId', 'name')
      .populate('bikeId', 'brand model registrationNumber')
      .sort({ serviceDate: -1 }),
    Expense.find({ shopId, expenseDate: { $gte: startOf6Months } }),
    Customer.find({ shopId, isActive: true }).sort({ createdAt: -1 }),
    CustomerBike.find({ shopId }),
    Purchase.find({ shopId, status: { $in: ['ORDERED', 'PARTIALLY_RECEIVED'] } })
      .populate('supplierId', 'name')
      .populate('items.productId', 'name sku'),
    Payment.find({ shopId, direction: 'INCOMING' })
      .populate('customerId', 'name')
      .populate('invoiceId', 'invoiceNumber')
      .populate('serviceJobId', 'jobCardNumber')
      .sort({ paymentDate: -1 })
      .limit(8),
    ServiceJob.countDocuments({
      shopId,
      serviceDate: { $gte: startOfToday },
      status: { $ne: 'CANCELLED' },
    }),
    ServiceJob.find({ shopId })
      .populate('customerId', 'name phone')
      .populate('bikeId', 'brand model registrationNumber')
      .populate('assignedMechanicId', 'name')
      .sort({ createdAt: -1 })
      .limit(6),
  ]);

  let totalAvailableInventory = 0;
  let totalInventoryValue = 0;
  const lowStockAlerts = [];
  const outOfStockProducts = [];

  for (const p of products) {
    const qty = Math.max(0, p.availableQty);
    totalAvailableInventory += qty;
    totalInventoryValue += qty * Number(p.purchasePrice);
    if (p.availableQty <= 0) {
      outOfStockProducts.push({
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        brand: p.brand,
        availableQty: p.availableQty,
        minStockLevel: p.minStockLevel,
      });
    } else if (p.availableQty <= p.minStockLevel) {
      lowStockAlerts.push({
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        brand: p.brand,
        availableQty: p.availableQty,
        minStockLevel: p.minStockLevel,
        unit: p.unit,
      });
    }
  }

  let incomingSupplierStockUnits = 0;
  let incomingSupplierStockValue = 0;
  for (const po of pendingPOs) {
    for (const item of po.items || []) {
      const pending = Math.max(0, item.orderedQty - item.receivedQty);
      incomingSupplierStockUnits += pending;
      incomingSupplierStockValue += pending * Number(item.purchasePrice);
    }
  }

  let todaySales = 0;
  let monthlyRevenue = 0;
  let monthlyCogs = 0;
  let monthlyGst = 0;

  for (const inv of invoices6M) {
    const d = new Date(inv.invoiceDate);
    const total = Number(inv.totalAmount);
    if (d >= startOfToday) todaySales += total;
    if (d >= startOfMonth) {
      monthlyRevenue += Number(inv.subtotal) - Number(inv.discountAmount);
      monthlyGst += Number(inv.gstAmount);
      for (const item of inv.items || []) {
        monthlyCogs += Number(item.purchasePrice) * item.quantity;
      }
    }
  }

  for (const srv of services6M) {
    const d = new Date(srv.serviceDate);
    const total = Number(srv.totalBill);
    if (d >= startOfToday) todaySales += total;
    if (d >= startOfMonth) {
      monthlyRevenue +=
        Number(srv.partsTotal) +
        Number(srv.labourCharges) +
        Number(srv.additionalCharges) -
        Number(srv.discountAmount);
      monthlyGst += Number(srv.gstAmount);
      for (const part of srv.parts || []) {
        monthlyCogs += Number(part.purchasePrice) * part.quantity;
      }
    }
  }

  const totalExpenses = expenses6M
    .filter((e) => new Date(e.expenseDate) >= startOfMonth)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const grossProfit = monthlyRevenue - monthlyCogs;
  const totalProfit = grossProfit - totalExpenses;

  const pendingCustomerPayments = customers.reduce(
    (sum, c) => sum + Number(c.outstandingBalance),
    0
  );

  // 14-day chart
  const dailyMap = {};
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000);
    const key = dt.toISOString().slice(0, 10);
    dailyMap[key] = {
      date: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      sales: 0,
      profit: 0,
    };
  }

  for (const inv of invoices6M) {
    const d = new Date(inv.invoiceDate);
    if (d >= startOf14Days) {
      const key = d.toISOString().slice(0, 10);
      if (dailyMap[key]) {
        const netRev = Number(inv.subtotal) - Number(inv.discountAmount);
        const cogs = (inv.items || []).reduce(
          (s, it) => s + Number(it.purchasePrice) * it.quantity,
          0
        );
        dailyMap[key].sales = round2(dailyMap[key].sales + Number(inv.totalAmount));
        dailyMap[key].profit = round2(dailyMap[key].profit + (netRev - cogs));
      }
    }
  }

  for (const srv of services6M) {
    const d = new Date(srv.serviceDate);
    if (d >= startOf14Days) {
      const key = d.toISOString().slice(0, 10);
      if (dailyMap[key]) {
        const netRev =
          Number(srv.partsTotal) +
          Number(srv.labourCharges) +
          Number(srv.additionalCharges) -
          Number(srv.discountAmount);
        const cogs = (srv.parts || []).reduce(
          (s, pt) => s + Number(pt.purchasePrice) * pt.quantity,
          0
        );
        dailyMap[key].sales = round2(dailyMap[key].sales + Number(srv.totalBill));
        dailyMap[key].profit = round2(dailyMap[key].profit + (netRev - cogs));
      }
    }
  }

  // 6-month chart
  const monthMap = {};
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    monthMap[key] = {
      month: dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
      revenue: 0,
      expenses: 0,
      profit: 0,
      _cogs: 0,
    };
  }

  for (const inv of invoices6M) {
    const d = new Date(inv.invoiceDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) {
      const netRev = Number(inv.subtotal) - Number(inv.discountAmount);
      const cogs = (inv.items || []).reduce(
        (s, it) => s + Number(it.purchasePrice) * it.quantity,
        0
      );
      monthMap[key].revenue = round2(monthMap[key].revenue + netRev);
      monthMap[key]._cogs += cogs;
    }
  }

  for (const srv of services6M) {
    const d = new Date(srv.serviceDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) {
      const netRev =
        Number(srv.partsTotal) +
        Number(srv.labourCharges) +
        Number(srv.additionalCharges) -
        Number(srv.discountAmount);
      const cogs = (srv.parts || []).reduce(
        (s, pt) => s + Number(pt.purchasePrice) * pt.quantity,
        0
      );
      monthMap[key].revenue = round2(monthMap[key].revenue + netRev);
      monthMap[key]._cogs += cogs;
    }
  }

  for (const exp of expenses6M) {
    const d = new Date(exp.expenseDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) {
      monthMap[key].expenses = round2(monthMap[key].expenses + Number(exp.amount));
    }
  }

  const monthlyRevenueChart = Object.values(monthMap).map((m) => ({
    month: m.month,
    revenue: m.revenue,
    expenses: m.expenses,
    profit: round2(m.revenue - m._cogs - m.expenses),
  }));

  // Top selling products
  const prodSalesMap = {};
  for (const inv of invoices6M) {
    for (const item of inv.items || []) {
      const pid = String(item.productId);
      if (!prodSalesMap[pid]) {
        prodSalesMap[pid] = {
          productId: pid,
          name: item.productName,
          sku: item.sku,
          unitsSold: 0,
          revenue: 0,
        };
      }
      prodSalesMap[pid].unitsSold += item.quantity;
      prodSalesMap[pid].revenue = round2(
        prodSalesMap[pid].revenue + Number(item.totalPrice)
      );
    }
  }
  for (const srv of services6M) {
    for (const pt of srv.parts || []) {
      const pid = String(pt.productId);
      if (!prodSalesMap[pid]) {
        prodSalesMap[pid] = {
          productId: pid,
          name: pt.partName,
          sku: '',
          unitsSold: 0,
          revenue: 0,
        };
      }
      prodSalesMap[pid].unitsSold += pt.quantity;
      prodSalesMap[pid].revenue = round2(
        prodSalesMap[pid].revenue + Number(pt.totalPrice)
      );
    }
  }

  const topSellingProducts = Object.values(prodSalesMap)
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 6);

  const bikesByCust = new Map();
  for (const b of customerBikes) {
    const cid = String(b.customerId);
    if (!bikesByCust.has(cid)) bikesByCust.set(cid, []);
    bikesByCust.get(cid).push(b.toJSON());
  }

  const formattedCustomers = customers.map((c) => ({
    ...c.toJSON(),
    bikes: bikesByCust.get(String(c._id)) || [],
  }));

  const pendingPaymentsOverview = formattedCustomers
    .filter((c) => Number(c.outstandingBalance) > 0)
    .sort((a, b) => Number(b.outstandingBalance) - Number(a.outstandingBalance))
    .slice(0, 6)
    .map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      bike: c.bikes[0] ? `${c.bikes[0].brand} ${c.bikes[0].model}` : '—',
      outstandingBalance: Number(c.outstandingBalance),
      totalPurchases: Number(c.totalPurchases),
    }));

  const recentTransactions = recentPayments.map((tx) => {
    const obj = tx.toJSON();
    return {
      ...obj,
      customer: obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null,
      invoice: obj.invoiceId && typeof obj.invoiceId === 'object' ? obj.invoiceId : null,
      serviceJob: obj.serviceJobId && typeof obj.serviceJobId === 'object' ? obj.serviceJobId : null,
    };
  });

  const recentServiceOrders = recentServices.map((job) => {
    const obj = job.toJSON();
    return {
      ...obj,
      customer: obj.customerId && typeof obj.customerId === 'object' ? obj.customerId : null,
      bike: obj.bikeId && typeof obj.bikeId === 'object' ? obj.bikeId : null,
      assignedMechanic:
        obj.assignedMechanicId && typeof obj.assignedMechanicId === 'object'
          ? obj.assignedMechanicId
          : null,
    };
  });

  return {
    kpis: {
      totalAvailableInventory,
      totalInventoryValue: round2(totalInventoryValue),
      todaySales: round2(todaySales),
      monthlyRevenue: round2(monthlyRevenue + monthlyGst),
      monthlyNetRevenue: round2(monthlyRevenue),
      totalProfit: round2(totalProfit),
      grossProfit: round2(grossProfit),
      totalExpenses: round2(totalExpenses),
      pendingCustomerPayments: round2(pendingCustomerPayments),
      incomingSupplierStockUnits,
      incomingSupplierStockValue: round2(incomingSupplierStockValue),
      totalRegisteredCustomers: customers.length,
      todayBikeServices: todayServicesCount,
      lowStockCount: lowStockAlerts.length,
      outOfStockCount: outOfStockProducts.length,
    },
    lowStockAlerts,
    outOfStockProducts,
    salesOverviewChart: Object.values(dailyMap),
    monthlyRevenueChart,
    topSellingProducts,
    recentTransactions,
    recentInvoices: invoices6M.slice(0, 6).map((i) => i.toJSON()),
    recentCustomers: formattedCustomers.slice(0, 6),
    recentServiceOrders,
    pendingPaymentsOverview,
  };
}
