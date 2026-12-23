#!/usr/bin/env node
// Prints the planner prompt study: each pair under each planner prompt against
// its planner alone (tasks solved, cost, judge preference), and the judge
// preference between prompts, as the Markdown tables of
// docs/reports/2026-12-19-astra-lean-planner/README.md.
//
//   node analysis/scripts/prompt-study.mjs [--json]
//
// The definitions are in analysis/README.md ("Planner prompts against the
// planner alone") and analysis/lib/prompt-study.mjs.
import { formatStudy, promptStudy } from '../lib/prompt-study.mjs';

const args = process.argv.slice(2);
if (args.some((a) => a !== '--json')) {
  console.error('usage: prompt-study.mjs [--json]');
  process.exit(64);
}
const study = promptStudy();
process.stdout.write(args.includes('--json') ? `${JSON.stringify(study, null, 2)}\n` : formatStudy(study));
