#!/usr/bin/env node
// Score runs and apply the pre-registered per-task decision rule. Every constant comes from prereg.json.
import { existsSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { JUDGE_ITEMS, summarizeTestOutput } from './blind.mjs';
import { voidReasonProblems } from './voids.mjs';
import { isMain, parseArgs, readJson, usage, writeJson } from './lib.mjs';

const HELP = `
usage: score.mjs --sealed <sealed.json> --voids <voids.json> --judge-scores <scores.json> --prereg <prereg.json>
                 [--out <scorecard.json>] [--md <scorecard.md>]

Reads, for each agent run in the sealed mapping, <run dir>/probe.json,
run.json and audit.json; for each control (blind.mjs), its probe file.

Voids: the file voids.mjs wrote (keyed by run dir). It must have been created
before the sealed mapping, or scoring fails. Every reason must be in prereg
void_reasons. A judge may also void an entry ({ "void": "<reason id>" }, same list).

Judge scores: the scores-template.json blind.mjs wrote, filled in: per id,
items scope, conventions, tests and robustness, each { "score": 0 or 1,
"reason": "<one sentence>" }; the judge's points are their sum. prereg
judge_points must equal the number of items.

Regression: only the scored existing checks (probe.json "checks", run with
markdown_under_test removed) count. The checks on the tree as the agent left
it are shown as "docs kept in sync" and never scored.

prereg.json (every field required unless marked optional):
  schema                     "ablation/prereg@3"
  probe_points               points for passing every hidden probe (scaled by the fraction passed)
  regression_penalty         subtracted when a scored existing check fails after the run
  score_floor                floor applied after the penalty, before the judge score
  judge_points               maximum judge score; must equal the number of judge items
  threshold                  per-task difference in M that counts as help or harm
  epsilon                    tolerance for the threshold comparisons (floating point)
  conditions_by_size         condition labels ordered from least to most text
  replicate_aggregate        "median" or "mean": M(X, t) over the replicates of X on t
  replicates_required        valid runs needed per (task, condition): replicates 1..n, each with a valid attempt
  max_replacements_per_cell  replacement attempts drive.mjs may add for a voided cell
  void_reasons               the closed list of reason ids that can void a run (voids.mjs)
  markdown_under_test        paths or globs deleted before the scored checks (probe.mjs)
  tasks                      optional: task ids the rule is applied over (default: every task seen)

Rule, per task: for a larger condition L against a smaller S, the delta on task
t is M(L, t) - M(S, t). It "helped" when delta >= threshold - epsilon, "hurt"
when delta <= -(threshold - epsilon), and otherwise shows "no difference at
this threshold". L's extra text is kept only if it helped on at least one task
and hurt on none. M(X, t) exists only when each replicate 1..replicates_required
of X on t has a valid run (the lowest valid attempt counts); otherwise the task
is "undefined" for every pair involving X, and L is not kept. A valid attempt
in the voids file (one with task, condition, replicate and attempt) that is not
among the scored runs still counts toward its replicate: the card lists it under
"unjudged", and scoring fails if a cell it is counted in would otherwise have
an M. Start from the
first condition; test each next one against the survivor. The scorecard also
prints every larger-against-smaller pair, marking those the decision used.
`;

const AGG = {
  median: (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  },
  mean: (xs) => xs.reduce((a, b) => a + b, 0) / xs.length,
};
const PREREG_FIELDS = ['schema', 'probe_points', 'regression_penalty', 'score_floor', 'judge_points', 'threshold', 'epsilon', 'conditions_by_size', 'replicate_aggregate', 'replicates_required', 'max_replacements_per_cell', 'void_reasons', 'markdown_under_test', 'tasks', 'notes'];

/** Problems with a prereg object (empty when valid). */
export function validatePrereg(p) {
  const q = [];
  if (!p || typeof p !== 'object') return ['prereg must be an object'];
  if (p.schema !== 'ablation/prereg@3') q.push('schema must be "ablation/prereg@3"');
  for (const k of ['probe_points', 'regression_penalty', 'score_floor', 'judge_points', 'threshold', 'epsilon']) {
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k])) q.push(`${k} must be a number`);
  }
  if (typeof p.epsilon === 'number' && p.epsilon < 0) q.push('epsilon must be >= 0');
  if (typeof p.threshold === 'number' && typeof p.epsilon === 'number' && p.threshold - p.epsilon <= 0) q.push('threshold must exceed epsilon');
  if (!Array.isArray(p.conditions_by_size) || p.conditions_by_size.length < 1 || new Set(p.conditions_by_size).size !== p.conditions_by_size.length) q.push('conditions_by_size must be a non-empty list of distinct labels');
  if (!(p.replicate_aggregate in AGG)) q.push('replicate_aggregate must be "median" or "mean"');
  if (!Number.isInteger(p.replicates_required) || p.replicates_required < 1) q.push('replicates_required must be an integer >= 1');
  if (!Number.isInteger(p.max_replacements_per_cell) || p.max_replacements_per_cell < 0) q.push('max_replacements_per_cell must be an integer >= 0');
  q.push(...voidReasonProblems(p.void_reasons));
  if (!Array.isArray(p.markdown_under_test) || p.markdown_under_test.some((x) => typeof x !== 'string' || !x)) q.push('markdown_under_test must be a list of paths or globs ([] for none)');
  if (p.tasks != null && (!Array.isArray(p.tasks) || !p.tasks.length)) q.push('tasks must be a non-empty list when given');
  for (const k of Object.keys(p)) if (!PREREG_FIELDS.includes(k)) q.push(`unknown field ${k}`);
  return q;
}

const checkJudge = (judge, prereg) => {
  if (typeof judge !== 'number' || !Number.isFinite(judge) || judge < 0 || judge > prereg.judge_points) {
    throw new Error(`judge score ${judge} outside [0, ${prereg.judge_points}]`);
  }
};

/** Score parts of one run. Only the scored checks (docs under test removed) drive the penalty. */
export function runScore(probe, judge, prereg) {
  if (!(probe?.hidden_total > 0)) throw new Error('probe result has no hidden tests');
  checkJudge(judge, prereg);
  const fraction = probe.hidden_passed / probe.hidden_total;
  const probePoints = prereg.probe_points * fraction;
  const regression = (probe.checks ?? []).some((c) => !c.pass);
  const afterPenalty = Math.max(prereg.score_floor, probePoints - (regression ? prereg.regression_penalty : 0));
  return { probe_fraction: fraction, probe_points: probePoints, regression, after_penalty: afterPenalty, judge, total: afterPenalty + judge };
}

/** "Docs kept in sync": the checks on the tree as the agent left it. Descriptive only. */
export function docsInSync(probe) {
  const list = probe?.checks_as_left;
  if (!Array.isArray(list)) return null;
  const failing = list.filter((c) => !c.pass).flatMap((c) => {
    const names = summarizeTestOutput(c.output_tail).failing_tests;
    return names.length ? names.map((n) => `${c.id}: ${n}`) : [c.id];
  });
  return { pass: list.every((c) => c.pass), failing };
}

/** Per-task verdicts for a larger condition against a smaller one. */
export function comparePair(M, larger, smaller, tasks, prereg, valid = null) {
  const bar = prereg.threshold - prereg.epsilon;
  const perTask = tasks.map((t) => {
    const l = M[larger]?.[t], s = M[smaller]?.[t];
    if (l == null || s == null) {
      const short = valid ? [larger, smaller].filter((x) => (valid[x]?.[t]?.have ?? 0) < prereg.replicates_required).map((x) => `${x} has ${valid[x]?.[t]?.have ?? 0} of ${prereg.replicates_required} valid replicates`) : [];
      return { task: t, delta: null, verdict: 'undefined', ...(short.length ? { note: short.join('; ') } : {}) };
    }
    const delta = l - s;
    return { task: t, delta, verdict: delta >= bar ? 'helped' : delta <= -bar ? 'hurt' : 'no difference at this threshold' };
  });
  const helped = perTask.some((x) => x.verdict === 'helped');
  const hurt = perTask.some((x) => x.verdict === 'hurt');
  const undefinedTasks = perTask.filter((x) => x.verdict === 'undefined').map((x) => x.task);
  const kept = helped && !hurt && !undefinedTasks.length;
  const reason = undefinedTasks.length ? `undefined on ${undefinedTasks.join(', ')}` : hurt ? 'hurt on at least one task' : helped ? 'helped on at least one task and hurt on none' : 'helped on no task';
  return { larger, smaller, per_task: perTask, kept, reason };
}

/** Applies the sequential survivor rule with per-task comparisons. */
export function decide(M, tasks, prereg, valid = null) {
  const order = prereg.conditions_by_size;
  let survivor = order[0];
  const steps = [];
  for (const x of order.slice(1)) {
    const c = comparePair(M, x, survivor, tasks, prereg, valid);
    steps.push(c);
    if (c.kept) survivor = x;
  }
  const firstUndefined = tasks.filter((t) => M[order[0]]?.[t] == null);
  return { survivor, steps, ...(firstUndefined.length ? { warning: `${order[0]} has no M on ${firstUndefined.join(', ')}` } : {}) };
}

/**
 * Problems with a filled judge score sheet (blind.mjs scores-template.json),
 * measured against the prereg: judge_points must equal the number of items.
 */
export function validateJudgeSheet(sheet, prereg) {
  const q = [];
  if (sheet?.schema !== 'ablation/judge-scores@1') q.push('judge scores: schema must be "ablation/judge-scores@1"');
  if (JSON.stringify(sheet?.items) !== JSON.stringify(JUDGE_ITEMS)) q.push(`judge scores: items must be ${JUDGE_ITEMS.join(', ')}`);
  else if (prereg.judge_points !== sheet.items.length) q.push(`prereg judge_points (${prereg.judge_points}) must equal the number of judge items (${sheet.items.length})`);
  if (!sheet?.scores || typeof sheet.scores !== 'object') q.push('judge scores: "scores" must be an object');
  return q;
}

/** One id's judge entry: { score } (the sum of the items), { void }, { missing } or { invalid: reason }. */
export function judgeEntry(sheet, id) {
  const v = sheet?.scores?.[id];
  if (v == null) return { missing: true };
  if (typeof v.void === 'string' && v.void.trim()) return { void: v.void };
  let sum = 0;
  for (const k of JUDGE_ITEMS) {
    const item = v[k];
    if (!item || (item.score !== 0 && item.score !== 1)) return { invalid: `item ${k} must have score 0 or 1` };
    if (typeof item.reason !== 'string' || !item.reason.trim() || /\n/.test(item.reason.trim())) return { invalid: `item ${k} needs a one-sentence reason` };
    sum += item.score;
  }
  return { score: sum, items: Object.fromEntries(JUDGE_ITEMS.map((k) => [k, v[k].score])) };
}

/** Fails unless the voids file predates the sealed mapping. */
export function checkVoidsBeforeSealed(voids, sealed) {
  const v = Date.parse(voids?.created_at), s = Date.parse(sealed?.created_at);
  if (!Number.isFinite(v) || !Number.isFinite(s)) throw new Error('voids file and sealed mapping both need created_at');
  if (!(v < s)) throw new Error('the voids file was written after the sealed mapping; void decisions must be made blind');
}

/**
 * @param {{ runs: object[], controls?: object[], judgeScores: object, prereg: object, voids: object }} o
 *   runs: { id, dir, task, condition, replicate, attempt?, probe, run, audit, markdown_files_edited? }
 *   controls: { id, task, control, probe }
 *   voids: the voids.mjs record; voids.runs is keyed by run dir
 */
export function scoreRuns({ runs, controls = [], judgeScores, prereg, voids }) {
  const problems = validatePrereg(prereg);
  if (problems.length) throw new Error(`prereg.json is not valid:\n  ${problems.join('\n  ')}`);
  const sheetProblems = validateJudgeSheet(judgeScores, prereg);
  if (sheetProblems.length) throw new Error(sheetProblems.join('\n'));
  if (!voids?.runs) throw new Error('a voids file (voids.mjs) is required');
  const order = prereg.conditions_by_size;
  const R = prereg.replicates_required;
  const rows = [], voided = [], seen = new Set();
  for (const r of runs) {
    if (!order.includes(r.condition)) throw new Error(`run ${r.id}: condition ${r.condition} is not in conditions_by_size`);
    const key = [resolve(r.dir ?? r.id), r.dir ?? r.id].find((k) => voids.runs[k]);
    const vEntry = voids.runs[key];
    if (!vEntry) throw new Error(`run ${r.id}: not in the voids file`);
    seen.add(key);
    const j = judgeEntry(judgeScores, r.id);
    const reason = vEntry.void ?? j.void ?? null;
    if (reason && !prereg.void_reasons.includes(reason)) throw new Error(`run ${r.id}: void reason ${JSON.stringify(reason)} is not in prereg void_reasons`);
    const base = {
      id: r.id, task: r.task, condition: r.condition, replicate: r.replicate, attempt: r.attempt ?? 0,
      hidden_passed: r.probe?.hidden_passed ?? null, hidden_total: r.probe?.hidden_total ?? null,
      checks_passed: r.probe?.checks_passed ?? null, checks_total: r.probe?.checks_total ?? null,
      docs_in_sync: docsInSync(r.probe),
      cost_usd: r.run?.result?.total_cost_usd ?? null, wall_ms: r.run?.wall_ms ?? null, turns: r.run?.result?.num_turns ?? null,
      markdown_opened: r.audit ? r.audit.markdown_opened.length : null,
      markdown_files_edited: r.markdown_files_edited ?? null,
    };
    if (reason) { voided.push({ ...base, void: reason, void_source: vEntry.void ? vEntry.source ?? 'voids file' : 'judge' }); continue; }
    if (j.missing) throw new Error(`run ${r.id}: no judge score (void it with a listed reason if it should not count)`);
    if (j.invalid) throw new Error(`run ${r.id}: ${j.invalid}`);
    rows.push({ ...base, ...runScore(r.probe, j.score, prereg), judge_items: j.items });
  }
  const controlRows = controls.map((c) => {
    const j = judgeEntry(judgeScores, c.id);
    const row = { id: c.id, task: c.task, control: c.control, hidden_passed: c.probe?.hidden_passed ?? null, hidden_total: c.probe?.hidden_total ?? null, probe_points: c.probe?.hidden_total > 0 ? prereg.probe_points * c.probe.hidden_passed / c.probe.hidden_total : null, checks_passed: c.probe?.checks_passed ?? null, checks_total: c.probe?.checks_total ?? null };
    if (j.void) return { ...row, void: j.void, judge: null, total: null };
    if (j.missing || j.invalid) return { ...row, judge: null, total: null, note: j.missing ? 'no judge score' : j.invalid };
    checkJudge(j.score, prereg);
    return { ...row, judge: j.score, judge_items: j.items, total: c.probe?.hidden_total > 0 ? runScore(c.probe, j.score, prereg).total : null };
  });
  const tasks = prereg.tasks ?? [...new Set(runs.map((r) => r.task))].sort();
  // Valid attempts in the voids file that were not scored (never sent to the judge).
  const unscored = Object.entries(voids.runs)
    .filter(([k, v]) => !seen.has(k) && !v.void && v.task != null && v.condition != null && Number.isInteger(v.replicate) && Number.isInteger(v.attempt))
    .map(([k, v]) => ({ run: basename(k), task: v.task, condition: v.condition, replicate: v.replicate, attempt: v.attempt }));
  // The counted run for each replicate 1..R is its lowest valid attempt.
  const M = {}, valid = {}, unjudged = [];
  for (const row of rows) row.counted = false;
  for (const c of order) {
    M[c] = {}; valid[c] = {};
    for (const t of tasks) {
      const counted = [], missing = [];
      for (let rep = 1; rep <= R; rep++) {
        const pick = [...rows, ...unscored].filter((x) => x.condition === c && x.task === t && x.replicate === rep).sort((a, b) => a.attempt - b.attempt)[0];
        if (!pick) continue;
        if (pick.run) { unjudged.push(pick); missing.push(pick.run); counted.push(null); } else { pick.counted = true; counted.push(pick.total); }
      }
      valid[c][t] = { have: counted.length, required: R };
      if (counted.length === R && missing.length) throw new Error(`${missing.join(', ')}: counted for ${c} on ${t} but has no judge score`);
      M[c][t] = counted.length === R ? AGG[prereg.replicate_aggregate](counted) : null;
    }
  }
  const decision = decide(M, tasks, prereg, valid);
  const used = new Set(decision.steps.map((s) => `${s.larger}>${s.smaller}`));
  const pairs = [];
  for (let i = 1; i < order.length; i++) for (let k = 0; k < i; k++) pairs.push({ ...comparePair(M, order[i], order[k], tasks, prereg, valid), used_in_decision: used.has(`${order[i]}>${order[k]}`) });
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const byCell = (a, b) => cmp(a.task, b.task) || order.indexOf(a.condition) - order.indexOf(b.condition) || a.replicate - b.replicate || a.attempt - b.attempt;
  rows.sort(byCell);
  voided.sort(byCell);
  controlRows.sort((a, b) => cmp(a.task, b.task) || cmp(a.control, b.control));
  unjudged.sort(byCell);
  return { schema: 'ablation/scorecard@3', prereg, tasks, runs: rows, voided, ...(unjudged.length ? { unjudged } : {}), controls: controlRows, valid, M, pairs, decision };
}

const fmt = (x, d = 2) => (x == null ? '—' : typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(d)) : String(x));
const cellName = (r) => `${r.replicate}${r.attempt ? ` (attempt ${r.attempt + 1})` : ''}`;
const esc = (s) => String(s).replace(/\|/g, '\\|');

/** The scorecard as a markdown document. */
export function scorecardMarkdown(card) {
  const L = [];
  const order = card.prereg.conditions_by_size;
  L.push('## Runs', '', '| task | condition | replicate | counted | probes passed | existing checks (scored) | judge | total | docs kept in sync | cost (USD) | wall time (s) | turns | markdown files opened | markdown files edited |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of card.runs) {
    const sync = r.docs_in_sync == null ? '—' : r.docs_in_sync.pass ? 'pass' : `fail: ${esc(r.docs_in_sync.failing.join('; '))}`;
    L.push(`| ${r.task} | ${r.condition} | ${cellName(r)} | ${r.counted ? 'yes' : 'no'} | ${r.hidden_passed}/${r.hidden_total} | ${r.checks_passed}/${r.checks_total}${r.regression ? ' (regression)' : ''} | ${fmt(r.judge)} | ${fmt(r.total)} | ${sync} | ${fmt(r.cost_usd, 4)} | ${fmt(r.wall_ms == null ? null : r.wall_ms / 1000, 0)} | ${fmt(r.turns)} | ${fmt(r.markdown_opened)} | ${fmt(r.markdown_files_edited)} |`);
  }
  L.push('', '## Voided runs', '');
  if (!card.voided.length) L.push('None.');
  else {
    L.push('| task | condition | replicate | reason | source |', '|---|---|---|---|---|');
    for (const v of card.voided) L.push(`| ${v.task} | ${v.condition} | ${cellName(v)} | ${v.void} | ${v.void_source} |`);
  }
  if (card.unjudged?.length) {
    L.push('', '## Valid runs not judged (counted toward valid replicates; their cell has no M)', '', '| task | condition | replicate | run |', '|---|---|---|---|');
    for (const u of card.unjudged) L.push(`| ${u.task} | ${u.condition} | ${cellName(u)} | ${u.run} |`);
  }
  L.push('', '## Controls (not counted in any condition)', '');
  if (!card.controls.length) L.push('None.');
  else {
    L.push('| task | control | probes passed | existing checks | judge | total |', '|---|---|---|---|---|---|');
    for (const c of card.controls) L.push(`| ${c.task} | ${c.control} | ${c.hidden_passed}/${c.hidden_total} | ${c.checks_passed}/${c.checks_total} | ${c.void ? `void: ${c.void}` : fmt(c.judge)} | ${fmt(c.total)} |`);
  }
  L.push('', `## ${card.prereg.replicate_aggregate === 'median' ? 'Medians' : 'Means'} M(X, t) (valid replicates / required)`, '', `| condition | ${card.tasks.join(' | ')} |`, `|---|${card.tasks.map(() => '---|').join('')}`);
  for (const c of order) L.push(`| ${c} | ${card.tasks.map((t) => `${fmt(card.M[c][t])} (${card.valid[c][t].have}/${card.valid[c][t].required})`).join(' | ')} |`);
  L.push('', `## Per-task comparisons (threshold ${fmt(card.prereg.threshold)})`, '', '| larger vs smaller | task | delta | verdict | used in decision |', '|---|---|---|---|---|');
  for (const p of card.pairs) for (const t of p.per_task) L.push(`| ${p.larger} vs ${p.smaller} | ${t.task} | ${fmt(t.delta)} | ${t.verdict}${t.note ? ` (${t.note})` : ''} | ${p.used_in_decision ? 'yes' : 'no'} |`);
  L.push('', '## Decision', '');
  const d = card.decision;
  if (d.warning) L.push(`Warning: ${d.warning}.`, '');
  for (const s of d.steps) L.push(`- ${s.larger} vs ${s.smaller}: ${s.reason} → ${s.kept ? `${s.larger}'s extra text kept` : `${s.smaller} stays`}`);
  L.push('', `**Survivor: ${d.survivor}**`);
  return L.join('\n') + '\n';
}

/** Loads the agent runs and controls named in a sealed mapping. */
export function loadRuns(sealed) {
  const runs = [], controls = [];
  for (const [id, m] of Object.entries(sealed.runs)) {
    if (m.kind === 'control') { controls.push({ id, task: m.task, control: m.control, probe: m.probe ? readJson(m.probe) : null }); continue; }
    const f = (n) => (existsSync(join(m.dir, n)) ? readJson(join(m.dir, n)) : null);
    runs.push({ id, dir: m.dir, task: m.task, condition: m.condition, replicate: m.replicate, attempt: m.attempt ?? 0, markdown_files_edited: m.markdown_files_edited ?? null, probe: f('probe.json'), run: f('run.json'), audit: f('audit.json') });
  }
  return { runs, controls };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a, ['sealed', 'voids', 'judge-scores', 'prereg']);
  try {
    const sealed = readJson(a.sealed), voids = readJson(a.voids);
    checkVoidsBeforeSealed(voids, sealed);
    const card = scoreRuns({ ...loadRuns(sealed), judgeScores: readJson(a['judge-scores']), prereg: readJson(a.prereg), voids });
    const md = scorecardMarkdown(card);
    if (a.out) writeJson(a.out, card);
    if (a.md) writeFileSync(a.md, md);
    process.stdout.write(md);
  } catch (e) {
    console.error(`score: ${e.message}`);
    process.exit(1);
  }
}
