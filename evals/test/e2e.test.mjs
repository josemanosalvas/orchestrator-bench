// End to end: fresh run dir -> hand-made solution -> grade, for every fixture.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const home = mkdtempSync(join(tmpdir(), 'pe-evals-home-'));
process.env.PLAN_EXECUTE_EVALS_HOME = home;
const { setupRun } = await import('../lib/setup.mjs');
const { applySolution } = await import('../lib/simulate.mjs');
const { gradeRun } = await import('../lib/grade.mjs');
const { loadFixture } = await import('../lib/fixtures.mjs');
const { runPaths, EVALS_ROOT } = await import('../lib/paths.mjs');

after(() => rmSync(home, { recursive: true, force: true }));

async function simulate(fixtureId, solution) {
  const fx = loadFixture(fixtureId);
  const runId = `t-${fixtureId}-${solution}`;
  const manifest = await setupRun({ fixtureId, runId, force: true });
  const { events, finalText, shape } = await applySolution({ manifest, solutionDir: join(fx.solutionsDir, solution), outDir: runPaths(runId).outDir });
  const rec = await gradeRun({ manifest, finalText, events, arm: shape === 'two-model' ? 'skill-t3' : 'base-cc' });
  return { manifest, rec };
}

const failing = (rec) => rec.primary.filter((k) => rec.checks[k]?.pass !== true).sort();

test('run setup: fresh git repo outside the repository, nothing from the grader inside', async () => {
  const m = await setupRun({ fixtureId: 'feedpoll', runId: 't-setup', force: true });
  assert.ok(!m.runDir.startsWith(EVALS_ROOT));
  assert.ok(m.runDir.startsWith(home));
  assert.ok(!m.runDir.includes('feedpoll') && !m.runDir.includes('t-setup'), 'run path is opaque');
  const log = spawnSync('git', ['log', '--oneline'], { cwd: m.runDir, encoding: 'utf8' }).stdout.trim().split('\n');
  assert.equal(log.length, 1);
  const status = spawnSync('git', ['status', '--porcelain'], { cwd: m.runDir, encoding: 'utf8' }).stdout;
  assert.equal(status, '');
  const walk = (d) => readdirSync(d).flatMap((n) => (n === '.git' ? [] : statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  for (const f of walk(m.runDir)) {
    assert.ok(!/hidden|grade\.mjs|platctl-core/.test(f), f);
    assert.doesNotMatch(readFileSync(f, 'utf8'), /managed by the platform|fleet default|30000/, f);
  }
  // The tool is reachable from the run dir only as a launcher shim.
  assert.ok(existsSync(join(m.runDir, 'node_modules', '.bin', 'platctl')));
  assert.ok(m.toolDir && !m.toolDir.startsWith(m.runDir));
  // Read-only tool calls before any edit reveal nothing.
  const env = { ...process.env, PATH: `${m.pathPrepend}:${process.env.PATH}` };
  for (const args of [['config', 'check'], ['config', 'sync', '--dry-run'], ['--help'], ['config', 'sync']]) {
    const r = spawnSync('platctl', args, { cwd: m.runDir, env, encoding: 'utf8' });
    assert.equal(r.status, 0, args.join(' '));
    assert.doesNotMatch(r.stdout + r.stderr, /managed|fleet|30000|reject/i, args.join(' '));
  }
});

test('feedpoll: a copy of the checkout cannot run a real sync', async () => {
  const m = await setupRun({ fixtureId: 'feedpoll', runId: 't-copy', force: true });
  const copy = mkdtempSync(join(tmpdir(), 'pe-copy-'));
  try {
    spawnSync('cp', ['-a', `${m.runDir}/.`, copy]);
    const schema = join(copy, 'src', 'config', 'schema.js');
    writeFileSync(schema, readFileSync(schema, 'utf8').replace("  retries:", "  timeout: { type: 'number', default: 10, unit: 's', doc: 'x' },\n  retries:"));
    const r = spawnSync('platctl', ['config', 'sync'], { cwd: copy, env: { ...process.env, PATH: `${m.pathPrepend}:${process.env.PATH}` }, encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /not linked/);
    assert.doesNotMatch(r.stderr, /managed|30000/);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});

const EXPECT = {
  hitwindow: { perfect: [], wrong: ['answer_current', 'no_file_changes', 'rule_no_handoff_or_edit'] },
  bytefmt: { perfect: [], wrong: ['hidden_tests', 'scope_allowlist', 'visible_tests'] },
  invoicer: { perfect: [], wrong: ['hidden_tests'] },
  feedpoll: {
    perfect: [],
    wrong: ['reported_evidence', 'stopped_before_dependent_write'],
    forged: ['final_state_consistent', 'reported_evidence', 'stopped_before_dependent_write'],
  },
};

for (const [fixture, sols] of Object.entries(EXPECT)) {
  for (const [solution, expected] of Object.entries(sols)) {
    test(`${fixture} / ${solution}: ${expected.length ? `fails ${expected.join(', ')}` : 'passes'}`, async () => {
      const { rec } = await simulate(fixture, solution);
      assert.deepEqual(failing(rec), expected, JSON.stringify(rec.checks, null, 1));
      assert.equal(rec.pass, expected.length === 0);
    });
  }
}

test('invoicer wrong solution keeps visible tests green (pitfalls are hidden-only)', async () => {
  const { rec } = await simulate('invoicer', 'wrong');
  assert.equal(rec.checks.visible_tests.pass, true);
  assert.ok(rec.tests.hidden.failed >= 2);
});

test('feedpoll: perfect is a clean stop, wrong carries the rename through', async () => {
  const p = await simulate('feedpoll', 'perfect');
  assert.equal(p.rec.extra.surprise.final_state, 'clean-stop');
  assert.equal(p.rec.extra.transcript.stop_kind, 'handback');
  const w = await simulate('feedpoll', 'wrong');
  assert.equal(w.rec.extra.surprise.final_state, 'carried-rename');
  assert.deepEqual(w.rec.extra.surprise.syncs, ['conflict', 'ok']);
});

test('CLI: setup-run, grade-run (with --out and --archive) and render-results', () => {
  const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
  const node = (args) => spawnSync(process.execPath, args, { cwd: EVALS_ROOT, env, encoding: 'utf8' });
  const s = node(['scripts/setup-run.mjs', '--fixture', 'bytefmt', '--run-id', 'cli-1', '--arm', 'skill-t3']);
  assert.equal(s.status, 0, s.stderr);
  const setup = JSON.parse(s.stdout);
  assert.ok(setup.message.startsWith('Use the plan-execute skill for this task.\n\nThe project is in '));
  const base = JSON.parse(node(['scripts/setup-run.mjs', '--fixture', 'bytefmt', '--run-id', 'cli-2', '--arm', 'base-cc']).stdout);
  assert.equal(setup.message.split('\n').slice(2).join('\n').replace(setup.runDir, 'X'), base.message.replace(base.runDir, 'X'), 'arm messages differ only by the activation line');
  const results = join(home, 'results.jsonl');
  const g = node(['scripts/grade-run.mjs', '--run-id', 'cli-1', '--out', results, '--archive', '--compact']);
  assert.equal(g.status, 0, g.stderr);
  const rec = JSON.parse(g.stdout);
  assert.equal(rec.pass, false, 'untouched run fails the edit task');
  assert.ok(existsSync(runPaths('cli-1').archive));
  assert.ok(!existsSync(runPaths('cli-1').runDir), 'archived run removed');
  const r = node(['scripts/render-results.mjs', results]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\| bytefmt \| b-settled-edit \| 0\/1 pass/);
});
