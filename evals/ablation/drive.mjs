#!/usr/bin/env node
// Run (task, condition, replicate) cells in a seeded random interleaved order with a concurrency limit.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { auditTranscript } from './audit.mjs';
import { probe } from './probe.mjs';
import { exitStatus, runReplicate } from './run-replicate.mjs';
import { snapshot } from './snapshot.mjs';
import { loadTask } from './task.mjs';
import { validatePrereg } from './score.mjs';
import { applicableReason, decideVoids, detectReasons } from './voids.mjs';
import { REPO_ROOT, cacheRoot, expandHome, isMain, parseArgs, readJson, tildify, usage, writeJson } from './lib.mjs';

const HELP = `
usage: drive.mjs <plan.json> [--dry-run]

plan.json:
  name          experiment name (directory under <cache>/experiments unless "out" is given)
  seed          integer or string; the same seed gives the same order
  concurrency   runs at a time (default 1)
  model, effort, timeout_min (default 60), max_budget_usd (optional), tools (optional)
  repo          optional: repository the condition commits live in (default: this one)
  conditions    { "<label>": "<commit>" }
  tasks         { "<task id>": "<task dir>" }
  prereg        path to prereg.json (markdown_under_test, void_reasons,
                replicates_required, max_replacements_per_cell)
  cells         [{ "task", "condition", "replicate", "attempt"? }], or omit it
                and every task x condition x 1..replicates_required is run.
                A cell with "attempt": k >= 1 is an explicit replacement for a
                voided run (k <= max_replacements_per_cell). A plan with "cells"
                is refused when <out> holds another batch: a schedule.json whose
                initial cells are not exactly this batch's (or that records none),
                or runs.json, attempts.json or voids.json without a schedule.json.
                Give each batch its own "out"; the same batch resumes.
  mask          optional: directories hidden from the agent (run-replicate.mjs --mask;
                "~/" is expanded at run time)
  out           optional: output root
  keep_workspaces  optional: keep each live workspace after its run (default false;
                the run dir always keeps a copy without node_modules)
  outside_read  optional: the outside_read rule used to queue replacements and
                write voids.json, "strict" (default) or "information"
                (voids.mjs --outside-read)

Paths in the plan (prereg, tasks, repo, out) may start with "~/" and are
otherwise relative to the directory holding plan.json, so a committed plan
needs no home directory and works from any working directory.

The cells are shuffled with a seeded PRNG (so conditions are not run in
blocks) and started in that order, at most <concurrency> at once. For each
cell: snapshot the condition's commit into <out>/ws/<opaque id> (the path the
agent sees says nothing about task, condition or replicate), run
run-replicate.mjs into <out>/runs/<opaque id>, then audit and probe it there
(audit.json, probe.json, cell.json with the labels). A cell whose run.json
exists is not run again; missing audit or probe results are filled in. When
the probe fails, its error goes to probe-error.json and the run is void as
probe_missing (replaced like any other void).
When a run is void under the prereg's detectable reasons (voids.mjs), a
replacement attempt for the same cell is inserted at a seeded random position
among the cells not yet started, up to max_replacements_per_cell.
A resume (a schedule.json with the same name, seed and initial cells) keeps
the saved order, replacements queued or run included.
Writes <out>/schedule.json (initial cells, order and status), <out>/runs.json (the input
blind.mjs takes; every attempt with a probe result, voided ones included),
<out>/attempts.json (every attempt that ran, with or without a probe result:
the input voids.mjs takes) and <out>/voids.json (voids.mjs over attempts.json;
written now, before any sealed mapping exists). --dry-run prints the order and
runs nothing.
`;

/** Deterministic PRNG (mulberry32) seeded from a number or string. */
export function prng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : createHash('sha256').update(String(seed)).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The cells in seeded random order (Fisher-Yates over a copy). */
export function schedule(cells, seed) {
  const rand = prng(seed);
  const a = [...cells];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** The plan with its path fields resolved: "~/" expanded, others relative to baseDir. */
export function resolvePlanPaths(plan, baseDir) {
  const r = (p) => (typeof p !== 'string' ? p : /^(~|\$HOME|\$\{HOME\})(\/|$)/.test(p) ? expandHome(p) : resolve(baseDir, p));
  return {
    ...plan,
    ...(typeof plan.prereg === 'string' ? { prereg: r(plan.prereg) } : {}),
    ...(plan.tasks ? { tasks: Object.fromEntries(Object.entries(plan.tasks).map(([k, d]) => [k, r(d)])) } : {}),
    ...(plan.repo != null ? { repo: r(plan.repo) } : {}),
    ...(plan.out != null ? { out: r(plan.out) } : {}),
  };
}

export function expandCells(plan, prereg = null) {
  if (Array.isArray(plan.cells)) return plan.cells.map((c) => ({ attempt: 0, ...c }));
  const n = plan.replicates ?? prereg?.replicates_required;
  if (!(n >= 1)) throw new Error('plan needs "cells", or a prereg with replicates_required');
  const out = [];
  for (const task of Object.keys(plan.tasks)) for (const condition of Object.keys(plan.conditions)) for (let r = 1; r <= n; r++) out.push({ task, condition, replicate: r, attempt: 0 });
  return out;
}

/** Opaque, stable id for a cell within one experiment. */
export const cellId = (plan, c) => 'w' + createHash('sha256').update(JSON.stringify([plan.name, String(plan.seed), c.task, c.condition, c.replicate, ...(c.attempt ? [c.attempt] : [])])).digest('hex').slice(0, 12);

function checkPlan(plan, cells, prereg) {
  const p = [];
  for (const k of ['name', 'seed', 'model', 'effort', 'conditions', 'tasks']) if (plan[k] == null) p.push(`missing ${k}`);
  const seen = new Set();
  for (const c of cells) {
    if (!plan.tasks?.[c.task]) p.push(`cell names unknown task ${c.task}`);
    if (!plan.conditions?.[c.condition]) p.push(`cell names unknown condition ${c.condition}`);
    if (!Number.isInteger(c.replicate)) p.push(`cell ${c.task}/${c.condition} has no integer replicate`);
    if (!Number.isInteger(c.attempt) || c.attempt < 0) p.push(`cell ${c.task}/${c.condition}/${c.replicate}: attempt must be an integer >= 0`);
    if (prereg && c.attempt > prereg.max_replacements_per_cell) p.push(`cell ${c.task}/${c.condition}/${c.replicate}: attempt ${c.attempt} exceeds max_replacements_per_cell`);
    const k = `${c.task}\u0000${c.condition}\u0000${c.replicate}\u0000${c.attempt}`;
    if (seen.has(k)) p.push(`duplicate cell ${c.task}/${c.condition}/${c.replicate}${c.attempt ? ` attempt ${c.attempt}` : ''}`);
    seen.add(k);
  }
  if (p.length) throw new Error(`plan is not valid:\n  ${p.join('\n  ')}`);
}

/**
 * @param {object} plan
 * @param {{ dryRun?: boolean, log?: (s: string) => void }} [o]
 */
export async function drive(plan, { dryRun = false, log = (s) => console.error(s), probe: probeRun = probe } = {}) {
  const prereg = plan.prereg ? (typeof plan.prereg === 'string' ? readJson(resolve(plan.prereg)) : plan.prereg) : null;
  const cells = expandCells(plan, prereg);
  checkPlan(plan, cells, prereg);
  if (!dryRun) {
    const q = prereg ? validatePrereg(prereg) : ['plan needs "prereg"'];
    if (q.length) throw new Error(`prereg is not valid:\n  ${q.join('\n  ')}`);
  }
  let order = schedule(cells, plan.seed).map((c) => ({ ...c, id: cellId(plan, c) }));
  const initial = order.map((c) => c.id);
  const rand = prng(`${plan.seed}:replacements`);
  const root = resolve(plan.out ?? join(cacheRoot(), 'experiments', plan.name));
  if (dryRun) return { root, order };
  // The same batch (name, seed and initial cells) resumes from its saved order, so the replacements it queued or ran stay.
  const prior = existsSync(join(root, 'schedule.json')) ? readJson(join(root, 'schedule.json')) : null;
  const priorInitial = Array.isArray(prior?.initial) ? new Set(prior.initial) : null;
  const same = priorInitial && prior.name === plan.name && String(prior.seed) === String(plan.seed) && priorInitial.size === initial.length && initial.every((id) => priorInitial.has(id));
  if (Array.isArray(plan.cells)) {
    // Another batch's records would be overwritten.
    if (prior && !priorInitial) throw new Error(`${tildify(root)} holds a schedule.json that records no initial cells, so it cannot be checked as this batch's; this "cells" batch would overwrite it; give it its own "out"`);
    if (prior && !same) throw new Error(`${tildify(root)} holds the schedule of another batch (its name, seed or initial cells differ from this one's), which this "cells" batch would overwrite; give it its own "out"`);
    const earlier = ['runs.json', 'attempts.json', 'voids.json'].filter((f) => existsSync(join(root, f)));
    if (!prior && earlier.length) throw new Error(`${tildify(root)} already holds ${earlier.join(', ')} with no schedule.json, from an earlier batch, which this "cells" batch would overwrite; give it its own "out"`);
  }
  if (same) {
    order = prior.order.map(({ status: _, ...c }) => c);
    const wrong = order.filter((c) => c.id !== cellId(plan, c)).map((c) => c.id);
    if (wrong.length) throw new Error(`${tildify(root)}/schedule.json lists cells whose ids do not match their labels: ${wrong.join(', ')}`);
  }
  const repo = resolve(plan.repo ?? REPO_ROOT);
  const tasks = Object.fromEntries(Object.entries(plan.tasks).map(([k, d]) => [k, loadTask(resolve(d))]));
  const status = Object.fromEntries(order.map((c) => [c.id, 'pending']));
  const save = () => writeJson(join(root, 'schedule.json'), { name: plan.name, seed: plan.seed, concurrency: plan.concurrency ?? 1, initial, order: order.map((c) => ({ ...c, status: status[c.id] })) });
  save();

  const one = async (c) => {
    const task = tasks[c.task];
    const ws = join(root, 'ws', c.id);
    const out = join(root, 'runs', c.id);
    let run = existsSync(join(out, 'run.json')) ? readJson(join(out, 'run.json')) : null;
    if (!run) {
      status[c.id] = 'running'; save();
      const snap = snapshot({ repo, commit: plan.conditions[c.condition], dest: ws, force: true });
      log(`start ${c.task}/${c.condition}/r${c.replicate} (${c.id})`);
      run = await runReplicate({
        workspace: ws, prompt: join(task.dir, task.prompt), model: plan.model, effort: plan.effort, out,
        tools: plan.tools, timeoutMin: plan.timeout_min ?? 60, maxBudgetUsd: plan.max_budget_usd ?? null, mask: plan.mask ?? [],
      });
      writeJson(join(out, 'cell.json'), { task: c.task, condition: c.condition, replicate: c.replicate, attempt: c.attempt, commit: plan.conditions[c.condition], base_commit: snap.base });
      if (!plan.keep_workspaces) rmSync(ws, { recursive: true, force: true });
    }
    if (!existsSync(join(out, 'audit.json'))) {
      writeJson(join(out, 'audit.json'), auditTranscript(readFileSync(join(out, 'transcript.jsonl'), 'utf8'), { fs: join(out, 'workspace'), base: run.base_commit, voidReasons: prereg.void_reasons, masks: run.containment?.masked }));
    }
    if (!existsSync(join(out, 'probe.json'))) {
      try {
        writeJson(join(out, 'probe.json'), await probeRun({ source: join(out, 'workspace'), taskDir: task.dir, markdownUnderTest: prereg.markdown_under_test }));
        rmSync(join(out, 'probe-error.json'), { force: true });
      } catch (e) {
        writeJson(join(out, 'probe-error.json'), { error: tildify(e.message) });
        log(`probe failed for ${c.id}: ${tildify(e.message)}`);
      }
    }
    status[c.id] = ['done', 'failed', 'isolation-failed'][exitStatus(run) === 0 ? 0 : exitStatus(run) === 3 ? 2 : 1];
    const records = { run, audit: readJson(join(out, 'audit.json')), probe: existsSync(join(out, 'probe.json')) ? readJson(join(out, 'probe.json')) : null };
    const reason = applicableReason(detectReasons(records, { outsideRead: plan.outside_read ?? 'strict' }), prereg.void_reasons);
    if (reason) {
      status[c.id] += ` (void: ${reason})`;
      const nextAttempt = c.attempt + 1;
      const exists = order.some((x) => x.task === c.task && x.condition === c.condition && x.replicate === c.replicate && x.attempt === nextAttempt);
      if (nextAttempt <= prereg.max_replacements_per_cell && !exists) {
        const rep = { task: c.task, condition: c.condition, replicate: c.replicate, attempt: nextAttempt };
        rep.id = cellId(plan, rep);
        const pos = next + Math.floor(rand() * (order.length - next + 1));
        order.splice(pos, 0, rep);
        status[rep.id] = 'pending';
        log(`replacement queued for ${c.task}/${c.condition}/r${c.replicate} (attempt ${nextAttempt + 1})`);
      }
    }
    save();
    log(`end ${c.task}/${c.condition}/r${c.replicate}: ${status[c.id]}, $${run.result?.total_cost_usd ?? '?'}, ${Math.round(run.wall_ms / 1000)}s`);
  };

  let next = 0;
  const errors = [];
  const worker = async () => {
    while (next < order.length) {
      const c = order[next++];
      try { await one(c); } catch (e) { status[c.id] = 'error'; save(); errors.push({ id: c.id, error: e.message }); log(`error ${c.id}: ${tildify(e.message)}`); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, plan.concurrency ?? 1) }, worker));
  const attempts = order.filter((c) => existsSync(join(root, 'runs', c.id, 'run.json'))).map((c) => ({ dir: join(root, 'runs', c.id), task: c.task, condition: c.condition, replicate: c.replicate, attempt: c.attempt }));
  const runs = attempts.filter((r) => existsSync(join(r.dir, 'probe.json')));
  writeJson(join(root, 'runs.json'), runs);
  writeJson(join(root, 'attempts.json'), attempts);
  writeJson(join(root, 'voids.json'), decideVoids({ runs: attempts, prereg, outsideRead: plan.outside_read ?? 'strict' }));
  return { root, order, runs, errors, status };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool', 'dry-run': 'bool' });
  usage(HELP, a, ['_0']);
  try {
    const r = await drive(resolvePlanPaths(readJson(a._[0]), dirname(resolve(a._[0]))), { dryRun: !!a['dry-run'] });
    if (a['dry-run']) for (const c of r.order) console.log(`${c.id} ${c.task} ${c.condition} r${c.replicate}`);
    else console.log(JSON.stringify({ runs: r.runs.length, errors: r.errors, root: tildify(r.root) }));
    process.exit(r.errors?.length ? 1 : 0);
  } catch (e) {
    console.error(`drive: ${e.message}`);
    process.exit(1);
  }
}
