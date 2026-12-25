// T3 arms: the pieces an agent-driven runner needs around its one
// `delegate_task` call. Everything here reads T3's state database read-only.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { childThreads, json, openState, threadInfo } from './telemetry/t3-state.mjs';

const TERMINAL = new Set(['completed', 'failed', 'interrupted', 'cancelled', 'rolled_back']);

/**
 * The exact `delegate_task` arguments for one cell. `options` are always given
 * in full: a child inherits the caller's options for every key left out.
 */
export function delegateArgs({ arm, cfg, message, title }) {
  const t = cfg.t3?.targets?.[arm.id];
  if (!t) throw new Error(`no T3 target for arm ${arm.id} in config/arms.json (t3.targets)`);
  return {
    target: { providerInstanceId: t.providerInstanceId, model: t.model, options: { ...t.options } },
    isolation: 'shared',
    mode: 'async',
    title,
    task: message,
  };
}

/** Is the caller's working directory safe to hand to a child (empty, not in a git repo)? */
export function checkCallerCwd(cwd) {
  const entries = existsSync(cwd) ? readdirSync(cwd) : null;
  let dir = resolve(cwd),
    git = false;
  for (;;) {
    if (existsSync(join(dir, '.git'))) {
      git = true;
      break;
    }
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  const problems = [];
  if (entries == null) problems.push('does not exist');
  else if (entries.length) problems.push(`not empty (${entries.length} entries)`);
  if (git) problems.push('inside a git repository');
  return { ok: problems.length === 0, problems };
}

function runsOf(db, threadId) {
  return db
    .prepare(
      'SELECT ordinal, status, requested_at, completed_at FROM orchestration_v2_projection_runs WHERE thread_id = ? ORDER BY ordinal',
    )
    .all(threadId);
}

/** Last non-streaming assistant message of a thread (the text the user saw last), null when there is none. */
export function lastAssistantText(db, threadId) {
  const row = db
    .prepare(
      `SELECT payload_json FROM orchestration_v2_projection_messages
                           WHERE thread_id = ? AND role = 'assistant' AND streaming = 0
                           ORDER BY created_at DESC, updated_at DESC LIMIT 1`,
    )
    .get(threadId);
  if (!row) return null;
  const text = json(row.payload_json)?.text;
  if (typeof text !== 'string') throw new Error(`cannot read the text of the last message of T3 thread ${threadId}`);
  return text;
}

/**
 * Tree state for a cell's thread: run windows, children, whether everything has
 * settled, and when it started and ended. Settled means: no run or child still
 * running, and every child finished before its parent's last run started (the
 * parent saw the result; in skill-t3 the planner is woken to review).
 */
export function cellState(db, threadId, depth = 3) {
  const nodes = [];
  const visit = (id, level, link) => {
    const runs = runsOf(db, id);
    const node = { threadId: id, level, info: threadInfo(db, id), runs, link, children: [] };
    nodes.push(node);
    if (level < depth)
      for (const c of childThreads(db, id))
        if (c.child_thread_id) node.children.push(visit(c.child_thread_id, level + 1, c));
    return node;
  };
  const root = visit(threadId, 0, null);
  const problems = [];
  for (const n of nodes) {
    if (!n.runs.length) problems.push(`thread at level ${n.level} has no runs`);
    for (const r of n.runs) if (!TERMINAL.has(r.status)) problems.push(`a run at level ${n.level} is ${r.status}`);
    for (const c of n.children) {
      if (!TERMINAL.has(c.link.status)) problems.push(`a child at level ${c.level} is ${c.link.status}`);
      const lastRunStart = Date.parse(n.runs.at(-1)?.requested_at ?? '');
      const childEnd = Date.parse(c.link.completed_at ?? '');
      if (
        !Number.isNaN(childEnd) &&
        !Number.isNaN(lastRunStart) &&
        childEnd > lastRunStart &&
        TERMINAL.has(c.link.status)
      ) {
        problems.push(
          `a child at level ${c.level} finished after its parent's last run started (result not reviewed yet)`,
        );
      }
    }
  }
  const starts = root.runs.map((r) => Date.parse(r.requested_at)).filter((t) => !Number.isNaN(t));
  const ends = nodes
    .flatMap((n) => n.runs.map((r) => Date.parse(r.completed_at ?? '')))
    .filter((t) => !Number.isNaN(t));
  return {
    settled: problems.length === 0,
    problems,
    started_at: starts.length ? new Date(Math.min(...starts)).toISOString() : null,
    ended_at: ends.length ? new Date(Math.max(...ends)).toISOString() : null,
    threads: nodes.length,
    runs: nodes.reduce((s, n) => s + n.runs.length, 0),
    children: nodes.length - 1,
    root_model: root.info?.model ?? null,
    root_provider: root.info?.provider ?? null,
  };
}

export function withState(file, fn) {
  const db = openState(file);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

/**
 * Preconditions for skill-t3: the skill is visible to Claude Code and the
 * user's global instructions carry a `plan-execute preferences` block whose
 * executor line names the configured executor.
 */
export function skillPreflight({ cfg, claudeDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude') } = {}) {
  const exec = cfg.models.executor;
  const checks = [];
  const skillFile = join(claudeDir, 'skills', 'plan-execute', 'SKILL.md');
  const skillText = existsSync(skillFile) ? readFileSync(skillFile, 'utf8') : null;
  checks.push({
    name: 'skill installed for Claude Code',
    pass: !!skillText && /^name:\s*plan-execute\s*$/m.test(skillText),
    detail: skillText ? 'found' : 'missing',
  });
  const memFile = join(claudeDir, 'CLAUDE.md');
  const mem = existsSync(memFile) ? readFileSync(memFile, 'utf8') : '';
  const block = mem.split(/^## /m).find((s) => /^plan-execute preferences\s*$/m.test(s.split('\n')[0])) ?? null;
  checks.push({
    name: 'global instructions have a plan-execute preferences block',
    pass: !!block,
    detail: existsSync(memFile) ? (block ? 'found' : 'no block') : 'no global CLAUDE.md',
  });
  const line =
    block?.split('\n').find((l) => /executor when the planner is a/i.test(l) && /claude|anthropic/i.test(l)) ?? null;
  const names = !!line && line.includes(exec.t3Provider) && line.includes(exec.id);
  checks.push({
    name: `executor line names ${exec.t3Provider} / ${exec.id}`,
    pass: names,
    detail: line ? 'line found' : 'no executor line for a Claude planner',
  });
  return { ok: checks.every((c) => c.pass), checks };
}
