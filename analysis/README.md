# Analysis

Run `npm run build:leaderboard` to rebuild the experiment files, [leaderboard](../docs/leaderboard.md) and [README results](../README.md#results) from the published records. `npm run check:leaderboard` reports differences without writing files. `npm test` also checks the December 7 report's headline counts.

| Module | Purpose |
|---|---|
| [selection](lib/selection.mjs) | Choose eligible runs and grades. |
| [configurations](lib/configurations.mjs) | Compare arm definitions with observed models and thinking levels. |
| [stats](lib/stats.mjs) | Calculate rates, costs and intervals. |
| [judged](lib/judged.mjs) | Aggregate [blind judgements](judging/README.md). |
| [leaderboard](lib/leaderboard.mjs) and [build script](scripts/build-leaderboard.mjs) | Render and check experiment files and tables. |

## Statistics

### Eligible runs

A trial is one counted attempt on a task (pass@1). We use the latest grade for the first real attempt under each run ID. We exclude void runs and later attempts (`rerun-after-attempt`). Each suite and experiment reports exclusions under `set_aside`. Trial counts include the minimum, median and maximum per task.

A result cannot contribute to a statistic if earlier outcomes in that statistic determined whether to run it. The [selection rules](../records/SELECTION.md#outcome-dependent-runs-what-was-checked-suite-by-suite) document the evidence by suite.

- SWE-rebench counts the first run per task (`firstRunOnly`) unless the trial count was public in advance (`PLANNED_RUNS`). All planned trials count.
- The three original configurations all missed the same 17 tasks on their first attempts. The unranked `swe-rebench-hard17` subset counts only runs after selection.
- The six-task HARD-51 screen and Fable high's subset of the 17 carry the `post-hoc task set` flag. The configurations used to select those tasks did not rerun them, so we omit comparisons against them.

### Configuration

Each runner combines `harness/config/arms.json` with its suite's arms file. Pi uses the arm's thinking levels or shared defaults. T3 uses the target's levels. We check the definitions against Pi loop segments and usage rows, flag mismatches and list sources for `inferred` fields. Session configurations also specify the session kind and scripted user.

**Resolved rate.**
- *Over runs*: resolved runs divided by counted runs, the figure the reports give.
- *Over tasks*: the mean over tasks of each task's resolved share. It weights tasks equally, and it differs from the run rate when tasks have different numbers of runs (flagged `unequal trials`). Ranked rows are ranked by it.
- *95% interval*: Wilson when every task has exactly one run; otherwise a percentile bootstrap that resamples tasks with replacement, so that the trials of one task stay together. If every run resolved, or none did, the bootstrap has no spread and the interval is Wilson over tasks (one observation per task).
- *Bootstrap*: 10,000 resamples, a fixed seed (20261208, combined with an FNV-1a hash of a label naming the quantity, so adding a quantity changes no other), percentile limits at 2.5% and 97.5%.

### Cost and time

Mean cost per run averages `usage.cost_usd_est` across counted runs. Entries list the price tables and number of runs with assumed prices. The December 7 report averaged repetition means rounded to cents for HARD-51 and Fable. Only the regression test uses `reportRoundedCost` to reproduce that calculation.

Wall time uses the median and mean of `wall_clock_ms`.

### ProgramBench score

The score averages the fraction of hidden tests passed. A solution must pass every test to count as resolved.

### Judged quality

Within each set, take the median `overall` score for a run across valid judges and candidate orders. Average those medians across sets. Each judging unit uses its own judges and rubric. A unit is one panel or one round of the long-task panel.

Entries list every unit. The leaderboard shows the unit with the most sets. Ties follow this order: HARD-51, thinking screen, HARD-51 without reference, SWE-rebench, then long rounds r1 through r4.

This follows the HARD-51 method. Earlier reports averaged scores within sets for SWE-rebench and the thinking screen. They averaged all judgements for long tasks.

### Coverage and ranking

Coverage counts tasks with at least one eligible run. Full coverage qualifies a configuration for ranking by mean task resolution rate. Ties share a rank.

- HARD-51 uses `tasks/sets/hard-51.json`. SWE-rebench uses all 44 tasks in the records.
- Sessions rank six vague requests separately from three scripted sessions. Different scripted users can share a ranking.
- Partial results sort by task count, then name. Within a group, matching letters identify identical task sets.

`leaderboard.json` and each entry's `metadata.yaml` report `ranked`, `rank` (null if unranked), `coverage` and `task_set`.

### Pair versus single

Compare each model alone at its original thinking level in the [matching scaffold](../docs/guides/configurations.md). Require the same suite, session kind and user, with no scout. Missing baselines list unused alternatives.

Subtract the single-model result from the pair result. For resolution and cost, calculate each task's resolution rate and mean cost per run, then average differences across shared tasks. For judged quality, average differences in set medians within each unit. Show the unit with the most shared sets first.

The paired bootstrap resamples shared tasks or judged sets. The table marks 95% intervals that exclude zero. An interval of `[0, 0]` indicates equal observed results on every shared task.

Within each suite, full coverage on both sides comes first, followed by full coverage for the pair only, then partial pairs. Notes identify differences in run conditions. See the [flag definitions](../docs/leaderboard.md#flags) for thresholds and missing data.
