// The entry screen (docs/guides/configurations.md, "Screen first"): a new
// configuration against published runs of a single model, on all 44
// SWE-rebench tasks, before any ranked run. Used by analysis/scripts/screen.mjs.
// The figures are those of analysis/lib/compare.mjs: every task weighs the same.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { CompareError, compareAttempts, formatReport, parseFilter, readInputs } from './compare.mjs';
import { CHANGING24_FILE } from './selection.mjs';

/**
 * The screen's schedule and rule. `trials` holds for the tasks of
 * `repeatsFile` and `otherTrials` for the rest of the suite. `cut` is a change
 * in the share of tasks solved, `cheaper` the smallest saving in cost per
 * attempt that keeps a configuration inside the cut lines.
 */
export const SCREEN = Object.freeze({
  suiteFile: 'tasks/sets/swe-rebench.json',
  repeatsFile: CHANGING24_FILE,
  trials: 2,
  otherTrials: 1,
  cut: 0.025,
  cheaper: 0.1,
});

const tasksOf = (rel) => JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8')).tasks;
const exact = (x) => Math.round(x * 1e9) / 1e9;
const points = (x) => (Math.abs(x) * 100).toFixed(1);
const percent = (x) => Math.round(Math.abs(x) * 100);

/** The rule: { verdict: 'go on' | 'abandon', reason }. Both changes are A against B, the baseline. */
export function screenVerdict(solvedChange, costChange) {
  const d = exact(solvedChange);
  const c = exact(costChange);
  const cut = points(SCREEN.cut);
  if (d > SCREEN.cut) return { verdict: 'go on', reason: `solved ${points(d)} points more (above +${cut})` };
  if (d < -SCREEN.cut) return { verdict: 'abandon', reason: `solved ${points(d)} points fewer (below −${cut})` };
  const need = `at least ${percent(SCREEN.cheaper)}% needed`;
  return c <= -SCREEN.cheaper
    ? { verdict: 'go on', reason: `within ${cut} points and ${percent(c)}% cheaper (${need})` }
    : {
        verdict: 'abandon',
        reason: `within ${cut} points and ${c < 0 ? `only ${percent(c)}% cheaper` : 'not cheaper'} (${need})`,
      };
}

const list = (xs, n = 5) => `${xs.slice(0, n).join(', ')}${xs.length > n ? `, … (${xs.length} in all)` : ''}`;

/**
 * Screens side A against side B. A must hold exactly the screen's runs: two
 * on each task of `repeatsFile`, one on each other task of the suite. B must
 * have a counted attempt on every task. Returns the comparison with `verdict`
 * and `reason`.
 */
export function screenAttempts(attempts, filters) {
  const r = compareAttempts(attempts, filters);
  const suite = tasksOf(SCREEN.suiteFile);
  const repeats = new Set(tasksOf(SCREEN.repeatsFile));
  const inSuite = new Set(suite);
  const stray = [...r.perTask.map((t) => t.task), ...r.onlyA, ...r.onlyB].filter((t) => !inSuite.has(t));
  if (stray.length) throw new CompareError(`tasks outside ${SCREEN.suiteFile}: ${list(stray)}`);
  const missing = suite.filter((t) => !r.perTask.some((x) => x.task === t));
  if (missing.length) {
    const noA = missing.filter((t) => !r.onlyA.includes(t));
    const noB = missing.filter((t) => !r.onlyB.includes(t));
    throw new CompareError(
      [
        `the screen needs all ${suite.length} tasks on both sides`,
        noA.length ? `A has no counted attempt on ${list(noA)}` : null,
        noB.length ? `B has no counted attempt on ${list(noB)}` : null,
      ]
        .filter(Boolean)
        .join('; '),
    );
  }
  const off = r.perTask
    .map((t) => ({ ...t, want: repeats.has(t.task) ? SCREEN.trials : SCREEN.otherTrials }))
    .filter((t) => t.a.n !== t.want)
    .map((t) => `${t.task} (${t.a.n}, not ${t.want})`);
  if (off.length)
    throw new CompareError(
      `A must have ${SCREEN.trials} counted attempts on each task of ${SCREEN.repeatsFile} and ${SCREEN.otherTrials} on each other task: ${list(off)}`,
    );
  if (r.change == null) throw new CompareError('the cost of B is 0, so the cost rule cannot be applied');
  return { ...r, ...screenVerdict(r.solvedChange, r.change) };
}

/** Reads the files and screens. `a`, `b` and `where` are filter texts, as in compare-settings. */
export function screenFiles(paths, { a, b, where = [] }) {
  return screenAttempts(readInputs(paths), {
    a: parseFilter(a, '--a'),
    b: parseFilter(b, '--b'),
    where: where.map((t) => parseFilter(t, '--where')),
  });
}

/** The comparison as plain text, with the verdict last. */
export const formatScreen = (r) => `${formatReport(r)}Screen: ${r.verdict}. A ${r.reason}.\n`;
