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

test('stimuli: a changed, added or removed fixture file is named; DESIGN.md is not a stimulus', () => {
  const actual = stimulusHashes();
  assert.ok(Object.keys(actual).some((k) => k.endsWith('/prompt.md')) && Object.keys(actual).some((k) => k.includes('/hidden/')));
  assert.ok(!Object.keys(actual).some((k) => k.endsWith('/DESIGN.md')), 'design notes are docs, not stimuli');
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

test('versions: the counted ext-pi records ran the prompt text pinned at their prompt_version', () => {
  const cfg = readArmsFile();
  const v = cfg.arms.find((a) => a.id === 'ext-pi').prompt_version;
  const b = builtinPromptHashes();
  const runs = publishedRecords().filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version === v);
  assert.ok(runs.length > 0, `published ext-pi runs at prompt_version ${v}`);
  for (const r of runs) {
    assert.equal(r.variant.planner_prompt.sha256, b.planner[r.variant.bash_guard], r.run_id);
    assert.equal(r.variant.executor_prompt.sha256, b.executor, r.run_id);
  }
});

test('versions: an edited prompt or skill without a raised version fails and says to bump it; re-pinning a run version is refused', () => {
  // Synthetic files and pins, so this holds whatever the real files say.
  const records = publishedRecords();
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
  for (const s of ['pin-stimuli.mjs', 'pin-versions.mjs']) {
    const ok = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s), '--check'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, `${s}: ${ok.stderr}`);
    const usage = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s)], { encoding: 'utf8' });
    assert.equal(usage.status, 64);
  }
});
