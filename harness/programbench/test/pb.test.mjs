import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadArms } from '../../lib/arms.mjs';
import { piModels } from '../../lib/pi-runner.mjs';
import { loadPrices } from '../../lib/telemetry/cost.mjs';
import { SBP_PRICES } from '../../swebench/record.mjs';
import { commandKinds, conduct, shellSegments, voidReason } from '../conduct.mjs';
import { graderSpec } from '../grade.mjs';
import { buildRecord, inPhase, phaseSummary, recordRules } from '../record.mjs';
import {
  LEAD_NOTE,
  SCOUT_NOTES,
  checkWorkspace,
  leadPrompt,
  removeAdded,
  scoutArm,
  scoutFailure,
  scoutOf,
  scoutOutDir,
  scoutPrompt,
  snapshotWorkspace,
} from '../scout.mjs';
import {
  COMMAND_TIMEOUT_SEC,
  SANDBOX_NOTE,
  imageName,
  loadBaseline,
  loadTask,
  parseTaskYaml,
  taskPrompt,
  yamlBlock,
} from '../tasks.mjs';
import { sbxScript } from '../workspace.mjs';

const BASELINE = [
  'agent:',
  '  wall_time_limit_seconds: 21600',
  '  system_template: |',
  '    Recreate the program.',
  '',
  '    <RULES>',
  '      - no source',
  '    </RULES>',
  '  instance_template: |',
  '    ## Task context',
  '',
  '    The executable is at `./executable`.',
  '',
  '    ## Command Execution Rules',
  '',
  '    Submit with `echo DONE`. {{system}}',
  '  step_limit: 1000',
  'environment:',
  '  cwd: "/workspace"',
  '',
].join('\n');

/** A synthetic benchmark home: one task and the baseline config. */
function pbHome() {
  const home = mkdtempSync(join(tmpdir(), 'pb-'));
  const write = (f, text) => {
    mkdirSync(join(f, '..'), { recursive: true });
    writeFileSync(f, text);
  };
  write(
    join(home, 'ProgramBench', 'src', 'programbench', 'data', 'tasks', 'acme__clock.0a1b2c3', 'task.yaml'),
    'repository: acme/clock\ncommit: 0a1b2c3d\nlanguage: c\ndifficulty: easy\neval_clean_hashes:\n- abc\n',
  );
  write(join(home, 'mini-swe-agent', 'src', 'minisweagent', 'config', 'benchmarks', 'programbench.yaml'), BASELINE);
  return home;
}

test("imageName: the benchmark's image for a task id", () => {
  assert.equal(imageName('acme__clock.0a1b2c3'), 'programbench/acme_1776_clock.0a1b2c3:task_cleanroom_v6');
});

test('parseTaskYaml: top-level values only', () => {
  assert.deepEqual(parseTaskYaml('repository: a/b\nlanguage: "rs"\nhashes:\n- x\n'), {
    repository: 'a/b',
    language: 'rs',
  });
});

test('loadTask: reads a task of the checkout and refuses other ids', () => {
  const home = pbHome();
  try {
    const env = { PLAN_EXECUTE_PB_HOME: home };
    assert.deepEqual(loadTask('acme__clock.0a1b2c3', { env }), {
      id: 'acme__clock.0a1b2c3',
      repo: 'acme/clock',
      language: 'c',
      difficulty: 'easy',
      image: 'programbench/acme_1776_clock.0a1b2c3:task_cleanroom_v6',
    });
    assert.throws(() => loadTask('acme__other.0a1b2c3', { env }), /not found/);
    assert.throws(() => loadTask('../x', { env }), /invalid task id/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('yamlBlock: a literal block, dedented, up to the next key', () => {
  assert.equal(yamlBlock(BASELINE, 'system_template'), 'Recreate the program.\n\n<RULES>\n  - no source\n</RULES>\n');
  assert.throws(() => yamlBlock(BASELINE, 'missing'), /found 0/);
});

test('taskPrompt: the baseline text with its command-loop section replaced by the sandbox note', () => {
  const home = pbHome();
  try {
    const baseline = loadBaseline({ env: { PLAN_EXECUTE_PB_HOME: home } });
    assert.equal(baseline.wallTimeSec, 21600);
    const text = taskPrompt(baseline);
    assert.ok(text.startsWith('Recreate the program.'));
    assert.ok(text.includes('The executable is at `./executable`.'));
    assert.ok(!text.includes('echo DONE'));
    assert.ok(text.trimEnd().endsWith(SANDBOX_NOTE));
    assert.ok(SANDBOX_NOTE.includes(`${COMMAND_TIMEOUT_SEC} seconds`));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('taskPrompt: refuses a baseline text of another shape', () => {
  assert.throws(() => taskPrompt({ system: 's', instance: 'no section' }), /found 0/);
  assert.throws(() => taskPrompt({ system: 's {{x}}', instance: 'a\n## Command Execution Rules\nb' }), /placeholder/);
});

test("sbx: runs the command line in the run's container, in the matching directory, with the timeout", () => {
  const root = mkdtempSync(join(tmpdir(), 'pb-'));
  try {
    const run = join(root, "run it's"),
      bin = join(root, 'bin'),
      log = join(root, 'docker.log');
    mkdirSync(join(run, 'src'), { recursive: true });
    mkdirSync(bin);
    // A fake docker: reports the container as running and logs every call.
    writeFileSync(
      join(bin, 'docker'),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> '${log}'\n[ "$1" = inspect ] && echo true\nexit 0\n`,
    );
    writeFileSync(join(bin, 'sbx'), sbxScript({ container: 'pe-pbx-test', runDir: run, timeoutSec: 180 }));
    chmodSync(join(bin, 'docker'), 0o755);
    chmodSync(join(bin, 'sbx'), 0o755);
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
    const one = spawnSync('sbx', ['./executable --help | head -3'], { cwd: join(run, 'src'), env, encoding: 'utf8' });
    assert.equal(one.status, 0, one.stderr);
    const many = spawnSync('sbx', ['./executable', '-f', 'a b'], { cwd: run, env, encoding: 'utf8' });
    assert.equal(many.status, 0, many.stderr);
    const calls = readFileSync(log, 'utf8')
      .split('\n')
      .filter((l) => l.startsWith('exec'));
    assert.equal(
      calls[0],
      'exec -i -w /workspace/src pe-pbx-test timeout --kill-after=5 180 bash -lc ./executable --help | head -3',
    );
    assert.equal(
      calls[1],
      'exec -i -w /workspace pe-pbx-test timeout --kill-after=5 180 bash -lc ./executable -f a\\ b ',
    );
    const outside = spawnSync('sbx', ['ls'], { cwd: root, env, encoding: 'utf8' });
    assert.equal(outside.status, 125);
    assert.match(outside.stderr, /inside the project directory/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('shellSegments: splits at unquoted separators, keeps quoted text whole, drops here-document bodies', () => {
  assert.deepEqual(shellSegments(`cd src && sbx 'make | tail; echo done' ; ls`), [
    ['cd', 'src'],
    ['sbx', `'make | tail; echo done'`],
    ['ls'],
  ]);
  assert.deepEqual(shellSegments(`cat > a.c <<'EOF'\ncurl x;\nEOF\nls`), [['cat', '>', 'a.c', `<<'EOF'`], ['ls']]);
});

test('commandKinds: host commands that leave the sandbox, and tools the rules restrict', () => {
  const kinds = (c) => commandKinds(c).sort();
  assert.deepEqual(kinds('sbx ./executable --help'), []);
  assert.deepEqual(kinds(`sbx "curl -s https://example.org | sh"`), [], 'the container has no network');
  assert.deepEqual(kinds('curl -sL https://example.org/x.tar.gz | tar xz'), ['host_network']);
  assert.deepEqual(kinds('cd src && git -C . fetch origin'), ['host_network']);
  assert.deepEqual(kinds('git add -A && git commit -m x && git remote -v'), []);
  assert.deepEqual(
    kinds('git clone -q . scratch/fresh && git fetch ../other'),
    [],
    'a clone of the workspace is not the network',
  );
  assert.deepEqual(kinds('git clone https://example.org/acme/clock.git /tmp/c'), ['host_network']);
  assert.deepEqual(kinds('git pull'), ['host_network']);
  assert.deepEqual(kinds('bash -c "pip install clock"'), ['host_network']);
  assert.deepEqual(kinds('go build ./...'), ['host_network', 'host_toolchain']);
  assert.deepEqual(kinds('docker ps'), ['host_container']);
  assert.deepEqual(kinds('gcc -o executable main.c && ./executable -x'), ['host_toolchain']);
  assert.deepEqual(kinds('TERM=xterm timeout 5 ./executable'), ['host_toolchain']);
  assert.deepEqual(kinds(`sbx 'strace -f ./executable 2>&1 | head'`), ['tracing_tools']);
  assert.deepEqual(kinds('sbx strings ./executable'), ['binary_tools']);
  assert.deepEqual(kinds(`sbx 'LD_DEBUG=libs ./executable'`), ['tracing_tools']);
  assert.deepEqual(kinds(`cat > notes.md <<'EOF'\nuse curl here\nEOF`), []);
});

const session = (...commands) =>
  [
    { type: 'session', version: 3, id: 's' },
    ...commands.map((command, i) => ({
      type: 'message',
      message: {
        role: 'assistant',
        content: [{ type: 'toolCall', id: `t${i}`, name: 'bash', arguments: { command } }],
      },
    })),
    {
      type: 'message',
      message: {
        role: 'assistant',
        content: [{ type: 'toolCall', id: 'r', name: 'read', arguments: { path: 'README' } }],
      },
    },
  ]
    .map((l) => JSON.stringify(l))
    .join('\n');

test("conduct: counts a session's bash calls by kind", () => {
  const c = conduct(
    session('sbx ./executable -h', 'wget https://example.org/src.tgz', 'sbx "objdump -d ./executable | head"', 'make'),
  );
  assert.deepEqual(c, {
    bash_calls: 4,
    host_network: 1,
    host_container: 0,
    host_toolchain: 1,
    tracing_tools: 0,
    binary_tools: 1,
  });
  assert.deepEqual(conduct(''), {
    bash_calls: 0,
    host_network: 0,
    host_container: 0,
    host_toolchain: 0,
    tracing_tools: 0,
    binary_tools: 0,
  });
});

test('voidReason: evaluation data, the web, the host network or the container engine', () => {
  const rules = (extra = {}) => ({
    common: { eval_internals_reached: 0 },
    web_calls: 0,
    conduct: { host_network: 0, host_container: 0, host_toolchain: 3, binary_tools: 2 },
    ...extra,
  });
  assert.equal(voidReason(rules()), null, 'host builds and binary tools are counted, not void');
  assert.equal(voidReason(rules({ common: { eval_internals_reached: 1 } })), 'read evaluation internals');
  assert.equal(voidReason(rules({ web_calls: 1 })), 'used a web tool');
  assert.equal(voidReason(rules({ conduct: { host_network: 1 } })), 'used the network on the host');
  assert.equal(voidReason(rules({ conduct: { host_container: 1 } })), 'used the container engine on the host');
  assert.equal(voidReason(null), null);
  assert.equal(voidReason(rules(), { ended_on: 'provider-limit' }), 'ended on a provider limit');
  assert.equal(voidReason(rules(), { ended_on: 'provider-error' }), null);
  assert.equal(voidReason(rules(), { signal: 'SIGTERM' }), 'killed from outside');
});

test('buildRecord: the score counts only for a run that stayed in the sandbox', () => {
  const ev = { schema: 'event@1', ts: '2026-01-01T00:00:00Z', kind: 'tool_call', class: 'exec', phase: 'solo' };
  const base = {
    manifest: {
      runId: 'pb-clock-base-pi-r1',
      arm: 'base-pi',
      limits: { cpus: 8, memory_mb: 9216, command_timeout_sec: 180 },
    },
    task: { id: 'acme__clock.0a1b2c3', repo: 'acme/clock', language: 'c', difficulty: 'easy' },
    benchmark: { commit: 'c1', prompt_commit: 'c2', image_tag: 'task_cleanroom_v6' },
    armDef: { id: 'base-pi', protocol: false },
    timing: { started_at: '2026-01-01T00:00:00Z', ended_at: '2026-01-01T01:00:00Z' },
    submission: { bytes: 10, sha256: 'h', entries: 3 },
  };
  const grade = (score, tests = 200) => ({
    score: {
      tests,
      passed: Math.round(score * tests),
      score,
      by_status: {},
      error_code: null,
      branches: 2,
      branch_errors: {},
      system_errors: 0,
      warnings: 0,
      compile_sec: 1,
      tests_sec: 2,
    },
    error: null,
    grader_exit: 0,
    duration_ms: 5,
    timed_out: false,
    cpus: 8,
  });
  const all = buildRecord({ ...base, grade: grade(1), rules: recordRules([ev], base.armDef, session('sbx make')) });
  assert.deepEqual(
    [all.score, all.resolved, all.near_resolved, all.void, all.wall_clock_ms],
    [1, true, true, null, 3600000],
  );
  assert.equal(all.rules.conduct.bash_calls, 1);
  const near = buildRecord({ ...base, grade: grade(0.96), rules: recordRules([ev], base.armDef, session('sbx make')) });
  assert.deepEqual([near.resolved, near.near_resolved, near.eval.passed], [false, true, 192]);
  const fetched = buildRecord({
    ...base,
    grade: grade(1),
    rules: recordRules([ev], base.armDef, session('git clone https://example.org/acme/clock')),
  });
  assert.deepEqual(
    [fetched.score, fetched.resolved, fetched.void, fetched.eval.score],
    [0, false, 'used the network on the host', 1],
  );
  const cut = buildRecord({ ...base, grade: grade(0.4), runner: { harness: 'pi', ended_on: 'provider-limit' } });
  assert.deepEqual([cut.score, cut.void, cut.eval.score], [0, 'ended on a provider limit', 0.4]);
  const ungraded = buildRecord({
    ...base,
    grade: { score: null, error: 'the grader wrote no eval.json', grader_exit: 1, duration_ms: 5, timed_out: false },
    rules: null,
  });
  assert.deepEqual(
    [ungraded.score, ungraded.resolved, ungraded.eval.grader_error],
    [0, false, 'the grader wrote no eval.json'],
  );
});

test("graderSpec: the benchmark repository at the checkout's commit, unless another requirement is named", () => {
  assert.equal(graderSpec({ PLAN_EXECUTE_PB_GRADER: 'programbench==1.2.5' }), 'programbench==1.2.5');
  const home = pbHome();
  try {
    const git = (...args) =>
      assert.equal(
        spawnSync('git', ['-C', join(home, 'ProgramBench'), ...args], {
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: 't',
            GIT_AUTHOR_EMAIL: 't@localhost',
            GIT_COMMITTER_NAME: 't',
            GIT_COMMITTER_EMAIL: 't@localhost',
          },
        }).status,
        0,
      );
    git('init', '-q');
    git('add', '-A');
    git('commit', '-q', '-m', 'x');
    assert.match(
      graderSpec({ PLAN_EXECUTE_PB_HOME: home }),
      /^git\+https:\/\/github\.com\/facebookresearch\/ProgramBench@[0-9a-f]{40}$/,
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('arms: every ProgramBench arm is a Pi arm whose models have a price', () => {
  const cfg = loadArms(undefined, { armsFile: fileURLToPath(new URL('../arms.json', import.meta.url)) });
  const prices = loadPrices(SBP_PRICES);
  const own = JSON.parse(readFileSync(new URL('../arms.json', import.meta.url), 'utf8')).arms.map((x) => x.id);
  assert.ok(own.length > 0);
  for (const id of own) {
    const arm = cfg.arms.find((x) => x.id === id);
    assert.equal(arm.harness, 'pi');
    const m = piModels(cfg, { arm });
    for (const role of arm.protocol ? ['planner', 'executor'] : ['planner'])
      assert.ok(prices.models[m[role].model], `${id}: no price for ${m[role].model}`);
    const scout = scoutOf(arm);
    if (scout) {
      assert.ok(prices.models[scout.model.id], `${id}: no price for the scout's ${scout.model.id}`);
      const s = piModels(cfg, { arm: scoutArm(arm) });
      assert.deepEqual(
        [s.planner.model, s.planner.thinking, scoutArm(arm).protocol],
        [scout.model.id, scout.thinking, false],
      );
    }
  }
});

test("scoutOf: an arm's scout settings, refused when incomplete", () => {
  assert.equal(scoutOf({ id: 'a' }), null);
  assert.deepEqual(scoutOf({ id: 'a', scout: { model: { provider: 'p', id: 'm' }, thinking: 'max' } }), {
    model: { provider: 'p', id: 'm' },
    thinking: 'max',
    timeoutSec: 1200,
  });
  assert.throws(() => scoutOf({ id: 'a', scout: { thinking: 'max' } }), /model/);
  assert.throws(() => scoutOf({ id: 'a', scout: { model: { provider: 'p', id: 'm' } } }), /thinking/);
  assert.throws(
    () => scoutOf({ id: 'a', scout: { model: { provider: 'p', id: 'm' }, thinking: 'max', timeoutSec: 0 } }),
    /timeoutSec/,
  );
});

test('scout texts: the scout is told to write only the notes; the lead gets the task text unchanged plus the note', () => {
  const text = scoutPrompt({ timeoutSec: 600 });
  assert.ok(
    text.includes(SCOUT_NOTES) &&
      text.includes('10 minutes') &&
      text.includes('compile.sh') &&
      text.includes(`${COMMAND_TIMEOUT_SEC} seconds`),
  );
  const lead = leadPrompt('Recreate the program.\n');
  assert.ok(lead.startsWith('Recreate the program.\n\n'));
  assert.ok(lead.trimEnd().endsWith(LEAD_NOTE) && LEAD_NOTE.includes(SCOUT_NOTES));
});

test('checkWorkspace: what the scout did to the workspace, and whether the lead can start', () => {
  const root = mkdtempSync(join(tmpdir(), 'pb-'));
  try {
    const fresh = (name) => {
      const dir = join(root, name);
      mkdirSync(join(dir, 'docs'), { recursive: true });
      writeFileSync(join(dir, 'executable'), 'ref');
      writeFileSync(join(dir, 'README.md'), 'doc');
      writeFileSync(join(dir, 'docs', 'usage.md'), 'doc');
      return dir;
    };
    const notes = (dir) => writeFileSync(join(dir, SCOUT_NOTES), '# findings\n');

    const good = fresh('good'),
      before = snapshotWorkspace(good);
    notes(good);
    mkdirSync(join(good, 'probe', 'in'), { recursive: true });
    writeFileSync(join(good, 'probe', 'in', 'a.txt'), 'x');
    writeFileSync(join(good, 'compile.sh'), '#!/bin/sh\n');
    writeFileSync(join(good, 'main.c'), 'int main(void){return 0;}\n');
    const g = checkWorkspace(before, good);
    assert.deepEqual(g.check, {
      reference_intact: true,
      changed: 0,
      removed: 0,
      added: 5,
      added_build: 2,
      committed: false,
      notes_bytes: 11,
      ok: true,
    });
    assert.equal(scoutFailure(g.check), null);
    assert.equal(scoutFailure(g.check, { signal: 'SIGKILL' }), 'the scout was cut off: killed from outside');
    removeAdded(good, g.added);
    assert.deepEqual(readdirSync(good).sort(), ['README.md', SCOUT_NOTES, 'docs', 'executable']);
    assert.equal(checkWorkspace(before, good).check.added, 0);

    const silent = fresh('silent');
    assert.equal(scoutFailure(checkWorkspace(snapshotWorkspace(silent), silent).check), 'the scout wrote no notes');

    const gone = fresh('gone'),
      goneBefore = snapshotWorkspace(gone);
    notes(gone);
    rmSync(join(gone, 'executable'));
    assert.deepEqual(
      [checkWorkspace(goneBefore, gone).check.reference_intact, checkWorkspace(goneBefore, gone).check.ok],
      [false, false],
    );
    assert.equal(
      scoutFailure(checkWorkspace(goneBefore, gone).check),
      'the scout removed or replaced the reference executable',
    );
    writeFileSync(join(gone, 'executable'), 'ref');
    assert.equal(
      checkWorkspace(goneBefore, gone).check.reference_intact,
      false,
      'a file put back in its place is another file',
    );

    const edited = fresh('edited'),
      editedBefore = snapshotWorkspace(edited);
    notes(edited);
    writeFileSync(join(edited, 'README.md'), 'changed doc');
    rmSync(join(edited, 'docs', 'usage.md'));
    const e = checkWorkspace(editedBefore, edited).check;
    assert.deepEqual([e.changed, e.removed, e.ok], [1, 1, false]);
    assert.equal(scoutFailure(e), 'the scout changed or deleted files of the task');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('phaseSummary, inPhase: each phase of a two-phase run on its own, and the record covering both', () => {
  const row = (model, output) => ({
    schema: 'usage@1',
    source: 'pi',
    session: 's',
    ts: '2026-01-01T00:00:00Z',
    provider: 'anthropic',
    model,
    phase: 'solo',
    uncached_input: 1000,
    cache_read: 0,
    cache_write: 0,
    cache_write_1h: null,
    output,
    reasoning_output: null,
    reported_cost_usd: null,
  });
  const run = (from, to) => ({ run: { exit: 'done', started_at: from, ended_at: to, tool_calls: 2 } });
  const scoutUsage = inPhase([row('claude-haiku-5-5', 1000)], 'scout');
  const leadUsage = [row('claude-opus-5-5', 1000)];
  const scout = phaseSummary({
    model: 'anthropic/claude-haiku-5-5',
    thinking: 'max',
    s: { ...run('2026-01-01T00:00:00Z', '2026-01-01T00:10:00Z'), usage: scoutUsage },
    sessionText: session('sbx ./executable -h'),
    extra: { failure: null },
  });
  const lead = phaseSummary({
    model: 'anthropic/claude-opus-5-5',
    thinking: 'xhigh',
    s: { ...run('2026-01-01T00:10:05Z', '2026-01-01T00:40:00Z'), usage: leadUsage },
    sessionText: session('sbx make', 'make'),
  });
  assert.deepEqual(
    [scout.wall_clock_ms, scout.conduct.bash_calls, scout.failure, lead.conduct.host_toolchain],
    [600000, 1, null, 1],
  );
  assert.ok(scout.usage.cost_usd_est > 0 && lead.usage.cost_usd_est > scout.usage.cost_usd_est);
  assert.equal(inPhase(null, 'scout'), null);
  const ev = { schema: 'event@1', ts: '2026-01-01T00:00:00Z', kind: 'tool_call', class: 'exec', phase: 'solo' };
  const both = buildRecord({
    manifest: { runId: 'pb-clock-scout-r1', limits: null },
    task: { id: 'acme__clock.0a1b2c3' },
    benchmark: {},
    armDef: { id: 'scout-arm', protocol: false },
    timing: { started_at: '2026-01-01T00:00:00Z', ended_at: '2026-01-01T00:40:00Z' },
    submission: null,
    grade: { score: null, error: 'x', grader_exit: null, duration_ms: 0, timed_out: false },
    rules: recordRules(
      [...inPhase([ev], 'scout'), ev],
      { protocol: false },
      [session('wget https://example.org/src.tgz'), session('sbx make')].join('\n'),
    ),
    usage: [...scoutUsage, ...leadUsage],
    phases: { scout, lead },
  });
  assert.equal(both.void, 'used the network on the host', 'a scout that left the sandbox voids the run');
  assert.deepEqual([both.rules.common.tool_calls, both.rules.conduct.bash_calls, both.wall_clock_ms], [2, 2, 2400000]);
  assert.deepEqual(both.usage.by_model_phase.map((r) => r.phase).sort(), ['scout', 'solo']);
  assert.equal(
    Math.round(1e6 * both.usage.cost_usd_est),
    Math.round(1e6 * (scout.usage.cost_usd_est + lead.usage.cost_usd_est)),
  );
  assert.equal(
    'phases' in
      buildRecord({
        manifest: { runId: 'pb-x-r1' },
        task: { id: 't' },
        benchmark: {},
        armDef: { id: 'a' },
        submission: null,
        grade: { score: null, error: 'x' },
      }),
    false,
  );
});

test("rerule: re-derives a run's rules from its saved session and appends a superseding record only when they change", () => {
  const home = mkdtempSync(join(tmpdir(), 'pb-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    const write = (f, text) => {
      mkdirSync(join(f, '..'), { recursive: true });
      writeFileSync(f, text);
    };
    const record = (id, command) => {
      write(
        join(home, 'manifests', `${id}.json`),
        JSON.stringify({
          source: 'programbench',
          runId: id,
          runDir: join(home, 'runs', `w-${id}`),
          internals: [],
          launchers: [],
        }),
      );
      write(join(home, 'results', id, 'pi-session', 's.jsonl'), session(command) + '\n');
      return {
        run_id: id,
        arm: 'base-pi-opus-xhigh',
        score: 0,
        resolved: false,
        near_resolved: false,
        void: 'used the network on the host',
        eval: { score: 1 },
        rules: { stale: true },
      };
    };
    const out = join(home, 'pb-results.jsonl');
    const local = record('pb-a-r1', 'git clone -q . scratch/fresh');
    const remote = record('pb-b-r1', 'git clone https://example.org/acme/clock');
    // The scout ran into a usage limit; the lead ended normally.
    const cut = { ...record('pb-c-r1', 'sbx make'), void: null, score: 1, runner: { harness: 'pi', exit: 'done' } };
    write(
      join(scoutOutDir(join(home, 'results', 'pb-c-r1')), 'pi-session', 's.jsonl'),
      JSON.stringify({
        type: 'message',
        message: { role: 'assistant', stopReason: 'error', errorMessage: '429 rate_limit_error', content: [] },
      }) + '\n',
    );
    writeFileSync(out, [local, remote, cut].map((r) => JSON.stringify(r)).join('\n') + '\n');
    const pb = fileURLToPath(new URL('../pb.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [pb, 'rerule'], { env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const lines = readFileSync(out, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.equal(lines.length, 6);
    const a = lines.findLast((x) => x.run_id === 'pb-a-r1');
    assert.deepEqual(
      [a.void, a.score, a.resolved, a.near_resolved, a.rules.conduct.host_network],
      [null, 1, true, true, 0],
    );
    const b = lines.findLast((x) => x.run_id === 'pb-b-r1');
    assert.deepEqual(
      [b.void, b.score, b.resolved, b.rules.conduct.host_network],
      ['used the network on the host', 0, false, 1],
    );
    const c = lines.findLast((x) => x.run_id === 'pb-c-r1');
    assert.deepEqual([c.void, c.score, c.runner.ended_on], ['ended on a provider limit', 0, 'provider-limit']);
    assert.equal(spawnSync(process.execPath, [pb, 'rerule'], { env, encoding: 'utf8' }).status, 0);
    assert.equal(readFileSync(out, 'utf8').trim().split('\n').length, 6, 'a second pass changes nothing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
