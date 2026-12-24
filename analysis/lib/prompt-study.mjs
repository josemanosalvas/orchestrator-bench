// The planner prompt study of docs/reports/2026-12-19-astra-lean-planner: three
// pairs under the lean prompt, the default prompt and the Neon setup, each
// against its planner's model by itself on the same SWE-rebench tasks. Tasks solved and
// cost come from the published run lists, as analysis/lib/compare.mjs reads
// them. Patch quality comes from the blind ranking in
// records/judging/swe-rebench-settings.jsonl: the judges ranked one patch per
// setting on the tasks every setting of a pair solved, and gave no scores.
// analysis/README.md ("Planner prompt study") states the
// definitions in words. These runs are exploratory and outside the leaderboard.
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { readJsonl } from '../../harness/lib/util.mjs';
import { compareAttempts, parseFilter, readInputs } from './compare.mjs';
import { mean, pairedDiff, preference } from './stats.mjs';

export const REPORT = 'docs/reports/2026-12-19-astra-lean-planner';
export const REPORT_FILE = `${REPORT}/README.md`;
export const COUNCIL = 'swe-rebench-settings';
export const COUNCIL_FILE = `records/judging/${COUNCIL}.jsonl`;
/** The panel's name for the model of a pair's planner by itself. */
export const ALONE = 'solo';

const CLAUDE = `${REPORT}/runs-claude.csv`;
const ASTRA = `${REPORT}/runs.csv`;
const PILOT = 'docs/reports/2026-12-13-astra-pilot/runs.csv';
const RECORDS = 'records/swe-rebench/results.jsonl';

/**
 * Each pair: `id` is the prefix of its sets in the panel, `alone` the filter of its planner's model by itself and `settings`
 * the filter of each planner prompt, with the files that hold both sides. Filters are those of compare-settings.mjs.
 */
export const PAIRS = [
  {
    id: 'opus',
    pair: 'Opus 5.5 high → Sonnet 5.5 medium',
    single: 'Opus 5.5 high',
    alone: 'arm=base-pi,rep=1',
    settings: [
      { id: 'lean', filter: 'pair=opus-sonnet,setting=lean,trial=1', files: [CLAUDE, RECORDS] },
      { id: 'default', filter: 'pair=opus-sonnet,setting=default', files: [CLAUDE, RECORDS] },
      { id: 'neon', filter: 'pair=opus-sonnet,setting=neon', files: [CLAUDE, RECORDS] },
    ],
  },
  {
    id: 'fable',
    pair: 'Fable 5.2 medium → Sonnet 5.5 high',
    single: 'Fable 5.2 medium',
    alone: 'pair=fable,setting=alone',
    settings: [
      { id: 'lean', filter: 'pair=fable-sonnet,setting=lean,trial=1', files: [CLAUDE] },
      { id: 'default', filter: 'pair=fable-sonnet,setting=default', files: [CLAUDE] },
      { id: 'neon', filter: 'pair=fable-sonnet,setting=neon', files: [CLAUDE] },
    ],
  },
  {
    id: 'astra',
    pair: 'Astra 6.3 high → Sol 6.2 high',
    single: 'Astra 6.3 high',
    alone: 'arm=astra63-solo',
    settings: [
      { id: 'lean', filter: 'arm=astra63-sol-lean', files: [ASTRA, PILOT] },
      { id: 'default', filter: 'arm=astra63-sol', files: [PILOT] },
    ],
  },
];
export const SETTING_NAMES = {
  lean: 'Lean prompt',
  default: 'Default prompt',
  neon: 'Neon setup',
  [ALONE]: 'Planner alone',
};
/** The comparisons between two prompts that the report shows, first over second. */
export const BETWEEN = [
  ['lean', 'default'],
  ['lean', 'neon'],
  ['neon', 'default'],
];

/** The valid judgements of the panel: [{ pair, task, judge, rank: { setting: rank } }], and the count of all rows. */
export function loadRankings(root = BENCH_ROOT) {
  const rows = readJsonl(join(root, COUNCIL_FILE), { strict: true });
  const valid = rows
    .filter((j) => j.valid)
    .map((j) => ({
      pair: j.set.replace(/\d+$/, ''),
      task: j.task,
      judge: j.judge,
      rank: Object.fromEntries(j.candidates.map((c) => [c.arm, c.rank])),
    }));
  return { judgements: valid, total: rows.length, judges: [...new Set(valid.map((j) => j.judge))].sort() };
}

/**
 * How often the judgements rank setting `a` above setting `b`: per task the share of its judgements, over judges
 * and orders, then the mean over tasks with an interval that resamples tasks. Null when no judgement ranks both.
 */
export function rankedAbove(judgements, a, b, label) {
  const by = new Map();
  for (const j of judgements) {
    if (j.rank[a] == null || j.rank[b] == null) continue;
    if (!by.has(j.task)) by.set(j.task, []);
    by.get(j.task).push(j.rank[a] < j.rank[b] ? 1 : 0);
  }
  if (!by.size) return null;
  const shares = [...by.keys()].sort().map((t) => mean(by.get(t)));
  const p = preference(shares, label);
  return {
    tasks: p.n,
    judgements: [...by.values()].reduce((n, xs) => n + xs.length, 0),
    share: p.share,
    ci95: p.ci,
    excludes_half: p.excludes_half,
    tasks_ahead: shares.filter((x) => x > 0.5).length,
    tasks_even: shares.filter((x) => x === 0.5).length,
    tasks_behind: shares.filter((x) => x < 0.5).length,
  };
}

/**
 * The study: for each pair and prompt, the pair against its planner's model by itself on tasks solved, cost and judge
 * preference, and for each two prompts of a pair the judge preference between them.
 */
export function promptStudy(root = BENCH_ROOT) {
  const { judgements, total, judges } = loadRankings(root);
  const pairs = PAIRS.map((g) => {
    const mine = judgements.filter((j) => j.pair === g.id);
    const judged = (a, b) => {
      const all = rankedAbove(mine, a, b, `prompt-study/${g.id}/${a}/${b}`);
      return (
        all && {
          ...all,
          by_judge: Object.fromEntries(
            judges.map((k) => [
              k,
              rankedAbove(
                mine.filter((j) => j.judge === k),
                a,
                b,
                `prompt-study/${g.id}/${a}/${b}/${k}`,
              )?.share ?? null,
            ]),
          ),
        }
      );
    };
    const settings = g.settings.map((s) => {
      const c = compareAttempts(readInputs(s.files.map((f) => join(root, f))), {
        a: parseFilter(s.filter),
        b: parseFilter(g.alone),
      });
      const id = `prompt-study/${g.id}/${s.id}`;
      const res = pairedDiff(
        c.perTask.map((t) => ({ a: t.a.share, b: t.b.share })),
        `${id}/resolved`,
        { range: [-1, 1] },
      );
      const cost = pairedDiff(
        c.perTask.map((t) => ({ a: t.a.cost, b: t.b.cost })),
        `${id}/cost`,
      );
      return {
        setting: s.id,
        filter: s.filter,
        files: s.files,
        tasks: c.tasks,
        attempts: { pair: c.attempts.a, single: c.attempts.b },
        solved: { pair: c.solved.a, single: c.solved.b },
        usd: { pair: c.usd.a, single: c.usd.b },
        cost_change: {
          ratio: c.change,
          ci95: c.interval,
          excludes_zero: c.interval ? c.interval[0] > 0 || c.interval[1] < 0 : null,
        },
        resolved_rate: {
          pair: res.a,
          baseline: res.b,
          diff: res.diff,
          ci95: res.ci ?? null,
          excludes_zero: res.excludes_zero,
          identical_on_every_task: res.identical,
        },
        cost_usd: {
          pair: cost.a,
          baseline: cost.b,
          diff: cost.diff,
          ci95: cost.ci ?? null,
          excludes_zero: cost.excludes_zero,
          tasks: cost.n,
        },
        judged: judged(s.id, ALONE),
      };
    });
    const have = new Set(g.settings.map((s) => s.id));
    return {
      id: g.id,
      pair: g.pair,
      single: g.single,
      alone: g.alone,
      judged_tasks: new Set(mine.map((j) => j.task)).size,
      judgements: mine.length,
      settings,
      between: BETWEEN.filter(([a, b]) => have.has(a) && have.has(b)).map(([a, b]) => ({ a, b, ...judged(a, b) })),
    };
  });
  return { report: REPORT_FILE, council: COUNCIL_FILE, judges, judgements: { valid: judgements.length, total }, pairs };
}

// --- output --------------------------------------------------------------------

const signed = (x) => {
  const v = Math.round(x * 100);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
};
const pct = (x) => `${Math.round(x * 100)}%`;
const num = (x) => String(Number(x.toFixed(1)));
const range = ([lo, hi], f) => `${f(lo)} to ${f(hi)}`;
const bold = (text, on) => (on ? `**${text}**` : text);
/** A setting's name inside a sentence. */
const inline = (s) => (s === 'neon' ? SETTING_NAMES[s] : SETTING_NAMES[s].toLowerCase());
const table = (head, align, rows) =>
  [`| ${head.join(' | ')} |`, `|${align.join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

/** Each pair under each prompt against its planner's model by itself: tasks solved and cost. Bold: the interval of the cost change excludes zero. */
export function costTable(study) {
  const rows = study.pairs.flatMap((g) =>
    g.settings.map((s) => [
      g.pair,
      SETTING_NAMES[s.setting],
      String(s.tasks),
      num(s.solved.pair),
      num(s.solved.single),
      s.usd.pair.toFixed(3),
      s.usd.single.toFixed(3),
      bold(`${signed(s.cost_change.ratio)}% (${range(s.cost_change.ci95, signed)})`, s.cost_change.excludes_zero),
    ]),
  );
  return table(
    [
      'Pair',
      'Prompt',
      'Tasks',
      'Solved, pair',
      'Planner alone',
      'USD per attempt, pair',
      'Planner alone',
      'Change (95% interval)',
    ],
    ['---', '---', '---:', '---:', '---:', '---:', '---:', '---:'],
    rows,
  );
}

const COMPARISONS = [
  ...['lean', 'default', 'neon'].map((s) => ({
    a: s,
    b: ALONE,
    of: (g) => g.settings.find((x) => x.setting === s)?.judged,
  })),
  ...BETWEEN.map(([a, b]) => ({ a, b, of: (g) => g.between.find((x) => x.a === a && x.b === b) })),
];
const title = ({ a, b }) => `${SETTING_NAMES[a]} over ${inline(b)}`;

/** How often judges rank the first patch above the second, one column per pair. Bold: the interval excludes 50%. */
export function judgedTable(study) {
  const cell = (p) =>
    p ? bold(`${pct(p.share)} (${range(p.ci95, (x) => String(Math.round(x * 100)))})`, p.excludes_half) : 'not run';
  return table(
    ['Judges rank', ...study.pairs.map((g) => `${g.pair}, ${g.judged_tasks} tasks`)],
    ['---', ...study.pairs.map(() => '---:')],
    COMPARISONS.map((c) => [title(c), ...study.pairs.map((g) => cell(c.of(g)))]),
  );
}

/** The same preferences judge by judge, with the tasks on which the first patch is ahead, even and behind. */
export function byJudgeTable(study) {
  const rows = study.pairs.flatMap((g) =>
    COMPARISONS.map((c) => [c, c.of(g)])
      .filter(([, p]) => p)
      .map(([c, p]) => [
        g.pair,
        title(c),
        ...study.judges.map((k) => pct(p.by_judge[k])),
        `${p.tasks_ahead} / ${p.tasks_even} / ${p.tasks_behind}`,
      ]),
  );
  return table(
    ['Pair', 'Judges rank', ...study.judges, 'Tasks ahead / even / behind'],
    ['---', '---', ...study.judges.map(() => '---:'), '---:'],
    rows,
  );
}

/** The study as plain text: the three tables above. */
export function formatStudy(study) {
  return [
    `Judgements: ${study.judgements.valid} valid of ${study.judgements.total} (${study.judges.join(', ')}).`,
    '',
    costTable(study),
    '',
    judgedTable(study),
    '',
    byJudgeTable(study),
    '',
  ].join('\n');
}
