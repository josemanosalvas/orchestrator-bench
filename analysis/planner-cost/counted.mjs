// Prints the counted pair runs of every suite (records/SELECTION.md) as JSON, for analyze.py:
// run id, suite, and the planner and executor cost the record reports.
import { SUITES, selectSuite } from '../lib/selection.mjs';

const out = [];
for (const suite of SUITES) {
  if (suite.id === 'fixtures') continue;
  for (const r of selectSuite(suite).counted) {
    const cost = Object.fromEntries((r.usage?.by_model_phase ?? []).map((p) => [p.phase, p.reported_cost_usd]));
    if (Object.keys(cost).sort().join() !== 'executor,planner') continue;
    out.push({ source: suite.id, run_id: r.run_id, planner_usd: cost.planner, executor_usd: cost.executor });
  }
}
process.stdout.write(JSON.stringify(out) + '\n');
