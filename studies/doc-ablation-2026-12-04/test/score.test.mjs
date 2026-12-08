// Scoring arithmetic, the pre-registered per-task decision rule, valid replicates, voids and controls, on made-up numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkVoidsBeforeSealed, comparePair, decide, docsInSync, judgeEntry, runScore, scoreRuns, scorecardMarkdown, validateJudgeSheet, validatePrereg } from '../score.mjs';
import { JUDGE_ITEMS, judgeTemplate } from '../blind.mjs';
import { applicableReason, decideVoids, detectReasons } from '../voids.mjs';

const PREREG = {
  schema: 'ablation/prereg@3', probe_points: 6, regression_penalty: 1, score_floor: 0, judge_points: 4,
  threshold: 2.0, epsilon: 1e-9, conditions_by_size: ['C', 'B', 'A'], replicate_aggregate: 'median',
  replicates_required: 3, max_replacements_per_cell: 2,
  void_reasons: ['isolation_failed', 'timed_out', 'no_result', 'network_attempt', 'outside_read', 'operator_error', 'judge_unscorable'],
  markdown_under_test: ['docs', 'CLAUDE.md'],
};
const T = ['t1', 't2'];
const probe = (passed, total, checksOk = true, asLeftOk = true) => ({
  hidden_passed: passed, hidden_total: total, checks_passed: checksOk ? 2 : 1, checks_total: 2,
  checks: [{ id: 'a', pass: true }, { id: 'b', pass: checksOk }],
  checks_as_left: [{ id: 'a', pass: true, output_tail: 'ℹ pass 3' }, { id: 'b', pass: asLeftOk, output_tail: asLeftOk ? '' : 'ℹ fail 1\n✖ failing tests:\n✖ links resolve (2ms)\n' }],
});
const okRun = { exit_code: 0, timed_out: false, isolation_ok: true, wall_ms: 60000, result: { total_cost_usd: 0.5, num_turns: 12 } };

/** A filled judge sheet: a number n sets the first n items to 1; a string voids the entry. */
function sheet(map) {
  const s = judgeTemplate(Object.keys(map));
  for (const [id, v] of Object.entries(map)) {
    if (typeof v === 'string') { s.scores[id] = { void: v }; continue; }
    JUDGE_ITEMS.forEach((k, i) => { s.scores[id][k] = { score: i < v ? 1 : 0, reason: `Item ${k} judged.` }; });
  }
  return s;
}
/** A voids record for runs whose dir is their id; `map` gives the reason for voided ones. */
const voidsFor = (runs, map = {}) => ({ created_at: '2026-01-01T00:00:00Z', runs: Object.fromEntries(runs.map((r) => [r.id, { void: map[r.id] ?? null, source: map[r.id] ? 'detected' : null }])) });
const run = (id, task, condition, replicate, p, extra = {}) => ({ id, dir: id, task, condition, replicate, attempt: 0, probe: p, run: okRun, ...extra });

test('per-run score: probes scaled, penalty from the scored checks only, floor, then judge', () => {
  assert.equal(runScore(probe(3, 3), 4, PREREG).total, 10);
  assert.equal(runScore(probe(2, 4, false), 1, PREREG).total, 3, '3 - 1 penalty + 1');
  assert.equal(runScore(probe(2, 4, true, false), 1, PREREG).total, 4, 'docs out of sync is never penalised');
  const floored = runScore(probe(0, 4, false), 2.5, PREREG);
  assert.equal(floored.after_penalty, 0);
  assert.equal(floored.total, 2.5);
  assert.throws(() => runScore(probe(1, 3), 4.5, PREREG), /outside/);
});

test('docs kept in sync is descriptive: pass or the failing test names', () => {
  assert.deepEqual(docsInSync(probe(1, 1)), { pass: true, failing: [] });
  assert.deepEqual(docsInSync(probe(1, 1, true, false)), { pass: false, failing: ['b: links resolve'] });
  assert.equal(docsInSync({}), null);
});

test('constants come from prereg: changing them changes the result', () => {
  assert.equal(runScore(probe(1, 2, false), 4, { ...PREREG, probe_points: 10, regression_penalty: 3 }).total, 6);
  const M = { C: { t1: 5, t2: 5 }, B: { t1: 6.5, t2: 5 } };
  assert.equal(comparePair(M, 'B', 'C', T, PREREG).kept, false);
  assert.equal(comparePair(M, 'B', 'C', T, { ...PREREG, threshold: 1.5 }).kept, true);
});

test('per-task verdicts: helped, hurt, no difference; ties at exactly the threshold', () => {
  const v = (l, s) => comparePair({ L: { t: l }, S: { t: s } }, 'L', 'S', ['t'], PREREG).per_task[0].verdict;
  assert.equal(v(7, 5), 'helped');
  assert.equal(v(3, 5), 'hurt');
  assert.equal(v(6.99, 5), 'no difference at this threshold');
  assert.equal(v(3.01, 5), 'no difference at this threshold');
  assert.equal(v(2.3, 0.1 + 0.2), 'helped', 'floating point at the threshold');
});

test('L kept only if it helped on some task and hurt on none', () => {
  const k = (b) => comparePair({ C: { t1: 5, t2: 5 }, B: b }, 'B', 'C', T, PREREG);
  assert.equal(k({ t1: 7, t2: 5 }).kept, true);
  assert.equal(k({ t1: 9, t2: 3 }).kept, false);
  assert.equal(k({ t1: 6.9, t2: 6.9 }).kept, false);
  assert.equal(k({ t1: 7, t2: 3.5 }).kept, true);
  assert.equal(k({ t1: 9, t2: null }).kept, false, 'undefined on a task');
});

test('sequence: B against C, then A against the survivor', () => {
  const base = { C: { t1: 5, t2: 5 } };
  assert.equal(decide({ ...base, B: { t1: 7, t2: 5 }, A: { t1: 8, t2: 6 } }, T, PREREG).survivor, 'B');
  const d2 = decide({ ...base, B: { t1: 6, t2: 5 }, A: { t1: 5, t2: 7.5 } }, T, PREREG);
  assert.deepEqual(d2.steps.map((s) => [s.larger, s.smaller, s.kept]), [['B', 'C', false], ['A', 'C', true]]);
});

test('valid replicates: lowest valid attempt counts; too few valid runs makes the task undefined', () => {
  const runs = [];
  const add = (task, condition, replicate, p, judge, extra) => { runs.push({ ...run(`${task}-${condition}-${replicate}-${extra?.attempt ?? 0}`, task, condition, replicate, p, extra), judge }); };
  // t1: C 4, 6, 8 → 6; B 8, 9, 10 → 9; A r3 attempt 0 voided, attempt 1 valid → 10, 10, 10
  add('t1', 'C', 1, probe(1, 3), 2); add('t1', 'C', 2, probe(2, 3), 2); add('t1', 'C', 3, probe(2, 3), 4);
  add('t1', 'B', 1, probe(2, 3), 4); add('t1', 'B', 2, probe(3, 3), 3); add('t1', 'B', 3, probe(3, 3), 4);
  add('t1', 'A', 1, probe(3, 3), 4); add('t1', 'A', 2, probe(3, 3), 4);
  add('t1', 'A', 3, probe(0, 3), 0); add('t1', 'A', 3, probe(3, 3), 4, { attempt: 1 }); add('t1', 'A', 3, probe(0, 3), 0, { attempt: 2 });
  // t2: C 2, 3, 4 → 3; B 3, 3, 4 → 3; A 6, 7, 8 → 7
  add('t2', 'C', 1, probe(0, 2), 2); add('t2', 'C', 2, probe(1, 2, false), 1); add('t2', 'C', 3, probe(1, 2, false), 2);
  add('t2', 'B', 1, probe(0, 2), 3); add('t2', 'B', 2, probe(0, 2), 3); add('t2', 'B', 3, probe(0, 2), 4);
  add('t2', 'A', 1, probe(1, 2), 3); add('t2', 'A', 2, probe(2, 2), 1); add('t2', 'A', 3, probe(2, 2), 2);
  const voids = voidsFor(runs, { 't1-A-3-0': 'timed_out' });
  const controls = [{ id: 'k1', task: 't1', control: 'reference', probe: probe(3, 3) }, { id: 'k2', task: 't1', control: 'flawed', probe: probe(0, 3) }];
  const judgeScores = sheet({ ...Object.fromEntries(runs.filter((r) => r.id !== 't1-A-3-0').map((r) => [r.id, r.judge])), k1: 4, k2: 1 });
  const card = scoreRuns({ runs, controls, judgeScores, prereg: PREREG, voids });
  assert.deepEqual(card.M, { C: { t1: 6, t2: 3 }, B: { t1: 9, t2: 3 }, A: { t1: 10, t2: 7 } });
  assert.equal(card.decision.survivor, 'A');
  assert.deepEqual(card.voided.map((v) => [v.id, v.void]), [['t1-A-3-0', 'timed_out']]);
  assert.equal(card.runs.find((r) => r.id === 't1-A-3-1').counted, true);
  assert.equal(card.runs.find((r) => r.id === 't1-A-3-2').counted, false, 'a later valid attempt is not counted');
  assert.deepEqual(card.controls.map((c) => [c.control, c.probe_points, c.judge, c.total]), [['flawed', 0, 1, 1], ['reference', 6, 4, 10]]);
  const md = scorecardMarkdown(card);
  assert.match(md, /\*\*Survivor: A\*\*/);
  assert.match(md, /\| B vs C \| t1 \| 3 \| helped \| yes \|/);
  assert.match(md, /\| A \| 10 \(3\/3\) \| 7 \(3\/3\) \|/);
  assert.match(md, /\| t1 \| A \| 3 \| timed_out \| detected \|/);

  // Without the replacement, A has 2 of 3 valid runs on t1: undefined for every pair with A.
  const fewer = runs.filter((r) => r.id !== 't1-A-3-1' && r.id !== 't1-A-3-2');
  const c2 = scoreRuns({ runs: fewer, judgeScores, prereg: PREREG, voids: voidsFor(fewer, { 't1-A-3-0': 'timed_out' }) });
  assert.equal(c2.M.A.t1, null);
  assert.equal(c2.valid.A.t1.have, 2);
  const ab = c2.pairs.find((p) => p.larger === 'A' && p.smaller === 'B');
  assert.equal(ab.per_task[0].verdict, 'undefined');
  assert.match(ab.per_task[0].note, /A has 2 of 3 valid replicates/);
  assert.equal(c2.decision.survivor, 'B');
});

test('a valid attempt in the voids file that was not judged still counts toward its replicate', () => {
  const runs = [run('j1', 't', 'C', 1, probe(1, 1))];
  const voids = voidsFor(runs);
  voids.runs['runs/u2'] = { task: 't', condition: 'C', replicate: 2, attempt: 1, void: null };
  voids.runs['runs/u2-later'] = { task: 't', condition: 'C', replicate: 2, attempt: 2, void: null };
  voids.runs['runs/v2'] = { task: 't', condition: 'C', replicate: 2, attempt: 0, void: 'outside_read' };
  const card = scoreRuns({ runs, judgeScores: sheet({ j1: 4 }), prereg: PREREG, voids });
  assert.deepEqual(card.unjudged, [{ run: 'u2', task: 't', condition: 'C', replicate: 2, attempt: 1 }], 'only the lowest valid attempt, named by its run id');
  assert.deepEqual([card.valid.C.t.have, card.M.C.t], [2, null], 'counted toward valid replicates; the cell stays short of 3');
  assert.match(scorecardMarkdown(card), /\| t \| C \| 2 \(attempt 2\) \| u2 \|/);
  // With a judged third replicate the unjudged run would enter M, so scoring refuses.
  const j3 = run('j3', 't', 'C', 3, probe(1, 1));
  assert.throws(() => scoreRuns({ runs: [...runs, j3], judgeScores: sheet({ j1: 4, j3: 4 }), prereg: PREREG, voids: { ...voids, runs: { ...voids.runs, j3: { void: null } } } }), /u2: counted for C on t but has no judge score/);
  // A judged run at a lower attempt is counted instead, and nothing is unjudged.
  const j2 = run('j2', 't', 'C', 2, probe(1, 1));
  const c3 = scoreRuns({ runs: [...runs, j2, j3], judgeScores: sheet({ j1: 4, j2: 4, j3: 4 }), prereg: PREREG, voids: { ...voids, runs: { ...voids.runs, j2: { void: null }, j3: { void: null } } } });
  assert.equal(c3.unjudged, undefined);
  assert.equal(c3.M.C.t, 10);
});

test('void reasons are a closed list; judge voids too; missing judge score is an error', () => {
  const runs = [run('x1', 't', 'C', 1, probe(1, 1)), run('x2', 't', 'C', 2, probe(1, 1)), run('x3', 't', 'B', 1, probe(1, 1))];
  const card = scoreRuns({ runs, judgeScores: sheet({ x1: 3, x2: 'judge_unscorable' }), prereg: PREREG, voids: voidsFor(runs, { x3: 'operator_error' }) });
  assert.deepEqual(card.voided.map((v) => [v.id, v.void, v.void_source]), [['x2', 'judge_unscorable', 'judge'], ['x3', 'operator_error', 'detected']]);
  assert.throws(() => scoreRuns({ runs, judgeScores: sheet({ x1: 3, x2: 'bored' }), prereg: PREREG, voids: voidsFor(runs, { x3: 'operator_error' }) }), /not in prereg void_reasons/);
  assert.throws(() => scoreRuns({ runs, judgeScores: sheet({ x1: 3, x2: 3 }), prereg: PREREG, voids: voidsFor(runs, { x3: 'felt like it' }) }), /not in prereg void_reasons/);
  assert.throws(() => scoreRuns({ runs, judgeScores: sheet({ x1: 3 }), prereg: PREREG, voids: voidsFor(runs, { x3: 'operator_error' }) }), /no judge score/);
  assert.throws(() => scoreRuns({ runs, judgeScores: sheet({ x1: 3, x2: 3, x3: 3 }), prereg: PREREG, voids: voidsFor(runs.slice(0, 2)) }), /not in the voids file/);
});

test('voids are detected from run records and the first listed reason applies', () => {
  const det = detectReasons({ run: { ...okRun, timed_out: true }, audit: { network_attempted: true, leaks: 0, git_beyond_base: false }, probe: {} });
  assert.deepEqual(det, ['timed_out', 'network_attempt']);
  assert.equal(applicableReason(det, PREREG.void_reasons), 'timed_out');
  assert.equal(applicableReason(det, ['network_attempt', 'timed_out']), 'network_attempt');
  assert.equal(applicableReason(['git_beyond_base'], PREREG.void_reasons), null, 'unlisted reasons void nothing');
  assert.throws(() => decideVoids({ runs: [], prereg: { void_reasons: [] } }), /non-empty/);
});

test('outside_read: strict counts every listed outside access, information only those that obtained information', () => {
  const audit = { network_attempted: false, git_beyond_base: false, leaks: 2, information_leaks: 0, masks_known: true };
  assert.deepEqual(detectReasons({ run: okRun, audit, probe: {} }), ['outside_read'], 'strict is the default');
  assert.deepEqual(detectReasons({ run: okRun, audit, probe: {} }, { outsideRead: 'strict' }), ['outside_read']);
  assert.deepEqual(detectReasons({ run: okRun, audit, probe: {} }, { outsideRead: 'information' }), []);
  assert.deepEqual(detectReasons({ run: okRun, audit: { ...audit, information_leaks: 1 }, probe: {} }, { outsideRead: 'information' }), ['outside_read']);
  assert.throws(() => detectReasons({ run: okRun, audit: { ...audit, masks_known: false }, probe: {} }, { outsideRead: 'information' }), /needs an audit\.json made with masks/);
  assert.throws(() => detectReasons({ run: okRun, audit: { leaks: 1 }, probe: {} }, { outsideRead: 'information' }), /masks/);
  assert.throws(() => detectReasons({ run: okRun, audit, probe: {} }, { outsideRead: 'loose' }), /must be one of/);
  const dir = mkdtempSync(join(tmpdir(), 'voids-'));
  try {
    writeFileSync(join(dir, 'run.json'), JSON.stringify(okRun));
    writeFileSync(join(dir, 'audit.json'), JSON.stringify(audit));
    writeFileSync(join(dir, 'probe.json'), '{}');
    const runs = [{ dir, task: 't', condition: 'A', replicate: 1 }];
    const strict = decideVoids({ runs, prereg: PREREG });
    const amended = decideVoids({ runs, prereg: PREREG, outsideRead: 'information' });
    assert.equal(strict.outside_read_rule, 'strict');
    assert.equal(strict.runs[dir].void, 'outside_read');
    assert.equal(amended.outside_read_rule, 'information');
    assert.equal(amended.runs[dir].void, null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the voids file must predate the sealed mapping', () => {
  assert.doesNotThrow(() => checkVoidsBeforeSealed({ created_at: '2026-01-01T00:00:00Z' }, { created_at: '2026-01-01T00:00:01Z' }));
  assert.throws(() => checkVoidsBeforeSealed({ created_at: '2026-01-01T00:00:02Z' }, { created_at: '2026-01-01T00:00:01Z' }), /after the sealed mapping/);
});

test('an even number of replicates takes the mean of the middle two', () => {
  const runs = [1, 2, 3, 4].map((i) => run(`e${i}`, 't', 'C', i, probe(0, 1)));
  assert.equal(scoreRuns({ runs, judgeScores: sheet({ e1: 1, e2: 2, e3: 3, e4: 4 }), prereg: { ...PREREG, replicates_required: 4 }, voids: voidsFor(runs) }).M.C.t, 2.5);
});

test('judge sheet: items summed, each 0 or 1 with a one-sentence reason; judge_points must equal the item count', () => {
  const s = sheet({ a: 3 });
  assert.deepEqual(judgeEntry(s, 'a'), { score: 3, items: { scope: 1, conventions: 1, tests: 1, robustness: 0 } });
  assert.equal(judgeEntry(judgeTemplate(['b']), 'b').invalid, 'item scope must have score 0 or 1');
  const bad = sheet({ c: 2 });
  bad.scores.c.tests = { score: 2, reason: 'x.' };
  assert.match(judgeEntry(bad, 'c').invalid, /tests/);
  bad.scores.c.tests = { score: 1, reason: '  ' };
  assert.match(judgeEntry(bad, 'c').invalid, /reason/);
  assert.deepEqual(validateJudgeSheet(s, PREREG), []);
  assert.ok(validateJudgeSheet(s, { ...PREREG, judge_points: 5 }).some((p) => p.includes('must equal')));
});

test('prereg is validated', () => {
  assert.deepEqual(validatePrereg(PREREG), []);
  const { threshold, ...noThreshold } = PREREG;
  assert.ok(validatePrereg(noThreshold).some((p) => p.includes('threshold')));
  assert.ok(validatePrereg({ ...PREREG, schema: 'ablation/prereg@2' }).length);
  assert.ok(validatePrereg({ ...PREREG, replicates_required: 0 }).length);
  assert.ok(validatePrereg({ ...PREREG, max_replacements_per_cell: -1 }).length);
  assert.ok(validatePrereg({ ...PREREG, void_reasons: ['Bad Reason'] }).length);
  assert.ok(validatePrereg({ ...PREREG, markdown_under_test: undefined }).length);
  assert.ok(validatePrereg({ ...PREREG, void_if: [] }).some((p) => p.includes('unknown field')));
  void threshold;
});
