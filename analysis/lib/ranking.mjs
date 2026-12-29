import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { RANKED_SCAFFOLDS } from './configurations.mjs';
import { MIN_TASKS, estimateRate, referenceRates } from './estimate.mjs';
import { suiteById, taskOf } from './selection.mjs';
import { round } from './stats.mjs';

export const setFileAt = (rel) => JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8'));
const manifests = {
  'swebench-pro-hard51': 'tasks/sets/hard-51.json',
  'swe-rebench': suiteById('swe-rebench').tasksFile,
  'swe-rebench-new': suiteById('swe-rebench-new').tasksFile,
  'swe-rebench-157': suiteById('swe-rebench-157').tasksFile,
};
export const manifestFor = (id) => setFileAt(manifests[id]);

// Sessions rank each kind separately. Suites without a manifest use observed tasks.
const SESSION_KIND_TITLES = { vague: 'Vague requests', session: 'Scripted sessions' };
export function taskGroups(suite, info, rows, entries) {
  if (suite.id === 'session') {
    const kinds = [...new Set(entries.map((e) => e.configuration.session.kind))].sort((a, b) =>
      b.localeCompare(a, 'en'),
    );
    const groups = kinds.map((k) => ({
      id: `${suite.id}/${k}`,
      title: SESSION_KIND_TITLES[k] ?? k,
      kind: k,
      tasks: new Set(entries.filter((e) => e.configuration.session.kind === k).flatMap((e) => e.allRows.map(taskOf))),
      basis: `the tasks of kind "${k}" in the records`,
    }));
    const all = groups.flatMap((g) => [...g.tasks]);
    if (new Set(all).size !== all.length) throw new Error('session: task lists of different kinds overlap');
    for (const g of groups) g.members = entries.filter((e) => e.configuration.session.kind === g.kind);
    return groups;
  }
  if (suite.posthoc) {
    return [
      {
        id: suite.id,
        title: null,
        tasks: new Set(setFileAt(suite.posthoc.tasksFile).tasks),
        members: entries,
        posthoc: suite.posthoc,
        listsEveryProgram: suite.listsEveryProgram,
        basis: suite.posthoc.tasksFile,
      },
    ];
  }
  const tasks = manifests[suite.id] ? new Set(manifestFor(suite.id).tasks) : new Set(rows.map(taskOf));
  if (tasks.size !== info.tasks_in_suite)
    throw new Error(`${suite.id}: task count ${tasks.size} != ${info.tasks_in_suite}`);
  return [
    {
      id: suite.id,
      title: null,
      tasks,
      members: entries,
      unranked: suite.unranked,
      basis: manifests[suite.id] ?? 'the tasks that appear in the records',
      flagged: (suite.flaggedTaskSets ?? []).map((f) => ({ ...f, tasks: new Set(setFileAt(f.tasksFile).tasks) })),
    },
  ];
}

/** The batches an entry's runs come from: the entry itself unless it pools several (analysis/lib/model.mjs). */
export const batchesOf = (e) => e.batches ?? [e];
const hasArm = (e, arm) => batchesOf(e).some((b) => b.configuration.arm === arm);

const rateOf = (e) => round(e.stats.resolved_rate_tasks.value); // ties are ties at the published precision

/**
 * The estimated rate on the whole task set of a row that ran part of it (estimate.mjs), and the place it would take
 * among the ranked rows: one more than the number of them with a higher rate. The reference is the ranked rows, without
 * any that has a batch of `selectedBy`: rows whose results picked the tasks did worse or better on them by construction.
 * Null where no ranked row is left to refer to, or where the row ran fewer than MIN_TASKS tasks.
 */
export function estimateIn(g, perTask, label, selectedBy = []) {
  const reference = g.ranked.filter((e) => !batchesOf(e).some((b) => selectedBy.includes(b.configuration.arm)));
  if (!reference.length || perTask.length < Math.min(MIN_TASKS, g.tasks.size - 1)) return null;
  const tasks = [...g.tasks].sort();
  const est = estimateRate(tasks, perTask, referenceRates(reference, tasks), label);
  return {
    ...est,
    reference_rows: reference.length,
    place: 1 + g.ranked.filter((e) => rateOf(e) > round(est.value)).length,
  };
}

/**
 * Ranks one task set: entries that completed every task are ranked by the
 * resolved rate averaged over tasks (ties share a rank); the rest are partial
 * coverage, ordered by task count then name, and labelled by task set. A partial
 * row of a ranked program gets an estimated rate on the whole set and the place
 * it would take (`estimate`), unless the set is a post-hoc subset or `unranked`, which have no ranking.
 */
export function rankGroup(g) {
  // A batch of a pooled entry gets the coverage of its own runs, for the comparisons that use them; only entries are ranked.
  for (const e of new Set(g.members.flatMap((m) => [m, ...batchesOf(m)]))) {
    const done = e.perTask.map((t) => t.task);
    const outside = done.filter((t) => !g.tasks.has(t));
    if (outside.length) throw new Error(`${e.id}: ${outside.length} tasks outside ${g.id}`);
    e.group = g;
    e.coverage = { tasks_run: done.length, tasks_in_suite: g.tasks.size, text: `${done.length}/${g.tasks.size}` };
    // A row of another program is shown in its comparison only, except where the suite lists every program.
    e.compareOnly = !g.listsEveryProgram && !RANKED_SCAFFOLDS.includes(e.configuration.scaffold);
    e.ranked = !g.posthoc && !g.unranked && !e.compareOnly && done.length === g.tasks.size;
    e.rank = null;
    e.taskSet = null;
  }
  const rate = rateOf;
  const ranked = g.members.filter((e) => e.ranked).sort((a, b) => rate(b) - rate(a) || a.id.localeCompare(b.id, 'en'));
  ranked.forEach((e, i) => {
    e.rank = i > 0 && rate(e) === rate(ranked[i - 1]) ? ranked[i - 1].rank : i + 1;
  });
  const partial = g.members
    .filter((e) => !e.ranked)
    .sort(
      (a, b) =>
        a.compareOnly - b.compareOnly || b.coverage.tasks_run - a.coverage.tasks_run || a.id.localeCompare(b.id, 'en'),
    );
  // Task sets of the partial rows, A, B, ... in table order; equal sets share a label.
  const sets = [];
  for (const e of partial) {
    const key = e.perTask
      .map((t) => t.task)
      .sort()
      .join('\n');
    let s = sets.find((x) => x.key === key);
    if (!s) {
      s = { key, label: String.fromCharCode(65 + sets.length), tasks: new Set(key.split('\n')), entries: [] };
      sets.push(s);
    }
    s.entries.push(e);
    e.taskSet = s.label;
  }
  // Facts about each set: which larger set holds it, and whether it was chosen from outcomes.
  const same = (a, b) => a.size === b.size && [...a].every((t) => b.has(t));
  const configTasks = (arm) =>
    new Set(
      g.members
        .flatMap(batchesOf)
        .filter((e) => e.configuration.arm === arm)
        .flatMap((e) => e.perTask.map((t) => t.task)),
    );
  for (const s of sets) {
    // A set that only other programs ran has no row in the table, so no description points to it.
    const within = sets.find(
      (x) =>
        x !== s &&
        x.tasks.size > s.tasks.size &&
        !x.entries.every((e) => e.compareOnly) &&
        [...s.tasks].every((t) => x.tasks.has(t)),
    );
    const ran = (arm) => s.entries.some((e) => hasArm(e, arm));
    // A set is marked when its rows come from the queue that ran on a post-hoc task set (overlap alone can be a coincidence of queue order).
    const flagged = (g.flagged ?? []).find((f) => f.arms.some(ran));
    const overlap = flagged ? [...s.tasks].filter((t) => flagged.tasks.has(t)).length : 0;
    const nested = (g.posthoc?.nested ?? []).find((n) => ran(n.arm) && same(s.tasks, configTasks(n.arm)));
    s.posthoc = Boolean(flagged || nested);
    s.description = [
      `${s.tasks.size} task${s.tasks.size === 1 ? '' : 's'}`,
      within ? `all within set ${within.label}` : null,
      flagged
        ? `post-hoc: ${same(s.tasks, flagged.tasks) ? 'exactly' : `${overlap} of these ${s.tasks.size} are`} ${flagged.selection} (\`${flagged.tasksFile}\`)`
        : null,
      nested ? `post-hoc: the tasks on which ${nested.selectedBy} did not resolve its run ${nested.rep}` : null,
    ]
      .filter(Boolean)
      .join('; ');
  }
  for (const e of partial) {
    const set = sets.find((x) => x.label === e.taskSet);
    if (g.posthoc || set.posthoc)
      e.flags.push({
        code: 'posthoc',
        short: 'post-hoc task set',
        text: g.posthoc
          ? `on a post-hoc subset: ${g.posthoc.selection}; only runs made after it was chosen count`
          : `task set chosen from earlier results: ${set.description.replace(/^.*post-hoc: /, '')}`,
      });
  }
  g.ranked = ranked;
  g.partial = partial;
  // The rows whose results picked a partial row's tasks are left out of its reference.
  for (const e of partial) {
    e.estimate = null;
    if (g.posthoc || e.compareOnly) continue;
    const mine = new Set(e.perTask.map((t) => t.task));
    const picked = (g.flagged ?? []).filter((f) => [...mine].every((t) => f.tasks.has(t)));
    e.estimate = estimateIn(
      g,
      e.perTask,
      `${g.id}/${e.key}/estimate`,
      picked.flatMap((f) => f.selectedBy),
    );
    if (e.estimate)
      e.flags.push({
        code: 'estimated',
        short: 'estimated',
        text: `ran ${e.coverage.text} tasks: the rate on all ${g.tasks.size} is estimated from the ${e.estimate.reference_rows} ranked rows`,
      });
  }
  g.taskSets = sets.map((s) => ({
    label: s.label,
    tasks: s.tasks.size,
    posthoc: s.posthoc,
    description: s.description,
    entries: s.entries.map((e) => e.id),
  }));
  return [...ranked, ...partial];
}
