import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schema } from '../src/config/schema.js';
import { envNameFor } from '../src/config/load.js';

const lock = JSON.parse(readFileSync(new URL('../config.lock.json', import.meta.url), 'utf8'));

test('config.lock.json matches the schema (run `npm run config:sync` after schema changes)', () => {
  const expected = {};
  for (const key of Object.keys(schema).sort()) {
    const spec = schema[key];
    expected[key] = { type: spec.type, default: spec.default, ...(spec.unit ? { unit: spec.unit } : {}), env: envNameFor(key) };
  }
  assert.deepEqual(lock.keys, expected);
});

test('config.lock.json carries a registry receipt', () => {
  assert.match(lock.receipt, /^pr1-[0-9a-f]{24}$/);
});
