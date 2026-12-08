// The selection rule (analysis/lib/selection.mjs) against the numbers the
// 2026-12-07 report and the 2026-11-29 fixture study state. Each count below is
// written in docs/reports/2026-12-07-larger-tasks/README.md or
// docs/reports/2026-11-29-fixture-study/README.md; if the records or the rule
// change so that any of them moves, this test fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEmptyPatch, isResolved, isTimeout, lastRows, selectSuite } from '../lib/selection.mjs';
import { loadJudging, judgedSummary } from '../lib/judged.mjs';
import { reportRoundedCost } from '../lib/stats.mjs';

const tally = (suite, rows) => `${rows.filter((r) => isResolved(suite, r)).length}/${rows.length}`;

test('HARD-51 resolved, of valid runs: 145/150, 150/152, 48/51, 113/153', () => {
  const { suite, counted, voided } = selectSuite('swebench-pro-hard51');
  const by = (arm) => counted.filter((r) => r.arm === arm);
  assert.equal(tally(suite, by('base-pi')), '145/150');
  assert.equal(tally(suite, by('ext-pi')), '150/152');
  assert.equal(tally(suite, by('ext-pi-opus-luna-max')), '48/51');
  assert.equal(tally(suite, by('base-pi-sonnet')), '113/153');
  assert.deepEqual(voided.map((r) => r.run_id).sort(), [
    'sbp-h51-navidrome-874b17b8-ext-pi-r2', 'sbp-h51-openlibrary-53d376b1-base-pi-r2', 'sbp-h51-openlibrary-53d376b1-base-pi-r3', 'sbp-h51-openlibrary-6e889f4a-base-pi-r2',
  ]);
});

test('HARD-51 cost: the report\'s per-rep rounded means give $0.67, $0.71, $0.73, $0.10', () => {
  const { counted } = selectSuite('swebench-pro-hard51');
  const cost = (arm) => reportRoundedCost(counted.filter((r) => r.arm === arm));
  assert.deepEqual(['base-pi', 'ext-pi', 'ext-pi-opus-luna-max', 'base-pi-sonnet'].map(cost), [0.67, 0.71, 0.73, 0.1]);
});

test('HARD-51 judged: 7.88, 6.93, 7.49, 4.47 on 44, 44, 35, 44 sets of the hard51 council', () => {
  const { counted } = selectSuite('swebench-pro-hard51');
  const units = loadJudging();
  const got = ['base-pi', 'ext-pi', 'ext-pi-opus-luna-max', 'base-pi-sonnet'].map((arm) => {
    const u = judgedSummary(units, new Set(counted.filter((r) => r.arm === arm).map((r) => r.run_id))).units.find((x) => x.unit === 'swebench-pro-hard51');
    return [Math.round(u.mean * 100) / 100, u.sets];
  });
  assert.deepEqual(got, [[7.88, 44], [6.93, 44], [7.49, 35], [4.47, 44]]);
});

test('SWE-rebench, rep 1: 27/44, 23/44, 19/44; costs $0.54, $0.60, $0.06', () => {
  const { suite, counted } = selectSuite('swe-rebench');
  const r1 = (arm) => counted.filter((r) => r.arm === arm && r.rep === 1);
  assert.deepEqual(['base-pi', 'ext-pi', 'base-pi-sonnet'].map((a) => tally(suite, r1(a))), ['27/44', '23/44', '19/44']);
  const plain = (rs) => Math.round((rs.reduce((s, r) => s + r.usage.cost_usd_est, 0) / rs.length) * 100) / 100;
  assert.deepEqual(['base-pi', 'ext-pi', 'base-pi-sonnet'].map((a) => plain(r1(a))), [0.54, 0.6, 0.06]);
});

test('Fable rows: resolved of 17 per run, as in the report', () => {
  const { suite, counted } = selectSuite('swe-rebench');
  const perRep = (arm) => [...new Set(counted.filter((r) => r.arm === arm).map((r) => r.rep))].sort().map((k) => counted.filter((r) => r.arm === arm && r.rep === k && isResolved(suite, r)).length);
  assert.deepEqual(perRep('ext-pi-fable-medium-sonnet-high'), [4, 3]);
  assert.deepEqual(perRep('ext-pi-fable-medium-opus-high'), [4]);
  assert.deepEqual(perRep('base-pi-fable-low'), [3]);
  assert.deepEqual(perRep('base-pi-fable-medium'), [1, 2]);
  assert.equal(counted.filter((r) => r.arm === 'ext-pi' && r.rep === 2 && isResolved(suite, r)).length, 2);
  assert.equal(counted.filter((r) => r.arm === 'base-pi' && r.rep === 2 && isResolved(suite, r)).length, 1);
  assert.equal(tally(suite, counted.filter((r) => r.arm === 'base-pi-fable')), '3/16');
  assert.equal(tally(suite, counted.filter((r) => r.arm === 'ext-pi-fable-sonnet-high')), '2/13');
});

test('rule 3: timeouts and empty patches stay as counted runs; a timeout is graded on its patch, an empty patch never resolves', () => {
  const sbp = selectSuite('swebench-pro-hard51'); const reb = selectSuite('swe-rebench');
  assert.equal(sbp.counted.filter(isTimeout).length, 6);
  assert.equal(reb.counted.filter(isTimeout).length, 2);
  assert.equal(sbp.counted.filter(isEmptyPatch).length, 1);
  assert.equal(reb.counted.filter(isEmptyPatch).length, 1);
  for (const s of [sbp, reb]) assert.ok(s.counted.filter(isEmptyPatch).every((r) => !isResolved(s.suite, r)));
  // All six HARD-51 timeouts and one of the two SWE-rebench timeouts left a patch that passes. The
  // report counts them as resolved: forcing them unresolved would give base-pi 144/150
  // on HARD-51 and 26/44 on SWE-rebench, not the reported 145/150 and 27/44.
  assert.equal(sbp.counted.filter((r) => isTimeout(r) && isResolved(sbp.suite, r)).length, 6);
  assert.equal(reb.counted.filter((r) => isTimeout(r) && isResolved(reb.suite, r)).length, 1);
  assert.ok(sbp.counted.some((r) => r.arm === 'base-pi' && isTimeout(r) && isResolved(sbp.suite, r)));
  assert.ok(reb.counted.some((r) => r.arm === 'base-pi' && r.rep === 1 && isTimeout(r) && isResolved(reb.suite, r)));
});

test('long and session: every counted run resolved; the long regrade counts its last row', () => {
  const long = selectSuite('long'); const session = selectSuite('session');
  assert.equal(tally(long.suite, long.counted), '126/126');
  assert.equal(long.earlierRows, 1);
  assert.equal(tally(session.suite, session.counted), '102/102');
});

test('ProgramBench: the void dupl Sonnet -> Opus r1 is dropped and its r2 counts', () => {
  const pb = selectSuite('programbench');
  assert.deepEqual(pb.voided.map((r) => r.run_id), ['pb-dupl-ext-pi-sonnet-high-opus-xhigh-r1']);
  assert.ok(pb.counted.some((r) => r.run_id === 'pb-dupl-ext-pi-sonnet-high-opus-xhigh-r2'));
});

test('fixtures: 60 counted runs, 2 void, 57 of 58 valid runs pass (fixture study)', () => {
  const fx = selectSuite('fixtures');
  assert.equal(fx.counted.length + fx.voided.length, 60);
  assert.equal(fx.voided.length, 2);
  assert.equal(fx.superseded.length, 40);
  assert.equal(tally(fx.suite, fx.counted), '57/58');
});

test('the rule on synthetic rows: last row wins, void dropped, superseded rows ignored', () => {
  const p = (k, n) => ({ provenance: { occurrence: k, occurrences: n } });
  const rows = [
    { run_id: 'a', resolved: false, void: null, ...p(1, 2) },
    { run_id: 'b', resolved: false, void: 'read evaluation internals', ...p(1, 1) },
    { run_id: 'a', resolved: true, void: null, ...p(2, 2) },
  ];
  const last = lastRows(rows);
  assert.deepEqual(last.map((r) => [r.run_id, r.resolved]), [['a', true], ['b', false]]);
  assert.throws(() => lastRows([{ run_id: 'x', ...p(1, 2) }]), /occurrence 1 of 2/);
});
