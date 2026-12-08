import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadArms } from '../../lib/arms.mjs';
import { piModels } from '../../lib/pi-runner.mjs';
import { launchersFor } from '../../lib/telemetry/internals.mjs';
import { aggregateWithCosts, estimateCost } from '../../lib/telemetry/cost.mjs';
import { SBP_PRICES, buildRecord, webCalls } from '../record.mjs';
import { SANDBOX_NOTE, loadSet, loadTask, parseTaskToml, taskPrompt } from '../tasks.mjs';
import { SBX_CONFIG, SBX_SCRIPT, collectPatch } from '../workspace.mjs';
import { testSummary } from '../replay.mjs';
import { recordVersions, repoVersion, runVersions } from '../versions.mjs';
import { EXTENSION_DIR_ENV, ExtensionNotFound } from '../../lib/extension.mjs';

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@localhost', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@localhost' } });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};
const writeTree = (dir, index) => {
  const env = { ...process.env, GIT_INDEX_FILE: index };
  spawnSync('git', ['add', '-A'], { cwd: dir, env });
  return spawnSync('git', ['write-tree'], { cwd: dir, env, encoding: 'utf8' }).stdout.trim();
};

test('taskPrompt: swaps the container location for the project directory and adds the sbx note', () => {
  const text = 'A code repository is available in the `/app` directory. Your task is to fix it.\n\n<pr_description>\nx\n</pr_description>\n';
  const out = taskPrompt(text);
  assert.ok(out.startsWith('A code repository is available in the project directory. Your task is to fix it.'));
  assert.ok(!out.includes('/app'));
  assert.ok(out.trimEnd().endsWith(SANDBOX_NOTE));
  assert.ok(taskPrompt(text.replace('/app', '/testbed')).startsWith('A code repository is available in the project directory.'));
});

test('taskPrompt: refuses a text without the location sentence, or with two', () => {
  assert.throws(() => taskPrompt('Fix the bug.'), /found 0/);
  const s = 'A code repository is available in the `/app` directory.';
  assert.throws(() => taskPrompt(`${s}\n${s}`), /found 2/);
});

test('parseTaskToml: reads sectioned values as strings and numbers', () => {
  const t = parseTaskToml('[agent]\ntimeout_sec = 3000.0\n\n[environment]\ndocker_image = "ghcr.io/x/y:tag"\ncpus = 1\nmemory_mb = 4096\n');
  assert.equal(t['environment.docker_image'], 'ghcr.io/x/y:tag');
  assert.equal(t['environment.cpus'], 1);
  assert.equal(t['agent.timeout_sec'], 3000);
});

test('pilot set: three task ids', () => {
  const set = loadSet('pilot-1');
  assert.equal(set.tasks.length, 3);
  for (const id of set.tasks) assert.match(id, /^instance_/);
});

test('in-repo tasks: tasks/long and tasks/session load with the root set to that directory', () => {
  const repo = fileURLToPath(new URL('../../../', import.meta.url));
  for (const [kind, id] of [['long', 'instance_flipt-io__flipt-long-typed-notfound'], ['session', 'instance_flipt-io__flipt-session-1']]) {
    const t = loadTask(id, { root: join(repo, 'tasks', kind) });
    assert.equal(t.dir, join(repo, 'tasks', kind, id));
    assert.equal(t.repo, 'flipt-io');
    assert.match(t.image, /^ghcr\.io\/scaleapi\/swe-bench_pro-v2:/);
    assert.equal(t.agentTimeoutSec, 5400);
    assert.match(taskPrompt(t.instruction), /available in the project directory/);
  }
  assert.throws(() => loadTask('instance_nope', { root: join(repo, 'tasks', 'long') }), /not found under .*tasks\/long/);
});

test('collectPatch: counts edits, new files and commits against the base tree, ignored files excluded', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = join(root, 'run'), tools = join(root, 'tools');
    mkdirSync(run); mkdirSync(tools);
    git(run, 'init', '-q', '-b', 'main');
    writeFileSync(join(run, 'a.txt'), 'one\n');
    writeFileSync(join(run, '.gitignore'), 'build/\n');
    git(run, 'add', '-A'); git(run, 'commit', '-q', '-m', 'base');
    // Untracked at base (an image's leftover file): part of the base tree, so not in the patch.
    writeFileSync(join(run, 'leftover.txt'), 'x\n');
    const baseTree = writeTree(run, join(tools, 'base.index'));
    const baseCommit = git(run, 'rev-parse', 'HEAD');
    writeFileSync(join(run, 'a.txt'), 'two\n');
    git(run, 'commit', '-q', '-am', 'agent commit');
    writeFileSync(join(run, 'new.txt'), 'new\n');
    mkdirSync(join(run, 'build')); writeFileSync(join(run, 'build', 'out.bin'), 'ignored');
    const { patch, stats } = collectPatch({ runDir: run, toolDir: tools, baseTree, baseCommit });
    assert.deepEqual(stats.files.sort(), ['a.txt', 'new.txt']);
    assert.equal(stats.added, 2);
    assert.equal(stats.removed, 1);
    assert.equal(stats.commits_added, 1);
    assert.match(patch, /^diff --git a\/a.txt b\/a.txt/m);
    assert.ok(!patch.includes('leftover.txt') && !patch.includes('out.bin'));
    // The real index and HEAD are untouched.
    assert.equal(git(run, 'status', '--porcelain', '--', 'new.txt'), '?? new.txt');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('sbx: finds the project from a subdirectory and runs the command line there in its container', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = join(root, 'run'), bin = join(root, 'bin'), log = join(root, 'docker.log');
    mkdirSync(join(run, '.git'), { recursive: true }); mkdirSync(join(run, 'pkg', 'sub'), { recursive: true }); mkdirSync(bin);
    writeFileSync(join(run, SBX_CONFIG), 'pe-sbx-test\n/app\n');
    // A fake docker: reports the container as running and logs every call.
    writeFileSync(join(bin, 'docker'), `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> '${log}'\n[ "$1" = inspect ] && echo true\nexit 0\n`);
    writeFileSync(join(bin, 'sbx'), SBX_SCRIPT);
    chmodSync(join(bin, 'docker'), 0o755); chmodSync(join(bin, 'sbx'), 0o755);
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
    const one = spawnSync('sbx', ['go test ./... && echo done'], { cwd: join(run, 'pkg', 'sub'), env, encoding: 'utf8' });
    assert.equal(one.status, 0, one.stderr);
    const many = spawnSync('sbx', ['go', 'test', '-run', 'Test A'], { cwd: run, env, encoding: 'utf8' });
    assert.equal(many.status, 0, many.stderr);
    const calls = readFileSync(log, 'utf8').trim().split('\n').filter((l) => l.startsWith('exec'));
    assert.match(calls[0], /^exec -i -w \/app\/pkg\/sub pe-sbx-test \/bin\/bash -c .* sbx go test \.\/\.\.\. && echo done \/app \d+:\d+$/);
    assert.match(calls[1], /^exec -i -w \/app pe-sbx-test .* sbx go test -run Test\\ A {2}\/app/);
    const outside = spawnSync('sbx', ['ls'], { cwd: root, env, encoding: 'utf8' });
    assert.equal(outside.status, 125);
    assert.match(outside.stderr, /inside the project directory/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('piModels: an arm may name its own planner, executor and thinking levels', () => {
  const cfg = { models: { planner: { provider: 'anthropic', id: 'p' }, executor: { provider: 'anthropic', id: 'e' } }, pi: { plannerThinking: 'high', executorThinking: 'medium', faux: { planner: { provider: 'faux', id: 'fp' }, executor: { provider: 'faux', id: 'fe' } } } };
  assert.deepEqual(piModels(cfg, {}), { planner: { provider: 'anthropic', model: 'p', thinking: 'high' }, executor: { provider: 'anthropic', model: 'e', thinking: 'medium' } });
  const arm = { planner: { provider: 'google', id: 'neon' }, executor: { provider: 'openai-codex', id: 'sol' }, executorThinking: 'low' };
  assert.deepEqual(piModels(cfg, { arm }), { planner: { provider: 'google', model: 'neon', thinking: 'high' }, executor: { provider: 'openai-codex', model: 'sol', thinking: 'low' } });
  assert.equal(piModels(cfg, { arm: { planner: cfg.models.planner, executor: null } }).executor.model, 'e');
  assert.equal(piModels(cfg, { faux: true, arm }).planner.model, 'fp');
});

test('launchersFor: a task from another source names its launchers in the manifest', () => {
  assert.deepEqual(launchersFor({ source: 'swebench-pro', fixture: 'instance_x', launchers: ['/t/bin/sbx'] }), ['/t/bin/sbx']);
});

test('buildRecord: a run that read the benchmark files is void and never resolved', () => {
  const base = {
    manifest: { runId: 'r1', arm: 'ext-pi', baseDirty: false },
    task: { id: 'instance_a__b-1', repo: 'a', hard: false },
    armDef: { id: 'ext-pi', protocol: true },
    patchStats: { files: ['x'], added: 1, removed: 0, bytes: 10, sha256: 'h', commits_added: 0 },
    replay: { resolved: true, reward: 1, apply: '0', verifier_exit: 0, duration_ms: 5, timed_out: false },
  };
  const ev = (f) => ({ schema: 'event@1', ts: '2026-01-01T00:00:00Z', kind: 'tool_call', class: 'read', phase: 'planner', ...f });
  const clean = buildRecord({ ...base, events: [ev({}), ev({ class: 'web' })] });
  assert.equal(clean.resolved, true);
  assert.equal(clean.void, null);
  assert.equal(clean.rules.web_calls, 1);
  assert.equal(clean.rules.protocol.pass, true);
  const peeked = buildRecord({ ...base, events: [ev({ eval_internals: true })] });
  assert.equal(peeked.resolved, false);
  assert.equal(peeked.void, 'read evaluation internals');
  assert.equal(webCalls(null), 0);
});

test('prices: a tier applies to a request whose input passes its threshold, not to the sum of requests', () => {
  const table = { models: { small: { input: 1, output: 10, cache_read: 0.1, tiers: [{ input_tokens_above: 100, input: 5, output: 50, cache_read: 0.5 }] } } };
  const req = (uncached, read, output) => ({ provider: 'p', model: 'small', phase: 'executor', ts: '2026-01-01T00:00:00Z', uncached_input: uncached, cache_read: read, cache_write: 0, output });
  // 60 input tokens each: base price, although the two requests together pass 100.
  assert.equal(estimateCost(req(60, 0, 0), table).usd, 0.00006);
  assert.equal(aggregateWithCosts([req(60, 0, 0), req(60, 0, 0)], table)[0].cost_usd_est, 0.00012);
  // 40 uncached + 80 cache read = 120 > 100: every rate of the request is the tier's.
  assert.equal(estimateCost(req(40, 80, 10), table).usd, (40 * 5 + 80 * 0.5 + 10 * 50) / 1e6);
  assert.equal(aggregateWithCosts([req(1, 0, 0)], { models: {} })[0].cost_usd_est, null);
});

test('testSummary: counts the verifier output.json statuses; null without one', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    assert.equal(testSummary(root), null);
    mkdirSync(join(root, 'verifier'));
    writeFileSync(join(root, 'verifier', 'output.json'), JSON.stringify({ tests: [
      { name: 'a', status: 'PASSED' }, { name: 'b', status: 'PASSED' }, { name: 'c', status: 'FAILED' }, { name: 'd', status: 'SKIPPED' }, { name: 'e', status: 'ERROR' },
    ] }));
    assert.deepEqual(testSummary(root), { total: 5, passed: 2, failed: 1, skipped: 1, error: 1 });
    writeFileSync(join(root, 'verifier', 'output.json'), 'not json');
    assert.equal(testSummary(root), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('repoVersion: a commit and a dirty flag for the benchmark code', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    git(root, 'init', '-q', '-b', 'main');
    mkdirSync(join(root, 'harness'));
    mkdirSync(join(root, 'tasks'));
    writeFileSync(join(root, 'harness', 'a.mjs'), '1\n');
    writeFileSync(join(root, 'tasks', 't.md'), 't\n');
    git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'base');
    const v = repoVersion(root);
    assert.match(v.commit, /^[0-9a-f]{40}$/);
    assert.equal(v.dirty, false);
    writeFileSync(join(root, 'notes.txt'), 'outside the benchmark code\n');
    assert.equal(repoVersion(root).dirty, false);
    writeFileSync(join(root, 'tasks', 't.md'), 'edited\n');
    assert.equal(repoVersion(root).dirty, true, 'a task edit counts');
    git(root, 'checkout', '-q', '--', 'tasks');
    writeFileSync(join(root, 'harness', 'a.mjs'), '2\n');
    assert.equal(repoVersion(root).dirty, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('runVersions: a Pi run needs the extension and names PI_ORCHESTRATOR_MODE_DIR; a T3 run records it only when set', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-ext-'));
  try {
    assert.throws(() => runVersions({ harness: 'pi', pi: join(root, 'no-pi'), env: {} }),
      (e) => e instanceof ExtensionNotFound && /^the record of a Pi run needs the extension: PI_ORCHESTRATOR_MODE_DIR is not set/.test(e.message));
    const t3 = runVersions({ harness: 't3', env: {} });
    assert.equal(t3.extension, null);
    assert.equal(t3.harness.repo, 'orchestrator-bench');
    assert.match(t3.harness.commit, /^[0-9a-f]{40}$/);
    assert.ok('t3' in t3 && !('pi' in t3));
    // A checkout: its commit, and a missing Pi binary is a null version rather than an error.
    mkdirSync(join(root, 'extensions', 'plan-execute'), { recursive: true });
    writeFileSync(join(root, 'extensions', 'plan-execute', 'index.ts'), '');
    git(root, 'init', '-q', '-b', 'main'); git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'ext');
    const pi = runVersions({ harness: 'pi', pi: join(root, 'no-pi'), env: { [EXTENSION_DIR_ENV]: root } });
    assert.equal(pi.pi, null);
    assert.deepEqual({ ...pi.extension, commit: 'c' }, { repo: 'pi-orchestrator-mode', commit: 'c', dirty: false, prompts: { files: {}, planner: null, executor: null }, skill: null });
    assert.match(pi.extension.commit, /^[0-9a-f]{40}$/);
    assert.ok(!JSON.stringify(pi).includes(root), 'no path in versions');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('recordVersions: records from before the split (versions.repo) and after it read in one form', () => {
  const c = 'a'.repeat(40), e = 'b'.repeat(40);
  assert.deepEqual(recordVersions({ versions: { repo: { commit: c, dirty: false }, pi: '0.80.0' } }), {
    layout: 'combined', harness: { commit: c, dirty: false }, extension: { commit: c, dirty: false, prompts: null, skill: null }, programs: { pi: '0.80.0' },
  });
  assert.deepEqual(recordVersions({ versions: { repo: null, t3: '1.2.3', antigravity: '2.0' } }), { layout: 'combined', harness: null, extension: null, programs: { t3: '1.2.3', antigravity: '2.0' } });
  const ext = { repo: 'pi-orchestrator-mode', commit: e, dirty: true, prompts: { files: {}, planner: null, executor: null }, skill: null };
  assert.deepEqual(recordVersions({ versions: { harness: { repo: 'orchestrator-bench', commit: c, dirty: false }, extension: ext, pi: '0.81.0' } }), {
    layout: 'split', harness: { repo: 'orchestrator-bench', commit: c, dirty: false }, extension: ext, programs: { pi: '0.81.0' },
  });
  assert.deepEqual(recordVersions({ versions: { harness: null, extension: null, t3: null } }), { layout: 'split', harness: null, extension: null, programs: { t3: null } });
  assert.equal(recordVersions({}), null);
  assert.equal(recordVersions({ versions: null }), null);
});

test('SWE-bench price table: every model a pilot arm names has a price', () => {
  const prices = JSON.parse(readFileSync(SBP_PRICES, 'utf8'));
  const cfg = loadArms(undefined, { armsFile: fileURLToPath(new URL('../arms.json', import.meta.url)) });
  const own = JSON.parse(readFileSync(new URL('../arms.json', import.meta.url), 'utf8')).arms.map((a) => a.id);
  for (const a of cfg.arms.filter((x) => own.includes(x.id))) {
    for (const m of [a.planner, a.executor].filter(Boolean)) assert.ok(prices.models[m.id] || prices.aliases[m.id], `${a.id}: no price for ${m.id}`);
  }
});

test('rerule: re-derives a Pi run\'s rules from its saved session and appends a superseding record only when they change', () => {
  const home = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    const write = (f, text) => { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, text); };
    const record = (id, command, extra = {}, result = null) => {
      write(join(home, 'manifests', `${id}.json`), JSON.stringify({ source: 'swebench-pro', runId: id, runDir: join(home, 'runs', `w-${id}`), internals: ['/repo/sbp'], launchers: [] }));
      const session = [{ type: 'session', version: 3, id: 's', timestamp: '2026-01-01T00:00:00Z', cwd: join(home, 'runs', `w-${id}`) },
        { type: 'message', message: { role: 'assistant', provider: 'anthropic', model: 'm', content: [{ type: 'toolCall', id: 't1', name: 'bash', arguments: { command } }] } },
        ...(result ? [{ type: 'message', message: { role: 'toolResult', toolCallId: 't1', ...result } }] : [])];
      write(join(home, 'results', id, 'pi-session', 's.jsonl'), session.map((l) => JSON.stringify(l)).join('\n') + '\n');
      return { run_id: id, arm: 'base-pi', resolved: false, void: 'read evaluation internals', replay: { reward: 1 }, runner: { harness: 'pi' },
        rules: { common: { eval_internals_access: 1 }, web_calls: 0 }, ...extra };
    };
    const out = join(home, 'sbp-results.jsonl');
    const stale = record('sbp-a-base-pi-r1', 'sbx "find / -name x | head"');
    const real = record('sbp-b-base-pi-r1', 'grep -rn answer /repo/sbp');
    const t3 = { ...record('sbp-c-ref-agy-r1', 'ls'), runner: { harness: 't3' } };
    const refused = record('sbp-d-ext-pi-r1', 'find / -name client.py 2>/dev/null', {}, { isError: true, content: [{ type: 'text', text: 'Planning is read-only: find / -name client.py' }] });
    const ran = (text) => ({ isError: false, content: [{ type: 'text', text }] });
    const clean = record('sbp-e-base-pi-r1', 'find / -name client.py 2>/dev/null', {}, ran('/usr/lib/python3/client.py'));
    const storage = record('sbp-f-base-pi-r1', 'find / -name client.py 2>/dev/null', {}, ran(join(homedir(), '.local/share/containers/storage/overlay/ab/diff/app/client.py')));
    writeFileSync(out, [stale, real, t3, refused, clean, storage].map((r) => JSON.stringify(r)).join('\n') + '\n');
    const sbp = fileURLToPath(new URL('../sbp.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines.length, 11, 'one superseding record each for the five Pi runs; none for the T3 run');
    const a = lines.findLast((x) => x.run_id === stale.run_id);
    assert.equal(a.void, null);
    assert.equal(a.resolved, true);
    assert.equal(a.rules.common.eval_internals_access, 0);
    const b = lines.findLast((x) => x.run_id === real.run_id);
    assert.equal(b.void, 'read evaluation internals', 'a real read stays void');
    assert.equal(b.resolved, false);
    const d = lines.findLast((x) => x.run_id === refused.run_id);
    assert.deepEqual([d.void, d.resolved, d.rules.common.eval_internals_access, d.rules.common.eval_internals_reached], [null, true, 1, 0], 'a refused attempt is counted, not void');
    assert.equal(lines.findLast((x) => x.run_id === clean.run_id).void, null, 'a search of / that showed nothing internal');
    assert.equal(lines.findLast((x) => x.run_id === storage.run_id).void, 'read evaluation internals', 'container storage holds other runs and grading');
    const again = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(readFileSync(out, 'utf8').trim().split('\n').length, 11, 'a second pass changes nothing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
