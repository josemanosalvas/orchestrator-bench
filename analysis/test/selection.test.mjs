// The selection rule (analysis/lib/selection.mjs) against the published records.
// "The report" below is docs/reports/2026-12-07-larger-tasks/README.md, and the fixture
// counts are those of docs/reports/2026-11-29-fixture-study/README.md. The rule counts the first
// real attempt under a run id, where the report counted the last (records/SELECTION.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import {
  CHANGING24_FILE,
  HARD51_MIX,
  COMPARED_PROGRAMS,
  PLANNED_RUNS,
  RANKED_ENTRY,
  REBENCH_HARD17,
  REBENCH_VARYING14,
  chooseRow,
  configKeyOf,
  fixedAtOf,
  isEmptyPatch,
  isInfrastructureFailure,
  chooseRows,
  isPlanned,
  isResolved,
  isTimeout,
  planOf,
  plannedTrials,
  posthocSubset,
  programOf,
  ownedBySubset,
  readRows,
  selectSuite,
  suiteById,
  taskOf,
} from '../lib/selection.mjs';
import { loadJudging, judgedSummary } from '../lib/judged.mjs';
import { reportRoundedCost } from '../lib/stats.mjs';

const tally = (suite, rows) => `${rows.filter((r) => isResolved(suite, r)).length}/${rows.length}`;

/** A suite with the rows of every program: the dated reports count Claude Code and Antigravity runs that the leaderboard leaves out. */
const everyProgram = (id) => {
  const suite = suiteById(id);
  return { ...suite, include: id === 'swebench-pro-hard51' ? (r) => r.hard51 === true : () => true };
};

// ext-pi was 150/152 in the report: under last-row-wins, a rerun of sbp-h51-tutanota-f373ac38-ext-pi-r3
// (resolved) replaced its first real attempt (an empty patch after model calls). The first attempt counts now.
test('HARD-51 resolved, of valid runs: 145/150, 149/152, 48/51, 113/153', () => {
  const { suite, counted, voided } = selectSuite('swebench-pro-hard51');
  const by = (arm) => counted.filter((r) => r.arm === arm);
  assert.equal(tally(suite, by('base-pi')), '145/150');
  assert.equal(tally(suite, by('ext-pi')), '149/152');
  assert.equal(tally(suite, by('ext-pi-opus-luna-max')), '48/51');
  assert.equal(tally(suite, by('base-pi-sonnet')), '113/153');
  assert.deepEqual(voided.map((r) => r.run_id).sort(), [
    'sbp-h51-ansible-d72025be-base-pi-luna-max-r1',
    'sbp-h51-ansible-de5858f4-ext-pi-terra-luna-max-r1',
    'sbp-h51-ansible-e9e60012-ext-pi-terra-luna-max-r1',
    'sbp-h51-navidrome-874b17b8-ext-pi-r2',
    'sbp-h51-openlibrary-53d376b1-base-pi-r2',
    'sbp-h51-openlibrary-53d376b1-base-pi-r3',
    'sbp-h51-openlibrary-6e889f4a-base-pi-r2',
  ]);
});

test('the five OpenAI-only configurations of issue #41 have one valid run on each of the 51 tasks', () => {
  const { suite, counted } = selectSuite('swebench-pro-hard51');
  const arms = ['base-pi-sol', 'ext-pi-sol-luna-max', 'base-pi-terra', 'base-pi-luna-max', 'ext-pi-terra-luna-max'];
  const by = (arm) => counted.filter((r) => r.arm === arm);
  assert.deepEqual(
    arms.map((a) => [tally(suite, by(a)), new Set(by(a).map(taskOf)).size]),
    [
      ['46/51', 51],
      ['44/51', 51],
      ['43/51', 51],
      ['42/51', 51],
      ['41/51', 51],
    ],
  );
});

// The report gave $0.67 and $0.71 for base-pi and ext-pi; with the first real attempts of the six rerun
// run ids counted instead of their reruns, the same rounding rule gives $0.66 and $0.70.
test("HARD-51 cost: the report's per-rep rounded means, under the current rule, give $0.66, $0.70, $0.73, $0.10", () => {
  const { counted } = selectSuite('swebench-pro-hard51');
  const cost = (arm) => reportRoundedCost(counted.filter((r) => r.arm === arm));
  assert.deepEqual(['base-pi', 'ext-pi', 'ext-pi-opus-luna-max', 'base-pi-sonnet'].map(cost), [0.66, 0.7, 0.73, 0.1]);
});

test('HARD-51 judged: 7.88, 6.93, 7.49, 4.47 on 44, 44, 35, 44 sets of the hard51 council', () => {
  const { counted, judgeable } = selectSuite('swebench-pro-hard51');
  const units = loadJudging();
  const got = ['base-pi', 'ext-pi', 'ext-pi-opus-luna-max', 'base-pi-sonnet'].map((arm) => {
    const u = judgedSummary(
      units,
      new Set(counted.filter((r) => r.arm === arm && judgeable.has(r.run_id)).map((r) => r.run_id)),
    ).units.find((x) => x.unit === 'swebench-pro-hard51');
    return [Math.round(u.mean * 100) / 100, u.sets];
  });
  assert.deepEqual(got, [
    [7.88, 44],
    [6.93, 44],
    [7.49, 35],
    [4.47, 44],
  ]);
});

test('SWE-rebench counts first runs only outside the planned run: 27/44, 23/44, 19/44; costs $0.54, $0.60, $0.06', () => {
  const { suite, counted: all, planned } = selectSuite('swe-rebench');
  const counted = all.filter((r) => !planned.includes(r));
  assert.ok(counted.every((r) => r.rep === 1));
  assert.deepEqual([...new Set(counted.map((r) => r.arm))].sort(), ['base-pi', 'base-pi-sonnet', 'ext-pi']);
  assert.equal(counted.length, 132);
  const r1 = (arm) => counted.filter((r) => r.arm === arm && r.rep === 1);
  assert.deepEqual(
    ['base-pi', 'ext-pi', 'base-pi-sonnet'].map((a) => tally(suite, r1(a))),
    ['27/44', '23/44', '19/44'],
  );
  const plain = (rs) => Math.round((rs.reduce((s, r) => s + r.usage.cost_usd_est, 0) / rs.length) * 100) / 100;
  assert.deepEqual(
    ['base-pi', 'ext-pi', 'base-pi-sonnet'].map((a) => plain(r1(a))),
    [0.54, 0.6, 0.06],
  );
});

test('SWE-rebench counts every planned trial of issue #2: 143/219, 142/218, 126/220, three runs void', () => {
  const { suite, planned, voided } = selectSuite('swe-rebench');
  const of = (arm) => planned.filter((r) => r.arm === arm);
  assert.deepEqual(
    PLANNED_RUNS[0].arms.map((a) => tally(suite, of(a))),
    ['143/219', '142/218', '126/220'],
  );
  for (const a of PLANNED_RUNS[0].arms) assert.equal(new Set(of(a).map(taskOf)).size, 44, a);
  assert.deepEqual(
    voided
      .filter((r) => PLANNED_RUNS[0].arms.includes(r.arm))
      .map((r) => [r.run_id, r.void])
      .sort(),
    [
      'sbp-reb-azure-search-openai-demo-3025-base-pi-fable-medium-r2-r3',
      'sbp-reb-azure-search-openai-demo-3025-ext-pi-fable-medium-opus-high-r2-r3',
      'sbp-reb-hermes-webui-1818-base-pi-fable-medium-r2-r2',
    ].map((id) => [id, 'ended on a provider limit']),
  );
});

test('the Astra screen keeps all attempts in the records and yields three rows to #83', () => {
  const screen = planOf('sc63-astra');
  const { rows, planned, voided, rerunRows, heldOut } = selectSuite('swe-rebench');
  const fromScreen = (r) => screen.arms.includes(r.arm);
  const published = readRows('docs/reports/2026-12-25-astra-6-3-screen/results.jsonl');
  assert.deepEqual(
    rows.filter(fromScreen).map(({ provenance, ...r }) => r),
    published,
  );
  assert.equal(published.length, 492);
  assert.equal(rerunRows.filter((x) => fromScreen(x.row) && x.kind === 'infrastructure').length, 6);
  assert.equal(voided.filter(fromScreen).length, 2);
  assert.equal(heldOut.length, 132);
  assert.ok(heldOut.every((r) => r.arm in screen.confirmation));
  assert.ok(!planned.some((r) => r.arm in screen.confirmation));
  const runs = [...planned.filter(fromScreen), ...heldOut];
  assert.equal(runs.length, 484);
  assert.equal(screen.arms.length, 11);
  for (const arm of screen.arms) assert.equal(new Set(runs.filter((r) => r.arm === arm).map(taskOf)).size, 44);
});

test('the OpenAI shortlist counts 339 of 340 scheduled trials, including seven provider failures', () => {
  const { suite, planned, voided } = selectSuite('swe-rebench');
  const plan = planOf('mix-sol-low');
  const inPlan = (r) => plan.arms.includes(r.arm);
  const runs = planned.filter(inPlan);
  const excluded = voided.filter(inPlan);
  assert.deepEqual(excluded.map((r) => r.run_id), ['sbp-reb-lsdb-1349-mix-luna-low-luna-high-r1']);
  assert.equal(tally(suite, runs), '159/339');
  assert.equal(tally(suite, runs.filter((r) => r.runner.ended_on === 'provider-error')), '0/7');
  const schedule = readFileSync(join(BENCH_ROOT, 'docs/reports/2026-12-26-openai-shortlist/order.tsv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [trial, task, , arm, id] = line.split('\t');
      return [id, task, arm, Number(trial)];
    });
  assert.deepEqual(
    [...runs, ...excluded].map((r) => [r.run_id, r.task, r.arm, r.rep]).sort(),
    schedule.sort(),
  );
});

test('#83 covers all 660 slots, including one void and two graded timeouts', () => {
  const { suite, planned, voided } = selectSuite('swe-rebench');
  const { arms } = planOf('base-pi-astra63-high');
  const runs = planned.filter((r) => arms.includes(r.arm));
  const excluded = voided.filter((r) => arms.includes(r.arm));
  assert.deepEqual(
    excluded.map((r) => r.run_id),
    ['sbp-reb-spack-52244-ext-pi-astra63-high-sol62-high-r3'],
  );
  assert.equal(new Set([...runs, ...excluded].map((r) => [r.arm, r.task, r.rep].join('/'))).size, 660);
  assert.deepEqual(
    arms.map((arm) =>
      tally(
        suite,
        runs.filter((r) => r.arm === arm),
      ),
    ),
    ['133/220', '127/219', '125/220'],
  );
  assert.equal(tally(suite, runs.filter(isTimeout)), '1/2');
});

test('a confirmation replaces its screen only after every scheduled attempt, including voids', (t) => {
  const suite = suiteById('swe-rebench');
  const screen = planOf('sc63-astra');
  const plan = planOf('base-pi-astra63-high');
  const tasks = JSON.parse(readFileSync(join(BENCH_ROOT, suite.tasksFile), 'utf8')).tasks;
  const rows = (p) =>
    p.arms.flatMap((arm) =>
      tasks.flatMap((task) =>
        Array.from({ length: p.trials }, (_, i) => ({
          run_id: [arm, task, i].join('/'),
          arm,
          task,
          rep: i + 1,
          started_at: '2026-12-26T00:00:00Z',
          runner: { harness: 'pi' },
          usage: { cost_usd_est: 1 },
        })),
      ),
    );
  const first = rows(screen);
  const fresh = rows(plan);
  const root = mkdtempSync(join(tmpdir(), 'confirmation-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const select = (records, trials) => {
    writeFileSync(join(root, records), [...first, ...trials].map((r) => JSON.stringify(r)).join('\n'));
    return selectSuite({ ...suite, records }, { root });
  };
  const incomplete = [...fresh.slice(1), { ...fresh[1], run_id: 'duplicate' }];
  assert.deepEqual(select('partial.jsonl', incomplete).counted, first);
  const oneVoid = [{ ...fresh[0], void: 'read evaluation internals' }, ...fresh.slice(1)];
  const completed = select('void.jsonl', oneVoid);
  assert.deepEqual(completed.voided, [oneVoid[0]]);
  assert.deepEqual(
    completed.counted.filter((r) => plan.arms.includes(r.arm)),
    fresh.slice(1),
  );
  assert.throws(() => select('duplicate.jsonl', [...oneVoid, incomplete.at(-1)]), /unexpected confirmation trials/);
  const { counted, heldOut } = select('complete.jsonl', fresh);
  assert.deepEqual(
    heldOut,
    first.filter((r) => r.arm in screen.confirmation),
  );
  assert.equal(heldOut.length, 132);
  assert.deepEqual(counted, [...first.filter((r) => !(r.arm in screen.confirmation)), ...fresh]);
  assert.equal(counted.filter((r) => plan.arms.includes(r.arm)).length, 660);
});

/** The runs of the planner prompt study, made on December 19 to 21. */
const inPromptStudy = (r) => /\/prompt-study\//.test(r.provenance.source);
/** The attempts of the Astra pilot, made on December 11 and 12. */
const inAstraPilot = (r) => /\/astra-pilot\//.test(r.provenance.source);
const inMixScreens = (r) => /\/mix-screens\//.test(r.provenance.source);

test('the post-hoc subset: Fable rows as in the report, the later runs of Opus and the pair, no Sonnet row', () => {
  const { suite, counted: all, outcomeDependent } = selectSuite('swe-rebench-hard17');
  const counted = all.filter((r) => !inPromptStudy(r));
  assert.ok(!counted.some((r) => r.arm === 'base-pi-sonnet'));
  assert.ok(!counted.some((r) => REBENCH_HARD17.selectedBy.includes(r.arm) && r.rep === 1));
  assert.equal(outcomeDependent.filter((x) => x.reason === 'chose-subset').length, 51);
  const perRep = (arm) =>
    [...new Set(counted.filter((r) => r.arm === arm).map((r) => r.rep))]
      .sort()
      .map((k) => counted.filter((r) => r.arm === arm && r.rep === k && isResolved(suite, r)).length);
  assert.deepEqual(perRep('ext-pi-fable-medium-sonnet-high'), [4, 3]);
  assert.deepEqual(perRep('ext-pi-fable-medium-opus-high'), [4]);
  assert.deepEqual(perRep('base-pi-fable-low'), [3]);
  assert.deepEqual(perRep('base-pi-fable-medium'), [1, 2]);
  assert.equal(counted.filter((r) => r.arm === 'ext-pi' && r.rep === 2 && isResolved(suite, r)).length, 2);
  assert.equal(counted.filter((r) => r.arm === 'base-pi' && r.rep === 2 && isResolved(suite, r)).length, 1);
  assert.equal(
    tally(
      suite,
      counted.filter((r) => r.arm === 'base-pi-fable'),
    ),
    '3/16',
  );
  assert.equal(
    tally(
      suite,
      counted.filter((r) => r.arm === 'ext-pi-fable-sonnet-high'),
    ),
    '2/13',
  );
});

test('the default-prompt runs of the planner prompt study count once per task, and their second trial only on the hard subset', () => {
  const of = (id) => {
    const s = selectSuite(id);
    return (arm, rep) =>
      tally(
        s.suite,
        s.counted.filter((r) => inPromptStudy(r) && r.arm === arm && r.rep === rep),
      );
  };
  const [full, hard] = ['swe-rebench', 'swe-rebench-hard17'].map(of);
  const arms = ['ext-pi-fable-medium-sonnet-high', 'ext-pi-fable-medium-opus-high', 'base-pi-fable-medium', 'ext-pi'];
  assert.deepEqual(
    arms.map((a) => [full(a, 1), full(a, 2), hard(a, 1), hard(a, 2)]),
    [
      ['29/44', '0/0', '3/17', '1/2'],
      ['9/12', '0/0', '0/2', '0/2'],
      ['20/32', '0/0', '4/15', '0/0'],
      ['14/32', '0/0', '1/15', '0/0'],
    ],
  );
  const later = selectSuite('swe-rebench').outcomeDependent.filter((x) => inPromptStudy(x.row));
  assert.deepEqual([later.length, later.every((x) => x.row.rep === 2)], [24, true]);
});

test('the Astra pilot counts one run per arm on 12 tasks, its aborted attempts are void, and later runs of its arms stay out', () => {
  const { suite, counted, voided } = selectSuite('swe-rebench');
  const arms = ['astra63-opus', 'astra63-sol', 'astra63-sonnet', 'astra63-solo', 'astra62-sonnet', 'astra62-solo'];
  const of = (a) => counted.filter((r) => r.arm === a);
  assert.deepEqual(
    arms.map((a) => tally(suite, of(a))),
    ['10/12', '9/12', '9/12', '9/12', '8/12', '8/12'],
  );
  assert.ok(arms.every((a) => of(a).every(inAstraPilot) && new Set(of(a).map(taskOf)).size === 12));
  const cost = arms.flatMap(of).reduce((n, r) => n + r.usage.cost_usd_est, 0);
  assert.equal(cost.toFixed(2), '54.38', 'the cost in the report');
  const aborted = readRows('records/swe-rebench/results.jsonl').filter((r) => inAstraPilot(r) && r.void);
  assert.deepEqual([aborted.length, aborted.some((r) => r.resolved)], [57, false]);
  assert.equal(voided.filter(inAstraPilot).length, 7);
  const hard = selectSuite('swe-rebench-hard17').counted.filter(inAstraPilot);
  assert.deepEqual([hard.length, hard.some((r) => r.resolved)], [12, false]);
});

test('the hard subset counts Astra 6.3 on all 17 tasks, with both runs of the task queued twice', () => {
  const { suite, counted, voided, neverAttempted } = selectSuite('swe-rebench-hard17');
  const of = (arm) => counted.filter((r) => r.arm === arm);
  assert.deepEqual(
    ['astra63-sol', 'astra63-solo'].map((a) => [tally(suite, of(a)), new Set(of(a).map(taskOf)).size]),
    [
      ['5/20', 17],
      ['3/19', 17],
    ],
  );
  assert.equal(
    new Set(
      of('astra63-sol')
        .filter((r) => isResolved(suite, r))
        .map(taskOf),
    ).size,
    4,
  );
  assert.deepEqual(
    voided
      .map((r) => r.run_id)
      .filter((id) => id.startsWith('h17'))
      .sort(),
    ['h17a-p02', 'h17as-p04', 'h17as-p17'],
    'cut off by a provider limit',
  );
  assert.deepEqual(
    neverAttempted.filter((id) => id.startsWith('h17')).sort(),
    ['h17asb-p04', 'h17asb-p17', 'h17asc-p04'],
    'refused before any output',
  );
});

test('the post-hoc subsets were chosen as their files say', () => {
  const read = (rel) => new Set(JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8')).tasks);
  // SWE-rebench: the tasks none of the three configurations resolved on rep 1.
  const reb = selectSuite('swe-rebench');
  const choosing = reb.counted.filter(
    (r) =>
      !inPromptStudy(r) && REBENCH_HARD17.selectedBy.includes(configKeyOf(r)) && r.rep <= REBENCH_HARD17.definingRep,
  );
  const unresolved = new Set(
    choosing.map(taskOf).filter((t) => !choosing.some((r) => taskOf(r) === t && isResolved(reb.suite, r))),
  );
  assert.deepEqual([...unresolved].sort(), [...read(REBENCH_HARD17.tasksFile)].sort());
  // The varying subset: resolved at least once and failed at least once by the counted runs that chose it.
  const chose = reb.counted.filter(
    (r) => REBENCH_VARYING14.selectedBy.includes(configKeyOf(r)) && r.rep <= REBENCH_VARYING14.definingRep,
  );
  assert.deepEqual(REBENCH_VARYING14.selectedBy, PLANNED_RUNS[0].arms);
  const share = (t) => {
    const rs = chose.filter((r) => taskOf(r) === t);
    return rs.filter((r) => isResolved(reb.suite, r)).length / rs.length;
  };
  const tasks = [...new Set(chose.map(taskOf))];
  assert.deepEqual(
    [tasks.length, tasks.filter((t) => share(t) === 1).length, tasks.filter((t) => share(t) === 0).length],
    [44, 20, 10],
  );
  assert.deepEqual(
    tasks.filter((t) => share(t) > 0 && share(t) < 1).sort(),
    [...read(REBENCH_VARYING14.tasksFile)].sort(),
  );
  // Within the hard subset, Fable at high ran exactly where Fable at medium failed its first run.
  const sub = selectSuite('swe-rebench-hard17');
  for (const n of REBENCH_HARD17.nested) {
    const failed = sub.counted
      .filter((r) => !inPromptStudy(r) && r.arm === n.selectedBy && r.rep === n.rep && !isResolved(sub.suite, r))
      .map(taskOf)
      .sort();
    assert.deepEqual(
      sub.counted
        .filter((r) => r.arm === n.arm)
        .map(taskOf)
        .sort(),
      failed,
      n.arm,
    );
  }
  // HARD-51 mix: on each task, Opus alone at high resolved every run and Sonnet alone at medium failed at least one.
  const sbp = selectSuite('swebench-pro-hard51');
  for (const t of read(HARD51_MIX.tasksFile)) {
    const runs = (arm) => sbp.counted.filter((r) => r.arm === arm && taskOf(r) === t);
    assert.ok(runs('base-pi').length === 3 && runs('base-pi').every((r) => isResolved(sbp.suite, r)), t);
    assert.ok(
      runs('base-pi-sonnet').some((r) => !isResolved(sbp.suite, r)),
      t,
    );
    assert.ok(
      !sbp.counted.some(
        (r) => HARD51_MIX.selectedBy.includes(configKeyOf(r)) && taskOf(r) === t && r.started_at > '2026-12-06T12:00',
      ),
      'no later run of a choosing configuration',
    );
  }
});
test('SWE-rebench counts every planned trial of issue #26: 134/220, in the full suite and in both subsets', () => {
  const [arm] = PLANNED_RUNS.find((p) => p.id === 'swe-rebench-opus56').arms;
  const of = (rows) => rows.filter((r) => r.arm === arm);
  const reb = selectSuite('swe-rebench');
  assert.equal(tally(reb.suite, of(reb.planned)), '134/220');
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((k) =>
      tally(
        reb.suite,
        of(reb.planned).filter((r) => r.rep === k),
      ),
    ),
    ['26/44', '27/44', '27/44', '26/44', '28/44'],
  );
  for (const [id, want] of [
    ['swe-rebench-hard17', '11/85'],
    ['swe-rebench-varying14', '34/70'],
  ]) {
    const s = selectSuite(id);
    assert.equal(tally(s.suite, of(s.counted)), want, id);
  }
});

test('a program comes from the record, and an unknown one stops the build', () => {
  const run = (harness, provider) => ({ run_id: 'x', runner: { harness }, usage: { by_model_phase: [{ provider }] } });
  assert.deepEqual([run('pi', 'google'), run('t3', 'anthropic'), run('t3', 'google')].map(programOf), [
    'pi',
    'claude-code',
    'antigravity',
  ]);
  for (const r of [run('codex', 'openai-codex'), run('t3', 'openai'), {}])
    assert.throws(() => programOf(r), /unknown program/);
  assert.deepEqual(COMPARED_PROGRAMS, ['pi', 'antigravity']);
});

test('rule 1 on the records: re-grades, infrastructure failures and second real attempts', () => {
  const kinds = (id) => {
    const k = {};
    for (const x of selectSuite(everyProgram(id)).rerunRows) k[x.kind] = (k[x.kind] ?? 0) + 1;
    return k;
  };
  assert.deepEqual(kinds('swebench-pro-hard51'), { regrade: 734, infrastructure: 76, 'rerun-after-attempt': 7 });
  assert.deepEqual(kinds('long'), { regrade: 1 });
  assert.deepEqual(kinds('programbench'), { regrade: 2 });
  // Issue #2: 150 Fable cells the provider refused before any output, run again, and three records re-graded void. Three more are Astra runs, two are of issue #51 and six are the stalled sessions of issue #30. The Astra screen adds six and the Astra pilot 50.
  assert.deepEqual(kinds('swe-rebench'), { infrastructure: 217, regrade: 3 });
  for (const id of ['session', 'fixtures']) assert.deepEqual(kinds(id), {}, id);
  // A subset reports only what was set aside on its own tasks.
  for (const id of ['swe-rebench-hard17', 'swe-rebench-varying14']) {
    const { suite, rerunRows } = selectSuite(id);
    const { tasks } = JSON.parse(readFileSync(join(BENCH_ROOT, suite.posthoc.tasksFile), 'utf8'));
    assert.ok(rerunRows.length > 0, id);
    assert.deepEqual(
      rerunRows.map((x) => x.row.task).filter((t) => !tasks.includes(t)),
      [],
      id,
    );
  }
  const sbp = selectSuite(everyProgram('swebench-pro-hard51'));
  assert.deepEqual(
    sbp.rerunRows
      .filter((x) => x.kind === 'rerun-after-attempt')
      .map((x) => x.row.run_id)
      .sort(),
    [
      'sbp-h51-ansible-40ade1f8-ref-agy-high-r1',
      'sbp-h51-element-web-5dfde12c-base-pi-r3',
      'sbp-h51-qutebrowser-3e21c821-base-pi-r3',
      'sbp-h51-teleport-1316e672-ext-pi-r3',
      'sbp-h51-tutanota-f373ac38-ext-pi-r3',
      'sbp-h51-webclients-e65cc5f3-base-pi-r3',
      'sbp-h51-webclients-e65cc5f3-ext-pi-r3',
    ],
  );
  assert.ok(sbp.counted.every((r) => !isInfrastructureFailure(r)));
});

test('rule 3: timeouts and empty patches stay as counted runs; a timeout is graded on its patch, an empty patch never resolves', () => {
  const sbp = selectSuite('swebench-pro-hard51');
  const reb = selectSuite('swe-rebench');
  assert.equal(sbp.counted.filter(isTimeout).length, 6);
  // One first run, eight planned trials of issue #2, six of issue #26, 27 of issue #34, two of issue #51, 25 of issue #30, two of the planner prompt study and two of issue #83. A Fable run on the post-hoc subset, which is its own suite, also timed out.
  assert.deepEqual([reb.counted.filter(isTimeout).length, reb.planned.filter(isTimeout).length], [73, 72]);
  assert.deepEqual(
    selectSuite('swe-rebench-hard17')
      .counted.filter(isTimeout)
      .map((r) => r.run_id),
    [
      'sbp-reb-pygraphistry-1277-base-pi-fable-r1',
      'sbp-reb-pygraphistry-1277-base-pi-sonnet56-high-r1',
      'sbp-reb-pygraphistry-1277-base-pi-astra63-high-r1',
    ],
  );
  // Two in HARD-51: Luna's flipt-c1728053 run, and the first real attempt of tutanota-f373ac38 ext-pi r3 (rule 1).
  assert.equal(sbp.counted.filter(isEmptyPatch).length, 2);
  // One first run, two runs of the grid of issue #34, three of issue #30 and eleven of the OpenAI shortlist.
  assert.equal(reb.counted.filter(isEmptyPatch).length, 17);
  for (const s of [sbp, reb]) assert.ok(s.counted.filter(isEmptyPatch).every((r) => !isResolved(s.suite, r)));
  // All six HARD-51 timeouts and the SWE-rebench first-run timeout left a patch that passes. The
  // report counts them as resolved: forcing them unresolved would give base-pi 144/150
  // on HARD-51 and 26/44 on SWE-rebench, not the reported 145/150 and 27/44.
  assert.equal(sbp.counted.filter((r) => isTimeout(r) && isResolved(sbp.suite, r)).length, 6);
  assert.equal(reb.counted.filter((r) => isTimeout(r) && isResolved(reb.suite, r)).length, 58);
  assert.ok(sbp.counted.some((r) => r.arm === 'base-pi' && isTimeout(r) && isResolved(sbp.suite, r)));
  assert.ok(reb.counted.some((r) => r.arm === 'base-pi' && r.rep === 1 && isTimeout(r) && isResolved(reb.suite, r)));
});

test('long and session: every counted run resolved; the long regrade counts its last row', () => {
  const long = selectSuite(everyProgram('long'));
  const session = selectSuite(everyProgram('session'));
  assert.equal(tally(long.suite, long.counted), '126/126');
  assert.equal(long.rerunRows.length, 1);
  assert.equal(tally(session.suite, session.counted), '102/102');
  // The leaderboard counts the Pi runs of each.
  for (const id of ['long', 'session']) {
    const { suite, counted } = selectSuite(id);
    assert.equal(tally(suite, counted), '90/90', id);
  }
});

test('ProgramBench: the void dupl Sonnet -> Opus r1 is dropped and its r2 counts', () => {
  const pb = selectSuite('programbench');
  assert.deepEqual(
    pb.voided.map((r) => r.run_id),
    ['pb-dupl-ext-pi-sonnet-high-opus-xhigh-r1'],
  );
  assert.ok(pb.counted.some((r) => r.run_id === 'pb-dupl-ext-pi-sonnet-high-opus-xhigh-r2'));
});

test('fixtures: 60 counted runs, 2 void, 57 of 58 valid runs pass (fixture study)', () => {
  const fx = selectSuite(everyProgram('fixtures'));
  assert.equal(fx.counted.length + fx.voided.length, 60);
  assert.equal(fx.voided.length, 2);
  assert.equal(fx.superseded.length, 40);
  assert.equal(tally(fx.suite, fx.counted), '57/58');
});

test('rule 1 on synthetic rows: re-grades keep the attempt, an infrastructure failure is replaced, a second real attempt is set aside', () => {
  const row = (session, o) => ({
    run_id: 'a',
    started_at: session,
    ended_at: session,
    patch: { bytes: 10, sha256: 'p' },
    usage: { cost_usd_est: 1, by_model_phase: [{ output: 5 }] },
    ...o,
  });
  const infra = { patch: { bytes: 0, sha256: 'e' }, usage: { cost_usd_est: 0, by_model_phase: [{ output: 0 }] } };
  // infrastructure failure, then a real attempt graded twice, then a second real attempt
  const rows = [
    row('s0', { ...infra, resolved: false }),
    row('s1', { resolved: false }),
    row('s1', { resolved: true }),
    row('s2', { patch: { bytes: 9, sha256: 'q' }, resolved: false }),
  ];
  const c = chooseRow(rows);
  assert.equal(c.chosen, rows[2]);
  assert.deepEqual(
    c.setAside.map((x) => [rows.indexOf(x.row), x.kind]),
    [
      [0, 'infrastructure'],
      [1, 'regrade'],
      [3, 'rerun-after-attempt'],
    ],
  );
  assert.throws(
    () => chooseRow([row('s1', {}), row('s1', { patch: { bytes: 3, sha256: 'other' } })]),
    /different patches/,
  );
});

test('issue #30: only the six trial 3 timeouts during the stall yield to a replacement', () => {
  const stalled = {
    benchmark: { name: 'swe-rebench' },
    task: 'instance_schemathesis__schemathesis-3778',
    arm: 'base-pi-sonnet56-high',
    rep: 3,
    run_id: 'same-id',
    started_at: '2026-12-23T22:55:00Z',
    ended_at: '2026-12-24T01:10:00Z',
    runner: { exit: 'timeout' },
    patch: { bytes: 10, sha256: 'p' },
    usage: { cost_usd_est: 1, by_model_phase: [{ output: 5 }] },
    resolved: true,
  };
  for (const [task, arms] of [
    [
      '3778',
      [
        'base-pi-sonnet56-high',
        'base-pi-sonnet56-medium',
        'base-pi-opus56-high-r2',
        'ext-pi-opus56-high-sonnet56-high',
      ],
    ],
    ['3933', ['base-pi-sonnet56-high', 'base-pi-opus56-high-r2']],
  ]) {
    for (const arm of arms) {
      const first = { ...stalled, task: `instance_schemathesis__schemathesis-${task}`, arm };
      const retry = { ...first, started_at: '2026-12-25T00:00:00Z', ended_at: '2026-12-25T00:50:00Z', resolved: false };
      const later = { ...retry, ended_at: '2026-12-25T00:51:00Z', resolved: true };
      assert.equal(chooseRow([first]).chosen, null);
      assert.deepEqual(chooseRow([first, retry, later]), {
        chosen: retry,
        setAside: [
          { row: first, kind: 'infrastructure' },
          { row: later, kind: 'rerun-after-attempt' },
        ],
      });
    }
  }
  for (const change of [
    { benchmark: { name: 'swebench-pro' } },
    { rep: 4 },
    { task: 'instance_schemathesis__schemathesis-3933', arm: 'base-pi-sonnet56-medium' },
    { arm: 'ext-pi-opus56-high-sonnet56-medium' },
    { runner: { exit: 'done' } },
    { started_at: '2026-12-23T23:45:00Z', ended_at: '2026-12-24T00:35:00Z' },
    { started_at: '2026-12-24T22:55:00Z', ended_at: '2026-12-25T01:10:00Z' },
    { void: 'provider limit', rep: 2 },
  ]) {
    const ordinary = { ...stalled, ...change };
    assert.equal(chooseRow([ordinary]).chosen, ordinary);
  }
});

test('planned runs: every plan names defined arms', () => {
  const arms = new Set(
    [suiteById('swe-rebench').armsFile, 'harness/config/arms.json'].flatMap((f) =>
      JSON.parse(readFileSync(join(BENCH_ROOT, f), 'utf8')).arms.map((a) => a.id),
    ),
  );
  for (const p of PLANNED_RUNS) {
    suiteById(p.suite);
    for (const a of p.arms) assert.ok(arms.has(a), a);
    for (const a of p.arms) assert.equal(planOf(a), p);
  }
  assert.equal(planOf('base-pi'), null);
});

test("planned runs on synthetic rows: every planned trial counts in the full suite, on the post-hoc subset's tasks too; other later runs do not", () => {
  const [p] = PLANNED_RUNS;
  const hard = JSON.parse(readFileSync(join(BENCH_ROOT, REBENCH_HARD17.tasksFile), 'utf8')).tasks[0];
  const other = 'instance_example__not-in-the-subset-1';
  const row = (arm, task, rep, at) => ({
    run_id: `${arm}-${task}-r${rep}`,
    arm,
    task,
    rep,
    started_at: at,
    ended_at: at,
    resolved: rep % 2 === 1,
    void: null,
    patch: { bytes: 10, sha256: `${arm}${task}${rep}` },
    usage: { cost_usd_est: 1, by_model_phase: [{ output: 5 }] },
    runner: { harness: 'pi' },
  });
  const rows = [
    row('base-pi', hard, 1, '2026-12-01T00:00:00Z'),
    row('base-pi', other, 1, '2026-12-01T00:00:00Z'),
    row('base-pi', hard, 2, '2026-12-05T00:00:00Z'),
    row('base-pi', other, 2, '2026-12-05T00:00:00Z'),
  ];
  for (const task of [hard, other])
    for (let rep = 1; rep <= p.trials; rep++) rows.push(row('base-pi-r2', task, rep, '2026-12-09T00:00:00Z'));
  rows.push(row('base-pi-r2', other, p.trials + 1, '2026-12-09T00:00:00Z'));
  const voidTrial = { ...row('base-pi-fable-medium-r2', other, 1, '2026-12-09T00:00:00Z'), void: 'invalid setup' };
  rows.push(voidTrial);
  const root = mkdtempSync(join(tmpdir(), 'planned-'));
  mkdirSync(join(root, 'records'));
  writeFileSync(join(root, 'records', 'reb.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n'));
  const suite = { ...suiteById('swe-rebench'), records: 'records/reb.jsonl' };
  const sel = selectSuite(suite, { root });
  assert.deepEqual(
    sel.counted.map((r) => r.run_id),
    [
      `base-pi-${hard}-r1`,
      `base-pi-${other}-r1`,
      ...[hard, other].flatMap((t) => [1, 2, 3, 4, 5].map((k) => `base-pi-r2-${t}-r${k}`)),
    ],
  );
  assert.deepEqual(
    sel.voided.map((r) => r.run_id),
    [voidTrial.run_id],
  );
  assert.equal(sel.planned.length, 10);
  assert.deepEqual(
    sel.outcomeDependent.map((x) => [x.row.run_id, x.reason]),
    [
      [`base-pi-${hard}-r2`, 'on-subset'],
      [`base-pi-${other}-r2`, 'later-run'],
      [`base-pi-r2-${other}-r6`, 'later-run'],
    ],
  );
  // A row of a planned arm counts as planned only from the time the plan was fixed, and only in its suite.
  assert.equal(isPlanned(suite, row('base-pi-r2', other, 1, p.fixedAt)), false);
  assert.equal(isPlanned(suiteById('swe-rebench-hard17'), row('base-pi-r2', hard, 1, '2026-12-09T00:00:00Z')), false);
});

test('issue #30: the four original arms count from the issue, the added arm from the comment that added it', () => {
  const suite = suiteById('swe-rebench');
  const plan = PLANNED_RUNS.find((p) => p.id === 'swe-rebench-opus56-sonnet56');
  const added = 'base-pi-opus56-high-r2';
  const row = (arm, started_at, rep = 1) => ({ arm, rep, started_at });
  assert.equal(plan.fixedAt, '2026-12-22T20:05:06Z', 'the time issue #30 was posted');
  assert.deepEqual(Object.keys(plan.armsFixedAt), [added]);
  for (const arm of plan.arms) {
    assert.equal(planOf(arm), plan);
    // 20:06 UTC on December 22 is when the runs started; 09:00 UTC on December 23 is before the arm was added.
    for (const at of ['2026-12-22T20:06:00Z', '2026-12-23T09:00:00Z'])
      assert.equal(isPlanned(suite, row(arm, at)), arm !== added, `${arm} at ${at}`);
    assert.equal(isPlanned(suite, row(arm, '2026-12-23T09:17:12Z', 5)), true, arm);
    assert.equal(isPlanned(suite, row(arm, '2026-12-22T20:05:06Z')), false, `${arm} at the instant of posting`);
    assert.equal(isPlanned(suite, row(arm, '2026-12-23T12:00:00Z', 6)), false, `${arm}, a sixth trial`);
  }
  assert.equal(isPlanned(suite, row(added, fixedAtOf(plan, added))), false);
  for (const p of PLANNED_RUNS) {
    for (const [arm, at] of Object.entries(p.armsFixedAt ?? {})) {
      assert.ok(p.arms.includes(arm), arm);
      assert.ok(Date.parse(at) > Date.parse(p.fixedAt), `${arm} joined after the plan was posted`);
    }
    for (const arm of p.arms) assert.ok(Number.isFinite(Date.parse(fixedAtOf(p, arm))), arm);
  }
});

test('issue #85: the earlier Antigravity runs count in the full suite only once both arms have a valid run on all 44 tasks', () => {
  const base = suiteById('swe-rebench');
  const tasks = JSON.parse(readFileSync(join(BENCH_ROOT, base.tasksFile), 'utf8')).tasks;
  const plan = planOf('ref-agy-high');
  const published = readRows(base.records).filter((r) => plan.arms.includes(r.arm));
  const done = new Set(published.map(taskOf));
  const fresh = plan.arms.flatMap((arm) =>
    tasks
      .filter((t) => !done.has(t))
      .map((task) => ({
        ...published.find((r) => r.arm === arm && !r.void),
        run_id: `${arm}-${task}`,
        task,
        started_at: '2026-12-26T00:00:00Z',
        ended_at: '2026-12-26T00:10:00Z',
      })),
  );
  assert.equal(fresh.length, 60);
  const select = (rows) => {
    const root = mkdtempSync(join(tmpdir(), 'continued-'));
    mkdirSync(join(root, 'records'));
    writeFileSync(join(root, 'records', 'reb.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n'));
    return selectSuite({ ...base, records: 'records/reb.jsonl' }, { root });
  };
  assert.equal(select(published).counted.length, 0);
  assert.equal(select([...published, ...fresh.slice(1)]).counted.length, 59);
  assert.equal(select([...published, { ...fresh[0], void: 'quota' }, ...fresh.slice(1)]).counted.length, 59);
  const all = select([...published, ...fresh]);
  for (const arm of plan.arms) {
    const mine = all.counted.filter((r) => r.arm === arm);
    assert.deepEqual([mine.length, new Set(mine.map(taskOf)).size], [44, 44], arm);
  }
  // A quota cut-off that was repeated does not stand in for the task.
  const repeat = { ...fresh[0], run_id: `${fresh[0].run_id}-r2`, started_at: '2026-12-26T01:00:00Z' };
  assert.equal(select([...published, { ...fresh[0], void: 'quota' }, ...fresh.slice(1), repeat]).counted.length, 88);
});

test('subset cutoff follows the supplied rows and compares instants across time zones', () => {
  const subset = (...ends) =>
    posthocSubset(
      REBENCH_HARD17,
      ends.map((ended_at) => ({ arm: 'base-pi', rep: 1, ended_at })),
    );
  const early = subset('2026-12-01T00:00:00Z');
  const late = subset('2026-12-02T00:00:00Z', '2026-12-02T01:00:00+02:00');
  const row = { task: [...early.tasks][0], started_at: '2026-12-01T00:00:00.500Z', arm: 'other' };
  assert.equal(ownedBySubset(REBENCH_HARD17, early, row), true);
  assert.equal(late.chosenAt, '2026-12-02T00:00:00Z');
  assert.equal(ownedBySubset(REBENCH_HARD17, late, row), false);
});

test('a subset with a publication time counts only runs started after it, whatever the choosing runs say', () => {
  const task = JSON.parse(readFileSync(join(BENCH_ROOT, REBENCH_VARYING14.tasksFile), 'utf8')).tasks[0];
  const sub = posthocSubset(REBENCH_VARYING14, [{ arm: 'base-pi-r2', rep: 1, ended_at: '2026-12-10T00:00:00Z' }]);
  const owned = (arm, rep, ms) =>
    ownedBySubset(REBENCH_VARYING14, sub, {
      task,
      arm,
      rep,
      started_at: new Date(Date.parse(REBENCH_VARYING14.fixedAt) + ms).toISOString(),
    });
  assert.equal(sub.chosenAt, REBENCH_VARYING14.fixedAt);
  assert.deepEqual([owned('base-pi', 1, 0), owned('base-pi', 1, 1)], [false, true]);
  assert.deepEqual(
    [owned('base-pi-r2', 5, 1), owned('base-pi-r2', 6, 1)],
    [false, true],
    'the runs that chose the subset never count on it',
  );
  const { counted } = selectSuite('swe-rebench-varying14');
  assert.ok(counted.every((r) => Date.parse(r.started_at) > Date.parse(REBENCH_VARYING14.fixedAt)));
});

test('a later run on a task of both subsets counts in both and is set aside once in the full suite', () => {
  const read = (spec) => JSON.parse(readFileSync(join(BENCH_ROOT, spec.tasksFile), 'utf8')).tasks;
  const [hard, varying] = [read(REBENCH_HARD17), read(REBENCH_VARYING14)];
  const both = varying.find((t) => hard.includes(t));
  const onlyHard = hard.find((t) => !varying.includes(t));
  const onlyVarying = varying.find((t) => !hard.includes(t));
  const row = (task, started_at, rep = 1) => ({
    run_id: `x-${task}-r${rep}`,
    arm: 'base-pi',
    task,
    rep,
    started_at,
    ended_at: started_at,
    graded_at: started_at,
    resolved: true,
    void: null,
    patch: { sha256: task },
    usage: { by_model_phase: [{ output: 1 }], cost_usd_est: 1 },
    runner: { harness: 'pi', exit: 'done' },
    replay: { apply: '0' },
  });
  const late = new Date(Date.parse(REBENCH_VARYING14.fixedAt) + 1000).toISOString();
  const rows = [both, onlyHard, onlyVarying].flatMap((t) => [row(t, '2026-12-05T00:00:00Z'), row(t, late, 2)]);
  const root = mkdtempSync(join(tmpdir(), 'subsets-'));
  mkdirSync(join(root, 'records'));
  writeFileSync(join(root, 'records', 'reb.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n'));
  const select = (id) => selectSuite({ ...suiteById(id), records: 'records/reb.jsonl' }, { root });
  const ids = (rs) => rs.map((r) => r.run_id).sort();
  const full = select('swe-rebench');
  assert.deepEqual(ids(full.counted), ids(rows.filter((r) => r.rep === 1)));
  assert.deepEqual(
    full.outcomeDependent.map((x) => [x.row.task, x.reason, x.subsets]),
    [
      [both, 'on-subset', ['swe-rebench-hard17', 'swe-rebench-varying14']],
      [onlyHard, 'on-subset', ['swe-rebench-hard17']],
      [onlyVarying, 'on-subset', ['swe-rebench-varying14']],
    ],
  );
  assert.deepEqual(ids(select('swe-rebench-hard17').counted), ids([row(both, late, 2), row(onlyHard, late, 2)]));
  assert.deepEqual(ids(select('swe-rebench-varying14').counted), ids([row(both, late, 2), row(onlyVarying, late, 2)]));
});

test('the 24 changing tasks are those whose outcome differed between the valid Pi runs made before the list was fixed', () => {
  const file = JSON.parse(readFileSync(join(BENCH_ROOT, CHANGING24_FILE), 'utf8'));
  const running = ['swe-rebench-opus56-haiku55', 'swe-rebench-fable-luna', 'swe-rebench-astra63-screen'];
  const runs = chooseRows(readRows('records/swe-rebench/results.jsonl')).chosen.filter(
    (r) =>
      r.void == null &&
      !inPromptStudy(r) && // published after the list was fixed, like the next
      !inAstraPilot(r) &&
      !inMixScreens(r) &&
      programOf(r) === 'pi' &&
      Date.parse(r.started_at) < Date.parse(file.fixed_at) &&
      !running.includes(planOf(r.arm)?.id),
  );
  const solved = (t) => runs.filter((r) => r.task === t && r.resolved).length;
  const all = (t) => runs.filter((r) => r.task === t).length;
  const tasks = JSON.parse(readFileSync(join(BENCH_ROOT, 'tasks/sets/swe-rebench.json'), 'utf8')).tasks;
  assert.deepEqual(
    tasks.filter((t) => solved(t) > 0 && solved(t) < all(t)),
    file.tasks,
  );
  assert.deepEqual(
    [runs.length, file.tasks.length, tasks.filter((t) => solved(t) === all(t)).length, Math.min(...tasks.map(all))],
    [2857, 24, 14, 52],
  );
  assert.match(file.selection, /2857 runs/);
});

test('a ranked entry counts three trials on the 24 changing tasks and one on the others', () => {
  const plan = { ...RANKED_ENTRY, arms: ['x'] };
  const { tasks } = JSON.parse(readFileSync(join(BENCH_ROOT, CHANGING24_FILE), 'utf8'));
  assert.deepEqual([plannedTrials(plan, tasks[0]), plannedTrials(plan, 'instance_keras-team__keras-22642')], [3, 1]);
  assert.equal(plannedTrials(PLANNED_RUNS[0], 'instance_keras-team__keras-22642'), 5);
});

test('planned trials use a strict cutoff even with fractional seconds', () => {
  const [plan] = PLANNED_RUNS;
  const planned = (ms) =>
    isPlanned(suiteById(plan.suite), {
      arm: plan.arms[0],
      rep: 1,
      started_at: new Date(Date.parse(plan.fixedAt) + ms).toISOString(),
    });
  assert.equal(planned(0), false);
  assert.equal(planned(1), true);
});
