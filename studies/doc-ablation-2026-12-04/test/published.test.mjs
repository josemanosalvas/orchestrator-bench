// The published records of the 2026-12-04 experiment (results/2026-12-04/):
// they carry nothing identifying, and each scorecard reproduces from the
// published inputs alone: its scored rows, the judge's score sheet and
// prereg.json give the same totals, medians, comparisons and survivor, and its
// counted and voided runs agree with the void file of the same rule (runs are
// matched through report.json, which names each judge id's run), and it counts
// exactly the lowest valid attempt of each replicate in that file, judged or not, and
// report.json's rule results are its own. The per-run
// probe, run and audit files are not published, so the probe numbers are taken
// from the scorecard rows as given. Render a scorecard with
// scorecardMarkdown (score.mjs). schedule.json lists every attempt in both void
// files; report.json's evidence for the amendments agrees with its own run rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';
import { join } from 'node:path';
import { ABLATION_DIR, DEFAULT_TOOLS, DENIED_TOOLS } from '../lib.mjs';
import { judgeEntry, scoreRuns, scorecardMarkdown } from '../score.mjs';
import { findLeaks } from '../../../harness/scripts/scrub-results.mjs';

const DIR = join(ABLATION_DIR, 'results', '2026-12-04');
const read = (f) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));
const PUBLISHED = ['canary-exact.json', 'canary.json', 'judge-scores.json', 'report.json', 'schedule.json', 'scorecard-amended.json', 'scorecard-strict.json', 'voids-strict.json', 'voids.json'];
const prereg = JSON.parse(readFileSync(join(ABLATION_DIR, 'prereg.json'), 'utf8'));
const judge = read('judge-scores.json');
const report = read('report.json');
const runOf = new Map(report.per_run.map((r) => [r.judge_id, r.run]));
const CARDS = [['scorecard-amended.json', 'voids.json', 'amended'], ['scorecard-strict.json', 'voids-strict.json', 'strict']];

test('published experiment records: exactly the machine-readable files, nothing identifying', () => {
  assert.deepEqual(readdirSync(DIR).sort(), PUBLISHED);
  const names = [userInfo().username, hostname()];
  for (const f of PUBLISHED) {
    // The scrub's checks (scripts/scrub-results.mjs) without its length limit (judge reasons and notes are prose).
    // `~/...` (the documented default data directory) and `/tmp/...` (command examples in judge reasons)
    // name no person or machine; any other absolute path, a user or host name, an e-mail or a UUID fails.
    const masked = JSON.parse(JSON.stringify(read(f)).replace(/~\/|\/tmp\//g, '<path>/'));
    const leaks = findLeaks(masked, { names }).filter((l) => !/longer than/.test(l.why));
    assert.deepEqual(leaks, [], `${f}:\n${leaks.map((l) => `${l.at}: ${l.why}`).join('\n')}`);
  }
  for (const f of ['voids.json', 'voids-strict.json']) {
    assert.ok(Object.keys(read(f).runs).every((k) => /^runs\/w[0-9a-f]{12}$/.test(k)), `${f}: run keys are relative (runs/<id>)`);
  }
});

for (const [cardFile, voidsFile, rule] of CARDS) {
  test(`${cardFile}: reproduces from its rows, the judge's sheet and prereg.json, and agrees with ${voidsFile} and report.json rule.${rule}`, () => {
    const card = read(cardFile);
    assert.deepEqual(card.prereg, prereg, 'scored under the published prereg.json');
    const voidsFromCard = { runs: {} };
    const asRun = (row) => ({
      id: row.id, dir: row.id, task: row.task, condition: row.condition, replicate: row.replicate, attempt: row.attempt,
      probe: { hidden_passed: row.hidden_passed, hidden_total: row.hidden_total, checks_passed: row.checks_passed, checks_total: row.checks_total, checks: [{ id: 'scored', pass: row.checks_passed === row.checks_total }] },
    });
    for (const row of card.runs) voidsFromCard.runs[row.id] = { void: null };
    for (const row of card.voided) voidsFromCard.runs[row.id] = { void: row.void, source: row.void_source };
    for (const u of card.unjudged ?? []) voidsFromCard.runs[u.run] = { task: u.task, condition: u.condition, replicate: u.replicate, attempt: u.attempt, void: null };
    const asControl = (c) => ({ id: c.id, task: c.task, control: c.control, probe: { hidden_passed: c.hidden_passed, hidden_total: c.hidden_total, checks_passed: c.checks_passed, checks_total: c.checks_total } });
    const again = scoreRuns({ runs: [...card.runs, ...card.voided].map(asRun), controls: card.controls.map(asControl), judgeScores: judge, prereg, voids: voidsFromCard });
    const pick = (r) => ({ id: r.id, judge: r.judge, total: r.total, regression: r.regression, counted: r.counted });
    assert.deepEqual(again.runs.map(pick), card.runs.map(pick), 'per-run judge points, totals and counted runs');
    for (const r of card.runs) assert.deepEqual(r.judge_items, judgeEntry(judge, r.id).items, `${r.id}: judge items`);
    assert.deepEqual(again.voided.map((v) => [v.id, v.void]), card.voided.map((v) => [v.id, v.void]));
    assert.deepEqual(again.unjudged, card.unjudged, 'valid runs counted without a judge score');
    assert.deepEqual([again.M, again.valid, again.pairs, again.decision], [card.M, card.valid, card.pairs, card.decision], 'medians, valid replicates, comparisons and decision');
    assert.deepEqual(again.controls, card.controls, 'control rows: probe points, judge points and totals');
    const r = report.rule[rule];
    assert.deepEqual([r.M, r.valid, r.pairs, r.decision, r.unjudged], [card.M, card.valid, card.pairs, card.decision, card.unjudged], `report.json rule.${rule} is this scorecard's result`);
    assert.equal(card.decision.survivor, 'c');
    const voids = read(voidsFile);
    for (const row of [...card.runs, ...card.voided, ...(card.unjudged ?? [])]) {
      const run = row.run ?? runOf.get(row.id);
      const entry = voids.runs[`runs/${run}`];
      assert.ok(entry, `${row.id ?? run}: its run ${run} is in ${voidsFile}`);
      assert.deepEqual([entry.task, entry.condition, entry.replicate, entry.attempt, entry.void], [row.task, row.condition, row.replicate, row.attempt, row.void ?? null], `${row.id ?? run}: ${voidsFile} entry`);
    }
    assert.match(scorecardMarkdown(card), /\*\*Survivor: c\*\*/);
  });

  test(`${cardFile}: counts exactly the lowest valid attempt of every replicate in ${voidsFile}`, () => {
    const card = read(cardFile);
    const lowest = new Map();
    for (const [key, e] of Object.entries(read(voidsFile).runs)) {
      if (e.void) continue;
      const cell = `${e.task}/${e.condition}/${e.replicate}`;
      if (!lowest.has(cell) || e.attempt < lowest.get(cell).attempt) lowest.set(cell, { attempt: e.attempt, run: key.replace(/^runs\//, '') });
    }
    const expected = [...lowest.values()].map((x) => x.run).sort();
    const counted = [...card.runs.filter((r) => r.counted).map((r) => runOf.get(r.id)), ...(card.unjudged ?? []).map((u) => u.run)].sort();
    assert.deepEqual(counted.filter((r) => !expected.includes(r)), [], `${cardFile} counts runs that are not the lowest valid attempt in ${voidsFile}`);
    assert.deepEqual(expected.filter((r) => !counted.includes(r)), [], `${voidsFile} has counted runs missing from ${cardFile}`);
  });
}

test('schedule.json: every attempt of both void files, in start order, with the void under each rule', () => {
  const sched = read('schedule.json');
  const [amended, strict] = [read('voids.json').runs, read('voids-strict.json').runs];
  assert.deepEqual(sched.order.map((o) => o.order), sched.order.map((_, i) => i + 1));
  assert.deepEqual(sched.order.map((o) => `runs/${o.id}`).sort(), Object.keys(amended).sort());
  for (const o of sched.order) {
    const a = amended[`runs/${o.id}`], st = strict[`runs/${o.id}`];
    assert.deepEqual([o.task, o.condition, o.replicate, o.attempt, o.void_amended, o.void_strict], [a.task, a.condition, a.replicate, a.attempt, a.void, st.void], o.id);
  }
});

test('report.json: the amendment evidence agrees with the run rows and the void files', () => {
  const ev = report.amendment_evidence;
  const amended = read('voids.json').runs;
  const isVoid = (run) => amended[`runs/${run}`].void != null;
  for (const r of ev['audit-false-positives'].reclassified_void_to_valid) assert.equal(isVoid(r.run), false, `${r.run} is valid`);
  const dd = ev['default-data-dir'];
  const listed = report.all_runs.filter((r) => r.outside_listings.some((o) => o.path.startsWith('~/.cache/workspaces')));
  const saw = listed.filter((r) => r.outside_listings.some((o) => o.path.startsWith('~/.cache/workspaces') && o.information));
  assert.equal(listed.length, dd.runs_that_listed_it);
  assert.deepEqual(saw.map((r) => r.run).sort(), [...dd.saw_its_contents].sort());
  assert.deepEqual(listed.filter((r) => !saw.includes(r)).map((r) => r.run).sort(), [...dd.saw_nothing].sort());
  const v = ev.void_under_amended_rule;
  assert.deepEqual([...v.listed_real_host_entries, ...v.listed_the_simulator_output].sort(), Object.keys(amended).filter((k) => amended[k].void).map((k) => k.replace(/^runs\//, '')).sort());
});

test('canary.json: AGENTS.md alone reached the model at start under isolation; the no-file control answered NONE', () => {
  const results = read('canary.json').results;
  const at = (c, m) => results.find((r) => r.case === c && r.mode === m);
  assert.equal(at('agents-md', 'isolated').injected, true);
  assert.equal(at('none', 'isolated').answered_none, true);
  assert.deepEqual(at('agents-md', 'isolated').isolation_problems, []);
  assert.ok(report.notes.some((n) => n.includes('canary.json')), 'report.json cites it');
});

test('canary-exact.json: under the runs\' exact launch, condition b\'s AGENTS.md reached the model with no tool call; a file not auto-loaded did not', () => {
  const c = read('canary-exact.json');
  const plan = JSON.parse(readFileSync(join(ABLATION_DIR, 'plan.json'), 'utf8'));
  assert.equal(c.commit, plan.conditions[c.condition]);
  assert.deepEqual([c.model, c.effort, c.bwrap, c.masks_mounted], [plan.model, plan.effort, true, plan.mask.length]);
  assert.deepEqual(c.args.slice(c.args.indexOf('--tools')), ['--tools', DEFAULT_TOOLS.join(','), '--disallowedTools', DENIED_TOOLS.join(','), '--model', plan.model, '--effort', plan.effort]);
  const at = (k) => c.results.find((r) => r.case === k);
  assert.deepEqual([at('agents-md').token_returned, at('agents-md').tool_calls], [true, 0]);
  assert.deepEqual([at('docs-only').token_returned, at('docs-only').answered_none, at('docs-only').tool_calls], [false, true, 0]);
  for (const r of c.results) assert.deepEqual([r.exit_status, r.isolation_problems], [0, []]);
  assert.ok(report.notes.some((n) => n.includes('canary-exact.json')), 'report.json cites it');
});
