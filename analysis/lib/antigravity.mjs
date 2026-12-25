// The Antigravity runs on the 14 SWE-rebench tasks whose outcome varied, for a table of their own on the results page
// and in docs/leaderboard.md. The leaderboard ranks Pi runs only (records/SELECTION.md, rule 5), so this table has no
// ranks and is never merged with a suite.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { chooseRows, programOf, readRows, REBENCH_VARYING14, taskOf } from './selection.mjs';
import { mean, median, round } from './stats.mjs';

export const ANTIGRAVITY = {
  title: 'Antigravity',
  records: 'records/swe-rebench/results.jsonl',
  tasksFile: REBENCH_VARYING14.tasksFile,
  note: 'One run per task on 14 SWE-rebench tasks chosen because earlier results varied. Not ranked, and not comparable with the Pi runs. Costs are estimates.',
  reports: [
    { title: 'Medium against high thinking', path: 'docs/reports/2026-12-25-neon-medium/README.md' },
    { title: 'Orchestrator against Neon alone', path: 'docs/reports/2026-12-25-antigravity-orchestrator/README.md' },
  ],
  configurations: [
    { arm: 'ref-agy-neon-medium', name: 'Gemini 4 Neon', thinking: 'medium' },
    { arm: 'ref-agy-neon', name: 'Gemini 4 Neon', thinking: 'high' },
    { arm: 'ref-agy-high', name: 'Orchestrator (Neon)', thinking: 'high' },
  ],
};

/** The table as data. Throws when the records hold an arm it does not name, or not exactly one counted run per task. */
export function antigravityTable(rows = readRows(ANTIGRAVITY.records)) {
  const { configurations, tasksFile, ...rest } = ANTIGRAVITY;
  const tasks = JSON.parse(readFileSync(join(BENCH_ROOT, tasksFile), 'utf8')).tasks;
  const counted = chooseRows(rows.filter((r) => programOf(r) === 'antigravity')).chosen.filter((r) => r.void == null);
  const unnamed = counted.find((r) => !configurations.some((c) => c.arm === r.arm));
  if (unnamed) throw new Error(`Antigravity table: no name for arm ${unnamed.arm}`);
  return {
    ...rest,
    tasks: tasks.length,
    entries: configurations.map((c) => {
      const mine = counted.filter((r) => r.arm === c.arm);
      if (mine.map(taskOf).sort().join() !== [...tasks].sort().join())
        throw new Error(`Antigravity table: ${c.arm} needs one counted run on each of the ${tasks.length} tasks`);
      return {
        ...c,
        resolved_runs: mine.filter((r) => r.resolved).length,
        mean_cost_usd: round(mean(mine.map((r) => r.usage.cost_usd_est))),
        median_wall_clock_s: round(median(mine.map((r) => r.wall_clock_ms)) / 1000, 1),
      };
    }),
  };
}
