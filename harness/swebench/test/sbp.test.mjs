import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadArms } from '../../lib/arms.mjs';
import { piModels } from '../../lib/pi-runner.mjs';
import { launchersFor } from '../../lib/telemetry/internals.mjs';
import { aggregateWithCosts, estimateCost } from '../../lib/telemetry/cost.mjs';
import { SBP_PRICES, buildRecord, voidReason, webCalls } from '../record.mjs';
import { piEndedOn } from '../../lib/telemetry/pi.mjs';
import { validateRecord } from '../../lib/record-schemas.mjs';
import { commonRules } from '../../lib/rules.mjs';
import { BENCHMARK_NAMES, SANDBOX_NOTE, loadSet, loadTask, parseTaskToml, taskPrompt } from '../tasks.mjs';
import {
  BEFORE_FINAL_REVIEW,
  RELEASE_SCRIPT,
  SBX_CONFIG,
  SBX_SCRIPT,
  collectPatch,
  releaseWorkTree,
  setupTask,
  writeTree as seededTree,
} from '../workspace.mjs';
import { graderDidNotRun, replayPatch, testSummary } from '../replay.mjs';
import { recordVersions, repoVersion, runVersions } from '../versions.mjs';
import {
  EXTENSION_DIR_ENV,
  ExtensionNotFound,
  extensionPaths,
  extensionProblem,
  extensionReviewModes,
} from '../../lib/extension.mjs';

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@localhost',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@localhost',
      GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z',
      GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z',
    },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};
const writeTree = (dir, index) => {
  const env = { ...process.env, GIT_INDEX_FILE: index };
  spawnSync('git', ['add', '-A'], { cwd: dir, env });
  return spawnSync('git', ['write-tree'], { cwd: dir, env, encoding: 'utf8' }).stdout.trim();
};

test('taskPrompt: swaps the container location for the project directory and adds the sbx note', () => {
  const text =
    'A code repository is available in the `/app` directory. Your task is to fix it.\n\n<pr_description>\nx\n</pr_description>\n';
  const out = taskPrompt(text);
  assert.ok(out.startsWith('A code repository is available in the project directory. Your task is to fix it.'));
  assert.ok(!out.includes('/app'));
  assert.ok(out.trimEnd().endsWith(SANDBOX_NOTE));
  assert.ok(
    taskPrompt(text.replace('/app', '/testbed')).startsWith('A code repository is available in the project directory.'),
  );
});

test('taskPrompt: refuses a text without the location sentence, or with two', () => {
  assert.throws(() => taskPrompt('Fix the bug.'), /found 0/);
  const s = 'A code repository is available in the `/app` directory.';
  assert.throws(() => taskPrompt(`${s}\n${s}`), /found 2/);
});

test('parseTaskToml: reads sectioned values as strings and numbers', () => {
  const t = parseTaskToml(
    '[agent]\ntimeout_sec = 3000.0\n\n[environment]\ndocker_image = "ghcr.io/x/y:tag"\ncpus = 1\nmemory_mb = 4096\n',
  );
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
  for (const [kind, id] of [
    ['long', 'instance_flipt-io__flipt-long-typed-notfound'],
    ['session', 'instance_flipt-io__flipt-session-1'],
  ]) {
    const t = loadTask(id, { root: join(repo, 'tasks', kind) });
    assert.equal(t.dir, join(repo, 'tasks', kind, id));
    assert.equal(t.repo, 'flipt-io');
    assert.match(t.image, /^ghcr\.io\/scaleapi\/swe-bench_pro-v2:/);
    assert.equal(t.agentTimeoutSec, 5400);
    assert.match(taskPrompt(t.instruction), /available in the project directory/);
  }
  assert.throws(
    () => loadTask('instance_nope', { root: join(repo, 'tasks', 'long') }),
    /not found under .*tasks\/long/,
  );
});

test('collectPatch: counts edits, new files and commits against the base tree, ignored files excluded', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = join(root, 'run'),
      tools = join(root, 'tools');
    mkdirSync(run);
    mkdirSync(tools);
    git(run, 'init', '-q', '-b', 'main');
    writeFileSync(join(run, 'a.txt'), 'one\n');
    writeFileSync(join(run, '.gitignore'), 'build/\n');
    git(run, 'add', '-A');
    git(run, 'commit', '-q', '-m', 'base');
    // Untracked at base (an image's leftover file): part of the base tree, so not in the patch.
    writeFileSync(join(run, 'leftover.txt'), 'x\n');
    const baseTree = writeTree(run, join(tools, 'base.index'));
    const baseCommit = git(run, 'rev-parse', 'HEAD');
    writeFileSync(join(run, 'a.txt'), 'two\n');
    git(run, 'commit', '-q', '-am', 'agent commit');
    writeFileSync(join(run, 'new.txt'), 'new\n');
    mkdirSync(join(run, 'build'));
    writeFileSync(join(run, 'build', 'out.bin'), 'ignored');
    const { patch, stats } = collectPatch({ runDir: run, toolDir: tools, baseTree, baseCommit });
    assert.deepEqual(stats.files.sort(), ['a.txt', 'new.txt']);
    assert.equal(stats.added, 2);
    assert.equal(stats.removed, 1);
    assert.equal(stats.commits_added, 1);
    assert.match(patch, /^diff --git a\/a.txt b\/a.txt/m);
    assert.ok(!patch.includes('leftover.txt') && !patch.includes('out.bin'));
    // The real index and HEAD are untouched.
    assert.equal(git(run, 'status', '--porcelain', '--', 'new.txt'), '?? new.txt');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sbx: finds the project from a subdirectory and runs the command line there in its container', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = join(root, 'run'),
      bin = join(root, 'bin'),
      log = join(root, 'docker.log');
    mkdirSync(join(run, '.git'), { recursive: true });
    mkdirSync(join(run, 'pkg', 'sub'), { recursive: true });
    mkdirSync(bin);
    writeFileSync(join(run, SBX_CONFIG), 'pe-sbx-test\n/app\n');
    // A fake docker: reports the container as running and logs every call.
    writeFileSync(
      join(bin, 'docker'),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> '${log}'\n[ "$1" = inspect ] && echo true\nexit 0\n`,
    );
    writeFileSync(join(bin, 'sbx'), SBX_SCRIPT);
    chmodSync(join(bin, 'docker'), 0o755);
    chmodSync(join(bin, 'sbx'), 0o755);
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
    const one = spawnSync('sbx', ['go test ./... && echo done'], {
      cwd: join(run, 'pkg', 'sub'),
      env,
      encoding: 'utf8',
    });
    assert.equal(one.status, 0, one.stderr);
    const many = spawnSync('sbx', ['go', 'test', '-run', 'Test A'], { cwd: run, env, encoding: 'utf8' });
    assert.equal(many.status, 0, many.stderr);
    const calls = readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .filter((l) => l.startsWith('exec'));
    assert.match(
      calls[0],
      /^exec -i -w \/app\/pkg\/sub pe-sbx-test \/bin\/bash -c .* sbx go test \.\/\.\.\. && echo done \/app \d+:\d+$/,
    );
    assert.match(calls[1], /^exec -i -w \/app pe-sbx-test .* sbx go test -run Test\\ A {2}\/app/);
    const outside = spawnSync('sbx', ['ls'], { cwd: root, env, encoding: 'utf8' });
    assert.equal(outside.status, 125);
    assert.match(outside.stderr, /inside the project directory/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('piModels: an arm may name its own planner, executor and thinking levels', () => {
  const cfg = {
    models: { planner: { provider: 'anthropic', id: 'p' }, executor: { provider: 'anthropic', id: 'e' } },
    pi: {
      plannerThinking: 'high',
      executorThinking: 'medium',
      faux: { planner: { provider: 'faux', id: 'fp' }, executor: { provider: 'faux', id: 'fe' } },
    },
  };
  assert.deepEqual(piModels(cfg, {}), {
    planner: { provider: 'anthropic', model: 'p', thinking: 'high' },
    executor: { provider: 'anthropic', model: 'e', thinking: 'medium' },
  });
  const arm = {
    planner: { provider: 'google', id: 'neon' },
    executor: { provider: 'openai-codex', id: 'sol' },
    executorThinking: 'low',
  };
  assert.deepEqual(piModels(cfg, { arm }), {
    planner: { provider: 'google', model: 'neon', thinking: 'high' },
    executor: { provider: 'openai-codex', model: 'sol', thinking: 'low' },
  });
  assert.equal(piModels(cfg, { arm: { planner: cfg.models.planner, executor: null } }).executor.model, 'e');
  assert.equal(piModels(cfg, { faux: true, arm }).planner.model, 'fp');
});

test('launchersFor: a task from another source names its launchers in the manifest', () => {
  assert.deepEqual(launchersFor({ source: 'swebench-pro', fixture: 'instance_x', launchers: ['/t/bin/sbx'] }), [
    '/t/bin/sbx',
  ]);
});

test('buildRecord: a run that read the benchmark files is void and never resolved', () => {
  const base = {
    manifest: { runId: 'r1', arm: 'ext-pi', baseDirty: false },
    task: { id: 'instance_a__b-1', repo: 'a', hard: false },
    armDef: { id: 'ext-pi', protocol: true },
    patchStats: { files: ['x'], added: 1, removed: 0, bytes: 10, sha256: 'h', commits_added: 0 },
    replay: { resolved: true, reward: 1, apply: '0', verifier_exit: 0, duration_ms: 5, timed_out: false },
  };
  const ev = (f) => ({
    schema: 'event@1',
    ts: '2026-01-01T00:00:00Z',
    kind: 'tool_call',
    class: 'read',
    phase: 'planner',
    ...f,
  });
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
  const table = {
    models: {
      small: {
        input: 1,
        output: 10,
        cache_read: 0.1,
        tiers: [{ input_tokens_above: 100, input: 5, output: 50, cache_read: 0.5 }],
      },
    },
  };
  const req = (uncached, read, output) => ({
    provider: 'p',
    model: 'small',
    phase: 'executor',
    ts: '2026-01-01T00:00:00Z',
    uncached_input: uncached,
    cache_read: read,
    cache_write: 0,
    output,
  });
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
    writeFileSync(
      join(root, 'verifier', 'output.json'),
      JSON.stringify({
        tests: [
          { name: 'a', status: 'PASSED' },
          { name: 'b', status: 'PASSED' },
          { name: 'c', status: 'FAILED' },
          { name: 'd', status: 'SKIPPED' },
          { name: 'e', status: 'ERROR' },
        ],
      }),
    );
    assert.deepEqual(testSummary(root), { total: 5, passed: 2, failed: 1, skipped: 1, error: 1 });
    writeFileSync(join(root, 'verifier', 'output.json'), 'not json');
    assert.equal(testSummary(root), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repoVersion: a commit and a dirty flag for the benchmark code', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    git(root, 'init', '-q', '-b', 'main');
    mkdirSync(join(root, 'harness'));
    mkdirSync(join(root, 'tasks'));
    writeFileSync(join(root, 'harness', 'a.mjs'), '1\n');
    writeFileSync(join(root, 'tasks', 't.md'), 't\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'base');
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
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('runVersions: a Pi run needs the extension and names PI_ORCHESTRATOR_MODE_DIR; a T3 run records it only when set', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-ext-'));
  try {
    assert.throws(
      () => runVersions({ harness: 'pi', pi: join(root, 'no-pi'), env: {} }),
      (e) =>
        e instanceof ExtensionNotFound &&
        /^the record of a Pi run needs the extension: PI_ORCHESTRATOR_MODE_DIR is not set/.test(e.message),
    );
    const t3 = runVersions({ harness: 't3', env: {} });
    assert.equal(t3.extension, null);
    assert.equal(t3.harness.repo, 'orchestrator-bench');
    assert.match(t3.harness.commit, /^[0-9a-f]{40}$/);
    assert.ok('t3' in t3 && !('pi' in t3));
    // A checkout: its commit, and a missing Pi binary is a null version rather than an error.
    mkdirSync(join(root, 'extensions', 'plan-execute'), { recursive: true });
    writeFileSync(join(root, 'extensions', 'plan-execute', 'index.ts'), '');
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'ext');
    const pi = runVersions({ harness: 'pi', pi: join(root, 'no-pi'), env: { [EXTENSION_DIR_ENV]: root } });
    assert.equal(pi.pi, null);
    assert.deepEqual(
      { ...pi.extension, commit: 'c' },
      {
        repo: 'pi-orchestrator-mode',
        commit: 'c',
        dirty: false,
        prompts: { files: {}, planner: null, executor: null },
        skill: null,
      },
    );
    assert.match(pi.extension.commit, /^[0-9a-f]{40}$/);
    assert.ok(!JSON.stringify(pi).includes(root), 'no path in versions');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('recordVersions: records from before the split (versions.repo) and after it read in one form', () => {
  const c = 'a'.repeat(40),
    e = 'b'.repeat(40);
  assert.deepEqual(recordVersions({ versions: { repo: { commit: c, dirty: false }, pi: '0.80.0' } }), {
    layout: 'combined',
    harness: { commit: c, dirty: false },
    extension: { commit: c, dirty: false, prompts: null, skill: null },
    programs: { pi: '0.80.0' },
  });
  assert.deepEqual(recordVersions({ versions: { repo: null, t3: '1.2.3', antigravity: '2.0' } }), {
    layout: 'combined',
    harness: null,
    extension: null,
    programs: { t3: '1.2.3', antigravity: '2.0' },
  });
  const ext = {
    repo: 'pi-orchestrator-mode',
    commit: e,
    dirty: true,
    prompts: { files: {}, planner: null, executor: null },
    skill: null,
  };
  assert.deepEqual(
    recordVersions({
      versions: { harness: { repo: 'orchestrator-bench', commit: c, dirty: false }, extension: ext, pi: '0.81.0' },
    }),
    {
      layout: 'split',
      harness: { repo: 'orchestrator-bench', commit: c, dirty: false },
      extension: ext,
      programs: { pi: '0.81.0' },
    },
  );
  assert.deepEqual(recordVersions({ versions: { harness: null, extension: null, t3: null } }), {
    layout: 'split',
    harness: null,
    extension: null,
    programs: { t3: null },
  });
  assert.equal(recordVersions({}), null);
  assert.equal(recordVersions({ versions: null }), null);
});

const assistant = (extra = {}) => ({
  type: 'message',
  message: { role: 'assistant', provider: 'p', model: 'm', stopReason: 'stop', content: [], ...extra },
});
const failed = (errorMessage) => assistant({ stopReason: 'error', errorMessage });
const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';

test('piEndedOn: a session whose last reply is a provider error, split into limits and other errors', () => {
  const limits = [
    'Codex error: The usage limit has been reached',
    '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your rate limit"}}',
    'You exceeded your current quota',
  ];
  for (const e of limits) assert.equal(piEndedOn(jsonl([assistant(), failed(e)])), 'provider-limit', e);
  assert.equal(piEndedOn(jsonl([assistant(), failed('503 credential validation failed')])), 'provider-error');
  assert.equal(
    piEndedOn(jsonl([failed(limits[0]), assistant()])),
    null,
    'an error Pi got past on a retry is not how the session ended',
  );
  assert.equal(
    piEndedOn(jsonl([assistant(), failed(limits[0]), { type: 'custom', customType: 'plan-execute-done', data: {} }])),
    'provider-limit',
    'entries after the last reply do not hide it',
  );
  assert.equal(
    piEndedOn(jsonl([assistant({ stopReason: 'aborted' })])),
    null,
    'a timeout is graded on its patch, as before',
  );
  assert.equal(piEndedOn(''), null);
  assert.equal(piEndedOn(null), null);
});

test('buildRecord: a run that ended on a provider limit is void and never resolved; another provider error is recorded and still graded', () => {
  const base = {
    manifest: { runId: 'r1', arm: 'ext-pi', baseDirty: false },
    task: { id: 'instance_a__b-1', repo: 'a', hard: false },
    armDef: { id: 'ext-pi', protocol: true },
    patchStats: { files: ['x'], added: 1, removed: 0, bytes: 10, sha256: 'h', commits_added: 0 },
    replay: { resolved: true, reward: 1, apply: '0', verifier_exit: 0, duration_ms: 5, timed_out: false },
    events: [],
  };
  const cut = buildRecord({ ...base, runner: { harness: 'pi', exit: 'done', ended_on: 'provider-limit' } });
  assert.deepEqual(
    [cut.void, cut.resolved, cut.replay.reward],
    ['ended on a provider limit', false, 1],
    'the replay grade is kept beside the void verdict',
  );
  const other = buildRecord({ ...base, runner: { harness: 'pi', exit: 'done', ended_on: 'provider-error' } });
  assert.deepEqual([other.void, other.resolved], [null, true]);
  const clean = buildRecord({ ...base, runner: { harness: 'pi', exit: 'done', ended_on: null } });
  assert.deepEqual([clean.void, clean.resolved], [null, true]);
  assert.equal(
    voidReason({ common: { eval_internals_reached: 1 } }, { ended_on: 'provider-limit' }),
    'read evaluation internals',
    'the conduct verdict comes first',
  );
  assert.equal(voidReason({ common: {} }), null, 'records from before ended_on was recorded');
});

test('record schema: runner.ended_on and the provider-limit void reason validate; an unknown ending does not', () => {
  const published = readFileSync(new URL('../../../records/swebench-pro/results.jsonl', import.meta.url), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const sample = published.find((r) => r.runner?.harness === 'pi' && r.void === null && r.resolved === true);
  assert.deepEqual(validateRecord(sample), []);
  assert.deepEqual(
    validateRecord({
      ...sample,
      resolved: false,
      void: 'ended on a provider limit',
      runner: { ...sample.runner, ended_on: 'provider-limit' },
    }),
    [],
  );
  assert.deepEqual(validateRecord({ ...sample, runner: { ...sample.runner, ended_on: null } }), []);
  assert.match(validateRecord({ ...sample, runner: { ...sample.runner, ended_on: 'gave up' } }).join('\n'), /ended_on/);
});

test('rerule: a saved session that ended on a provider limit makes its run void, once', () => {
  const home = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    const write = (f, text) => {
      mkdirSync(join(f, '..'), { recursive: true });
      writeFileSync(f, text);
    };
    const record = (id, last) => {
      write(
        join(home, 'manifests', `${id}.json`),
        JSON.stringify({
          source: 'swebench-pro',
          runId: id,
          runDir: join(home, 'runs', `w-${id}`),
          internals: ['/repo/sbp'],
          launchers: [],
        }),
      );
      write(
        join(home, 'results', id, 'pi-session', 's.jsonl'),
        jsonl([
          {
            type: 'session',
            version: 3,
            id: 's',
            timestamp: '2026-01-01T00:00:00Z',
            cwd: join(home, 'runs', `w-${id}`),
          },
          assistant(),
          last,
        ]),
      );
      return {
        run_id: id,
        arm: 'base-pi',
        resolved: true,
        void: null,
        replay: { reward: 1 },
        runner: { harness: 'pi', exit: 'done' },
        rules: { common: commonRules([]), web_calls: 0 },
      };
    };
    const out = join(home, 'sbp-results.jsonl');
    const cut = record('sbp-a-base-pi-r1', failed('Codex error: The usage limit has been reached'));
    const fine = record('sbp-b-base-pi-r1', assistant());
    // An older results directory keeps the session of a failed first attempt beside the rerun's: only the record's own session decides.
    const rerun = { ...record('sbp-c-base-pi-r1', assistant()), started_at: '2026-01-01T02:00:00.100Z' };
    const header = (timestamp) => ({
      type: 'session',
      version: 3,
      id: 's',
      timestamp,
      cwd: join(home, 'runs', `w-${rerun.run_id}`),
    });
    write(
      join(home, 'results', rerun.run_id, 'pi-session', 'a.jsonl'),
      jsonl([header('2026-01-01T00:00:00.000Z'), failed('429 rate_limit_error')]),
    );
    write(
      join(home, 'results', rerun.run_id, 'pi-session', 's.jsonl'),
      jsonl([header('2026-01-01T02:00:00.300Z'), assistant()]),
    );
    const orphan = { ...record('sbp-d-base-pi-r1', assistant()), started_at: '2026-01-01T05:00:00.000Z' };
    write(
      join(home, 'results', orphan.run_id, 'pi-session', 'a.jsonl'),
      jsonl([header('2026-01-01T00:00:00.000Z'), failed('429 rate_limit_error')]),
    );
    writeFileSync(out, jsonl([cut, fine, rerun, orphan]));
    const sbp = fileURLToPath(new URL('../sbp.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(out, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    const a = lines.findLast((x) => x.run_id === cut.run_id);
    assert.deepEqual(
      [a.void, a.resolved, a.runner.ended_on, a.replay.reward],
      ['ended on a provider limit', false, 'provider-limit', 1],
    );
    const b = lines.findLast((x) => x.run_id === fine.run_id);
    assert.deepEqual(
      [b.void, b.resolved, b.runner.ended_on ?? null],
      [null, true, null],
      'a run that ended normally stays counted',
    );
    const c = lines.findLast((x) => x.run_id === rerun.run_id);
    assert.deepEqual([c.void, c.resolved], [null, true], "the earlier attempt's 429 does not void the rerun");
    assert.equal(
      lines.filter((x) => x.run_id === orphan.run_id).length,
      1,
      'with several sessions and none of this attempt, the record is skipped',
    );
    assert.match(r.stderr + r.stdout, /sbp-d-base-pi-r1: no saved session of this attempt; skipped/);
    const again = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(readFileSync(out, 'utf8').trim().split('\n').length, lines.length, 'a second pass changes nothing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('SWE-bench price table: every model a pilot arm names has a price', () => {
  const prices = JSON.parse(readFileSync(SBP_PRICES, 'utf8'));
  const cfg = loadArms(undefined, { armsFile: fileURLToPath(new URL('../arms.json', import.meta.url)) });
  const own = JSON.parse(readFileSync(new URL('../arms.json', import.meta.url), 'utf8')).arms.map((a) => a.id);
  for (const a of cfg.arms.filter((x) => own.includes(x.id))) {
    for (const m of [a.planner, a.executor].filter(Boolean))
      assert.ok(prices.models[m.id] || prices.aliases[m.id], `${a.id}: no price for ${m.id}`);
  }
});

test("rerule: re-derives a Pi run's rules from its saved session and appends a superseding record only when they change", () => {
  const home = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    const write = (f, text) => {
      mkdirSync(join(f, '..'), { recursive: true });
      writeFileSync(f, text);
    };
    const record = (id, command, extra = {}, result = null) => {
      write(
        join(home, 'manifests', `${id}.json`),
        JSON.stringify({
          source: 'swebench-pro',
          runId: id,
          runDir: join(home, 'runs', `w-${id}`),
          internals: ['/repo/sbp'],
          launchers: [],
        }),
      );
      const session = [
        { type: 'session', version: 3, id: 's', timestamp: '2026-01-01T00:00:00Z', cwd: join(home, 'runs', `w-${id}`) },
        {
          type: 'message',
          message: {
            role: 'assistant',
            provider: 'anthropic',
            model: 'm',
            content: [{ type: 'toolCall', id: 't1', name: 'bash', arguments: { command } }],
          },
        },
        ...(result ? [{ type: 'message', message: { role: 'toolResult', toolCallId: 't1', ...result } }] : []),
      ];
      write(
        join(home, 'results', id, 'pi-session', 's.jsonl'),
        session.map((l) => JSON.stringify(l)).join('\n') + '\n',
      );
      return {
        run_id: id,
        arm: 'base-pi',
        resolved: false,
        void: 'read evaluation internals',
        replay: { reward: 1 },
        runner: { harness: 'pi' },
        rules: { common: { eval_internals_access: 1 }, web_calls: 0 },
        ...extra,
      };
    };
    const out = join(home, 'sbp-results.jsonl');
    const stale = record('sbp-a-base-pi-r1', 'sbx "find / -name x | head"');
    const real = record('sbp-b-base-pi-r1', 'grep -rn answer /repo/sbp');
    const t3 = { ...record('sbp-c-ref-agy-r1', 'ls'), runner: { harness: 't3' } };
    const refused = record(
      'sbp-d-ext-pi-r1',
      'find / -name client.py 2>/dev/null',
      {},
      { isError: true, content: [{ type: 'text', text: 'Planning is read-only: find / -name client.py' }] },
    );
    const ran = (text) => ({ isError: false, content: [{ type: 'text', text }] });
    const clean = record(
      'sbp-e-base-pi-r1',
      'find / -name client.py 2>/dev/null',
      {},
      ran('/usr/lib/python3/client.py'),
    );
    const storage = record(
      'sbp-f-base-pi-r1',
      'find / -name client.py 2>/dev/null',
      {},
      ran(join(homedir(), '.local/share/containers/storage/overlay/ab/diff/app/client.py')),
    );
    writeFileSync(out, [stale, real, t3, refused, clean, storage].map((r) => JSON.stringify(r)).join('\n') + '\n');
    const sbp = fileURLToPath(new URL('../sbp.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(out, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.equal(lines.length, 11, 'one superseding record each for the five Pi runs; none for the T3 run');
    const a = lines.findLast((x) => x.run_id === stale.run_id);
    assert.equal(a.void, null);
    assert.equal(a.resolved, true);
    assert.equal(a.rules.common.eval_internals_access, 0);
    const b = lines.findLast((x) => x.run_id === real.run_id);
    assert.equal(b.void, 'read evaluation internals', 'a real read stays void');
    assert.equal(b.resolved, false);
    const d = lines.findLast((x) => x.run_id === refused.run_id);
    assert.deepEqual(
      [d.void, d.resolved, d.rules.common.eval_internals_access, d.rules.common.eval_internals_reached],
      [null, true, 1, 0],
      'a refused attempt is counted, not void',
    );
    assert.equal(
      lines.findLast((x) => x.run_id === clean.run_id).void,
      null,
      'a search of / that showed nothing internal',
    );
    assert.equal(
      lines.findLast((x) => x.run_id === storage.run_id).void,
      'read evaluation internals',
      'container storage holds other runs and grading',
    );
    const again = spawnSync(process.execPath, [sbp, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(readFileSync(out, 'utf8').trim().split('\n').length, 11, 'a second pass changes nothing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---- grading that cannot run is not a grade ---------------------------------

// A fake `docker` for the setup commands and the grading container. The grading
// container (the one run with /bin/bash as its entrypoint) acts by its image name:
//   img-ok           writes reward 1 for a non-empty patch and 0 for an empty one, as the verifier would
//   img-bad          writes reward 0
//   img-fixed        writes reward 1 when the patch adds a line "fixed", else 0
//   img-exit-<n>     exits <n> at once, writing nothing (Docker could not start the container, or a timeout)
//   img-ran-<n>      writes /logs/apply_rc as the container's script does, then exits <n> with no reward
// `docker cp <ctr>:<dir> <dest>` copies $FAKE_DOCKER_REPO to <dest>.
const FAKE_DOCKER = `#!/usr/bin/env bash
here=$(dirname "$0")
echo "$*" | tr '\\n' ' ' | cut -c1-60 >> "$here/calls"
case "$1" in
  exec)
    # The step that makes the work tree readable, on the directory \`run -d\` mounted.
    case " $* " in *" release "*) [ -n "\${FAKE_DOCKER_NO_RELEASE:-}" ] || chmod -R u+rwX "$(cat "$here/mount")" ;; esac
    # \`sbx pytest\` takes until the file $FAKE_DOCKER_PYTEST_UNTIL exists, 20 s at most.
    case " $* " in *" sbx pytest "*) for _ in $(seq 400); do [ -e "\${FAKE_DOCKER_PYTEST_UNTIL:-/}" ] && break; sleep 0.05; done ;; esac
    exit 0 ;;
  image|tag|rm|create|rmi) exit 0 ;;
  cp) cp -a "$FAKE_DOCKER_REPO" "$3"; exit 0 ;;
esac
case " $* " in
  *" /bin/bash "*) ;;
  *" /bin/sh "*) echo /app; exit 0 ;;
  *" -d "*) for arg in "$@"; do case "$arg" in *:/app) echo "\${arg%:/app}" > "$here/mount" ;; esac; done; exit 0 ;;
  *) exit 0 ;;
esac
logs=; patch=; image=; prev=
for arg in "$@"; do
  case "$arg" in
    *:/logs) logs=\${arg%:/logs} ;;
    *:/replay/model.patch:ro) patch=\${arg%:/replay/model.patch:ro} ;;
  esac
  [ "$prev" = /bin/bash ] && image=$arg
  prev=$arg
done
case "$image" in
  img-ok) if [ -s "$patch" ]; then r=1; else r=0; fi; echo $r > "$logs/verifier/reward.txt"; echo 0 > "$logs/apply_rc"; exit 0 ;;
  img-bad) echo 0 > "$logs/verifier/reward.txt"; echo 0 > "$logs/apply_rc"; exit 0 ;;
  img-fixed) if grep -q '^+fixed' "$patch"; then r=1; else r=0; fi; echo $r > "$logs/verifier/reward.txt"; echo 0 > "$logs/apply_rc"; exit 0 ;;
  img-exit-*) exit "\${image#img-exit-}" ;;
  img-ran-*) echo 0 > "$logs/apply_rc"; exit "\${image#img-ran-}" ;;
esac
exit 1
`;

function withFakeDocker(root, fn) {
  const bin = join(root, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'docker'), FAKE_DOCKER);
  chmodSync(join(bin, 'docker'), 0o755);
  const path = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  try {
    return fn(`${bin}:${path}`);
  } finally {
    process.env.PATH = path;
  }
}

/** A task directory the runner loads: <root>/<id>/ with task.toml, instruction.md, tests/ and a reference patch. */
function fakeTask(root, id, image, { harbor = false, name = null } = {}) {
  const dir = join(root, id);
  mkdirSync(join(dir, 'tests'), { recursive: true });
  mkdirSync(join(dir, 'solution'), { recursive: true });
  writeFileSync(
    join(dir, 'task.toml'),
    `${name ? `[task]\nname = "${name}"\n\n` : ''}[environment]\ndocker_image = "${image}"\ncpus = 1\nmemory_mb = 512\n\n[verifier]\ntimeout_sec = 20\n\n[agent]\ntimeout_sec = 60\n`,
  );
  writeFileSync(join(dir, 'instruction.md'), 'A code repository is available in the `/app` directory. Fix it.\n');
  writeFileSync(join(dir, 'tests', 'test.sh'), '#!/bin/bash\n');
  writeFileSync(join(dir, 'solution', 'gold_patch.diff'), 'diff --git a/a b/a\n');
  if (harbor) writeFileSync(join(dir, 'task.harbor.toml'), '[task]\nname = "swe-rebench/x"\n');
  return dir;
}

test('graderDidNotRun: only a container that Docker could not start is not a grade', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = (image, patch = 'diff --git a/a b/a\n') => {
      const task = loadTask(`instance_t__${image}-1`, { root: join(root, 'tasks') });
      return withFakeDocker(root, () => replayPatch({ task, patch, outDir: join(root, 'out', image) }));
    };
    for (const image of [
      'img-ok',
      'img-bad',
      'img-exit-125',
      'img-exit-126',
      'img-exit-127',
      'img-exit-124',
      'img-exit-137',
      'img-ran-127',
      'img-ran-126',
    ]) {
      fakeTask(join(root, 'tasks'), `instance_t__${image}-1`, image);
    }
    for (const n of [125, 126, 127]) {
      const r = run(`img-exit-${n}`);
      assert.deepEqual(
        [r.reward, r.verifier_exit, r.timed_out, r.infra_failure, r.resolved],
        [null, n, false, true, false],
        `exit ${n}`,
      );
      assert.ok(graderDidNotRun(r));
    }
    const resolved = run('img-ok');
    assert.deepEqual([resolved.reward, resolved.resolved, resolved.infra_failure], [1, true, false], 'reward 1');
    const empty = run('img-ok', '');
    assert.deepEqual(
      [empty.reward, empty.resolved, empty.infra_failure],
      [0, false, false],
      'an empty patch grades as reward 0',
    );
    assert.equal(run('img-bad').infra_failure, false, 'reward 0');
    for (const n of [124, 137]) {
      const r = run(`img-exit-${n}`);
      assert.deepEqual(
        [r.timed_out, r.infra_failure],
        [true, false],
        `a timeout (exit ${n}) is a failed grade, not a missing one`,
      );
    }
    // A verifier that ran (the container's script wrote apply_rc) and itself exited 126/127 is a grade.
    assert.deepEqual(
      [run('img-ran-127').apply, run('img-ran-127').infra_failure, run('img-ran-126').infra_failure],
      ['0', false, false],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('gate: repeated --task checks every task, and a grading container that does not start is exit 3', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const tasks = join(root, 'tasks');
    fakeTask(tasks, 'instance_a__a-1', 'img-bad');
    fakeTask(tasks, 'instance_b__b-2', 'img-ok');
    fakeTask(tasks, 'instance_c__c-3', 'img-exit-125');
    const sbp = fileURLToPath(new URL('../sbp.mjs', import.meta.url));
    const run = (args, env = {}) =>
      withFakeDocker(root, (PATH) =>
        spawnSync(process.execPath, [sbp, ...args], {
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH,
            PLAN_EXECUTE_SBP_ROOT: tasks,
            PLAN_EXECUTE_EVALS_HOME: join(root, 'home'),
            ...env,
          },
        }),
      );
    // The first task fails: with last-wins parsing only the second would be checked, and the gate would pass.
    const both = run(['gate', '--task', 'instance_a__a-1', '--task', 'instance_b__b-2']);
    assert.equal(both.status, 2, both.stderr);
    assert.match(both.stdout, /FAIL instance_a__a-1/);
    assert.match(both.stdout, /ok +instance_b__b-2/);
    const down = run(['gate', '--task', 'instance_b__b-2', '--task', 'instance_c__c-3']);
    assert.equal(down.status, 3, down.stderr);
    assert.match(down.stderr, /instance_c__c-3: the grading container did not start \(docker run exited 125/);
    assert.match(down.stdout, /ok +instance_b__b-2/);
    // Commands that take one task or run id refuse a repeat rather than using the last.
    const repeat = run([
      'prepare',
      '--arm',
      'x',
      '--task',
      'instance_a__a-1',
      '--task',
      'instance_b__b-2',
      '--run-id',
      'r',
    ]);
    assert.equal(repeat.status, 64);
    assert.match(repeat.stderr, /prepare: --task given more than once/);
    assert.equal(run(['gate', '--task', 'instance_a__a-1', '--run-id', 'a', '--run-id', 'b']).status, 64);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rerule: repeated --run-id handles every run named', () => {
  const home = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const write = (f, text) => {
      mkdirSync(join(f, '..'), { recursive: true });
      writeFileSync(f, text);
    };
    // A run whose saved session shows a harmless command, recorded as void by an older classifier.
    const stale = (id) => {
      write(
        join(home, 'manifests', `${id}.json`),
        JSON.stringify({
          source: 'swebench-pro',
          runId: id,
          runDir: join(home, 'runs', `w-${id}`),
          internals: ['/repo/sbp'],
          launchers: [],
        }),
      );
      const session = [
        { type: 'session', version: 3, id: 's', timestamp: '2026-01-01T00:00:00Z', cwd: join(home, 'runs', `w-${id}`) },
        {
          type: 'message',
          message: {
            role: 'assistant',
            provider: 'anthropic',
            model: 'm',
            content: [
              { type: 'toolCall', id: 't1', name: 'bash', arguments: { command: 'sbx "find / -name x | head"' } },
            ],
          },
        },
      ];
      write(
        join(home, 'results', id, 'pi-session', 's.jsonl'),
        session.map((l) => JSON.stringify(l)).join('\n') + '\n',
      );
      return {
        run_id: id,
        arm: 'base-pi',
        resolved: false,
        void: 'read evaluation internals',
        replay: { reward: 1 },
        runner: { harness: 'pi' },
        rules: { common: { eval_internals_access: 1 }, web_calls: 0 },
      };
    };
    const out = join(home, 'sbp-results.jsonl');
    writeFileSync(out, ['sbp-a-r1', 'sbp-b-r1', 'sbp-c-r1'].map((id) => JSON.stringify(stale(id))).join('\n') + '\n');
    const sbp = fileURLToPath(new URL('../sbp.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [sbp, 'rerule', '--run-id', 'sbp-a-r1', '--run-id', 'sbp-b-r1'], {
      env: { ...process.env, PLAN_EXECUTE_EVALS_HOME: home },
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(out, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.equal(lines.length, 5, 'one superseding record for each of the two runs named, none for the third');
    assert.deepEqual(
      lines.slice(3).map((x) => [x.run_id, x.void, x.resolved]),
      [
        ['sbp-a-r1', null, true],
        ['sbp-b-r1', null, true],
      ],
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// A stand-in for `pi --mode rpc` that finishes every task at once. Nothing is edited, unless
// FAKE_PI_UNREADABLE names a file it leaves in the project that only root could read.
// With FAKE_PI_HANG it never finishes.
// FAKE_PI_FINAL makes the task's run one with a final review: it writes work.txt as the executor,
// starts the review, waits for the harness to save the patch, then has the file fixed (`change`) or
// leaves it (`keep`). With `early` it has the file fixed before the harness could save the patch.
const FAKE_PI = `#!/usr/bin/env node
import { appendFileSync, chmodSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
if (process.argv.includes('--version')) { console.log('0.0.0-fake'); process.exit(0); }
const telemetry = process.argv[process.argv.indexOf('--plan-execute-telemetry') + 1];
const leave = process.env.FAKE_PI_UNREADABLE;
if (leave) { writeFileSync(leave, 'x\\n'); chmodSync(leave, 0); }
const out = (r) => process.stdout.write(JSON.stringify(r) + '\\n');
createInterface({ input: process.stdin }).on('line', (line) => {
  const r = JSON.parse(line);
  if (r.type === 'get_last_assistant_text') return out({ type: 'response', id: r.id, success: true, data: { text: 'done' } });
  if (r.type === 'get_state') return out({ type: 'response', id: r.id, success: true, data: { sessionFile: null } });
  if (r.type !== 'prompt') return;
  out({ type: 'response', id: r.id, success: true, data: {} });
  if (r.message === '/plan-execute on') return;
  const final = process.env.FAKE_PI_FINAL;
  if (final) {
    const tell = (rec) => appendFileSync(telemetry, JSON.stringify(rec) + '\\n');
    const settle = () => { tell({ type: 'workflow_done', reason: 'completed' }); out({ type: 'agent_settled' }); };
    out({ type: 'agent_start' });
    writeFileSync('work.txt', 'half\\n');
    out({ type: 'agent_settled' });
    tell({ type: 'transition', transitionId: 2, from: 'execute', to: 'review', trigger: 'final', provider: 'faux', model: 'planner-model' });
    if (final === 'early') {
      writeFileSync('work.txt', 'fixed\\n');
      tell({ type: 'transition', transitionId: 3, from: 'plan', to: 'execute', trigger: 'plan', provider: 'faux', model: 'executor-model' });
      out({ type: 'agent_start' });
      setTimeout(settle, 20);
      return;
    }
    out({ type: 'agent_start' });
    const saved = join(dirname(telemetry), 'before-final-review.patch');
    const wait = setInterval(() => {
      if (!existsSync(saved)) return;
      clearInterval(wait);
      if (final === 'change') writeFileSync('work.txt', 'fixed\\n');
      out({ type: 'agent_start' }); // the corrections: not another final review
      setTimeout(settle, 20);
    }, 10);
    return;
  }
  if (!process.env.FAKE_PI_HANG) setTimeout(() => { appendFileSync(telemetry, JSON.stringify({ type: 'workflow_done', reason: 'completed' }) + '\\n'); out({ type: 'agent_settled' }); }, 20);
});
`;

/** Everything `sbp.mjs run-pi --faux` needs but Docker, Pi and a model: a template repository the fake docker "copies out of the image", a fake Pi, and an extension checkout. */
function runPiCell(root, { image, harbor = false, name = null, reviewModes = null }) {
  const repo = join(root, 'image-repo');
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'a.txt'), 'one\n');
  // An image that ships a committed build output under an ignored directory.
  writeFileSync(join(repo, '.gitignore'), 'dist/\n');
  mkdirSync(join(repo, 'dist'));
  writeFileSync(join(repo, 'dist', 'b.js'), 'built\n');
  git(repo, 'add', '-A');
  git(repo, 'add', '-f', 'dist/b.js');
  git(repo, 'commit', '-q', '-m', 'base');
  const ext = join(root, 'ext');
  mkdirSync(join(ext, 'extensions', 'plan-execute'), { recursive: true });
  writeFileSync(join(ext, 'extensions', 'plan-execute', 'index.ts'), '');
  if (reviewModes)
    writeFileSync(
      join(ext, 'extensions', 'plan-execute', 'config.ts'),
      `export const REVIEW_MODES = Object.freeze(${JSON.stringify(reviewModes)} as const);\n`,
    );
  git(ext, 'init', '-q', '-b', 'main');
  git(ext, 'add', '-A');
  git(ext, 'commit', '-q', '-m', 'ext');
  const tasks = join(root, 'tasks');
  fakeTask(tasks, 'instance_t__t-1', image, { harbor, name });
  const pi = join(root, 'fake-pi.mjs');
  writeFileSync(pi, FAKE_PI);
  chmodSync(pi, 0o755);
  writeFileSync(join(root, 'faux.json'), '[]');
  const home = join(root, 'home');
  const out = join(root, 'results.jsonl');
  const script = (name) => fileURLToPath(new URL(`../${name}.mjs`, import.meta.url));
  const run = (
    args = [
      'run-pi',
      '--arm',
      'base-pi',
      '--task',
      'instance_t__t-1',
      '--run-id',
      'sbp-t-r1',
      '--faux',
      join(root, 'faux.json'),
      '--pi',
      pi,
      '--timeout',
      '30',
      '--out',
      out,
    ],
    extraEnv = {},
    runner = 'sbp',
  ) =>
    withFakeDocker(root, (PATH) =>
      spawnSync(process.execPath, [script(runner), ...args], {
        encoding: 'utf8',
        timeout: 90_000,
        env: {
          ...process.env,
          PATH,
          FAKE_DOCKER_REPO: repo,
          PLAN_EXECUTE_EVALS_HOME: home,
          PLAN_EXECUTE_SBP_ROOT: tasks,
          PI_ORCHESTRATOR_MODE_DIR: ext,
          ...extraEnv,
        },
      }),
    );
  return {
    run,
    out,
    home,
    pi,
    taskDir: join(tasks, 'instance_t__t-1'),
    calls: () => readFileSync(join(root, 'bin', 'calls'), 'utf8').split('\n'),
    taskToml: join(tasks, 'instance_t__t-1', 'task.toml'),
  };
}

test('run-pi: a grading container that never starts records nothing, keeps the workspace and the patch, and exits 3', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = runPiCell(root, { image: 'img-exit-125' });
    const r = cell.run();
    assert.equal(r.status, 3, r.stderr);
    assert.match(
      r.stderr,
      /sbp-t-r1: the grading container did not start \(docker run exited 125, no reward written\); nothing was recorded/,
    );
    assert.match(r.stderr, /grade-saved --run-id sbp-t-r1/);
    assert.equal(existsSync(cell.out), false, 'no record appended');
    const manifest = JSON.parse(readFileSync(join(cell.home, 'manifests', 'sbp-t-r1.json'), 'utf8'));
    assert.ok(existsSync(join(manifest.runDir, 'a.txt')), 'the run directory is kept');
    assert.ok(existsSync(join(cell.home, 'results', 'sbp-t-r1', 'model.patch')), 'the patch is saved');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('run-pi: a grade that ran is appended and the workspace is removed; the record names its task source', () => {
  for (const [source, opts] of [
    ['swebench-pro', {}],
    ['swe-rebench', { harbor: true }],
    ['long', { name: 'sbp-long/instance_t__t-1' }],
  ]) {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const cell = runPiCell(root, { image: 'img-ok', ...opts });
      const r = cell.run();
      assert.equal(r.status, 0, r.stderr);
      const [record] = readFileSync(cell.out, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l));
      assert.equal(record.benchmark.name, BENCHMARK_NAMES[source]);
      assert.equal(record.replay.reward, 0, 'an empty patch');
      assert.equal(
        record.base_dirty,
        false,
        'a clean checkout with a tracked file that .gitignore matches is not dirty',
      );
      assert.ok(!('infra_failure' in record.replay), 'the flag is not part of the published replay block');
      const manifest = JSON.parse(readFileSync(join(cell.home, 'manifests', 'sbp-t-r1.json'), 'utf8'));
      assert.equal(existsSync(manifest.runDir), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

// ---- tracked files that .gitignore matches ----------------------------------

/** A repository whose HEAD tracks src/a.js, src/gone.js and (force-added) dist/b.js under an ignored dist/. */
function ignoredTrackedRepo(root) {
  const run = join(root, 'run'),
    tools = join(root, 'tools');
  mkdirSync(join(run, 'src'), { recursive: true });
  mkdirSync(join(run, 'dist'));
  mkdirSync(tools);
  git(run, 'init', '-q', '-b', 'main');
  writeFileSync(join(run, '.gitignore'), 'dist/\n');
  writeFileSync(join(run, 'src', 'a.js'), 'a1\n');
  writeFileSync(join(run, 'src', 'gone.js'), 'g\n');
  writeFileSync(join(run, 'dist', 'b.js'), 'b1\n');
  git(run, 'add', '-A');
  git(run, 'add', '-f', 'dist/b.js');
  git(run, 'commit', '-q', '-m', 'base');
  return { run, tools };
}
const names = (dir, tree) => git(dir, 'ls-tree', '-r', '--name-only', tree).split('\n').filter(Boolean).sort();

test('writeTree: seeded from HEAD, so a tracked file that .gitignore matches is in the tree, and a clean checkout is not dirty', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const { run, tools } = ignoredTrackedRepo(root);
    const head = git(run, 'rev-parse', 'HEAD^{tree}');
    // The bug this fixes: from an empty index `add -A` skips the ignored path, even though HEAD tracks it.
    assert.ok(!names(run, writeTree(run, join(tools, 'empty.index'))).includes('dist/b.js'));
    assert.equal(seededTree(run, join(tools, 'base.index')), head, 'baseTree equals the HEAD tree: baseDirty is false');
    // Untracked non-ignored files at setup make the base differ from HEAD: baseDirty is true.
    writeFileSync(join(run, 'leftover.txt'), 'x\n');
    const dirty = seededTree(run, join(tools, 'dirty.index'));
    assert.notEqual(dirty, head);
    assert.deepEqual(names(run, dirty), ['.gitignore', 'dist/b.js', 'leftover.txt', 'src/a.js', 'src/gone.js']);
    // A tracked file edited in the work tree before setup is dirty as well.
    rmSync(join(run, 'leftover.txt'));
    writeFileSync(join(run, 'dist', 'b.js'), 'b-edited\n');
    assert.notEqual(seededTree(run, join(tools, 'edited.index')), head);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('collectPatch: edits to tracked files that .gitignore matches reach the patch; deletions count, new ignored files do not', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const { run, tools } = ignoredTrackedRepo(root);
    const baseCommit = git(run, 'rev-parse', 'HEAD');
    const baseTree = seededTree(run, join(tools, 'base.index'));
    writeFileSync(join(run, 'dist', 'b.js'), 'b2\n');
    writeFileSync(join(run, 'src', 'a.js'), 'a2\n');
    rmSync(join(run, 'src', 'gone.js'));
    writeFileSync(join(run, 'src', 'new.js'), 'n\n');
    writeFileSync(join(run, 'dist', 'new.js'), 'ignored and untracked\n');
    const { patch, stats } = collectPatch({ runDir: run, toolDir: tools, baseTree, baseCommit });
    assert.deepEqual(stats.files.sort(), ['dist/b.js', 'src/a.js', 'src/gone.js', 'src/new.js']);
    assert.match(patch, /^diff --git a\/dist\/b.js b\/dist\/b.js/m);
    assert.ok(!patch.includes('dist/new.js'));
    assert.match(patch, /^deleted file mode/m);
    // The model's own index is untouched.
    assert.equal(git(run, 'status', '--porcelain', '--', 'src/new.js'), '?? src/new.js');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('writeTree: a repository without a commit falls back to the work tree alone (untracked, not ignored)', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const run = join(root, 'run'),
      tools = join(root, 'tools');
    mkdirSync(join(run, 'build'), { recursive: true });
    mkdirSync(tools);
    git(run, 'init', '-q', '-b', 'main');
    writeFileSync(join(run, '.gitignore'), 'build/\n');
    writeFileSync(join(run, 'a.txt'), 'one\n');
    writeFileSync(join(run, 'build', 'out.bin'), 'x');
    assert.deepEqual(names(run, seededTree(run, join(tools, 'unborn.index'))), ['.gitignore', 'a.txt']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---- the benchmark label follows the task source -----------------------------

test('loadTask: the source is read from the task directory (converted SWE-rebench, in-repository long, SWE-bench Pro)', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    fakeTask(join(root, 'reb'), 'instance_a__a-1', 'img', { harbor: true });
    fakeTask(join(root, 'long'), 'instance_b__b-long-x', 'img', { name: 'sbp-long/instance_b__b-long-x' });
    fakeTask(join(root, 'flat'), 'instance_c__c-1', 'img');
    fakeTask(join(root, 'nested', 'v2', 'tasks'), 'instance_d__d-1', 'img', {
      name: 'sbp-long/looks-like-long',
      harbor: true,
    });
    assert.equal(loadTask('instance_a__a-1', { root: join(root, 'reb') }).source, 'swe-rebench');
    assert.equal(loadTask('instance_b__b-long-x', { root: join(root, 'long') }).source, 'long');
    assert.equal(loadTask('instance_c__c-1', { root: join(root, 'flat') }).source, 'swebench-pro', 'neither mark');
    assert.equal(
      loadTask('instance_d__d-1', { root: join(root, 'nested') }).source,
      'swebench-pro',
      'the checkout layout is SWE-bench Pro whatever the files say',
    );
    const repo = fileURLToPath(new URL('../../../', import.meta.url));
    assert.equal(
      loadTask('instance_flipt-io__flipt-long-typed-notfound', { root: join(repo, 'tasks', 'long') }).source,
      'long',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildRecord: benchmark.name follows the task source, and a SWE-rebench record never carries a commit', () => {
  const base = {
    manifest: { runId: 'r1', arm: 'ext-pi', baseDirty: false },
    armDef: { id: 'ext-pi' },
    patchStats: { files: [], added: 0, removed: 0, bytes: 0, sha256: 'h', commits_added: 0 },
    replay: { resolved: false, reward: 0, apply: 'empty', verifier_exit: 0, duration_ms: 5, timed_out: false },
    sbpCommit: 'c'.repeat(40),
  };
  const task = (source) => ({ id: 'instance_a__b-1', repo: 'a', hard: false, ...(source ? { source } : {}) });
  assert.deepEqual(buildRecord({ ...base, task: task('swebench-pro') }).benchmark, {
    name: 'swebench-pro-v2',
    commit: 'c'.repeat(40),
  });
  assert.deepEqual(buildRecord({ ...base, task: task('long') }).benchmark, {
    name: 'orchestrator-bench-long',
    commit: 'c'.repeat(40),
  });
  // The commit found for a converted export is that of any repository the directory happens to sit in.
  assert.deepEqual(buildRecord({ ...base, task: task('swe-rebench') }).benchmark, {
    name: 'swe-rebench',
    commit: null,
  });
  assert.deepEqual(
    buildRecord({ ...base, task: task(null) }).benchmark.name,
    'swebench-pro-v2',
    'a task without a source is SWE-bench Pro',
  );
});

test('grade-saved: finishes a run whose grading container did not start, with the record the call would have appended', () => {
  const dirs = [mkdtempSync(join(tmpdir(), 'sbp-')), mkdtempSync(join(tmpdir(), 'sbp-'))];
  try {
    // Docker is down at grading time.
    const cell = runPiCell(dirs[0], { image: 'img-exit-125' });
    assert.equal(cell.run().status, 3);
    const inputs = join(cell.home, 'results', 'sbp-t-r1', 'grade-inputs.json');
    assert.ok(existsSync(inputs), "the call's inputs are saved");
    assert.equal(existsSync(cell.out), false);
    const saved = JSON.parse(readFileSync(inputs, 'utf8'));
    assert.deepEqual(Object.keys(saved).sort(), [
      'arm',
      'events',
      'extra',
      'finalText',
      'keep',
      'out',
      'rep',
      'run_id',
      'runner',
      'saved_at',
      'schema',
      'timing',
      'usage',
    ]);
    assert.deepEqual(
      [saved.arm, saved.rep, saved.out, saved.keep, saved.run_id],
      ['base-pi', 1, cell.out, false, 'sbp-t-r1'],
    );
    assert.deepEqual(Object.keys(saved.extra).sort(), ['variant', 'versions']);

    // Docker works again: the image of the task now starts.
    writeFileSync(cell.taskToml, readFileSync(cell.taskToml, 'utf8').replace('img-exit-125', 'img-ok'));
    const r = cell.run(['grade-saved', '--run-id', 'sbp-t-r1']);
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(cell.out, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1, 'exactly one record');
    assert.equal(existsSync(inputs), false, 'the inputs are removed');
    const manifest = JSON.parse(readFileSync(join(cell.home, 'manifests', 'sbp-t-r1.json'), 'utf8'));
    assert.equal(existsSync(manifest.runDir), false, 'the workspace is torn down as usual');
    // Nothing left to finish.
    assert.equal(cell.run(['grade-saved', '--run-id', 'sbp-t-r1']).status, 3);

    // The record a normal run of the same faux run appends (in another evals home, with the same run id).
    const normal = runPiCell(dirs[1], { image: 'img-ok' });
    assert.equal(normal.run().status, 0);
    const late = JSON.parse(lines[0]);
    const direct = JSON.parse(readFileSync(normal.out, 'utf8').trim());
    // Two executions of the faux run differ in their clocks only: when the record was written, when Pi started and
    // ended, the wall clock they give, and how long the replay took.
    const clocks = (r) => {
      const c = structuredClone(r);
      for (const k of ['graded_at', 'started_at', 'ended_at', 'wall_clock_ms']) delete c[k];
      delete c.replay.duration_ms;
      return c;
    };
    assert.deepEqual(clocks(late), clocks(direct));
    assert.equal(typeof late.wall_clock_ms, 'number');
    assert.deepEqual(
      [late.started_at, late.ended_at],
      [saved.timing.started_at, saved.timing.ended_at],
      "the timing is the original run's",
    );
    // The saved inputs round trip through JSON without loss.
    assert.deepEqual(JSON.parse(JSON.stringify(saved)), saved);
  } finally {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  }
});

test('grade-saved: an explicit --out wins; a grading container that still does not start keeps the inputs; no inputs is exit 3', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = runPiCell(root, { image: 'img-exit-125' });
    assert.equal(cell.run().status, 3);
    const inputs = join(cell.home, 'results', 'sbp-t-r1', 'grade-inputs.json');
    const again = cell.run(['grade-saved', '--run-id', 'sbp-t-r1']);
    assert.equal(again.status, 3, again.stderr);
    assert.match(again.stderr, /grade-saved --run-id sbp-t-r1/);
    assert.ok(existsSync(inputs), 'the inputs stay for the next attempt');
    assert.equal(existsSync(cell.out), false);
    writeFileSync(cell.taskToml, readFileSync(cell.taskToml, 'utf8').replace('img-exit-125', 'img-ok'));
    const other = join(root, 'other.jsonl');
    const r = cell.run(['grade-saved', '--run-id', 'sbp-t-r1', '--out', other]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(existsSync(cell.out), false, 'the saved --out is not used when one is given');
    assert.equal(readFileSync(other, 'utf8').trim().split('\n').length, 1);
    assert.equal(cell.run(['grade-saved', '--run-id', 'sbp-t-r1']).status, 3);
    assert.match(cell.run(['grade-saved', '--run-id', 'sbp-t-r1']).stderr, /no grade-inputs\.json/);
    assert.equal(cell.run(['grade-saved', '--run-id', 'sbp-never-ran']).status, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---- unreadable files and core dumps (issue #29) ----------------------------

/** The first bytes of an ELF file: e_type 4 is a core dump, 2 an executable. */
function elf(type, { big = false, pid = 0 } = {}) {
  const b = Buffer.alloc(64);
  b.writeUInt32BE(0x7f454c46, 0);
  b[4] = 2;
  b[5] = big ? 2 : 1;
  b[6] = 1;
  if (big) b.writeUInt16BE(type, 16);
  else b.writeUInt16LE(type, 16);
  b[63] = pid;
  return b;
}

test('collectPatch: new core dumps are left out and counted, whatever their name, committed or not; other files stay', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const { run, tools } = ignoredTrackedRepo(root);
    writeFileSync(join(run, 'fixture.core'), elf(4));
    git(run, 'add', '-A');
    git(run, 'commit', '-q', '-m', 'a core dump the repository ships');
    const baseCommit = git(run, 'rev-parse', 'HEAD');
    const manifest = { runDir: run, toolDir: tools, baseTree: seededTree(run, join(tools, 'base.index')), baseCommit };
    assert.equal(manifest.baseTree, git(run, 'rev-parse', 'HEAD^{tree}'), "the base tree keeps the repository's own");

    writeFileSync(join(run, 'src', 'core.7'), elf(4, { pid: 7 }));
    git(run, 'add', '-A');
    git(run, 'commit', '-q', '-m', 'agent');
    writeFileSync(join(run, 'core.123'), elf(4, { pid: 123 }));
    writeFileSync(join(run, 'src', 'odd "näme"\n'), elf(4, { big: true, pid: 9 }));
    const only = collectPatch(manifest);
    assert.deepEqual(
      [only.patch, only.stats.files, only.stats.core_dumps_left_out],
      ['', [], 3],
      'nothing but core dumps is an empty patch',
    );

    writeFileSync(join(run, 'fixture.core'), Buffer.concat([elf(4), Buffer.from('edited')]));
    writeFileSync(join(run, 'program'), elf(2));
    writeFileSync(join(run, 'core'), 'a text file\n');
    writeFileSync(join(run, 'src', 'core.py'), 'x = 1\n');
    writeFileSync(join(run, 'empty'), '');
    const { stats } = collectPatch(manifest);
    assert.deepEqual(stats.files.sort(), ['core', 'empty', 'fixture.core', 'program', 'src/core.py']);
    assert.equal(stats.core_dumps_left_out, 3);
    assert.ok(existsSync(join(run, 'core.123')), 'the work tree itself is not changed');

    git(run, 'checkout', '-q', '--', 'fixture.core');
    git(run, 'mv', 'fixture.core', 'src/moved.core');
    const moved = collectPatch(manifest);
    assert.match(
      moved.patch,
      /^rename from fixture\.core\nrename to src\/moved\.core$/m,
      'a core dump the repository ships can be moved',
    );
    assert.equal(moved.stats.core_dumps_left_out, 3);

    for (const f of ['core.123', 'src/core.7', 'src/odd "näme"\n']) rmSync(join(run, f));
    assert.ok(!('core_dumps_left_out' in collectPatch(manifest).stats), 'no note without core dumps');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildRecord: the record notes left-out core dumps only when there were some', () => {
  const build = (extra) =>
    buildRecord({
      manifest: { runId: 'r1', arm: 'ext-pi', baseDirty: false },
      armDef: { id: 'ext-pi' },
      task: { id: 'instance_a__b-1', repo: 'a', hard: false },
      patchStats: { files: [], added: 0, removed: 0, bytes: 0, sha256: 'h', commits_added: 0, ...extra },
      replay: { resolved: false, reward: 0, apply: 'empty', verifier_exit: 0, duration_ms: 5, timed_out: false },
      sbpCommit: 'c'.repeat(40),
    }).patch;
  assert.equal(build({ core_dumps_left_out: 2 }).core_dumps_left_out, 2);
  assert.ok(!('core_dumps_left_out' in build({})));
});

test(
  'releaseWorkTree: makes the tree readable without changing it, stops the container first when asked, and logs a failure',
  { skip: process.getuid() === 0 && 'root reads every file' },
  () => {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const { run, tools } = ignoredTrackedRepo(root);
      chmodSync(join(run, 'src', 'a.js'), 0o755);
      git(run, 'commit', '-q', '-am', 'executable');
      const manifest = {
        runId: 'r',
        runKey: 'k',
        workdir: run,
        runDir: run,
        toolDir: tools,
        baseTree: seededTree(run, join(tools, 'base.index')),
        baseCommit: git(run, 'rev-parse', 'HEAD'),
      };
      mkdirSync(join(run, 'closed'));
      writeFileSync(join(run, 'closed', 'x.txt'), 'x\n');
      writeFileSync(join(run, 'core.1'), elf(4));
      chmodSync(join(run, 'closed'), 0);
      chmodSync(join(run, 'core.1'), 0);
      chmodSync(join(run, 'src', 'a.js'), 0o311);
      assert.throws(() => collectPatch(manifest), /git add -A failed in the run dir: .*Permission denied/s);
      // In the container root runs it. This user cannot enter closed/ until its mode is fixed, so only the second pass is clean.
      const release = () =>
        spawnSync(
          '/bin/sh',
          ['-c', RELEASE_SCRIPT, 'release', run, String(process.getuid()), String(process.getgid()), 'all'],
          { encoding: 'utf8' },
        );
      release();
      const second = release();
      assert.equal(second.status, 0, second.stderr);
      const { stats } = collectPatch(manifest);
      assert.deepEqual([stats.files, stats.core_dumps_left_out], [['closed/x.txt'], 1]);

      // The calls to Docker, in order.
      const calls = join(root, 'calls');
      const bin = join(root, 'bin');
      mkdirSync(bin);
      const docker = (exit) => {
        writeFileSync(join(bin, 'docker'), `#!/bin/sh\necho "$1 $2" >> "${calls}"\necho broken >&2\nexit ${exit}\n`);
        chmodSync(join(bin, 'docker'), 0o755);
      };
      const path = process.env.PATH;
      process.env.PATH = `${bin}:${path}`;
      try {
        const logged = [];
        writeFileSync(join(run, SBX_CONFIG), 'x\n');
        docker(0);
        releaseWorkTree(manifest, { log: (m) => logged.push(m) });
        assert.ok(existsSync(join(run, SBX_CONFIG)), 'sbx keeps working between turns');
        releaseWorkTree(manifest, { stop: true, log: (m) => logged.push(m) });
        assert.equal(
          existsSync(join(run, SBX_CONFIG)),
          false,
          'a loop left on the host starts nothing in the container',
        );
        assert.deepEqual(readFileSync(calls, 'utf8').trim().split('\n'), [
          'start pe-sbx-k',
          'exec --user',
          'restart -t',
          'exec --user',
        ]);
        assert.deepEqual(logged, []);
        docker(1);
        releaseWorkTree(manifest, { stop: true, log: (m) => logged.push(m) });
        assert.equal(logged.length, 2);
        assert.match(logged[0], /^r: could not stop what still runs in the container \(1\): broken/);
      } finally {
        process.env.PATH = path;
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test(
  'run-pi: a patch that cannot be collected records nothing, keeps the inputs, and grade-saved finishes the run',
  { skip: process.getuid() === 0 && 'root reads every file' },
  () => {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const cell = runPiCell(root, { image: 'img-ok' });
      const stale = join(cell.home, 'results', 'sbp-t-r1', 'grade-inputs.json');
      // The fake docker cannot make the file readable, as when the container is gone.
      const r = cell.run(undefined, { FAKE_PI_UNREADABLE: 'left.txt', FAKE_DOCKER_NO_RELEASE: '1' });
      assert.equal(r.status, 3, r.stderr);
      assert.match(r.stderr, /sbp-t-r1: the patch could not be collected \(git add -A failed.*Permission denied/s);
      assert.match(r.stderr, /grade-saved --run-id sbp-t-r1/);
      assert.equal(existsSync(cell.out), false, 'no record appended');
      assert.ok(existsSync(stale), 'the inputs are kept');
      const manifest = JSON.parse(readFileSync(join(cell.home, 'manifests', 'sbp-t-r1.json'), 'utf8'));
      chmodSync(join(manifest.runDir, 'left.txt'), 0o644);
      const done = cell.run(['grade-saved', '--run-id', 'sbp-t-r1']);
      assert.equal(done.status, 0, done.stderr);
      const [record] = readFileSync(cell.out, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l));
      assert.deepEqual([record.resolved, record.patch.files], [true, 1]);
      assert.equal(existsSync(stale), false);
      assert.equal(existsSync(manifest.runDir), false);

      // A new attempt under the same run id, even one that stops during setup, drops the old one's inputs.
      writeFileSync(stale, '{}');
      withFakeDocker(root, () => {
        writeFileSync(join(root, 'bin', 'docker'), '#!/bin/sh\nexit 1\n');
        const env = { PLAN_EXECUTE_EVALS_HOME: cell.home };
        assert.throws(
          () => setupTask({ task: { id: 'instance_t__t-1', image: 'img-ok' }, runId: 'sbp-t-r1', env }),
          /docker pull/,
        );
      });
      assert.equal(existsSync(stale), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test('run-pi: a run that leaves an unreadable file is graded: the container is stopped, then the file is made readable', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = runPiCell(root, { image: 'img-ok' });
    const r = cell.run(undefined, { FAKE_PI_UNREADABLE: 'left.txt' });
    assert.equal(r.status, 0, r.stderr);
    const [record] = readFileSync(cell.out, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.deepEqual([record.resolved, record.patch.files], [true, 1]);
    const calls = cell.calls();
    const stopped = calls.findIndex((c) => c.startsWith('restart -t 0 pe-sbx-'));
    assert.ok(stopped > 0 && calls[stopped + 1].startsWith('exec --user 0 pe-sbx-'), calls.join('\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sbp-session: unreadable files are freed after a finished turn without stopping the container, and after a timeout with it', () => {
  for (const [hang, status] of [
    [false, 0],
    [true, 2],
  ]) {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const cell = runPiCell(root, { image: 'img-ok' });
      writeFileSync(
        join(cell.taskDir, 'session.json'),
        JSON.stringify({ kind: 'vague', turns: [{ id: 't1', text: 'Fix it.' }] }),
      );
      const r = cell.run(
        [
          'run',
          '--arm',
          'base-pi',
          '--task',
          'instance_t__t-1',
          '--run-id',
          'sess-r1',
          '--faux',
          join(root, 'faux.json'),
          '--pi',
          cell.pi,
          '--turn-timeout',
          hang ? '2' : '30',
          '--out',
          cell.out,
        ],
        { FAKE_PI_UNREADABLE: 'left.txt', ...(hang ? { FAKE_PI_HANG: '1' } : {}) },
        'sbp-session',
      );
      assert.equal(r.status, status, r.stderr);
      const [record] = readFileSync(cell.out, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l));
      assert.deepEqual(
        record.turns.map((t) => [t.exit, t.patch.files]),
        [[hang ? 'timeout' : 'done', 1]],
      );
      const calls = cell.calls();
      assert.equal(
        calls.some((c) => c.startsWith('restart ')),
        hang,
      );
      assert.equal(
        calls.some((c) => c.startsWith('start ')),
        !hang,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

// ---- the patch before the final review ----------------------------------------

/** runPiCell with an arm whose extension setting is `review: final`; `args` run it. */
function finalReviewCell(root, opts) {
  const cell = runPiCell(root, { reviewModes: ['never', 'stuck', 'final'], ...opts });
  const armsFile = join(root, 'arms.json');
  writeFileSync(
    armsFile,
    JSON.stringify({
      arms: [
        {
          id: 'ext-final',
          harness: 'pi',
          protocol: true,
          planner: '$planner',
          executor: '$executor',
          activation: { type: 'command', text: '/plan-execute on' },
          extension: { review: 'final' },
        },
      ],
    }),
  );
  const args = [
    'run-pi',
    '--arm',
    'ext-final',
    '--arms-file',
    armsFile,
    '--task',
    'instance_t__t-1',
    '--run-id',
    'sbp-t-r1',
    '--faux',
    join(root, 'faux.json'),
    '--pi',
    cell.pi,
    '--timeout',
    '30',
    '--out',
    cell.out,
  ];
  return {
    ...cell,
    args,
    armsFile,
    results: join(cell.home, 'results', 'sbp-t-r1'),
    records: () =>
      readFileSync(cell.out, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l)),
  };
}

test('run-pi: a final review that changes the patch: both patches are saved and graded, without stopping the container in between', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = finalReviewCell(root, { image: 'img-fixed' });
    const r = cell.run(cell.args, { FAKE_PI_FINAL: 'change' });
    assert.equal(r.status, 0, r.stderr);
    const [record] = cell.records();
    assert.deepEqual([record.resolved, record.replay.reward, record.before_final_review.replay.reward], [true, 1, 0]);
    assert.match(readFileSync(join(cell.results, `${BEFORE_FINAL_REVIEW}.patch`), 'utf8'), /^\+half$/m);
    assert.match(readFileSync(join(cell.results, 'model.patch'), 'utf8'), /^\+fixed$/m);
    assert.notEqual(record.before_final_review.patch.sha256, record.patch.sha256);
    assert.deepEqual([record.before_final_review.patch.files, record.before_final_review.patch.added], [1, 1]);
    assert.equal(record.variant.review, 'final');
    const pe = JSON.parse(readFileSync(join(cell.home, 'pi-agent-runs', 'sbp-t-r1', 'plan-execute.json'), 'utf8'));
    assert.equal(pe.review, 'final');
    // Freed once with the container left running, once after stopping it; two patches graded.
    const calls = cell.calls();
    assert.deepEqual(
      calls.filter((c) => /^(start|restart) /.test(c)).map((c) => c.split(' ')[0]),
      ['start', 'restart'],
    );
    assert.equal(calls.filter((c) => c.includes('pe-grade-')).length, 2);
    // The fields the runner adds are ones the published schema knows.
    const published = JSON.parse(
      readFileSync(new URL('../../../records/swe-rebench/results.jsonl', import.meta.url), 'utf8').split('\n')[0],
    );
    assert.deepEqual(validateRecord({ ...published, before_final_review: record.before_final_review }), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('run-pi: a final review that leaves the patch alone: graded once', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = finalReviewCell(root, { image: 'img-fixed' });
    const r = cell.run(cell.args, { FAKE_PI_FINAL: 'keep' });
    assert.equal(r.status, 0, r.stderr);
    const [record] = cell.records();
    assert.equal(record.before_final_review.replay, null);
    assert.deepEqual(record.before_final_review.patch, record.patch);
    assert.equal(cell.calls().filter((c) => c.includes('pe-grade-')).length, 1);
    // The same run id again, now without a final review: nothing of the first attempt is left.
    const again = cell.run([...cell.args, '--force']);
    assert.equal(again.status, 0, again.stderr);
    assert.ok(!('before_final_review' in cell.records()[1]));
    assert.equal(existsSync(join(cell.results, `${BEFORE_FINAL_REVIEW}.patch`)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('run-pi: corrections that start before the patch is saved: no patch from before the final review is recorded', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = finalReviewCell(root, { image: 'img-fixed' });
    const r = cell.run(cell.args, { FAKE_PI_FINAL: 'early' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /could not be collected \(the corrections started before it was saved\)/);
    const [record] = cell.records();
    assert.deepEqual([record.resolved, record.before_final_review], [true, null]);
    assert.equal(existsSync(join(cell.results, `${BEFORE_FINAL_REVIEW}.patch`)), false);
    assert.equal(cell.calls().filter((c) => c.includes('pe-grade-')).length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The fake Pi above states the order of events; this one checks it against the real Pi and extension.
const realExtension = extensionProblem() ? null : extensionPaths();
const noFinalReview = !realExtension
  ? 'PI_ORCHESTRATOR_MODE_DIR is not set'
  : !extensionReviewModes(realExtension).includes('final') && 'the extension checkout has no review setting';
test(
  "run-pi with the real extension: the saved patch is the executor's work before the final review",
  { skip: noFinalReview },
  () => {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const cell = finalReviewCell(root, { image: 'img-fixed' });
      const plan = (text) => ({
        expectModel: 'planner-model',
        toolCalls: [{ name: 'exit_plan_mode', arguments: { plan: text } }],
      });
      const write = (content) => ({
        expectModel: 'executor-model',
        toolCalls: [{ name: 'write', arguments: { path: 'work.txt', content } }],
      });
      const say = (expectModel, text) => ({ expectModel, text });
      // A scripted model answers at once: the tests it runs give the harness the time a real review takes.
      const runTests = {
        expectModel: 'planner-model',
        toolCalls: [{ name: 'bash', arguments: { command: 'sbx pytest' } }],
      };
      writeFileSync(
        join(root, 'faux.json'),
        JSON.stringify([
          plan('Write work.txt.'),
          write('half\n'),
          say('executor-model', 'Done.'),
          runTests,
          plan('Fix work.txt.'),
          write('fixed\n'),
          say('executor-model', 'Fixed.'),
        ]),
      );
      const args = cell.args.map((x) => (x === cell.pi ? realExtension.piBin : x));
      const r = cell.run(args, {
        PI_ORCHESTRATOR_MODE_DIR: realExtension.root,
        NODE_TEST_CONTEXT: '',
        FAKE_DOCKER_PYTEST_UNTIL: join(cell.results, `${BEFORE_FINAL_REVIEW}.patch`),
      });
      assert.equal(r.status, 0, r.stderr);
      const [record] = cell.records();
      assert.deepEqual(
        record.runner.loop.transitions.map((t) => t.trigger),
        ['plan', 'final', 'plan'],
      );
      assert.match(readFileSync(join(cell.results, `${BEFORE_FINAL_REVIEW}.patch`), 'utf8'), /^\+half$/m);
      assert.deepEqual([record.before_final_review.replay.reward, record.replay.reward], [0, 1]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test('grade-saved: finishes a run with a final review, both patches graded', () => {
  const root = mkdtempSync(join(tmpdir(), 'sbp-'));
  try {
    const cell = finalReviewCell(root, { image: 'img-exit-125' });
    assert.equal(cell.run(cell.args, { FAKE_PI_FINAL: 'change' }).status, 3);
    assert.equal(existsSync(cell.out), false);
    writeFileSync(cell.taskToml, readFileSync(cell.taskToml, 'utf8').replace('img-exit-125', 'img-fixed'));
    const r = cell.run(['grade-saved', '--run-id', 'sbp-t-r1', '--arms-file', cell.armsFile]);
    assert.equal(r.status, 0, r.stderr);
    const [record] = cell.records();
    assert.deepEqual([record.replay.reward, record.before_final_review.replay.reward], [1, 0]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('run-pi: an extension checkout without the review setting is refused before anything is set up', () => {
  for (const reviewModes of [null, ['never', 'stuck']]) {
    const root = mkdtempSync(join(tmpdir(), 'sbp-'));
    try {
      const cell = finalReviewCell(root, { image: 'img-fixed', reviewModes });
      const r = cell.run(cell.args);
      assert.equal(r.status, 3, r.stderr);
      assert.match(r.stderr, /arm ext-final: the extension checkout has no review setting "final"/);
      assert.equal(existsSync(cell.out), false);
      assert.equal(existsSync(join(cell.home, 'manifests')), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('record schema: before_final_review and variant.review are optional and checked', () => {
  const run = () =>
    JSON.parse(
      readFileSync(new URL('../../../records/swe-rebench/results.jsonl', import.meta.url), 'utf8')
        .split('\n')
        .find((l) => l.includes('"variant"')),
    );
  const errors = (change) => {
    const r = run();
    change(r);
    return validateRecord(r);
  };
  assert.deepEqual(
    errors((r) => {
      r.before_final_review = null;
      r.variant.review = 'never';
    }),
    [],
  );
  assert.deepEqual(
    errors((r) => {
      r.before_final_review = { patch: r.patch, replay: null };
    }),
    [],
  );
  assert.equal(
    errors((r) => {
      r.before_final_review = { patch: r.patch };
    }).length,
    1,
  );
  assert.equal(
    errors((r) => {
      r.variant.review = 'always';
    }).length,
    1,
  );
});

test('record schema: core_dumps_left_out validates in a run and in a session turn, and is never 0', () => {
  const first = (suite) =>
    JSON.parse(
      readFileSync(new URL(`../../../records/${suite}/results.jsonl`, import.meta.url), 'utf8').split('\n')[0],
    );
  for (const n of [2, 0]) {
    const run = first('swe-rebench'),
      session = first('session');
    run.patch.core_dumps_left_out = n;
    session.turns[0].patch.core_dumps_left_out = n;
    for (const r of [run, session]) assert.equal(validateRecord(r).length, n ? 0 : 1);
  }
});
