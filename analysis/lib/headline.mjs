// The answer at the top of the README and the results page: what a pair changes on average against the better of its two
// models working by itself. analysis/README.md ("The average pair") states the definitions in words.
import { configurationSlug } from './configurations.mjs';
import { isHeadline, SMALL_TASKS } from './model.mjs';
import { round, stratifiedBootstrap } from './stats.mjs';

export const HEADLINE_LABEL = 'headline/better-model';

/** The comparisons the average is over: both sides ran the whole suite, at least SMALL_TASKS tasks, against the better model. */
export const headlineComparisons = (model) =>
  model.suites.flatMap((s) => {
    const models = ({ configuration: c }) => configurationSlug({ ...c, screen: false, pilot: false });
    const full = new Set(s.entries.filter((e) => !e.configuration.screen && !e.configuration.pilot).map(models));
    // A screen of a named series led to the full row of the same pair, which then speaks for the pair alone.
    const led = (c) => {
      const pair = s.entries.find((e) => e.id === c.pair);
      return Boolean(pair.configuration.series) && full.has(models(pair));
    };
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
// An interval spanning zero leaves the direction open. It cannot establish equivalence.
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
    verdict: !resolved.excludes_zero ? 'Unclear.' : better ? 'Yes.' : 'No.',
    text: `Against the better model alone, ${resolution} and ${costs}.`,
    basis: `${h.pairs} model pair${h.pairs === 1 ? '' : 's'}, ${h.comparisons} comparison${h.comparisons === 1 ? '' : 's'}, ${[...new Set(h.tasks)].join('–')} tasks per comparison`,
  };
}

/** The headline as published in JSON. */
export const publishHeadline = (h) => h && { ...h, answer: answer(h) };
