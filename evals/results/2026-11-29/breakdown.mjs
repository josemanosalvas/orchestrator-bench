#!/usr/bin/env node
// Where the skill arm's extra cost goes, per fixture, from results.jsonl here.
//   node evals/results/2026-11-29/breakdown.mjs
//
// Means over the counted runs (not medians), so the parts add up to the total.
// "Planner beyond solo" is the planner phase's cost minus the base-cc run's
// cost. The executor's cost is split into its cache writes and everything else
// (uncached input, cache reads, output), priced with config/prices.json.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { partitionVersions } from '../../lib/render.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const prices = JSON.parse(readFileSync(join(here, '..', '..', 'config', 'prices.json'), 'utf8'));
const all = readFileSync(join(here, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const { current: records } = partitionVersions(all);
for (const r of records) {
  if (r.usage?.price_table !== prices.version) throw new Error(`${r.run_id}: priced with ${r.usage?.price_table}, table is ${prices.version}`);
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const usd = (x) => `$${x.toFixed(4)}`;
const phase = (r, p) => r.usage.by_model_phase.filter((x) => x.phase === p);
const cacheWriteCost = (row) => {
  const p = prices.models[row.price_key];
  const h1 = row.cache_write_1h ?? 0;
  return ((row.cache_write - h1) * p.cache_write_5m + h1 * p.cache_write_1h) / 1e6;
};

const lines = [
  '| Fixture | Runs | base-cc | skill-t3 | Extra | Ratio | Planner beyond solo | Executor cache writes | Executor, rest |',
  '|---|---|---|---|---|---|---|---|---|',
];
for (const fixture of ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll']) {
  const solo = records.filter((r) => r.fixture === fixture && r.arm === 'base-cc');
  const skill = records.filter((r) => r.fixture === fixture && r.arm === 'skill-t3');
  const soloCost = mean(solo.map((r) => r.usage.cost_usd_est));
  const skillCost = mean(skill.map((r) => r.usage.cost_usd_est));
  const planner = mean(skill.map((r) => phase(r, 'planner').reduce((s, x) => s + x.cost_usd_est, 0)));
  const execCw = mean(skill.map((r) => phase(r, 'executor').reduce((s, x) => s + cacheWriteCost(x), 0)));
  const execAll = mean(skill.map((r) => phase(r, 'executor').reduce((s, x) => s + x.cost_usd_est, 0)));
  lines.push(`| ${fixture} | ${solo.length} vs ${skill.length} | ${usd(soloCost)} | ${usd(skillCost)} | +${usd(skillCost - soloCost)} | ${(skillCost / soloCost).toFixed(2)}x | +${usd(planner - soloCost)} | ${usd(execCw)} | ${usd(execAll - execCw)} |`);
}
console.log(lines.join('\n'));
