// The statistics of the leaderboard, defined once. analysis/README.md
// ("Statistics") states each definition in words; keep the two in step.
//
// Everything here is deterministic: the bootstrap draws from a seeded PRNG
// whose seed is derived from a fixed base and a label naming the quantity, so
// one number does not change when another is added.

/** Resamples per bootstrap. */
export const BOOTSTRAP_B = 10000;
/** Base seed of every bootstrap (the date the definitions were settled). */
export const BOOTSTRAP_SEED = 20261208;
/** Two-sided level of every interval. */
export const LEVEL = 0.95;
const Z = 1.959963984540054;

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
export function median(xs) {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Wilson score interval for k successes in n trials, [lo, hi]. */
export function wilson(k, n, z = Z) {
  if (!n) return null;
  const p = k / n; const z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

/** 32-bit FNV-1a of a string. */
export function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** mulberry32: a small seeded PRNG returning floats in [0, 1). */
export function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seed of the bootstrap of one labelled quantity. */
export const seedFor = (label) => (BOOTSTRAP_SEED ^ fnv1a(label)) >>> 0;

/**
 * Percentile bootstrap over clusters. `clusters` is an array of opaque items
 * (one per task, or per judged set); `stat(sample)` computes the statistic on
 * a resample (an array of the same length drawn with replacement). Returns
 * [lo, hi] at LEVEL, or null with fewer than two clusters.
 */
export function bootstrap(clusters, stat, label, { B = BOOTSTRAP_B } = {}) {
  const n = clusters.length;
  if (n < 2) return null;
  const rnd = prng(seedFor(label));
  const vals = new Float64Array(B);
  const sample = new Array(n);
  for (let b = 0; b < B; b++) {
    for (let i = 0; i < n; i++) sample[i] = clusters[Math.floor(rnd() * n)];
    vals[b] = stat(sample);
  }
  vals.sort();
  const lo = vals[Math.floor(((1 - LEVEL) / 2) * B)];
  const hi = vals[Math.ceil(((1 + LEVEL) / 2) * B) - 1];
  return [lo, hi];
}

/**
 * The resolved rate of one configuration, over runs (micro: resolved runs /
 * runs, what the reports state) and over tasks (macro: the mean of each
 * task's resolved share), each with a 95% interval:
 *   - every task run once: Wilson over the runs (both rates are the same);
 *   - repeated trials: a percentile bootstrap that resamples tasks, so the
 *     trials of one task stay together (computed once for both rates when
 *     every task has the same number of trials, since they are then equal);
 *   - repeated trials with every run resolved, or none: the bootstrap has no
 *     spread, so the interval is Wilson over tasks (each task one observation,
 *     a conservative count).
 * `perTask` is [{ task, trials, resolved }].
 */
export function resolvedRate(perTask, label) {
  const runs = sum(perTask.map((t) => t.trials));
  const resolved = sum(perTask.map((t) => t.resolved));
  const n = perTask.length;
  const micro = runs ? resolved / runs : null;
  const macro = n ? mean(perTask.map((t) => t.resolved / t.trials)) : null;
  if (!n) return { runs, resolved, micro: null, macro: null };
  const single = perTask.every((t) => t.trials === 1);
  if (single) {
    const ci = wilson(resolved, runs);
    return { runs, resolved, micro: { value: micro, ci, method: 'wilson' }, macro: { value: macro, ci, method: 'wilson' } };
  }
  if (resolved === 0 || resolved === runs) {
    const ci = wilson(resolved === 0 ? 0 : n, n);
    return { runs, resolved, micro: { value: micro, ci, method: 'wilson-over-tasks' }, macro: { value: macro, ci, method: 'wilson-over-tasks' } };
  }
  const macroCi = bootstrap(perTask, (s) => mean(s.map((t) => t.resolved / t.trials)), `${label}/macro`);
  // With equal trials per task the two rates are one number; publish one interval for it (the task average's).
  const equalTrials = perTask.every((t) => t.trials === perTask[0].trials);
  const microCi = equalTrials ? macroCi : bootstrap(perTask, (s) => sum(s.map((t) => t.resolved)) / sum(s.map((t) => t.trials)), `${label}/micro`);
  return { runs, resolved, micro: { value: micro, ci: microCi, method: 'task-bootstrap' }, macro: { value: macro, ci: macroCi, method: 'task-bootstrap' } };
}

/**
 * A paired difference over common clusters: `pairs` is [{ a, b }] with one
 * value per cluster for each side. Returns { n, a, b, diff, ci, excludes_zero }
 * where a and b are the means, diff = mean(a - b), and ci the percentile
 * bootstrap of diff resampling clusters (null with fewer than two).
 */
export function pairedDiff(pairs, label) {
  const n = pairs.length;
  if (!n) return { n: 0, a: null, b: null, diff: null, ci: null, excludes_zero: null };
  const d = pairs.map((p) => p.a - p.b);
  const ci = bootstrap(d, (s) => mean(s), label);
  return {
    n, a: mean(pairs.map((p) => p.a)), b: mean(pairs.map((p) => p.b)), diff: mean(d), ci,
    excludes_zero: ci ? ci[0] > 0 || ci[1] < 0 : null,
  };
}

/**
 * The 2026-12-07 report's HARD-51 and Fable cost rule (records/SELECTION.md,
 * "HARD-51 cost"): the mean cost of each rep rounded to cents, then the mean
 * of those rounded values rounded to cents. Kept only to pin the report's
 * figures; the leaderboard reports the plain mean per run.
 */
export function reportRoundedCost(rows) {
  const reps = [...new Set(rows.map((r) => r.rep))].sort((a, b) => a - b);
  const perRep = reps.map((k) => round(mean(rows.filter((r) => r.rep === k).map((r) => r.usage.cost_usd_est)), 2));
  return round(mean(perRep), 2);
}

/** Round half away from zero to `dp` decimals (for output only, never inside a statistic). */
export function round(x, dp = 4) {
  if (x == null || Number.isNaN(x)) return null;
  const f = 10 ** dp;
  const v = Math.sign(x) * Math.round(Math.abs(x) * f + 1e-9) / f;
  return Object.is(v, -0) ? 0 : v;
}
