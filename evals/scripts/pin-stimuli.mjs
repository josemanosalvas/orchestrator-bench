#!/usr/bin/env node
// Check or record the hashes of the benchmark stimuli the published results were measured on.
//   node scripts/pin-stimuli.mjs --check     exit 1 and name every changed, added or removed fixture file
//   node scripts/pin-stimuli.mjs --update    rewrite results/2026-11-29/stimuli.sha256 from the fixtures on disk
//
// Every file under fixtures/ counts (project, prompt, hidden tests, grader, setup hook,
// tool, solutions, fixture.json) except a fixture's DESIGN.md. Changing any of them
// invalidates the published results; --update is for a deliberate change only, with
// the results to be re-run. The manifest also works with `sha256sum -c` from evals/.
import { writeFileSync } from 'node:fs';
import { STIMULI_FILE, formatStimuliManifest, stimulusHashes, stimulusProblems } from '../lib/pins.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { check: 'bool', update: 'bool' });
if (a.check === a.update) {
  console.error('usage: pin-stimuli.mjs --check | --update');
  process.exit(64);
}
if (a.check) {
  const problems = stimulusProblems();
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
  console.log('stimuli match the manifest');
  process.exit(0);
}
const hashes = stimulusHashes();
writeFileSync(STIMULI_FILE, formatStimuliManifest(hashes));
console.log(`${Object.keys(hashes).length} fixture file(s) pinned in ${STIMULI_FILE}`);
