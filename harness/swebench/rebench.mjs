#!/usr/bin/env node
// SWE-rebench tasks, as Harbor exports them, converted to the layout
// tasks.mjs reads. A Harbor export of `swe-rebench/swe-rebench-leaderboard`
// differs from it in four ways: the task directories have no `instance_`
// prefix; `task.toml` names no image, because `environment/Dockerfile` builds
// one from a prebuilt `swerebench/...` image; the memory limit is `memory =
// '8G'`, not `memory_mb`; the reference patch is inside `solution/solve.sh`,
// not in `solution/gold_patch.diff`; and `instruction.md` lacks the sentence
// naming the repository's path, which taskPrompt() requires.
//
//   node swebench/rebench.mjs --src <export>/swe-rebench-leaderboard --out <dir>
//        (--set <name> | --task <id> ...) [--build]
//
// For each task it writes <out>/instance_<id>/ with a task.toml the runner
// reads (the Harbor one is kept as task.harbor.toml), instruction.md with the
// location sentence put first (the original kept as instruction.harbor.md),
// tests/ as it is, and solution/gold_patch.diff taken from solve.sh. With
// --build it also builds environment/Dockerfile as the image the new task.toml
// names. Point $PLAN_EXECUTE_SBP_ROOT at <out> to run the tasks. Both
// directories stay outside this repository.
// Exit codes: 0 every task converted, 1 a task failed, 64 usage.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sh } from '../lib/util.mjs';
import { loadSet, parseTaskToml } from './tasks.mjs';

/** `8G`, `512M` or a number of megabytes, as Harbor writes `[environment] memory`, in megabytes. */
export function memoryMb(value) {
  const m = String(value ?? '').trim().replace(/^['"]|['"]$/g, '').match(/^(\d+(?:\.\d+)?)\s*([GM])?$/i);
  if (!m) throw new Error(`memory: cannot read ${JSON.stringify(value)}`);
  return Math.round(Number(m[1]) * ((m[2] ?? 'M').toUpperCase() === 'G' ? 1024 : 1));
}

/** The image name a converted task's task.toml gives its built environment. */
export const imageTag = (id) => `orchbench-reb/${id.replace(/^instance_/, '').toLowerCase()}:local`;

/** The task.toml the runner reads, from the Harbor one and the image to run. */
export function convertTaskToml(harborToml, image) {
  const t = parseTaskToml(harborToml);
  const num = (key, fallback) => {
    const v = t[key];
    if (v === undefined) return fallback;
    if (typeof v !== 'number') throw new Error(`${key}: expected a number, got ${JSON.stringify(v)}`);
    return v;
  };
  return [
    '[environment]',
    `docker_image = "${image}"`,
    `cpus = ${num('environment.cpus', 1)}`,
    `memory_mb = ${memoryMb(t['environment.memory'] ?? '4096')}`,
    '',
    '[agent]',
    `timeout_sec = ${num('agent.timeout_sec', 3000)}`,
    '',
    '[verifier]',
    `timeout_sec = ${num('verifier.timeout_sec', 3000)}`,
    '',
  ].join('\n');
}

/** The sentence that names the repository's container path, as SWE-bench Pro and tasks/long write it. */
export const LOCATION_SENTENCE = 'A code repository is available in the `/testbed` directory.';
const LOCATION = /A code repository is available in the `\/(?:app|testbed)` directory\./g;

/**
 * The task text with the location sentence taskPrompt() replaces. The export's
 * texts have none, so it is put first, as in SWE-bench Pro's texts; a text that
 * has one is kept as it is. The images hold the repository in /testbed.
 */
export function instructionWithLocation(text) {
  const n = [...text.matchAll(LOCATION)].length;
  if (n === 1) return text;
  if (n > 1) throw new Error(`instruction.md: the location sentence appears ${n} times`);
  return `${LOCATION_SENTENCE}\n\n${text}`;
}

/** The reference patch: the `__SOLUTION__` here-document that solve.sh writes and applies. */
export function goldPatchFromSolve(solve) {
  const m = solve.match(/<<\s*'__SOLUTION__'\n([\s\S]*?)\n__SOLUTION__\n/);
  if (!m) throw new Error("solve.sh: no here-document delimited by '__SOLUTION__'");
  return `${m[1]}\n`;
}

/**
 * Convert one task. `id` may carry the `instance_` prefix or not; the export's
 * directory has none, the output's has it.
 */
export function convertTask({ src, out, id, build = false, run = sh }) {
  const bare = id.replace(/^instance_/, '');
  const from = join(src, bare);
  const to = join(out, `instance_${bare}`);
  if (!existsSync(join(from, 'task.toml'))) throw new Error(`no task.toml under ${from}`);
  const harborToml = readFileSync(join(from, 'task.toml'), 'utf8');
  const image = imageTag(bare);
  const toml = convertTaskToml(harborToml, image);
  const gold = goldPatchFromSolve(readFileSync(join(from, 'solution', 'solve.sh'), 'utf8'));
  mkdirSync(join(to, 'solution'), { recursive: true });
  writeFileSync(join(to, 'task.harbor.toml'), harborToml);
  writeFileSync(join(to, 'task.toml'), toml);
  const instruction = readFileSync(join(from, 'instruction.md'), 'utf8');
  writeFileSync(join(to, 'instruction.harbor.md'), instruction);
  writeFileSync(join(to, 'instruction.md'), instructionWithLocation(instruction));
  cpSync(join(from, 'tests'), join(to, 'tests'), { recursive: true });
  writeFileSync(join(to, 'solution', 'gold_patch.diff'), gold);
  if (build) {
    const r = run('docker', ['build', '-q', '-t', image, join(from, 'environment')]);
    if (r.code !== 0) throw new Error(`docker build ${image}: ${(r.stderr || r.stdout).trim().split('\n').pop()}`);
  }
  return { id: `instance_${bare}`, dir: to, image };
}

function usage(message) {
  if (message) console.error(message);
  console.error('usage: node swebench/rebench.mjs --src <dir> --out <dir> (--set <name> | --task <id> ...) [--build]');
  process.exit(64);
}

function main(argv) {
  const opts = { tasks: [], build: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--build') opts.build = true;
    else if (['--src', '--out', '--set', '--task'].includes(a)) {
      const v = argv[++i];
      if (!v) usage(`${a} needs a value`);
      if (a === '--task') opts.tasks.push(v);
      else opts[a.slice(2)] = v;
    } else usage(`unknown argument: ${a}`);
  }
  if (!opts.src || !opts.out) usage();
  if (opts.set) opts.tasks.push(...loadSet(opts.set).tasks);
  if (!opts.tasks.length) usage('name the tasks with --set or --task');
  let failed = 0;
  for (const id of opts.tasks) {
    try {
      const t = convertTask({ src: resolve(opts.src), out: resolve(opts.out), id, build: opts.build });
      console.log(`ok   ${t.id}${opts.build ? ` (${t.image})` : ''}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${id}: ${e.message}`);
    }
  }
  console.log(`${opts.tasks.length - failed}/${opts.tasks.length} converted`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
