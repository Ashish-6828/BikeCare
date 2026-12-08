import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { round2, slugify } from '../src/utils/formatters.js';
import { loginSchema, registerSchema } from '../src/validators/auth.validator.js';
import { createPurchaseSchema, receivePurchaseSchema } from '../src/validators/purchase.validator.js';
import { createInvoiceSchema, collectPaymentSchema } from '../src/validators/business.validator.js';

test('round2 rounds financial decimals accurately', () => {
  assert.equal(round2(10.005), 10.01);
  assert.equal(round2(340 * 1.18), 401.2);
  assert.equal(round2(0), 0);
});

test('slugify formats category and shop slugs cleanly', () => {
  assert.equal(slugify('Engine Oil & Lubricants'), 'engine-oil-lubricants');
  assert.equal(slugify('  Shree Ganesh MotoCare  '), 'shree-ganesh-motocare');
});

test('Zod validators enforce auth, purchase, invoice, and payment rules', () => {
  assert.equal(loginSchema.safeParse({ email: 'bad', password: '123' }).success, false);
  assert.equal(
    loginSchema.safeParse({ email: 'rajesh@motodesk.in', password: 'Admin@123' }).success,
    true
  );
  assert.equal(
    registerSchema.safeParse({
      shopName: 'Hero Care',
      name: 'Rajesh',
      email: 'rajesh@hero.in',
      password: 'password123',
    }).success,
    true
  );

  assert.equal(
    createPurchaseSchema.safeParse({
      supplierId: 'sup_1',
      items: [{ productId: 'prod_1', orderedQty: 10, purchasePrice: 245, gstRate: 18 }],
    }).success,
    true
  );

  assert.equal(
    receivePurchaseSchema.safeParse({
      items: [{ purchaseItemId: 'pi_1', receiveQty: 5 }],
    }).success,
    true
  );

  assert.equal(
    createInvoiceSchema.safeParse({
      items: [{ productId: 'prod_1', quantity: 2 }],
      paidAmount: 500,
    }).success,
    true
  );

  assert.equal(
    collectPaymentSchema.safeParse({
      customerId: 'cust_1',
      amount: -50,
    }).success,
    false
  );
});

test('Express app health endpoint and protected route guard work', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.success, true);
    assert.equal(healthBody.service, 'MotoDesk Pro API');

    const protectedRes = await fetch(`http://127.0.0.1:${port}/api/dashboard`);
    assert.equal(protectedRes.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
