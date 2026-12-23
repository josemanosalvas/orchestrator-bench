// Scripted multi-message sessions for T3 arms (see sbp-session-t3.mjs): the
// turn windows read from T3's run rows, the session's state file, the scripted
// user's next message, and usage and events split per turn. T3's state
// database is only read.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { childThreads } from '../lib/telemetry/t3-state.mjs';
import { nextUserMessage } from './session.mjs';
import { SBX_SCRIPT } from './workspace.mjs';

export const T3_SESSION_STATE_SCHEMA = 'plan-execute-evals/sbp-session-t3-state@1';
export const STATE_FILE = 't3-session.json';

const json = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};
const t = (iso) => {
  const v = Date.parse(iso ?? '');
  return Number.isNaN(v) ? null : v;
};
const iso = (ms) => (ms == null ? null : new Date(ms).toISOString());

/**
 * Every run of a thread tree, as `{ level, ordinal, status, requested_at,
 * completed_at, trigger }`. `trigger` is 'wake' for a run started by a
 * delegated child's completion, 'message' for one started by a message
 * (delegate_task's first message, a t3_thread_send), null when unknown.
 */
export function treeRuns(db, threadId, depth = 3) {
  const runsQ = db.prepare(
    'SELECT ordinal, status, requested_at, completed_at, payload_json FROM orchestration_v2_projection_runs WHERE thread_id = ? ORDER BY ordinal',
  );
  const msgQ = db.prepare('SELECT payload_json FROM orchestration_v2_projection_messages WHERE message_id = ?');
  const out = [];
  const visit = (id, level) => {
    for (const r of runsQ.all(id)) {
      const msgId = json(r.payload_json)?.userMessageId ?? null;
      const msg = msgId ? json(msgQ.get(msgId)?.payload_json ?? '') : null;
      out.push({
        level,
        ordinal: r.ordinal,
        status: r.status,
        requested_at: r.requested_at,
        completed_at: r.completed_at ?? null,
        trigger: msg ? (msg.delegatedCompletion ? 'wake' : 'message') : null,
      });
    }
    if (level < depth) for (const c of childThreads(db, id)) if (c.child_thread_id) visit(c.child_thread_id, level + 1);
  };
  visit(threadId, 0);
  return out;
}

/**
 * The window of the turn that follows `after` (the previous turn's end, null
 * before the first turn): from the first root run requested after it that a
 * message started (a wake-up belongs to the turn before) to the latest
 * completion anywhere in the tree. Null when no such run exists yet.
 */
export function turnWindow(runs, after = null) {
  const from = t(after) ?? -Infinity;
  const starts = runs
    .filter((r) => r.level === 0 && r.trigger !== 'wake' && t(r.requested_at) > from)
    .map((r) => t(r.requested_at));
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const ends = runs.map((r) => t(r.completed_at)).filter((v) => v != null);
  const end = ends.length ? Math.max(...ends) : null;
  const inside = runs.filter((r) => t(r.requested_at) >= start);
  return {
    started_at: iso(start),
    ended_at: iso(end != null && end >= start ? end : null),
    root_runs: inside.filter((r) => r.level === 0).length,
    wake_runs: inside.filter((r) => r.level === 0 && r.trigger === 'wake').length,
    child_runs: inside.filter((r) => r.level > 0).length,
  };
}

export function newState({ runId, arm, task, rep, baseTree }) {
  return {
    schema: T3_SESSION_STATE_SCHEMA,
    run_id: runId,
    arm,
    task,
    rep,
    user: 'direct',
    base_tree: baseTree,
    thread: null,
    created_at: new Date().toISOString(),
    turns: [],
  };
}

export function readState(file) {
  if (!existsSync(file)) return null;
  const s = JSON.parse(readFileSync(file, 'utf8'));
  if (s?.schema !== T3_SESSION_STATE_SCHEMA) throw new Error(`${STATE_FILE}: unknown schema ${s?.schema}`);
  return s;
}

export function writeState(file, state) {
  writeFileSync(`${file}.tmp`, JSON.stringify(state, null, 2) + '\n');
  renameSync(`${file}.tmp`, file);
}

/**
 * What a `turn` call does with the tree's runs: 'add' a new turn (its window),
 * 'extend' the last one (no new message-started run, but later activity, e.g.
 * after an early `--force`), or 'none' (the same turn again).
 */
export function planTurn(state, runs) {
  const last = state.turns.at(-1) ?? null;
  const w = turnWindow(runs, last?.ended_at ?? null);
  if (w) return { op: 'add', window: w };
  if (!last) return { op: 'none', reason: 'no run started by a message yet' };
  const again = turnWindow(runs, state.turns.at(-2)?.ended_at ?? null);
  if (again?.ended_at && t(again.ended_at) > t(last.ended_at)) return { op: 'extend', window: again };
  return { op: 'none', reason: 'turn already recorded' };
}

/** The scripted user's turns so far, as nextUserMessage reads them. */
const said = (state) => state.turns.map((x) => ({ kind: x.kind, tree: x.tree }));

/**
 * The message of the next turn (`{ id, kind, script_index, text }`) or null when
 * the script is done. User mode direct: the script in order, bare text.
 */
export function nextMessage(state, session) {
  const m = nextUserMessage({ session, mode: 'direct', turns: said(state), baseTree: state.base_tree });
  if (!m) return null;
  return { id: m.id, kind: m.kind, script_index: state.turns.filter((x) => x.kind === 'script').length, text: m.text };
}

/** What the caller does after a recorded turn. */
export function nextAction(state, session, threadId) {
  const m = nextMessage(state, session);
  return m ? { action: 'send', threadId, message: m.text } : { action: 'collect' };
}

/**
 * Rows (usage or events) with a `ts`, split over the turns: a row goes to the
 * last turn that started at or before it (rows before the first turn go to the
 * first). Rows without a parsable `ts` are counted, not placed.
 */
export function splitByTurns(rows, turns) {
  const starts = turns.map((x) => t(x.started_at));
  const per = turns.map(() => []);
  let unplaced = 0;
  for (const r of rows ?? []) {
    const ts = t(r.ts);
    if (ts == null || !turns.length) {
      unplaced++;
      continue;
    }
    let i = 0;
    for (let k = 0; k < starts.length; k++) if (starts[k] != null && starts[k] <= ts) i = k;
    per[i].push(r);
  }
  return { per, unplaced };
}

/**
 * PATH T3 gives the agents it starts: that of the first process of a T3 agent
 * scope, or this process's PATH when none is found (as in sbp.mjs).
 */
export function t3Path() {
  const scope = (pid) => {
    try {
      return readFileSync(`/proc/${pid}/cgroup`, 'utf8').match(/\/app-t3code-agents[^\n]*\.scope$/m)?.[0] ?? null;
    } catch {
      return null;
    }
  };
  const ppid = (pid) => {
    try {
      return readFileSync(`/proc/${pid}/stat`, 'utf8')
        .replace(/^.*\) /s, '')
        .split(' ')[1];
    } catch {
      return null;
    }
  };
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    const s = scope(pid);
    if (!s || scope(ppid(pid)) === s) continue;
    try {
      const line = readFileSync(`/proc/${pid}/environ`, 'utf8')
        .split('\0')
        .find((l) => l.startsWith('PATH='));
      if (line) return line.slice(5);
    } catch {
      /* gone or not ours */
    }
  }
  return process.env.PATH ?? '';
}

/** The first `sbx` on a PATH value must be this version of the script. */
export function sbxOnPath(pathValue) {
  for (const d of pathValue.split(delimiter).filter(Boolean)) {
    const f = join(d, 'sbx');
    if (!existsSync(f)) continue;
    return readFileSync(f, 'utf8') === SBX_SCRIPT ? { ok: true } : { ok: false, problem: `${f} is another version` };
  }
  return { ok: false, problem: 'not on the PATH T3 children get' };
}
