import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startShop } from './helpers.js';

test('register, log out and log back in', async (t) => {
  const v = (await startShop(t)).visitor();
  assert.equal((await v.register()).status, 302);
  assert.match((await v.get('/')).body, /Welcome, Ada/);
  await v.post('/logout');
  assert.match((await v.get('/')).body, /href="\/login"/);
  assert.equal((await v.post('/login', { email: 'ada@example.com', password: 'wrong one' })).status, 401);
  assert.equal((await v.post('/login', { email: 'ADA@example.com', password: 'correct horse' })).status, 302);
});

test('an email can only be used once', async (t) => {
  const shop = await startShop(t);
  await shop.visitor().register();
  assert.equal((await shop.visitor().register()).status, 422);
});

test('login changes the session token', async (t) => {
  const v = (await startShop(t)).visitor();
  await v.get('/');
  const before = v.cookie;
  await v.register();
  assert.notEqual(v.cookie, before);
});

test('forms without the token are refused', async (t) => {
  const v = (await startShop(t)).visitor();
  await v.get('/');
  const res = await v.request('/register', { method: 'POST', body: new URLSearchParams({ name: 'x' }) });
  assert.equal(res.status, 403);
});

test('login only redirects inside the shop', async (t) => {
  const shop = await startShop(t);
  await shop.visitor().register();
  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/.//evil.example']) {
    const v = shop.visitor();
    const res = await v.post('/login', { email: 'ada@example.com', password: 'correct horse', next });
    assert.equal(res.location, '/', next);
  }
});

test('repeated wrong passwords are blocked', async (t) => {
  const v = (await startShop(t)).visitor();
  await v.register();
  await v.post('/logout');
  for (let i = 0; i < 8; i++) await v.post('/login', { email: 'ada@example.com', password: 'nope nope' });
  assert.equal((await v.post('/login', { email: 'ada@example.com', password: 'correct horse' })).status, 429);
});
