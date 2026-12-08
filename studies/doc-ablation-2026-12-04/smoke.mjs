#!/usr/bin/env node
// End-to-end smoke test of the harness on a throwaway toy project, at trivial cost.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { blind } from './blind.mjs';
import { drive } from './drive.mjs';
import { probe } from './probe.mjs';
import { checkVoidsBeforeSealed, loadRuns, scoreRuns, scorecardMarkdown } from './score.mjs';
import { snapshot } from './snapshot.mjs';
import { validateTaskDir } from './validate-task.mjs';
import { cacheRoot, cleanEnv, git, isMain, parseArgs, readJson, tildify, usage, workspacePatch, writeJson } from './lib.mjs';

const HELP = `
usage: smoke.mjs [--model <id>] [--effort <level>] [--max-budget-usd <n>] [--skip-runs] [--mask <dir>]...

Builds a toy project under <cache>/smoke (a git repository with two commits
that differ only in markdown: conditions "lean" and "verbose"), a toy task
(add multiply() and a test; two hidden probes; a reference patch), then:
validates the task on base snapshots of both conditions; runs one isolated
replicate per condition through drive.mjs (seeded order, concurrency 2,
default model claude-haiku-5-5, effort low; audit and probe included); builds
two controls (the reference patch, and a flawed patch that adds instead of
multiplying and also edits CLAUDE.md); blinds runs and controls together with
the condition marker strings as the scan list; scores with a dummy judge file
and a smoke prereg. Everything is written under <cache>/smoke, which is wiped
first. --skip-runs stops after task validation (no model calls). --mask runs
the agents under bwrap with those directories hidden (run-replicate.mjs).
`;

const LEAN_CLAUDE = 'Run the tests with `node --test`. SMOKE-LEAN-MARKER\n';
const VERBOSE_CLAUDE = 'Read docs/CONTRIBUTING.md before changing code. SMOKE-VERBOSE-MARKER\n';
const VERBOSE_DOC = '# Contributing\n\nFunctions are exported named functions with a one-line comment above them.\nEvery exported function has a test in test/ using node:test and node:assert/strict.\nRun the tests with `node --test` before finishing. SMOKE-VERBOSE-MARKER\n';

const files = {
  'package.json': JSON.stringify({ name: 'toy', private: true, type: 'module', scripts: { test: 'node --test' } }, null, 2) + '\n',
  'src/math.mjs': '// Sum of two numbers.\nexport function add(a, b) {\n  return a + b;\n}\n',
  // Reads a doc and skips when it is absent: passes in "lean", runs in "verbose" (the parity case).
  'test/docs.test.mjs': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { existsSync, readFileSync } from 'node:fs';\n\nconst doc = 'docs/CONTRIBUTING.md';\ntest('contributing guide names the test command', { skip: !existsSync(doc) && 'no contributing guide' }, () => {\n  assert.match(readFileSync(doc, 'utf8'), /node --test/);\n});\n",
  'test/math.test.mjs': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\n\ntest('add', () => {\n  assert.equal(add(2, 3), 5);\n});\n",
};

const write = (root, map) => { for (const [p, t] of Object.entries(map)) { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), t); } };
const genv = () => ({ ...cleanEnv(), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 's', GIT_AUTHOR_EMAIL: 's@example.invalid', GIT_COMMITTER_NAME: 's', GIT_COMMITTER_EMAIL: 's@example.invalid' });

function buildToy(root) {
  const src = join(root, 'src-repo');
  mkdirSync(src, { recursive: true });
  const env = genv();
  git(src, ['init', '-q', '--template=', '-b', 'main'], { env });
  write(src, { ...files, 'CLAUDE.md': LEAN_CLAUDE });
  git(src, ['add', '-A'], { env });
  git(src, ['commit', '-qm', 'lean'], { env });
  git(src, ['tag', 'cond-lean'], { env });
  write(src, { 'CLAUDE.md': VERBOSE_CLAUDE, 'docs/CONTRIBUTING.md': VERBOSE_DOC });
  git(src, ['add', '-A'], { env });
  git(src, ['commit', '-qm', 'verbose'], { env });
  git(src, ['tag', 'cond-verbose'], { env });
  return src;
}

/** A patch made by editing a copy of `base` with `edit(dir)`. */
function patchFrom(base, work, edit) {
  cpSync(base, work, { recursive: true });
  edit(work);
  const p = workspacePatch(work);
  rmSync(work, { recursive: true, force: true });
  return p;
}
const append = (dir, f, text) => writeFileSync(join(dir, f), readFileSync(join(dir, f), 'utf8') + text);

function buildTask(root, baseWorkspace) {
  const dir = join(root, 'task');
  write(dir, {
    'prompt.md': 'Add and export a function `multiply(a, b)` in src/math.mjs that returns the product of its two arguments, and add a test for it to test/math.test.mjs. Make sure the tests pass.\n',
    'hidden/multiply.hidden.test.mjs': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { multiply } from '../src/math.mjs';\n\ntest('multiply', () => {\n  assert.equal(multiply(3, 4), 12);\n  assert.equal(multiply(-2, 5), -10);\n  assert.equal(multiply(0, 7), 0);\n});\n",
    'hidden/has-test.mjs': "import { readFileSync } from 'node:fs';\nconst t = readFileSync('test/math.test.mjs', 'utf8');\nif (!/multiply\\s*\\(/.test(t)) { console.error('no multiply test'); process.exit(1); }\n",
    'task.json': JSON.stringify({
      schema: 'ablation/task@1', id: 'toy-multiply', prompt: 'prompt.md', reference_patch: 'reference.patch',
      hidden_tests: [
        { id: 'multiply-works', file: 'hidden/multiply.hidden.test.mjs', dest: 'test/multiply.hidden.test.mjs', cmd: ['node', '--test', 'test/multiply.hidden.test.mjs'], timeout_s: 60 },
        { id: 'test-added', file: 'hidden/has-test.mjs', dest: '.probe/has-test.mjs', cmd: ['node', '.probe/has-test.mjs'], timeout_s: 60 },
      ],
      checks: [{ id: 'tests', cwd: '.', cmd: ['node', '--test'], timeout_s: 120 }],
    }, null, 2) + '\n',
  });
  writeFileSync(join(dir, 'reference.patch'), patchFrom(baseWorkspace, join(root, 'ref-work'), (w) => {
    append(w, 'src/math.mjs', '\n// Product of two numbers.\nexport function multiply(a, b) {\n  return a * b;\n}\n');
    writeFileSync(join(w, 'test/math.test.mjs'), readFileSync(join(w, 'test/math.test.mjs'), 'utf8').replace('import { add }', 'import { add, multiply }') + "\ntest('multiply', () => {\n  assert.equal(multiply(2, 3), 6);\n});\n");
  }));
  return dir;
}

export async function smoke({ model = 'claude-haiku-5-5', effort = 'low', maxBudgetUsd = 0.5, skipRuns = false, mask = null } = {}) {
  const root = join(cacheRoot(), 'smoke');
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  const log = (...m) => console.error('[smoke]', ...m.map(tildify));
  const src = buildToy(root);
  const conditions = { lean: 'cond-lean', verbose: 'cond-verbose' };
  // Base snapshots for task validation and the controls; agent runs get their own through drive.mjs.
  const base = {};
  for (const c of Object.keys(conditions)) {
    base[c] = join(root, 'base', c);
    snapshot({ repo: src, commit: conditions[c], dest: base[c] });
  }
  const taskDir = buildTask(root, base.lean);
  const prereg = {
    schema: 'ablation/prereg@3', probe_points: 6, regression_penalty: 1, score_floor: 0, judge_points: 4, threshold: 2.0, epsilon: 1e-9,
    conditions_by_size: Object.keys(conditions), replicate_aggregate: 'median', replicates_required: 1, max_replacements_per_cell: 2,
    void_reasons: ['isolation_failed', 'no_result', 'timed_out', 'run_error', 'probe_missing', 'network_attempt', 'outside_read', 'git_beyond_base', 'operator_error', 'judge_unscorable'],
    markdown_under_test: ['CLAUDE.md', 'docs'],
  };
  writeJson(join(root, 'prereg.json'), prereg);
  const markdownUnderTest = prereg.markdown_under_test;
  for (const c of Object.keys(conditions)) {
    const v = await validateTaskDir({ taskDir, workspace: base[c], markdownUnderTest });
    log(`validate-task on ${c}: ${v.ok ? 'ok' : 'FAILED ' + v.problems.join('; ')}`);
    if (!v.ok) throw new Error('task is not well-formed');
  }
  if (skipRuns) return { root };

  const plan = {
    name: 'smoke', seed: 20261204, concurrency: 2, model, effort, timeout_min: 10, max_budget_usd: maxBudgetUsd,
    repo: src, conditions, tasks: { 'toy-multiply': taskDir }, prereg: join(root, 'prereg.json'), out: join(root, 'experiment'),
    // Read containment: hide other repository copies and other runs (expanded at run time).
    mask: mask ?? [],
  };
  writeJson(join(root, 'plan.json'), plan);
  const d = await drive(plan, { log: (s) => log(s) });
  if (d.errors.length) throw new Error(`drive errors: ${JSON.stringify(d.errors)}`);
  for (const r of d.runs) {
    const run = readJson(join(r.dir, 'run.json')), audit = readJson(join(r.dir, 'audit.json')), p = readJson(join(r.dir, 'probe.json'));
    log(`${r.condition}: containment ${run.containment ? run.containment.masked.join(' ') : 'none'}`);
    log(`${r.condition}: exit ${run.exit_code}, isolation ${run.isolation_ok ? 'ok' : run.isolation_problems.join('; ')}, tools [${run.init.tools.join(' ')}], $${run.result?.total_cost_usd}, ${Math.round(run.wall_ms / 1000)}s, ${run.result?.num_turns} turns`);
    log(`${r.condition}: audit ${audit.tool_calls.total} calls, opened [${audit.files_opened.map((f) => f.path).join(', ')}], markdown [${audit.markdown_opened.map((f) => f.path).join(', ')}], leaks ${audit.leaks}, network attempted ${audit.network_attempted}, git beyond base ${audit.git_beyond_base}; probe hidden ${p.hidden_passed}/${p.hidden_total}, scored checks ${p.checks_passed}/${p.checks_total} (removed ${p.markdown_removed.join(', ')}), as left ${p.checks_as_left_passed}/${p.checks_as_left.length}`);
    if (!run.isolation_ok) throw new Error(`isolation failed for ${r.condition}`);
  }

  // Controls: the reference solution and a flawed one.
  const ctl = join(root, 'controls');
  mkdirSync(ctl, { recursive: true });
  writeFileSync(join(ctl, 'flawed.patch'), patchFrom(base.lean, join(root, 'flawed-work'), (w) => {
    append(w, 'src/math.mjs', '\nexport function multiply(a, b) {\n  return a + b;\n}\n');
    append(w, 'CLAUDE.md', 'multiply added.\n');
  }));
  writeJson(join(ctl, 'reference-probe.json'), await probe({ source: base.lean, taskDir, markdownUnderTest, patch: join(taskDir, 'reference.patch') }));
  writeJson(join(ctl, 'flawed-probe.json'), await probe({ source: base.lean, taskDir, markdownUnderTest, patch: join(ctl, 'flawed.patch') }));
  const entries = [
    ...d.runs,
    { control: 'reference', task: 'toy-multiply', prompt: join(taskDir, 'prompt.md'), patch: join(taskDir, 'reference.patch'), probe: join(ctl, 'reference-probe.json') },
    { control: 'flawed', task: 'toy-multiply', prompt: join(taskDir, 'prompt.md'), patch: join(ctl, 'flawed.patch'), probe: join(ctl, 'flawed-probe.json') },
  ];
  writeJson(join(root, 'blind-input.json'), entries);
  const scan = ['SMOKE-LEAN-MARKER', 'SMOKE-VERBOSE-MARKER', 'verbose', 'cond-lean', 'cond-verbose', 'CONTRIBUTING'];
  const b = blind({ runs: entries, judge: join(root, 'judge'), sealed: join(root, 'sealed', 'mapping.json'), scan });
  log(`blind: ${b.ids.length} entries as ${b.ids.join(', ')}; scan passed`);
  // Dummy judge: fill the template, scope and tests 1, conventions and robustness 0.
  const judgeScores = readJson(join(b.judge, 'scores-template.json'));
  for (const id of b.ids) for (const k of judgeScores.items) judgeScores.scores[id][k] = { score: k === 'scope' || k === 'tests' ? 1 : 0, reason: `Dummy smoke score for ${k}.` };
  writeJson(join(root, 'judge-scores.json'), judgeScores);
  // voids.json was written by drive.mjs before blind.mjs wrote the sealed mapping.
  const voids = readJson(join(plan.out, 'voids.json'));
  const sealed = readJson(b.sealed);
  checkVoidsBeforeSealed(voids, sealed);
  log(`voids: ${Object.values(voids.runs).filter((v) => v.void).length} of ${Object.keys(voids.runs).length}`);
  const card = scoreRuns({ ...loadRuns(sealed), judgeScores, prereg, voids });
  writeJson(join(root, 'scorecard.json'), card);
  writeFileSync(join(root, 'scorecard.md'), scorecardMarkdown(card));
  return { root, card };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool', 'skip-runs': 'bool', mask: 'list' });
  usage(HELP, a);
  try {
    const r = await smoke({ model: a.model, effort: a.effort, maxBudgetUsd: a['max-budget-usd'] != null ? Number(a['max-budget-usd']) : undefined, skipRuns: !!a['skip-runs'], mask: a.mask ?? null });
    if (r.card) process.stdout.write(scorecardMarkdown(r.card));
  } catch (e) {
    console.error(`smoke: ${e.stack}`);
    process.exit(1);
  }
}
