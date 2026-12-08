// Isolation helpers: child environment, CLI flags, the init-event check, ancestor instruction files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ancestorInstructionFiles, bwrapArgs, DEFAULT_TOOLS, isolatedArgs, isolatedEnv, isolationProblems, tildify } from '../lib.mjs';
import { containment } from '../run-replicate.mjs';

test('the child environment is an allowlist: no parent session variables', () => {
  const env = isolatedEnv({ PATH: '/bin', HOME: '/h', CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 'x', CLAUDE_CODE_MESSAGING_TOKEN: 't', ANTHROPIC_API_KEY: 'k', NODE_OPTIONS: '--x' });
  assert.equal(env.PATH, '/bin');
  assert.equal(env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, '1');
  assert.equal(env.GIT_CONFIG_GLOBAL, '/dev/null');
  for (const k of ['CLAUDECODE', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_MESSAGING_TOKEN', 'ANTHROPIC_API_KEY', 'NODE_OPTIONS']) assert.equal(k in env, false, k);
});

test('isolation flags are all present', () => {
  const a = isolatedArgs({ model: 'm', effort: 'low' });
  for (const f of ['-p', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence']) assert.ok(a.includes(f), f);
  assert.equal(a[a.indexOf('--setting-sources') + 1], 'project,local');
  assert.equal(a[a.indexOf('--mcp-config') + 1], '{"mcpServers":{}}');
  assert.equal(a[a.indexOf('--tools') + 1], DEFAULT_TOOLS.join(','));
  assert.equal(a[a.indexOf('--output-format') + 1], 'stream-json');
});

test('the init check accepts a clean run and names every leak', () => {
  const clean = { tools: [...DEFAULT_TOOLS], mcp_servers: [], skills: [], slash_commands: [], plugins: [{ source: 'cc-plugin-telemetry@builtin' }], apiKeySource: 'none' };
  assert.deepEqual(isolationProblems(clean), []);
  const dirty = { ...clean, tools: [...DEFAULT_TOOLS, 'SendMessage'], mcp_servers: [{ name: 'claude.ai Docs' }], skills: ['tdd'], slash_commands: ['tdd'], plugins: [{ source: 'engineering@synced' }] };
  const p = isolationProblems(dirty);
  assert.equal(p.length, 5);
  assert.ok(p.some((x) => x.includes('SendMessage')));
  assert.ok(p.some((x) => x.includes('engineering@synced')));
  assert.deepEqual(isolationProblems(null), ['no init event in the transcript']);
});

test('only masks that exist at launch are mounted, and only those are recorded as masked', () => {
  const root = mkdtempSync(join(tmpdir(), 'mask-'));
  try {
    const present = join(root, 'present'), absent = join(root, 'absent');
    mkdirSync(present);
    const tmpfs = (args) => args.flatMap((a, i) => (a === '--tmpfs' ? [args[i + 1]] : []));
    const c = containment([present, absent], { keep: [], cwd: root });
    assert.deepEqual(c.mounted, [present]);
    assert.deepEqual(c.record, { tool: 'bwrap', masked: [tildify(present)] });
    assert.deepEqual(tmpfs(c.bwrap), [present], 'the mount arguments come from the recorded list');
    // No second existence check: a mask removed after the check is still mounted as recorded.
    rmSync(present, { recursive: true });
    assert.deepEqual(tmpfs(bwrapArgs({ mask: c.mounted, keep: [], cwd: root })), [present]);
    assert.deepEqual(containment([absent]).record, { tool: 'bwrap', masked: [] }, 'nothing mounted, nothing recorded');
    assert.deepEqual(tmpfs(containment([absent]).bwrap), []);
    assert.deepEqual(containment([]), { mounted: [], bwrap: null, record: null });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('instruction files above the workspace are found; an empty user config dir is allowed', () => {
  const root = mkdtempSync(join(tmpdir(), 'anc-'));
  try {
    const userDir = join(root, 'cfg');
    mkdirSync(userDir);
    const ws = join(root, 'a', 'b', 'ws');
    mkdirSync(ws, { recursive: true });
    const env = { CLAUDE_CONFIG_DIR: userDir };
    const base = ancestorInstructionFiles(ws, env).filter((p) => p.startsWith(root));
    assert.deepEqual(base, []);
    writeFileSync(join(root, 'a', 'AGENTS.md'), 'x');
    mkdirSync(join(root, 'a', 'b', '.claude'));
    writeFileSync(join(ws, 'CLAUDE.md'), 'the workspace own file is not an ancestor');
    assert.deepEqual(ancestorInstructionFiles(ws, env).filter((p) => p.startsWith(root)).sort(), [join(root, 'a', 'AGENTS.md'), join(root, 'a', 'b', '.claude')]);
    writeFileSync(join(userDir, 'CLAUDE.md'), 'user memory');
    assert.ok(ancestorInstructionFiles(ws, env).includes(join(userDir, 'CLAUDE.md')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
