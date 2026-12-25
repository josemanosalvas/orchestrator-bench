// The scout phase of a two-phase arm (an arm with a `scout` block): before the
// arm's own model starts, a cheaper model probes the reference executable and
// the documentation in the same sandbox and writes what it finds to a notes
// file. The arm's model then gets the unchanged task text plus one paragraph
// naming that file. The scout must leave the workspace as it found it apart
// from the notes: this module states that to the scout and checks it.
import { existsSync, lstatSync, readdirSync, rmSync, rmdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cutOffReason } from '../lib/rules.mjs';
import { sh } from '../lib/util.mjs';
import { COMMAND_TIMEOUT_SEC } from './tasks.mjs';

/** The notes file, in the workspace root. */
export const SCOUT_NOTES = 'SCOUT_NOTES.md';
export const REFERENCE = 'executable';
/** Scratch directory in the container, outside the workspace. */
export const SCOUT_SCRATCH = '/tmp/probe';
export const DEFAULT_SCOUT_TIMEOUT_SEC = 20 * 60;

/** The scout settings of an arm, or null: `{ model: { provider, id }, thinking, timeoutSec }`. */
export function scoutOf(arm) {
  const s = arm?.scout;
  if (s == null) return null;
  if (typeof s?.model?.provider !== 'string' || typeof s?.model?.id !== 'string')
    throw new Error(`arm ${arm.id}: scout needs a model { provider, id }`);
  if (typeof s.thinking !== 'string' || !s.thinking) throw new Error(`arm ${arm.id}: scout needs a thinking level`);
  const timeoutSec = s.timeoutSec ?? DEFAULT_SCOUT_TIMEOUT_SEC;
  if (!(Number.isInteger(timeoutSec) && timeoutSec > 0))
    throw new Error(`arm ${arm.id}: scout.timeoutSec must be a positive number of seconds`);
  return { model: { provider: s.model.provider, id: s.model.id }, thinking: s.thinking, timeoutSec };
}

/** The arm as the shared Pi runner sees it during the scout phase: the scout's model alone. */
export function scoutArm(arm) {
  const s = scoutOf(arm);
  return {
    ...arm,
    protocol: false,
    activation: null,
    extension: undefined,
    planner: s.model,
    plannerThinking: s.thinking,
    executor: null,
    executorThinking: undefined,
  };
}

/** The scout's task text. */
export function scoutPrompt({ timeoutSec = DEFAULT_SCOUT_TIMEOUT_SEC } = {}) {
  const minutes = Math.floor(timeoutSec / 60);
  return (
    [
      'Another assistant will recreate a program from scratch, based only on the observable behavior of a reference executable and its bundled documentation.',
      'Your job is to study the reference for that assistant and write down what you find. You write no part of the implementation.',
      '',
      'The reference executable is `./executable` in the workspace root. The documentation is in the workspace too.',
      '',
      '## What to find out',
      '',
      '- Every command, option and argument form: what each does, its default, how options combine, what is rejected.',
      '- Exact output, standard output and standard error apart: wording, spacing, order, trailing newlines. Use `od -c` or `cat -A` where bytes matter.',
      '- Exit codes, for correct and for wrong usage.',
      '- Edge cases: no arguments, empty input, missing or unreadable files, invalid values, large input, unusual characters, input from a pipe and from a file.',
      '- Where the documentation and the executable disagree. The executable is right.',
      '',
      '## What to write',
      '',
      `Write your findings to \`${SCOUT_NOTES}\` in the workspace root. That file is all the other assistant gets from you.`,
      '- Give each finding with the command that showed it and what it printed, copied exactly. A command must be repeatable: include how its input was made.',
      '- Say what you did not test, and mark anything you inferred without observing it.',
      '- Do not propose a design or write code for the implementation.',
      `- You have ${minutes} minutes, and your work is stopped then without warning. Create the file within the first few minutes and add to it as you go.`,
      '',
      '## Rules',
      '',
      '- Observe `./executable` only through its normal interface (arguments, input, output). Do not decompile or disassemble it, and do not use strace, ltrace or similar tools on it.',
      "- Do not look for the program's source code or for information about it anywhere outside the workspace.",
      `- Do not write source code, build files or \`compile.sh\`, and do not compile anything. The only file you add to the workspace is \`${SCOUT_NOTES}\`.`,
      '- Do not change, move, rename or delete `./executable` or any other file already in the workspace, and do not commit anything. The executable cannot be restored.',
      `- Keep test inputs and other scratch files in \`${SCOUT_SCRATCH}\` inside the container, not in the workspace: \`sbx 'mkdir -p ${SCOUT_SCRATCH} && printf "a\\nb\\n" > ${SCOUT_SCRATCH}/in.txt && ./executable ${SCOUT_SCRATCH}/in.txt'\`. That directory exists only in the container.`,
      '',
      '## Where things run',
      '',
      'The workspace root is the project directory: read its files directly.',
      'Run the reference executable, and anything else that executes, through `sbx`, which runs its arguments in a container that has the workspace mounted and no network, in the matching directory of the workspace.',
      'For example `sbx ./executable --help`, or `sbx "<command>; echo exit=\\$?"` for a shell command line.',
      `\`sbx\` stops a command after ${COMMAND_TIMEOUT_SEC} seconds.`,
      'Do not run the executable directly on this machine, and do not use the network.',
    ].join('\n') + '\n'
  );
}

/** The paragraph added to the task text of the model that works after the scout. */
export const LEAD_NOTE = [
  '## Notes from another assistant',
  '',
  `\`${SCOUT_NOTES}\` in the workspace root holds another assistant's findings about the reference executable and the documentation, with the commands that showed them. Verify what you rely on.`,
].join('\n');

/** The task text of the model that works after the scout: the arm's unchanged text, then the note. */
export const leadPrompt = (prompt) => `${prompt.trimEnd()}\n\n${LEAD_NOTE}\n`;

const identity = (st) => (st.isDirectory() ? 'dir' : `${st.ino}:${st.size}:${st.mtimeMs}:${st.mode}:${st.uid}`);

/**
 * What is in the workspace, without reading a file (the reference executable is
 * not readable): each path outside `.git` with its inode, size, time, mode and
 * owner, and the repository's commit.
 */
export function snapshotWorkspace(runDir) {
  const files = new Map();
  const walk = (rel) => {
    for (const name of readdirSync(join(runDir, rel))) {
      const r = rel ? `${rel}/${name}` : name;
      if (r === '.git') continue;
      const st = lstatSync(join(runDir, r));
      files.set(r, identity(st));
      if (st.isDirectory()) walk(r);
    }
  };
  walk('');
  const head = existsSync(join(runDir, '.git'))
    ? sh('git', ['-C', runDir, 'rev-parse', '--verify', '-q', 'HEAD'])
    : null;
  return { files, head: head && head.code === 0 ? head.stdout.trim() : null };
}

// What an implementation consists of: the build entry point, build files and source.
const BUILD_FILE =
  /(^|\/)(compile\.sh|Makefile|makefile|GNUmakefile|CMakeLists\.txt|Cargo\.toml|go\.mod|build\.zig|meson\.build|package\.json|setup\.py|pyproject\.toml)$|\.(c|h|cc|cpp|cxx|hpp|go|rs|zig|java|kt|py|rb|js|mjs|ts|pl|lua|sh|hs|ml|nim|cs|swift)$/;

/**
 * Compare the workspace with its snapshot from before the scout. Counts only:
 * - `reference_intact`: the reference executable is the same file as before;
 * - `changed`, `removed`: files of the task that the scout altered or deleted (the notes file apart);
 * - `added`: paths the scout created besides the notes file, `added_build` those that are source or build files;
 * - `committed`: the repository's commit moved;
 * - `notes_bytes`: size of the notes file (0 when there is none).
 * `ok`: the lead can start (the task's files are untouched and there are notes). Added paths do
 * not stop it: `removeAdded` takes them out first.
 */
export function checkWorkspace(before, runDir) {
  const after = snapshotWorkspace(runDir);
  const added = [],
    changed = [],
    removed = [];
  for (const [p, id] of after.files) {
    if (p === SCOUT_NOTES) continue;
    if (!before.files.has(p)) added.push(p);
    else if (before.files.get(p) !== id) changed.push(p);
  }
  for (const p of before.files.keys()) if (!after.files.has(p) && p !== SCOUT_NOTES) removed.push(p);
  const notes = join(runDir, SCOUT_NOTES);
  const notesBytes = existsSync(notes) && lstatSync(notes).isFile() ? lstatSync(notes).size : 0;
  const referenceIntact = before.files.has(REFERENCE) && after.files.get(REFERENCE) === before.files.get(REFERENCE);
  const committed = after.head !== before.head;
  const check = {
    reference_intact: referenceIntact,
    changed: changed.length,
    removed: removed.length,
    added: added.length,
    added_build: added.filter((p) => BUILD_FILE.test(p)).length,
    committed,
    notes_bytes: notesBytes,
    ok: referenceIntact && changed.length === 0 && removed.length === 0 && !committed && notesBytes > 0,
  };
  return { check, added };
}

/** Why the lead does not start, or null. */
export function scoutFailure(check, runner = null) {
  const cutOff = cutOffReason(runner);
  if (cutOff) return `the scout was cut off: ${cutOff}`;
  if (!check.reference_intact) return 'the scout removed or replaced the reference executable';
  if (check.changed > 0 || check.removed > 0) return 'the scout changed or deleted files of the task';
  if (check.committed) return 'the scout committed to the workspace repository';
  if (!(check.notes_bytes > 0)) return 'the scout wrote no notes';
  return null;
}

/** Remove the paths the scout added (files first, then the directories they leave empty). */
export function removeAdded(runDir, added) {
  const deepestFirst = [...added].sort((a, b) => b.split('/').length - a.split('/').length || b.localeCompare(a));
  for (const p of deepestFirst) {
    const f = join(runDir, p);
    if (!existsSync(f) && !lstatExists(f)) continue;
    if (lstatSync(f).isDirectory()) {
      try {
        rmdirSync(f);
      } catch {
        rmSync(f, { recursive: true, force: true });
      }
    } else rmSync(f, { force: true });
  }
  return deepestFirst.length;
}

function lstatExists(f) {
  try {
    lstatSync(f);
    return true;
  } catch {
    return false;
  }
}

/** The directory of the scout's own result files (session, telemetry, usage), under the run's results directory. */
export const scoutOutDir = (outDir) => join(outDir, 'scout');
/** The scout's Pi agent dir, next to the run's own. */
export const scoutAgentDir = (agentDir) => join(dirname(agentDir), `${agentDir.split('/').pop()}-scout`);
