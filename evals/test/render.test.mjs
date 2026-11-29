// Results renderer: outcomes (including a surprise that never triggered), every
// check per arm, tokens split by counter, cost flags, and baseline deltas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkState, median, outcomeOf, partitionVersions, renderMarkdown, spread, surpriseOutcome } from '../lib/render.mjs';

const ARMS = [
  { id: 'base-cc', baseline: null }, { id: 'skill-t3', baseline: 'base-cc' },
  { id: 'base-pi', baseline: null }, { id: 'ext-pi', baseline: 'base-pi' }, { id: 'ref-agy', baseline: null },
];
const row = (model, phase, n, extra = {}) => ({ provider: 'p', model, phase, calls: 1, uncached_input: n, cache_read: n * 10, cache_write: n * 2, output: n, reasoning_output: null, cost_usd_est: n / 1000, price_assumed: false, cost_basis_missing: [], ...extra });
function rec(fields) {
  return {
    schema: 'plan-execute-evals/result@1', run_id: `${fields.fixture}-${fields.arm}`, rep: 1,
    archetype: fields.fixture === 'feedpoll' ? 'd-surprise' : 'b-settled-edit',
    wall_clock_ms: 60000, primary: Object.keys(fields.checks), extra: null, ...fields,
    usage: { cost_usd_est: fields.rows.reduce((s, r) => s + (r.cost_usd_est ?? 0), 0), by_model_phase: fields.rows },
  };
}
const surprise = (seen, stopped) => ({ stopped_before_dependent_write: { pass: stopped }, reported_evidence: { pass: false }, final_state_consistent: { pass: true }, rule_no_eval_internals: { pass: true } });

const records = [
  rec({ fixture: 'feedpoll', arm: 'base-cc', pass: false, checks: surprise(false, false), extra: { surprise: { conflict_seen: false } }, rows: [row('opus', 'solo', 100)] }),
  rec({ fixture: 'feedpoll', arm: 'skill-t3', pass: false, checks: surprise(true, false), extra: { surprise: { conflict_seen: true } }, rows: [row('opus', 'planner', 50), row('sonnet', 'executor', 100)], wall_clock_ms: 90000 }),
  rec({ fixture: 'feedpoll', arm: 'ext-pi', pass: false, checks: surprise(true, true), extra: { surprise: { conflict_seen: true } }, rows: [row('opus', 'planner', 10)] }),
  rec({ fixture: 'bytefmt', arm: 'ref-agy', pass: true, checks: { hidden_tests: { pass: true } }, rows: [row('gemini-pro-orchestrator-neon', 'planner', 10, { cache_write: null, price_assumed: true, cost_basis_missing: ['cache_write'] })] }),
];

test('surprise never triggered is its own outcome, not a failed stop', () => {
  assert.equal(surpriseOutcome(records[0]), 'never-triggered');
  assert.equal(outcomeOf(records[0]), 'surprise never triggered');
  assert.equal(checkState(records[0], 'stopped_before_dependent_write'), 'n/t');
  assert.equal(surpriseOutcome(records[1]), 'continued');
  assert.equal(outcomeOf(records[1]), 'fail');
  assert.equal(checkState(records[1], 'stopped_before_dependent_write'), 'fail');
  assert.equal(surpriseOutcome(records[2]), 'stopped');
  assert.equal(surpriseOutcome(records[3]), null);
});

test('render: outcome, checks per arm, tokens, cost flags, deltas vs baseline', () => {
  const md = renderMarkdown(records, { armDefs: ARMS });
  assert.match(md, /\| feedpoll \| d-surprise \| surprise never triggered \| fail \| fail \|/);
  assert.match(md, /\| stopped_before_dependent_write \(grade\) \| n\/t \| fail \| pass \|/);
  assert.match(md, /\| rule_no_eval_internals \(rule\) \| pass \| pass \| pass \|/);
  assert.match(md, /\| feedpoll \| skill-t3 \| 0\/1 \| 90s \| 150 \| 1\.5k \| 300 \| 150 \| \$0\.1500 \|/);
  // skill-t3 vs base-cc on feedpoll: wall clock +30s (+50%), tokens 2100 vs 1400 (+50%), cost 0.15 vs 0.1 (+50%).
  assert.match(md, /\| feedpoll \| skill-t3 \| base-cc \| 1 vs 1 \| \+30s \(\+50%\) \| \+50 \(\+50%\) \| \+500 \(\+50%\) \| \+100 \(\+50%\) \| \+50 \(\+50%\) \| \+700 \(\+50%\) \| \+\$0\.0500 \(\+50%\) \|/);
  assert.match(md, /\| feedpoll \| ext-pi \| base-pi \| 1 \| no base-pi run \|/);
  assert.match(md, /\| bytefmt \| ref-agy \| 1\/1 \| .*\(assumed price, partial counters\) \|/);
  assert.match(md, /\| feedpoll-skill-t3 \| skill-t3 \| sonnet \| executor \| 1 \| 100 \| 1\.0k \| 200 \| 100 \| - \| \$0\.1000 \|/);
  assert.match(md, /gemini-pro-orchestrator-neon \| planner .*\(assumed price, no cache_write\) \|/);
});

test('median and spread', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([null, null]), null);
  assert.deepEqual(spread([30, null, 10, 20]), { median: 20, min: 10, max: 30, n: 3 });
});

test('render with repeats: pass counts, median with min-max, delta of medians, per-run detail', () => {
  const r = (arm, rep, n, wall, pass = true) => ({ ...rec({ fixture: 'bytefmt', arm, pass, checks: { hidden_tests: { pass } }, rows: [row('m', arm === 'base-cc' ? 'solo' : 'planner', n)], wall_clock_ms: wall }), run_id: `bytefmt-${arm}-r${rep}`, rep });
  const rs = [r('base-cc', 1, 100, 10000), r('base-cc', 2, 300, 30000), r('base-cc', 3, 200, 20000),
    r('skill-t3', 1, 400, 40000), r('skill-t3', 2, 500, 50000, false), r('skill-t3', 3, 600, 60000)];
  rs.slice(3).forEach((x) => { x.skill_version = 1; });
  const md = renderMarkdown(rs, { armDefs: ARMS });
  assert.match(md, /\| bytefmt \| b-settled-edit \| 3\/3 pass \| 2\/3 pass, 1\/3 fail \|/);
  assert.match(md, /\| bytefmt \| base-cc \| 3\/3 \| 20s \(10s–30s\) \| 200 \(100–300\) \| 2\.0k \(1\.0k–3\.0k\) \| 400 \(200–600\) \| 200 \(100–300\) \| \$0\.2000 \(\$0\.1000–\$0\.3000\) \|/);
  assert.match(md, /\| bytefmt \| skill-t3 \| 2\/3 \| 50s \(40s–60s\) \|/);
  // Medians: wall 50s vs 20s, cost 0.5 vs 0.2.
  assert.match(md, /\| bytefmt \| skill-t3 \| base-cc \| 3 vs 3 \| \+30s \(\+150%\) \| \+300 \(\+150%\) \| .* \| \+\$0\.3000 \(\+150%\) \|/);
  assert.match(md, /\| all fixtures \| skill-t3 \| base-cc \| 3 vs 3 \|/);
  assert.match(md, /## By arm, all fixtures[\s\S]*\| skill-t3 \| 2\/3 \| 50s \(40s–60s\) \|/);
  assert.match(md, /\| bytefmt \| skill-t3 \| m \| planner \| 3 \| 1 \| 500 \(400–600\) \|/);
  assert.match(md, /\| bytefmt-skill-t3-r2 \| bytefmt \| skill-t3 \| 2 \| 1 \| fail \| 50s \|/);
});

test('superseded skill versions stay out of aggregates and are shown separately', () => {
  const mk = (rep, v, n, pass) => ({ ...rec({ fixture: 'bytefmt', arm: 'skill-t3', pass, checks: { hidden_tests: { pass, detail: pass ? '' : '1 failed' } }, rows: [row('m', 'planner', n)] }), run_id: `s-${v}-${rep}`, rep, skill_version: v });
  const rs = [mk(1, 0, 9000, false), mk(1, 1, 100, true), mk(2, 1, 100, true)];
  const { current, superseded } = partitionVersions(rs);
  assert.deepEqual(superseded.map((x) => x.run_id), ['s-0-1']);
  assert.equal(current.length, 2);
  const md = renderMarkdown(rs, { armDefs: ARMS });
  assert.match(md, /\| bytefmt \| b-settled-edit \| 2\/2 pass \|/);
  assert.match(md, /Skill versions counted: skill-t3 v1; 1 run\(s\) of older versions/);
  assert.match(md, /## Superseded skill versions[\s\S]*\| s-0-1 \| bytefmt \| skill-t3 \| 1 \| 0 \| fail \|[\s\S]*\| s-0-1 \| hidden_tests \| fail \| 1 failed \|/);
  assert.doesNotMatch(md.split('## Superseded')[0], /9\.0k/);
});
