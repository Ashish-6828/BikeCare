import OpenAI from 'openai';
import {
  Invoice,
  ServiceJob,
  Payment,
  Product,
  Customer,
  CustomerBike,
  Purchase,
  Expense,
} from '../models/index.js';
import { env } from '../config/env.js';
import { round2, escapeRegex } from '../utils/formatters.js';

const openai = env.openaiApiKey ? new OpenAI({ apiKey: env.openaiApiKey }) : null;

async function toolGetTodaySales(shopId) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [invoices, services, payments] = await Promise.all([
    Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: startOfToday } }).select(
      'invoiceNumber totalAmount paidAmount pendingAmount'
    ),
    ServiceJob.find({
      shopId,
      status: { $ne: 'CANCELLED' },
      serviceDate: { $gte: startOfToday },
    }).select('jobCardNumber totalBill serviceType status'),
    Payment.find({ shopId, direction: 'INCOMING', paymentDate: { $gte: startOfToday } }).select(
      'amount method'
    ),
  ]);

  const invoiceTotal = round2(invoices.reduce((s, i) => s + Number(i.totalAmount), 0));
  const serviceTotal = round2(services.reduce((s, j) => s + Number(j.totalBill), 0));
  const collectedToday = round2(payments.reduce((s, p) => s + Number(p.amount), 0));

  return {
    date: startOfToday.toISOString().slice(0, 10),
    invoiceCount: invoices.length,
    invoiceSalesTotal: invoiceTotal,
    serviceCount: services.length,
    serviceBillsTotal: serviceTotal,
    combinedSalesToday: round2(invoiceTotal + serviceTotal),
    cashCollectedToday: collectedToday,
    invoices: invoices.map((i) => i.toJSON()),
    services: services.map((s) => s.toJSON()),
  };
}

async function toolSearchInventoryStock(shopId, { query = '' } = {}) {
  const filter = { shopId, isActive: true };
  if (query) {
    const rx = { $regex: escapeRegex(query), $options: 'i' };
    filter.$or = [{ name: rx }, { brand: rx }, { sku: rx }];
  }
  const products = await Product.find(filter)
    .populate('categoryId', 'name')
    .sort({ availableQty: 1 })
    .limit(25);

  return {
    matchedCount: products.length,
    totalUnits: products.reduce((s, p) => s + Math.max(0, p.availableQty), 0),
    items: products.map((p) => ({
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      category: p.categoryId?.name,
      availableQty: p.availableQty,
      minStockLevel: p.minStockLevel,
      unit: p.unit,
      sellingPrice: Number(p.sellingPrice),
      purchasePrice: Number(p.purchasePrice),
      storageLocation: p.storageLocation,
    })),
  };
}

async function toolGetPendingCustomerPayments(shopId) {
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
    pendingCustomersCount: customers.length,
    totalOutstandingAmount: round2(
      customers.reduce((s, c) => s + Number(c.outstandingBalance), 0)
    ),
    customers: customers.map((c) => ({
      name: c.name,
      phone: c.phone,
      bikes: bikes
        .filter((b) => String(b.customerId) === String(c._id))
        .map((b) => `${b.brand} ${b.model} (${b.registrationNumber})`),
      outstandingBalance: Number(c.outstandingBalance),
      totalPurchases: Number(c.totalPurchases),
    })),
  };
}

async function toolGetIncomingSupplierStock(shopId) {
  const pos = await Purchase.find({
    shopId,
    status: { $in: ['ORDERED', 'PARTIALLY_RECEIVED'] },
  })
    .populate('supplierId', 'name phone')
    .populate('items.productId', 'name sku unit')
    .sort({ expectedDeliveryDate: 1 });

  let totalPendingUnits = 0;
  let totalPendingValue = 0;
  const orders = pos.map((po) => {
    const pendingItems = (po.items || [])
      .map((it) => {
        const pendingQty = Math.max(0, it.orderedQty - it.receivedQty);
        totalPendingUnits += pendingQty;
        totalPendingValue += pendingQty * Number(it.purchasePrice);
        return {
          product: it.productId?.name,
          sku: it.productId?.sku,
          orderedQty: it.orderedQty,
          receivedQty: it.receivedQty,
          pendingQty,
          unit: it.productId?.unit,
        };
      })
      .filter((x) => x.pendingQty > 0);

    return {
      poNumber: po.poNumber,
      supplier: po.supplierId?.name,
      status: po.status,
      expectedDeliveryDate: po.expectedDeliveryDate,
      pendingItems,
    };
  });

  return {
    openPurchaseOrdersCount: pos.length,
    totalPendingUnits,
    totalPendingValue: round2(totalPendingValue),
    orders,
  };
}

async function toolGetMonthlyProfitLoss(shopId) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [invoices, services, expenses] = await Promise.all([
    Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: startOfMonth } }),
    ServiceJob.find({
      shopId,
      status: { $ne: 'CANCELLED' },
      serviceDate: { $gte: startOfMonth },
    }),
    Expense.find({ shopId, expenseDate: { $gte: startOfMonth } }),
  ]);

  let grossRevenue = 0;
  let netRevenueExGst = 0;
  let cogs = 0;
  for (const inv of invoices) {
    grossRevenue += Number(inv.totalAmount);
    netRevenueExGst += Number(inv.subtotal) - Number(inv.discountAmount);
    for (const it of inv.items || []) cogs += Number(it.purchasePrice) * it.quantity;
  }
  for (const srv of services) {
    grossRevenue += Number(srv.totalBill);
    netRevenueExGst +=
      Number(srv.partsTotal) +
      Number(srv.labourCharges) +
      Number(srv.additionalCharges) -
      Number(srv.discountAmount);
    for (const pt of srv.parts || []) cogs += Number(pt.purchasePrice) * pt.quantity;
  }
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const grossProfit = round2(netRevenueExGst - cogs);
  const netProfit = round2(grossProfit - totalExpenses);

  return {
    month: now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    grossRevenueInclGst: round2(grossRevenue),
    netRevenueExclGst: round2(netRevenueExGst),
    costOfGoodsSold: round2(cogs),
    grossProfit,
    operatingExpenses: round2(totalExpenses),
    netProfit,
  };
}

async function toolGetReorderAndTopSelling(shopId) {
  const [products, invoices, services] = await Promise.all([
    Product.find({ shopId, isActive: true }).sort({ availableQty: 1 }),
    Invoice.find({ shopId, status: 'COMPLETED' }).select('items'),
    ServiceJob.find({ shopId, status: { $ne: 'CANCELLED' } }).select('parts'),
  ]);

  const needReorder = products
    .filter((p) => p.availableQty <= p.minStockLevel)
    .map((p) => ({
      name: p.name,
      sku: p.sku,
      availableQty: p.availableQty,
      minStockLevel: p.minStockLevel,
      suggestedOrderQty: Math.max(p.minStockLevel * 2 - p.availableQty, 5),
    }));

  const salesAgg = {};
  for (const inv of invoices) {
    for (const it of inv.items || []) {
      const pid = String(it.productId);
      if (!salesAgg[pid]) {
        salesAgg[pid] = { name: it.productName, sku: it.sku, unitsSold: 0, revenue: 0 };
      }
      salesAgg[pid].unitsSold += it.quantity;
      salesAgg[pid].revenue = round2(salesAgg[pid].revenue + Number(it.totalPrice));
    }
  }
  for (const srv of services) {
    for (const pt of srv.parts || []) {
      const pid = String(pt.productId);
      if (!salesAgg[pid]) {
        salesAgg[pid] = { name: pt.partName, sku: '', unitsSold: 0, revenue: 0 };
      }
      salesAgg[pid].unitsSold += pt.quantity;
      salesAgg[pid].revenue = round2(salesAgg[pid].revenue + Number(pt.totalPrice));
    }
  }

  const topSelling = Object.values(salesAgg)
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 6);

  return { needReorder, topSelling };
}

const openAiTools = [
  {
    type: 'function',
    function: {
      name: 'get_today_sales',
      description: 'Get today sales revenue, invoice count, service bills, and cash collected.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_inventory_stock',
      description:
        'Search inventory products such as Hero engine oil, filters, brake pads, tyres, etc.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_pending_customer_payments',
      description: 'Get customers with pending/outstanding payments and total accounts receivable.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_incoming_supplier_stock',
      description: 'Get pending incoming stock from suppliers on open purchase orders.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_monthly_profit_loss',
      description: 'Get current month gross revenue, COGS, operating expenses, and net profit.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_reorder_and_top_selling',
      description: 'Get products needing reordering and top-selling products.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

async function executeToolCall(shopId, name, args = {}) {
  switch (name) {
    case 'get_today_sales':
      return toolGetTodaySales(shopId);
    case 'search_inventory_stock':
      return toolSearchInventoryStock(shopId, args);
    case 'get_pending_customer_payments':
      return toolGetPendingCustomerPayments(shopId);
    case 'get_incoming_supplier_stock':
      return toolGetIncomingSupplierStock(shopId);
    case 'get_monthly_profit_loss':
      return toolGetMonthlyProfitLoss(shopId);
    case 'get_reorder_and_top_selling':
      return toolGetReorderAndTopSelling(shopId);
    default:
      return { error: 'Unknown tool' };
  }
}

function formatINR(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

async function smartFallbackResponse(shopId, message) {
  const q = message.toLowerCase();
  const isHindi = /aaj|kitn|baki|hua|ka |hai|hain|mahin|bech|udhar|kharch|munafa|maal/.test(q);

  if (q.includes('aaj') || q.includes('today') || q.includes('sale')) {
    const data = await toolGetTodaySales(shopId);
    const answer = isHindi
      ? `**Aaj ki Sale Summary (${data.date}):**\n• Total Combined Sale: **${formatINR(
          data.combinedSalesToday
        )}**\n• Spare Parts Invoices (${data.invoiceCount}): **${formatINR(
          data.invoiceSalesTotal
        )}**\n• Bike Service Bills (${data.serviceCount}): **${formatINR(
          data.serviceBillsTotal
        )}**\n• Cash/UPI Collected Today: **${formatINR(data.cashCollectedToday)}**`
      : `**Today's Sales Summary (${data.date}):**\n• Total Combined Sales: **${formatINR(
          data.combinedSalesToday
        )}**\n• Counter Invoices (${data.invoiceCount}): **${formatINR(
          data.invoiceSalesTotal
        )}**\n• Service Job Bills (${data.serviceCount}): **${formatINR(
          data.serviceBillsTotal
        )}**\n• Payments Collected Today: **${formatINR(data.cashCollectedToday)}**`;
    return { answer, dataUsed: ['get_today_sales'], mode: 'smart-db' };
  }

  if (q.includes('oil') || q.includes('stock') || q.includes('hero') || q.includes('inventory')) {
    if (
      q.includes('supplier') ||
      q.includes('aana') ||
      q.includes('incoming') ||
      q.includes('order')
    ) {
      const inc = await toolGetIncomingSupplierStock(shopId);
      const list = inc.orders
        .map(
          (o) =>
            `• **${o.poNumber}** (${o.supplier} – ${o.status}): ${o.pendingItems
              .map((i) => `${i.product}: ${i.pendingQty} ${i.unit} baki`)
              .join(', ')}`
        )
        .join('\n');
      const answer = isHindi
        ? `**Supplier se Aane Wala Stock:**\n• Open Purchase Orders: **${
            inc.openPurchaseOrdersCount
          }**\n• Total Pending Units: **${inc.totalPendingUnits} units** (Value: **${formatINR(
            inc.totalPendingValue
          )}**)\n${list || 'Koi pending PO nahi hai.'}`
        : `**Incoming Supplier Stock:**\n• Open Purchase Orders: **${
            inc.openPurchaseOrdersCount
          }**\n• Total Pending Units: **${inc.totalPendingUnits} units** (Value: **${formatINR(
            inc.totalPendingValue
          )}**)\n${list || 'No pending purchase orders.'}`;
      return { answer, dataUsed: ['get_incoming_supplier_stock'], mode: 'smart-db' };
    }

    const keyword = q.includes('oil')
      ? 'Oil'
      : q.includes('hero')
      ? 'Hero'
      : q.includes('brake')
      ? 'Brake'
      : '';
    const inv = await toolSearchInventoryStock(shopId, { query: keyword });
    const lines = inv.items
      .slice(0, 8)
      .map(
        (i) =>
          `• **${i.name}** (${i.sku}): **${i.availableQty} ${i.unit}**${
            i.availableQty <= i.minStockLevel ? ' ⚠️ Low/Out' : ''
          } — MRP ${formatINR(i.sellingPrice)}`
      )
      .join('\n');
    const answer = isHindi
      ? `**Stock Details${keyword ? ` ("${keyword}")` : ''}:**\n• Matched Products: **${
          inv.matchedCount
        }** | Total Units: **${inv.totalUnits}**\n${lines}`
      : `**Inventory Stock${keyword ? ` ("${keyword}")` : ''}:**\n• Matched Products: **${
          inv.matchedCount
        }** | Total Units: **${inv.totalUnits}**\n${lines}`;
    return { answer, dataUsed: ['search_inventory_stock'], mode: 'smart-db' };
  }

  if (
    q.includes('payment') ||
    q.includes('pending') ||
    q.includes('udhar') ||
    q.includes('customer') ||
    q.includes('baki')
  ) {
    const pending = await toolGetPendingCustomerPayments(shopId);
    const lines = pending.customers
      .slice(0, 8)
      .map((c) => `• **${c.name}** (${c.phone}) — **${formatINR(c.outstandingBalance)}** pending`)
      .join('\n');
    const answer = isHindi
      ? `**Pending Customer Payments:**\n• Total **${
          pending.pendingCustomersCount
        } customers** ka payment pending hai.\n• Total Outstanding Amount: **${formatINR(
          pending.totalOutstandingAmount
        )}**\n${lines}`
      : `**Pending Customer Payments:**\n• **${
          pending.pendingCustomersCount
        } customers** have pending balances.\n• Total Receivable: **${formatINR(
          pending.totalOutstandingAmount
        )}**\n${lines}`;
    return { answer, dataUsed: ['get_pending_customer_payments'], mode: 'smart-db' };
  }

  if (
    q.includes('profit') ||
    q.includes('month') ||
    q.includes('munafa') ||
    q.includes('loss') ||
    q.includes('expense')
  ) {
    const pl = await toolGetMonthlyProfitLoss(shopId);
    const answer = isHindi
      ? `**Is Month ka Profit & Loss (${pl.month}):**\n• Gross Revenue (incl. GST): **${formatINR(
          pl.grossRevenueInclGst
        )}**\n• Net Revenue (excl. GST): **${formatINR(
          pl.netRevenueExclGst
        )}**\n• Cost of Goods Sold (COGS): **${formatINR(
          pl.costOfGoodsSold
        )}**\n• Gross Profit: **${formatINR(pl.grossProfit)}**\n• Shop Expenses: **${formatINR(
          pl.operatingExpenses
        )}**\n• **Net Profit: ${formatINR(pl.netProfit)}**`
      : `**Monthly Profit & Loss (${pl.month}):**\n• Gross Revenue (incl. GST): **${formatINR(
          pl.grossRevenueInclGst
        )}**\n• Net Revenue (excl. GST): **${formatINR(
          pl.netRevenueExclGst
        )}**\n• Cost of Goods Sold: **${formatINR(
          pl.costOfGoodsSold
        )}**\n• Gross Profit: **${formatINR(pl.grossProfit)}**\n• Operating Expenses: **${formatINR(
          pl.operatingExpenses
        )}**\n• **Net Profit: ${formatINR(pl.netProfit)}**`;
    return { answer, dataUsed: ['get_monthly_profit_loss'], mode: 'smart-db' };
  }

  if (
    q.includes('reorder') ||
    q.includes('low') ||
    q.includes('top') ||
    q.includes('most') ||
    q.includes('sell')
  ) {
    const { needReorder, topSelling } = await toolGetReorderAndTopSelling(shopId);
    const reorderLines = needReorder
      .map(
        (r) =>
          `• **${r.name}**: ${r.availableQty} left (min ${r.minStockLevel}) → Suggested order: **${r.suggestedOrderQty}**`
      )
      .join('\n');
    const topLines = topSelling
      .map((t, idx) => `${idx + 1}. **${t.name}** — ${t.unitsSold} units (${formatINR(t.revenue)})`)
      .join('\n');
    return {
      answer: `**Reorder Recommendations (${needReorder.length} items):**\n${
        reorderLines || 'All items are well stocked.'
      }\n\n**Top Selling Products:**\n${topLines || 'No sales recorded yet.'}`,
      dataUsed: ['get_reorder_and_top_selling'],
      mode: 'smart-db',
    };
  }

  const [today, pl, pending, incoming, reorder] = await Promise.all([
    toolGetTodaySales(shopId),
    toolGetMonthlyProfitLoss(shopId),
    toolGetPendingCustomerPayments(shopId),
    toolGetIncomingSupplierStock(shopId),
    toolGetReorderAndTopSelling(shopId),
  ]);

  return {
    answer: `**MotoDesk Pro Business Snapshot:**\n• Today's Sales: **${formatINR(
      today.combinedSalesToday
    )}** (${today.invoiceCount} invoices, ${today.serviceCount} services)\n• Monthly Net Profit: **${formatINR(
      pl.netProfit
    )}** (Gross Rev: ${formatINR(
      pl.grossRevenueInclGst
    )})\n• Pending Customer Receivables: **${formatINR(pending.totalOutstandingAmount)}** (${
      pending.pendingCustomersCount
    } customers)\n• Incoming Supplier Stock: **${incoming.totalPendingUnits} units** (${
      incoming.openPurchaseOrdersCount
    } POs)\n• Items Needing Reorder: **${reorder.needReorder.length}**`,
    dataUsed: [
      'get_today_sales',
      'get_monthly_profit_loss',
      'get_pending_customer_payments',
      'get_incoming_supplier_stock',
      'get_reorder_and_top_selling',
    ],
    mode: 'smart-db',
  };
}

export async function askAiAssistant(shopId, shopName, message, history = []) {
  if (!openai) {
    return smartFallbackResponse(shopId, message);
  }

  const systemPrompt = `You are MotoDesk AI, the intelligent business assistant for "${shopName}", an Indian motorcycle service center and Hero engine oil & spare parts shop.
- Respond in the same language the owner uses (English, Hindi, or Hinglish).
- Always use Indian Rupee (₹) formatting.
- Use the provided read-only tools to fetch real-time figures from the shop database before answering.
- Clearly distinguish Gross Revenue from Net Profit (after COGS and expenses).
- NEVER modify payments, stock, purchases, or invoices directly.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const dataUsed = [];
  let completion = await openai.chat.completions.create({
    model: env.openaiModel,
    messages,
    tools: openAiTools,
    tool_choice: 'auto',
    temperature: 0.2,
  });

  let assistantMsg = completion.choices[0].message;

  if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
    messages.push(assistantMsg);
    for (const tc of assistantMsg.tool_calls) {
      const fnName = tc.function.name;
      const fnArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
      const result = await executeToolCall(shopId, fnName, fnArgs);
      dataUsed.push(fnName);
      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      });
    }

    completion = await openai.chat.completions.create({
      model: env.openaiModel,
      messages,
      temperature: 0.2,
    });
    assistantMsg = completion.choices[0].message;
  }

  return {
    answer: assistantMsg.content,
    dataUsed,
    mode: 'openai',
  };
}

export async function getAiBusinessInsights(shopId) {
  const [today, pl, pending, incoming, reorder] = await Promise.all([
    toolGetTodaySales(shopId),
    toolGetMonthlyProfitLoss(shopId),
    toolGetPendingCustomerPayments(shopId),
    toolGetIncomingSupplierStock(shopId),
    toolGetReorderAndTopSelling(shopId),
  ]);

  return {
    today,
    monthlyProfitLoss: pl,
    pendingPayments: pending,
    incomingStock: incoming,
    reorderRecommendations: reorder.needReorder,
    topSellingProducts: reorder.topSelling,
    aiConfigured: Boolean(openai),
  };
}
