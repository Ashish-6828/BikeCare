import OpenAI from 'openai';
import {
  Invoice,
  Payment,
  Product,
  Customer,
  Supplier,
  Purchase,
  Expense,
} from '../models/index.js';
import { env } from '../config/env.js';
import { round2, escapeRegex } from '../utils/formatters.js';

const openai = env.openaiApiKey ? new OpenAI({ apiKey: env.openaiApiKey }) : null;

async function toolGetTodaySales(shopId) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [invoices, payments] = await Promise.all([
    Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: startOfToday } }).select(
      'invoiceNumber totalAmount paidAmount pendingAmount'
    ),
    Payment.find({ shopId, direction: 'INCOMING', paymentDate: { $gte: startOfToday } }).select(
      'amount method'
    ),
  ]);

  const invoiceTotal = round2(invoices.reduce((s, i) => s + Number(i.totalAmount), 0));
  const collectedToday = round2(payments.reduce((s, p) => s + Number(p.amount), 0));

  return {
    date: startOfToday.toISOString().slice(0, 10),
    invoiceCount: invoices.length,
    combinedSalesToday: invoiceTotal,
    cashCollectedToday: collectedToday,
    invoices: invoices.map((i) => i.toJSON()),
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
  const allCustomers = await Customer.find({ shopId, isActive: true }).sort({
    outstandingBalance: -1,
  });
  const pendingCustomers = allCustomers.filter((c) => Number(c.outstandingBalance) > 0);
  const totalCollected = round2(allCustomers.reduce((s, c) => s + Number(c.totalPaid), 0));

  return {
    totalBuyers: allCustomers.length,
    pendingCustomersCount: pendingCustomers.length,
    totalCollectedAmount: totalCollected,
    totalOutstandingAmount: round2(
      pendingCustomers.reduce((s, c) => s + Number(c.outstandingBalance), 0)
    ),
    customers: pendingCustomers.map((c) => ({
      name: c.name,
      phone: c.phone,
      totalPaid: Number(c.totalPaid),
      outstandingBalance: Number(c.outstandingBalance),
      totalPurchases: Number(c.totalPurchases),
    })),
  };
}

async function toolGetIncomingSupplierStock(shopId) {
  const [pos, suppliers] = await Promise.all([
    Purchase.find({
      shopId,
      status: { $in: ['ORDERED', 'PARTIALLY_RECEIVED'] },
    })
      .populate('supplierId', 'name phone')
      .populate('items.productId', 'name sku unit')
      .sort({ expectedDeliveryDate: 1 }),
    Supplier.find({ shopId, isActive: true }),
  ]);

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

  const companyTotalPurchased = round2(
    suppliers.reduce((s, sup) => s + Number(sup.totalPurchased), 0)
  );
  const companyTotalPaid = round2(
    suppliers.reduce((s, sup) => s + Number(sup.totalPaid), 0)
  );
  const companyPendingPayable = round2(
    suppliers.reduce((s, sup) => s + Number(sup.outstandingBalance), 0)
  );

  return {
    openPurchaseOrdersCount: pos.length,
    totalPendingUnits,
    totalPendingValue: round2(totalPendingValue),
    companyTotalPurchased,
    companyTotalPaid,
    companyPendingPayable,
    orders,
  };
}

async function toolGetMonthlyProfitLoss(shopId) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [invoices, expenses] = await Promise.all([
    Invoice.find({ shopId, status: 'COMPLETED', invoiceDate: { $gte: startOfMonth } }),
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
  const [products, invoices] = await Promise.all([
    Product.find({ shopId, isActive: true }).sort({ availableQty: 1 }),
    Invoice.find({ shopId, status: 'COMPLETED' }).select('items'),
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
      description: 'Get today wholesale oil supply revenue, invoice count, and cash collected.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_inventory_stock',
      description: 'Search oil store inventory (Hero engine oil, Castrol, Motul, etc.) and available stock.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_pending_customer_payments',
      description: 'Get buyer payments received and pending receivables.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_incoming_supplier_stock',
      description: 'Get incoming oil stock from companies plus total paid & pending payable to companies.',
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
      description: 'Get oil products needing reordering and top-selling products.',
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
  const isHindi = /aaj|kitn|baki|baaki|hua|ka |hai|hain|mahin|bech|udhar|kharch|munafa|maal|seply|supply|di|rakha|store|campny|company/.test(q);

  if (q.includes('aaj') || q.includes('today') || q.includes('supply') || q.includes('seply') || q.includes('sale')) {
    const data = await toolGetTodaySales(shopId);
    const answer = isHindi
      ? `**Aaj ki Oil Supply Summary (${data.date}):**\n• Total Oil Supply (${data.invoiceCount} bills): **${formatINR(data.combinedSalesToday)}**\n• Aaj Payment Received: **${formatINR(data.cashCollectedToday)}**`
      : `**Today's Oil Supply Summary (${data.date}):**\n• Total Supply (${data.invoiceCount} invoices): **${formatINR(data.combinedSalesToday)}**\n• Payments Collected Today: **${formatINR(data.cashCollectedToday)}**`;
    return { answer, dataUsed: ['get_today_sales'], mode: 'smart-db' };
  }

  if (q.includes('company') || q.includes('campny') || q.includes('supplier') || q.includes('aane') || q.includes('aana') || q.includes('incoming') || q.includes('de di')) {
    const inc = await toolGetIncomingSupplierStock(shopId);
    const list = inc.orders
      .map(
        (o) =>
          `• **${o.poNumber}** (${o.supplier} – ${o.status}): ${o.pendingItems
            .map((i) => `${i.product}: ${i.pendingQty} ${i.unit} aane wala hai`)
            .join(', ')}`
      )
      .join('\n');
    const answer = isHindi
      ? `**Company Stock & Payment Status:**\n• Company se Aane Wala Oil: **${inc.totalPendingUnits} units** (${inc.openPurchaseOrdersCount} open orders, Value: **${formatINR(inc.totalPendingValue)}**)\n• Company ko Total Payment De Di: **${formatINR(inc.companyTotalPaid)}**\n• Company ko Baaki Payable: **${formatINR(inc.companyPendingPayable)}**\n\n**Pending Orders:**\n${list || 'Koi pending order nahi hai.'}`
      : `**Company Incoming Stock & Payments:**\n• Incoming Oil from Companies: **${inc.totalPendingUnits} units** (${inc.openPurchaseOrdersCount} open POs, Value: **${formatINR(inc.totalPendingValue)}**)\n• Total Paid to Companies: **${formatINR(inc.companyTotalPaid)}**\n• Remaining Payable: **${formatINR(inc.companyPendingPayable)}**\n\n${list || 'No pending company orders.'}`;
    return { answer, dataUsed: ['get_incoming_supplier_stock'], mode: 'smart-db' };
  }

  if (q.includes('oil') || q.includes('stock') || q.includes('store') || q.includes('hero') || q.includes('inventory')) {
    const keyword = q.includes('hero') ? 'Hero' : q.includes('castrol') ? 'Castrol' : q.includes('oil') ? 'Oil' : '';
    const inv = await toolSearchInventoryStock(shopId, { query: keyword });
    const lines = inv.items
      .slice(0, 10)
      .map(
        (i) =>
          `• **${i.name}** (${i.sku}): **${i.availableQty} ${i.unit}**${
            i.availableQty <= i.minStockLevel ? ' ⚠️ Low/Out' : ''
          } — Rate ${formatINR(i.sellingPrice)}`
      )
      .join('\n');
    const answer = isHindi
      ? `**Store Oil Stock${keyword ? ` ("${keyword}")` : ''}:**\n• Total Products: **${inv.matchedCount}** | Total Store Stock: **${inv.totalUnits} units**\n${lines}`
      : `**Store Oil Inventory${keyword ? ` ("${keyword}")` : ''}:**\n• Products: **${inv.matchedCount}** | Total Units: **${inv.totalUnits}**\n${lines}`;
    return { answer, dataUsed: ['search_inventory_stock'], mode: 'smart-db' };
  }

  if (q.includes('payment') || q.includes('pending') || q.includes('udhar') || q.includes('buyer') || q.includes('customer') || q.includes('baki') || q.includes('baaki')) {
    const pending = await toolGetPendingCustomerPayments(shopId);
    const lines = pending.customers
      .slice(0, 8)
      .map((c) => `• **${c.name}** (${c.phone}) — Paid: ${formatINR(c.totalPaid)} | **Baaki: ${formatINR(c.outstandingBalance)}**`)
      .join('\n');
    const answer = isHindi
      ? `**Buyers Payment Report:**\n• Total Payment Received (Aa Chuka): **${formatINR(pending.totalCollectedAmount)}**\n• **${pending.pendingCustomersCount} buyers** ki payment baaki hai: **${formatINR(pending.totalOutstandingAmount)}**\n${lines}`
      : `**Buyer Payments Summary:**\n• Total Received: **${formatINR(pending.totalCollectedAmount)}**\n• Pending from **${pending.pendingCustomersCount} buyers**: **${formatINR(pending.totalOutstandingAmount)}**\n${lines}`;
    return { answer, dataUsed: ['get_pending_customer_payments'], mode: 'smart-db' };
  }

  if (q.includes('profit') || q.includes('month') || q.includes('munafa') || q.includes('loss') || q.includes('expense')) {
    const pl = await toolGetMonthlyProfitLoss(shopId);
    return {
      answer: `**Monthly Profit & Loss (${pl.month}):**\n• Gross Supply Revenue (incl. GST): **${formatINR(pl.grossRevenueInclGst)}**\n• Net Revenue (excl. GST): **${formatINR(pl.netRevenueExclGst)}**\n• Cost of Goods Sold: **${formatINR(pl.costOfGoodsSold)}**\n• Operating Expenses: **${formatINR(pl.operatingExpenses)}**\n• **Net Profit: ${formatINR(pl.netProfit)}**`,
      dataUsed: ['get_monthly_profit_loss'],
      mode: 'smart-db',
    };
  }

  if (q.includes('reorder') || q.includes('low') || q.includes('top') || q.includes('most') || q.includes('sell')) {
    const { needReorder, topSelling } = await toolGetReorderAndTopSelling(shopId);
    const reorderLines = needReorder
      .map((r) => `• **${r.name}**: ${r.availableQty} left (min ${r.minStockLevel}) → Order **${r.suggestedOrderQty}**`)
      .join('\n');
    const topLines = topSelling
      .map((t, idx) => `${idx + 1}. **${t.name}** — ${t.unitsSold} units (${formatINR(t.revenue)})`)
      .join('\n');
    return {
      answer: `**Reorder Needed (${needReorder.length} items):**\n${reorderLines || 'All items well stocked.'}\n\n**Top Selling Oils:**\n${topLines || 'No sales recorded yet.'}`,
      dataUsed: ['get_reorder_and_top_selling'],
      mode: 'smart-db',
    };
  }

  const [today, pl, pending, incoming] = await Promise.all([
    toolGetTodaySales(shopId),
    toolGetMonthlyProfitLoss(shopId),
    toolGetPendingCustomerPayments(shopId),
    toolGetIncomingSupplierStock(shopId),
  ]);

  return {
    answer: `**Wholesale Oil Business Snapshot:**\n• Today's Oil Supply: **${formatINR(today.combinedSalesToday)}**\n• Buyer Payments Received: **${formatINR(pending.totalCollectedAmount)}** | Baaki: **${formatINR(pending.totalOutstandingAmount)}**\n• Incoming Oil from Companies: **${incoming.totalPendingUnits} units** (${incoming.openPurchaseOrdersCount} POs)\n• Paid to Companies: **${formatINR(incoming.companyTotalPaid)}** | Baaki Payable: **${formatINR(incoming.companyPendingPayable)}**\n• Monthly Net Profit: **${formatINR(pl.netProfit)}**`,
    dataUsed: [
      'get_today_sales',
      'get_monthly_profit_loss',
      'get_pending_customer_payments',
      'get_incoming_supplier_stock',
    ],
    mode: 'smart-db',
  };
}

export async function askAiAssistant(shopId, shopName, message, history = []) {
  if (!openai) {
    return smartFallbackResponse(shopId, message);
  }

  const systemPrompt = `You are MotoDesk AI, the intelligent wholesale assistant for "${shopName}", an Indian wholesale engine oil & lubricants distributor.
- Respond in the same language the owner uses (English, Hindi, or Hinglish).
- Always use Indian Rupee (₹) formatting.
- Use the provided read-only tools to fetch live store stock, oil supply, buyer payments received/pending, incoming company stock, company payments paid/payable, and monthly profit.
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
