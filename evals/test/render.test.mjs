// Results renderer: outcomes (including a surprise that never triggered), every
// check per arm, tokens split by counter, cost flags, and baseline deltas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkState, outcomeOf, renderMarkdown, surpriseOutcome } from '../lib/render.mjs';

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
  // skill-t3 vs base-cc on feedpoll: wall clock +30s (+50%), tokens 2100 vs 1400 (+50%), cost 0.15 vs 0.1 (+50%).
  assert.match(md, /\| feedpoll \| skill-t3 \| 1 \| 90s \| 150 \| 1\.5k \| 300 \| 150 \| \$0\.1500 \| \+30s \(\+50%\) \| \+700 \(\+50%\) \| \+\$0\.0500 \(\+50%\) \|/);
  assert.match(md, /\| feedpoll \| ext-pi \| .* \| no base-pi run \| - \| - \|/);
  assert.match(md, /\| bytefmt \| ref-agy \| .*\(assumed price, partial counters\) \| - \| - \| - \|/);
  assert.match(md, /\| feedpoll-skill-t3 \| skill-t3 \| sonnet \| executor \| 1 \| 100 \| 1\.0k \| 200 \| 100 \| - \| \$0\.1000 \|/);
  assert.match(md, /gemini-pro-orchestrator-neon \| planner .*\(assumed price, no cache_write\) \|/);
});
