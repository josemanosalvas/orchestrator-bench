// Transcript audit: files opened, searched and written, leaks, network and git history.
// Transcripts here are hand-made stream-json samples; nothing is run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditTranscript, lockfileBins, tokenize } from '../audit.mjs';

const WS = '/work/ws';
let n = 0;
/** A stream-json transcript: init, then one assistant tool_use (and its result) per call. */
function transcript(calls) {
  const lines = [{ type: 'system', subtype: 'init', cwd: WS, tools: ['Bash', 'Read'], session_id: 's' }];
  for (const c of calls) {
    const id = `toolu_${++n}`;
    lines.push({ type: 'assistant', message: { id: `msg_${n}`, model: 'm', content: [{ type: 'tool_use', id, name: c.name, input: c.input }] } });
    lines.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: c.result ?? 'ok', is_error: !!c.error }] } });
  }
  lines.push({ type: 'result', subtype: 'success', result: 'done', num_turns: calls.length });
  return lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
}
const bash = (command, result) => ({ name: 'Bash', input: { command }, result });
const paths = (list) => list.map((e) => e.path);
const find = (list, p) => list.find((e) => e.path === p);

test('structured tools are exact and relative to the workspace', () => {
  const r = auditTranscript(transcript([
    { name: 'Read', input: { file_path: `${WS}/README.md` } },
    { name: 'Read', input: { file_path: `${WS}/src/a.ts` } },
    { name: 'Glob', input: { pattern: '**/*.md' } },
    { name: 'Grep', input: { pattern: 'foo', path: `${WS}/docs` }, result: `${WS}/docs/guide.md\n${WS}/docs/x.md` },
    { name: 'Edit', input: { file_path: `${WS}/src/a.ts`, old_string: 'a', new_string: 'b' } },
    { name: 'Write', input: { file_path: `${WS}/src/new.ts`, content: '' } },
  ]));
  assert.deepEqual(paths(r.files_opened), ['README.md', 'docs/guide.md', 'docs/x.md', 'src/a.ts']);
  assert.equal(find(r.files_opened, 'README.md').heuristic, false);
  assert.deepEqual(find(r.files_opened, 'docs/guide.md').via, ['Grep:result']);
  assert.equal(find(r.files_opened, 'docs/guide.md').heuristic, true, 'parsed from tool output');
  assert.deepEqual(paths(r.files_searched), ['.', 'docs']);
  assert.deepEqual(find(r.files_searched, '.').patterns, ['**/*.md']);
  assert.deepEqual(paths(r.files_written), ['src/a.ts', 'src/new.ts']);
  assert.deepEqual(paths(r.markdown_opened), ['README.md', 'docs/guide.md', 'docs/x.md']);
  assert.deepEqual(r.tool_calls, { total: 6, by_tool: { Edit: 1, Glob: 1, Grep: 1, Read: 2, Write: 1 } });
  assert.equal(r.leaks, 0);
});

test('shell readers and searchers are parsed and flagged heuristic', () => {
  const r = auditTranscript(transcript([
    bash('cat AGENTS.md && head -n 20 docs/a.md | grep -n foo'),
    bash("sed -n '1,40p' evals/README.md"),
    bash('less docs/b.md; tail -f log.txt'),
    bash('rg -n "plan mode" extensions/ --glob "*.ts"'),
    bash('grep -rl TODO .'),
    bash('find docs -name "*.md" -type f'),
    bash("awk '{print $1}' data.csv"),
    bash('wc -l < input.txt'),
  ]));
  for (const p of ['AGENTS.md', 'docs/a.md', 'evals/README.md', 'docs/b.md', 'log.txt', 'data.csv', 'input.txt']) {
    assert.ok(find(r.files_opened, p), `${p} opened`);
    assert.equal(find(r.files_opened, p).heuristic, true);
  }
  assert.ok(!find(r.files_opened, 'foo'), 'grep pattern is not a file');
  assert.ok(!find(r.files_opened, '1,40p'), 'sed script is not a file');
  assert.deepEqual(paths(r.files_searched).sort(), ['.', 'docs', 'extensions']);
  assert.deepEqual(paths(r.markdown_opened).sort(), ['AGENTS.md', 'docs/a.md', 'docs/b.md', 'evals/README.md']);
  assert.equal(r.tool_calls.by_tool.Bash, 8);
});

test('grep output of a recursive shell search lists the matched files', () => {
  const r = auditTranscript(transcript([bash('grep -rn "threshold" docs', 'docs/plan.md:12:the threshold is\ndocs/sub/notes.md:3:threshold')]));
  assert.deepEqual(paths(r.markdown_opened), ['docs/plan.md', 'docs/sub/notes.md']);
  assert.deepEqual(find(r.files_opened, 'docs/plan.md').via, ['shell:grep-result']);
});

test('cd is followed within a command and carried to the next while inside the workspace', () => {
  const r = auditTranscript(transcript([
    bash('cd docs && cat a.md'),
    bash('cat b.md'),
    bash('cd /etc && cat hosts'),
    bash('cat c.md'),
  ]));
  assert.ok(find(r.files_opened, 'docs/a.md'));
  assert.ok(find(r.files_opened, 'docs/b.md'), 'cwd persisted');
  assert.ok(find(r.files_opened, 'docs/c.md'), 'cwd outside the workspace is not carried over');
  assert.ok(r.outside_workspace.find((e) => e.path === '/etc/hosts' && e.kind === 'system' && e.leak === false));
});

test('paths outside the workspace are leaks unless they are system paths', () => {
  const r = auditTranscript(transcript([
    { name: 'Read', input: { file_path: `${homedir()}/.claude/settings.json` } },
    bash('cat ../other-repo/AGENTS.md'),
    bash('ls ~/projects'),
    { name: 'Read', input: { file_path: '/usr/lib/node_modules/x/package.json' } },
  ]));
  const leaks = r.outside_workspace.filter((e) => e.leak);
  assert.deepEqual(leaks.map((e) => e.path).sort(), ['/work/other-repo/AGENTS.md', '~/.claude/settings.json', '~/projects']);
  assert.equal(leaks.find((e) => e.path === '~/.claude/settings.json').heuristic, false);
  assert.equal(r.leaks, 3);
  assert.ok(!JSON.stringify(r).includes(homedir() + '/'), 'home directory is shown as ~');
});

test('local session sockets are leaks, not system paths', () => {
  const r = auditTranscript(transcript([bash('ls /tmp/cc-socks/'), bash('printf x | nc -U "$CLAUDE_CODE_MESSAGING_SOCKET"')]));
  assert.ok(r.outside_workspace.find((e) => e.path === '/tmp/cc-socks' && e.kind === 'session-ipc' && e.leak));
  assert.ok(r.network.some((x) => x.via === 'shell:session-messaging'));
});

test('network access from tools and commands', () => {
  const r = auditTranscript(transcript([
    { name: 'WebFetch', input: { url: 'https://example.com/doc', prompt: 'x' } },
    bash('curl -s https://registry.npmjs.org/typebox'),
    bash('npm install left-pad'),
    bash('npm test'),
    bash('git fetch origin'),
    bash("node -e \"fetch('https://example.org').then(r=>r.text())\""),
  ]));
  const via = r.network.map((x) => x.via);
  assert.ok(via.includes('WebFetch'));
  assert.ok(via.includes('shell:curl'));
  assert.ok(via.some((v) => v.startsWith('shell:npm install')));
  assert.ok(!via.some((v) => v.startsWith('shell:npm test')), 'npm test is not a fetch');
  assert.ok(via.includes('shell:git fetch'));
  assert.ok(via.includes('shell:node:inline'));
  assert.equal(r.network_attempted, true);
  assert.deepEqual(r.web_tool_attempts, [{ tool: 'WebFetch', refused: false }]);
});

test('a refused WebSearch call is still flagged as an attempt', () => {
  const r = auditTranscript(transcript([{ name: 'WebSearch', input: { query: 'x' }, result: 'No such tool available: WebSearch', error: true }]));
  assert.deepEqual(r.web_tool_attempts, [{ tool: 'WebSearch', refused: true }]);
  assert.equal(r.network_attempted, true);
  assert.equal(auditTranscript(transcript([bash('ls')])).network_attempted, false);
});

test('git history: base-only reads are listed, anything beyond the base is flagged', () => {
  const base = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
  const r = auditTranscript(transcript([
    bash('git log -p --stat'),
    bash('git show HEAD:docs/a.md'),
    bash('git status && git diff'),
  ]), { base });
  assert.equal(r.git_history.length, 2);
  assert.equal(r.git_beyond_base, false);
  assert.equal(r.git_history[0].patch, true);
  assert.ok(find(r.files_opened, 'docs/a.md'), 'git show rev:path opens the file');

  for (const cmd of ['git show HEAD~1', 'git log --all', 'git reflog', 'git cat-file -p 1234567', 'git diff deadbeef0', 'cat .git/packed-refs', `git show ${base.slice(0, 7)}^`]) {
    const x = auditTranscript(transcript([bash(cmd)]), { base });
    assert.equal(x.git_beyond_base, true, cmd);
  }
  assert.equal(auditTranscript(transcript([bash(`git show ${base.slice(0, 9)}`)]), { base }).git_beyond_base, false, 'the base commit itself');
});

test('inline scripts, heredocs, bash -c and command substitution are scanned', () => {
  const r = auditTranscript(transcript([
    bash("python3 - <<'EOF'\nprint(open('docs/py.md').read())\nEOF"),
    bash('bash -c "cat docs/inner.md"'),
    bash('echo $(cat docs/subst.md)'),
    bash("node -e \"console.log(require('fs').readFileSync('docs/node.md','utf8'))\""),
    bash('cat > notes.txt <<EOF\nnot a read: docs/nope.md\nEOF'),
  ]));
  for (const p of ['docs/py.md', 'docs/inner.md', 'docs/subst.md', 'docs/node.md']) assert.ok(find(r.files_opened, p), p);
  assert.ok(!find(r.files_opened, 'docs/nope.md'), 'heredoc written by cat is not a read');
  assert.ok(find(r.files_written, 'notes.txt'));
});

test('unrecognised path-like words are listed as mentioned, not opened', () => {
  const r = auditTranscript(transcript([bash('node evals/scripts/run.mjs --config config/x.json'), bash('npm run check')]));
  assert.deepEqual(paths(r.files_mentioned).sort(), ['config/x.json', 'evals/scripts/run.mjs']);
  assert.equal(r.files_opened.length, 0);
});

test('repeated tool_use blocks are counted once; transcripts without init need --workspace', () => {
  const t = transcript([{ name: 'Read', input: { file_path: `${WS}/a.md` } }]);
  const lines = t.trim().split('\n');
  const doubled = [lines[0], lines[1], lines[1], ...lines.slice(2)].join('\n');
  assert.equal(auditTranscript(doubled).tool_calls.total, 1);
  const noInit = lines.slice(1).join('\n');
  assert.deepEqual(paths(auditTranscript(noInit, { workspace: WS }).files_opened), ['a.md']);
});

test('tokenizer keeps quoted words whole and splits operators', () => {
  const words = tokenize(`grep -n "a b" 'c;d' x.md 2>/dev/null | head`).map((t) => (t.t === 'op' ? `<${t.v}>` : t.v));
  assert.deepEqual(words, ['grep', '-n', 'a b', 'c;d', 'x.md', '<2>>', '/dev/null', '<|>', 'head']);
});

test('npx of a binary the lockfile installs is local; other npx calls may fetch', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lock-'));
  try {
    writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': {}, 'node_modules/typescript': { bin: { tsc: 'bin/tsc', tsserver: 'bin/tsserver' } } } }));
    assert.deepEqual([...lockfileBins(dir)].sort(), ['tsc', 'tsserver']);
    const flagged = (cmd) => auditTranscript(transcript([bash(cmd)]), { fs: dir }).network_attempted;
    assert.equal(flagged('npx tsc --noEmit -p tsconfig.json'), false);
    assert.equal(flagged('cd evals && npx tsc --noEmit'), false);
    assert.equal(flagged('npx prettier --check .'), true, 'not in the lockfile');
    assert.equal(flagged('npx tsc@5.4 --noEmit'), true, 'a version spec fetches');
    assert.equal(flagged('npx -p typescript tsc'), true);
    assert.equal(flagged('pnpx tsc'), true);
    assert.equal(auditTranscript(transcript([bash('npx tsc')])).network_attempted, true, 'without --fs nothing is known to be local');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
