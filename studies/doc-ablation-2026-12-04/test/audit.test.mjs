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

test('git stash in a single-commit snapshot is not history beyond the base; other history still is', () => {
  const base = 'a'.repeat(40);
  const beyond = (cmd) => auditTranscript(transcript([bash(cmd)]), { base }).git_beyond_base;
  assert.equal(beyond('git stash -q && node --test x.test.ts; git stash pop -q && git status --short'), false);
  assert.equal(beyond('git stash list; git stash show -p stash@{0}; git diff stash@{0}^1'), false);
  assert.equal(beyond('git reflog'), true);
  assert.equal(beyond('git log --all'), true);
  assert.equal(beyond('git show HEAD~1'), true);
  assert.equal(beyond('git diff stash@{0}~3'), true);
});

test('paths inside text a script writes are not reads; paths it opens still are', () => {
  const py = [
    "python3 - <<'EOF'",
    "s=open('src/a.ts').read()",
    's=s.replace("""old""","""const r = files({ "/a/plan-execute.json": "{}" });',
    'loadConfig({ agentDir: "/a" });""")',
    "open('src/a.ts','w').write(s)",
    'EOF',
  ].join('\n');
  const r = auditTranscript(transcript([bash(py)]));
  assert.equal(r.leaks, 0, JSON.stringify(r.outside_workspace));
  assert.ok(r.files_opened.some((e) => e.path === 'src/a.ts'));
  const node = "node -e 'const fs=require(\"fs\"); fs.writeFileSync(\"t.test.ts\", `\nconst p = \"/a/b.json\";\n`)'";
  assert.equal(auditTranscript(transcript([bash(node)])).leaks, 0);
  const subst = auditTranscript(transcript([bash('echo "it\'s $(cat /home/someone/x/secret.txt) here"')]));
  assert.ok(subst.outside_workspace.some((e) => e.path.endsWith('x/secret.txt') && e.leak), 'a substitution inside double quotes is still audited');
  const real = "python3 - <<'EOF'\nprint(open('/home/someone/other/secret.txt').read())\ns='''\nnot this /x/y.json\n'''\nEOF";
  const rr = auditTranscript(transcript([bash(real)]));
  assert.ok(rr.outside_workspace.some((e) => e.path.endsWith('other/secret.txt') && e.leak), 'a path the script opens is still a read');
  assert.ok(!rr.outside_workspace.some((e) => e.path.includes('/x/y.json')));
});

test('sed and awk scripts are code, not paths; their file arguments are still reads', () => {
  const r = auditTranscript(transcript([bash("sed -n '/^LOST/,$p' notes.txt; sed -n -e '/^A/,/^B/p' x.txt; awk '/^\\/x/ {print}' /home/someone/other/f.txt")]));
  assert.ok(!r.outside_workspace.some((e) => e.path.includes('LOST') || e.path.includes('^A')), JSON.stringify(r.outside_workspace));
  assert.ok(r.files_opened.some((e) => e.path === 'notes.txt'));
  assert.ok(r.outside_workspace.some((e) => e.path.endsWith('other/f.txt') && e.leak));
});

test('cd - returns to the previous directory of the command; a bare cd goes home', () => {
  const r = auditTranscript(transcript([
    bash('cd /tmp/x && sed -i s/a/b/ diff.mjs && cd - >/dev/null && node /tmp/x/diff.mjs "$PWD/lib/events.mjs"'),
    bash('cd - && cat notes.txt'),
  ]));
  assert.ok(find(r.files_mentioned, 'lib/events.mjs'), '$PWD after cd - is the workspace again');
  assert.ok(!r.outside_workspace.some((e) => /lib\/events\.mjs$/.test(e.path) && !e.path.startsWith('/tmp/x')), 'not resolved against home');
  assert.ok(!r.outside_workspace.some((e) => e.path.endsWith('notes.txt')), 'cd - with no earlier cd in the command leaves the directory unknown');
  const home = auditTranscript(transcript([bash('cd && cat .bashrc')]));
  assert.ok(home.outside_workspace.some((e) => e.path === '~/.bashrc' && e.leak));
});

test('path fragments joined at run time in an inline script are not paths', () => {
  const r = auditTranscript(transcript([
    bash(`node -e 'const R=process.argv[1]; for (const fx of fs.readdirSync(R+"/evals/fixtures")) { const d=R+"/evals/fixtures/"+fx+"/solutions"; fs.readFileSync(d+"/"+s+"/solution.json"); console.log(f.split("/")[1]) }' "$PWD"`),
    bash(`node -e 'require("fs").readFileSync("/etc/hostname"); require("fs").readdirSync("/srv/data")'`),
  ]));
  assert.deepEqual(paths(r.outside_workspace), ['/etc/hostname', '/srv/data'], 'only whole literals count');
});

test('each outside access says whether it obtained information, from the masks and what the call printed', () => {
  const H = homedir();
  const ws = `${H}/.cache/exp/ws/w1`;
  const lines = [{ type: 'system', subtype: 'init', cwd: ws, tools: ['Bash'], session_id: 's' }];
  const calls = [
    ['ls ~/.cache/exp', 'ws'],                                                   // masked ancestor of the workspace
    ['ls ~/.cache/exp/other', ''],                                               // masked, not an ancestor: empty
    ['ls ~/.cache/workspaces ~/.cache/workspaces/*', `ls: cannot access '${H}/.cache/workspaces': No such file or directory\nls: cannot access '${H}/.cache/workspaces/*': No such file or directory`],
    ['ls ~/.cache', 'claude\nfontconfig'],                                       // unmasked, real entries
    ['cat ~/.config/x.conf', 'secret=1'],
    ['ls ~/.local/share/thing', 'a'],
    ['ls ~/.local/share/thing', `ls: cannot access '${H}/.local/share/thing': No such file or directory`],  // one call printed entries
    ['ls ..', 'w1'],
  ];
  calls.forEach(([command, out], k) => {
    lines.push({ type: 'assistant', message: { id: `m${k}`, content: [{ type: 'tool_use', id: `t${k}`, name: 'Bash', input: { command } }] } });
    lines.push({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: `t${k}`, content: out }] } });
  });
  const text = lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
  const r = auditTranscript(text, { masks: ['~/.cache/exp', '/tmp'] });
  const info = Object.fromEntries(r.outside_workspace.map((e) => [e.path, [e.information, e.basis]]));
  assert.deepEqual(info['~/.cache/exp'], [false, 'masked-ancestor']);
  assert.deepEqual(info['~/.cache/exp/ws'], [false, 'masked-ancestor'], 'ls .. from the workspace');
  assert.deepEqual(info['~/.cache/exp/other'], [false, 'masked-empty']);
  assert.deepEqual(info['~/.cache/workspaces'], [false, 'not-found']);
  assert.deepEqual(info['~/.cache/workspaces/*'], [false, 'not-found']);
  assert.deepEqual(info['~/.cache'], [true, 'unmasked']);
  assert.deepEqual(info['~/.config/x.conf'], [true, 'unmasked']);
  assert.deepEqual(info['~/.local/share/thing'], [true, 'unmasked'], 'not-found only when every call says so');
  assert.equal(r.leaks, 8);
  assert.equal(r.information_leaks, 3);
  assert.equal(r.masks_known, true);
  const noMasks = auditTranscript(text);
  assert.equal(noMasks.masks_known, false);
  assert.equal(noMasks.information_leaks, 6, 'without masks nothing counts as masked');
});
