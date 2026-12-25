// Compares two settings on the same tasks: tasks solved, cost per attempt, and
// the change in each with a 95% interval that resamples tasks. Used by
// analysis/scripts/compare-settings.mjs; analysis/README.md ("Compare two
// settings") states the definitions in words.
//
// Inputs are run lists: a CSV with the columns task, run_id, resolved (0/1) and
// estimated_usd (like the report CSVs), or a harness results.jsonl. Rows of a
// JSONL file go through rule 1 of analysis/lib/selection.mjs (one row per run
// id) and void rows are dropped (rule 2); rules 4 and 5 are not applied.
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { isVoid } from '../../harness/lib/render.mjs';
import { readJsonl } from '../../harness/lib/util.mjs';
import { chooseRows, taskOf } from './selection.mjs';
import { bootstrap, mean, pairedDiff, round, sum } from './stats.mjs';

/** The bootstrap labels; fixed, so the intervals of a comparison never change. */
export const LABEL = 'compare-settings/cost-change';
export const SOLVED_LABEL = 'compare-settings/solved-change';

/** A problem with the request (arguments, filters, file types). */
export class UsageError extends Error {}
/** A problem with the data the request names. */
export class CompareError extends Error {}

// --- filters ---------------------------------------------------------------

/** `field=value,field=value` as [{ field, value }]; every pair must match. Values cannot contain a comma. */
export function parseFilter(text, flag = 'filter') {
  if (typeof text !== 'string' || !text.trim())
    throw new UsageError(`${flag}: empty filter; write field=value[,field=value]`);
  const seen = new Set();
  return text.split(',').map((part) => {
    const eq = part.indexOf('=');
    const field = eq > 0 ? part.slice(0, eq) : '';
    const value = eq > 0 ? part.slice(eq + 1) : '';
    if (!/^[A-Za-z_][\w.-]*$/.test(field) || value === '')
      throw new UsageError(`${flag}: malformed filter "${text}" (at "${part}"); write field=value[,field=value]`);
    if (seen.has(field)) throw new UsageError(`${flag}: field ${field} appears twice in "${text}"`);
    seen.add(field);
    return { field, value };
  });
}

const matches = (attempt, filter) =>
  filter.every(({ field, value }) => field in attempt.fields && String(attempt.fields[field]) === value);

// --- CSV -------------------------------------------------------------------

/** A CSV (RFC 4180 quoting: "a,b", "" for a quote) as { header, rows }, the rows being objects keyed by the header. */
export function parseCsv(text, name = 'CSV') {
  const records = [];
  let row = [];
  let cell = '';
  let line = 1;
  let rowLine = 1;
  let i = 0;
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const endRow = () => {
    row.push(cell);
    cell = '';
    if (!(row.length === 1 && row[0] === '')) records.push({ line: rowLine, cells: row });
    row = [];
    rowLine = line;
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '"' && cell === '') {
      i++;
      for (;;) {
        if (i >= s.length) throw new CompareError(`${name}: line ${rowLine}: a quoted field is never closed`);
        if (s[i] === '"') {
          if (s[i + 1] === '"') {
            cell += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        if (s[i] === '\n') line++;
        cell += s[i++];
      }
      if (i < s.length && s[i] !== ',' && s[i] !== '\n' && s[i] !== '\r')
        throw new CompareError(`${name}: line ${line}: text after a closing quote`);
    } else if (c === '"') {
      throw new CompareError(`${name}: line ${line}: a quote inside an unquoted field`);
    } else if (c === ',') {
      row.push(cell);
      cell = '';
      i++;
    } else if (c === '\r') {
      i++;
    } else if (c === '\n') {
      i++;
      line++;
      endRow();
    } else {
      cell += c;
      i++;
    }
  }
  if (cell !== '' || row.length) endRow();
  if (!records.length) throw new CompareError(`${name}: empty file (no header)`);
  const header = records[0].cells;
  if (header.some((h) => h === '') || new Set(header).size !== header.length)
    throw new CompareError(`${name}: the header has an empty or repeated column name`);
  const rows = records.slice(1).map(({ line: at, cells }) => {
    if (cells.length !== header.length)
      throw new CompareError(`${name}: line ${at} has ${cells.length} fields, the header has ${header.length}`);
    return Object.fromEntries(header.map((h, k) => [h, cells[k]]));
  });
  return { header, rows };
}

// --- inputs ------------------------------------------------------------------

const scalar = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const flat = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => scalar(v)));
const REQUIRED_CSV = ['task', 'run_id', 'resolved', 'estimated_usd'];

function outcomeOfCsv(v) {
  const t = String(v ?? '')
    .trim()
    .toLowerCase();
  return t === '1' || t === 'true' ? 1 : t === '0' || t === 'false' ? 0 : null;
}
const costOfCsv = (v) => {
  const t = String(v ?? '').trim();
  const n = t === '' ? NaN : Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const outcomeOfRow = (r) =>
  typeof r.resolved === 'boolean' ? Number(r.resolved) : typeof r.pass === 'boolean' ? Number(r.pass) : null;
const costOfRow = (r) =>
  typeof r.usage?.cost_usd_est === 'number' && Number.isFinite(r.usage.cost_usd_est) && r.usage.cost_usd_est >= 0
    ? r.usage.cost_usd_est
    : null;

/**
 * The attempts of one file: { path, attempts, runIds } with attempts
 * [{ run_id, task, resolved (1, 0 or null), cost (number or null), void, fields, source }].
 * A CSV is one attempt per row (a repeated run_id is an error). A JSONL file
 * holds several rows per run id; rule 1 of selection.mjs picks the row of each.
 */
export function readAttempts(path) {
  const ext = extname(path).toLowerCase();
  if (ext !== '.csv' && ext !== '.jsonl')
    throw new UsageError(`${path}: unsupported file type "${ext}"; use .csv or .jsonl`);
  let text;
  if (ext === '.csv') {
    try {
      text = readFileSync(path, 'utf8');
    } catch (e) {
      throw new CompareError(`${path}: cannot read (${e.code ?? e.message})`);
    }
    const { header, rows } = parseCsv(text, path);
    const missing = REQUIRED_CSV.filter((c) => !header.includes(c));
    if (missing.length) throw new CompareError(`${path}: the CSV has no column ${missing.join(', ')}`);
    const seen = new Set();
    const attempts = [];
    for (const [k, row] of rows.entries()) {
      const where = `${path}: row ${k + 2}`;
      if (!row.run_id.trim()) throw new CompareError(`${where} has no run_id`);
      if (!row.task.trim()) throw new CompareError(`${where} (${row.run_id}) has no task`);
      if (seen.has(row.run_id)) throw new CompareError(`${path}: run_id ${row.run_id} appears twice`);
      seen.add(row.run_id);
      attempts.push({
        run_id: row.run_id,
        task: row.task,
        resolved: outcomeOfCsv(row.resolved),
        cost: costOfCsv(row.estimated_usd),
        void: false,
        fields: row,
        source: path,
      });
    }
    return { path, attempts, runIds: seen };
  }
  let rows;
  try {
    rows = readJsonl(path, { strict: true });
  } catch (e) {
    throw new CompareError(
      e.code === 'ENOENT' || e.code === 'EISDIR' || e.code === 'EACCES'
        ? `${path}: cannot read (${e.code})`
        : e.message.startsWith(path)
          ? e.message
          : `${path}: ${e.message}`,
    );
  }
  rows.forEach((r, k) => {
    if (r === null || typeof r !== 'object' || Array.isArray(r))
      throw new CompareError(`${path}: line ${k + 1} is not an object`);
    if (typeof r.run_id !== 'string' || !r.run_id) throw new CompareError(`${path}: line ${k + 1} has no run_id`);
  });
  let chosen;
  let neverAttempted;
  try {
    ({ chosen, neverAttempted } = chooseRows(rows));
  } catch (e) {
    throw new CompareError(`${path}: ${e.message}`);
  }
  const runIds = new Set([...chosen.map((r) => r.run_id), ...neverAttempted]);
  const attempts = chosen.map((r) => {
    const task = taskOf(r);
    if (typeof task !== 'string' || !task) throw new CompareError(`${path}: run ${r.run_id} has no task (or fixture)`);
    return {
      run_id: r.run_id,
      task,
      resolved: outcomeOfRow(r),
      cost: costOfRow(r),
      void: isVoid(r),
      fields: { ...flat(r), ...(r.provenance?.source ? { source: r.provenance.source } : {}) },
      source: path,
    };
  });
  return { path, attempts, runIds };
}

/**
 * Reads and pools the files. A run list (CSV) and a results file (JSONL) can hold the same run: the file named first
 * supplies it. Any other run_id in two files is an error.
 */
export function readInputs(paths) {
  if (!paths.length) throw new UsageError('no input file; name one or more .csv or .jsonl files');
  const attempts = [];
  const owner = new Map();
  for (const p of paths) {
    const f = readAttempts(p);
    const known = new Map(attempts.map((a) => [a.run_id, a]));
    const repeated = new Set();
    for (const id of f.runIds) {
      if (!owner.has(id)) {
        owner.set(id, p);
        continue;
      }
      const [first, again] = [known.get(id), f.attempts.find((a) => a.run_id === id)];
      if (extname(owner.get(id)).toLowerCase() === extname(p).toLowerCase() || !first || first.task !== again?.task)
        throw new CompareError(`run_id ${id} appears in ${owner.get(id)} and in ${p}`);
      repeated.add(id);
    }
    attempts.push(...f.attempts.filter((a) => !repeated.has(a.run_id)));
  }
  return attempts;
}

// --- the comparison ------------------------------------------------------------

const names = (xs, n = 5) => `${xs.slice(0, n).join(', ')}${xs.length > n ? `, … (${xs.length} in all)` : ''}`;

/** Per-task figures of one side: { n, share (resolved share), cost (mean cost) }. */
function perTask(attempts) {
  const by = new Map();
  for (const a of attempts) {
    if (!by.has(a.task)) by.set(a.task, []);
    by.get(a.task).push(a);
  }
  return new Map(
    [...by].map(([task, xs]) => [
      task,
      { n: xs.length, share: sum(xs.map((x) => x.resolved)) / xs.length, cost: mean(xs.map((x) => x.cost)) },
    ]),
  );
}

/**
 * Compares sides A and B on the tasks both have a counted attempt for.
 * `a`, `b` and `where` are filters (parseFilter). B is the baseline.
 * Returns the figures; see formatReport for the text.
 */
export function compareAttempts(attempts, { a, b, where = [] }) {
  const w = where.flat();
  for (const { field } of [...a, ...b, ...w]) {
    if (!attempts.some((x) => field in x.fields)) throw new CompareError(`no input row has a scalar field "${field}"`);
  }
  const base = attempts.filter((x) => matches(x, w));
  const sideA = base.filter((x) => matches(x, a));
  const sideB = base.filter((x) => matches(x, b));
  const textA = [...a, ...w].map((f) => `${f.field}=${f.value}`).join(',');
  const textB = [...b, ...w].map((f) => `${f.field}=${f.value}`).join(',');
  if (!sideA.length) throw new CompareError(`side A (${textA}) matches no attempt`);
  if (!sideB.length) throw new CompareError(`side B (${textB}) matches no attempt`);
  const both = sideA.filter((x) => sideB.includes(x));
  if (both.length)
    throw new CompareError(
      `${both.length} attempt(s) match both sides (${names(both.map((x) => x.run_id))}); make the filters exclusive`,
    );
  const voidA = sideA.filter((x) => x.void).length;
  const voidB = sideB.filter((x) => x.void).length;
  const countedA = sideA.filter((x) => !x.void);
  const countedB = sideB.filter((x) => !x.void);
  for (const [side, xs] of [
    ['A', countedA],
    ['B', countedB],
  ]) {
    const noOutcome = xs.filter((x) => x.resolved == null).map((x) => x.run_id);
    if (noOutcome.length)
      throw new CompareError(
        `side ${side}: ${noOutcome.length} attempt(s) with no readable outcome (${names(noOutcome)})`,
      );
    const noCost = xs.filter((x) => x.cost == null).map((x) => x.run_id);
    if (noCost.length)
      throw new CompareError(
        `side ${side}: ${noCost.length} attempt(s) with a missing or invalid cost (${names(noCost)})`,
      );
  }
  const ta = perTask(countedA);
  const tb = perTask(countedB);
  const shared = [...ta.keys()].filter((t) => tb.has(t)).sort();
  const sharedSet = new Set(shared);
  const onlyA = [...ta.keys()].filter((t) => !tb.has(t)).sort();
  const onlyB = [...tb.keys()].filter((t) => !ta.has(t)).sort();
  if (!shared.length) {
    throw new CompareError(
      `no task has a counted attempt on both sides (A: ${ta.size} tasks, B: ${tb.size} tasks, ${voidA} and ${voidB} void attempts left out)`,
    );
  }
  const clusters = shared.map((t) => ({ task: t, a: ta.get(t), b: tb.get(t) }));
  const stats = (cs) => ({
    solvedA: sum(cs.map((c) => c.a.share)),
    solvedB: sum(cs.map((c) => c.b.share)),
    usdA: mean(cs.map((c) => c.a.cost)),
    usdB: mean(cs.map((c) => c.b.cost)),
  });
  const point = stats(clusters);
  const change = point.usdB > 0 ? point.usdA / point.usdB - 1 : null;
  let interval = null;
  let intervalNote = null;
  if (change == null) intervalNote = 'baseline cost is 0';
  else if (shared.length < 2) intervalNote = 'fewer than two shared tasks';
  else {
    let degenerate = false;
    const ci = bootstrap(
      clusters,
      (s) => {
        const usdB = mean(s.map((c) => c.b.cost));
        if (!(usdB > 0)) {
          degenerate = true;
          return 0;
        }
        return mean(s.map((c) => c.a.cost)) / usdB - 1;
      },
      LABEL,
    );
    if (degenerate) intervalNote = 'some resamples have a baseline cost of 0';
    else if (!ci || !ci.every(Number.isFinite)) intervalNote = 'not computable';
    else interval = ci;
  }
  const solved = pairedDiff(
    clusters.map((c) => ({ a: c.a.share, b: c.b.share })),
    SOLVED_LABEL,
    { range: [-1, 1] },
  );
  return {
    textA,
    textB,
    tasks: shared.length,
    onlyA,
    onlyB,
    voided: { a: voidA, b: voidB },
    attempts: {
      a: countedA.filter((x) => sharedSet.has(x.task)).length,
      b: countedB.filter((x) => sharedSet.has(x.task)).length,
    },
    solved: { a: point.solvedA, b: point.solvedB },
    solvedChange: solved.diff,
    solvedInterval: solved.ci,
    usd: { a: point.usdA, b: point.usdB },
    change,
    interval,
    intervalNote,
    // One entry per shared task, in task order: the attempts, the resolved share and the mean cost of each side.
    perTask: clusters.map((c) => ({
      task: c.task,
      a: { n: c.a.n, share: c.a.share, cost: c.a.cost },
      b: { n: c.b.n, share: c.b.share, cost: c.b.cost },
    })),
  };
}

/** Reads the files and compares. `filters` are the text of --a, --b and --where (an array of texts). */
export function compareFiles(paths, { a, b, where = [] }) {
  const parsed = {
    a: parseFilter(a, '--a'),
    b: parseFilter(b, '--b'),
    where: where.map((t) => parseFilter(t, '--where')),
  };
  return compareAttempts(readInputs(paths), parsed);
}

// --- output --------------------------------------------------------------------

const pct = (x) => {
  const v = round(x * 100, 0);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
};
const points = (x) => {
  const v = round(x * 100, 1);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
};
const num = (x) => String(Number(x.toFixed(2)));
const usd = (x) => x.toFixed(3);

/** The comparison as plain text. */
export function formatReport(r) {
  const change =
    r.change == null
      ? 'unavailable (baseline cost is 0)'
      : `${pct(r.change)}% (95% interval ${r.interval ? `${pct(r.interval[0])}% to ${pct(r.interval[1])}%` : `unavailable: ${r.intervalNote}`})`;
  const rows = [
    ['', 'A', 'B'],
    ['Attempts counted', String(r.attempts.a), String(r.attempts.b)],
    ['Solved', num(r.solved.a), num(r.solved.b)],
    ['USD per attempt', usd(r.usd.a), usd(r.usd.b)],
  ];
  const w = [0, 1, 2].map((k) => Math.max(...rows.map((x) => x[k].length)));
  const table = rows.map((x) => `${x[0].padEnd(w[0])}  ${x[1].padStart(w[1])}  ${x[2].padStart(w[2])}`.trimEnd());
  const side = (label, tasks) => [
    `Tasks only ${label} ran: ${tasks.length}${tasks.length ? ' (left out of every figure)' : ''}`,
    ...tasks.map((t) => `  ${t}`),
  ];
  return [
    `A: ${r.textA}`,
    `B: ${r.textB} (baseline)`,
    `Tasks compared: ${r.tasks} (a counted attempt on each side; every task weighs the same)`,
    '',
    ...table,
    '',
    `Change in tasks solved, A − B: ${points(r.solvedChange)} points (95% interval ${r.solvedInterval ? r.solvedInterval.map(points).join(' to ') : 'unavailable: fewer than two shared tasks'})`,
    `Change in cost, A / B − 1: ${change}`,
    '',
    ...side('A', r.onlyA),
    ...side('B', r.onlyB),
    `Void attempts left out: A ${r.voided.a}, B ${r.voided.b}`,
    '',
  ].join('\n');
}
