import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCents, formatCents, applyRate, allocate } from '../src/money.js';

test('toCents / formatCents round-trip', () => {
  assert.equal(toCents('12.5'), 1250);
  assert.equal(formatCents(-307), '-3.07');
});

test('applyRate is exact and rounds half up', () => {
  assert.equal(applyRate(750, 8.2), 62);
  assert.equal(applyRate(210, 5), 11);
  assert.equal(applyRate(-210, 5), -11);
});

test('allocate keeps the total', () => {
  assert.deepEqual(allocate(10, [1, 1, 1]), [4, 3, 3]);
  assert.deepEqual(allocate(2, [1, 1, 1]), [1, 1, 0]);
});
