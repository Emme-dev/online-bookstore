import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startShop } from './helpers.js';

const cards = (page) => page.body.split('class="card"').length - 1;

test('search finds titles and authors, with or without accents', async (t) => {
  const v = (await startShop(t)).visitor();
  assert.equal(cards(await v.get('/?q=achebe')), 1);
  assert.equal(cards(await v.get('/?q=adebayo')), 1);
  assert.equal(cards(await v.get('/?q=%25')), 0);
  assert.equal(cards(await v.get('/?category=Technology')), 4);
});

test('unknown books give a 404', async (t) => {
  const v = (await startShop(t)).visitor();
  assert.equal((await v.get('/books/999')).status, 404);
  assert.equal((await v.get('/books/abc')).status, 404);
});
