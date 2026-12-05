// What the published results measured is pinned by content: the fixture stimuli
// (results/2026-11-29/stimuli.sha256) and the versioned runtime text, the Pi
// extension's prompts (ext-pi `prompt_version`) and the skill (skill-t3
// `skill_version`), in config/arms.json. Editing any of them without the
// deliberate step fails here, with the command that records the change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { EVALS_ROOT } from '../lib/paths.mjs';
import { builtinPromptHashes, publishedRecords, readArmsFile, stimulusHashes, stimulusProblems, updateVersionPins, versionPinProblems } from '../lib/pins.mjs';

test('stimuli: every fixture file matches the manifest the published results were measured on', () => {
  const problems = stimulusProblems();
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('stimuli: a changed, added or removed fixture file is named', () => {
  const actual = stimulusHashes();
  assert.ok(Object.keys(actual).some((k) => k.endsWith('/prompt.md')) && Object.keys(actual).some((k) => k.includes('/hidden/')));
  const k = Object.keys(actual).find((x) => x.endsWith('bytefmt/prompt.md'));
  const pinned = { ...actual, [k]: '0'.repeat(64), 'fixtures/gone.txt': '1'.repeat(64) };
  const extra = { ...actual, 'fixtures/new.txt': '2'.repeat(64) };
  const [msg] = stimulusProblems({ pinned, actual: extra });
  assert.match(msg, /changed: fixtures\/bytefmt\/prompt\.md/);
  assert.match(msg, /removed: fixtures\/gone\.txt/);
  assert.match(msg, /added: fixtures\/new\.txt/);
  assert.match(msg, /invalidates the published results/);
  assert.match(msg, /node scripts\/pin-stimuli\.mjs --update/);
});

test('versions: the prompt and skill files match the hashes pinned next to prompt_version and skill_version', () => {
  const problems = versionPinProblems();
  assert.deepEqual(problems, [], problems.join('\n'));
});

/**
 * The published ext-pi records at the pinned prompt_version against the current prompt text.
 * A pin newer than every measured version (a bump before new runs) has no records yet.
 */
function extPiRecordCheck({ cfg = readArmsFile(), records = publishedRecords(), builtin = builtinPromptHashes() } = {}) {
  const v = cfg.arms.find((a) => a.id === 'ext-pi').prompt_version;
  const ext = records.filter((r) => r.arm === 'ext-pi');
  const latest = Math.max(0, ...ext.map((r) => r.variant?.prompt_version ?? 1));
  const runs = ext.filter((r) => r.variant?.prompt_version === v);
  const problems = [];
  if (!runs.length && !(v > latest)) problems.push(`no published ext-pi runs at prompt_version ${v}, and it is not newer than the last measured version ${latest}`);
  for (const r of runs) {
    if (r.variant.planner_prompt.sha256 !== builtin.planner[r.variant.bash_guard]) problems.push(`${r.run_id}: planner prompt`);
    if (r.variant.executor_prompt.sha256 !== builtin.executor) problems.push(`${r.run_id}: executor prompt`);
  }
  return { checked: runs.length, problems };
}

test('versions: the ext-pi records at the pinned prompt_version ran the current prompt text', () => {
  const { problems } = extPiRecordCheck();
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('versions: a prompt_version raised past the last measured one needs no records yet; records that exist are still checked', () => {
  const cfg = structuredClone(readArmsFile());
  const ext = cfg.arms.find((a) => a.id === 'ext-pi');
  const records = publishedRecords();
  const latest = Math.max(...records.filter((r) => r.arm === 'ext-pi').map((r) => r.variant?.prompt_version ?? 1));
  const builtin = { planner: { allowlist: 'a'.repeat(64), off: 'b'.repeat(64) }, executor: 'c'.repeat(64) };
  ext.prompt_version = latest + 1;
  assert.deepEqual(extPiRecordCheck({ cfg, records, builtin }), { checked: 0, problems: [] }, 'bumped, edited text, no runs yet');
  const current = structuredClone(records.find((r) => r.arm === 'ext-pi' && r.variant?.prompt_version === latest));
  current.variant.prompt_version = latest + 1;
  current.variant.planner_prompt.sha256 = '0'.repeat(64);
  const r = extPiRecordCheck({ cfg, records: [...records, current], builtin });
  assert.equal(r.checked, 1);
  assert.match(r.problems.join('\n'), new RegExp(`${current.run_id}: planner prompt`));
  ext.prompt_version = latest;
  assert.ok(extPiRecordCheck({ cfg, records, builtin }).problems.length > 0, 'at the measured version the records are checked against the text');
});

test('versions: an edited prompt or skill without a raised version fails and says to bump it; re-pinning a run version is refused', () => {
  // Synthetic files, pins and records, so this holds whatever the real files and published records say.
  const records = [
    { run_id: 'ext-v1', arm: 'ext-pi', variant: { prompt_version: 1, reported: true, bash_guard: 'allowlist', planner_prompt: { sha256: '7'.repeat(64) }, executor_prompt: { sha256: '7'.repeat(64) } } },
    { run_id: 'ext-v2', arm: 'ext-pi', variant: { prompt_version: 2, reported: true, bash_guard: 'allowlist', planner_prompt: { sha256: '8'.repeat(64) }, executor_prompt: { sha256: '8'.repeat(64) } } },
    { run_id: 'skill-v1', arm: 'skill-t3', skill_version: 1 },
  ];
  const prompts = { 'planner.md': 'a'.repeat(64), 'executor.md': 'b'.repeat(64) };
  const builtin = { planner: { allowlist: 'c'.repeat(64) }, executor: 'd'.repeat(64) };
  const skill = { 'SKILL.md': 'e'.repeat(64), 'brief-template.md': 'f'.repeat(64) };
  const cfg = structuredClone(readArmsFile());
  const ext = cfg.arms.find((a) => a.id === 'ext-pi');
  const sk = cfg.arms.find((a) => a.id === 'skill-t3');
  Object.assign(ext, { prompt_version: 3, prompt_sha256: prompts });
  Object.assign(sk, { skill_version: 2, skill_sha256: skill });
  const opts = { cfg, records, prompts, builtin, skill };
  assert.deepEqual(versionPinProblems(opts), [], 'a version no published run carries can be pinned to any text');
  const edited = { ...opts, prompts: { ...prompts, 'planner.md': '0'.repeat(64) }, skill: { ...skill, 'SKILL.md': '1'.repeat(64) } };
  const problems = versionPinProblems(edited);
  assert.equal(problems.length, 2, problems.join('\n'));
  assert.match(problems[0], /changed: planner\.md.*raise `prompt_version`.*pin-versions\.mjs --update/);
  assert.match(problems[1], /changed: SKILL\.md.*raise `skill_version`.*pin-versions\.mjs --update/);
  // At prompt_version 2 the published runs carry other prompt hashes: an error, and no re-pin.
  const at2 = structuredClone(cfg);
  at2.arms.find((a) => a.id === 'ext-pi').prompt_version = 2;
  assert.match(versionPinProblems({ ...opts, cfg: at2 }).join('\n'), /published ext-pi record\(s\) labelled prompt_version 2 ran other prompt text.*raise `prompt_version`/);
  assert.throws(() => updateVersionPins({ ...opts, cfg: at2 }), /not re-pinning.*raise `prompt_version`/);
  // skill_version 1 has published runs: its text cannot be re-pinned.
  const at1 = structuredClone(cfg);
  at1.arms.find((a) => a.id === 'skill-t3').skill_version = 1;
  assert.throws(() => updateVersionPins({ ...edited, cfg: at1 }), /published skill-t3 record\(s\) ran skill_version 1.*raise `skill_version`/);
  // A version with no runs is re-pinned to the edited text.
  assert.deepEqual(versionPinProblems({ ...edited, cfg: updateVersionPins(edited) }), []);
  // A pin older than the published records is wrong too.
  const low = structuredClone(cfg);
  low.arms.find((a) => a.id === 'skill-t3').skill_version = 0;
  assert.match(versionPinProblems({ ...opts, cfg: low }).join('\n'), /carry skill_version 1, config\/arms\.json pins 0/);
});

test('pin scripts: --check passes on the committed pins; no mode is a usage error', () => {
  for (const s of ['pin-commands.mjs', 'pin-stimuli.mjs', 'pin-versions.mjs']) {
    const ok = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s), '--check'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, `${s}: ${ok.stderr}`);
    const usage = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s)], { encoding: 'utf8' });
    assert.equal(usage.status, 64);
  }
});
