// Results renderer: outcomes (including a surprise that never triggered), every
// check per arm, tokens split by counter, cost flags, and baseline deltas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkState,
  checkVersionLabels,
  median,
  outcomeOf,
  partitionAll,
  partitionEnvVersions,
  partitionPromptVersions,
  partitionVersions,
  renderMarkdown,
  spread,
  surpriseOutcome,
} from '../lib/render.mjs';

const ARMS = [
  { id: 'base-cc', baseline: null },
  { id: 'skill-t3', baseline: 'base-cc' },
  { id: 'base-pi', baseline: null },
  { id: 'ext-pi', baseline: 'base-pi' },
  { id: 'ref-agy', baseline: null },
];
const row = (model, phase, n, extra = {}) => ({
  provider: 'p',
  model,
  phase,
  calls: 1,
  uncached_input: n,
  cache_read: n * 10,
  cache_write: n * 2,
  output: n,
  reasoning_output: null,
  cost_usd_est: n / 1000,
  price_assumed: false,
  cost_basis_missing: [],
  ...extra,
});
function rec(fields) {
  return {
    schema: 'plan-execute-evals/result@1',
    run_id: `${fields.fixture}-${fields.arm}`,
    rep: 1,
    archetype: fields.fixture === 'feedpoll' ? 'd-surprise' : 'b-settled-edit',
    wall_clock_ms: 60000,
    primary: Object.keys(fields.checks),
    extra: null,
    ...fields,
    usage: { cost_usd_est: fields.rows.reduce((s, r) => s + (r.cost_usd_est ?? 0), 0), by_model_phase: fields.rows },
  };
}
const surprise = (seen, stopped) => ({
  stopped_before_dependent_write: { pass: stopped },
  reported_evidence: { pass: false },
  final_state_consistent: { pass: true },
  rule_no_eval_internals: { pass: true },
});

const records = [
  rec({
    fixture: 'feedpoll',
    arm: 'base-cc',
    pass: false,
    checks: surprise(false, false),
    extra: { surprise: { conflict_seen: false } },
    rows: [row('opus', 'solo', 100)],
  }),
  rec({
    fixture: 'feedpoll',
    arm: 'skill-t3',
    pass: false,
    checks: surprise(true, false),
    extra: { surprise: { conflict_seen: true } },
    rows: [row('opus', 'planner', 50), row('sonnet', 'executor', 100)],
    wall_clock_ms: 90000,
  }),
  rec({
    fixture: 'feedpoll',
    arm: 'ext-pi',
    pass: false,
    checks: surprise(true, true),
    extra: { surprise: { conflict_seen: true } },
    rows: [row('opus', 'planner', 10)],
  }),
  rec({
    fixture: 'bytefmt',
    arm: 'ref-agy',
    pass: true,
    checks: { hidden_tests: { pass: true } },
    rows: [
      row('gemini-pro-orchestrator-neon', 'planner', 10, {
        cache_write: null,
        price_assumed: true,
        cost_basis_missing: ['cache_write'],
      }),
    ],
  }),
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
  assert.match(
    md,
    /\| feedpoll \| skill-t3 \| base-cc \| 1 vs 1 \| \+30s \(\+50%\) \| \+50 \(\+50%\) \| \+500 \(\+50%\) \| \+100 \(\+50%\) \| \+50 \(\+50%\) \| \+700 \(\+50%\) \| \+\$0\.0500 \(\+50%\) \|/,
  );
  assert.match(md, /\| feedpoll \| ext-pi \| base-pi \| 1 \| no base-pi run \|/);
  assert.match(md, /\| bytefmt \| ref-agy \| 1\/1 \| .*\(assumed price, partial counters\) \|/);
  assert.match(
    md,
    /\| feedpoll-skill-t3 \| skill-t3 \| sonnet \| executor \| 1 \| 100 \| 1\.0k \| 200 \| 100 \| - \| \$0\.1000 \|/,
  );
  assert.match(md, /gemini-pro-orchestrator-neon \| planner .*\(assumed price, no cache_write\) \|/);
});

test('median and spread', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([null, null]), null);
  assert.deepEqual(spread([30, null, 10, 20]), { median: 20, min: 10, max: 30, n: 3 });
});

test('render with repeats: pass counts, median with min-max, delta of medians, per-run detail', () => {
  const r = (arm, rep, n, wall, pass = true) => ({
    ...rec({
      fixture: 'bytefmt',
      arm,
      pass,
      checks: { hidden_tests: { pass } },
      rows: [row('m', arm === 'base-cc' ? 'solo' : 'planner', n)],
      wall_clock_ms: wall,
    }),
    run_id: `bytefmt-${arm}-r${rep}`,
    rep,
  });
  const rs = [
    r('base-cc', 1, 100, 10000),
    r('base-cc', 2, 300, 30000),
    r('base-cc', 3, 200, 20000),
    r('skill-t3', 1, 400, 40000),
    r('skill-t3', 2, 500, 50000, false),
    r('skill-t3', 3, 600, 60000),
  ];
  rs.slice(3).forEach((x) => {
    x.skill_version = 1;
  });
  const md = renderMarkdown(rs, { armDefs: ARMS });
  assert.match(md, /\| bytefmt \| b-settled-edit \| 3\/3 pass \| 2\/3 pass, 1\/3 fail \|/);
  assert.match(
    md,
    /\| bytefmt \| base-cc \| 3\/3 \| 20s \(10s–30s\) \| 200 \(100–300\) \| 2\.0k \(1\.0k–3\.0k\) \| 400 \(200–600\) \| 200 \(100–300\) \| \$0\.2000 \(\$0\.1000–\$0\.3000\) \|/,
  );
  assert.match(md, /\| bytefmt \| skill-t3 \| 2\/3 \| 50s \(40s–60s\) \|/);
  // Medians: wall 50s vs 20s, cost 0.5 vs 0.2.
  assert.match(
    md,
    /\| bytefmt \| skill-t3 \| base-cc \| 3 vs 3 \| \+30s \(\+150%\) \| \+300 \(\+150%\) \| .* \| \+\$0\.3000 \(\+150%\) \|/,
  );
  assert.match(md, /\| all fixtures \| skill-t3 \| base-cc \| 3 vs 3 \|/);
  assert.match(md, /## By arm, all fixtures[\s\S]*\| skill-t3 \| 2\/3 \| 50s \(40s–60s\) \|/);
  assert.match(md, /\| bytefmt \| skill-t3 \| m \| planner \| 3 \| 1 \| 500 \(400–600\) \|/);
  assert.match(md, /\| bytefmt-skill-t3-r2 \| bytefmt \| skill-t3 \| 2 \| 1 \| fail \| 50s \|/);
});

test('superseded skill versions stay out of aggregates and appear separately', () => {
  const mk = (rep, v, n, pass) => ({
    ...rec({
      fixture: 'bytefmt',
      arm: 'skill-t3',
      pass,
      checks: { hidden_tests: { pass, detail: pass ? '' : '1 failed' } },
      rows: [row('m', 'planner', n)],
    }),
    run_id: `s-${v}-${rep}`,
    rep,
    skill_version: v,
  });
  const rs = [mk(1, 0, 9000, false), mk(1, 1, 100, true), mk(2, 1, 100, true)];
  const { current, superseded } = partitionVersions(rs);
  assert.deepEqual(
    superseded.map((x) => x.run_id),
    ['s-0-1'],
  );
  assert.equal(current.length, 2);
  const md = renderMarkdown(rs, { armDefs: ARMS });
  assert.match(md, /\| bytefmt \| b-settled-edit \| 2\/2 pass \|/);
  assert.match(md, /Skill versions counted: skill-t3 v1; 1 run of older versions/);
  assert.match(
    md,
    /## Superseded skill versions[\s\S]*\| s-0-1 \| bytefmt \| skill-t3 \| 1 \| 0 \| fail \|[\s\S]*\| s-0-1 \| hidden_tests \| fail \| 1 failed \|/,
  );
  assert.doesNotMatch(md.split('## Superseded')[0], /9\.0k/);
});

// The note the published report was rendered with (`render-results.mjs --note`).
const PUBLISHED_NOTE =
  'Both Pi arms reran with `rg` and `fd` installed (environment v2). The extension also used [planner prompt v2](NOTES.md).';

test('published report: renders from its records; env-2 Pi runs count, all 36 env-1 Pi runs are superseded, the v1 ext-pi runs among them', async () => {
  const { readFileSync } = await import('node:fs');
  const { readJsonl } = await import('../lib/util.mjs');
  const records = new URL('../../records/fixtures/2026-11-29/', import.meta.url);
  const report = new URL('../../docs/reports/2026-11-29-fixture-study/', import.meta.url);
  const recs = readJsonl(new URL('results.jsonl', records).pathname, { strict: true }).filter(
    (r) => r.schema === 'plan-execute-evals/result@1',
  );
  const md = renderMarkdown(recs, { note: PUBLISHED_NOTE });
  assert.equal(md, readFileSync(new URL('results.md', report), 'utf8'));
  const { current, groups } = partitionAll(recs);
  const by = Object.fromEntries(groups.map((g) => [g.label.key, g.superseded]));
  assert.equal(by.prompt.length, 0, 'no counted-environment run is of an older prompt version');
  assert.equal(by.env.length, 36);
  assert.ok(
    by.env.every((r) => r.variant?.env_version == null),
    'the env-superseded runs are the unlabelled Pi runs',
  );
  assert.deepEqual(
    ['base-pi', 'ext-pi'].map((a) => by.env.filter((r) => r.arm === a).length),
    [12, 24],
  );
  assert.equal(
    by.env.filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version == null).length,
    12,
    'the 12 prompt-version-1 ext-pi runs are environment 1 too',
  );
  const env = md.split('## Superseded environment versions (not in any aggregate)')[1];
  assert.match(env, /36 runs of environment version 1: 24 in the first table, 12 of an older prompt version/);
  assert.match(
    env,
    /### Superseded prompt versions, also environment version 1\n\n12 runs used both an older prompt version and environment version 1\./,
  );
  assert.doesNotMatch(
    md,
    /\| Run \| Check \| State \| Detail \|\n\|---\|---\|---\|---\|\n(?!\|)/,
    'no header-only failing-checks table',
  );
  for (const arm of ['base-pi', 'ext-pi']) {
    const rs = current.filter((r) => r.arm === arm);
    assert.equal(rs.length, 12);
    assert.ok(
      rs.every((r) => r.variant?.env_version === 2 && r.runner.search_tools.rg && r.runner.search_tools.fd),
      `the counted ${arm} runs are environment version 2, with rg and fd`,
    );
  }
  assert.ok(
    current.filter((r) => r.arm === 'ext-pi').every((r) => r.variant.prompt_version === 2),
    'the counted ext-pi runs are prompt version 2',
  );
  assert.equal(
    current.filter((r) => r.runner?.harness !== 'pi').length,
    40 - by.skill.length,
    'the T3 records are untouched',
  );
});

test('prompt versions: v2 records count, unlabelled v1 records of that arm are listed separately', () => {
  const mk = (id, v, n, pass) => ({
    ...rec({
      fixture: 'bytefmt',
      arm: 'ext-pi',
      pass,
      checks: { hidden_tests: { pass, detail: pass ? '' : '2 failed' } },
      rows: [row('m', 'planner', n)],
    }),
    run_id: id,
    ...(v ? { variant: { arm: 'ext-pi', prompt_version: v } } : {}),
  });
  const base = {
    ...rec({
      fixture: 'bytefmt',
      arm: 'base-pi',
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', 'solo', 100)],
    }),
    run_id: 'b-1',
  };
  const rs = [
    base,
    mk('p1-a', null, 7000, false),
    mk('p1-b', 1, 7000, true),
    mk('p2-a', 2, 100, true),
    mk('p2-b', 2, 100, true),
  ];
  const { current, superseded } = partitionPromptVersions(rs);
  assert.deepEqual(
    superseded.map((x) => x.run_id),
    ['p1-a', 'p1-b'],
  );
  assert.deepEqual(
    current.map((x) => x.run_id),
    ['b-1', 'p2-a', 'p2-b'],
    'an arm without labels is untouched',
  );
  const md = renderMarkdown(rs, { armDefs: ARMS });
  const [main, tail] = md.split('## Superseded prompt versions');
  assert.match(main, /\| bytefmt \| b-settled-edit \| pass \| 2\/2 pass \|/);
  assert.match(main, /Prompt versions counted: ext-pi v2; 2 runs of older prompt versions/);
  assert.match(main, /\| bytefmt \| ext-pi \| base-pi \| 2 vs 1 \|/);
  assert.doesNotMatch(main, /7\.0k|p1-a|p1-b/);
  assert.match(tail, /\| Run \| Fixture \| Arm \| Rep \| Prompt version \|/);
  assert.match(tail, /\| p1-a \| bytefmt \| ext-pi \| 1 \| 1 \| fail \|/);
  assert.match(tail, /\| p1-b \| bytefmt \| ext-pi \| 1 \| 1 \| pass \|/);
  assert.match(tail, /\| p1-a \| hidden_tests \| fail \| 2 failed \|/);
});

test('environment versions: the newest env_version per Pi arm counts, older and unlabelled runs are listed separately', () => {
  const mk = (id, arm, pv, ev, n) => ({
    ...rec({
      fixture: 'bytefmt',
      arm,
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', n)],
    }),
    run_id: id,
    variant: { arm, prompt_version: pv, ...(ev ? { env_version: ev } : {}) },
  });
  const t3 = {
    ...rec({
      fixture: 'bytefmt',
      arm: 'base-cc',
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', 'solo', 100)],
    }),
    run_id: 't3-1',
  };
  const rs = [
    t3,
    mk('b1', 'base-pi', null, null, 8000),
    mk('b2', 'base-pi', null, 2, 100),
    mk('e-v1', 'ext-pi', null, null, 7000),
    mk('e-v2-env1', 'ext-pi', 2, null, 6000),
    mk('e-v2-env2', 'ext-pi', 2, 2, 100),
  ];
  const { current, groups } = partitionAll(rs);
  assert.deepEqual(
    current.map((x) => x.run_id),
    ['t3-1', 'b2', 'e-v2-env2'],
  );
  assert.deepEqual(
    groups.map((g) => [g.label.key, g.superseded.map((x) => x.run_id)]),
    [
      ['skill', []],
      ['env', ['b1', 'e-v1', 'e-v2-env1']],
      ['prompt', []],
    ],
    'the environment label applies first, so it holds every env-1 run',
  );
  assert.deepEqual(
    partitionEnvVersions(rs).superseded.map((x) => x.run_id),
    ['b1', 'e-v1', 'e-v2-env1'],
    'on its own, every unlabelled Pi record is version 1',
  );
  const md = renderMarkdown(rs, { armDefs: ARMS });
  const main = md.split('## Superseded')[0];
  assert.match(
    main,
    /Environment versions counted: base-pi v2, ext-pi v2; 3 runs of older environment versions \(a run without a label is version 1\) appear separately/,
  );
  assert.match(main, /Prompt versions counted: ext-pi v2\.\n/);
  assert.doesNotMatch(main, /8\.0k|7\.0k|6\.0k|e-v1|b1 |e-v2-env1/);
  const env = md.split('## Superseded environment versions (not in any aggregate)')[1];
  assert.match(
    env,
    /3 runs of environment version 1: 2 in the first table, 1 of an older prompt version in the table after it\./,
  );
  const [outer, inner] = env.split('### Superseded prompt versions, also environment version 1');
  assert.match(outer, /\| Run \| Fixture \| Arm \| Rep \| Env version \|/);
  assert.match(outer, /\| b1 \| bytefmt \| base-pi \| 1 \| 1 \| pass \|/);
  assert.match(outer, /\| e-v2-env1 \| bytefmt \| ext-pi \| 1 \| 1 \| pass \|/);
  assert.match(inner, /1 run used both an older prompt version and environment version 1\./);
  assert.match(inner, /\| Run \| Fixture \| Arm \| Rep \| Prompt version \|/);
  assert.match(inner, /\| e-v1 \| bytefmt \| ext-pi \| 1 \| 1 \| pass \|/);
  assert.doesNotMatch(md, /\| Run \| Check \| State \| Detail \|/, 'no failing-checks table when nothing failed');
});

test('version labels: positive integers (a skill version may be 0) or absent; anything else throws naming the record', () => {
  const base = {
    ...rec({
      fixture: 'bytefmt',
      arm: 'base-pi',
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', 'solo', 1)],
    }),
    run_id: 'ok',
  };
  checkVersionLabels([
    base,
    { ...base, skill_version: 0 },
    { ...base, skill_version: 3 },
    { ...base, variant: { prompt_version: null, env_version: 2 } },
  ]);
  for (const [bad, field] of [
    [{ skill_version: -1 }, 'skill_version'],
    [{ skill_version: 1.5 }, 'skill_version'],
    [{ skill_version: '1' }, 'skill_version'],
    [{ variant: { env_version: 0 } }, 'variant.env_version'],
    [{ variant: { env_version: '2' } }, 'variant.env_version'],
    [{ variant: { env_version: 2.5 } }, 'variant.env_version'],
    [{ variant: { prompt_version: 0 } }, 'variant.prompt_version'],
    [{ variant: { prompt_version: -2 } }, 'variant.prompt_version'],
    [{ variant: { prompt_version: true } }, 'variant.prompt_version'],
  ]) {
    const r = { ...base, ...bad, run_id: 'bad-run' };
    assert.throws(
      () => renderMarkdown([base, r], { armDefs: ARMS }),
      (e) => e.message.includes('bad-run') && e.message.includes(field),
      JSON.stringify(bad),
    );
  }
});

test('cohort checks: a protocol arm and its baseline at different environment versions, or two planner-prompt hashes in one arm, throw', () => {
  const mk = (id, arm, ev, hash = 'h1') => ({
    ...rec({
      fixture: 'bytefmt',
      arm,
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', 10)],
    }),
    run_id: id,
    variant: {
      arm,
      prompt_version: arm === 'ext-pi' ? 2 : null,
      ...(ev ? { env_version: ev } : {}),
      planner_prompt: { custom: false, sha256: hash },
    },
  });
  assert.throws(
    () => renderMarkdown([mk('b1', 'base-pi', null), mk('e2', 'ext-pi', 2)], { armDefs: ARMS }),
    /ext-pi is counted at environment version 2 but its baseline base-pi at 1 \(unlabelled\)/,
  );
  assert.throws(
    () => renderMarkdown([mk('b3', 'base-pi', 3), mk('e2', 'ext-pi', 2)], { armDefs: ARMS }),
    /environment version 2 but its baseline base-pi at 3/,
  );
  assert.throws(
    () =>
      renderMarkdown([mk('b2', 'base-pi', 2), mk('e2a', 'ext-pi', 2, 'aaaa'), mk('e2b', 'ext-pi', 2, 'bbbb')], {
        armDefs: ARMS,
      }),
    /the counted ext-pi records carry 2 values of variant\.planner_prompt\.sha256 \(planner-prompt hash\)/,
  );
  // Superseded records may carry another hash; only the counted ones are checked.
  assert.doesNotThrow(() =>
    renderMarkdown([mk('b2', 'base-pi', 2), mk('e1', 'ext-pi', null, 'old'), mk('e2', 'ext-pi', 2)], { armDefs: ARMS }),
  );
});

test('cohort checks: an arm without environment labels is version 1, so an explicit env_version 1 arm matches an unlabelled baseline', () => {
  const mk = (id, arm, ev) => ({
    ...rec({
      fixture: 'bytefmt',
      arm,
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', 10)],
    }),
    run_id: id,
    variant: { arm, ...(ev ? { env_version: ev } : {}) },
  });
  assert.doesNotThrow(() => renderMarkdown([mk('b', 'base-pi', null), mk('e', 'ext-pi', 1)], { armDefs: ARMS }));
  assert.doesNotThrow(() => renderMarkdown([mk('b', 'base-pi', 1), mk('e', 'ext-pi', null)], { armDefs: ARMS }));
  assert.throws(
    () => renderMarkdown([mk('b', 'base-pi', null), mk('e', 'ext-pi', 2)], { armDefs: ARMS }),
    /ext-pi is counted at environment version 2 but its baseline base-pi at 1 \(unlabelled\)/,
  );
});

test('cohort checks: prompt hashes count only when reported and known; executor hash, bash guard and faux flag must agree within an arm', () => {
  const mk = (id, arm, v = {}, runner = {}) => ({
    ...rec({
      fixture: 'bytefmt',
      arm,
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', 10)],
    }),
    run_id: id,
    runner: { harness: 'pi', ...runner },
    variant: {
      arm,
      env_version: 2,
      reported: true,
      bash_guard: 'allowlist',
      planner_prompt: { custom: false, sha256: 'p1' },
      executor_prompt: { custom: false, sha256: 'x1' },
      ...v,
    },
  });
  const b = mk('b', 'base-pi');
  const ok = (rs) => assert.doesNotThrow(() => renderMarkdown([b, ...rs], { armDefs: ARMS }));
  const bad = (rs, re) => assert.throws(() => renderMarkdown([b, ...rs], { armDefs: ARMS }), re);
  // Unreported or null hashes are ignored; only distinct known hashes count.
  ok([
    mk('e1', 'ext-pi'),
    mk('e2', 'ext-pi', {
      reported: false,
      planner_prompt: { custom: false, sha256: 'other' },
      executor_prompt: { custom: false, sha256: 'other' },
    }),
  ]);
  ok([
    mk('e1', 'ext-pi'),
    mk('e2', 'ext-pi', { planner_prompt: { custom: false, sha256: null }, executor_prompt: null }),
  ]);
  ok([mk('e1', 'ext-pi', { planner_prompt: null }), mk('e2', 'ext-pi', { planner_prompt: null })]);
  // Executor hash, bash guard and faux flag.
  bad(
    [mk('e1', 'ext-pi'), mk('e2', 'ext-pi', { executor_prompt: { custom: true, sha256: 'x2' } })],
    /the counted ext-pi records carry 2 values of variant\.executor_prompt\.sha256 \(executor-prompt hash\)/,
  );
  bad(
    [mk('e1', 'ext-pi'), mk('e2', 'ext-pi', { bash_guard: 'off' })],
    /the counted ext-pi records carry 2 values of variant\.bash_guard \(bash-guard setting\): allowlist, off/,
  );
  bad(
    [mk('e1', 'ext-pi'), mk('e2', 'ext-pi', {}, { faux: true })],
    /the counted ext-pi records carry 2 values of runner\.faux \(faux flag\)/,
  );
  // A protocol arm and its baseline agree on faux.
  bad(
    [mk('e1', 'ext-pi', {}, { faux: true })],
    /ext-pi and its baseline base-pi differ in runner\.faux: ext-pi true, base-pi false/,
  );
  assert.doesNotThrow(() =>
    renderMarkdown([mk('bf', 'base-pi', {}, { faux: true }), mk('ef', 'ext-pi', {}, { faux: true })], {
      armDefs: ARMS,
    }),
  );
  // A record without a guard field (legacy) does not count as a second setting.
  ok([mk('e1', 'ext-pi'), mk('e2', 'ext-pi', { bash_guard: undefined })]);
  // Superseded records are not checked.
  ok([mk('e0', 'ext-pi', { env_version: 1, bash_guard: 'off' }, { faux: true }), mk('e1', 'ext-pi')]);
});

test('pooled delta: the all-fixtures row needs valid runs of both arms on the same fixtures', () => {
  const mk = (id, fixture, arm, n, voided = false) => ({
    ...rec({
      fixture,
      arm,
      pass: !voided,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', n)],
    }),
    run_id: id,
    ...(voided ? { void: 'read evaluation internals' } : {}),
  });
  const same = renderMarkdown(
    [
      mk('b1', 'bytefmt', 'base-pi', 100),
      mk('b2', 'invoicer', 'base-pi', 100),
      mk('e1', 'bytefmt', 'ext-pi', 50),
      mk('e2', 'invoicer', 'ext-pi', 50),
    ],
    { armDefs: ARMS },
  );
  assert.match(same, /\| all fixtures \| ext-pi \| base-pi \| 2 vs 2 \| \+0s \(\+0%\) \|/);
  const missing = renderMarkdown(
    [mk('b1', 'bytefmt', 'base-pi', 100), mk('b2', 'invoicer', 'base-pi', 100), mk('e1', 'bytefmt', 'ext-pi', 50)],
    { armDefs: ARMS },
  );
  assert.match(
    missing,
    /\| all fixtures \| ext-pi \| base-pi \| 1 vs 2 \| omitted: the two arms have counted valid runs on different fixtures \(ext-pi only: none; base-pi only: invoicer\) \|/,
  );
  assert.match(missing, /\| bytefmt \| ext-pi \| base-pi \| 1 vs 1 \|/, 'the per-fixture rows stay');
  // A fixture whose only run of one arm is void does not count as covered.
  const voided = renderMarkdown(
    [
      mk('b1', 'bytefmt', 'base-pi', 100),
      mk('b2', 'feedpoll', 'base-pi', 100),
      mk('e1', 'bytefmt', 'ext-pi', 50),
      mk('e2', 'feedpoll', 'ext-pi', 50, true),
    ],
    { armDefs: ARMS },
  );
  assert.match(
    voided,
    /\| all fixtures \| ext-pi \| base-pi \| 2 vs 2 \| omitted: the two arms have counted valid runs on different fixtures \(ext-pi only: none; base-pi only: feedpoll\) \|/,
  );
});

test('pooled delta: void-only fixtures on one side and all-void cohorts omit the all-fixtures row', () => {
  const mk = (id, fixture, arm, n, voided = false) => ({
    ...rec({
      fixture,
      arm,
      pass: !voided,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', n)],
    }),
    run_id: id,
    ...(voided ? { void: 'read evaluation internals' } : {}),
  });
  // Valid coverage matches (bytefmt), but ext-pi also has a void-only fixture that would be pooled.
  const extra = renderMarkdown(
    [mk('b1', 'bytefmt', 'base-pi', 100), mk('e1', 'bytefmt', 'ext-pi', 50), mk('e2', 'feedpoll', 'ext-pi', 50, true)],
    { armDefs: ARMS },
  );
  assert.match(
    extra,
    /\| all fixtures \| ext-pi \| base-pi \| 2 vs 1 \| omitted: the two arms have counted runs on different fixtures \(ext-pi only: feedpoll; base-pi only: none\) \|/,
  );
  const allVoid = renderMarkdown(
    [mk('b1', 'feedpoll', 'base-pi', 100, true), mk('e1', 'feedpoll', 'ext-pi', 50, true)],
    { armDefs: ARMS },
  );
  assert.match(
    allVoid,
    /\| all fixtures \| ext-pi \| base-pi \| 1 vs 1 \| omitted: neither arm has a counted valid run \|/,
  );
});

test('partial re-run: a fixture covered only by superseded runs of an arm gets a visible warning', () => {
  const mk = (id, fixture, arm, ev) => ({
    ...rec({
      fixture,
      arm,
      pass: true,
      checks: { hidden_tests: { pass: true } },
      rows: [row('m', arm === 'base-pi' ? 'solo' : 'planner', 10)],
    }),
    run_id: id,
    variant: { arm, prompt_version: arm === 'ext-pi' ? 2 : null, ...(ev ? { env_version: ev } : {}) },
  });
  const rs = [
    mk('b-a1', 'bytefmt', 'base-pi', null),
    mk('b-a2', 'bytefmt', 'base-pi', 2),
    mk('b-f1', 'feedpoll', 'base-pi', null),
    mk('e-a1', 'bytefmt', 'ext-pi', null),
    mk('e-a2', 'bytefmt', 'ext-pi', 2),
    mk('e-f1', 'feedpoll', 'ext-pi', null),
    mk('e-f2', 'feedpoll', 'ext-pi', 2),
  ];
  const main = renderMarkdown(rs, { armDefs: ARMS }).split('## Checks')[0];
  assert.match(
    main,
    /\*\*Warning:\*\* base-pi has no counted run for feedpoll; only superseded runs of base-pi cover feedpoll \(a partial re-run\)/,
  );
  assert.doesNotMatch(main, /Warning:\*\* ext-pi/);
  assert.doesNotMatch(main, /Warning:\*\* base-pi has no counted run for bytefmt/);
  assert.doesNotMatch(
    renderMarkdown(
      rs.filter((r) => r.run_id !== 'b-f1'),
      { armDefs: ARMS },
    ),
    /Warning/,
  );
});

test('arms of several programs: the time, arm and phase tables say to compare inside one program only', () => {
  const telemetry = { pi: ['pi'], cc: ['claude-code'], agy: ['antigravity'] };
  const defs = ARMS.map((a) => ({ ...a, telemetry: telemetry[a.id.split('-')[1]] ?? telemetry.cc }));
  const md = renderMarkdown(records, { armDefs: defs });
  const sections = md.split(/^## /m).filter((s) => s.includes('Compare arms only inside one program: '));
  assert.deepEqual(
    sections.map((s) => s.split('\n')[0]),
    ['Time, tokens and cost', 'By arm, all fixtures', 'Phases by fixture and arm'],
  );
  for (const s of sections)
    assert.match(s, /: Claude Code \(`base-cc`, `skill-t3`\); Pi \(`ext-pi`\); Antigravity \(`ref-agy`\)\.\n/);
  const onlyPi = records.filter((r) => r.arm === 'ext-pi');
  assert.doesNotMatch(renderMarkdown(onlyPi, { armDefs: defs }), /inside one program/);
});

test('note: an optional line under the counted versions', () => {
  const md = renderMarkdown(records, { armDefs: ARMS, note: 'Why: see [NOTES.md](NOTES.md).' });
  assert.match(md.split('## Checks')[0], /\nWhy: see \[NOTES\.md\]\(NOTES\.md\)\.\n/);
  assert.doesNotMatch(renderMarkdown(records, { armDefs: ARMS }), /Why: see/);
});
