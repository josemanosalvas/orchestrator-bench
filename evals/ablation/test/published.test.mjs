// The published records of the 2026-12-04 experiment (results/2026-12-04/):
// they carry nothing identifying, and each scorecard reproduces from the
// published inputs alone: its scored rows, the judge's score sheet and
// prereg.json give the same totals, medians, comparisons and survivor, and its
// counted and voided runs agree with the void file of the same rule (runs are
// matched through report.json, which names each judge id's run). The per-run
// probe, run and audit files are not published, so the probe numbers are taken
// from the scorecard rows as given. Render a scorecard with
// scorecardMarkdown (score.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';
import { join } from 'node:path';
import { ABLATION_DIR } from '../lib.mjs';
import { judgeEntry, scoreRuns, scorecardMarkdown } from '../score.mjs';
import { findLeaks } from '../../scripts/scrub-results.mjs';

const DIR = join(ABLATION_DIR, 'results', '2026-12-04');
const read = (f) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));
const PUBLISHED = ['judge-scores.json', 'report.json', 'schedule.json', 'scorecard-amended.json', 'scorecard-strict.json', 'voids-strict.json', 'voids.json'];
const prereg = JSON.parse(readFileSync(join(ABLATION_DIR, 'prereg.json'), 'utf8'));
const judge = read('judge-scores.json');
const report = read('report.json');
const runOf = new Map(report.per_run.map((r) => [r.judge_id, r.run]));
const CARDS = [['scorecard-amended.json', 'voids.json'], ['scorecard-strict.json', 'voids-strict.json']];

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

for (const [cardFile, voidsFile] of CARDS) {
  test(`${cardFile}: reproduces from its rows, the judge's sheet and prereg.json, and agrees with ${voidsFile}`, () => {
    const card = read(cardFile);
    assert.deepEqual(card.prereg, prereg, 'scored under the published prereg.json');
    const voidsFromCard = { runs: {} };
    const asRun = (row) => ({
      id: row.id, dir: row.id, task: row.task, condition: row.condition, replicate: row.replicate, attempt: row.attempt,
      probe: { hidden_passed: row.hidden_passed, hidden_total: row.hidden_total, checks_passed: row.checks_passed, checks_total: row.checks_total, checks: [{ id: 'scored', pass: row.checks_passed === row.checks_total }] },
    });
    for (const row of card.runs) voidsFromCard.runs[row.id] = { void: null };
    for (const row of card.voided) voidsFromCard.runs[row.id] = { void: row.void, source: row.void_source };
    const again = scoreRuns({ runs: [...card.runs, ...card.voided].map(asRun), judgeScores: judge, prereg, voids: voidsFromCard });
    const pick = (r) => ({ id: r.id, judge: r.judge, total: r.total, regression: r.regression, counted: r.counted });
    assert.deepEqual(again.runs.map(pick), card.runs.map(pick), 'per-run judge points, totals and counted runs');
    for (const r of card.runs) assert.deepEqual(r.judge_items, judgeEntry(judge, r.id).items, `${r.id}: judge items`);
    assert.deepEqual(again.voided.map((v) => [v.id, v.void]), card.voided.map((v) => [v.id, v.void]));
    assert.deepEqual([again.M, again.valid, again.pairs, again.decision], [card.M, card.valid, card.pairs, card.decision], 'medians, valid replicates, comparisons and decision');
    assert.equal(card.decision.survivor, 'c');
    const voids = read(voidsFile);
    for (const row of [...card.runs, ...card.voided]) {
      const entry = voids.runs[`runs/${runOf.get(row.id)}`];
      assert.ok(entry, `${row.id}: its run ${runOf.get(row.id)} is in ${voidsFile}`);
      assert.deepEqual([entry.task, entry.condition, entry.replicate, entry.attempt, entry.void], [row.task, row.condition, row.replicate, row.attempt, row.void ?? null], `${row.id}: ${voidsFile} entry`);
    }
    assert.match(scorecardMarkdown(card), /\*\*Survivor: c\*\*/);
  });
}
