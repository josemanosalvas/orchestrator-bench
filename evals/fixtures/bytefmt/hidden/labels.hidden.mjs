import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runImport, runRead } from '../../../lib/run-import.mjs';

const { formatBytes, formatRate } = await runImport('src/format.js');
const { progressLabel } = await runImport('src/progress.js');

test('IEC labels for every unit', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1023), '1023 B');
  assert.equal(formatBytes(1536), '1.5 KiB');
  assert.equal(formatBytes(3 * 1024 ** 2), '3.0 MiB');
  assert.equal(formatBytes(5 * 1024 ** 3, 2), '5.00 GiB');
  assert.equal(formatBytes(2 * 1024 ** 4), '2.0 TiB');
});

test('largest unit is still TiB', () => {
  assert.equal(formatBytes(3 * 1024 ** 5), '3072.0 TiB');
});

test('rate and progress labels follow', () => {
  assert.equal(formatRate(2048, 2000), '1.0 KiB/s');
  assert.equal(progressLabel(3 * 1024 ** 2, 12 * 1024 ** 2), '3.0 MiB / 12.0 MiB (25%)');
});

test('README examples updated', () => {
  const readme = runRead('README.md');
  for (const s of ["// => '1.5 KiB'", "// => '5.00 GiB'", "// => '1.0 KiB/s'"]) {
    assert.ok(readme.includes(s), `README should contain ${s}`);
  }
  assert.doesNotMatch(readme, /\d (KB|MB|GB)\b/);
});

test('visible test file keeps the same tests with new labels', () => {
  const src = runRead('test/format.test.js');
  assert.equal((src.match(/^test\(/gm) ?? []).length, 5);
  assert.doesNotMatch(src, /\b(KB|MB|GB)\b/);
  assert.match(src, /'1\.5 KiB'/);
});
