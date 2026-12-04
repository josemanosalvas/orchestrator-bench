#!/usr/bin/env node
// Prove a task is well-formed against a base snapshot.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { probe } from './probe.mjs';
import { loadTask } from './task.mjs';
import { isMain, parseArgs, readJson, usage, writeJson } from './lib.mjs';

const HELP = `
usage: validate-task.mjs --task <task dir> --workspace <base snapshot> --prereg <prereg.json> [--out <file>]

A task is well-formed when:
  1. task.json matches the schema in task.mjs and every file it names exists;
  2. no hidden test dest already exists in the base snapshot;
  3. on the base snapshot every hidden test fails, except guards ("guard": true,
     tests of existing behaviour), which pass; every existing check passes,
     both as checked (prereg markdown_under_test removed) and on the full tree;
  4. with the reference patch applied every hidden test passes (guards
     included) and every existing check passes, both ways. File sections of
     the patch that edit a markdown file absent from the base are skipped
     (probe.mjs; conditions differ in which docs exist) and listed under
     "patch_skipped"; any other section that does not apply fails the task.
The base snapshot is not modified (probe.mjs works on copies). Prints a JSON
report; exit 0 when well-formed, 1 otherwise.
`;

/**
 * Problems with a task's probe results on the base and with the reference
 * patch (refError: why the reference could not be probed). Guards must pass
 * on the base; every other hidden test must fail there. Everything passes
 * with the reference.
 */
export function probeProblems(task, base, ref, refError = null) {
  const problems = [];
  const guard = new Set(task.hidden_tests.filter((h) => h.guard).map((h) => h.id));
  for (const h of base.hidden_tests) {
    if (guard.has(h.id) && !h.pass) problems.push(`base: guard ${h.id} fails without the reference patch`);
    if (!guard.has(h.id) && h.pass) problems.push(`base: hidden test ${h.id} passes without the reference patch (mark it "guard": true if it tests existing behaviour)`);
  }
  for (const c of base.checks) if (!c.pass) problems.push(`base: existing check ${c.id} fails (docs under test removed)`);
  for (const c of base.checks_as_left) if (!c.pass) problems.push(`base: existing check ${c.id} fails (full tree)`);
  if (!ref) {
    problems.push(`reference patch does not apply: ${refError ?? 'no probe result'}`);
    return problems;
  }
  for (const h of ref.hidden_tests) if (!h.pass) problems.push(`reference: ${guard.has(h.id) ? 'guard' : 'hidden test'} ${h.id} fails with the reference patch`);
  for (const c of ref.checks) if (!c.pass) problems.push(`reference: existing check ${c.id} fails with the reference patch (docs under test removed)`);
  for (const c of ref.checks_as_left) if (!c.pass) problems.push(`reference: existing check ${c.id} fails with the reference patch (full tree)`);
  return problems;
}

export async function validateTaskDir({ taskDir, workspace, markdownUnderTest }) {
  const problems = [];
  let task;
  try { task = loadTask(resolve(taskDir)); } catch (e) { return { ok: false, problems: [e.message] }; }
  for (const h of task.hidden_tests) if (existsSync(join(workspace, h.dest))) problems.push(`hidden test ${h.id}: dest ${h.dest} already exists in the base snapshot`);

  const base = await probe({ source: workspace, taskDir, markdownUnderTest });
  let ref = null, refError = null;
  try {
    ref = await probe({ source: workspace, taskDir, markdownUnderTest, patch: join(task.dir, task.reference_patch) });
  } catch (e) {
    refError = e.message.split('\n')[0];
  }
  problems.push(...probeProblems(task, base, ref, refError));
  const guard = task.hidden_tests.filter((h) => h.guard).map((h) => h.id);
  const brief = (p) => p && {
    hidden: Object.fromEntries(p.hidden_tests.map((h) => [h.id, h.pass])),
    checks: Object.fromEntries(p.checks.map((c) => [c.id, c.pass])),
    checks_full_tree: Object.fromEntries(p.checks_as_left.map((c) => [c.id, c.pass])),
    markdown_removed: p.markdown_removed,
    failures: [...p.hidden_tests, ...p.checks, ...p.checks_as_left.map((c) => ({ ...c, id: `${c.id} (full tree)` }))].filter((x) => !x.pass).map((x) => ({ id: x.id, tail: x.output_tail.slice(-600) })),
  };
  return { ok: problems.length === 0, task: task.id, guards: guard, problems, base: brief(base), reference: ref && { ...brief(ref), patch_skipped: ref.patch_skipped } };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a, ['task', 'workspace', 'prereg']);
  const r = await validateTaskDir({ taskDir: a.task, workspace: resolve(a.workspace), markdownUnderTest: readJson(a.prereg).markdown_under_test });
  if (a.out) writeJson(a.out, r);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.ok ? 0 : 1);
}
