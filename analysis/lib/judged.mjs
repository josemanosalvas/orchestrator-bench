// Judged patch quality from records/judging/*.jsonl, one rule for every
// council: the median `overall` score of a candidate across the valid
// judgements of its set (every judge and order), then the mean over sets.
// A judging unit is one council, or one round of the long council (its rounds
// judged different tasks with different judges).
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { readRows } from './selection.mjs';
import { mean, median } from './stats.mjs';

/** Tie-break order of units when a configuration is judged in several with equally many sets. */
export const UNIT_ORDER = [
  'swebench-pro-hard51', 'swebench-pro-thinking-screen', 'swebench-pro-hard51-noref', 'swe-rebench',
  'long-vague-session/r1', 'long-vague-session/r2', 'long-vague-session/r3', 'long-vague-session/r4',
];

/**
 * Every judging unit: Map unit -> { unit, file, reference_fix_shown, judges,
 * judgements (valid), sets: Map setKey -> Map run_id -> median overall }.
 */
export function loadJudging(root = BENCH_ROOT) {
  const dir = join(root, 'records', 'judging');
  const units = new Map();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    const rel = `records/judging/${f}`;
    const scores = new Map(); // unit -> set -> run_id -> [overall]
    for (const j of readRows(rel, root)) {
      const unit = j.round ? `${j.council}/${j.round}` : j.council;
      if (!units.has(unit)) units.set(unit, { unit, file: rel, reference_fix_shown: j.rubric.reference_fix_shown, judges: new Set(), judgements: 0, judgements_total: 0, sets: new Map() });
      const u = units.get(unit);
      u.judgements_total++;
      if (!j.valid) continue;
      u.judgements++; u.judges.add(j.judge);
      if (!scores.has(unit)) scores.set(unit, new Map());
      const bySet = scores.get(unit);
      if (!bySet.has(j.set)) bySet.set(j.set, new Map());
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

const unitRank = (u) => { const i = UNIT_ORDER.indexOf(u); return i === -1 ? UNIT_ORDER.length : i; };

/** The unit with the most sets, ties broken by UNIT_ORDER. `sizes` is Map unit -> count. */
export function primaryUnit(sizes) {
  return [...sizes].sort((a, b) => b[1] - a[1] || unitRank(a[0]) - unitRank(b[0]))[0]?.[0] ?? null;
}

/** Judged summary of one configuration: { primary, units: [...] } or null when never judged. */
export function judgedSummary(units, runIds) {
  const by = scoresFor(units, runIds);
  if (!by.size) return null;
  const list = [...by].map(([unit, m]) => {
    const u = units.get(unit);
    return { unit, file: u.file, sets: m.size, mean: mean([...m.values()]), judges: u.judges, reference_fix_shown: u.reference_fix_shown };
  }).sort((a, b) => unitRank(a.unit) - unitRank(b.unit));
  const primary = primaryUnit(new Map(list.map((x) => [x.unit, x.sets])));
  return { primary, units: list };
}
