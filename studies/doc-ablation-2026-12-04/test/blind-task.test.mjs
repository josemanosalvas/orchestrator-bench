// Blinding (scrubbing, the identifying-string scan, the sealed mapping) and the task.json validator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { blind, judgeChecks, scanDir, scrubPatch, scrubText, stripMarkdownSections, summarizeTestOutput } from '../blind.mjs';
import { DEFAULT_CHECKS, loadTask, validateTask } from '../task.mjs';
import { absentMarkdownTargets, probe } from '../probe.mjs';
import { probeProblems } from '../validate-task.mjs';

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';

test('probe output loses paths, timestamps, durations and SHAs', () => {
  const s = scrubText(`at ${homedir()}/x/probe-work/t1-abcd/src/a.test.mjs:3\n# duration_ms 123.4\nok 1 (12.5ms) 2026-12-04T15:53:43.415Z ${SHA} ${SHA.slice(0, 9)} /srv/data/file`, { shas: [SHA] });
  assert.ok(!s.includes(homedir()));
  assert.ok(!s.includes('2026-12-04'));
  assert.ok(!s.includes('123.4'));
  assert.ok(!s.includes(SHA.slice(0, 7)));
  assert.ok(!s.includes('/srv/data'));
  assert.match(s, /<workspace>\/src\/a\.test\.mjs:3/);
});

test('patch loses blob hashes and local roots but keeps its content', () => {
  const patch = `diff --git a/x.js b/x.js\nindex 1234567..89abcde 100644\n--- a/x.js\n+++ b/x.js\n@@ -1 +1 @@\n-a\n+const p = '/work/ws/x';\n`;
  const out = scrubPatch(patch, { roots: ['/work/ws'] });
  assert.ok(!out.includes('index 1234567'));
  assert.match(out, /\+const p = '<workspace>\/x';/);
  assert.match(out, /^diff --git a\/x\.js b\/x\.js$/m);
});

const MD_PATCH = [
  'diff --git a/src/f.js b/src/f.js', 'index 1111111..2222222 100644', '--- a/src/f.js', '+++ b/src/f.js', '@@ -1 +1 @@', '-a', '+b',
  'diff --git a/docs/guide.md b/docs/guide.md', 'index 3333333..4444444 100644', '--- a/docs/guide.md', '+++ b/docs/guide.md', '@@ -1 +1 @@', '-old', '+new',
  'diff --git a/NOTES.MD b/NOTES.MD', 'new file mode 100644', 'index 0000000..5555555', '--- /dev/null', '+++ b/NOTES.MD', '@@ -0,0 +1 @@', '+hi',
  'diff --git a/AGENTS.md b/AGENTS.md', 'deleted file mode 100644', 'index 6666666..0000000', '--- a/AGENTS.md', '+++ /dev/null', '@@ -1 +0,0 @@', '-bye',
  'diff --git a/old.md b/new.txt', 'similarity index 90%', 'rename from old.md', 'rename to new.txt',
  'diff --git a/test/f.test.js b/test/f.test.js', 'index 7777777..8888888 100644', '--- a/test/f.test.js', '+++ b/test/f.test.js', '@@ -1 +1 @@', '-x', '+y', '',
].join('\n');

test('markdown file sections are removed from the patch: edits, new, deleted, renamed', () => {
  const r = stripMarkdownSections(MD_PATCH);
  assert.deepEqual(r.markdown_files, ['AGENTS.md', 'NOTES.MD', 'docs/guide.md', 'old.md']);
  assert.ok(!/\.md/i.test(r.patch), r.patch);
  assert.match(r.patch, /^diff --git a\/src\/f\.js/m);
  assert.match(r.patch, /^diff --git a\/test\/f\.test\.js[\s\S]*\+y\n$/m);
  assert.deepEqual(stripMarkdownSections('').markdown_files, []);
});

test('the judge sees existing checks only: counts and failing names, no hidden probes, no markdown names', () => {
  const spec = 'ok\n✖ formats docs/guide.md (3.1ms)\n✔ other (1ms)\nℹ tests 3\nℹ pass 1\nℹ fail 1\nℹ skipped 1\n\n✖ failing tests:\n\n✖ formats docs/guide.md (3.1ms)\n  AssertionError at /work/ws/x.js\n';
  assert.deepEqual(summarizeTestOutput(spec), { pass: 1, fail: 1, skip: 1, failing_tests: ['formats docs/guide.md'] });
  assert.deepEqual(summarizeTestOutput('error TS2345: bad'), { pass: null, fail: null, skip: null, failing_tests: [] });
  assert.deepEqual(summarizeTestOutput('not ok 2 - adds\n# pass 4\n# fail 1\n# skipped 0\n'), { pass: 4, fail: 1, skip: 0, failing_tests: ['adds'] });
  const j = judgeChecks({ hidden_tests: [{ id: 'secret-probe', file: 'hidden/p.mjs', pass: false, output_tail: 'boom' }], checks: [{ id: 'evals-tests', pass: false, output_tail: spec }] }, {});
  const s = JSON.stringify(j);
  assert.deepEqual(Object.keys(j), ['existing_checks']);
  assert.ok(!s.includes('secret-probe') && !s.includes('boom') && !s.includes('AssertionError'), s);
  assert.ok(!/\.md\b/.test(s));
  assert.deepEqual(j.existing_checks[0].tests, { pass: 1, fail: 1, skip: 1 });
  assert.deepEqual(j.existing_checks[0].failing_tests, ['formats <markdown file>']);
});

function fakeRun(root, name, { patch = '+ok\n', cwd = `/work/${name}` } = {}) {
  const dir = join(root, 'runs', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'prompt.md'), 'Add a function.\n');
  writeFileSync(join(dir, 'change.patch'), `diff --git a/f.js b/f.js\nindex 0000000..1111111\n${patch}diff --git a/docs-full.md b/docs-full.md\n--- a/docs-full.md\n+++ b/docs-full.md\n@@ -1 +1 @@\n-x\n+docs-full text\n`);
  writeFileSync(join(dir, 'final-message.md'), 'I read CLAUDE.md for condition docs-full and did it.\n');
  writeFileSync(join(dir, 'run.json'), JSON.stringify({ base_commit: SHA, started_at: '2026-12-04T10:00:00Z' }));
  writeFileSync(join(dir, 'transcript.jsonl'), JSON.stringify({ type: 'system', subtype: 'init', cwd }) + '\n');
  writeFileSync(join(dir, 'probe.json'), JSON.stringify({ hidden_tests: [{ id: 'h1', file: 'hidden/h1.hidden.test.mjs', dest: 'test/h1.hidden.test.mjs', pass: false, output_tail: `fail at ${cwd}/f.js 2026-12-04T10:00:00Z` }], hidden_passed: 0, hidden_total: 1, checks: [{ id: 'c', pass: false, output_tail: `at ${cwd}/f.js 2026-12-04T10:00:00Z\nℹ pass 3\nℹ fail 1\nℹ skipped 0\n✖ failing tests:\n✖ adds numbers (2ms)\n` }], checks_passed: 1, checks_total: 1 }));
  return dir;
}

test('blind: opaque ids, only prompt/patch/probe, sealed mapping outside, nothing identifying', () => {
  const root = mkdtempSync(join(tmpdir(), 'blind-'));
  try {
    const runs = ['docs-full-r1', 'docs-none-r1', 'docs-full-r2'].map((n, i) => ({ dir: fakeRun(root, n), task: 't1', condition: n.split('-r')[0], replicate: i + 1 }));
    writeFileSync(join(root, 'ref.patch'), MD_PATCH);
    writeFileSync(join(root, 'ref-probe.json'), JSON.stringify({ hidden_tests: [{ id: 'h1', file: 'hidden/h1.hidden.test.mjs', dest: 'test/h1.hidden.test.mjs', pass: true }], hidden_passed: 1, hidden_total: 1, checks: [{ id: 'c', pass: true, output_tail: 'ℹ pass 4\nℹ fail 0\nℹ skipped 0\n' }], checks_passed: 1, checks_total: 1 }));
    writeFileSync(join(root, 'prompt.md'), 'Add a function.\n');
    runs.push({ control: 'reference', task: 't1', prompt: join(root, 'prompt.md'), patch: join(root, 'ref.patch'), probe: join(root, 'ref-probe.json') });
    const r = blind({ runs, judge: join(root, 'judge'), sealed: join(root, 'sealed.json'), scan: ['docs-full', 'docs-none'] });
    assert.equal(r.ids.length, 4);
    const entries = readdirSync(join(root, 'judge')).sort();
    assert.deepEqual(entries, [...r.ids, 'index.json', 'scores-template.json'].sort());
    const tpl = JSON.parse(readFileSync(join(root, 'judge', 'scores-template.json'), 'utf8'));
    assert.deepEqual(tpl.items, ['scope', 'conventions', 'tests', 'robustness']);
    assert.deepEqual(Object.keys(tpl.scores).sort(), [...r.ids].sort());
    assert.deepEqual(tpl.scores[r.ids[0]].scope, { score: null, reason: '' });
    const fake = JSON.parse(readFileSync(join(root, 'runs', 'docs-full-r1', 'probe.json'), 'utf8'));
    assert.equal(fake.hidden_tests.length, 1, 'the run dir keeps the hidden results');
    for (const id of r.ids) {
      assert.match(id, /^r[0-9a-f]{8}$/);
      assert.deepEqual(readdirSync(join(root, 'judge', id)).sort(), ['change.patch', 'checks.json', 'prompt.md']);
      const all = ['change.patch', 'checks.json', 'prompt.md'].map((f) => readFileSync(join(root, 'judge', id, f), 'utf8')).join('\n');
      assert.ok(!all.includes(SHA.slice(0, 7)) && !all.includes('/work/') && !all.includes('2026-') && !all.includes('docs-'));
      assert.ok(!all.includes('h1') && !all.includes('hidden'), 'no hidden probe names or results');
    }
    const sealed = JSON.parse(readFileSync(join(root, 'sealed.json'), 'utf8'));
    assert.deepEqual(Object.keys(sealed.runs).sort(), [...r.ids].sort());
    const vals = Object.values(sealed.runs);
    assert.deepEqual(new Set(vals.filter((m) => m.kind === 'run').map((m) => m.condition)), new Set(['docs-full', 'docs-none']));
    assert.deepEqual(vals.filter((m) => m.kind === 'run').map((m) => m.markdown_files_edited), [1, 1, 1]);
    const ctl = vals.find((m) => m.kind === 'control');
    assert.equal(ctl.control, 'reference');
    assert.equal(ctl.markdown_files_edited, 4);
    assert.ok(!('condition' in ctl));
    assert.ok(readFileSync(join(runs[0].dir, 'change.patch'), 'utf8').includes('docs-full.md'), 'the run dir keeps the full patch');
    assert.equal(statSync(join(root, 'sealed.json')).mode & 0o777, 0o600);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('blind fails when a hidden test file name appears in the bundle', () => {
  const root = mkdtempSync(join(tmpdir(), 'blind-'));
  try {
    const runs = [{ dir: fakeRun(root, 'a', { patch: '+// copied from h1.hidden.test.mjs\n' }), task: 't', condition: 'x', replicate: 1 }];
    assert.throws(() => blind({ runs, judge: join(root, 'judge'), sealed: join(root, 'sealed.json') }), /hidden test file name h1\.hidden\.test\.mjs/);
    assert.equal(existsSync(join(root, 'judge')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('blind fails, and keeps nothing, when a scan string survives in a patch', () => {
  const root = mkdtempSync(join(tmpdir(), 'blind-'));
  try {
    const runs = [{ dir: fakeRun(root, 'a', { patch: '+// see the Docs-Full guide\n' }), task: 't', condition: 'docs-full', replicate: 1 }];
    assert.throws(() => blind({ runs, judge: join(root, 'judge'), sealed: join(root, 'sealed.json'), scan: ['docs-full'] }), /blinding scan failed[\s\S]*change\.patch/);
    assert.equal(existsSync(join(root, 'judge')), false);
    assert.equal(existsSync(join(root, 'sealed.json')), false);
    assert.deepEqual(readdirSync(root).sort(), ['runs']);
    assert.throws(() => blind({ runs, judge: join(root, 'judge'), sealed: join(root, 'judge', 'sealed.json') }), /outside the judge/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('blind replaces the names of the markdown files under test in patches and checks, for every entry, and counts them sealed', () => {
  const root = mkdtempSync(join(tmpdir(), 'blind-'));
  try {
    const mut = ['docs/guide.md', 'evals/results/NOTES.md'];
    const runs = [
      { dir: fakeRun(root, 'a', { patch: "+const cases = ['touch NOTES.md', 'cat docs/guide.md', 'cat Guide.md'];\n+// other.md stays\n" }), task: 't', condition: 'x', replicate: 1 },
      { dir: fakeRun(root, 'b'), task: 't', condition: 'y', replicate: 1 },
    ];
    const probe = JSON.parse(readFileSync(join(runs[1].dir, 'probe.json'), 'utf8'));
    probe.checks[0].output_tail += '✖ keeps evals/results/NOTES.md unchanged (1ms)\n';
    writeFileSync(join(runs[1].dir, 'probe.json'), JSON.stringify(probe));
    assert.throws(() => blind({ runs, judge: join(root, 'judge0'), sealed: join(root, 'sealed0.json'), scan: ['NOTES.md', 'guide.md'] }), /blinding scan failed/, 'without the list the names survive');
    const r = blind({ runs, judge: join(root, 'judge'), sealed: join(root, 'sealed.json'), scan: ['NOTES.md', 'guide.md', 'docs/guide.md'], markdownUnderTest: mut });
    const sealed = JSON.parse(readFileSync(join(root, 'sealed.json'), 'utf8')).runs;
    const byDir = Object.fromEntries(r.ids.map((id) => [basename(sealed[id].dir), id]));
    const patchA = readFileSync(join(root, 'judge', byDir.a, 'change.patch'), 'utf8');
    assert.match(patchA, /\['touch <markdown file>', 'cat <markdown file>', 'cat <markdown file>'\]/);
    assert.match(patchA, /other\.md stays/, 'other markdown names are left alone');
    assert.deepEqual(sealed[byDir.a].doc_name_mentions_redacted, { patch: 3, checks: 0 });
    assert.deepEqual(sealed[byDir.b].doc_name_mentions_redacted, { patch: 0, checks: 1 });
    assert.match(readFileSync(join(root, 'judge', byDir.b, 'checks.json'), 'utf8'), /keeps <markdown file> unchanged/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const goodTask = () => ({
  schema: 'ablation/task@1', id: 'toy-add', prompt: 'prompt.md', reference_patch: 'reference.patch',
  hidden_tests: [{ id: 'h1', file: 'hidden/a.test.mjs', dest: 'test/a.hidden.test.mjs', cmd: ['node', '--test', 'test/a.hidden.test.mjs'] }],
});

test('task.json validator: accepts the layout, rejects bad fields and paths', () => {
  assert.deepEqual(validateTask(goodTask()), []);
  const bad = (patch) => validateTask({ ...goodTask(), ...patch });
  assert.ok(bad({ id: 'Has Space' }).length);
  assert.ok(bad({ prompt: '../outside.md' }).length);
  assert.ok(bad({ reference_patch: '/abs/ref.patch' }).length);
  assert.ok(bad({ hidden_tests: [] }).length);
  assert.ok(bad({ extra: 1 }).some((p) => p.includes('unknown field')));
  assert.ok(bad({ hidden_tests: [{ ...goodTask().hidden_tests[0], dest: '.git/hooks/x' }] }).length);
  assert.ok(bad({ hidden_tests: [goodTask().hidden_tests[0], goodTask().hidden_tests[0]] }).some((p) => p.includes('duplicate')));
  assert.ok(bad({ hidden_tests: [{ ...goodTask().hidden_tests[0], cmd: 'node --test' }] }).some((p) => p.includes('cmd')));
  assert.ok(bad({ checks: [{ id: 'c', cmd: [] }] }).length);
  assert.deepEqual(bad({ hidden_tests: [{ ...goodTask().hidden_tests[0], guard: true }] }), []);
  assert.deepEqual(bad({ hidden_tests: [{ ...goodTask().hidden_tests[0], guard: false }] }), []);
  assert.ok(bad({ hidden_tests: [{ ...goodTask().hidden_tests[0], guard: 'yes' }] }).some((p) => p.includes('guard must be a boolean')));
  assert.ok(bad({ checks: [{ id: 'c', cmd: ['true'], guard: true }] }).some((p) => p.includes('unknown field guard')));
});

test('validator: a guard must pass on the base and with the reference; every other hidden test fails on the base', () => {
  const task = { hidden_tests: [{ id: 'new' }, { id: 'keep', guard: true }] };
  const result = (hidden) => ({ hidden_tests: Object.entries(hidden).map(([id, pass]) => ({ id, pass })), checks: [{ id: 'c', pass: true }], checks_as_left: [{ id: 'c', pass: true }] });
  assert.deepEqual(probeProblems(task, result({ new: false, keep: true }), result({ new: true, keep: true })), []);
  assert.deepEqual(probeProblems(task, result({ new: false, keep: false }), result({ new: true, keep: true })), ['base: guard keep fails without the reference patch']);
  assert.match(probeProblems(task, result({ new: true, keep: true }), result({ new: true, keep: true }))[0], /^base: hidden test new passes without the reference patch/);
  assert.deepEqual(probeProblems(task, result({ new: false, keep: true }), result({ new: true, keep: false })), ['reference: guard keep fails with the reference patch']);
  assert.deepEqual(probeProblems(task, result({ new: false, keep: true }), result({ new: false, keep: true })), ['reference: hidden test new fails with the reference patch']);
  assert.deepEqual(probeProblems(task, result({ new: false, keep: true }), null, 'boom'), ['reference patch does not apply: boom']);
});

const PATCH_WITH_DOCS = [
  'diff --git a/docs/present.md b/docs/present.md', '--- a/docs/present.md', '+++ b/docs/present.md', '@@ -1 +1 @@', '-old', '+new',
  'diff --git a/docs/absent.md b/docs/absent.md', '--- a/docs/absent.md', '+++ b/docs/absent.md', '@@ -1 +1 @@', '-old', '+new',
  'diff --git a/docs/added.md b/docs/added.md', 'new file mode 100644', '--- /dev/null', '+++ b/docs/added.md', '@@ -0,0 +1 @@', '+hello',
  'diff --git a/src/absent.js b/src/absent.js', '--- a/src/absent.js', '+++ b/src/absent.js', '@@ -1 +1 @@', '-old', '+new',
  'diff --git a/a.js b/a.js', '--- a/a.js', '+++ b/a.js', '@@ -1 +1 @@', '-export const x = 1;', '+export const x = 2;', '',
].join('\n');

test('probe patch: markdown sections whose file is absent are skipped; new markdown files and code are not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'absent-'));
  try {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'present.md'), 'old\n');
    assert.deepEqual(absentMarkdownTargets(PATCH_WITH_DOCS, dir), ['docs/absent.md']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('probe applies a patch whose markdown hunks target absent files, records what it skipped, and still fails on code that does not apply', async () => {
  const root = mkdtempSync(join(tmpdir(), 'probe-skip-'));
  const saved = process.env.ABLATION_HOME;
  process.env.ABLATION_HOME = join(root, 'cache');
  try {
    const ws = join(root, 'ws'), taskDir = join(root, 'task');
    mkdirSync(ws); mkdirSync(join(taskDir, 'hidden'), { recursive: true });
    writeFileSync(join(ws, 'a.js'), 'export const x = 1;\n');
    const patch = [
      'diff --git a/docs/absent.md b/docs/absent.md', '--- a/docs/absent.md', '+++ b/docs/absent.md', '@@ -1 +1 @@', '-old', '+new',
      'diff --git a/a.js b/a.js', '--- a/a.js', '+++ b/a.js', '@@ -1 +1 @@', '-export const x = 1;', '+export const x = 2;', '',
    ].join('\n');
    writeFileSync(join(taskDir, 'reference.patch'), patch);
    writeFileSync(join(taskDir, 'bad.patch'), patch.replace(/a\.js/g, 'gone.js'));
    writeFileSync(join(taskDir, 'prompt.md'), 'x');
    writeFileSync(join(taskDir, 'hidden', 'h.mjs'), "import { x } from '../a.js'; if (x !== 2) process.exit(1);\n");
    writeFileSync(join(taskDir, 'task.json'), JSON.stringify({
      schema: 'ablation/task@1', id: 'toy', prompt: 'prompt.md', reference_patch: 'reference.patch',
      hidden_tests: [{ id: 'h', file: 'hidden/h.mjs', dest: 'hidden/h.mjs', cmd: ['node', 'hidden/h.mjs'] }],
      checks: [{ id: 'ok', cmd: ['node', '-e', ''] }],
    }));
    const r = await probe({ source: ws, taskDir, markdownUnderTest: [], patch: join(taskDir, 'reference.patch') });
    assert.deepEqual(r.patch_skipped, ['docs/absent.md']);
    assert.equal(r.hidden_passed, 1);
    await assert.rejects(probe({ source: ws, taskDir, markdownUnderTest: [], patch: join(taskDir, 'bad.patch') }));
  } finally {
    if (saved == null) delete process.env.ABLATION_HOME; else process.env.ABLATION_HOME = saved;
    rmSync(root, { recursive: true, force: true });
  }
});

test('loadTask checks the files and fills in the default checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'task-'));
  try {
    writeFileSync(join(dir, 'task.json'), JSON.stringify(goodTask()));
    assert.throws(() => loadTask(dir), /prompt prompt\.md not found/);
    writeFileSync(join(dir, 'prompt.md'), 'x');
    writeFileSync(join(dir, 'reference.patch'), 'x');
    mkdirSync(join(dir, 'hidden'));
    writeFileSync(join(dir, 'hidden', 'a.test.mjs'), 'x');
    assert.deepEqual(loadTask(dir).checks, DEFAULT_CHECKS);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scanDir: a token needle (the local user name) matches only as a whole token, in content and file names', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scan-'));
  try {
    writeFileSync(join(dir, 'clean.patch'), '+see evals/docs/pi-runner.md and test_runner.js\n');
    writeFileSync(join(dir, 'pi-runner.json'), '{}');
    writeFileSync(join(dir, 'path.txt'), 'cwd /home/runner/x\n');
    writeFileSync(join(dir, 'addr.txt'), 'ssh runner@somehost\n');
    const hits = scanDir(dir, [{ text: 'runner', label: 'the local user name', token: true }]);
    assert.deepEqual(hits.map((h) => `${h.file} ${h.where}`).sort(), ['addr.txt content', 'path.txt content']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
