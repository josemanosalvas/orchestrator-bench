// The answer at the top of the README and the results page: what a pair changes on average against the better of its two
// models working by itself. analysis/README.md ("The average pair") states the definitions in words.
import { isHeadline, SMALL_TASKS } from './model.mjs';
import { mean, round, stratifiedBootstrap } from './stats.mjs';

export const HEADLINE_LABEL = 'headline/better-model';

/** The comparisons the average is over: both sides ran the whole suite, at least SMALL_TASKS tasks, against the better model. */
export const headlineComparisons = (model) =>
  model.suites
    .flatMap((s) => s.comparisons)
    .filter((c) => isHeadline(c) && c.better_model === true && c.common_tasks >= SMALL_TASKS);

/**
 * The average over pairs, each with equal weight: the mean difference in the resolved share and the geometric mean of the
 * cost ratios. The interval resamples the tasks of each suite, the same draw for every pair of the suite, because those
 * pairs ran the same tasks. It says nothing about pairs that did not run.
 */
export function headline(model) {
  const rows = headlineComparisons(model);
  if (!rows.length) return null;
  const suites = [...new Set(rows.map((c) => c.suite))];
  const strata = suites.map((id) => [
    ...new Set(rows.filter((c) => c.suite === id).flatMap((c) => c.per_task.map((t) => t.task))),
  ]);
  const sides = rows.map((c) => ({
    at: suites.indexOf(c.suite),
    tasks: new Map(c.per_task.map((t) => [t.task, t])),
  }));
  const stat = (samples) => {
    const each = sides.map(({ at, tasks }) => {
      const xs = samples[at].map((t) => tasks.get(t)).filter(Boolean);
      const over = (f) => mean(xs.map(f).filter((v) => v != null));
      return {
        diff: over((t) => t.pair) - over((t) => t.baseline),
        ratio: Math.log(over((t) => t.pair_cost) / over((t) => t.baseline_cost)),
      };
    });
    return [mean(each.map((x) => x.diff)), Math.exp(mean(each.map((x) => x.ratio)))];
  };
  const [diff, ratio] = stat(strata);
  const [diffCi, ratioCi] = stratifiedBootstrap(strata, stat, HEADLINE_LABEL);
  const sizes = rows.map((c) => c.common_tasks);
  return {
    pairs: rows.length,
    suites,
    tasks: [Math.min(...sizes), Math.max(...sizes)],
    resolved: { diff, ci95: diffCi, excludes_zero: diffCi[0] > 0 || diffCi[1] < 0 },
    cost: { ratio, ci95: ratioCi, excludes_one: ratioCi[0] > 1 || ratioCi[1] < 1 },
  };
}

const whole = (v) => (v >= 0.95 ? String(Math.round(v)) : v.toFixed(1));
/** The answer in words, { verdict, text, basis }. A difference is stated only where its interval excludes none. */
export function answer(h) {
  const { resolved, cost } = h;
  const points = whole(Math.abs(resolved.diff) * 100);
  const percent = whole(Math.abs(cost.ratio - 1) * 100);
  const better = resolved.excludes_zero && resolved.diff > 0;
  const dearer = cost.excludes_one && cost.ratio > 1;
  const cheaper = cost.excludes_one && cost.ratio < 1;
  const solves = resolved.excludes_zero
    ? `solves ${points} point${points === '1' ? '' : 's'} ${better ? 'more' : 'fewer'} tasks than`
    : 'solves about as many tasks as';
  const costs = dearer || cheaper ? `and costs ${percent}% ${dearer ? 'more' : 'less'}` : 'at about the same cost';
  return {
    verdict: better ? (dearer ? 'Yes, at a price.' : 'Yes.') : 'No.',
    text: `On average, a pair ${solves} its better model by itself, ${costs}.`,
    basis: `Average of ${h.pairs} pair${h.pairs === 1 ? '' : 's'}, ${[...new Set(h.tasks)].join('–')} tasks each`,
  };
}

/** The headline as published in JSON. */
export const publishHeadline = (h) =>
  h && {
    ...h,
    resolved: { ...h.resolved, diff: round(h.resolved.diff), ci95: h.resolved.ci95.map((x) => round(x)) },
    cost: { ...h.cost, ratio: round(h.cost.ratio), ci95: h.cost.ci95.map((x) => round(x)) },
    answer: answer(h),
  };
