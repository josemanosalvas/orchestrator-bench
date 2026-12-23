// The agent phase of a ProgramBench task on the host: the workspace (reference
// executable and documentation) is copied out of the task image into a run
// directory, so any harness can edit it in place, and a long-lived container of
// the same image, started as the baseline agent's is (the run directory mounted
// at /workspace, no network, user `agent`, no ptrace), runs code through `sbx`.
// The submission is the workspace packed inside that container, as the baseline does.
import { chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { BENCH_ROOT, runPaths } from '../lib/paths.mjs';
import { sh } from '../lib/util.mjs';
import { COMMAND_TIMEOUT_SEC, pbHome } from './tasks.mjs';

export const MANIFEST_SOURCE = 'programbench';
export const WORKDIR = '/workspace';
export const AGENT_USER = 'agent';
/** Environment of the baseline agent's commands. */
export const CONTAINER_ENV = { PAGER: 'cat', MANPAGER: 'cat', LESS: '-R', PIP_PROGRESS_BAR: 'off', TQDM_DISABLE: '1' };
/** How long the container lives: the baseline's value, above its wall-clock limit. */
const CONTAINER_LIFETIME = '7h';

function docker(args, opts = {}) {
  const r = sh('docker', args, opts);
  if (r.code !== 0 && !opts.allowFail)
    throw new Error(`docker ${args.slice(0, 3).join(' ')} … failed (${r.code}): ${r.stderr.trim().slice(-500)}`);
  return r;
}

const containerName = (key) => `pe-pbx-${key}`;
const localImage = (key) => `pe-pbx:${key}`;
const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/**
 * `sbx` for one run: runs the command line in the run's container, in the
 * directory matching the current one, as a login shell like the baseline's.
 * One argument is a shell command line; several are a command and its arguments.
 * The command is stopped inside the container after the baseline's timeout; the
 * call itself ends shortly after, also when a background job keeps its output open.
 */
export function sbxScript({ container, runDir, timeoutSec = COMMAND_TIMEOUT_SEC }) {
  return `#!/usr/bin/env bash
# sbx: run a command in the project's container (no network).
# Usage: sbx <command> [args...]   or   sbx '<command line>'
set -u
CTR=${quote(container)}
ROOT=${quote(runDir)}
if [ $# -eq 0 ]; then echo "usage: sbx <command> [args...]   or   sbx '<command line>'" >&2; exit 64; fi
here=$(pwd -P 2>/dev/null || pwd)
case "$here/" in "$ROOT"/*) ;; *) echo "sbx: run it from inside the project directory" >&2; exit 125 ;; esac
if [ $# -eq 1 ]; then cmd=$1; else cmd=$(printf '%q ' "$@"); fi
if [ "$(docker inspect -f '{{.State.Running}}' "$CTR" 2>/dev/null)" != true ]; then
  docker start "$CTR" >/dev/null || { echo "sbx: the project's container is not available" >&2; exit 125; }
fi
timeout --kill-after=5 ${timeoutSec + 15} docker exec -i -w "${WORKDIR}\${here#"$ROOT"}" "$CTR" timeout --kill-after=5 ${timeoutSec} bash -lc "$cmd"
rc=$?
if [ $rc -eq 124 ] || [ $rc -eq 137 ]; then echo "sbx: stopped after ${timeoutSec} seconds" >&2; fi
exit $rc
`;
}

/** Directories on this machine that hold the benchmark's hidden tests, task list or published solutions. */
export function benchmarkInternals(env = process.env) {
  // The grader is installed with uv and downloads the tests through the Hugging Face cache.
  return [
    pbHome(env),
    join(homedir(), '.cache', 'uv'),
    join(homedir(), '.local', 'share', 'uv'),
    join(homedir(), '.cache', 'huggingface'),
  ];
}

/**
 * Prepare one run: the workspace copied out of the image, the container and
 * `sbx`, and a manifest in the format of lib/setup.mjs (plus the ProgramBench
 * fields), so the shared runners and telemetry readers take it as is.
 */
export function setupTask({ task, runId, arm = null, cpus, memoryMb, force = false, env = process.env }) {
  const p = runPaths(runId, env);
  if (existsSync(p.runDir) || existsSync(p.toolDir)) {
    if (!force) throw new Error(`run ${runId} already exists at ${p.runDir} (use --force to recreate)`);
    teardownTask({ manifest: { runKey: p.key, runDir: p.runDir, toolDir: p.toolDir } });
  }
  if (docker(['image', 'inspect', task.image], { allowFail: true }).code !== 0) docker(['pull', '-q', task.image]);
  // An opaque local tag: nothing the agent can list names the benchmark or the task.
  docker(['tag', task.image, localImage(p.key)]);
  // The mounted workspace belongs to this user; the container's agent must be the same one.
  const probe = docker([
    'run',
    '--rm',
    '--network',
    'none',
    '--entrypoint',
    '/bin/sh',
    localImage(p.key),
    '-c',
    `id -u ${AGENT_USER}; test -d ${WORKDIR} && echo workspace`,
  ]);
  const [uid, hasWorkspace] = probe.stdout.trim().split('\n');
  if (hasWorkspace !== 'workspace') throw new Error(`task ${task.id}: the image has no ${WORKDIR}`);
  if (Number(uid) !== process.getuid())
    throw new Error(
      `task ${task.id}: the image's ${AGENT_USER} user has uid ${uid}, this user ${process.getuid()}; the mounted workspace would not be writable`,
    );

  // Copied by root in a container, so owners and modes stay as in the image: the reference
  // executable is root's and execute-only, which keeps the agent from reading it.
  mkdirSync(p.runDir, { recursive: true });
  docker([
    'run',
    '--rm',
    '--network',
    'none',
    '--user',
    '0',
    '-v',
    `${realpathSync(p.runDir)}:/out`,
    '--entrypoint',
    '/bin/sh',
    localImage(p.key),
    '-c',
    `cp -a ${WORKDIR}/. /out/`,
  ]);

  mkdirSync(join(p.toolDir, 'bin'), { recursive: true });
  const runDir = realpathSync(p.runDir);
  // The baseline gives the workspace's repository a commit identity before the agent starts.
  const hasGit = existsSync(join(runDir, '.git'));
  if (hasGit)
    for (const [k, v] of [
      ['user.name', 'agent'],
      ['user.email', 'agent@localhost'],
    ])
      sh('git', ['-C', runDir, 'config', k, v]);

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
    String(cpus),
    '--memory',
    `${memoryMb}m`,
    '--memory-swap',
    `${memoryMb}m`,
    '--user',
    AGENT_USER,
    '--cap-drop',
    'SYS_PTRACE',
    ...Object.entries(CONTAINER_ENV).flatMap(([k, v]) => ['-e', `${k}=${v}`]),
    '-v',
    `${runDir}:${WORKDIR}`,
    '-w',
    WORKDIR,
    localImage(p.key),
    'sleep',
    CONTAINER_LIFETIME,
  ]);
  const sbx = join(p.toolDir, 'bin', 'sbx');
  writeFileSync(sbx, sbxScript({ container, runDir }));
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
    workspaceGit: hasGit,
    image: task.image,
    workdir: WORKDIR,
    container,
    limits: { cpus, memory_mb: memoryMb, command_timeout_sec: COMMAND_TIMEOUT_SEC },
    internals: benchmarkInternals(env),
    launchers: [sbx],
    createdAt: new Date().toISOString(),
  };
  if (manifest.runDir.startsWith(BENCH_ROOT)) throw new Error('run dir overlaps the benchmark repository');
  mkdirSync(dirname(p.manifest), { recursive: true });
  writeFileSync(p.manifest, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

/** Size, hash and entry count of a submission archive. */
export function submissionStats(file) {
  const list = sh('tar', ['-tzf', file]);
  return {
    bytes: statSync(file).size,
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
    entries: list.code === 0 ? list.stdout.split('\n').filter(Boolean).length : null,
  };
}

/** Pack the workspace into `dest` (submission.tar.gz), inside the container like the baseline. */
export function packSubmission({ manifest, dest }) {
  const ctr = manifest.container;
  if (docker(['inspect', '-f', '{{.State.Running}}', ctr], { allowFail: true }).stdout.trim() !== 'true')
    docker(['start', ctr]);
  const inside = '/tmp/_submission.tar.gz';
  // tar reports the files the agent cannot read (the reference executable, when it is still there)
  // and packs the rest; the baseline ignores its exit status too.
  const tar = docker(['exec', ctr, 'tar', '-czf', inside, '-C', WORKDIR, '.'], { allowFail: true });
  mkdirSync(dirname(dest), { recursive: true });
  rmSync(dest, { force: true });
  docker(['cp', `${ctr}:${inside}`, dest]);
  if (sh('tar', ['-tzf', dest]).code !== 0)
    throw new Error(`packing the workspace failed (${tar.code}): ${tar.stderr.trim().slice(-300)}`);
  return submissionStats(dest);
}

/** Stop the container, drop the local tag, and remove the run and tool dirs (the submission and results stay). */
export function teardownTask({ manifest, keepRunDir = false }) {
  docker(['rm', '-f', containerName(manifest.runKey)], { allowFail: true });
  if (!keepRunDir) {
    // Root's files in the run directory go back to this user, so it can be removed.
    if (existsSync(manifest.runDir)) {
      docker(
        [
          'run',
          '--rm',
          '--network',
          'none',
          '--user',
          '0',
          '-v',
          `${manifest.runDir}:/out`,
          '--entrypoint',
          '/bin/sh',
          localImage(manifest.runKey),
          '-c',
          `chown -R ${process.getuid()}:${process.getgid()} /out`,
        ],
        { allowFail: true },
      );
    }
    rmSync(manifest.runDir, { recursive: true, force: true });
    rmSync(manifest.toolDir, { recursive: true, force: true });
  }
  docker(['rmi', localImage(manifest.runKey)], { allowFail: true });
}
