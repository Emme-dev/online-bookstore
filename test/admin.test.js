import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startShop } from './helpers.js';

async function startAsAdmin(t) {
  const shop = await startShop(t);
  const admin = shop.visitor();
  await admin.register();
  shop.db.prepare('UPDATE users SET is_admin = 1').run();
  return { ...shop, admin };
}
const book = { title: 'Arrow of God', author: 'Chinua Achebe', category: 'Fiction', year: '1964', price: '5400.50', stock: '3', description: '' };

test('customers and visitors cannot reach the admin pages', async (t) => {
  const { visitor } = await startShop(t);
  const v = visitor();
  assert.match((await v.get('/admin')).location, /^\/login/);
  await v.register();
  assert.equal((await v.get('/admin')).status, 404);
  assert.equal((await v.post('/admin/books', book)).status, 404);
});

test('admin can add, edit and hide a book', async (t) => {
  const { db, admin, visitor } = await startAsAdmin(t);
  assert.equal((await admin.post('/admin/books', { ...book, price: 'abc' })).status, 422);
  assert.equal((await admin.post('/admin/books', book)).status, 302);
  const saved = db.prepare("SELECT * FROM books WHERE title = 'Arrow of God'").get();
  assert.equal(saved.price, 540050);
  await admin.post(`/admin/books/${saved.id}`, { ...book, stock: '9' });
  assert.equal(db.prepare('SELECT stock FROM books WHERE id = ?').get(saved.id).stock, 9);
  await admin.post(`/admin/books/${saved.id}/archive`);
  assert.equal((await visitor().get(`/books/${saved.id}`)).status, 404);
});

test('text from forms is shown as text, not run as HTML', async (t) => {
  const { admin, visitor } = await startAsAdmin(t);
  await admin.post('/admin/books', { ...book, title: '<script>alert(1)</script>' });
  const page = await visitor().get('/?q=alert');
  assert.match(page.body, /&lt;script&gt;/);
  assert.doesNotMatch(page.body, /<script>alert/);
});

test('cancelling an order puts the stock back once', async (t) => {
  const { db, admin } = await startAsAdmin(t);
  await admin.post('/cart/add', { book: 1 });
  await admin.post('/checkout', {
    full_name: 'Ada Obi', phone: '+2348031234567', address: '12 Allen Avenue', state: 'Lagos', test_payment: 'approve', total: 8000_00
  });
  const stock = () => db.prepare('SELECT stock FROM books WHERE id = 1').get().stock;
  assert.equal(stock(), 13);
  assert.equal((await admin.post('/admin/orders/1/status', { status: 'cancelled' })).status, 302);
  assert.equal((await admin.post('/admin/orders/1/status', { status: 'cancelled' })).status, 409);
  assert.equal(stock(), 14);
});
