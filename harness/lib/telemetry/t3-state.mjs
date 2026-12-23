// T3 state database (statev2.sqlite), used ONLY as a join:
//   T3 thread -> child threads (delegated tasks) -> provider + native session id.
// Opened read-only; nothing is ever written.
import { DatabaseSync } from 'node:sqlite';

export function openState(file) {
  return new DatabaseSync(file, { readOnly: true });
}

function json(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function threadInfo(db, threadId) {
  const row = db
    .prepare(
      'SELECT thread_id, default_provider, created_at, payload_json FROM orchestration_v2_projection_threads WHERE thread_id = ?',
    )
    .get(threadId);
  if (!row) return null;
  const p = json(row.payload_json) ?? {};
  return {
    threadId: row.thread_id,
    provider: row.default_provider,
    model: p.modelSelection?.model ?? null,
    createdAt: row.created_at,
  };
}

/** Native session ids bound to a thread, one per provider thread (deduped). */
export function nativeSessions(db, threadId) {
  const rows = db
    .prepare('SELECT provider, payload_json FROM orchestration_v2_projection_provider_threads WHERE thread_id = ?')
    .all(threadId);
  const seen = new Map();
  for (const r of rows) {
    const p = json(r.payload_json) ?? {};
    const id = p.nativeThreadRef?.nativeId;
    if (id && !seen.has(id)) seen.set(id, { provider: p.driver ?? r.provider, nativeId: id });
  }
  const model =
    db
      .prepare(
        'SELECT model FROM orchestration_v2_projection_provider_sessions WHERE thread_id = ? ORDER BY updated_at DESC LIMIT 1',
      )
      .get(threadId)?.model ?? null;
  return { sessions: [...seen.values()], modelFromT3: model || null };
}

export function childThreads(db, threadId) {
  return db
    .prepare(
      `SELECT subagent_id, provider, child_thread_id, origin, status, started_at, completed_at
                       FROM orchestration_v2_projection_subagents WHERE thread_id = ? ORDER BY started_at`,
    )
    .all(threadId)
    .map((r) => ({
      ...r,
      command: (decodeURIComponent(r.subagent_id).match(/command:mcp:([0-9a-f-]+):/) ?? [])[1] ?? null,
    }));
}

/** Walk a thread and its descendants (depth-limited). */
export function threadTree(db, threadId, depth = 3) {
  const node = { threadId, info: threadInfo(db, threadId), ...nativeSessions(db, threadId), children: [] };
  if (depth > 0) {
    for (const c of childThreads(db, threadId)) {
      if (!c.child_thread_id) continue;
      node.children.push({ ...threadTree(db, c.child_thread_id, depth - 1), link: c });
    }
  }
  return node;
}
