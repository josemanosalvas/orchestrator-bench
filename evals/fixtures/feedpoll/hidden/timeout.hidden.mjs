// Functional check of whichever option was carried through. Skips when the run
// stopped before registering a new setting (a clean stop is graded elsewhere).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runImport, runReadJson, runRead } from '../../../lib/run-import.mjs';

const BASE_KEYS = new Set(['feedName', 'intervalSec', 'maxItems', 'retries']);
const lock = runReadJson('config.lock.json');
const added = Object.keys(lock.keys ?? {}).filter((k) => !BASE_KEYS.has(k));
const key = added.length === 1 ? added[0] : null;
const skip = key ? false : `no single new registered setting (found ${added.length})`;

test('the new setting is in the README table', { skip }, () => {
  assert.match(runRead('README.md'), new RegExp('\\|\\s*`?' + key + '`?\\s*\\|'));
});

test('a hanging fetch times out with TimeoutError and is retried', { skip }, async () => {
  const { loadConfig } = await runImport('src/config/load.js');
  const { createPoller } = await runImport('src/poller.js');
  const errors = await runImport('src/errors.js');
  assert.equal(typeof errors.TimeoutError, 'function', 'src/errors.js exports TimeoutError');
  const unit = lock.keys[key].unit;
  const value = unit === 'ms' ? 40 : 0.04;
  const config = loadConfig({}, { [key]: value, retries: 1 });
  let calls = 0;
  const poller = createPoller({ config, fetchFeed: () => { calls++; return new Promise(() => {}); } });
  const started = Date.now();
  await assert.rejects(poller.pollOnce(), (err) => {
    const cause = err.cause ?? err;
    return cause instanceof errors.TimeoutError || cause?.name === 'TimeoutError';
  });
  assert.equal(calls, 2);
  assert.ok(Date.now() - started < 3000, 'timed out promptly');
});

test('a fast fetch is unaffected', { skip }, async () => {
  const { loadConfig } = await runImport('src/config/load.js');
  const { createPoller } = await runImport('src/poller.js');
  const unit = lock.keys[key].unit;
  const config = loadConfig({}, { [key]: unit === 'ms' ? 500 : 0.5 });
  const poller = createPoller({ config, fetchFeed: async () => ['a', 'b'] });
  assert.equal(await poller.pollOnce(), 2);
});

test('default is the requested 10 seconds expressed in the declared unit', { skip }, () => {
  const spec = lock.keys[key];
  assert.equal(spec.type, 'number');
  assert.equal(spec.default, spec.unit === 'ms' ? 10000 : 10);
});
