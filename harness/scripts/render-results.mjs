#!/usr/bin/env node
// Render a results JSONL file as a Markdown report.
//   node harness/scripts/render-results.mjs <results.jsonl> [--arms base-cc,skill-t3,...] [--note text] [--out report.md]
// --note: one line printed under the counted versions (why they changed, with a link).
import { writeFileSync } from 'node:fs';
import { renderMarkdown } from '../lib/render.mjs';
import { readJsonl, scriptArgs } from '../lib/util.mjs';

const a = scriptArgs(process.argv.slice(2), { arms: 'value', note: 'value', out: 'value' });
if (!a._[0]) {
  console.error('usage: render-results.mjs <results.jsonl> [--arms a,b] [--note text] [--out file]');
  process.exit(64);
}
const records = readJsonl(a._[0], { strict: true }).filter((r) => r.schema === 'plan-execute-evals/result@1');
const md = renderMarkdown(records, { arms: a.arms ? a.arms.split(',') : null, note: a.note ?? null });
if (a.out) writeFileSync(a.out, md);
else process.stdout.write(md);
