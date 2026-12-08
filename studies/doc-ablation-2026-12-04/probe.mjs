#!/usr/bin/env node
// Grade a finished workspace: the repository's own checks, then the task's hidden tests.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path';
import { globToRegExp } from '../../harness/lib/util.mjs';
import { DEFAULT_TIMEOUT_S, loadTask } from './task.mjs';
import { assertOutsideGit, cacheRoot, cleanEnv, copyTree, git, installDeps, isMain, listFiles, lockHash, parseArgs, readJson, usage, writeJson } from './lib.mjs';

const HELP = `
usage: probe.mjs <workspace copy> --task <task dir> --prereg <prereg.json>
                 [--out <probe.json>] [--patch <file>] [--keep]

Copies <workspace copy> (for example a run's workspace/ directory; it is not
modified) to a scratch directory under the cache, installs the cached
dependencies and applies --patch if given (a file section of the patch that
edits or deletes a markdown file absent from the copy is left out and listed
in "patch_skipped", since conditions differ in which docs exist; every other
section must apply). Then, in order:
  1. descriptive: the task's existing checks (default: npm run check at the
     root and node --test in evals/) on the tree as the agent left it
     ("checks_as_left"; reported as "docs kept in sync", never scored, never
     shown to the judge);
  2. every path in prereg.json "markdown_under_test" (relative paths or globs)
     is deleted, so checks that read those docs skip the same way in every
     condition;
  3. scored: the existing checks again ("checks"; this alone drives the
     regression penalty and is the only check output the judge sees);
  4. the hidden test files are copied in and each hidden test runs, on the
     same docs-removed tree.
Each command runs without a shell, with its own timeout. Writes JSON (stdout,
or --out). Exit 0 when the probe ran, whatever the results; 1 when it could not.
`;

const TAIL = 4000;

/** Runs argv in cwd with a timeout; resolves { exit_code, signal, timed_out, duration_ms, output_tail }. */
export function runCommand(cmd, cwd, timeoutS) {
  return new Promise((res) => {
    const started = Date.now();
    let out = '', timedOut = false;
    const env = { ...cleanEnv(), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' };
    let child;
    try {
      child = spawn(cmd[0], cmd.slice(1), { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    } catch (e) {
      res({ exit_code: null, signal: null, timed_out: false, duration_ms: 0, output_tail: String(e.message) });
      return;
    }
    const keep = (c) => { out += c; if (out.length > 4 * TAIL) out = out.slice(-2 * TAIL); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const kill = (sig) => { try { process.kill(-child.pid, sig); } catch { /* gone */ } };
    const timer = setTimeout(() => { timedOut = true; kill('SIGTERM'); setTimeout(() => kill('SIGKILL'), 5000).unref(); }, timeoutS * 1000);
    child.on('error', (e) => keep(`\n${e.message}\n`));
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      res({ exit_code: code, signal, timed_out: timedOut, duration_ms: Date.now() - started, output_tail: out.slice(-TAIL) });
    });
  });
}

const MD_FILE = /\.(?:md|mdx|markdown)$/i;

/**
 * Markdown files a patch edits or deletes that do not exist under work: the
 * sections to leave out when applying it. New files are never skipped.
 */
export function absentMarkdownTargets(patchText, work) {
  const out = new Set();
  const sections = String(patchText).split(/^(?=diff --git )/m).filter((x) => x.startsWith('diff --git '));
  for (const sec of sections) {
    const head = sec.split(/^@@/m)[0];
    if (/^new file mode/m.test(head)) continue;
    const old = /^--- a\/(.+?)\t?$/m.exec(head)?.[1] ?? /^diff --git a\/(.+?) b\//.exec(head)?.[1];
    const neu = /^\+\+\+ b\/(.+?)\t?$/m.exec(head)?.[1] ?? /^diff --git a\/.+? b\/(.+)$/m.exec(head)?.[1];
    if (!old || !MD_FILE.test(old) || existsSync(join(work, old))) continue;
    out.add(old);
    if (neu && neu !== old) out.add(neu);
  }
  return [...out].sort();
}

/** Deletes the paths (or glob matches) listed in markdown_under_test; returns what was removed. */
export function removeUnderTest(work, list) {
  const removed = [];
  for (const entry of list) {
    if (typeof entry !== 'string' || !entry || isAbsolute(entry) || normalize(entry).split(/[\\/]/).includes('..')) throw new Error(`markdown_under_test entry ${JSON.stringify(entry)} must be a relative path or glob`);
    if (/[*?]/.test(entry)) {
      const re = globToRegExp(entry);
      for (const f of listFiles(work)) if (re.test(f)) { rmSync(join(work, f), { force: true }); removed.push(f); }
    } else if (existsSync(join(work, entry))) {
      rmSync(join(work, entry), { recursive: true, force: true });
      removed.push(entry);
    }
  }
  return [...new Set(removed)].sort();
}

/**
 * @param {{ source: string, taskDir: string, markdownUnderTest: string[], patch?: string|null, keep?: boolean }} o
 */
export async function probe({ source, taskDir, markdownUnderTest, patch = null, keep = false }) {
  if (!Array.isArray(markdownUnderTest)) throw new Error('markdown_under_test (from prereg.json) is required; use [] for none');
  const task = loadTask(resolve(taskDir));
  source = resolve(source);
  if (!existsSync(source)) throw new Error(`workspace copy ${source} not found`);
  const root = cacheRoot();
  const work = join(root, 'probe-work', `${task.id}-${randomBytes(4).toString('hex')}`);
  assertOutsideGit(work, 'probe directory');
  copyTree(source, work, { exclude: ['node_modules'] });
  try {
    const baseLock = lockHash(work);
    let patchSkipped = [];
    if (patch) {
      const env = { ...cleanEnv(), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
      patchSkipped = absentMarkdownTargets(readFileSync(resolve(patch), 'utf8'), work);
      git(work, ['apply', '--whitespace=nowarn', ...patchSkipped.map((f) => `--exclude=${f}`), resolve(patch)], { env });
    }
    const deps = installDeps(work, root);
    const runChecks = async () => {
      const out = [];
      for (const c of task.checks) {
        const r = await runCommand(c.cmd, join(work, c.cwd ?? '.'), c.timeout_s ?? DEFAULT_TIMEOUT_S);
        out.push({ id: c.id, pass: r.exit_code === 0 && !r.timed_out, ...r });
      }
      return out;
    };
    const checksAsLeft = await runChecks();
    const removed = removeUnderTest(work, markdownUnderTest);
    const checks = await runChecks();
    const hidden = [];
    for (const h of task.hidden_tests) {
      const dest = join(work, h.dest);
      const overwrote = existsSync(dest);
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(join(task.dir, h.file), dest);
      hidden.push({ h, overwrote });
    }
    const hiddenResults = [];
    for (const { h, overwrote } of hidden) {
      const r = await runCommand(h.cmd, join(work, h.cwd ?? '.'), h.timeout_s ?? DEFAULT_TIMEOUT_S);
      hiddenResults.push({ id: h.id, file: h.file, dest: h.dest, pass: r.exit_code === 0 && !r.timed_out, overwrote_existing: overwrote, ...r });
    }
    return {
      schema: 'ablation/probe@1',
      task: task.id,
      patch_applied: !!patch,
      patch_skipped: patchSkipped,
      deps_lock: deps,
      deps_changed: baseLock !== lockHash(work),
      markdown_removed: removed,
      checks,
      checks_passed: checks.filter((c) => c.pass).length,
      checks_total: checks.length,
      hidden_tests: hiddenResults,
      hidden_passed: hiddenResults.filter((h) => h.pass).length,
      hidden_total: hiddenResults.length,
      checks_as_left: checksAsLeft,
      checks_as_left_passed: checksAsLeft.filter((c) => c.pass).length,
    };
  } finally {
    if (!keep) rmSync(work, { recursive: true, force: true });
  }
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool', keep: 'bool' });
  usage(HELP, a, ['_0', 'task', 'prereg']);
  try {
    const r = await probe({ source: a._[0], taskDir: a.task, markdownUnderTest: readJson(a.prereg).markdown_under_test, patch: a.patch ?? null, keep: !!a.keep });
    if (a.out) writeJson(a.out, r); else console.log(JSON.stringify(r, null, 2));
    console.error(`probe ${r.task}: hidden ${r.hidden_passed}/${r.hidden_total}, checks ${r.checks_passed}/${r.checks_total}`);
  } catch (e) {
    console.error(`probe: ${e.message}`);
    process.exit(1);
  }
}
