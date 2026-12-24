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

The [page generator](lib/site.mjs) writes the [results page](../site/index.html), one self-contained file with charts, from the same records and the sources in [site/](site/): a shell, one script and one style sheet per section in `parts/`, and embedded fonts and provider marks. It adds per-task outcomes and the means per task of cost, its split by role, and tokens: each task's runs first, then the tasks, as in [Pair versus single](#pair-versus-single). It also prices redoing failures, as in [Cost to get a task done](#cost-to-get-a-task-done). Judge scores on the page come from one judging unit per task set, the one that scored the most ranked rows. A token type that some counted run did not report in full is left empty, and so is that row's total. A pair gets the [planner-cost study's](planner-cost/README.md) reading, plan and review shares only where the study's row matches its runs. `node analysis/scripts/build-site.mjs --out <file>` writes a copy elsewhere. The [pages workflow](../.github/workflows/pages.yml) publishes the committed file to [GitHub Pages](https://josemanosalvas.github.io/orchestrator-bench/).

## Statistics

[Selection](../records/SELECTION.md) determines which attempts count. A trial is one counted run. The [configuration loader](lib/configurations.mjs) checks observed models and thinking levels against arm definitions and records the source of inferred fields.

### Resolution and rank

Each configuration has one entry per suite, with all its counted runs. Runs of a pair whose [prompts were reworded](../records/SELECTION.md#batches-of-one-configuration) between batches share it too, flagged `prompt wording differs`. Divide resolved runs by counted runs for the overall rate. For ranking, calculate that fraction for each task and average across tasks. These rates can differ when tasks have unequal trial counts.

The [ranking code](lib/ranking.mjs) uses the [44-task manifest](../tasks/sets/swe-rebench.json) for SWE-rebench coverage. Only full coverage qualifies for a rank. Ties share a rank. Sessions rank six vague requests separately from three scripted sessions. Within each group, identical letters denote identical partial task sets. The [17-task](../tasks/sets/swe-rebench-hard17.json) and [14-task](../tasks/sets/swe-rebench-varying14.json) subsets stay unranked because earlier outcomes determined their membership.

### Intervals

[stats.mjs](lib/stats.mjs) uses Wilson intervals when each task has one trial or every trial has the same outcome. Otherwise it samples tasks with replacement 10,000 times, keeping each task's trials together. The 2.5th and 97.5th percentiles give the 95% interval. When every paired difference is the same, resampling has no spread. The interval is then a bound: the upper Wilson limit for 0 departures in n tasks, times the largest departure possible. A pair and a single model that match on all six shared tasks give ± 39 points. Each statistic uses seed 20261208 combined with an FNV-1a hash of its label. When every task has the same number of trials, the run rate and the task average are one number, and both report the task average's interval.

### Cost and time

Mean cost per run averages `usage.cost_usd_est` at [list prices](../harness/config/prices.json). The [SWE rates](../harness/swebench/prices.json) apply per request so long inputs use the correct tier. Time summaries use the median and mean of `wall_clock_ms`.

### Judge preference

Pairs and single models are compared by [rank](lib/judged.mjs), because a rank carries no scale that can differ between judges. For each shared set, take the share of valid judgements, over judges and orders, that rank the pair's patch above the baseline's. Average the sets of each task, then the tasks: the long panel judged a task once per trial, and those sets are not independent. 50% is no preference. Compare only within one [panel or round](judging/README.md).

The [records](../records/README.md#judging) and [leaderboard.json](../experiments/leaderboard.json) also hold 0 to 10 scores: the median `overall` score of each patch across judges and orders, averaged over sets. Each entry lists all judging units. The leaderboard shows the unit with the most sets. Ties favour HARD-51, the thinking screen, HARD-51 without reference, SWE-rebench, then long rounds r1 through r4, in that order.

### Pair versus single

Compare a pair with each of its two models working by itself: the [single-model baseline](../docs/guides/configurations.md) without a scout, at the same thinking level. A pair that uses one model at one level for both roles has one baseline. Sessions must match on kind and scripted user. Near matches remain unscored.

An entry can pool [several batches](../records/SELECTION.md#batches-of-one-configuration) of one configuration. A comparison uses one batch per side: one of the pair's, and the baseline from the same planned run, or for an unplanned batch the unplanned baseline. A pair with two batches has two comparisons per baseline. The notes and `pair_batch` and `baseline_batch` in the JSON name the batches, so a side's figures can differ from its entry's.

Subtract the baseline from the pair on each shared task, then average the differences. Use each task's resolution rate and mean cost per run. For patch quality, use the judge preference on shared sets within each judging unit. The paired bootstrap resamples the shared tasks. See [flags](../docs/leaderboard.md#flags) for conditions that affect comparisons.

The *better model* is the one that resolved more of the tasks that the pair and both models ran. On a tie it is the one that judges prefer, then the planner's. `better_model` in the JSON marks it, and is `null` where only one of the two has runs to compare with.

### The average pair

The [README](../README.md#results) and the results page open with an average over pairs, each against its better model. It counts pairs where both sides ran every task of a suite of at least 20 tasks. Each pair weighs the same. The figures are the mean difference in resolved tasks and the geometric mean of the cost ratios. The intervals resample the tasks of each suite, with the same draw for every pair of a suite. They do not cover pairs that did not run, or the choice of the better model. The [code](lib/headline.mjs) states a difference only when its interval excludes none.

### Cost to get a task done

An estimate, not a measurement: no such chain of runs exists. It adds to a configuration's mean cost per task the cost of redoing its failures with the strongest single model, which is the ranked one that resolved the most, then the cheapest. For each task, multiply the share of failed runs by that model's mean cost on the task, then average the tasks. That model can fail too, so the page also gives the share resolved after one redo. Only full-coverage rows of task sets with at least 20 tasks [get one](lib/redo.mjs).

## Compare two settings

```sh
node analysis/scripts/compare-settings.mjs --a pair=fable-sonnet,setting=lean,trial=1 --b pair=fable-sonnet,setting=default docs/reports/2026-12-19-astra-lean-planner/runs-claude.csv
```

The [command](scripts/compare-settings.mjs), also `npm run compare -- <arguments>`, prints tasks solved, cost per attempt and the change in each, A against B, with a 95% interval. It reads CSV run lists and harness `results.jsonl` files, which may be mixed. A filter is `field=value` pairs on top-level fields, all of which must match; `--where` applies to both sides.

Each task weighs the same: its attempts are averaged first, so a task with more attempts on one side does not shift the comparison. Only tasks with a counted attempt on both sides enter a figure. The command lists the others and leaves them out. The intervals resample tasks as in [Intervals](#intervals).

On a results file it applies rules 1 and 2 of [selection](../records/SELECTION.md#rules-shared-by-every-table) and not rule 4, so pick trials with a filter such as `rep=1`.

## Planner prompt study

```sh
node analysis/scripts/prompt-study.mjs
```

The [command](scripts/prompt-study.mjs) prints the tables of the [planner prompt study](../docs/reports/2026-12-19-astra-lean-planner/README.md#against-each-planner-alone): three pairs under the lean prompt, the default prompt and the Neon setup, each against its planner's model by itself. `--json` prints every figure. Its [module](lib/prompt-study.mjs) names the run lists and the filter of each side.

Tasks solved and cost follow [Compare two settings](#compare-two-settings). Patch quality comes from a [panel that only ranks](judging/README.md): one patch per setting on the tasks that every setting of a pair solved. For two settings, a task's value is the share of its judgements, over judges and orders, that rank the first above the second. The figure is the mean over tasks, with an interval as in [Judge preference](#judge-preference). These runs are exploratory and outside the leaderboard.
