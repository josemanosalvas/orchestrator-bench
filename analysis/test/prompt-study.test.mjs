// The planner prompt study (analysis/lib/prompt-study.mjs): its tables are the
// ones the report shows, its judge preferences follow the definition in
// analysis/README.md, every judged patch belongs to a published run, and the
// results page shows the same figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { readJsonl } from '../../harness/lib/util.mjs';
import { parseCsv } from '../lib/compare.mjs';
import {
  ALONE,
  COUNCIL_FILE,
  PAIRS,
  REPORT_FILE,
  byJudgeTable,
  costTable,
  formatStudy,
  judgedTable,
  loadRankings,
  promptStudy,
  rankedAbove,
} from '../lib/prompt-study.mjs';
import { sitePromptStudy } from '../lib/site.mjs';

const study = promptStudy();
const read = (rel) => readFileSync(join(BENCH_ROOT, rel), 'utf8');
const setting = (pair, id) => study.pairs.find((g) => g.id === pair).settings.find((s) => s.setting === id);
const between = (pair, a, b) => study.pairs.find((g) => g.id === pair).between.find((x) => x.a === a && x.b === b);

test('the report shows the tables the command prints', () => {
  const report = read(REPORT_FILE);
  assert.ok(report.includes(`\n${costTable(study)}\n`), 'the cost table (run node analysis/scripts/prompt-study.mjs)');
  assert.ok(report.includes(`\n${judgedTable(study)}\n`), 'the judge table');
  const r = spawnSync(process.execPath, ['analysis/scripts/prompt-study.mjs'], { encoding: 'utf8', cwd: BENCH_ROOT });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, formatStudy(study));
  assert.ok(r.stdout.includes(byJudgeTable(study)));
  const json = spawnSync(process.execPath, ['analysis/scripts/prompt-study.mjs', '--json'], {
    encoding: 'utf8',
    cwd: BENCH_ROOT,
  });
  assert.deepEqual(JSON.parse(json.stdout), JSON.parse(JSON.stringify(study)));
  assert.equal(
    spawnSync(process.execPath, ['analysis/scripts/prompt-study.mjs', '--nosuch'], {
      encoding: 'utf8',
      cwd: BENCH_ROOT,
    }).status,
    64,
  );
});

test('every pair has its prompts against the planner alone, on the tasks both ran', () => {
  assert.deepEqual(
    study.pairs.map((g) => [g.id, g.settings.map((s) => s.setting)]),
    [
      ['opus', ['lean', 'default', 'neon']],
      ['fable', ['lean', 'default', 'neon']],
      ['astra', ['lean', 'default']],
    ],
  );
  for (const g of study.pairs) {
    for (const s of g.settings) {
      assert.equal(s.tasks, g.id === 'astra' ? 12 : 32, `${g.id} ${s.setting}`);
      assert.ok(
        Math.abs(s.cost_usd.diff - (s.usd.pair - s.usd.single)) < 1e-9,
        'the dollar difference is the difference of the two means',
      );
      assert.equal(Math.sign(s.cost_change.ratio), Math.sign(s.cost_usd.diff));
      assert.ok(
        s.judged.tasks === g.judged_tasks && s.judged.tasks <= s.solved.single,
        'judged on tasks every setting solved',
      );
    }
  }
  // The report's statements.
  assert.deepEqual(
    [setting('opus', 'lean').solved, setting('fable', 'lean').solved, setting('astra', 'lean').solved],
    [
      { pair: 14, single: 17 },
      { pair: 18, single: 19 },
      { pair: 9, single: 9 },
    ],
  );
  for (const g of study.pairs)
    assert.ok(
      setting(g.id, 'lean').cost_change.ci95[1] < 0,
      `${g.id}: the lean prompt costs less than the planner alone`,
    );
  assert.ok(setting('opus', 'default').cost_change.ci95[0] > 0 && setting('astra', 'default').cost_change.ci95[1] < 0);
  for (const g of study.pairs)
    for (const s of g.settings)
      assert.equal(s.resolved_rate.excludes_zero, false, `${g.id} ${s.setting}: no clear difference in tasks solved`);
});

test("judges rank the lean patches below the default prompt's for every pair, and below Opus alone", () => {
  assert.deepEqual(study.judgements, { valid: 228, total: 228 });
  assert.deepEqual(study.judges, ['astra', 'neon', 'opus']);
  assert.deepEqual(
    study.pairs.map((g) => [g.judged_tasks, g.judgements]),
    [
      [13, 78],
      [16, 96],
      [9, 54],
    ],
  );
  for (const g of study.pairs) {
    const p = between(g.id, 'lean', 'default');
    assert.ok(p.excludes_half && p.ci95[1] < 0.5, g.id);
    assert.equal(p.judgements, g.judgements);
    assert.equal(p.tasks_ahead + p.tasks_even + p.tasks_behind, p.tasks);
  }
  assert.deepEqual(
    study.pairs.map((g) => setting(g.id, 'lean').judged.excludes_half),
    [true, false, false],
  );
  for (const g of study.pairs)
    for (const s of g.settings.filter((x) => x.setting !== 'lean'))
      assert.equal(s.judged.excludes_half, false, `${g.id} ${s.setting}`);
  // A preference and its reverse add up to one: ranks have no ties.
  const { judgements } = loadRankings();
  const opus = judgements.filter((j) => j.pair === 'opus');
  assert.ok(
    Math.abs(rankedAbove(opus, 'lean', ALONE, 'x').share + rankedAbove(opus, ALONE, 'lean', 'x').share - 1) < 1e-12,
  );
});

test("rankedAbove: the share of a task's judgements, then the mean over tasks", () => {
  const j = (task, judge, rank) => ({ pair: 'p', task, judge, rank });
  const rows = [
    j('t1', 'a', { lean: 1, solo: 2 }),
    j('t1', 'b', { lean: 2, solo: 1 }),
    j('t1', 'c', { lean: 3, solo: 1 }),
    j('t1', 'd', { lean: 2, solo: 4 }),
    j('t2', 'a', { lean: 1, solo: 2 }),
    j('t3', 'a', { lean: 2, solo: 1 }),
    j('t3', 'b', { lean: 3, solo: 2 }),
    j('t4', 'a', { lean: 1 }),
  ];
  const p = rankedAbove(rows, 'lean', 'solo', 'test');
  assert.deepEqual([p.tasks, p.judgements, p.share], [3, 7, 0.5]);
  assert.deepEqual([p.tasks_ahead, p.tasks_even, p.tasks_behind], [1, 1, 1]);
  assert.equal(p.excludes_half, false);
  assert.equal(rankedAbove(rows, 'lean', 'neon', 'test'), null, 'no judgement ranks both');
});

test('every judged patch belongs to a published run of its pair and setting', () => {
  const lists = new Map();
  for (const g of PAIRS)
    for (const f of g.settings.flatMap((s) => s.files)) {
      if (lists.has(f)) continue;
      lists.set(
        f,
        new Set(
          f.endsWith('.csv')
            ? parseCsv(read(f), f).rows.map((r) => r.run_id)
            : readJsonl(join(BENCH_ROOT, f), { strict: true }).map((r) => r.run_id),
        ),
      );
    }
  const known = new Set([...lists.values()].flatMap((s) => [...s]));
  const rows = readJsonl(join(BENCH_ROOT, COUNCIL_FILE), { strict: true });
  for (const j of rows) {
    assert.ok(
      PAIRS.some((g) => j.set.startsWith(g.id)),
      j.set,
    );
    assert.deepEqual(
      j.candidates.map((c) => c.rank).sort(),
      j.candidates.map((_, k) => k + 1),
      `${j.id}: every rank once`,
    );
    for (const c of j.candidates) {
      assert.ok(known.has(c.run_id), `${j.id}: ${c.run_id} is in no run list`);
      assert.equal(c.scores, null);
    }
  }
});

test("the results page shows the lean prompt of each pair with the study's figures", () => {
  const site = sitePromptStudy(study);
  assert.equal(site.report, REPORT_FILE);
  assert.equal(site.comparisons.length, study.pairs.length);
  for (const [k, c] of site.comparisons.entries()) {
    const g = study.pairs[k];
    const s = setting(g.id, 'lean');
    assert.deepEqual([c.pair, c.baseline, c.common_tasks], [g.pair, g.single, s.tasks]);
    assert.equal(c.resolved_rate.excludes_zero, s.resolved_rate.excludes_zero);
    assert.equal(c.cost_usd.excludes_zero, s.cost_usd.excludes_zero);
    assert.ok(Math.abs(c.cost_usd.diff - s.cost_usd.diff) < 1e-4);
    assert.deepEqual(
      [c.judged[0].tasks, c.judged[0].preference.excludes_half],
      [s.judged.tasks, s.judged.excludes_half],
    );
    assert.ok(Math.abs(c.judged[0].preference.pair - s.judged.share) < 1e-4);
  }
});
