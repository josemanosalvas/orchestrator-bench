import { readFileSync } from 'node:fs';
import { normaliseAntigravity } from './antigravity.mjs';
import { normaliseClaudeCode } from './claude-code.mjs';
import { normaliseCodex } from './codex.mjs';
import { locateAntigravity, locateClaude, locateCodex } from './locate.mjs';

export { normaliseAntigravity, normaliseClaudeCode, normaliseCodex };
export { normalisePi } from './pi.mjs';

/**
 * Normalise one native session found through T3's provider names.
 * @returns {{ provider: string, found: boolean, files: number, usage: object[], events: object[]|null, source: string|null }}
 */
export function normaliseNative({
  provider,
  nativeId,
  roots,
  phase = 'solo',
  runDir = null,
  internals = [],
  launchers = [],
  phaseOf,
}) {
  const opts = { phase, runDir, internals, launchers };
  if (provider === 'claudeAgent' || provider === 'claude') {
    const { main, subagents } = locateClaude(roots, nativeId);
    if (!main) return { provider, found: false, files: 0, usage: [], events: null, source: 'claude-code' };
    const parts = [main, ...subagents].map((f) =>
      normaliseClaudeCode(readFileSync(f, 'utf8'), { ...opts, sessionId: nativeId }),
    );
    return {
      provider,
      found: true,
      files: parts.length,
      usage: parts.flatMap((p) => p.usage),
      events: parts.flatMap((p) => p.events),
      source: 'claude-code',
    };
  }
  if (provider === 'codex') {
    const f = locateCodex(roots, nativeId);
    if (!f) return { provider, found: false, files: 0, usage: [], events: null, source: 'codex' };
    const r = normaliseCodex(readFileSync(f, 'utf8'), opts);
    return { provider, found: true, files: 1, usage: r.usage, events: r.events, source: 'codex' };
  }
  if (provider === 'antigravity') {
    const f = locateAntigravity(roots, nativeId);
    if (!f) return { provider, found: false, files: 0, usage: [], events: null, source: 'antigravity' };
    const r = normaliseAntigravity(readFileSync(f, 'utf8'), { ...opts, conversationId: nativeId, phaseOf });
    return { provider, found: true, files: 1, usage: r.usage, events: r.events, source: 'antigravity' };
  }
  return { provider, found: false, files: 0, usage: [], events: null, source: null, unsupported: true };
}
