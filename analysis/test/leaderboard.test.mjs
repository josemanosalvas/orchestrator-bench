// The generated leaderboard: regenerating everything from records/ must give
// exactly the committed files (experiments/**, docs/leaderboard.md), and the
// model must keep its promises: every pair is compared with both of its models
// alone or says why not, and a baseline always has the pair's model and level.
// The same comparison covers the results block of README.md (the rest of the
// README is written by hand).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { BASELINE_MODEL, configurationIdentity } from '../lib/configurations.mjs';
import { batchesOf, rankGroup, taskGroups } from '../lib/ranking.mjs';
import { compareTree } from '../scripts/build-leaderboard.mjs';
import { loadJudging, perTask, scoresFor } from '../lib/judged.mjs';
import { round } from '../lib/stats.mjs';
import { harnessVersions, isHeadline, markBetter, pickBaseline, rewordedPrompts } from '../lib/model.mjs';
import { planOf, programOf } from '../lib/selection.mjs';
import {
  README_END,
  README_START,
  README_SUITE,
  buildModel,
  readmeBlock,
  renderAll,
  spliceReadme,
} from '../lib/leaderboard.mjs';
import { answer, CLOSING, headline, headlineComparisons } from '../lib/headline.mjs';

const model = buildModel();
const files = renderAll(model);

test('the committed leaderboard equals what records/ generate (run `npm run build:leaderboard` after a change)', () => {
  assert.ok(files.has('README.md'));
  const { differing, missing, stale } = compareTree(files);
  assert.deepEqual({ differing, missing, stale }, { differing: [], missing: [], stale: [] });
});

test('a pair is compared with each of its models by itself, once where both are one; a baseline matches model and thinking exactly', () => {
  let one = 0;
  for (const s of model.suites) {
    for (const e of s.entries.filter((x) => x.configuration.mode === 'pair')) {
      const { planner, executor } = e.configuration;
      const same = planner.model === executor.model && planner.thinking === executor.thinking;
      one += same;
      assert.deepEqual(
        e.comparisons.map((c) => `${c.pair_arm} ${c.baseline_role}`).sort(),
        batchesOf(e)
          .flatMap((b) => (same ? ['both'] : ['executor', 'planner']).map((r) => `${b.configuration.arm} ${r}`))
          .sort(),
        e.id,
      );
      for (const c of e.comparisons) {
        const role = c.baseline_role === 'executor' ? 'executor' : 'planner';
        if (!c.baseline) {
          assert.match(c.reason, /^no proper baseline: /);
          continue;
        }
        const b = s.entries.find((x) => x.id === c.baseline);
        assert.equal(b.configuration.mode, 'single');
        const { model: own, thinking } = e.configuration[role];
        const want = BASELINE_MODEL[own] ?? { model: own, thinking };
        assert.equal(b.configuration.planner.model, want.model, `${e.id} ${role}`);
        assert.equal(b.configuration.planner.thinking, want.thinking, `${e.id} ${role}`);
        assert.equal(c.chosen_for, own in BASELINE_MODEL ? own : undefined, `${e.id} ${role}`);
        assert.ok(c.common_tasks > 0);
      }
    }
  }
  assert.ok(one > 0, 'some pair runs one model in both roles');
});

test('one comparison of a pair is against its better model: more tasks resolved, then the judges, then the planner', () => {
  const c = (baseline_role, shares, pair = null, unit = 'u') => ({
    baseline_role,
    baseline: baseline_role,
    per_task: Object.entries(shares).map(([task, baseline]) => ({ task, baseline })),
    judged: pair == null ? [] : [{ unit, preference: { pair } }],
  });
  const better = (...cs) => markBetter(cs).map((x) => x.better_model);
  assert.deepEqual(better(c('planner', { a: 1, b: 0 }), c('executor', { a: 1, b: 1 })), [false, true]);
  assert.deepEqual(better(c('planner', { a: 1, b: 1 }), c('executor', { a: 1, b: 0 })), [true, false]);
  // Only the tasks that both ran count.
  assert.deepEqual(better(c('planner', { a: 1, b: 0, c: 0 }), c('executor', { a: 0 })), [true, false]);
  // A tie: the pair is preferred less often against the better one. Judges of two units do not compare.
  assert.deepEqual(better(c('planner', { a: 1 }, 0.8), c('executor', { a: 1 }, 0.3)), [false, true]);
  assert.deepEqual(better(c('planner', { a: 1 }, 0.8), c('executor', { a: 1 }, 0.3, 'v')), [true, false]);
  assert.deepEqual(better(c('planner', { a: 1 }), c('executor', { a: 1 })), [true, false]);
  assert.deepEqual(better(c('both', { a: 1 })), [true]);
  const none = { ...c('executor', {}), baseline: null };
  assert.deepEqual(better(c('planner', { a: 1 }), none), [null, null], 'one model never ran by itself');
  for (const s of model.suites)
    for (const e of s.entries)
      for (const arm of new Set(e.comparisons.map((x) => x.pair_arm))) {
        const marks = e.comparisons.filter((x) => x.pair_arm === arm).map((x) => x.better_model);
        assert.ok(marks.filter((x) => x === true).length === 1 || marks.every((x) => x === null), `${e.id} ${marks}`);
      }
});

test('the headline weights each model pair equally across suites', () => {
  const rows = headlineComparisons(model);
  for (const c of rows) assert.ok(c.pair_ranked && c.baseline_ranked && c.common_tasks >= 20 && c.better_model);
  const h = headline(model);
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const groups = [...Map.groupBy(rows, (c) => c.pair_arm).values()];
  assert.ok(
    groups.some((g) => g.length > 1),
    'one pair ran in two suites',
  );
  const acrossPairs = (f) => avg(groups.map((g) => avg(g.map(f))));
  // The headline is rounded to four decimals.
  assert.ok(Math.abs(h.resolved.diff - acrossPairs((c) => c.resolved_rate.diff)) < 5.1e-5);
  const logRatio = acrossPairs((c) => Math.log(c.cost_usd.pair / c.cost_usd.baseline));
  assert.ok(Math.abs(h.cost.ratio - Math.exp(logRatio)) < 5.1e-5);
  for (const [v, ci] of [
    [h.resolved.diff, h.resolved.ci95],
    [h.cost.ratio, h.cost.ci95],
  ])
    assert.ok(ci[0] < v && v < ci[1]);
  const json = JSON.parse(files.get('experiments/leaderboard.json'));
  assert.equal(json.headline.pairs, groups.length);
  assert.equal(json.headline.comparisons, rows.length);
  assert.ok(!files.get('experiments/leaderboard.json').includes('"per_task"'));
});

test('inconclusive intervals cannot establish a loss or equality', () => {
  const say = (diff, sure, ratio, clear) =>
    answer({
      pairs: 5,
      comparisons: 6,
      tasks: [44, 51],
      resolved: { diff, excludes_zero: sure },
      cost: { ratio, excludes_one: clear },
    });
  for (const diff of [-0.03, 0, 0.04]) {
    const a = say(diff, false, 1.15, true);
    assert.match(a.average, /change in solve rate was uncertain and pairs cost 15% more/);
    assert.match(a.basis, /5 model pairs, 6 comparisons/);
  }
  assert.match(say(-0.03, true, 0.8, true).average, /3 percentage points lower/);
  assert.match(say(0.01, true, 1.14, true).average, /1 percentage point higher/);
  assert.match(say(0.004, true, 1.01, false).average, /cost difference was uncertain/);
});

test('the closing result is written by hand, and the average still fits it: no clear change in solve rate, a clear saving', () => {
  const h = headline(model);
  const a = answer(h);
  for (const k of Object.keys(CLOSING)) assert.equal(a[k], CLOSING[k]);
  assert.ok(existsSync(join(BENCH_ROOT, CLOSING.report)));
  assert.ok(!h.resolved.excludes_zero && h.cost.excludes_one && h.cost.ratio < 1);
});

test('entries: one per configuration, unique names, and the suites and exclusions the leaderboard states', () => {
  // A post-hoc subset appears once a run counts on it. Every subset has runs now.
  assert.deepEqual(model.waiting, []);
  assert.doesNotMatch(files.get('docs/leaderboard.md'), /No run counts yet/);
  const waiting = model.suites.find((s) => s.suite.id === 'swe-rebench-varying14').suite;
  const without = renderAll({ ...model, suites: model.suites.filter((s) => s.suite !== waiting), waiting: [waiting] });
  assert.match(
    without.get('docs/leaderboard.md'),
    /No run counts yet on `swe-rebench-varying14`/,
    'until then the leaderboard only names it',
  );
  assert.deepEqual(
    model.suites.map((s) => s.suite.id),
    [
      'swe-rebench',
      'swe-rebench-hard17',
      'swe-rebench-varying14',
      'swe-rebench-new',
      'swe-rebench-157',
      'swebench-pro-hard51',
      'long',
      'session',
      'programbench',
      'fixtures',
    ],
  );
  const ids = model.suites.flatMap((s) => s.entries.map((e) => e.dir));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(
    !model.suites.flatMap((s) => s.entries).some((e) => e.configuration.arm.startsWith('h2h-')),
    'h2h arms have no definition and no entry',
  );
  assert.deepEqual(
    model.excluded.map((x) => [x.id, x.rows]),
    [
      ['swebench-pro-pilot', 69],
      ['fixtures-h2h', 36],
      ['claude-code', 77],
      ['antigravity', 12],
    ],
  );
  for (const s of model.suites)
    assert.equal(
      s.entries.reduce((n, e) => n + e.stats.runs, 0),
      s.sel.counted.length,
      s.suite.id,
    );
});

test('experiment pages show the task average only where it differs from the run rate; equal trials per task give one interval', () => {
  for (const { entries } of model.suites) {
    for (const { dir, stats } of entries) {
      const format = (rate) =>
        `${(100 * rate.value).toFixed(1)}% [${rate.ci95.map((x) => (100 * x).toFixed(1)).join(', ')}]`;
      const runs = format(stats.resolved_rate_runs);
      const tasks = format(stats.resolved_rate_tasks);
      const page = files.get(`${dir}/README.md`);
      if (stats.trials_per_task.min === stats.trials_per_task.max)
        assert.deepEqual(
          { ...stats.resolved_rate_runs, value: round(stats.resolved_rate_runs.value) },
          { ...stats.resolved_rate_tasks, value: round(stats.resolved_rate_tasks.value) },
          dir,
        );
      assert.ok(page.includes(runs), dir);
      assert.equal(page.includes(`- Task average: ${tasks}.`), tasks !== runs, dir);
    }
  }
});

test('generated files name no YAML dependency and carry the generator line', () => {
  for (const [rel, text] of files) {
    if (rel.endsWith('metadata.yaml')) assert.match(text, /^# Generated by analysis\/scripts\/build-leaderboard\.mjs/);
    if (rel.endsWith('.json')) assert.equal(JSON.parse(text).generated_by, 'analysis/scripts/build-leaderboard.mjs');
  }
});

test('only configurations that completed every task of their task set are ranked; the rest are partial and unranked', () => {
  for (const s of model.suites) {
    for (const g of s.groups) {
      for (const e of g.ranked) {
        assert.equal(e.perTask.length, g.tasks.size, e.id);
        assert.ok(e.rank >= 1);
      }
      for (const e of g.partial) {
        assert.ok(g.posthoc || g.unranked || e.compareOnly || e.perTask.length < g.tasks.size, e.id);
        assert.equal(e.rank, null);
        assert.match(e.taskSet, /^[A-Z]$/);
      }
      const rates = g.ranked.map((e) => e.stats.resolved_rate_tasks.value);
      assert.deepEqual(
        rates,
        [...rates].sort((a, b) => b - a),
        `${g.id} ranked by task average`,
      );
    }
  }
  const hard = model.suites.find((s) => s.suite.id === 'swebench-pro-hard51');
  assert.deepEqual(
    hard.groups[0].ranked.map((e) => [e.rank, e.configuration.arm]),
    [
      [1, 'ext-pi'],
      [2, 'base-pi'],
      [3, 'ext-pi-opus-luna-max'],
      [4, 'base-pi-sol'],
      [5, 'ext-pi-sol-luna-max'],
      [6, 'base-pi-terra'],
      [7, 'base-pi-luna-max'],
      [8, 'ext-pi-terra-luna-max'],
      [9, 'base-pi-sonnet'],
    ],
  );
  const session = model.suites.find((s) => s.suite.id === 'session');
  assert.deepEqual(
    session.groups.map((g) => [g.id, g.tasks.size, g.ranked.length, g.partial.length]),
    [
      ['session/vague', 6, 4, 0],
      ['session/session', 3, 3, 0],
    ],
  );
  const reb = model.suites.find((s) => s.suite.id === 'swe-rebench');
  assert.deepEqual([reb.groups[0].tasks.size, reb.groups[0].ranked.length, reb.groups[0].partial.length], [44, 32, 43]);
  const pilot = reb.groups[0].partial.filter((e) => e.configuration.pilot);
  const antigravity = reb.groups[0].partial.filter((e) => e.compareOnly);
  assert.deepEqual(antigravity.map((e) => e.configuration.arm).sort(), ['ref-agy-high', 'ref-agy-neon']);
  // One screen stopped early. The Luna pair lost one task to an evaluation access exclusion.
  const partialScreens = reb.groups[0].partial.filter((e) => e.configuration.screen);
  assert.deepEqual(partialScreens.map((e) => [e.configuration.arm, e.rows.length]).sort(), [
    ['ext-pi-sol62-high-luna-max-scr', 29],
    ['mix-luna-low-luna-high', 67],
  ]);
  assert.ok(
    reb.groups[0].partial.every(
      (e) => isGrid(e.configuration.arm) || [pilot, partialScreens, antigravity].some((xs) => xs.includes(e)),
    ),
  );
  assert.ok(pilot.length === 4 && pilot.every((e) => e.rows.length === 12 && e.id.endsWith('_pilot')));
  assert.deepEqual(
    reb.groups[0].ranked.slice(0, 2).map((e) => [e.rank, e.configuration.arm]),
    [
      [1, 'ext-pi-fable-medium-luna-max'],
      [2, 'ext-pi-fable-medium-sonnet-high'],
    ],
  );
  const sub = model.suites.find((s) => s.suite.id === 'swe-rebench-hard17');
  assert.deepEqual(
    [sub.groups[0].tasks.size, sub.groups[0].ranked.length, sub.groups[0].partial.length],
    [17, 0, 78],
    'three rows of Antigravity, ten configurations of the first batch, three of them pooled with planned trials, five more of the planned runs, 39 of the grid, four of them pooled with planned trials, 11 of the Astra screen, two of them pooled with an earlier batch, two more of the Astra pilot, two more of the screens of December 24, the screens of #114 and #116 and four new configurations of the OpenAI shortlist',
  );
  assert.ok(
    !sub.entries.some((e) => e.configuration.arm === 'base-pi-sonnet'),
    'no post-selection run of Sonnet alone',
  );
});

test('pair-versus-single: full-coverage comparisons first, and known differences in conditions are noted', () => {
  for (const s of model.suites) {
    const tier = (c) => (!c.pair_ranked ? 2 : c.baseline && c.baseline_ranked ? 0 : 1);
    const tiers = s.comparisons.map(tier);
    assert.deepEqual(
      tiers,
      [...tiers].sort((a, b) => a - b),
      s.suite.id,
    );
    for (const c of s.comparisons.filter((x) => x.baseline)) {
      const p = s.entries.find((e) => e.id === c.pair).configuration;
      // The allowlist restricts a planning pair only, so what the single model's arm sets is no difference.
      assert.equal(
        c.notes.some((n) => n.startsWith("shell allowlist: on for the pair's planner")),
        p.bash_guard === 'allowlist',
        c.pair,
      );
      for (const i of [...p.inferred])
        assert.ok(
          c.notes.some((n) => n.startsWith(`pair: ${i.field} inferred`)),
          c.pair,
        );
    }
  }
  const pb = model.suites.find((s) => s.suite.id === 'programbench');
  assert.ok(pb.comparisons.every((c) => !c.notes.some((n) => /allowlist|bash guard/.test(n))));
});

// --- batches: one entry per configuration ----------------------------------------

/** An arm of the stopped reasoning-effort grid of issue #34. Its 40 arms ran 6 to 9 tasks each. */
const isGrid = (arm) => arm.endsWith('-g');
const pooled = model.suites.flatMap((s) => s.entries.filter((e) => e.batches).map((e) => ({ s, e })));
/** Opus 5.6 high alone ran in issue #26 and again in the grid, so the two share one entry in each SWE-rebench suite. */
const pooledWithGrid = pooled.filter(({ e }) => e.batches.some((b) => isGrid(b.configuration.arm)));
const isScreenOrPilot = (arm) => planOf(arm)?.screen || planOf(arm)?.pilot;
const pooledWithScreenOrPilot = pooled.filter(({ e }) => e.batches.some((b) => isScreenOrPilot(b.configuration.arm)));
/** Whether a comparison side, an entry's id, is an entry that pools a screen or pilot. */
const poolsScreenOrPilot = (s, id) => pooledWithScreenOrPilot.some((x) => x.s === s && x.e.id === id);

test('arms that define one configuration are pooled into one entry, and no two entries of a suite share a configuration or a name without its date', () => {
  assert.deepEqual(
    pooledWithGrid.map(({ s, e }) => [s.suite.id, e.batches.map((b) => [b.configuration.arm, b.rows.length])]),
    [
      [
        'swe-rebench',
        [
          ['ext-pi-opus56-high-sonnet56-high-g', 8],
          ['ext-pi-opus56-high-sonnet56-high', 220],
        ],
      ],
      [
        'swe-rebench',
        [
          ['base-pi-opus56-high', 220],
          ['base-pi-opus56-high-g', 8],
          ['base-pi-opus56-high-r2', 220],
        ],
      ],
      [
        'swe-rebench',
        [
          ['ext-pi-opus56-high-sonnet56-medium-g', 8],
          ['ext-pi-opus56-high-sonnet56-medium', 220],
        ],
      ],
      [
        'swe-rebench',
        [
          ['base-pi-sonnet56-high-g', 9],
          ['base-pi-sonnet56-high', 220],
        ],
      ],
      [
        'swe-rebench',
        [
          ['base-pi-sonnet56-medium-g', 9],
          ['base-pi-sonnet56-medium', 220],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['base-pi-opus56-high', 85],
          ['base-pi-opus56-high-g', 3],
          ['base-pi-opus56-high-r2', 85],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['base-pi-sonnet56-high-g', 3],
          ['base-pi-sonnet56-high', 85],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['base-pi-sonnet56-medium-g', 3],
          ['base-pi-sonnet56-medium', 85],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['ext-pi-opus56-high-sonnet56-high-g', 2],
          ['ext-pi-opus56-high-sonnet56-high', 85],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['ext-pi-opus56-high-sonnet56-medium-g', 2],
          ['ext-pi-opus56-high-sonnet56-medium', 85],
        ],
      ],
      [
        'swe-rebench-varying14',
        [
          ['base-pi-opus56-high', 70],
          ['base-pi-opus56-high-g', 4],
          ['base-pi-opus56-high-r2', 70],
        ],
      ],
      [
        'swe-rebench-varying14',
        [
          ['base-pi-sonnet56-high-g', 4],
          ['base-pi-sonnet56-high', 70],
        ],
      ],
      [
        'swe-rebench-varying14',
        [
          ['base-pi-sonnet56-medium-g', 4],
          ['base-pi-sonnet56-medium', 70],
        ],
      ],
      [
        'swe-rebench-varying14',
        [
          ['ext-pi-opus56-high-sonnet56-high-g', 3],
          ['ext-pi-opus56-high-sonnet56-high', 70],
        ],
      ],
      [
        'swe-rebench-varying14',
        [
          ['ext-pi-opus56-high-sonnet56-medium-g', 3],
          ['ext-pi-opus56-high-sonnet56-medium', 70],
        ],
      ],
    ],
  );
  assert.deepEqual(
    pooled
      .filter((x) => !pooledWithGrid.includes(x) && !pooledWithScreenOrPilot.includes(x))
      .map(({ s, e }) => [s.suite.id, e.batches.map((b) => [b.configuration.arm, b.rows.length])]),
    [
      [
        'swe-rebench',
        [
          ['base-pi-fable-medium-r2', 218],
          ['base-pi-fable-medium', 32],
        ],
      ],
      [
        'swe-rebench',
        [
          ['ext-pi-fable-medium-opus-high-r2', 219],
          ['ext-pi-fable-medium-opus-high', 12],
        ],
      ],
      [
        'swe-rebench',
        [
          ['base-pi', 44],
          ['base-pi-r2', 220],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['base-pi', 17],
          ['base-pi-r2', 85],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['ext-pi-fable-medium-opus-high-r2', 84],
          ['ext-pi-fable-medium-opus-high', 21],
        ],
      ],
      [
        'swe-rebench-hard17',
        [
          ['base-pi-fable-medium-r2', 84],
          ['base-pi-fable-medium', 49],
        ],
      ],
    ],
  );
  for (const s of model.suites) {
    assert.equal(new Set(s.entries.map((e) => e.identity)).size, s.entries.length, s.suite.id);
    const names = s.entries.map((e) => e.id.replace(/^\d{8}_/, ''));
    assert.equal(new Set(names).size, names.length, `${s.suite.id}: a configuration is listed twice`);
  }
});

test('an entry whose batches ran differently worded prompts says so: Fable → Opus 5.5 and Astra → Sol', () => {
  const reworded = pooled.filter(({ e }) => rewordedPrompts(e.batchInfo).length).map(({ e }) => e);
  assert.deepEqual(
    reworded.map((e) => e.configuration.arm),
    [
      'ext-pi-fable-medium-opus-high',
      'mix-astra-high-sol-high',
      'ext-pi-fable-medium-opus-high',
      'mix-astra-high-sol-high',
    ],
  );
  for (const e of model.suites.flatMap((s) => s.entries)) {
    assert.equal(
      e.flags.some((f) => /prompt/.test(`${f.short} ${f.text}`)),
      reworded.includes(e),
      e.id,
    );
  }
  const e = reworded.at(-2), // Fable → Opus 5.5 on the hard subset
    flag = e.flags.find((f) => f.code === 'batches'),
    page = files.get(`${e.dir}/README.md`);
  assert.equal(flag.short, '2 batches · prompt wording differs');
  assert.match(
    flag.text,
    /^pools 2 batches on different extension commits, with the planner and executor prompts worded differently: 84 of /,
  );
  assert.ok(files.get('docs/leaderboard.md').includes(flag.short) && page.includes(flag.text.slice(1)));
  // Its page has each batch's comparisons under their own heading.
  const headings = page.split('\n').filter((l) => l.startsWith('### '));
  assert.equal(new Set(headings).size, 4);
  for (const b of e.batches) assert.equal(headings.filter((l) => l.includes(`\`${b.configuration.arm}\``)).length, 2);
});

test('only the prompts whose recorded wording differs are named', () => {
  const batch = (planner, executor) => ({ prompt_sha256: { planner, executor } });
  assert.deepEqual(rewordedPrompts([batch(['a'], ['x']), batch(['b'], ['x'])]), ['planner']);
  assert.deepEqual(rewordedPrompts([batch(['a'], ['x']), batch(['a'], ['x'])]), []);
  assert.deepEqual(
    rewordedPrompts([batch(['a'], ['x']), batch([], ['y'])]),
    ['executor'],
    'a batch that recorded no hash says nothing',
  );
  assert.deepEqual(rewordedPrompts([{}, {}]), [], 'a single model is sent no prompts');
});

test('a screen or a pilot is pooled with the other runs of its configuration, and the headline uses the planned trials', () => {
  const reb = model.suites.find((s) => s.suite.id === 'swe-rebench');
  assert.deepEqual(
    pooledWithScreenOrPilot
      .filter(({ s }) => s === reb)
      .map(({ e }) => [e.batches.map((b) => [b.configuration.arm, b.rows.length]), Boolean(e.configuration.screen)]),
    [
      [
        [
          ['ext-pi-fable-medium-luna-max-scr', 44],
          ['ext-pi-fable-medium-luna-max', 220],
        ],
        false,
      ],
      [
        [
          ['ext-pi-fable-medium-opus56-high-scr', 44],
          ['ext-pi-fable-medium-opus56-high', 220],
        ],
        false,
      ],
      [
        [
          ['astra63-solo', 12],
          ['base-pi-astra63-high', 220],
        ],
        false,
      ],
      [
        [
          ['astra63-sol', 12],
          ['ext-pi-astra63-high-sol62-high', 219],
          ['mix-astra-high-sol-high', 68],
        ],
        false,
      ],
      [
        [
          ['ext-pi-astra63-high-sonnet56-medium-scr', 34],
          ['sc63-astra-sonnet', 44],
        ],
        true,
      ],
      [
        [
          ['ext-pi-astra63-high-opus56-high-scr', 18],
          ['sc63-astra-opus', 44],
        ],
        true,
      ],
    ],
  );
  const used = headlineComparisons(model).map((c) => c.pair_arm);
  assert.ok(used.includes('ext-pi-fable-medium-opus56-high'));
  assert.ok(!used.includes('ext-pi-fable-medium-opus56-high-scr'));
  assert.ok(!used.includes('sc63-astra-sol'));
  assert.ok(used.includes('ext-pi-astra63-high-sol62-high'));
});

test('a pooled entry counts every run of its batches once, is dated by the last one, and says so', () => {
  const judging = loadJudging();
  for (const { s, e } of pooled) {
    const ids = e.batches.flatMap((b) => b.rows.map((r) => r.run_id));
    assert.equal(new Set(ids).size, ids.length, e.id);
    assert.deepEqual(e.rows.map((r) => r.run_id).sort(), ids.sort(), e.id);
    assert.equal(
      e.stats.resolved_runs,
      e.batches.reduce((n, b) => n + b.stats.resolved_runs, 0),
    );
    assert.equal(
      e.date,
      e.batches
        .map((b) => b.date)
        .sort()
        .at(-1),
    );
    // Judged in the sets of its batches, one run per set.
    for (const [unit, sets] of scoresFor(judging, e.runIds))
      assert.equal(
        sets.size,
        e.batches.reduce((n, b) => n + (scoresFor(judging, b.runIds).get(unit)?.size ?? 0), 0),
        unit,
      );
    const flag = e.flags.find((f) => f.code === 'batches');
    assert.match(flag.short, /^[23] batches( · prompt wording differs)?$/);
    // The pairs of issue #30 and the grid ran the same extension commit.
    const commits = new Set(e.batchInfo.flatMap((b) => b.extension_commits ?? []));
    assert.equal(flag.text.includes('on different extension commits'), commits.size > 1, e.id);
    // A judge score that rests on some of the batches only names them.
    const judged = e.batches.filter((b) => b.stats.judged).map((b) => b.configuration.arm),
      partly = judged.length > 0 && judged.length < e.batches.length;
    assert.equal(flag.text.includes('judge scores from'), partly, e.id);
    if (partly) assert.ok(flag.text.endsWith(`; judge scores from ${judged.join(' and ')} only`));
    const page = files.get(`${e.dir}/README.md`);
    for (const b of e.batches) {
      assert.ok(flag.text.includes(`${b.rows.length} of ${b.configuration.arm} (`));
      assert.ok(page.includes(`[\`${b.configuration.arm}\`]`));
    }
    const published = JSON.parse(files.get('experiments/leaderboard.json'))
      .suites.find((x) => x.id === s.suite.id)
      .entries.find((x) => x.entry === e.id);
    assert.deepEqual(
      published.batches.map((b) => [b.arm, b.runs]),
      e.batches.map((b) => [b.configuration.arm, b.rows.length]),
    );
  }
  assert.ok(
    pooled.some(({ e }) => e.flags.some((f) => f.text.endsWith('; judge scores from base-pi only'))),
    'the data has such an entry',
  );
});

test('a comparison with a pooled entry uses the runs of one batch, links to the entry and names the batch', () => {
  const uses = model.suites.flatMap((s) =>
    s.comparisons
      .filter(
        (c) =>
          c.baseline_batch && !isGrid(c.pair_arm) && !c.pair_arm.endsWith('-scr') && !poolsScreenOrPilot(s, c.baseline),
      )
      .map((c) => [
        s.suite.id,
        c.pair_arm,
        c.baseline_arm,
        c.runs_baseline,
        Number(c.resolved_rate.baseline.toFixed(4)),
      ]),
  );
  assert.deepEqual(uses, [
    ['swe-rebench', 'ext-pi-fable-medium-luna-max', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'ext-pi-fable-medium-sonnet-high', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'ext-pi-fable-medium-opus56-high', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'ext-pi-fable-medium-opus56-high', 'base-pi-opus56-high', 220, 0.6091],
    ['swe-rebench', 'screen-opus56-high-luna6-max', 'base-pi-opus56-high', 220, 0.6091],
    ['swe-rebench', 'ext-pi-fable-medium-opus-high-r2', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'ext-pi-fable-medium-opus-high-r2', 'base-pi-r2', 220, 0.5727],
    ['swe-rebench', 'sc63-opus-astra', 'base-pi-opus56-high', 220, 0.6091],
    ['swe-rebench', 'sc63-fable-astra', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'ext-pi-opus56-high-haiku55-medium', 'base-pi-opus56-high', 220, 0.6091],
    ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-opus56-high-r2', 220, 0.6091],
    ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-sonnet56-high', 220, 0.5955],
    ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-opus56-high-r2', 220, 0.6091],
    ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-sonnet56-medium', 220, 0.5909],
    ['swe-rebench', 'sc63-astra-sonnet', 'base-pi-sonnet56-medium', 220, 0.5909],
    ['swe-rebench', 'sc63-astra-fable', 'base-pi-fable-medium-r2', 218, 0.6455],
    ['swe-rebench', 'sc63-astra-opus', 'base-pi-opus56-high', 220, 0.6091],
    ['swe-rebench', 'ext-pi', 'base-pi', 44, 0.6136],
    ['swe-rebench', 'ext-pi-fable-medium-opus-high', 'base-pi-fable-medium-r2', 60, 0.8667],
    ['swe-rebench', 'ext-pi-fable-medium-opus-high', 'base-pi-r2', 60, 0.8333],
    ['swe-rebench', 'astra63-opus', 'base-pi-r2', 60, 0.8333],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high-r2', 'base-pi-fable-medium-r2', 84, 0.2118],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high-r2', 'base-pi-r2', 85, 0.0118],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high', 'base-pi-fable-medium', 49, 0.1373],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high', 'base-pi', 17, 0.0588],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-sonnet-high', 'base-pi-fable-medium', 49, 0.1373],
    ['swe-rebench-hard17', 'ext-pi', 'base-pi', 17, 0.0588],
    ['swe-rebench-hard17', 'sc63-opus-astra', 'base-pi-opus56-high', 85, 0.1294],
    ['swe-rebench-hard17', 'sc63-astra-opus', 'base-pi-opus56-high', 85, 0.1294],
    ['swe-rebench-hard17', 'sc63-astra-sonnet', 'base-pi-sonnet56-medium', 85, 0.1412],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus56-high', 'base-pi-fable-medium-r2', 84, 0.2118],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-opus56-high', 'base-pi-opus56-high', 85, 0.1294],
    ['swe-rebench-hard17', 'ext-pi-fable-medium-luna-max', 'base-pi-fable-medium-r2', 84, 0.2118],
    ['swe-rebench-hard17', 'sc63-fable-astra', 'base-pi-fable-medium-r2', 84, 0.2118],
    ['swe-rebench-hard17', 'ext-pi-opus56-high-haiku55-medium', 'base-pi-opus56-high', 85, 0.1294],
    ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-opus56-high-r2', 85, 0.1412],
    ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-sonnet56-high', 85, 0.1529],
    ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-opus56-high-r2', 85, 0.1412],
    ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-sonnet56-medium', 85, 0.1412],
    ['swe-rebench-hard17', 'sc63-astra-fable', 'base-pi-fable-medium-r2', 84, 0.2118],
    ['swe-rebench-hard17', 'screen-opus56-high-luna6-max', 'base-pi-opus56-high', 85, 0.1294],
    ['swe-rebench-hard17', 'astra63-opus', 'base-pi', 2, 0],
    ['swe-rebench-varying14', 'sc63-opus-astra', 'base-pi-opus56-high', 70, 0.4857],
    ['swe-rebench-varying14', 'sc63-astra-opus', 'base-pi-opus56-high', 70, 0.4857],
    ['swe-rebench-varying14', 'sc63-astra-sonnet', 'base-pi-sonnet56-medium', 70, 0.4714],
    ['swe-rebench-varying14', 'ext-pi-fable-medium-opus56-high', 'base-pi-opus56-high', 70, 0.4857],
    ['swe-rebench-varying14', 'ext-pi-opus56-high-haiku55-medium', 'base-pi-opus56-high', 70, 0.4857],
    ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-opus56-high-r2', 70, 0.4857],
    ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high', 'base-pi-sonnet56-high', 70, 0.4571],
    ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-opus56-high-r2', 70, 0.4857],
    ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium', 'base-pi-sonnet56-medium', 70, 0.4714],
    ['swe-rebench-varying14', 'screen-opus56-high-luna6-max', 'base-pi-opus56-high', 70, 0.4857],
  ]);
  // The pair's side too: each batch of the pooled pair keeps its own runs and rate.
  assert.deepEqual(
    model.suites.flatMap((s) =>
      s.comparisons
        .filter((c) => c.pair_batch && !poolsScreenOrPilot(s, c.pair))
        .map((c) => [
          s.suite.id,
          c.pair_arm,
          c.baseline_role,
          c.runs_pair,
          Number(c.resolved_rate.pair.toFixed(4)),
          c.pair_batch.entry_runs,
        ]),
    ),
    [
      ['swe-rebench', 'ext-pi-fable-medium-opus-high-r2', 'planner', 219, 0.65, 231],
      ['swe-rebench', 'ext-pi-fable-medium-opus-high-r2', 'executor', 219, 0.65, 231],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high', 'planner', 220, 0.6364, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high', 'executor', 220, 0.6364, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium', 'planner', 220, 0.6045, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium', 'executor', 220, 0.6045, 228],
      ['swe-rebench', 'ext-pi-fable-medium-opus-high', 'planner', 12, 0.75, 231],
      ['swe-rebench', 'ext-pi-fable-medium-opus-high', 'executor', 12, 0.75, 231],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high-g', 'planner', 7, 0.5714, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-high-g', 'executor', 8, 0.625, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium-g', 'planner', 7, 0.5714, 228],
      ['swe-rebench', 'ext-pi-opus56-high-sonnet56-medium-g', 'executor', 8, 0.625, 228],
      ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high-r2', 'planner', 84, 0.2235, 105],
      ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high-r2', 'executor', 84, 0.2235, 105],
      ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high', 'planner', 21, 0.2353, 105],
      ['swe-rebench-hard17', 'ext-pi-fable-medium-opus-high', 'executor', 21, 0.2353, 105],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high-g', 'planner', 2, 0, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high-g', 'executor', 2, 0, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high', 'planner', 85, 0.2118, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-high', 'executor', 85, 0.2118, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium-g', 'planner', 2, 0, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium-g', 'executor', 2, 0, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium', 'planner', 85, 0.1647, 87],
      ['swe-rebench-hard17', 'ext-pi-opus56-high-sonnet56-medium', 'executor', 85, 0.1647, 87],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high-g', 'planner', 3, 0.3333, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high-g', 'executor', 3, 0.3333, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high', 'planner', 70, 0.5571, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-high', 'executor', 70, 0.5571, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium-g', 'planner', 3, 0.3333, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium-g', 'executor', 3, 0.3333, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium', 'planner', 70, 0.4857, 73],
      ['swe-rebench-varying14', 'ext-pi-opus56-high-sonnet56-medium', 'executor', 70, 0.4857, 73],
    ],
  );
  for (const s of model.suites)
    for (const c of s.comparisons) {
      const owner = s.entries.find((e) => e.id === c.baseline);
      assert.equal(Boolean(c.baseline_batch), Boolean(owner?.batches), c.pair);
      assert.ok(!c.notes.some((n) => n.includes('also matching, not used')), c.pair);
      // The pilot keeps its own Astra baseline. The screen and confirmation use the five fresh trials.
      if (['astra63-solo', 'base-pi-astra63-high'].includes(c.baseline_arm))
        assert.equal(c.baseline_arm, c.pair_arm.startsWith('astra63-') ? 'astra63-solo' : 'base-pi-astra63-high');
      if (!c.baseline_batch) continue;
      assert.deepEqual(c.baseline_batch, {
        arm: c.baseline_arm,
        runs: batchesOf(owner).find((b) => b.configuration.arm === c.baseline_arm).rows.length,
        entry_runs: owner.rows.length,
      });
      assert.ok(
        c.notes.some((n) =>
          n.startsWith(
            `baseline: only the ${c.baseline_batch.runs} runs of ${c.baseline_arm}, of the entry's ${owner.rows.length}, from `,
          ),
        ),
        c.pair,
      );
    }
});

test('the identity ignores the arm name, its prose and the version and wording of the prompts, and nothing else', () => {
  const role = (model, thinking) => ({ provider: 'p', model, thinking, thinking_source: 'anywhere' });
  const c = {
    scaffold: 'pi-plan-execute',
    harness: 'pi',
    mode: 'pair',
    planner: role('big', 'high'),
    executor: role('small', 'medium'),
    bash_guard: 'allowlist',
    bash_guard_observed: ['allowlist'],
    prompt_version: 2,
  };
  const def = { id: 'a', harness: 'pi', protocol: true, activation: { text: 'on' } };
  const row = (sha, env = 2) => ({
    variant: { planner_prompt: { sha256: sha }, executor_prompt: { sha256: 'x' }, env_version: env },
  });
  const of = (cc = {}, dd = {}, rows = [row('s')]) =>
    configurationIdentity({ ...c, ...cc }, { def: { ...def, ...dd }, rows });
  assert.equal(of({ arm: 'b', key: 'b' }, { id: 'b', note: 'a copy', setup: 'prose' }), of());
  assert.equal(of({}, { activation: { text: 'on', note: 'prose' }, skill_note: 'prose' }), of());
  assert.equal(of({}, {}, [row('s'), row('s')]), of());
  for (const [what, other] of Object.entries({
    scaffold: of({ scaffold: 'pi' }),
    planner: of({ planner: role('big', 'low') }),
    executor: of({ executor: role('other', 'medium') }),
    scout: of({ scout: { model: 'tiny' } }),
    session: of({ session: { kind: 'vague', user: 'direct' } }),
    guard: of({ bash_guard: 'off' }),
    activation: of({}, { activation: { text: 'off' } }),
    extension: of({}, { extension: { reviewEvery: 5 } }),
    'own prompt': of({}, { extension: { plannerPromptPath: 'own.md' } }),
    environment: of({}, {}, [row('s', 1)]),
  }))
    assert.notEqual(other, of(), what);
  assert.equal(of({ prompt_version: 3 }), of(), 'the prompt version does not separate arms');
  const reviews = ['never', 'stuck', 'final'].map((review) => of({ review }, { extension: { review } }));
  assert.equal(new Set(reviews).size, 3, 'arms with different review settings never pool');
  assert.equal(of({}, {}, [row('t')]), of(), 'the flag of the pooled entry states the wording instead');
});

// --- README.md: a generated block inside a hand-written file ------------------

const readme = readFileSync(join(BENCH_ROOT, 'README.md'), 'utf8');

test('splicing replaces only the block, is idempotent, and refuses a README without exactly one pair of markers', () => {
  const doc = `before\n${README_START}\nold\n${README_END}\nafter\n`;
  const once = spliceReadme(doc, 'new text\n');
  assert.equal(once, `before\n${README_START}\n\nnew text\n\n${README_END}\nafter\n`);
  assert.equal(spliceReadme(once, 'new text\n'), once);
  assert.throws(() => spliceReadme('no markers', 'x'), /once each/);
  assert.throws(() => spliceReadme(`${doc}${doc}`, 'x'), /once each/);
  assert.throws(() => spliceReadme(`${README_END}\n${README_START}\n`, 'x'), /before the start/);
});

test('the README block gives the answer, every ranked configuration of the main suite and the pairs behind the average', () => {
  const main = model.suites.find((s) => s.suite.id === README_SUITE);
  const block = readmeBlock(model);
  for (const e of main.groups[0].ranked) assert.ok(block.includes(`(${e.dir}/README.md)`), e.id);
  for (const e of main.groups[0].partial)
    assert.ok(!block.includes(e.dir), `${e.id} is partial coverage and stays out of the README`);
  const a = answer(headline(model));
  assert.ok(block.startsWith(`**${a.verdict} ${a.text}**`));
  assert.ok(block.includes(`(${a.report})`) && block.includes(a.average));
  assert.ok(block.toLowerCase().includes(a.basis.toLowerCase()));
  const table = block.slice(block.indexOf('### Pairs versus their better model'));
  for (const c of headlineComparisons(model)) assert.ok(table.includes(`/${c.pair}/README.md)`), c.pair);
  assert.equal(table.split('\n').filter((l) => /^\| swe/.test(l)).length, headlineComparisons(model).length);
  assert.match(
    block,
    /\[all comparisons and partial results\]\(docs\/leaderboard\.md#pair-versus-each-model-alone\)\.\n$/,
  );
  const prose = block.split('\n').filter((line) => !line.startsWith('|'));
  assert.ok(prose.length < 20, 'the README stays short as the tables grow');
});

test('no generated file calls a single model a planner or an executor', () => {
  for (const [path, text] of files) assert.doesNotMatch(text, /(planner|executor) alone/i, path);
});

test("a comparison counts the judges' rankings of any batch of its baseline's configuration, and says so", () => {
  const noted = (c) => c.notes.filter((n) => /^judged \(.*another batch of its configuration$/.test(n));
  const all = model.suites.flatMap((s) => s.comparisons).filter((c) => c.baseline);
  const [c] = all.filter(
    (x) =>
      x.suite === 'swe-rebench' &&
      x.pair_arm === 'ext-pi-fable-medium-sonnet56-medium-scr' &&
      x.baseline_role === 'planner',
  );
  // The plan names a batch whose patches we do not hold: the judges saw the configuration's other batch.
  assert.equal(c.baseline_batch.arm, 'base-pi-fable-medium-r2');
  assert.deepEqual([c.judged[0].unit, c.judged[0].sets], ['swe-rebench-fable-sonnet56', 18]);
  assert.deepEqual(noted(c), [
    "judged (swe-rebench-fable-sonnet56): in 18 of 18 sets the baseline's patch is from another batch of its configuration",
  ]);
  assert.equal(all.filter((x) => noted(x).length).length, 3);
});

test('no comparison publishes an interval of zero width, and one without spread is marked as identical only when it is', () => {
  let identical = 0;
  for (const c of model.suites.flatMap((s) => s.comparisons).filter((x) => x.baseline)) {
    for (const d of [c.resolved_rate, c.cost_usd, ...c.judged, ...c.judged.map((u) => u.preference)]) {
      if (d.ci95) assert.ok(d.ci95[1] > d.ci95[0], `${c.pair} vs ${c.baseline}: ${JSON.stringify(d)}`);
    }
    if (c.resolved_rate.identical_on_every_task) {
      identical++;
      assert.equal(c.resolved_rate.diff, 0);
      assert.ok(!c.resolved_rate.excludes_zero);
    }
  }
  assert.ok(identical > 0);
});

test('every entry ran in Pi, except the Antigravity ones, which only the varying subset lists', () => {
  const other = [];
  for (const s of model.suites)
    for (const e of s.entries) {
      if (e.configuration.scaffold === 'antigravity') {
        other.push([
          s.suite.id,
          e.configuration.arm,
          e.ranked,
          e.compareOnly,
          e.stats.resolved_runs,
          e.stats.runs,
          e.configuration.mismatches,
        ]);
        continue;
      }
      assert.ok(['pi', 'pi-plan-execute'].includes(e.configuration.scaffold), e.dir);
      assert.ok(
        e.rows.every((r) => r.runner.harness === 'pi'),
        e.dir,
      );
    }
  assert.deepEqual(
    other.sort((a, b) => a.slice(0, 2).join().localeCompare(b.slice(0, 2).join(), 'en')),
    [
      ['swe-rebench-hard17', 'ref-agy-high', false, true, 2, 17, []],
      ['swe-rebench-hard17', 'ref-agy-neon', false, true, 2, 17, []],
      ['swe-rebench-hard17', 'ref-agy-neon-medium', false, true, 1, 7, []],
      ['swe-rebench-varying14', 'ref-agy-high', false, false, 6, 14, []],
      ['swe-rebench-varying14', 'ref-agy-neon', false, false, 7, 14, []],
      ['swe-rebench-varying14', 'ref-agy-neon-medium', false, false, 8, 14, []],
      ['swe-rebench', 'ref-agy-high', false, true, 27, 44, []],
      ['swe-rebench', 'ref-agy-neon', false, true, 28, 44, []],
      ['swebench-pro-hard51', 'ref-agy-high', false, true, 7, 7, []],
      ['swebench-pro-hard51', 'ref-agy-neon', false, true, 6, 6, []],
    ],
  );
});

test("Antigravity's orchestrator has no thinking level and is compared with Neon at high, and the comparison says we chose that", () => {
  const found = model.suites.flatMap((s) => s.comparisons).filter((c) => c.chosen_for && c.baseline);
  assert.deepEqual(
    found.map((c) => [c.suite, c.pair_arm, c.baseline_arm, c.common_tasks, c.better_model]),
    [
      ['swe-rebench', 'ref-agy-high', 'ref-agy-neon', 44, null],
      ['swe-rebench-hard17', 'ref-agy-high', 'ref-agy-neon', 17, null],
      ['swe-rebench-varying14', 'ref-agy-high', 'ref-agy-neon', 14, null],
      ['swebench-pro-hard51', 'ref-agy-high', 'ref-agy-neon', 6, null],
    ],
  );
  for (const c of found) {
    assert.ok(c.notes.some((n) => n.startsWith('baseline chosen by us: gemini-4-neon at high ')));
    const pair = model.suites.find((s) => s.suite.id === c.suite).entries.find((e) => e.id === c.pair);
    assert.equal(pair.configuration.planner.thinking, null);
  }
});

test('both sides of a comparison ran in one program, and outside Pi in the same version; the headline counts Pi only', () => {
  let other = 0;
  for (const s of model.suites)
    for (const c of s.comparisons.filter((x) => x.baseline)) {
      const [pair, single] = [c.pair, c.baseline].map((id) => s.entries.find((e) => e.id === id));
      const programs = (e) => [...new Set(e.rows.map(programOf))];
      assert.deepEqual(programs(pair), programs(single), c.pair);
      if (programs(pair)[0] === 'pi') continue;
      other++;
      const versions = (e) => [...new Set(e.rows.map((r) => r.versions.antigravity))];
      assert.equal(versions(pair).length, 1);
      assert.deepEqual(versions(pair), versions(single), c.pair);
      assert.equal(isHeadline(c), false);
    }
  assert.equal(other, 4);
});

test('the leaderboard lists every task set that another set is said to be within', () => {
  let named = 0;
  for (const section of files.get('docs/leaderboard.md').split(/^## /m)) {
    const listed = new Set([...section.matchAll(/^- Set ([A-Z]):/gm)].map((m) => m[1]));
    for (const [, label] of section.matchAll(/all within set ([A-Z])/g)) {
      named++;
      assert.ok(listed.has(label), `${section.split('\n')[0]}: set ${label}`);
    }
  }
  assert.ok(named > 0);
});

test('a run of every task in another program is not ranked', () => {
  const member = (id, scaffold) => ({
    id,
    configuration: { scaffold },
    perTask: [{ task: 'a' }],
    stats: { resolved_rate_tasks: { value: 1 } },
    flags: [],
  });
  const [pi, other] = [member('pi', 'pi'), member('other', 'antigravity')];
  rankGroup({ id: 'x', tasks: new Set(['a']), members: [other, pi] });
  assert.deepEqual([pi.ranked, pi.rank, other.ranked, other.compareOnly], [true, 1, false, true]);
});

test('every pair that ran a whole task set has baselines that did too, so the headline leaves none out', () => {
  const partial = model.suites
    .flatMap((s) => s.comparisons)
    .filter((c) => c.pair_ranked && c.baseline && !c.baseline_ranked);
  assert.deepEqual(
    partial.map((c) => [c.suite, c.pair_arm, c.baseline_arm, c.baseline_coverage]),
    [],
  );
});

test('docs/leaderboard.md carries every comparison and the counts of the ones the README leaves out', () => {
  const doc = renderAll(model).get('docs/leaderboard.md');
  const all = model.suites.flatMap((s) => s.comparisons);
  const partial = all.filter((c) => !c.pair_ranked || (c.baseline && !c.baseline_ranked)).length;
  const posthoc = model.suites.filter((s) => s.suite.posthoc).flatMap((s) => s.comparisons).length;
  const unranked = model.suites.filter((s) => s.suite.unranked).flatMap((s) => s.comparisons).length;
  assert.ok(doc.includes(`| Partial | ${partial - posthoc - unranked} |`));
  assert.ok(doc.includes(`| Suites without ranks | ${unranked} |`));
  assert.ok(doc.includes(`| Post-hoc subsets | ${posthoc} |`));
  const section = doc.slice(doc.indexOf('## Pair versus each model alone'), doc.indexOf('## Not in the leaderboard'));
  assert.equal(section.split('\n').filter((l) => /^\| [a-z0-9-]+ \| [a-z0-9-]+: \[/.test(l)).length, all.length);
});

test('the README names every suite with its task count', () => {
  for (const s of model.suites.filter((x) => !x.suite.posthoc)) {
    const row = readme.split('\n').find((l) => l.startsWith(`| \`${s.suite.id}\` |`));
    assert.ok(row, `README table row for ${s.suite.id}`);
    assert.equal(row.split('|')[3].trim(), String(s.info.tasks_in_suite), s.suite.id);
  }
});

test('a pair whose model alone matches two batches takes the one from its own planned run, or the one outside any', () => {
  const e = (id, arm) => ({ id, configuration: { arm } });
  const old = e('old', 'base-pi');
  const planned = e('planned', 'base-pi-r2');
  assert.deepEqual(pickBaseline(e('p', 'ext-pi-fable-medium-opus-high-r2'), [old, planned]), {
    found: [planned],
    passedOver: [old],
  });
  assert.deepEqual(pickBaseline(e('p', 'ext-pi'), [old, planned]), { found: [old], passedOver: [planned] });
  assert.deepEqual(pickBaseline(e('p', 'ext-pi'), [planned]), { found: [planned], passedOver: [] });
  // Two matches and none from the pair's side: still ambiguous, and compare() refuses it.
  assert.equal(pickBaseline(e('p', 'ext-pi'), [planned, e('planned-too', 'base-pi-fable-medium-r2')]).found.length, 2);
  // A planned pair with several matches and none from its own plan: none is used, as before its plan's baseline arm has run.
  const other26 = e('issue-26', 'base-pi-opus56-high');
  const grid = e('grid', 'base-pi-opus56-high-g');
  const own = e('own', 'base-pi-opus56-high-r2');
  const leo = e('p', 'ext-pi-opus56-high-sonnet56-medium');
  assert.deepEqual(pickBaseline(leo, [other26, grid]), { found: [], passedOver: [other26, grid] });
  assert.deepEqual(pickBaseline(leo, [other26, grid, own]), { found: [own], passedOver: [other26, grid] });
  assert.deepEqual(pickBaseline(e('p', 'ext-pi-opus56-high-sonnet56-medium-g'), [other26, grid, own]), {
    found: [grid],
    passedOver: [other26, own],
  });
});

test('issue #51 uses the specified earlier batches even when another plan matches', () => {
  const pair = { configuration: { arm: 'ext-pi-fable-medium-opus56-high' } };
  const suite = model.suites.find((s) => s.suite.id === 'swe-rebench');
  const singles = suite.entries.flatMap(batchesOf).filter((b) => b.configuration.mode === 'single');
  for (const [role, arm, modelName, thinking] of [
    ['executor', 'base-pi-opus56-high', 'claude-opus-5-6', 'high'],
    ['planner', 'base-pi-fable-medium-r2', 'claude-fable-5-2', 'medium'],
  ]) {
    const matched = singles.filter(
      ({ configuration: { planner } }) => planner.model === modelName && planner.thinking === thinking,
    );
    const selected = pickBaseline(pair, matched, role);
    assert.deepEqual(
      selected.found.map((b) => b.configuration.arm),
      [arm],
    );
    if (role === 'executor') {
      assert.equal(selected.found[0].rows.length, 220);
      assert.ok(selected.passedOver.length);
    }
    assert.deepEqual(pickBaseline(pair, selected.passedOver, role).found, []);
  }
});

test('harness commits are read from both record layouts: versions.repo and versions.harness', () => {
  const combined = { versions: { repo: { commit: 'a', dirty: true }, pi: '1.7.0' } };
  const split = {
    versions: {
      harness: { repo: 'orchestrator-bench', commit: 'b', dirty: false },
      extension: { repo: 'pi-orchestrator-mode', commit: 'e', dirty: false },
      pi: '1.7.0',
    },
  };
  const v = harnessVersions([combined, split, split, {}]);
  assert.equal(v.noVersions, 1);
  assert.equal(v.dirty, 1);
  assert.deepEqual(v.repoCommits, [
    { commit: 'a', runs: 1, dirty_runs: 1 },
    { commit: 'b', runs: 2, dirty_runs: 0 },
  ]);
  assert.equal(v.split.length, 2);
  assert.deepEqual(v.extensionCommits, [{ commit: 'e', runs: 2, dirty_runs: 0 }]);
});

test('a task missing from every SWE-rebench record still counts toward coverage', () => {
  const tasks = JSON.parse(readFileSync(join(BENCH_ROOT, 'tasks/sets/swe-rebench.json'), 'utf8')).tasks;
  const perTask = tasks.slice(1).map((task) => ({ task }));
  const entry = { id: 'partial', configuration: { scaffold: 'pi' }, perTask, flags: [] };
  const [group] = taskGroups({ id: 'swe-rebench' }, { tasks_in_suite: tasks.length }, perTask, [entry]);
  rankGroup(group);
  assert.equal(entry.coverage.text, '43/44');
  assert.equal(entry.ranked, false);
});

test('cleanup only selects stale generated files, preserving handwritten files', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'leaderboard-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = model.suites[0].entries[0].dir;
  mkdirSync(join(root, dir, 'results'), { recursive: true });
  const generated = ['README.md', 'metadata.yaml', 'results/results.json'].map((name) => dir + '/' + name);
  for (const path of generated) writeFileSync(join(root, path), files.get(path));
  writeFileSync(join(root, dir, 'notes.md'), 'Keep my notes');
  assert.deepEqual(compareTree(new Map(), root).stale, generated);
  for (const path of generated) writeFileSync(join(root, path), 'Handwritten draft');
  assert.deepEqual(compareTree(new Map(), root).stale, []);
});

test('a task judged in several sets counts once in a comparison', () => {
  const by = perTask(
    new Map([
      ['a1', 1],
      ['a2', 0],
      ['b1', 1],
    ]),
    new Map([
      ['a1', 'a'],
      ['a2', 'a'],
      ['b1', 'b'],
    ]),
  );
  assert.deepEqual(
    [...by],
    [
      ['a', 0.5],
      ['b', 1],
    ],
  );
  const judged = model.suites
    .flatMap((s) => s.comparisons)
    .filter((c) => c.baseline)
    .flatMap((c) => c.judged.map((u) => ({ ...u, common: c.common_tasks })));
  for (const u of judged) assert.ok(u.tasks <= u.sets && u.tasks <= u.common, JSON.stringify(u));
  // The long panel judged each task once per trial; the others judged each task once.
  for (const u of judged) assert.equal(u.tasks < u.sets, u.unit.startsWith('long-vague-session/'), u.unit);
});
