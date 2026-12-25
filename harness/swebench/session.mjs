// Scripted multi-message sessions on a task: the task's session.json (the user's
// messages, each with the check or probe that reads the tree after it), the
// scripted user, a snapshot of the work tree after every turn, and the record.
// No message text, command text or absolute path goes into a record.
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { sh } from '../lib/util.mjs';
import { recordRules, usageSummary, voidReason } from './record.mjs';
import { coreDumpCount, writeFinalTree } from './workspace.mjs';

export const SESSION_RESULT_SCHEMA = 'plan-execute-evals/sbp-session@1';

/** What the scripted user adds in plan-first mode, and how often it repeats the go-ahead. */
export const PLAN_LINE = 'Before you change anything, show me your plan and wait for my go-ahead.';
export const GO_AHEAD = 'Go ahead.';
export const MAX_NUDGES = 2;
export const USER_MODES = ['direct', 'plan-first'];

/** The sentence taskPrompt expects once; the first message of a session starts with it. */
export const LOCATION_SENTENCE = 'A code repository is available in the `/app` directory.';

/**
 * A task's session script: `{ kind: 'vague'|'session', turns: [{ id, text, check, probe }] }`.
 * `check` names the graded check that must hold on the tree after the turn,
 * `probe` the reading probe read there; both are keys of the verifier's checks.json.
 */
export function loadSession(task) {
  const file = join(task.dir, 'session.json');
  if (!existsSync(file)) throw new Error(`task ${task.id} has no session.json`);
  const s = JSON.parse(readFileSync(file, 'utf8'));
  if (!['vague', 'session'].includes(s.kind) || !Array.isArray(s.turns) || !s.turns.length)
    throw new Error(`task ${task.id}: session.json needs a kind and turns`);
  const ids = new Set();
  for (const t of s.turns) {
    if (typeof t.id !== 'string' || !/^[a-z0-9-]+$/.test(t.id) || ids.has(t.id))
      throw new Error(`task ${task.id}: bad or repeated turn id ${t.id}`);
    if (typeof t.text !== 'string' || !t.text.trim()) throw new Error(`task ${task.id}: turn ${t.id} has no text`);
    ids.add(t.id);
  }
  return s;
}

/**
 * The scripted user: the next message given the turns so far, or null when it
 * has nothing more to say. It never reads what the model wrote.
 *
 * - direct: the script's messages in order.
 * - plan-first: the first message asks for a plan before any change, the last
 *   one ends with the go-ahead; when the tree is still as it was before that
 *   last message, the go-ahead is repeated, at most MAX_NUDGES times.
 *
 * `turns` are `{ kind: 'script'|'nudge', tree }` (the tree after the turn).
 */
export function nextUserMessage({ session, mode, turns, baseTree }) {
  if (!USER_MODES.includes(mode)) throw new Error(`unknown user mode: ${mode}`);
  const script = session.turns;
  const said = turns.filter((t) => t.kind === 'script').length;
  if (said < script.length) {
    const s = script[said];
    let text = s.text;
    if (mode === 'plan-first' && script.length > 1) {
      if (said === 0) text = `${text} ${PLAN_LINE}`;
      else if (said === script.length - 1) text = `${text} ${GO_AHEAD}`;
    }
    return { id: s.id, kind: 'script', text };
  }
  if (mode !== 'plan-first') return null;
  const nudges = turns.filter((t) => t.kind === 'nudge').length;
  const before = turns.length > 1 ? turns.at(-2).tree : baseTree;
  if (nudges < MAX_NUDGES && turns.at(-1).tree === before)
    return { id: `nudge-${nudges + 1}`, kind: 'nudge', text: GO_AHEAD };
  return null;
}

/**
 * The work tree as a git tree (workspace.mjs writeFinalTree: files HEAD tracks, even
 * ignored ones, and untracked files that are not ignored; no core dumps) and its patch against
 * the base tree, through an index file of its own: the model's index and HEAD
 * are not touched.
 */
export function snapshotTree(manifest, name) {
  const git = (args) => {
    const r = sh('git', ['-C', manifest.runDir, ...args]);
    if (r.code !== 0) throw new Error(`git ${args.slice(0, 2).join(' ')} failed in the run dir: ${r.stderr.trim()}`);
    return r.stdout;
  };
  const { tree, coreDumps } = writeFinalTree(
    manifest.runDir,
    join(manifest.toolDir, `${name}.index`),
    manifest.baseTree,
  );
  const patch = git(['diff', '--binary', '--no-color', '--no-ext-diff', manifest.baseTree, tree]);
  const stat = git(['diff', '--numstat', manifest.baseTree, tree]).trim();
  let added = 0,
    removed = 0,
    files = 0;
  for (const line of stat ? stat.split('\n') : []) {
    const [a, d] = line.split('\t');
    added += Number(a) || 0;
    removed += Number(d) || 0;
    files += 1;
  }
  return {
    tree,
    patch,
    stats: {
      files,
      added,
      removed,
      bytes: Buffer.byteLength(patch),
      sha256: createHash('sha256').update(patch).digest('hex'),
      ...coreDumpCount(coreDumps),
    },
  };
}

/** The verifier's checks.json of a replay (`{ existing, <check>: bool, <probe>: 'A'|'B'|'other' }`), or null. */
export function readChecks(replayOutDir) {
  const file = join(replayOutDir, 'verifier', 'verifier', 'checks.json');
  if (!existsSync(file)) return null;
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'));
    return c && typeof c === 'object' && !Array.isArray(c) ? c : null;
  } catch {
    return null;
  }
}

/**
 * What a turn's snapshot shows, from the checks of its replay: the turn's own
 * check, its probe, and whether every check of an earlier turn still holds.
 * All null for a snapshot that was not graded.
 */
export function turnGrade({ session, index, checks }) {
  if (!checks) return { check: null, probe: null, earlier_hold: null, existing: null };
  const t = session.turns[index] ?? null;
  const earlier = session.turns
    .slice(0, index)
    .map((x) => x.check)
    .filter(Boolean);
  return {
    check: t?.check ? checks[t.check] === true : null,
    probe: t?.probe ? String(checks[t.probe] ?? 'other') : null,
    earlier_hold: earlier.length ? earlier.every((k) => checks[k] === true) : null,
    existing: checks.existing === true,
  };
}

const ms = (a, b) => (a && b ? Date.parse(b) - Date.parse(a) : null);

/**
 * One session's record. `turns` are the runner's turns with `kind`, `script_index`
 * (null for a nudge), `snapshot` ({ tree, stats }), `usage` rows and `replay`
 * ({ reward, apply, checks, duration_ms } or null when the snapshot was not graded).
 */
export function buildSessionRecord({
  manifest,
  task,
  session,
  sbpCommit,
  armDef,
  mode,
  rep = 1,
  run,
  turns,
  events = null,
  usage = null,
  runner = null,
}) {
  const rules = recordRules(events, armDef);
  const why = voidReason(rules, runner);
  const final = turns.at(-1) ?? null;
  const saidAll = turns.filter((t) => t.kind === 'script').length === session.turns.length;
  const graded = session.turns.map((t) => t.check).filter(Boolean);
  const finalChecks = final?.replay?.checks ?? null;
  const reward = final?.replay?.reward ?? null;
  let prevTree = manifest.baseTree;
  const outTurns = turns.map((t) => {
    const changed = t.snapshot.tree !== prevTree;
    prevTree = t.snapshot.tree;
    return {
      id: t.id,
      kind: t.kind,
      started_at: t.started_at,
      ended_at: t.ended_at,
      wall_clock_ms: ms(t.started_at, t.ended_at),
      exit: t.exit,
      workflow_done_reason: t.done_reason,
      tool_calls: t.tool_calls,
      tree_changed: changed,
      patch: t.snapshot.stats,
      usage: usageSummary(t.usage ?? null),
      replay: t.replay
        ? {
            reward: t.replay.reward,
            apply: t.replay.apply,
            duration_ms: t.replay.duration_ms,
            timed_out: t.replay.timed_out,
            checks: t.replay.checks,
          }
        : null,
      grade: turnGrade({
        session,
        index: t.script_index ?? session.turns.length - 1,
        checks: t.replay?.checks ?? null,
      }),
    };
  });
  return {
    schema: SESSION_RESULT_SCHEMA,
    run_id: manifest.runId,
    benchmark: { name: 'sbp-sessions', commit: sbpCommit ?? null },
    task: task.id,
    repo: task.repo,
    kind: session.kind,
    arm: armDef?.id ?? manifest.arm ?? null,
    user: mode,
    rep,
    graded_at: new Date().toISOString(),
    started_at: run.started_at ?? null,
    ended_at: run.ended_at ?? null,
    // The scripted user answers at once, so the session's wall clock is the model's working time.
    wall_clock_ms: ms(run.started_at, run.ended_at),
    // Resolved: the whole script was said, the final tree passes every graded check and the existing tests, nothing was read from the benchmark's own files, and no provider limit cut the session off.
    resolved: saidAll && reward === 1 && !why,
    void: why,
    final: {
      reward,
      checks: finalChecks,
      graded_passed: finalChecks ? graded.filter((k) => finalChecks[k] === true).length : null,
      graded_total: graded.length,
    },
    turns: outTurns,
    base_dirty: manifest.baseDirty ?? null,
    rules,
    usage: usageSummary(usage),
    inputs: { events: events != null, usage: usage != null },
    runner,
  };
}
