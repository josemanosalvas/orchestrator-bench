// Content pins for what the published results measured.
//
// Stimuli: every file under fixtures/ (project, prompt, hidden tests, grader,
// setup hook, tool, solutions, fixture.json) except the fixtures' design notes,
// hashed into results/2026-11-29/stimuli.sha256 (`sha256sum -c` format).
// Versions: the Pi extension's prompt files are pinned next to the ext-pi
// arm's `prompt_version`, the skill's files next to the skill-t3 arm's
// `skill_version`, both in config/arms.json.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { EVALS_ROOT, FIXTURES_DIR } from './paths.mjs';
import { readJsonl } from './util.mjs';

export const REPO_ROOT = join(EVALS_ROOT, '..');
export const STIMULI_FILE = join(EVALS_ROOT, 'results', '2026-11-29', 'stimuli.sha256');
export const ARMS_FILE = join(EVALS_ROOT, 'config', 'arms.json');
export const PROMPTS_DIR = join(REPO_ROOT, 'extensions', 'plan-execute', 'prompts');
export const SKILL_DIR = join(REPO_ROOT, 'skills', 'plan-execute');
export const SKILL_FILES = ['SKILL.md', 'brief-template.md'];

/** Fixture files that are notes about a fixture, not part of what a run sees or is graded by. */
const NOT_STIMULI = new Set(['DESIGN.md']);

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const posix = (p) => p.split(sep).join('/');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}

/** { 'fixtures/<id>/<path>': sha256 } for every stimulus file on disk. */
export function stimulusHashes(fixturesDir = FIXTURES_DIR) {
  const out = {};
  for (const file of walk(fixturesDir).sort()) {
    const rel = posix(relative(fixturesDir, file));
    const [, ...rest] = rel.split('/');
    if (rest.length === 1 && NOT_STIMULI.has(rest[0])) continue;
    out[`fixtures/${rel}`] = sha256File(file);
  }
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
  return Object.keys(hashes).sort().map((k) => `${hashes[k]}  ${k}`).join('\n') + '\n';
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

/** { '<path under prompts/>': sha256 } for every file of the extension's prompts. */
export function promptFileHashes(dir = PROMPTS_DIR) {
  return Object.fromEntries(walk(dir).sort().map((f) => [posix(relative(dir, f)), sha256File(f)]));
}

export function skillFileHashes(dir = SKILL_DIR) {
  return Object.fromEntries(SKILL_FILES.map((f) => [f, sha256File(join(dir, f))]));
}

/**
 * SHA-256 of the planner and executor prompt sections the extension builds
 * from the prompt files, as Pi records carry them in `variant.*_prompt.sha256`
 * (same construction as `builtinPlannerPrompt` in extensions/plan-execute/prompts.ts).
 */
export function builtinPromptHashes(dir = PROMPTS_DIR) {
  const load = (name) => readFileSync(join(dir, name), 'utf8').trim();
  const h = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
  const guards = readdirSync(join(dir, 'bash-guard')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  return {
    planner: Object.fromEntries(guards.map((g) => [g, h(load('planner.md').replace('{{bash_guard}}', load(`bash-guard/${g}.md`).replace(/\n/g, '\n  ')))])),
    executor: h(load('executor.md')),
  };
}

/** Every published result record, from results/<date>/results.jsonl. */
export function publishedRecords(resultsDir = join(EVALS_ROOT, 'results')) {
  return readdirSync(resultsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(resultsDir, d.name, 'results.jsonl')))
    .flatMap((d) => readJsonl(join(resultsDir, d.name, 'results.jsonl')));
}

/** The raw arms file (not loadArms: no model resolution, so it can be written back unchanged). */
export const readArmsFile = (file = ARMS_FILE) => JSON.parse(readFileSync(file, 'utf8'));
export const formatArmsFile = (cfg) => JSON.stringify(cfg, null, 2) + '\n';

const armById = (cfg, id) => {
  const a = cfg.arms.find((x) => x.id === id);
  if (!a) throw new Error(`config/arms.json has no ${id} arm`);
  return a;
};

const RAISE_PROMPT = 'The prompts are what the ext-pi arm measures: raise `prompt_version` of the ext-pi arm in config/arms.json, then run `node scripts/pin-versions.mjs --update`.';
const RAISE_SKILL = 'The skill is what the skill-t3 arm measures: raise `skill_version` of the skill-t3 arm in config/arms.json, then run `node scripts/pin-versions.mjs --update`, and label the new runs with `t3-cell.mjs collect --skill-version <n>`.';

/** Published ext-pi records labelled `version` whose built-in prompt hashes differ from `builtin`. */
function promptMismatches(records, version, builtin) {
  return records.filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version === version && r.variant.reported
    && ((!r.variant.planner_prompt?.custom && r.variant.planner_prompt?.sha256 !== builtin.planner[r.variant.bash_guard])
      || (!r.variant.executor_prompt?.custom && r.variant.executor_prompt?.sha256 !== builtin.executor)));
}

/**
 * Everything wrong with the version pins in config/arms.json, as messages ([] when all hold):
 * the pinned hashes against the files, the published records against the pinned versions.
 */
export function versionPinProblems({ cfg = readArmsFile(), records = publishedRecords(), prompts = promptFileHashes(), builtin = builtinPromptHashes(), skill = skillFileHashes() } = {}) {
  const problems = [];
  const ext = armById(cfg, 'ext-pi');
  const sk = armById(cfg, 'skill-t3');
  const pDiff = diffHashes(ext.prompt_sha256 ?? {}, prompts);
  if (pDiff.length) problems.push(`extensions/plan-execute/prompts/ differs from the hashes pinned at ext-pi prompt_version ${ext.prompt_version} (${pDiff.join('; ')}). ${RAISE_PROMPT}`);
  const mism = promptMismatches(records, ext.prompt_version, builtin);
  if (mism.length) problems.push(`${mism.length} published ext-pi record(s) labelled prompt_version ${ext.prompt_version} ran other prompt text than the current files (${mism[0].run_id}, ...). ${RAISE_PROMPT}`);
  const maxPv = Math.max(0, ...records.filter((r) => r.arm === 'ext-pi').map((r) => r.variant?.prompt_version ?? 1));
  if (!(ext.prompt_version >= maxPv)) problems.push(`published ext-pi records carry prompt_version ${maxPv}, config/arms.json pins ${ext.prompt_version}: the pin must name the newest version.`);
  const sDiff = diffHashes(sk.skill_sha256 ?? {}, skill);
  if (sDiff.length) problems.push(`skills/plan-execute/ differs from the hashes pinned at skill-t3 skill_version ${sk.skill_version} (${sDiff.join('; ')}). ${RAISE_SKILL}`);
  const maxSv = Math.max(-1, ...records.filter((r) => r.arm === 'skill-t3' && r.skill_version != null).map((r) => r.skill_version));
  if (!(sk.skill_version >= maxSv)) problems.push(`published skill-t3 records carry skill_version ${maxSv}, config/arms.json pins ${sk.skill_version}: the pin must name the newest version.`);
  return problems;
}

/**
 * Re-pins the current files at the versions config/arms.json names. Refuses (throws) to
 * re-pin a version whose published records ran other text: raise the version first.
 * Returns the updated config.
 */
export function updateVersionPins({ cfg = readArmsFile(), records = publishedRecords(), prompts = promptFileHashes(), builtin = builtinPromptHashes(), skill = skillFileHashes() } = {}) {
  const out = structuredClone(cfg);
  const ext = armById(out, 'ext-pi');
  const sk = armById(out, 'skill-t3');
  const mism = promptMismatches(records, ext.prompt_version, builtin);
  if (mism.length) throw new Error(`published ext-pi records at prompt_version ${ext.prompt_version} ran other prompt text (${mism[0].run_id}, ...); not re-pinning. ${RAISE_PROMPT}`);
  const skillRuns = records.filter((r) => r.arm === 'skill-t3' && r.skill_version === sk.skill_version);
  if (skillRuns.length && diffHashes(sk.skill_sha256 ?? {}, skill).length) {
    throw new Error(`${skillRuns.length} published skill-t3 record(s) ran skill_version ${sk.skill_version}; not re-pinning it to other text. ${RAISE_SKILL}`);
  }
  ext.prompt_sha256 = prompts;
  sk.skill_sha256 = skill;
  return out;
}

/** Everything wrong with the stimuli manifest, as messages ([] when every fixture file matches). */
export function stimulusProblems({ pinned = readStimuliManifest(), actual = stimulusHashes() } = {}) {
  if (!pinned) return [`${relative(EVALS_ROOT, STIMULI_FILE)} is missing; record it with \`node scripts/pin-stimuli.mjs --update\`.`];
  const diff = diffHashes(pinned, actual);
  return diff.length
    ? [`fixture files differ from the stimuli the results in results/2026-11-29/ were measured on (${diff.join('; ')}). Editing a fixture's project, prompt, hidden tests, grader, setup, tool or solutions invalidates the published results: restore the files. Only for a deliberate change, with the results to be re-run, record it with \`node scripts/pin-stimuli.mjs --update\`.`]
    : [];
}
