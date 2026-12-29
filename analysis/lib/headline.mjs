// The answer at the top of the README and the results page: what a pair changes on average against the better of its two
// models working by itself. analysis/README.md ("The average pair") states the definitions in words.
import { configurationSlug } from './configurations.mjs';
import { isHeadline, SMALL_TASKS } from './model.mjs';
import { batchesOf } from './ranking.mjs';
import { planOf } from './selection.mjs';
import { round, stratifiedBootstrap } from './stats.mjs';

export const HEADLINE_LABEL = 'headline/better-model';

/**
 * The closing result of December 29, 2026. It rests on more than the average below (patch tests, judges, a person's
 * votes), so it is written here and not computed. `short` follows the cost sentence on the results page.
 */
export const CLOSING = {
  verdict: 'No pair recommended.',
  text: 'A pair solves about what its better model solves alone. It costs less when the executor is much cheaper, and with the cheap executors we checked its code is noisier.',
  short: 'They solve no more tasks, and cheap executors write noisier code.',
  report: 'docs/reports/2026-12-29-closing-result/README.md',
};

/** The comparisons the average is over: both sides ran the whole suite, at least SMALL_TASKS tasks, against the better model. */
export const headlineComparisons = (model) =>
  model.suites.flatMap((s) => {
    // A screen that led to planned trials of the same pair leaves the comparison to them.
    const planned = ({ configuration: c }) => !c.screen && !c.pilot;
    const led = (c) =>
      Boolean(planOf(c.pair_arm)?.screen) && batchesOf(s.entries.find((e) => e.id === c.pair)).some(planned);
    return s.comparisons.filter(
      (c) => isHeadline(c) && c.better_model === true && c.common_tasks >= SMALL_TASKS && !led(c),
    );
  });

/** The mean of one field over the rows that have it. */
function meanOf(rows, field) {
  let total = 0,
    n = 0;
  for (const row of rows) {
    const v = row[field];
    if (v == null) continue;
    total += v;
    n++;
  }
  return n ? total / n : null;
}

/**
 * The average over pairs, each with equal weight: the mean difference in the resolved share and the geometric mean of the
 * cost ratios. The interval resamples the tasks of each suite, the same draw for every pair of the suite, because those
 * pairs ran the same tasks. It says nothing about pairs that did not run. The figures are rounded here, so that every
 * text made from them agrees.
 */
export function headline(model) {
  const rows = headlineComparisons(model);
  if (!rows.length) return null;
  const suites = [...new Set(rows.map((c) => c.suite))];
  const strata = suites.map((id) => [
    ...new Set(rows.filter((c) => c.suite === id).flatMap((c) => c.per_task.map((t) => t.task))),
  ]);
  // The same planner and executor can run in several suites under different arm names.
  const groups = Map.groupBy(rows, (c) => {
    const suite = model.suites.find((s) => s.suite.id === c.suite);
    return configurationSlug(suite.entries.find((e) => e.id === c.pair).configuration);
  });
  const sides = [...groups.values()].flatMap((group) =>
    group.map((c) => ({
      weight: 1 / (groups.size * group.length),
      at: suites.indexOf(c.suite),
      tasks: new Map(c.per_task.map((t) => [t.task, t])),
    })),
  );
  const stat = (samples) => {
    let diff = 0,
      logRatio = 0;
    for (const { at, tasks, weight } of sides) {
      const xs = samples[at].map((t) => tasks.get(t));
      diff += weight * (meanOf(xs, 'pair') - meanOf(xs, 'baseline'));
      logRatio += weight * Math.log(meanOf(xs, 'pair_cost') / meanOf(xs, 'baseline_cost'));
    }
    return [diff, Math.exp(logRatio)];
  };
  const [diff, ratio] = stat(strata);
  const [diffCi, ratioCi] = stratifiedBootstrap(strata, stat, HEADLINE_LABEL);
  const sizes = rows.map((c) => c.common_tasks);
  return {
    pairs: groups.size,
    comparisons: rows.length,
    suites,
    tasks: [Math.min(...sizes), Math.max(...sizes)],
    resolved: { diff: round(diff), ci95: diffCi.map((x) => round(x)), excludes_zero: diffCi[0] > 0 || diffCi[1] < 0 },
    cost: { ratio: round(ratio), ci95: ratioCi.map((x) => round(x)), excludes_one: ratioCi[0] > 1 || ratioCi[1] < 1 },
  };
}

const whole = (v) => (v >= 0.95 ? String(Math.round(v)) : v.toFixed(1));
/**
 * The closing result with the average in one sentence (`average`). In that sentence an interval spanning zero leaves the
 * direction open. It cannot establish equivalence.
 */
export function answer(h) {
  const { resolved, cost } = h;
  const points = whole(Math.abs(resolved.diff) * 100);
  const percent = whole(Math.abs(cost.ratio - 1) * 100);
  const better = resolved.diff > 0;
  const resolution = resolved.excludes_zero
    ? `the solve rate was ${points} percentage point${points === '1' ? '' : 's'} ${better ? 'higher' : 'lower'}`
    : 'the change in solve rate was uncertain';
  const costs = cost.excludes_one
    ? `pairs cost ${percent}% ${cost.ratio > 1 ? 'more' : 'less'}`
    : 'the cost difference was uncertain';
  return {
    ...CLOSING,
    average: `Against the better model alone, ${resolution} and ${costs}.`,
    basis: `${h.pairs} model pair${h.pairs === 1 ? '' : 's'}, ${h.comparisons} comparison${h.comparisons === 1 ? '' : 's'}, ${[...new Set(h.tasks)].join('–')} tasks per comparison`,
  };
}

/** The headline as published in JSON. */
export const publishHeadline = (h) => h && { ...h, answer: answer(h) };
