// What a task costs once it is done: a configuration's own cost, plus that of the strongest single model redoing the
// tasks it failed. An estimate from separate runs: no such chain ran. analysis/README.md ("Cost to get a task done")
// states the definitions in words.
import { taskOf } from './selection.mjs';
import { mean } from './stats.mjs';

const costsOf = (e) => {
  const by = new Map();
  for (const r of e.rows)
    if (r.usage?.cost_usd_est != null) by.set(taskOf(r), [...(by.get(taskOf(r)) ?? []), r.usage.cost_usd_est]);
  return new Map([...by].map(([t, xs]) => [t, mean(xs)]));
};

/** The single model that redoes failures in a task set: the ranked one that resolved the most, then the cheapest. Null without one. */
export function fixerOf(entries) {
  const cost = (e) => e.stats.cost_usd.mean_per_run;
  return (
    entries
      .filter((e) => e.ranked && e.configuration.mode === 'single' && !e.configuration.scout && !e.price.assumedRuns)
      .sort((a, b) => b.stats.resolved_rate_tasks.value - a.stats.resolved_rate_tasks.value || cost(a) - cost(b))[0] ??
    null
  );
}

/**
 * Per task, a share 1 - p of the runs fails, and the fixer runs that task once: { redo_cost, resolved_after }, both
 * averaged over the tasks. Null where a task has no cost on either side.
 */
export function redoOf(entry, fixer) {
  const costs = costsOf(fixer),
    share = new Map(fixer.perTask.map((t) => [t.task, t.resolved / t.trials]));
  const rows = entry.perTask.map((t) => ({
    p: t.resolved / t.trials,
    cost: costs.get(t.task),
    fixed: share.get(t.task),
  }));
  if (!rows.length || rows.some((r) => r.cost == null || r.fixed == null)) return null;
  return {
    redo_cost: mean(rows.map((r) => (1 - r.p) * r.cost)),
    resolved_after: mean(rows.map((r) => r.p + (1 - r.p) * r.fixed)),
  };
}
