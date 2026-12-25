// The Antigravity table: the numbers of its two reports, one run per task, and apart from every ranked table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { ANTIGRAVITY, antigravityTable } from '../lib/antigravity.mjs';
import { readRows } from '../lib/selection.mjs';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();

test('the table gives the solve counts, costs and times of the reports', () => {
  assert.deepEqual(plain(OB.antigravityRows(data.antigravity)), [
    ['Gemini 4 Neon', 'medium', '8/14', '~$1.17', '5m 09s'],
    ['Gemini 4 Neon', 'high', '7/14', '~$2.56', '10m 16s'],
    ['Orchestrator (Neon)', 'high', '6/14', '~$3.48', '11m 07s'],
  ]);
  const text = ANTIGRAVITY.reports.map((r) => readFileSync(join(BENCH_ROOT, r.path), 'utf8')).join('\n');
  for (const row of [
    '| Medium | 8/14 | $1.17 | 5.1 |',
    '| High | 7/14 | $2.56 | 10.3 |',
    '| Orchestrator (Neon) | 6/14 | $3.48 | 11.1 |',
  ])
    assert.ok(text.includes(row), row);
});

test('no Antigravity run is in a suite of the page', () => {
  const arms = ANTIGRAVITY.configurations.map((c) => c.arm);
  assert.ok(data.suites.every((s) => s.entries.every((e) => !arms.includes(e.arm))));
});

test('a missing run, a second counted run or an unnamed arm is an error, and a void run is left out', () => {
  const rows = readRows(ANTIGRAVITY.records).filter((r) => r.arm.startsWith('ref-agy'));
  const last = rows.findLast((r) => r.void == null);
  assert.throws(
    () => antigravityTable(rows.filter((r) => r !== last)),
    /needs one counted run on each of the 14 tasks/,
  );
  assert.throws(() => antigravityTable([...rows, { ...last, run_id: 'x-r3' }]), /needs one counted run/);
  assert.throws(() => antigravityTable([...rows, { ...last, run_id: 'x', arm: 'ref-agy-new' }]), /no name for arm/);
  assert.deepEqual(antigravityTable([...rows, { ...last, run_id: 'x-r3', void: 'x' }]), antigravityTable(rows));
});
