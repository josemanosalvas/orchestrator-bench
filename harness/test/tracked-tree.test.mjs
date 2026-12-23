// The whole tracked tree: no credential shape, no private name (this machine's,
// unless it is a generic word such as a CI runner's `runner`, and those in
// ORCHESTRATOR_BENCH_PRIVATE_NAMES), and no home path, e-mail address or UUID
// other than the synthetic examples in lib/leaks.mjs (SYNTHETIC). Skipped
// outside a git checkout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { privateNames } from '../lib/leaks.mjs';
import { trackedFiles, treeLeaks } from '../lib/published.mjs';

const files = trackedFiles();

test('no tracked file leaks', { skip: files ? false : 'not a git checkout' }, () => {
  const leaks = treeLeaks(files, { names: privateNames() });
  assert.deepEqual(
    leaks.slice(0, 50).map((l) => `${l.file}:${l.line}: ${l.why}`),
    [],
    `${leaks.length} leak(s) in ${files.length} files`,
  );
});
