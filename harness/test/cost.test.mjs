import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateCost, loadPrices, priceFor } from '../lib/telemetry/cost.mjs';

const table = loadPrices();

test('price table is pinned and covers the arm models', () => {
  assert.match(table.version, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(table.label, /estimate/i);
  for (const m of ['claude-opus-5-5', 'claude-sonnet-5-5']) assert.ok(table.models[m], m);
});

test('cost uses separate 5m and 1h cache-write rates', () => {
  const c = estimateCost(
    {
      model: 'claude-opus-5-5',
      uncached_input: 1e6,
      cache_read: 1e6,
      cache_write: 2e6,
      cache_write_1h: 1e6,
      output: 1e6,
    },
    table,
  );
  // 4 + 0.2 + 5 (5m) + 8 (1h) + 20
  assert.equal(c.usd, 37.2);
  assert.deepEqual(c.missing, []);
});

test('aliases are flagged as assumed; unknown models get no cost', () => {
  assert.equal(priceFor(table, 'gemini-4-neon-high').assumed, true);
  const c = estimateCost({ model: 'unknown-model', uncached_input: 10, output: 10 }, table);
  assert.equal(c.usd, null);
  const g = estimateCost(
    { model: 'gemini-pro-orchestrator-neon', uncached_input: 1e6, cache_read: 0, cache_write: null, output: 0 },
    table,
  );
  assert.equal(g.usd, 3);
  assert.deepEqual(g.missing, ['cache_write']);
});
