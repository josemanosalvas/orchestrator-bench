// Content pins for what the published results measured.
//
// Stimuli: every file under tasks/fixtures/ (project, prompt, hidden tests, grader,
// setup hook, tool, solutions, fixture.json), hashed into records/fixtures/2026-11-29/stimuli.sha256 (`sha256sum -c` format).
// The extension's prompts and skill are not pinned here: they belong to the
// extension's repository, and each record states the hashes it ran with
// (`versions.extension`, swebench/versions.mjs; `variant` for Pi runs).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { BENCH_ROOT, FIXTURES_DIR, RECORDS_DIR } from './paths.mjs';
import { readJsonl } from './util.mjs';

export const REPO_ROOT = BENCH_ROOT;
export const STIMULI_FILE = join(RECORDS_DIR, '2026-11-29', 'stimuli.sha256');

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const posix = (p) => p.split(sep).join('/');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

/** { 'fixtures/<id>/<path>': sha256 } for every stimulus file on disk. */
export function stimulusHashes(fixturesDir = FIXTURES_DIR) {
  const out = {};
  for (const file of walk(fixturesDir).sort()) out[`fixtures/${posix(relative(fixturesDir, file))}`] = sha256File(file);
  return out;
}

export function readStimuliManifest(file = STIMULI_FILE) {
  if (!existsSync(file)) return null;
  const out = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const m = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
    if (!m) throw new Error(`${file}: not a sha256sum line: ${line}`);
    out[m[2]] = m[1];
  }
  return out;
}

export function formatStimuliManifest(hashes) {
  return (
    Object.keys(hashes)
      .sort()
      .map((k) => `${hashes[k]}  ${k}`)
      .join('\n') + '\n'
  );
}

/** Differences between two { path: hash } maps, as lines naming each changed, added or removed path. */
export function diffHashes(pinned, actual) {
  const out = [];
  for (const k of Object.keys({ ...pinned, ...actual }).sort()) {
    if (!(k in actual)) out.push(`removed: ${k}`);
    else if (!(k in pinned)) out.push(`added: ${k}`);
    else if (pinned[k] !== actual[k]) out.push(`changed: ${k}`);
  }
  return out;
}

/** Every published result record, from records/fixtures/<date>/results.jsonl. */
export function publishedRecords(resultsDir = RECORDS_DIR) {
  return readdirSync(resultsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(resultsDir, d.name, 'results.jsonl')))
    .flatMap((d) => readJsonl(join(resultsDir, d.name, 'results.jsonl'), { strict: true }));
}

/** Everything wrong with the stimuli manifest, as messages ([] when every fixture file matches). */
export function stimulusProblems({ pinned = readStimuliManifest(), actual = stimulusHashes() } = {}) {
  if (!pinned)
    return [
      `${relative(BENCH_ROOT, STIMULI_FILE)} is missing; record it with \`node harness/scripts/pin-stimuli.mjs --update\`.`,
    ];
  const diff = diffHashes(pinned, actual);
  return diff.length
    ? [
        `fixture files differ from the stimuli the results in records/fixtures/2026-11-29/ were measured on (${diff.join('; ')}). Editing a fixture's project, prompt, hidden tests, grader, setup, tool or solutions invalidates the published results: restore the files. Only for a deliberate change, with the results to be re-run, record it with \`node harness/scripts/pin-stimuli.mjs --update\`.`,
      ]
    : [];
}
