import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, envNameFor } from '../src/config/load.js';

test('env names are upper snake case', () => {
  assert.equal(envNameFor('intervalSec'), 'INTERVAL_SEC');
  assert.equal(envNameFor('retries'), 'RETRIES');
});

test('defaults, env and overrides', () => {
  assert.equal(loadConfig({}).intervalSec, 60);
  assert.equal(loadConfig({ MAX_ITEMS: '5' }).maxItems, 5);
  assert.equal(loadConfig({ MAX_ITEMS: '5' }, { maxItems: 7 }).maxItems, 7);
});

test('unknown overrides are rejected', () => {
  assert.throws(() => loadConfig({}, { nope: 1 }), RangeError);
});
