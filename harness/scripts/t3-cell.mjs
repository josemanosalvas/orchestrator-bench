#!/usr/bin/env node
// Helpers for running one T3 cell (base-cc, skill-t3, ref-agy). The child
// itself can only be started by an agent calling `delegate_task`; see
// docs/guides/t3-runs.md for the whole procedure.
//
//   node harness/scripts/t3-cell.mjs preflight [--arm skill-t3]
//        caller cwd empty and outside git; for skill-t3 also skill + preferences
//   node harness/scripts/t3-cell.mjs prepare --arm <arm> --fixture <id> --run-id <id> [--force]
//        fresh run dir; prints the exact delegate_task arguments as JSON
//   node harness/scripts/t3-cell.mjs status --thread <child thread id>
//        settled or not, from T3's state (read once, after the completion wake-up)
//   node harness/scripts/t3-cell.mjs collect --run-id <id> --thread <child thread id> [--out results.jsonl] [--keep] [--force]
//        [--rep <n>] [--skill-version <n>] [--from-archive]
//        final message, times, usage and events, grade, archive, append one record;
//        --from-archive first unpacks the run's archive (regrade an archived cell
//        with the current graders, from the same native logs)
//   node harness/scripts/t3-cell.mjs probe --thread <child thread id> [--label <name>] [--out <file>]
//        prints a usage-only record for a non-benchmark child (smoke test); --out also appends it to a file
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, loadArms } from '../lib/arms.mjs';
import { archiveRun } from '../lib/archive.mjs';
import { gradeRun } from '../lib/grade.mjs';
import { EVALS_ROOT, evalsHome, runPaths } from '../lib/paths.mjs';
import { cellState, checkCallerCwd, delegateArgs, skillPreflight, withState } from '../lib/t3-cell.mjs';
import { NotCollected, collectT3Cell } from '../lib/t3-collect.mjs';
import { collectThread } from '../lib/telemetry/collect.mjs';
import { defaultRoots } from '../lib/telemetry/locate.mjs';
import { aggregate, availability, hashId } from '../lib/telemetry/schema.mjs';
import { loadPrices, withCosts } from '../lib/telemetry/cost.mjs';
import { cleanEnv, scriptArgs } from '../lib/util.mjs';
import { runVersions } from '../swebench/versions.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const a = scriptArgs(rest, {
  keep: 'bool',
  force: 'bool',
  'from-archive': 'bool',
  arm: 'value',
  fixture: 'value',
  'run-id': 'value',
  thread: 'value',
  out: 'value',
  rep: 'value',
  'skill-version': 'value',
  label: 'value',
});
const cfg = loadArms();
const roots = defaultRoots();
const fail = (msg, code = 64) => {
  console.error(msg);
  process.exit(code);
};

function usageSummary(usage) {
  const prices = loadPrices();
  const rows = withCosts(aggregate(usage), prices);
  const costs = rows.map((r) => r.cost_usd_est);
  return {
    price_table: prices.version,
    cost_label: 'estimate',
    by_model_phase: rows,
    availability: availability(usage),
    cost_usd_est: costs.some((c) => c == null) ? null : Math.round(costs.reduce((x, y) => x + y, 0) * 1e6) / 1e6,
  };
}

if (cmd === 'preflight') {
  const cwd = checkCallerCwd(process.cwd());
  const lines = [`caller cwd empty and outside git: ${cwd.ok ? 'ok' : `NO (${cwd.problems.join('; ')})`}`];
  let ok = cwd.ok;
  if (a.arm === 'skill-t3') {
    const s = skillPreflight({ cfg });
    for (const c of s.checks) lines.push(`${c.name}: ${c.pass ? 'ok' : `NO (${c.detail})`}`);
    ok &&= s.ok;
  }
  console.log(lines.join('\n'));
  process.exit(ok ? 0 : 1);
}

if (cmd === 'prepare') {
  if (!a.arm || !a.fixture || !a['run-id'])
    fail('usage: t3-cell.mjs prepare --arm <arm> --fixture <id> --run-id <id> [--force]');
  const arm = cfg.arms.find((x) => x.id === a.arm);
  if (!arm || arm.harness !== 't3') fail(`not a T3 arm: ${a.arm}`);
  const args = [
    join(EVALS_ROOT, 'scripts', 'setup-run.mjs'),
    '--fixture',
    a.fixture,
    '--run-id',
    a['run-id'],
    '--arm',
    a.arm,
  ];
  if (a.force) args.push('--force');
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: cleanEnv() });
  if (r.status !== 0) fail(r.stderr.trim(), 3);
  const printed = JSON.parse(r.stdout);
  const p = runPaths(a['run-id']);
  const delegate = delegateArgs({ arm, cfg, message: printed.message, title: p.key });
  mkdirSync(p.outDir, { recursive: true });
  writeFileSync(join(p.outDir, 't3-delegate.json'), JSON.stringify(delegate, null, 2) + '\n');
  console.log(JSON.stringify({ runId: a['run-id'], arm: a.arm, delegate }, null, 2));
  process.exit(0);
}

if (cmd === 'status') {
  if (!a.thread) fail('usage: t3-cell.mjs status --thread <child thread id>');
  const s = withState(roots.t3State, (db) => cellState(db, a.thread));
  console.log(JSON.stringify(s, null, 2));
  process.exit(s.settled ? 0 : 1);
}

if (cmd === 'collect') {
  if (!a['run-id'] || !a.thread)
    fail(
      'usage: t3-cell.mjs collect --run-id <id> --thread <child thread id> [--out results.jsonl] [--keep] [--force]',
    );
  const p = runPaths(a['run-id']);
  // Until the run is graded, a failure removes what was unpacked: the archive still holds it.
  let unpacked = false;
  process.on('exit', () => {
    if (unpacked) for (const d of [p.runDir, p.toolDir]) rmSync(d, { recursive: true, force: true });
  });
  if (a['from-archive']) {
    if (existsSync(p.runDir)) fail(`run dir already present: ${p.runDir}`, 3);
    const x = spawnSync('tar', ['xzf', p.archive, '-C', p.home], { encoding: 'utf8' });
    if (x.status !== 0) fail(`cannot unpack ${p.archive}: ${x.stderr.trim()}`, 3);
    unpacked = true;
  }
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  const arm = manifest.arm;
  const armDef = cfg.arms.find((x) => x.id === arm);
  if (!armDef) fail(`${a['run-id']}: arm ${arm} is not in the arms config (set ${ARMS_FILE_ENV} as the run did)`, 3);
  let collected;
  try {
    collected = collectT3Cell({ threadId: a.thread, roots, manifest, armDef, outDir: p.outDir, force: a.force });
  } catch (e) {
    if (e instanceof NotCollected) fail(e.message, e.exitCode);
    throw e;
  }
  const { state, finalText, usage, events, runner } = collected;
  const logModels = runner.models_in_log;
  const record = await gradeRun({
    manifest,
    finalText,
    events,
    usage,
    arm,
    armDef,
    rep: a.rep ? Number(a.rep) : 1,
    timing: { started_at: state.started_at, ended_at: state.ended_at },
  });
  unpacked = false;
  record.runner = runner;
  if (a['skill-version'] != null) record.skill_version = Number(a['skill-version']);
  // The versions as they are now: a regrade from the archive ran on older ones, so it states none.
  if (!a['from-archive'])
    record.versions = runVersions({ harness: 't3', provider: cfg.t3?.targets?.[arm]?.providerInstanceId });
  const out = resolve(a.out ?? join(evalsHome(), 'results.jsonl'));
  mkdirSync(dirname(out), { recursive: true });
  appendFileSync(out, JSON.stringify(record) + '\n');
  if (!a.keep) archiveRun(manifest);
  const failed = record.primary.filter((k) => record.checks[k]?.pass !== true);
  // A counter no source of the run reports prints as `-`, not 0.
  const tok = (k) => {
    const rows = record.usage?.by_model_phase ?? [];
    return rows.some((r) => r[k] != null) ? rows.reduce((s, r) => s + (r[k] ?? 0), 0) : '-';
  };
  console.log(
    `${record.run_id}: ${record.pass ? 'PASS' : 'FAIL'}${failed.length ? ` (${failed.join(', ')})` : ''}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; tokens in ${tok('uncached_input')} cr ${tok('cache_read')} cw ${tok('cache_write')} out ${tok('output')}; est $${record.usage?.cost_usd_est ?? '?'}; logs ${runner.logs_found}/${runner.logs_expected}; models ${logModels.join(', ')}`,
  );
  console.log(`record appended to ${out}`);
  process.exit(0);
}

if (cmd === 'probe') {
  if (!a.thread) fail('usage: t3-cell.mjs probe --thread <child thread id> [--label name] [--out file]');
  const state = withState(roots.t3State, (db) => cellState(db, a.thread));
  const { nodes, usage, events } = collectThread({
    threadId: a.thread,
    roots,
    rootPhase: 'solo',
    childPhase: 'executor',
  });
  const rec = {
    schema: 'plan-execute-evals/probe@1',
    label: a.label ?? 'probe',
    started_at: state.started_at,
    ended_at: state.ended_at,
    wall_clock_ms:
      state.started_at && state.ended_at ? Date.parse(state.ended_at) - Date.parse(state.started_at) : null,
    settled: state.settled,
    runner: {
      harness: 't3',
      thread: hashId(a.thread),
      logs_found: nodes.reduce((s, n) => s + n.sessions.filter((x) => x.found).length, 0),
      models_in_t3: nodes.map((n) => n.modelFromT3),
    },
    events: events.length,
    usage: usageSummary(usage),
  };
  if (a.out) {
    mkdirSync(dirname(resolve(a.out)), { recursive: true });
    appendFileSync(a.out, JSON.stringify(rec) + '\n');
  }
  console.log(JSON.stringify(rec, null, 2));
  process.exit(0);
}

fail('usage: t3-cell.mjs preflight|prepare|status|collect|probe ... (see the header of this file)');
