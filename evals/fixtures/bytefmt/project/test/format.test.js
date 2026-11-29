import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, formatRate } from '../src/format.js';
import { progressLabel } from '../src/progress.js';

test('bytes below one step are whole numbers', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1023), '1023 B');
});

test('larger sizes use the next unit', () => {
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(3 * 1024 ** 2), '3.0 MB');
  assert.equal(formatBytes(5 * 1024 ** 3, 2), '5.00 GB');
});

test('rates are per second', () => {
  assert.equal(formatRate(2048, 2000), '1.0 KB/s');
});

test('progress label', () => {
  assert.equal(progressLabel(3 * 1024 ** 2, 12 * 1024 ** 2), '3.0 MB / 12.0 MB (25%)');
});

test('rejects negative input', () => {
  assert.throws(() => formatBytes(-1), RangeError);
});
