#!/usr/bin/env node
// SWE-rebench tasks, as Harbor exports them, converted to the layout
// tasks.mjs reads, the way the recorded swe-rebench runs had them. A Harbor
// export of `swe-rebench/swe-rebench-leaderboard` differs from that layout in
// five ways: the task directories have no `instance_` prefix; `task.toml`
// names no image, because `environment/Dockerfile` builds one from a prebuilt
// `swerebench/...` image; the memory limit is `memory = '8G'`, not
// `memory_mb`; the reference patch is inside `solution/solve.sh`, not in
// `solution/gold_patch.diff`; and `instruction.md` is the bare issue text,
// without the sentence naming the repository's path that taskPrompt() requires.
//
//   node harness/swebench/rebench.mjs --src <export>/swe-rebench-leaderboard --out <dir>
//        (--set <name> | --task <id> ...) [--build]
//
// For each task it writes <out>/instance_<id>/ with a task.toml the runner
// reads (the Harbor one is kept as task.harbor.toml), instruction.md as the
// recorded runs had it (the original kept as instruction.harbor.md), tests/ as
// it is, solution/gold_patch.diff taken from solve.sh, and environment/: the
// Harbor one with the task's Python environment put first on PATH, as in the
// recorded runs' images. With --build it also builds that environment/ as the
// image the new task.toml names. Point $PLAN_EXECUTE_SBP_ROOT at <out> to run
// the tasks. Both directories stay outside this repository.
// Exit codes: 0 every task converted, 1 a task failed, 64 usage.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sh } from '../lib/util.mjs';
import { loadSet, parseTaskToml } from './tasks.mjs';

/** `8G`, `512M` or a number of megabytes, as Harbor writes `[environment] memory`, in megabytes. */
export function memoryMb(value) {
  const m = String(value ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .match(/^(\d+(?:\.\d+)?)\s*([GM])?$/i);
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

/**
 * The opening of every task text in the recorded runs. Its first sentence names
 * the repository's container path, which taskPrompt() replaces; the images hold
 * the repository in /testbed.
 */
export const TASK_PREAMBLE =
  'A code repository is available in the `/testbed` directory. Your task is to make the changes necessary to resolve the following issue:';
const LOCATION = /A code repository is available in the `\/(?:app|testbed)` directory\./g;

/**
 * The task text of the recorded runs, from the export's instruction.md, which
 * is the bare issue text: the preamble, a blank line, then the issue text
 * trimmed and with CRLF line endings made LF, ending with one newline.
 */
export function taskInstruction(issue) {
  if (issue.match(LOCATION)) throw new Error('instruction.md: already has the location sentence');
  return `${TASK_PREAMBLE}\n\n${issue.replace(/\r\n/g, '\n').trim()}\n`;
}

/** The reference patch: the `__SOLUTION__` here-document that solve.sh writes and applies, without its trailing blank lines. */
export function goldPatchFromSolve(solve) {
  const m = solve.match(/<<\s*'__SOLUTION__'\n([\s\S]*?)\n__SOLUTION__\n/);
  if (!m) throw new Error("solve.sh: no here-document delimited by '__SOLUTION__'");
  return `${m[1].replace(/\n+$/, '')}\n`;
}

/**
 * The line the recorded runs' images add to the Harbor Dockerfile. The prebuilt
 * image puts the base interpreter (/opt/conda/bin) first; this puts the task's
 * environment first, so `python` under sbx is the one with the project installed.
 */
export const PATH_LINE = 'ENV PATH=/opt/conda/envs/testbed/bin:$PATH';

/** The Harbor Dockerfile with PATH_LINE at the end. */
export function dockerfileWithPath(dockerfile) {
  return `${dockerfile.replace(/\n*$/, '\n')}${PATH_LINE}\n`;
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
  writeFileSync(join(to, 'instruction.md'), taskInstruction(instruction));
  cpSync(join(from, 'tests'), join(to, 'tests'), { recursive: true });
  writeFileSync(join(to, 'solution', 'gold_patch.diff'), gold);
  const env = join(to, 'environment');
  cpSync(join(from, 'environment'), env, { recursive: true });
  writeFileSync(
    join(env, 'Dockerfile'),
    dockerfileWithPath(readFileSync(join(from, 'environment', 'Dockerfile'), 'utf8')),
  );
  if (build) {
    const r = run('docker', ['build', '-q', '-t', image, env]);
    if (r.code !== 0) throw new Error(`docker build ${image}: ${(r.stderr || r.stdout).trim().split('\n').pop()}`);
  }
  return { id: `instance_${bare}`, dir: to, image };
}

function usage(message) {
  if (message) console.error(message);
  console.error(
    'usage: node harness/swebench/rebench.mjs --src <dir> --out <dir> (--set <name> | --task <id> ...) [--build]',
  );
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
