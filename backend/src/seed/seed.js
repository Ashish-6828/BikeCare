import '../config/env.js';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  Shop,
  User,
  Setting,
  Category,
  Supplier,
  Product,
  StockTransaction,
  Customer,
  CustomerBike,
  Purchase,
  Invoice,
  Payment,
  ServiceJob,
  Expense,
  Notification,
  AuditLog,
} from '../models/index.js';
import { syncCustomerTotals } from '../services/customer.service.js';

async function seed() {
  console.log('Connecting to MongoDB for seeding...');
  await connectDatabase();

  // Clear existing data
  await Promise.all([
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
    Setting.deleteMany({}),
    Expense.deleteMany({}),
    Payment.deleteMany({}),
    ServiceJob.deleteMany({}),
    Invoice.deleteMany({}),
    CustomerBike.deleteMany({}),
    Customer.deleteMany({}),
    StockTransaction.deleteMany({}),
    Purchase.deleteMany({}),
    Product.deleteMany({}),
    Supplier.deleteMany({}),
    Category.deleteMany({}),
    User.deleteMany({}),
    Shop.deleteMany({}),
  ]);

  const shop = await Shop.create({
    name: 'Shree Ganesh MotoCare & Hero Spares',
    slug: 'shree-ganesh-motocare',
    phone: '+91 98230 45120',
    email: 'contact@shreeganeshmotocare.in',
    address: 'Shop 4, Ground Floor, Tilak Road, Sadashiv Peth, Pune, Maharashtra 411030',
    gstin: '27AABCS1429B1ZS',
    currency: 'INR',
  });

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);

  const [adminUser, advisorUser, mechanicUser] = await User.create([
    {
      shopId: shop._id,
      name: 'Rajesh Deshmukh',
      email: 'rajesh@motodesk.in',
      passwordHash: adminHash,
      role: 'ADMIN',
      phone: '+91 98230 45120',
    },
    {
      shopId: shop._id,
      name: 'Amit Kulkarni',
      email: 'amit@motodesk.in',
      passwordHash: staffHash,
      role: 'STAFF',
      phone: '+91 98231 11223',
    },
    {
      shopId: shop._id,
      name: 'Vikram Jadhav',
      email: 'vikram@motodesk.in',
      passwordHash: staffHash,
      role: 'STAFF',
      phone: '+91 97654 88990',
    },
  ]);

  const defaultWidgetVisibility = {
    kpis: true,
    salesOverview: true,
    monthlyRevenue: true,
    topProducts: true,
    recentTransactions: true,
    recentCustomers: true,
    recentServices: true,
    pendingPayments: true,
  };

  const defaultWidgetOrder = [
    'kpis',
    'salesOverview',
    'monthlyRevenue',
    'topProducts',
    'recentTransactions',
    'recentServices',
    'pendingPayments',
    'recentCustomers',
  ];

  for (const u of [adminUser, advisorUser, mechanicUser]) {
    await Setting.create({
      shopId: shop._id,
      userId: u._id,
      dashboardTitle: 'MotoDesk Pro',
      shopName: shop.name,
      themeMode: 'dark',
      accentColor: '#f97316',
      fontFamily: 'Inter',
      sidebarCollapsed: false,
      widgetVisibility: defaultWidgetVisibility,
      widgetOrder: defaultWidgetOrder,
      currency: 'INR',
      language: 'en',
      gstDefaultRate: 18,
      allowNegativeStock: false,
    });
  }

  const categoryData = [
    {
      name: 'Engine Oil & Lubricants',
      slug: 'engine-oil-lubricants',
      description: 'Hero Genuine 4T oils, gear oils, and chain sprays',
    },
    {
      name: 'Filters & Spark Plugs',
      slug: 'filters-spark-plugs',
      description: 'Air filters, oil filters, and ignition plugs',
    },
    {
      name: 'Brakes & Suspension',
      slug: 'brakes-suspension',
      description: 'Brake shoes, disc pads, and fork oil seals',
    },
    {
      name: 'Clutch & Transmission',
      slug: 'clutch-transmission',
      description: 'Clutch plates, chain sprockets, and drive belts',
    },
    {
      name: 'Electrical & Battery',
      slug: 'electrical-battery',
      description: 'Batteries, bulbs, starter relays, and CDI units',
    },
    {
      name: 'Cables & Body Parts',
      slug: 'cables-body-parts',
      description: 'Clutch, accelerator, speedometer cables, and mirrors',
    },
    {
      name: 'Tyres & Tubes',
      slug: 'tyres-tubes',
      description: 'Tubeless and tube-type two-wheeler tyres',
    },
  ];

  const categories = {};
  for (const c of categoryData) {
    categories[c.slug] = await Category.create({ shopId: shop._id, ...c });
  }

  const [supHero, supLubes, supElec] = await Supplier.create([
    {
      shopId: shop._id,
      name: 'Mahalaxmi Hero Genuine Spares Distributors',
      contactPerson: 'Suresh Agarwal',
      phone: '+91 98220 33445',
      email: 'orders@mahalaxmiherospares.in',
      address: 'Plot 18, Nana Peth Auto Market, Pune 411002',
      gstin: '27AABFM8821K1Z9',
      totalPurchased: 95000,
      totalPaid: 72000,
      outstandingBalance: 23000,
    },
    {
      shopId: shop._id,
      name: 'Deccan Lubricants & Petrochem',
      contactPerson: 'Prakash Nair',
      phone: '+91 98500 77661',
      email: 'sales@deccanlubes.in',
      address: 'MIDC Bhosari, Sector 7, Pune 411026',
      gstin: '27AAACD4410P1Z1',
      totalPurchased: 48000,
      totalPaid: 48000,
      outstandingBalance: 0,
    },
    {
      shopId: shop._id,
      name: 'Western Auto Electricals & Tyres',
      contactPerson: 'Imran Shaikh',
      phone: '+91 99224 55110',
      email: 'western.auto@gmail.com',
      address: 'Rasta Peth, Near Power House, Pune 411011',
      gstin: '27ABCPW1190R1Z4',
      totalPurchased: 36500,
      totalPaid: 25000,
      outstandingBalance: 11500,
    },
  ]);

  const productsSeed = [
    {
      name: 'Hero Genuine 4T Plus 10W-30 Engine Oil (900 ml)',
      sku: 'HERO-OIL-900',
      barcode: '8904123400011',
      brand: 'Hero Genuine',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supHero._id,
      description: 'Official Hero MotoCorp 10W-30 SL MA2 mineral engine oil for Splendor, HF Deluxe.',
      purchasePrice: 245,
      sellingPrice: 340,
      gstRate: 18,
      unit: 'bottle',
      availableQty: 48,
      minStockLevel: 15,
      storageLocation: 'Rack A1',
    },
    {
      name: 'Hero Genuine 4T Plus 10W-30 Engine Oil (1 Litre)',
      sku: 'HERO-OIL-1000',
      barcode: '8904123400028',
      brand: 'Hero Genuine',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supHero._id,
      description: 'Hero MotoCorp 10W-30 1L pack for Glamour, Super Splendor, and 125cc bikes.',
      purchasePrice: 280,
      sellingPrice: 385,
      gstRate: 18,
      unit: 'bottle',
      availableQty: 32,
      minStockLevel: 12,
      storageLocation: 'Rack A1',
    },
    {
      name: 'Hero Genuine Xtreme 10W-30 Full Synthetic Oil (1.2L)',
      sku: 'HERO-OIL-SYN12',
      barcode: '8904123400035',
      brand: 'Hero Genuine',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supHero._id,
      description: 'Full synthetic performance oil for Xpulse 200, Xtreme 160R/200S.',
      purchasePrice: 490,
      sellingPrice: 650,
      gstRate: 18,
      unit: 'bottle',
      availableQty: 6,
      minStockLevel: 8,
      storageLocation: 'Rack A2',
    },
    {
      name: 'Castrol Activ 4T 20W-40 Engine Oil (1L)',
      sku: 'CAST-ACT-1000',
      barcode: '8901122000145',
      brand: 'Castrol',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supLubes._id,
      description: 'Actibond molecule protection 20W-40 engine oil for commuter bikes.',
      purchasePrice: 310,
      sellingPrice: 420,
      gstRate: 18,
      unit: 'bottle',
      availableQty: 24,
      minStockLevel: 10,
      storageLocation: 'Rack A3',
    },
    {
      name: 'Hero Genuine Scooter Gear Oil 120ml',
      sku: 'HERO-GEAR-120',
      barcode: '8904123400059',
      brand: 'Hero Genuine',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supHero._id,
      description: 'Transmission gear oil for Pleasure+, Maestro Edge, Destini 125.',
      purchasePrice: 52,
      sellingPrice: 85,
      gstRate: 18,
      unit: 'tube',
      availableQty: 28,
      minStockLevel: 10,
      storageLocation: 'Rack A2',
    },
    {
      name: 'Hero Genuine Air Filter Element (Splendor+ / HF Deluxe)',
      sku: 'HERO-AF-SPL',
      barcode: '8904123400110',
      brand: 'Hero Genuine',
      categoryId: categories['filters-spark-plugs']._id,
      supplierId: supHero._id,
      description: 'Viscous paper air filter element for BS4/BS6 Splendor Plus.',
      purchasePrice: 95,
      sellingPrice: 155,
      gstRate: 18,
      unit: 'pcs',
      availableQty: 22,
      minStockLevel: 8,
      storageLocation: 'Rack B1',
    },
    {
      name: 'NGK CPR8EA-9 Spark Plug',
      sku: 'NGK-SP-CPR8',
      barcode: '8902233445511',
      brand: 'NGK',
      categoryId: categories['filters-spark-plugs']._id,
      supplierId: supElec._id,
      description: 'OEM resistor spark plug compatible with Hero, Honda, Bajaj 100cc-150cc.',
      purchasePrice: 78,
      sellingPrice: 130,
      gstRate: 18,
      unit: 'pcs',
      availableQty: 35,
      minStockLevel: 10,
      storageLocation: 'Rack B2',
    },
    {
      name: 'Hero Genuine Rear Brake Shoe Kit (130mm)',
      sku: 'HERO-BS-130',
      barcode: '8904123400219',
      brand: 'Hero Genuine',
      categoryId: categories['brakes-suspension']._id,
      supplierId: supHero._id,
      description: 'Asbestos-free rear drum brake shoe set with springs.',
      purchasePrice: 145,
      sellingPrice: 230,
      gstRate: 18,
      unit: 'set',
      availableQty: 19,
      minStockLevel: 8,
      storageLocation: 'Rack C1',
    },
    {
      name: 'Hero Genuine Front Disc Brake Pad Set',
      sku: 'HERO-DP-01',
      barcode: '8904123400226',
      brand: 'Hero Genuine',
      categoryId: categories['brakes-suspension']._id,
      supplierId: supHero._id,
      description: 'Front caliper disc brake pad set for Glamour, Xpulse, Xtreme.',
      purchasePrice: 210,
      sellingPrice: 325,
      gstRate: 18,
      unit: 'set',
      availableQty: 4,
      minStockLevel: 6,
      storageLocation: 'Rack C1',
    },
    {
      name: 'Hero Genuine Clutch Plate Assembly (4-Plate)',
      sku: 'HERO-CP-100',
      barcode: '8904123400318',
      brand: 'Hero Genuine',
      categoryId: categories['clutch-transmission']._id,
      supplierId: supHero._id,
      description: 'Complete friction clutch plate set for 100cc Hero engines.',
      purchasePrice: 340,
      sellingPrice: 495,
      gstRate: 18,
      unit: 'set',
      availableQty: 14,
      minStockLevel: 5,
      storageLocation: 'Rack D1',
    },
    {
      name: 'Hero Genuine Chain & Sprocket Kit (428H-110L)',
      sku: 'HERO-CSK-SPL',
      barcode: '8904123400325',
      brand: 'Hero Genuine',
      categoryId: categories['clutch-transmission']._id,
      supplierId: supHero._id,
      description: 'Heavy duty drive chain with front & rear sprockets for Splendor/Passion.',
      purchasePrice: 540,
      sellingPrice: 780,
      gstRate: 18,
      unit: 'kit',
      availableQty: 0,
      minStockLevel: 5,
      storageLocation: 'Rack D2',
    },
    {
      name: 'Exide Xplore 12V 4Ah VRLA Battery (XLTZ4)',
      sku: 'EXIDE-BAT-4L',
      barcode: '8903311004412',
      brand: 'Exide',
      categoryId: categories['electrical-battery']._id,
      supplierId: supElec._id,
      description: 'Maintenance-free AGM motorcycle battery with 48-month warranty.',
      purchasePrice: 890,
      sellingPrice: 1250,
      gstRate: 28,
      unit: 'pcs',
      availableQty: 9,
      minStockLevel: 4,
      storageLocation: 'Rack E1',
    },
    {
      name: 'Philips H4 HS1 12V 35/35W Halogen Headlight Bulb',
      sku: 'PHIL-H4-35W',
      barcode: '8904411223344',
      brand: 'Philips',
      categoryId: categories['electrical-battery']._id,
      supplierId: supElec._id,
      description: 'Standard two-wheeler halogen headlight bulb.',
      purchasePrice: 95,
      sellingPrice: 165,
      gstRate: 18,
      unit: 'pcs',
      availableQty: 26,
      minStockLevel: 8,
      storageLocation: 'Rack E2',
    },
    {
      name: 'Hero Genuine Clutch Cable (Splendor+ BS6)',
      sku: 'HERO-CC-BS6',
      barcode: '8904123400417',
      brand: 'Hero Genuine',
      categoryId: categories['cables-body-parts']._id,
      supplierId: supHero._id,
      description: 'Inner Teflon-lined clutch cable for smooth lever action.',
      purchasePrice: 68,
      sellingPrice: 115,
      gstRate: 18,
      unit: 'pcs',
      availableQty: 18,
      minStockLevel: 6,
      storageLocation: 'Rack F1',
    },
    {
      name: 'MRF Nylogrip Zapper 80/100-18 Rear Tubeless Tyre',
      sku: 'MRF-TYR-8018',
      barcode: '8905511008018',
      brand: 'MRF',
      categoryId: categories['tyres-tubes']._id,
      supplierId: supElec._id,
      description: 'High-mileage commuter rear tubeless tyre for 100cc-125cc bikes.',
      purchasePrice: 1320,
      sellingPrice: 1750,
      gstRate: 28,
      unit: 'pcs',
      availableQty: 7,
      minStockLevel: 4,
      storageLocation: 'Tyre Bay 1',
    },
    {
      name: 'Motul Chain Clean & Chain Lube Combo Spray',
      sku: 'MOTUL-CLN-COMBO',
      barcode: '8906611001234',
      brand: 'Motul',
      categoryId: categories['engine-oil-lubricants']._id,
      supplierId: supLubes._id,
      description: 'C1 + C2 chain cleaner and white chain lube 150ml combo.',
      purchasePrice: 290,
      sellingPrice: 410,
      gstRate: 18,
      unit: 'set',
      availableQty: 11,
      minStockLevel: 5,
      storageLocation: 'Rack A3',
    },
  ];

  const products = {};
  for (const p of productsSeed) {
    const created = await Product.create({ shopId: shop._id, ...p });
    products[p.sku] = created;
    if (p.availableQty > 0) {
      await StockTransaction.create({
        shopId: shop._id,
        productId: created._id,
        userId: adminUser._id,
        type: 'OPENING',
        quantityChange: p.availableQty,
        previousQty: 0,
        newQty: p.availableQty,
        unitCost: p.purchasePrice,
        referenceType: 'OPENING_STOCK',
        notes: 'Initial opening inventory balance',
      });
    }
  }

  const customersSeed = [
    {
      name: 'Rohan Patil',
      phone: '+91 98234 11001',
      email: 'rohan.patil@gmail.com',
      address: 'Kothrud, Pune',
      bike: {
        brand: 'Hero',
        model: 'Splendor Plus',
        registrationNumber: 'MH-12-AB-4521',
        year: 2022,
        color: 'Black Silver',
      },
    },
    {
      name: 'Sandeep Pawar',
      phone: '+91 98234 11002',
      email: 'sandeep.pawar@yahoo.in',
      address: 'Karve Nagar, Pune',
      bike: {
        brand: 'Hero',
        model: 'Xpulse 200 4V',
        registrationNumber: 'MH-12-TR-8890',
        year: 2023,
        color: 'Rally Red',
      },
    },
    {
      name: 'Mahesh Shinde',
      phone: '+91 98234 11003',
      address: 'Sinhagad Road, Pune',
      bike: {
        brand: 'Hero',
        model: 'HF Deluxe',
        registrationNumber: 'MH-12-CD-3319',
        year: 2021,
        color: 'Candy Blazing Red',
      },
    },
    {
      name: 'Priya Joshi',
      phone: '+91 98234 11004',
      email: 'priya.joshi@gmail.com',
      address: 'Deccan Gymkhana, Pune',
      bike: {
        brand: 'Honda',
        model: 'Activa 6G',
        registrationNumber: 'MH-12-EF-7741',
        year: 2023,
        color: 'Matte Axis Grey',
      },
    },
    {
      name: 'Kiran Gaikwad',
      phone: '+91 98234 11005',
      address: 'Swargate, Pune',
      bike: {
        brand: 'Hero',
        model: 'Passion Pro',
        registrationNumber: 'MH-12-GH-6012',
        year: 2020,
        color: 'Sports Red',
      },
    },
    {
      name: 'Ganesh More',
      phone: '+91 98234 11006',
      address: 'Bibwewadi, Pune',
      bike: {
        brand: 'Bajaj',
        model: 'Pulsar 150',
        registrationNumber: 'MH-12-JK-9104',
        year: 2021,
        color: 'Neon Red',
      },
    },
  ];

  const customers = [];
  for (const c of customersSeed) {
    const { bike, ...custFields } = c;
    const customer = await Customer.create({ shopId: shop._id, ...custFields });
    const createdBike = await CustomerBike.create({
      shopId: shop._id,
      customerId: customer._id,
      ...bike,
    });
    customers.push({ customer, bike: createdBike });
  }

  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  await Purchase.create([
    {
      shopId: shop._id,
      supplierId: supHero._id,
      createdById: adminUser._id,
      poNumber: 'PO-2026-001',
      orderDate: daysAgo(12),
      expectedDeliveryDate: daysAgo(9),
      receivedDate: daysAgo(9),
      status: 'RECEIVED',
      subtotal: 19600,
      gstAmount: 3528,
      totalAmount: 23128,
      paidAmount: 23128,
      notes: 'Monthly Hero Genuine 4T oil bulk replenishment',
      items: [
        {
          productId: products['HERO-OIL-900']._id,
          orderedQty: 40,
          receivedQty: 40,
          purchasePrice: 245,
          gstRate: 18,
          totalCost: 11564,
        },
        {
          productId: products['HERO-OIL-1000']._id,
          orderedQty: 35,
          receivedQty: 35,
          purchasePrice: 280,
          gstRate: 18,
          totalCost: 11564,
        },
      ],
    },
    {
      shopId: shop._id,
      supplierId: supHero._id,
      createdById: adminUser._id,
      poNumber: 'PO-2026-002',
      orderDate: daysAgo(3),
      expectedDeliveryDate: daysFromNow(2),
      status: 'PARTIALLY_RECEIVED',
      subtotal: 15100,
      gstAmount: 2718,
      totalAmount: 17818,
      paidAmount: 8000,
      notes: 'Urgent restock for chain sprocket kit & disc brake pads',
      items: [
        {
          productId: products['HERO-CSK-SPL']._id,
          orderedQty: 15,
          receivedQty: 0,
          purchasePrice: 540,
          gstRate: 18,
          totalCost: 9558,
        },
        {
          productId: products['HERO-DP-01']._id,
          orderedQty: 20,
          receivedQty: 10,
          purchasePrice: 210,
          gstRate: 18,
          totalCost: 4956,
        },
        {
          productId: products['HERO-OIL-SYN12']._id,
          orderedQty: 10,
          receivedQty: 4,
          purchasePrice: 490,
          gstRate: 18,
          totalCost: 3304,
        },
      ],
    },
    {
      shopId: shop._id,
      supplierId: supElec._id,
      createdById: advisorUser._id,
      poNumber: 'PO-2026-003',
      orderDate: daysAgo(1),
      expectedDeliveryDate: daysFromNow(3),
      status: 'ORDERED',
      subtotal: 11880,
      gstAmount: 3326.4,
      totalAmount: 15206.4,
      paidAmount: 0,
      notes: 'Exide battery and MRF tyre consignment',
      items: [
        {
          productId: products['EXIDE-BAT-4L']._id,
          orderedQty: 6,
          receivedQty: 0,
          purchasePrice: 890,
          gstRate: 28,
          totalCost: 6835.2,
        },
        {
          productId: products['MRF-TYR-8018']._id,
          orderedQty: 5,
          receivedQty: 0,
          purchasePrice: 1320,
          gstRate: 28,
          totalCost: 8371.2,
        },
      ],
    },
  ]);

  const invoiceRecords = [
    {
      invoiceNumber: 'INV-2026-001',
      customerIdx: 0,
      date: daysAgo(10),
      items: [
        { prod: products['HERO-OIL-900'], qty: 2 },
        { prod: products['HERO-AF-SPL'], qty: 1 },
      ],
      discount: 0,
      paid: 835,
      method: 'UPI',
    },
    {
      invoiceNumber: 'INV-2026-002',
      customerIdx: 1,
      date: daysAgo(6),
      items: [
        { prod: products['HERO-OIL-SYN12'], qty: 2 },
        { prod: products['MOTUL-CLN-COMBO'], qty: 1 },
      ],
      discount: 50,
      paid: 1660,
      method: 'CARD',
    },
    {
      invoiceNumber: 'INV-2026-003',
      customerIdx: 2,
      date: daysAgo(4),
      items: [
        { prod: products['MRF-TYR-8018'], qty: 1 },
        { prod: products['HERO-BS-130'], qty: 1 },
        { prod: products['HERO-OIL-900'], qty: 2 },
      ],
      discount: 100,
      paid: 1500,
      method: 'CASH',
    },
    {
      invoiceNumber: 'INV-2026-004',
      customerIdx: 3,
      date: daysAgo(2),
      items: [
        { prod: products['CAST-ACT-1000'], qty: 2 },
        { prod: products['HERO-GEAR-120'], qty: 2 },
      ],
      discount: 0,
      paid: 1010,
      method: 'UPI',
    },
    {
      invoiceNumber: 'INV-2026-005',
      customerIdx: 4,
      date: daysAgo(0),
      items: [
        { prod: products['EXIDE-BAT-4L'], qty: 1 },
        { prod: products['HERO-OIL-900'], qty: 2 },
        { prod: products['NGK-SP-CPR8'], qty: 1 },
      ],
      discount: 60,
      paid: 1000,
      method: 'UPI',
    },
    {
      invoiceNumber: 'INV-2026-006',
      customerIdx: 5,
      date: daysAgo(0),
      items: [
        { prod: products['HERO-OIL-1000'], qty: 3 },
        { prod: products['PHIL-H4-35W'], qty: 2 },
      ],
      discount: 0,
      paid: 1485,
      method: 'CASH',
    },
  ];

  for (let i = 0; i < invoiceRecords.length; i++) {
    const rec = invoiceRecords[i];
    const cust = customers[rec.customerIdx].customer;
    let subtotal = 0;
    let totalGst = 0;

    const lineItems = rec.items.map((item) => {
      const base = Number(item.prod.sellingPrice) * item.qty;
      const gst = Number(((base * Number(item.prod.gstRate)) / 100).toFixed(2));
      subtotal += base;
      totalGst += gst;
      return {
        productId: item.prod._id,
        productName: item.prod.name,
        sku: item.prod.sku,
        quantity: item.qty,
        unitPrice: item.prod.sellingPrice,
        purchasePrice: item.prod.purchasePrice,
        gstRate: item.prod.gstRate,
        gstAmount: gst,
        discount: 0,
        totalPrice: Number((base + gst).toFixed(2)),
      };
    });

    const totalAmount = Number((subtotal + totalGst - rec.discount).toFixed(2));
    const paidAmount = Math.min(rec.paid, totalAmount);
    const pendingAmount = Number((totalAmount - paidAmount).toFixed(2));
    const paymentStatus = pendingAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

    const inv = await Invoice.create({
      shopId: shop._id,
      customerId: cust._id,
      createdById: adminUser._id,
      invoiceNumber: rec.invoiceNumber,
      invoiceDate: rec.date,
      dueDate: pendingAmount > 0 ? daysFromNow(7) : null,
      subtotal,
      discountAmount: rec.discount,
      gstRate: 18,
      gstAmount: totalGst,
      totalAmount,
      paidAmount,
      pendingAmount,
      paymentStatus,
      items: lineItems,
    });

    if (paidAmount > 0) {
      await Payment.create({
        shopId: shop._id,
        customerId: cust._id,
        invoiceId: inv._id,
        receivedById: adminUser._id,
        direction: 'INCOMING',
        amount: paidAmount,
        method: rec.method,
        paymentDate: rec.date,
        receiptNumber: `RCP-2026-00${i + 1}`,
        notes: `Payment for ${rec.invoiceNumber}`,
      });
    }
  }

  const job1 = await ServiceJob.create({
    shopId: shop._id,
    customerId: customers[0].customer._id,
    bikeId: customers[0].bike._id,
    assignedMechanicId: mechanicUser._id,
    createdById: advisorUser._id,
    jobCardNumber: 'JC-2026-001',
    odometerReading: 18450,
    serviceType: 'Full Periodic Service + Oil Change',
    complaints: 'Engine vibration at 50 kmph, clutch slipping slightly',
    workDone: 'Replaced Hero 4T 10W-30 oil, cleaned air filter, adjusted clutch play',
    status: 'DELIVERED',
    partsTotal: 495,
    labourCharges: 350,
    additionalCharges: 50,
    discountAmount: 0,
    gstAmount: 89.1,
    totalBill: 984.1,
    paidAmount: 984.1,
    pendingAmount: 0,
    serviceDate: daysAgo(2),
    completedAt: daysAgo(2),
    deliveredAt: daysAgo(1),
    parts: [
      {
        productId: products['HERO-OIL-900']._id,
        partName: products['HERO-OIL-900'].name,
        quantity: 1,
        unitPrice: 340,
        purchasePrice: 245,
        totalPrice: 340,
      },
      {
        productId: products['HERO-AF-SPL']._id,
        partName: products['HERO-AF-SPL'].name,
        quantity: 1,
        unitPrice: 155,
        purchasePrice: 95,
        totalPrice: 155,
      },
    ],
  });

  await Payment.create({
    shopId: shop._id,
    customerId: customers[0].customer._id,
    serviceJobId: job1._id,
    receivedById: advisorUser._id,
    direction: 'INCOMING',
    amount: 984.1,
    method: 'UPI',
    paymentDate: daysAgo(1),
    receiptNumber: 'RCP-2026-010',
    notes: 'Service bill payment for JC-2026-001',
  });

  await ServiceJob.create([
    {
      shopId: shop._id,
      customerId: customers[1].customer._id,
      bikeId: customers[1].bike._id,
      assignedMechanicId: mechanicUser._id,
      createdById: advisorUser._id,
      jobCardNumber: 'JC-2026-002',
      odometerReading: 12300,
      serviceType: 'Synthetic Oil Service & Brake Inspection',
      complaints: 'Front brake squeaking noise',
      workDone: 'Drained old oil, filled Hero Xtreme Synthetic 10W-30, replaced front brake pads',
      status: 'IN_PROGRESS',
      partsTotal: 975,
      labourCharges: 450,
      additionalCharges: 0,
      discountAmount: 0,
      gstAmount: 175.5,
      totalBill: 1600.5,
      paidAmount: 500,
      pendingAmount: 1100.5,
      serviceDate: now,
      parts: [
        {
          productId: products['HERO-OIL-SYN12']._id,
          partName: products['HERO-OIL-SYN12'].name,
          quantity: 1,
          unitPrice: 650,
          purchasePrice: 490,
          totalPrice: 650,
        },
        {
          productId: products['HERO-DP-01']._id,
          partName: products['HERO-DP-01'].name,
          quantity: 1,
          unitPrice: 325,
          purchasePrice: 210,
          totalPrice: 325,
        },
      ],
    },
    {
      shopId: shop._id,
      customerId: customers[3].customer._id,
      bikeId: customers[3].bike._id,
      assignedMechanicId: mechanicUser._id,
      createdById: advisorUser._id,
      jobCardNumber: 'JC-2026-003',
      odometerReading: 9820,
      serviceType: 'Scooter General Service',
      complaints: 'Starting trouble in morning, low pickup',
      status: 'INSPECTION',
      partsTotal: 0,
      labourCharges: 300,
      additionalCharges: 0,
      discountAmount: 0,
      gstAmount: 54,
      totalBill: 354,
      paidAmount: 0,
      pendingAmount: 354,
      serviceDate: now,
      parts: [],
    },
  ]);

  for (const entry of customers) {
    await syncCustomerTotals(shop._id, entry.customer._id);
  }

  await Expense.create([
    {
      shopId: shop._id,
      recordedById: adminUser._id,
      title: 'Workshop & Showroom Monthly Rent',
      category: 'Rent',
      amount: 22000,
      expenseDate: daysAgo(5),
      paymentMethod: 'BANK_TRANSFER',
      notes: 'Tilak Road shop monthly lease',
    },
    {
      shopId: shop._id,
      recordedById: adminUser._id,
      title: 'MSEDCL Commercial Electricity Bill',
      category: 'Utilities',
      amount: 3450,
      expenseDate: daysAgo(3),
      paymentMethod: 'UPI',
    },
    {
      shopId: shop._id,
      recordedById: advisorUser._id,
      title: 'Pneumatic Impact Wrench & Socket Set',
      category: 'Workshop Tools',
      amount: 4800,
      expenseDate: daysAgo(8),
      paymentMethod: 'CARD',
    },
    {
      shopId: shop._id,
      recordedById: advisorUser._id,
      title: 'Staff Tea, Snacks & Cleaning Supplies',
      category: 'Operations',
      amount: 1250,
      expenseDate: daysAgo(1),
      paymentMethod: 'CASH',
    },
  ]);

  await Notification.create([
    {
      shopId: shop._id,
      type: 'OUT_OF_STOCK',
      title: 'Out of Stock: Chain & Sprocket Kit',
      message:
        'Hero Genuine Chain & Sprocket Kit (428H-110L) has 0 units left. PO-2026-002 is pending delivery.',
      link: '/inventory',
    },
    {
      shopId: shop._id,
      type: 'LOW_STOCK',
      title: 'Low Stock: Front Disc Brake Pad Set',
      message: 'Only 4 sets remaining (minimum level: 6).',
      link: '/inventory',
    },
    {
      shopId: shop._id,
      type: 'LOW_STOCK',
      title: 'Low Stock: Hero Xtreme Synthetic 10W-30',
      message: 'Only 6 bottles remaining (minimum level: 8).',
      link: '/inventory',
    },
    {
      shopId: shop._id,
      type: 'PAYMENT_DUE',
      title: 'Customer Outstanding Payments',
      message: 'Multiple customer invoices and job cards have pending balances ready for collection.',
      link: '/payments',
    },
  ]);

  await AuditLog.create({
    shopId: shop._id,
    userId: adminUser._id,
    action: 'SYSTEM_SEED',
    entityType: 'Shop',
    entityId: String(shop._id),
    details: { message: 'Initial MongoDB shop data seeded for Shree Ganesh MotoCare' },
  });

  console.log('MongoDB seed completed successfully!');
  console.log('Demo Admin Login: rajesh@motodesk.in / Admin@123');
  console.log('Demo Staff Login: amit@motodesk.in / Staff@123');
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error('Seed error:', err);
  await disconnectDatabase();
  process.exit(1);
});
