// The agent phase of a SWE-bench Pro task on the host: the repository is copied
// out of the task image into an ordinary run directory, so any harness can edit
// it in place, and a long-lived container of the same image (the run directory
// mounted at the repository's path, no network) runs code through `sbx`.
// The patch is the difference between the tree at setup and the tree at the
// end, read through separate git index files, so commits, staging and untracked
// files of the agent all count and HEAD is never moved.
import { chmodSync, existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { BENCH_ROOT, runPaths } from '../lib/paths.mjs';
import { sh } from '../lib/util.mjs';
import { sbpRoot } from './tasks.mjs';

export const MANIFEST_SOURCE = 'swebench-pro';

function docker(args, opts = {}) {
  const r = sh('docker', args, opts);
  if (r.code !== 0 && !opts.allowFail) throw new Error(`docker ${args.slice(0, 3).join(' ')} … failed (${r.code}): ${r.stderr.trim().slice(-500)}`);
  return r;
}

const containerName = (key) => `pe-sbx-${key}`;
const localImage = (key) => `pe-sbx:${key}`;

/**
 * Write the tree of the work tree through its own index file, seeded from HEAD:
 * every file HEAD tracks as it is in the work tree (a tracked file matching
 * .gitignore, such as a committed dist/bundle.js, included; one deleted from the
 * work tree dropped), plus the untracked files .gitignore does not match.
 * Untracked files it matches are left out. A repository without a commit has no
 * tracked files, so only the second rule applies. The model's index and HEAD
 * are not touched.
 */
export function writeTree(runDir, indexFile) {
  const env = { ...process.env, GIT_INDEX_FILE: indexFile };
  const git = (args) => {
    const r = sh('git', ['-C', runDir, ...args], { env });
    if (r.code !== 0) throw new Error(`git ${args.join(' ')} failed in the run dir: ${r.stderr.trim()}`);
    return r.stdout.trim();
  };
  rmSync(indexFile, { force: true });
  // `add -A` alone, from an empty index, skips every ignored path, tracked ones included.
  if (sh('git', ['-C', runDir, 'rev-parse', '--verify', '--quiet', 'HEAD^{commit}']).code === 0) git(['read-tree', 'HEAD']);
  git(['add', '-A']);
  return git(['write-tree']);
}

/** Where `sbx` finds its project's container: `<project>/.git/pe-sbx` (container name, then workdir). */
export const SBX_CONFIG = join('.git', 'pe-sbx');

/**
 * `sbx`, one script for every run: it finds the project it is called from
 * (walking up from the current directory to a `.git/pe-sbx` file), runs the
 * command line in that project's container in the matching directory, and
 * gives files the command created back to the caller's user. One argument is a
 * shell command line; several are a command and its arguments.
 */
export const SBX_SCRIPT = `#!/usr/bin/env bash
# sbx: run a command in the container of the project you are in (no network).
# Usage: sbx <command> [args...]   or   sbx '<command line>'
set -u
if [ $# -eq 0 ]; then echo "usage: sbx <command> [args...]   or   sbx '<command line>'" >&2; exit 64; fi
here=$(pwd -P 2>/dev/null || pwd)
root=$here
while [ ! -f "$root/.git/pe-sbx" ]; do
  [ "$root" = / ] && { echo "sbx: run it from inside the project directory" >&2; exit 125; }
  root=$(dirname "$root")
done
CTR=$(sed -n 1p "$root/.git/pe-sbx")
WD=$(sed -n 2p "$root/.git/pe-sbx")
if [ $# -eq 1 ]; then cmd=$1; else cmd=$(printf '%q ' "$@"); fi
dir="$WD\${here#"$root"}"
if [ "$(docker inspect -f '{{.State.Running}}' "$CTR" 2>/dev/null)" != true ]; then
  docker start "$CTR" >/dev/null || { echo "sbx: the project's container is not available" >&2; exit 125; }
fi
exec docker exec -i -w "$dir" "$CTR" /bin/bash -c 'bash -c "$1"; rc=$?; find "$2" -xdev \\( -uid 0 -o -gid 0 \\) -exec chown -h "$3" {} + 2>/dev/null; exit $rc' sbx "$cmd" "$WD" "$(id -u):$(id -g)"
`;

/**
 * Prepare one run: the repository copied out of the image, the base tree, the
 * container and `sbx`, and a manifest in the format of lib/setup.mjs (plus the
 * SWE-bench fields), so the shared runners and telemetry readers take it as is.
 */
export function setupTask({ task, runId, arm = null, force = false, env = process.env }) {
  const p = runPaths(runId, env);
  if (existsSync(p.runDir) || existsSync(p.toolDir)) {
    if (!force) throw new Error(`run ${runId} already exists at ${p.runDir} (use --force to recreate)`);
    teardownTask({ manifest: { runKey: p.key, runDir: p.runDir, toolDir: p.toolDir } });
  }
  if (docker(['image', 'inspect', task.image], { allowFail: true }).code !== 0) docker(['pull', '-q', task.image]);
  // An opaque local tag: nothing the agent can list names the benchmark or the task.
  docker(['tag', task.image, localImage(p.key)]);
  const probe = docker(['run', '--rm', '--network', 'none', '--entrypoint', '/bin/sh', localImage(p.key), '-c', 'if [ -d /app ]; then echo /app; elif [ -d /testbed ]; then echo /testbed; fi']);
  const workdir = probe.stdout.trim();
  if (!workdir) throw new Error(`task ${task.id}: the image has neither /app nor /testbed`);

  mkdirSync(dirname(p.runDir), { recursive: true });
  const tmp = `pe-copy-${p.key}`;
  docker(['rm', '-f', tmp], { allowFail: true });
  docker(['create', '--name', tmp, localImage(p.key)]);
  try { docker(['cp', `${tmp}:${workdir}`, p.runDir]); } finally { docker(['rm', '-f', tmp], { allowFail: true }); }

  mkdirSync(join(p.toolDir, 'bin'), { recursive: true });
  const runDir = realpathSync(p.runDir);
  const baseCommit = sh('git', ['-C', runDir, 'rev-parse', 'HEAD']).stdout.trim();
  const headTree = sh('git', ['-C', runDir, 'rev-parse', 'HEAD^{tree}']).stdout.trim();
  const baseTree = writeTree(runDir, join(p.toolDir, 'base.index'));

  const container = containerName(p.key);
  docker(['rm', '-f', container], { allowFail: true });
  docker(['run', '-d', '--name', container, '--network', 'none', '--cpus', String(task.cpus), '--memory', `${task.memoryMb}m`,
    '-v', `${runDir}:${workdir}`, '-w', workdir, '--entrypoint', 'tail', localImage(p.key), '-f', '/dev/null']);
  writeFileSync(join(runDir, SBX_CONFIG), `${container}\n${workdir}\n`);
  const sbx = join(p.toolDir, 'bin', 'sbx');
  writeFileSync(sbx, SBX_SCRIPT);
  chmodSync(sbx, 0o755);

  const manifest = {
    schema: 'plan-execute-evals/manifest@1',
    source: MANIFEST_SOURCE,
    runId,
    fixture: task.id,
    task: task.id,
    repo: task.repo,
    arm,
    runKey: p.key,
    runDir,
    toolDir: realpathSync(p.toolDir),
    pathPrepend: join(realpathSync(p.toolDir), 'bin'),
    baseCommit,
    baseTree,
    baseDirty: baseTree !== headTree,
    image: task.image,
    workdir,
    container,
    // The benchmark checkout holds the reference solutions and hidden tests.
    internals: [sbpRoot(env)],
    launchers: [sbx],
    createdAt: new Date().toISOString(),
  };
  if (manifest.runDir.startsWith(BENCH_ROOT)) throw new Error('run dir overlaps the benchmark repository');
  mkdirSync(dirname(p.manifest), { recursive: true });
  writeFileSync(p.manifest, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

/** The run's patch: base tree to the current work tree, binary-safe. */
export function collectPatch(manifest) {
  const finalTree = writeTree(manifest.runDir, join(manifest.toolDir, 'final.index'));
  const diff = sh('git', ['-C', manifest.runDir, 'diff', '--binary', '--no-color', '--no-ext-diff', manifest.baseTree, finalTree]);
  if (diff.code !== 0) throw new Error(`git diff failed: ${diff.stderr.trim()}`);
  const stat = sh('git', ['-C', manifest.runDir, 'diff', '--numstat', manifest.baseTree, finalTree]).stdout.trim();
  let added = 0, removed = 0;
  const files = [];
  for (const line of stat ? stat.split('\n') : []) {
    const [a, d, ...f] = line.split('\t');
    added += Number(a) || 0; removed += Number(d) || 0;
    files.push(f.join('\t'));
  }
  const commits = sh('git', ['-C', manifest.runDir, 'rev-list', '--count', `${manifest.baseCommit}..HEAD`]).stdout.trim();
  return {
    patch: diff.stdout,
    stats: {
      files, added, removed, bytes: Buffer.byteLength(diff.stdout),
      sha256: createHash('sha256').update(diff.stdout).digest('hex'),
      commits_added: Number(commits) || 0,
    },
  };
}

/** Stop the container, drop the local tag, and remove the run and tool dirs (the patch and results stay). */
export function teardownTask({ manifest, keepRunDir = false }) {
  const ctr = containerName(manifest.runKey);
  // Files a background process of the container wrote after the last `sbx` call.
  if (manifest.workdir) docker(['exec', ctr, 'chown', '-R', `${process.getuid()}:${process.getgid()}`, manifest.workdir], { allowFail: true });
  docker(['rm', '-f', ctr], { allowFail: true });
  docker(['rmi', localImage(manifest.runKey)], { allowFail: true });
  if (!keepRunDir) {
    rmSync(manifest.runDir, { recursive: true, force: true });
    rmSync(manifest.toolDir, { recursive: true, force: true });
  }
}
