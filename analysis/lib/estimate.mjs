// The resolved rate a configuration would have on a whole task set when it ran only some of its tasks.
// analysis/README.md ("Estimated rate") states the definition in words and how far off it was when tested.
import { bootstrap, mean } from './stats.mjs';

/**
 * How many runs the shift is held back by: with r runs a configuration keeps r / (r + PRIOR_RUNS) of its measured
 * difference from the reference. Few runs say little about a configuration, so its estimate stays near the reference.
 */
export const PRIOR_RUNS = 6;

const clip = (x) => Math.min(1, Math.max(0, x));

/** The mean resolved share of each task over the reference rows, each row counting once: Map task -> share. */
export function referenceRates(rows, tasks) {
  const rates = rows.map((e) => new Map(e.perTask.map((t) => [t.task, t.resolved / t.trials])));
  const out = new Map();
  for (const t of tasks) {
    const of = rates.map((m) => m.get(t)).filter((x) => x != null);
    if (!of.length) throw new Error(`estimate: no reference row ran ${t}`);
    out.set(t, mean(of));
  }
  return out;
}

/** The fewest tasks a configuration must have run for an estimate: below that its own runs say next to nothing. */
export const MIN_TASKS = 5;

/**
 * The estimate over `items` = [{ ref, rate (null where not run), runs }], one per task, and the shift it used.
 * With `held` false the measured difference is used in full, as the interval does.
 */
function over(items, held = true) {
  let n = 0;
  let runs = 0;
  let diff = 0;
  for (const x of items) {
    if (x.rate == null) continue;
    n++;
    runs += x.runs;
    diff += x.rate - x.ref;
  }
  const shift = n ? (diff / n) * (held ? runs / (runs + PRIOR_RUNS) : 1) : 0;
  let total = 0;
  for (const x of items) total += x.rate ?? clip(x.ref + shift);
  return { value: total / items.length, shift, measured_shift: n ? diff / n : 0 };
}

/**
 * The estimated resolved rate on `tasks` of a configuration with `perTask` = [{ task, trials, resolved }] on some of them.
 * A task it ran counts with its own share. A task it did not run counts with the reference share of that task, moved by
 * the configuration's mean difference from the reference on the tasks it did run, held back by PRIOR_RUNS and kept
 * between 0 and 1. The interval resamples tasks and estimates again on each resample, without holding the difference
 * back, so that few runs give a wide interval; it is stretched to hold the estimate where it would not.
 */
export function estimateRate(tasks, perTask, reference, label) {
  const own = new Map(perTask.map((t) => [t.task, t]));
  const items = tasks.map((t) => {
    const o = own.get(t);
    return { ref: reference.get(t), rate: o ? o.resolved / o.trials : null, runs: o ? o.trials : 0 };
  });
  const run = items.filter((x) => x.rate != null);
  if (!run.length) throw new Error(`${label}: no task of the task set was run`);
  const { value, shift, measured_shift } = over(items);
  const ci = bootstrap(items, (s) => over(s, false).value, label);
  return {
    value,
    ci95: [Math.min(ci[0], value), Math.max(ci[1], value)],
    tasks_run: run.length,
    tasks_filled: items.length - run.length,
    runs: run.reduce((n, x) => n + x.runs, 0),
    reference_on_tasks_run: mean(run.map((x) => x.ref)),
    reference_on_all_tasks: mean(items.map((x) => x.ref)),
    measured_shift,
    shift,
    prior_runs: PRIOR_RUNS,
  };
}
