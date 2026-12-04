#!/usr/bin/env node
// Check or record the content pins of the benchmark's versioned inputs, in config/arms.json.
//   node scripts/pin-versions.mjs --check     exit 1 and say what changed when a pin does not hold
//   node scripts/pin-versions.mjs --update    pin the current files at the versions config/arms.json names
//
// ext-pi `prompt_sha256` pins extensions/plan-execute/prompts/** at `prompt_version`;
// skill-t3 `skill_sha256` pins skills/plan-execute/{SKILL.md,brief-template.md} at
// `skill_version`. After editing those files, raise the version first: --update refuses
// to re-pin a version that published records ran with other text.
import { writeFileSync } from 'node:fs';
import { ARMS_FILE, formatArmsFile, readArmsFile, updateVersionPins, versionPinProblems } from '../lib/pins.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { check: 'bool', update: 'bool' });
if (a.check === a.update) {
  console.error('usage: pin-versions.mjs --check | --update');
  process.exit(64);
}
if (a.check) {
  const problems = versionPinProblems();
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
  console.log('version pins hold');
  process.exit(0);
}
let cfg;
try { cfg = updateVersionPins(); } catch (e) { console.error(e.message); process.exit(1); }
writeFileSync(ARMS_FILE, formatArmsFile(cfg));
console.log(`pinned in ${ARMS_FILE}: ext-pi prompt_version ${cfg.arms.find((x) => x.id === 'ext-pi').prompt_version}, skill-t3 skill_version ${cfg.arms.find((x) => x.id === 'skill-t3').skill_version}`);
