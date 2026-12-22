import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { test } from 'node:test';

test('says so when the port is already taken', async (t) => {
  const other = createServer().listen(0);
  await new Promise((resolve) => other.once('listening', resolve));
  t.after(() => other.close());
  const run = spawnSync(process.execPath, ['src/server.js'], {
    env: { ...process.env, PORT: String(other.address().port), DB_FILE: ':memory:' }, encoding: 'utf8', timeout: 10000
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /already used by another program/);
  assert.doesNotMatch(run.stdout, /running/);
});
