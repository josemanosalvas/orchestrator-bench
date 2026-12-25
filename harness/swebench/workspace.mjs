// The agent phase of a SWE-bench Pro task on the host: the repository is copied
// out of the task image into an ordinary run directory, so any harness can edit
// it in place, and a long-lived container of the same image (the run directory
// mounted at the repository's path, no network) runs code through `sbx`.
// The patch is the difference between the tree at setup and the tree at the
// end, read through separate git index files, so commits, staging and untracked
// files of the agent all count and HEAD is never moved.
import {
  chmodSync,
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { runPaths } from '../lib/paths.mjs';
import { sh } from '../lib/util.mjs';
import { sbpRoot } from './tasks.mjs';

export const MANIFEST_SOURCE = 'swebench-pro';

/** In a run's results directory: what its grading was called with, kept until the record is appended (sbp.mjs). */
export const GRADE_INPUTS = 'grade-inputs.json';

export function docker(args, opts = {}) {
  const r = sh('docker', args, opts);
  if (r.code !== 0 && !opts.allowFail)
    throw new Error(`docker ${args.slice(0, 3).join(' ')} … failed (${r.code}): ${r.stderr.trim().slice(-500)}`);
  return r;
}

/** Give a directory a container wrote to back to this user, as root of a throwaway container of `image`, so it can be removed. */
export function takeBack(dir, image) {
  docker(
    [
      'run',
      '--rm',
      '--network',
      'none',
      '--user',
      '0',
      '-v',
      `${dir}:/out`,
      '--entrypoint',
      '/bin/sh',
      image,
      '-c',
      `chown -R ${process.getuid()}:${process.getgid()} /out`,
    ],
    { allowFail: true },
  );
}

const containerName = (key) => `pe-sbx-${key}`;
const localImage = (key) => `pe-sbx:${key}`;

/**
 * Give the work tree back to this user, readable, before it is read: a command
 * still running when the agent stopped never reached the step of `sbx` that
 * does so, and one unreadable file makes `git add` fail. With `stop` (the agent
 * is done), first end whatever still runs in the container (a restart: the
 * container's own process only waits) and take `sbx` its container away, so a
 * loop left on the host starts nothing new there. Between the turns of a session
 * the agent's background processes stay, and so do files owned by a user other
 * than root, which such a process may need. Git records neither owners nor read
 * bits, so the patch does not change. A failure is logged, not thrown: an
 * unreadable file then fails in writeTree, a readable tree is fine.
 */
export function releaseWorkTree(manifest, { stop = false, log = () => {} } = {}) {
  const ctr = containerName(manifest.runKey);
  if (stop) rmSync(join(manifest.runDir, SBX_CONFIG), { force: true });
  const steps = [
    [
      stop ? 'stop what still runs in the container' : 'start the container',
      stop ? ['restart', '-t', '0', ctr] : ['start', ctr],
    ],
    [
      'make the work tree readable',
      [
        'exec',
        '--user',
        '0',
        ctr,
        '/bin/sh',
        '-c',
        RELEASE_SCRIPT,
        'release',
        manifest.workdir,
        String(process.getuid()),
        String(process.getgid()),
        stop ? 'all' : 'root',
      ],
    ],
  ];
  for (const [what, args] of steps) {
    const r = docker(args, { allowFail: true });
    if (r.code !== 0) log(`${manifest.runId}: could not ${what} (${r.code}): ${r.stderr.trim().slice(-300)}`);
  }
}
/** Arguments: the tree, this user's uid and gid, and whose files to take: `all`, or `root` as `sbx` does. */
export const RELEASE_SCRIPT = `if [ "$4" = all ]; then find "$1" -xdev \\( ! -uid "$2" -o ! -gid "$3" \\) -exec chown -h "$2:$3" {} +
else find "$1" -xdev \\( -uid 0 -o -gid 0 \\) -exec chown -h "$2:$3" {} +; fi; a=$?
find "$1" -xdev -type d -uid "$2" ! -perm -700 -exec chmod u+rwx {} +; b=$?
find "$1" -xdev -type f -uid "$2" ! -perm -400 -exec chmod u+r {} +; c=$?
exit $((a | b | c))`;

/** Whether a file is a core dump: an ELF file of type ET_CORE, whatever its name. */
function isCoreDump(file) {
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) return false;
  const head = Buffer.alloc(18);
  const fd = openSync(file, 'r');
  try {
    if (readSync(fd, head, 0, 18, 0) < 18) return false;
  } finally {
    closeSync(fd);
  }
  if (head.readUInt32BE(0) !== 0x7f454c46) return false;
  return (head[5] === 2 ? head.readUInt16BE(16) : head.readUInt16LE(16)) === 4;
}

/**
 * Write the tree of the work tree through its own index file, seeded from HEAD:
 * every file HEAD tracks as it is in the work tree (a tracked file matching
 * .gitignore, such as a committed dist/bundle.js, included; one deleted from the
 * work tree dropped), plus the untracked files .gitignore does not match.
 * Untracked files it matches are left out. A repository without a commit has no
 * tracked files, so only the second rule applies. The model's index and HEAD
 * are not touched. `objects`: the object directory to write to, if not the repository's own.
 */
export function writeTree(runDir, indexFile, objects = null) {
  return stageTree(runDir, indexFile, objects)(['write-tree']).trim();
}

/**
 * The tree after the agent's work: writeTree without new core dumps. A crashed
 * process left them, so they are not part of the agent's patch, committed or
 * not. One the base tree already holds stays, also when the agent moved it.
 */
export function writeFinalTree(runDir, indexFile, baseTree) {
  const git = stageTree(runDir, indexFile);
  const added = git(['diff', '--cached', '--name-only', '--no-renames', '--diff-filter=A', '-z', baseTree])
    .split('\0')
    .filter(Boolean);
  let coreDumps = added.filter((f) => isCoreDump(join(runDir, f)));
  if (coreDumps.length) {
    // `<mode> <type> <blob>\t<path>` in the tree, `<mode> <blob> <stage>\t<path>` in the index.
    const shipped = new Set(
      git(['ls-tree', '-r', '-z', baseTree])
        .split('\0')
        .filter(Boolean)
        .map((l) => l.split('\t')[0].split(' ')[2]),
    );
    const blobs = new Map(
      git(['ls-files', '--stage', '-z'])
        .split('\0')
        .filter(Boolean)
        .map((l) => [l.slice(l.indexOf('\t') + 1), l.split(' ')[1]]),
    );
    coreDumps = coreDumps.filter((f) => !shipped.has(blobs.get(f)));
  }
  if (coreDumps.length)
    git(['update-index', '--force-remove', '-z', '--stdin'], { input: coreDumps.join('\0') + '\0' });
  return { tree: git(['write-tree']).trim(), coreDumps };
}

/** Fill the index file from the work tree; returns git bound to that index. */
function stageTree(runDir, indexFile, objects = null) {
  const env = {
    ...process.env,
    GIT_INDEX_FILE: indexFile,
    ...(objects ? { GIT_OBJECT_DIRECTORY: objects } : {}),
  };
  const git = (args, opts = {}) => {
    const r = sh('git', ['-C', runDir, ...args], { env, ...opts });
    if (r.code !== 0) throw new Error(`git ${args.join(' ')} failed in the run dir: ${r.stderr.trim()}`);
    return r.stdout;
  };
  rmSync(indexFile, { force: true });
  // `add -A` alone, from an empty index, skips every ignored path, tracked ones included.
  if (hasCommit(runDir)) git(['read-tree', 'HEAD']);
  // `add` stops at a repository without a commit inside this one: its files are taken as ordinary files.
  const nested = git(['ls-files', '--others', '--exclude-standard', '-z'])
    .split('\0')
    .filter((f) => f.endsWith('/') && !hasCommit(join(runDir, f)));
  git(['add', '-A', ...(nested.length ? ['--', '.', ...nested.map((d) => `:(exclude,literal)${d}`)] : [])]);
  for (const d of nested) {
    const tree = writeTree(join(runDir, d), `${indexFile}.nested`, objects ?? join(runDir, '.git', 'objects'));
    git(['read-tree', `--prefix=${d}`, tree]);
  }
  return git;
}
const hasCommit = (dir) => sh('git', ['-C', dir, 'rev-parse', '--verify', '--quiet', 'HEAD^{commit}']).code === 0;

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
  // An earlier attempt's inputs and turn patches do not belong to the new workspace.
  for (const f of [GRADE_INPUTS, 'turns']) rmSync(join(p.outDir, f), { recursive: true, force: true });
  if (docker(['image', 'inspect', task.image], { allowFail: true }).code !== 0) docker(['pull', '-q', task.image]);
  // An opaque local tag: nothing the agent can list names the benchmark or the task.
  docker(['tag', task.image, localImage(p.key)]);
  const probe = docker([
    'run',
    '--rm',
    '--network',
    'none',
    '--entrypoint',
    '/bin/sh',
    localImage(p.key),
    '-c',
    'if [ -d /app ]; then echo /app; elif [ -d /testbed ]; then echo /testbed; fi',
  ]);
  const workdir = probe.stdout.trim();
  if (!workdir) throw new Error(`task ${task.id}: the image has neither /app nor /testbed`);

  mkdirSync(dirname(p.runDir), { recursive: true });
  const tmp = `pe-copy-${p.key}`;
  docker(['rm', '-f', tmp], { allowFail: true });
  docker(['create', '--name', tmp, localImage(p.key)]);
  try {
    docker(['cp', `${tmp}:${workdir}`, p.runDir]);
  } finally {
    docker(['rm', '-f', tmp], { allowFail: true });
  }

  mkdirSync(join(p.toolDir, 'bin'), { recursive: true });
  const runDir = realpathSync(p.runDir);
  const baseCommit = sh('git', ['-C', runDir, 'rev-parse', 'HEAD']).stdout.trim();
  const headTree = sh('git', ['-C', runDir, 'rev-parse', 'HEAD^{tree}']).stdout.trim();
  const baseTree = writeTree(runDir, join(p.toolDir, 'base.index'));

  const container = containerName(p.key);
  docker(['rm', '-f', container], { allowFail: true });
  docker([
    'run',
    '-d',
    '--name',
    container,
    '--network',
    'none',
    '--cpus',
    String(task.cpus),
    '--memory',
    `${task.memoryMb}m`,
    '-v',
    `${runDir}:${workdir}`,
    '-w',
    workdir,
    '--entrypoint',
    'tail',
    localImage(p.key),
    '-f',
    '/dev/null',
  ]);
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
    arm,
    runKey: p.key,
    runDir,
    toolDir: realpathSync(p.toolDir),
    pathPrepend: join(realpathSync(p.toolDir), 'bin'),
    baseCommit,
    baseTree,
    baseDirty: baseTree !== headTree,
    workdir,
    // The benchmark checkout holds the reference solutions and hidden tests.
    internals: [sbpRoot(env)],
    launchers: [sbx],
    createdAt: new Date().toISOString(),
  };
  mkdirSync(dirname(p.manifest), { recursive: true });
  writeFileSync(p.manifest, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

/** The difference between two trees of the run directory: the patch, byte for byte, and its numbers. */
export function diffTrees(runDir, from, to) {
  const git = (args, opts) => {
    const r = sh('git', ['-C', runDir, 'diff', ...args, from, to], opts);
    if (r.code !== 0) throw new Error(`git diff failed: ${r.stderr.toString().trim()}`);
    return r.stdout;
  };
  const patch = git(['--binary', '--no-color', '--no-ext-diff'], { encoding: 'buffer' });
  const stat = git(['--numstat']).trim();
  let added = 0,
    removed = 0;
  const files = [];
  for (const line of stat ? stat.split('\n') : []) {
    const [a, d, ...f] = line.split('\t');
    added += Number(a) || 0;
    removed += Number(d) || 0;
    files.push(f.join('\t'));
  }
  return {
    patch,
    stats: { files, added, removed, bytes: patch.length, sha256: createHash('sha256').update(patch).digest('hex') },
  };
}

/** The run's patch (a Buffer): base tree to the current work tree without core dumps. */
export function collectPatch(manifest) {
  const { runDir, toolDir, baseTree, baseCommit } = manifest;
  const { tree, coreDumps } = writeFinalTree(runDir, join(toolDir, 'final.index'), baseTree);
  const { patch, stats } = diffTrees(runDir, baseTree, tree);
  const commits = sh('git', ['-C', runDir, 'rev-list', '--count', `${baseCommit}..HEAD`]).stdout.trim();
  return { patch, stats: { ...stats, commits_added: Number(commits) || 0, ...coreDumpCount(coreDumps) } };
}

/** The record's note of left-out core dumps; nothing when there were none. */
export const coreDumpCount = (coreDumps) => (coreDumps.length ? { core_dumps_left_out: coreDumps.length } : {});

/** Stop the container, drop the local tag, and remove the run and tool dirs (the patch and results stay). */
export function teardownTask({ manifest, keepRunDir = false }) {
  docker(['rm', '-f', containerName(manifest.runKey)], { allowFail: true });
  // Also for a kept run directory: a later teardown has no image tag to do it with.
  if (existsSync(manifest.runDir)) takeBack(manifest.runDir, localImage(manifest.runKey));
  docker(['rmi', localImage(manifest.runKey)], { allowFail: true });
  if (!keepRunDir) {
    rmSync(manifest.runDir, { recursive: true, force: true });
    rmSync(manifest.toolDir, { recursive: true, force: true });
  }
}
