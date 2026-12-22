import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startShop } from './helpers.js';

const address = { full_name: 'Ada Obi', phone: '0803 123 4567', address: '12 Allen Avenue, Ikeja', state: 'Lagos', test_payment: 'approve' };
const stockOf = (db, id) => db.prepare('SELECT stock FROM books WHERE id = ?').get(id).stock;

test('a full order takes stock, empties the cart and shows up in my orders', async (t) => {
  const { db, visitor } = await startShop(t);
  const v = visitor();
  await v.post('/cart/add', { book: 1 });
  await v.post('/cart/add', { book: 1 });
  await v.register();
  assert.match((await v.get('/cart')).body, /Cart \(2\)/, 'cart survives signing up');

  const before = stockOf(db, 1);
  const res = await v.post('/checkout', { ...address, total: 2 * 5500_00 + 2500_00 });
  assert.equal(res.location, '/orders/1');
  assert.equal(stockOf(db, 1), before - 2);
  assert.match((await v.get('/orders/1')).body, /₦13,500/);
  assert.match((await v.get('/cart')).body, /Nothing here yet/);
});

test('delivery is free from ₦40,000', async (t) => {
  const v = (await startShop(t)).visitor();
  await v.post('/cart/add', { book: 14 });
  await v.post('/cart/add', { book: 14 });
  assert.match((await v.get('/cart')).body, /<dd>Free<\/dd>/);
});

test('declined payments, bad details and old totals do not create an order', async (t) => {
  const { db, visitor } = await startShop(t);
  const v = visitor();
  await v.register();
  await v.post('/cart/add', { book: 1 });
  const total = 8000_00;
  assert.equal((await v.post('/checkout', { ...address, total, test_payment: 'decline' })).status, 402);
  assert.equal((await v.post('/checkout', { ...address, total, phone: '123' })).status, 422);
  assert.equal((await v.post('/checkout', { ...address, total: 1 })).status, 409);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  assert.equal(stockOf(db, 1), 14);
});

test('only one of two shoppers gets the last copy', async (t) => {
  const { db, visitor } = await startShop(t);
  db.prepare('UPDATE books SET stock = 1 WHERE id = 1').run();
  const shoppers = [visitor(), visitor()];
  for (const [i, v] of shoppers.entries()) {
    await v.register(`shopper${i}@example.com`);
    await v.post('/cart/add', { book: 1 });
  }
  const results = await Promise.all(shoppers.map((v) => v.post('/checkout', { ...address, total: 8000_00 })));
  assert.deepEqual(results.map((r) => r.location).sort(), ['/cart', '/orders/1']);
  assert.equal(stockOf(db, 1), 0);
});

test('the cart cannot go past the stock', async (t) => {
  const { db, visitor } = await startShop(t);
  const v = visitor();
  await v.post('/cart/add', { book: 17 });
  await v.post('/cart/add', { book: 6 });
  await v.post('/cart/update', { book: 6, quantity: 50 });
  assert.equal(db.prepare('SELECT SUM(quantity) AS n FROM cart_items').get().n, 3);
  assert.equal((await v.post('/cart/update', { book: 6, quantity: -2 })).status, 422);
});

test('nobody can open someone else\'s order', async (t) => {
  const { visitor } = await startShop(t);
  const [a, b] = [visitor(), visitor()];
  await a.register();
  await a.post('/cart/add', { book: 1 });
  await a.post('/checkout', { ...address, total: 8000_00 });
  await b.register('b@example.com');
  assert.equal((await b.get('/orders/1')).status, 404);
  assert.match((await visitor().get('/orders/1')).location, /^\/login/);
});
