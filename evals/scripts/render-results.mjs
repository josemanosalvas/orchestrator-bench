#!/usr/bin/env node
// Render a results JSONL file as a Markdown report.
//   node scripts/render-results.mjs <results.jsonl> [--arms base-cc,skill-t3,...] [--out report.md]
import { writeFileSync } from 'node:fs';
import { renderMarkdown } from '../lib/render.mjs';
import { parseArgs, readJsonl } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2));
if (!a._[0]) {
  console.error('usage: render-results.mjs <results.jsonl> [--arms a,b] [--out file]');
  process.exit(64);
}
const records = readJsonl(a._[0]).filter((r) => r.schema === 'plan-execute-evals/result@1');
const md = renderMarkdown(records, { arms: a.arms ? a.arms.split(',') : null });
if (a.out) writeFileSync(a.out, md);
else process.stdout.write(md);
