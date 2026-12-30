// Judged patch quality from records/judging/*.jsonl, one rule for every
// council: the median `overall` score of a candidate across the valid
// judgements of its set (every judge and order), then the mean over sets.
// A judging unit is one council, or one round of the long council (its rounds
// judged different tasks with different judges).
// Two configurations are compared by preference instead: the share of a set's
// valid judgements that rank one's patch above the other's.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { readRows } from './selection.mjs';
import { mean, median } from './stats.mjs';

/** Tie-break order of units when a configuration is judged in several with equally many sets. */
export const UNIT_ORDER = [
  'swebench-pro-hard51',
  'swebench-pro-thinking-screen',
  'swebench-pro-hard51-noref',
  'swe-rebench',
  'swe-rebench-opus56-haiku55',
  'swe-rebench-new-opus',
  'swe-rebench-new-sonnet',
  'swe-rebench-pairs',
  'swebench-pro-hard51-pairs',
  'swe-rebench-pairs-neon',
  'swe-rebench-fable-sonnet56',
  'long-vague-session/r1',
  'long-vague-session/r2',
  'long-vague-session/r3',
  'long-vague-session/r4',
];

/**
 * Every judging unit: Map unit -> { unit, file, reference_fix_shown, judges,
 * judgements (valid), tasks: Map setKey -> task, sets: Map setKey -> Map run_id -> median overall,
 * rankings: Map setKey -> [Map run_id -> rank], one per valid judgement }.
 */
export function loadJudging(root = BENCH_ROOT) {
  const dir = join(root, 'records', 'judging');
  const units = new Map();
  for (const f of readdirSync(dir)
    .filter((x) => x.endsWith('.jsonl'))
    .sort()) {
    const rel = `records/judging/${f}`;
    const scores = new Map(); // unit -> set -> run_id -> [overall]
    for (const j of readRows(rel, root)) {
      const unit = j.round ? `${j.council}/${j.round}` : j.council;
      if (!units.has(unit))
        units.set(unit, {
          unit,
          file: rel,
          reference_fix_shown: j.rubric.reference_fix_shown,
          judges: new Set(),
          judgements: 0,
          tasks: new Map(),
          sets: new Map(),
          rankings: new Map(),
        });
      const u = units.get(unit);
      if (!j.valid) continue;
      u.judgements++;
      u.judges.add(j.judge);
      u.tasks.set(j.set, j.task);
      if (!scores.has(unit)) scores.set(unit, new Map());
      const bySet = scores.get(unit);
      if (!bySet.has(j.set)) bySet.set(j.set, new Map());
      if (!u.rankings.has(j.set)) u.rankings.set(j.set, []);
      u.rankings.get(j.set).push(new Map(j.candidates.filter((c) => c.rank != null).map((c) => [c.run_id, c.rank])));
      for (const c of j.candidates) {
        if (!c.scores) continue;
        const m = bySet.get(j.set);
        if (!m.has(c.run_id)) m.set(c.run_id, []);
        m.get(c.run_id).push(c.scores.overall);
      }
    }
    for (const [unit, bySet] of scores) {
      const u = units.get(unit);
      for (const [set, m] of bySet) u.sets.set(set, new Map([...m].map(([run, xs]) => [run, median(xs)])));
    }
  }
  for (const u of units.values()) u.judges = [...u.judges].sort();
  return units;
}

/** The set medians of the runs in `runIds` per unit: Map unit -> Map set -> score. */
export function scoresFor(units, runIds) {
  const out = new Map();
  for (const u of units.values()) {
    const m = new Map();
    for (const [set, runs] of u.sets) for (const [run, s] of runs) if (runIds.has(run)) m.set(set, s);
    if (m.size) out.set(u.unit, m);
  }
  return out;
}

/**
 * Per unit and set, the share of judgements that rank a run of `runsA` above
 * one of `runsB`: Map unit -> Map set -> share, over the judgements that
 * ranked both. Ranks have no ties; 1 is best.
 */
export function preferencesFor(units, runsA, runsB) {
  const out = new Map();
  for (const u of units.values()) {
    const m = new Map();
    for (const [set, rankings] of u.rankings) {
      const above = [];
      for (const ranks of rankings) {
        const of = (runs) => [...ranks].filter(([run]) => runs.has(run)).map(([, rank]) => rank);
        for (const a of of(runsA)) for (const b of of(runsB)) above.push(a < b ? 1 : 0);
      }
      if (above.length) m.set(set, mean(above));
    }
    if (m.size) out.set(u.unit, m);
  }
  return out;
}

/**
 * One value per task from one value per set: the mean over the task's sets.
 * `values` is Map set -> number and `tasks` Map set -> task. A task judged in
 * several sets (one per trial) is one observation, as in every other interval.
 */
export function perTask(values, tasks) {
  const by = Map.groupBy(values, ([set]) => tasks.get(set));
  return new Map([...by].map(([t, xs]) => [t, mean(xs.map(([, v]) => v))]));
}

const unitRank = (u) => {
  const i = UNIT_ORDER.indexOf(u);
  return i === -1 ? UNIT_ORDER.length : i;
};

/** The unit with the most sets, ties broken by UNIT_ORDER. `sizes` is Map unit -> count. */
export function primaryUnit(sizes) {
  return [...sizes].sort((a, b) => b[1] - a[1] || unitRank(a[0]) - unitRank(b[0]))[0]?.[0] ?? null;
}

/** The units whose judges ranked these runs and gave no scores: [{ unit, file, sets }], in the order of `primaryUnit`. */
export function rankedOnly(units, runIds) {
  return [...units.values()]
    .filter((u) => !u.sets.values().some((scores) => scores.size))
    .map((u) => ({
      unit: u.unit,
      file: u.file,
      sets: u.rankings
        .values()
        .filter((rs) => rs.some((ranks) => ranks.keys().some((run) => runIds.has(run))))
        .toArray().length,
    }))
    .filter((u) => u.sets)
    .sort((a, b) => b.sets - a.sets || unitRank(a.unit) - unitRank(b.unit));
}

/** Scored summary of one configuration: { primary, units: [...] } or null when judges never scored it. */
export function judgedSummary(units, runIds) {
  const by = scoresFor(units, runIds);
  if (!by.size) return null;
  const list = [...by]
    .map(([unit, m]) => {
      const u = units.get(unit);
      return {
        unit,
        file: u.file,
        sets: m.size,
        mean: mean([...m.values()]),
        judges: u.judges,
        reference_fix_shown: u.reference_fix_shown,
      };
    })
    .sort((a, b) => unitRank(a.unit) - unitRank(b.unit));
  const primary = primaryUnit(new Map(list.map((x) => [x.unit, x.sets])));
  return { primary, units: list };
}
