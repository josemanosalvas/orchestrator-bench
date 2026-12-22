# Rebuild the leaderboard

```sh
npm run build:leaderboard
npm run check:leaderboard
```

The [generator](lib/leaderboard.mjs) reads [published records](../records/README.md) and writes [experiments](../experiments/README.md), the [leaderboard](../docs/leaderboard.md) and [README results](../README.md#results). The check exits on differences without writing files.

```sh
npm run build:site
npm run check:site
```

The [page generator](lib/site.mjs) writes the [results page](../site/index.html), one self-contained file with charts, from the same records and the sources in [site/](site/). It adds per-task outcomes and the cost split by role, and computes no statistic. The answer's last row comes from the [planner prompt study](#planner-prompts-against-the-planner-alone). The [pages workflow](../.github/workflows/pages.yml) publishes the committed file to [GitHub Pages](https://josemanosalvas.github.io/orchestrator-bench/).

## Statistics

[Selection](../records/SELECTION.md) determines which attempts count. A trial is one counted run. The [configuration loader](lib/configurations.mjs) checks observed models and thinking levels against arm definitions and records the source of inferred fields.

### Resolution and rank

Divide resolved runs by counted runs for the overall rate. For ranking, calculate that fraction for each task and average across tasks. These rates can differ when tasks have unequal trial counts.

The [ranking code](lib/ranking.mjs) uses the [44-task manifest](../tasks/sets/swe-rebench.json) for SWE-rebench coverage. Only full coverage qualifies for a rank. Ties share a rank. Sessions rank six vague requests separately from three scripted sessions. Within each group, identical letters denote identical partial task sets. The [17-task](../tasks/sets/swe-rebench-hard17.json) and [14-task](../tasks/sets/swe-rebench-varying14.json) subsets stay unranked because earlier outcomes determined their membership.

### Intervals

[stats.mjs](lib/stats.mjs) uses Wilson intervals when each task has one trial or every trial has the same outcome. Otherwise it samples tasks with replacement 10,000 times, keeping each task's trials together. The 2.5th and 97.5th percentiles give the 95% interval. When every paired difference is the same, resampling has no spread. The interval is then a bound: the upper Wilson limit for 0 departures in n tasks, times the largest departure possible. A pair and a single model that match on all six shared tasks give ± 39 points. Each statistic uses seed 20261208 combined with an FNV-1a hash of its label. When every task has the same number of trials, the run rate and the task average are one number, and both report the task average's interval.

### Cost and time

Mean cost per run averages `usage.cost_usd_est` at [list prices](../harness/config/prices.json). The [SWE rates](../harness/swebench/prices.json) apply per request so long inputs use the correct tier. The [December report](../records/SELECTION.md#per-table) rounded some averages before combining them. Time summaries use the median and mean of `wall_clock_ms`.

### Judge preference

Pairs and single models are compared by [rank](lib/judged.mjs), because a rank carries no scale that can differ between judges. For each shared set, take the share of valid judgements, over judges and orders, that rank the pair's patch above the baseline's. Average the sets of each task, then the tasks: the long panel judged a task once per trial, and those sets are not independent. 50% is no preference. Compare only within one [panel or round](judging/README.md).

The tables show no 0 to 10 scores. They stay in the [records](../records/README.md#judging) and in [leaderboard.json](../experiments/leaderboard.json), as the median `overall` score of each patch across judges and orders, averaged over sets. Each entry lists all judging units. The leaderboard shows the unit with the most sets. Ties favour HARD-51, the thinking screen, HARD-51 without reference, SWE-rebench, then long rounds r1 through r4, in that order.

### Pair versus single

Match each role to its [single-model baseline](../docs/guides/configurations.md) without a scout. Sessions must match on kind and scripted user. Near matches remain unscored.

Subtract the baseline from the pair on each shared task, then average the differences. Use each task's resolution rate and mean cost per run. For patch quality, use the judge preference on shared sets within each judging unit. The paired bootstrap resamples the shared tasks. See [flags](../docs/leaderboard.md#flags) for conditions that affect comparisons.

## Compare two settings

```sh
node analysis/scripts/compare-settings.mjs --a pair=fable-sonnet,setting=lean,trial=1 --b pair=fable-sonnet,setting=default docs/reports/2026-12-19-astra-lean-planner/runs-claude.csv
```

The [command](scripts/compare-settings.mjs), also `npm run compare -- <arguments>`, prints tasks solved, cost per attempt and the change in each, A against B, with a 95% interval. It reads CSV run lists and harness `results.jsonl` files, which may be mixed. A filter is `field=value` pairs on top-level fields, all of which must match; `--where` applies to both sides.

Each task weighs the same: its attempts are averaged first, so a task with more attempts on one side does not shift the comparison. Only tasks with a counted attempt on both sides enter a figure. The command lists the others and leaves them out. The intervals resample tasks as in [Intervals](#intervals).

On a results file it applies rules 1 and 2 of [selection](../records/SELECTION.md#rules-shared-by-every-table) and not rule 4, so pick trials with a filter such as `rep=1`.

## Planner prompts against the planner alone

```sh
node analysis/scripts/prompt-study.mjs
```

The [command](scripts/prompt-study.mjs) prints the tables of the [planner prompt study](../docs/reports/2026-12-19-astra-lean-planner/README.md#against-each-planner-alone): three pairs under the lean prompt, the default prompt and the Neon setup, each against its planner alone. `--json` prints every figure. Its [module](lib/prompt-study.mjs) names the run lists and the filter of each side.

Tasks solved and cost follow [Compare two settings](#compare-two-settings). Patch quality comes from a [panel that only ranks](judging/README.md): one patch per setting on the tasks that every setting of a pair solved. For two settings, a task's value is the share of its judgements, over judges and orders, that rank the first above the second. The figure is the mean over tasks, with an interval as in [Judge preference](#judge-preference). These runs are exploratory and outside the leaderboard. The [results page](../site/index.html) shows the lean prompt as one more row of its answer.
