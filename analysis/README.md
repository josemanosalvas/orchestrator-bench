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

The [page generator](lib/site.mjs) writes the [results page](../site/index.html), one self-contained file with charts, from the same records and the sources in [site/](site/): a shell, one script and one style sheet per section in `parts/`, and embedded fonts and provider marks. It adds per-task outcomes and the means per task of cost, its split by role, and tokens: each task's runs first, then the tasks, as in [Pair versus single](#pair-versus-single). Judge scores on the page come from one judging unit per task set, the one that scored the most ranked rows. A token type that some counted run did not report in full is left empty, and so is that row's total. A pair gets the [planner-cost study's](planner-cost/README.md) reading, plan and review shares only where the study's row matches its runs. `node analysis/scripts/build-site.mjs --out <file>` writes a copy elsewhere. The [pages workflow](../.github/workflows/pages.yml) publishes the committed file to [GitHub Pages](https://josemanosalvas.github.io/orchestrator-bench/).

Head to head compares whole leaderboard rows on shared tasks. It averages resolution and cost across tasks, using only tasks priced on both sides for cost. Time is the median across all shared runs on each side. For ranked rows in one task set, the page uses the paired interval for the resolution gap. It reuses a published interval when both rows match the comparison in full. These exploratory intervals do not adjust for multiple comparisons.

## Statistics

[Selection](../records/SELECTION.md) determines which attempts count. A trial is one counted run. The [configuration loader](lib/configurations.mjs) checks observed models and thinking levels against arm definitions and records the source of inferred fields.

### Resolution and rank

Each configuration has one entry per suite, with all its counted runs. Runs of a pair whose [prompts were reworded](../records/SELECTION.md#batches-of-one-configuration) between batches share it too, flagged `prompt wording differs`. Divide resolved runs by counted runs for the overall rate. For ranking, calculate that fraction for each task and average across tasks. These rates can differ when tasks have unequal trial counts.

The [ranking code](lib/ranking.mjs) uses the [44-task manifest](../tasks/sets/swe-rebench.json) for SWE-rebench coverage. Only full coverage qualifies for a rank. Ties share a rank. A configuration that ran part of the tasks gets an [estimated rate](#estimated-rate). Sessions rank six vague requests separately from three scripted sessions. Within each group, identical letters denote identical partial task sets. The [17-task](../tasks/sets/swe-rebench-hard17.json) and [14-task](../tasks/sets/swe-rebench-varying14.json) subsets stay unranked because earlier outcomes determined their membership.

### Estimated rate

A configuration that ran at least five tasks of a task set, but not all, gets an estimated rate on the whole set and the place that rate would take among the ranked rows. Both are marked ≈. It takes no rank, and the ranks of the others stay as they are. [estimate.mjs](lib/estimate.mjs) computes it:

- The reference for a task is the mean share that the ranked rows resolved, each row counting once.
- A task the configuration ran counts with its own share.
- A task it did not run counts with the reference, moved by the configuration's mean difference from the reference on the tasks it ran. That difference is multiplied by runs / (runs + 6), so a few runs move it little. The result stays between 0% and 100%.
- The interval resamples tasks and estimates again each time, with the difference in full.

A Pi configuration that ran only on a [post-hoc subset](../records/SELECTION.md) is listed the same way in its suite's table. The suite counts none of its runs, and the rows whose results picked the subset stay out of the reference. Rows of other programs and the subsets themselves get no estimate.

The tables list rows by rate, with no estimate above the best measured row. Cost and time of an estimated row are measured on its own tasks.

To test it, each ranked row in turn was cut down to one run per task on part of the tasks, estimated from the other rows and compared with its measured rate:

| Suite | Tasks kept | Typical error, in points | Largest |
|---|---|---|---|
| SWE-rebench | the [24 changing](../tasks/sets/swe-rebench-changing24.json) | 3.3 | 9.2 |
| SWE-rebench | the 14 varying | 3.9 | 7.1 |
| SWE-rebench | the 17 hard | 4.1 | 12.0 |
| SWE-rebench | 6 to 9, as in the [effort grid](../docs/reports/2026-12-24-opus-5-6-effort-grid/README.md) | 4.8 to 5.8 | 10.8 |
| HARD-51 | 5 to 15 | 5.4 to 9.9, two to four points too low on average | 22.7 |

The typical error is the root mean square. Ranked rows are often closer to each other than that, so read the place of an estimate as a range. [estimate.test.mjs](test/estimate.test.mjs) repeats the test.

### Intervals

[stats.mjs](lib/stats.mjs) uses Wilson intervals when each task has one trial or every trial has the same outcome. Otherwise it samples tasks with replacement 10,000 times, keeping each task's trials together. The 2.5th and 97.5th percentiles give the 95% interval. When every paired difference is the same, resampling has no spread. The interval is then a bound: the upper Wilson limit for 0 departures in n tasks, times the largest departure possible. A pair and a single model that match on all six shared tasks give ± 39 points. Each statistic uses seed 20261208 combined with an FNV-1a hash of its label. When every task has the same number of trials, the run rate and the task average are one number, and both report the task average's interval.

### Cost and time

Mean cost per run averages `usage.cost_usd_est` at [list prices](../harness/config/prices.json). The [SWE rates](../harness/swebench/prices.json) apply per request so long inputs use the correct tier. Time summaries use the median and mean of `wall_clock_ms`.

### Judge preference

Pairs and single models are compared by [rank](lib/judged.mjs), because a rank carries no scale that can differ between judges. For each shared set, take the share of valid judgements, over judges and orders, that rank the pair's patch above the baseline's. Average the sets of each task, then the tasks: the long panel judged a task once per trial, and those sets are not independent. 50% is no preference. Compare only within one [panel or round](judging/README.md).

The [records](../records/README.md#judging) and [leaderboard.json](../experiments/leaderboard.json) also hold 0 to 10 scores: the median `overall` score of each patch across judges and orders, averaged over sets. Each entry lists all judging units. A panel that only ranked has no scores there. The leaderboard shows the unit with the most sets. Ties favour HARD-51, the thinking screen, HARD-51 without reference, SWE-rebench, then long rounds r1 through r4, in that order.

### Pair versus single

Compare a pair with each of its two models working by itself: the [single-model baseline](../docs/guides/configurations.md) without a scout, at the same thinking level. A pair that uses one model at one level for both roles has one baseline. Sessions must match on kind and scripted user. Near matches remain unscored. One baseline is our choice: Antigravity's Orchestrator (Neon), which has no thinking level, is compared with Gemini 4 Neon at high.

An entry can pool [several batches](../records/SELECTION.md#batches-of-one-configuration). Each comparison uses one batch per side. Judge preference is the exception: the baseline's patch may come from any batch of its configuration, since we do not hold the patches of every batch. A note on the comparison says where that happened. A plan can name an earlier baseline for each role. Otherwise a planned pair uses its own plan's baseline. An unplanned pair prefers an unplanned baseline. The JSON names the batches in `pair_batch` and `baseline_batch` when they differ from the full entry.

Subtract the baseline from the pair on each shared task, then average the differences. Use each task's resolution rate and mean cost per run. The JSON also gives the interval of the cost ratio (`ratio_ci95`), which the quadrant draws. For patch quality, use the judge preference on shared sets within each judging unit. The paired bootstrap resamples the shared tasks. See [flags](../docs/leaderboard.md#flags) for conditions that affect comparisons.

The *better model* is the one that resolved more of the tasks that the pair and both models ran. On a tie it is the one that judges prefer, then the planner's. `better_model` in the JSON marks it, and is `null` where only one of the two has runs to compare with.

### The average pair

The [headline](lib/headline.mjs) compares each pair with its better model on suites of at least 20 tasks where both sides ran every task. Each distinct pair has equal weight. Its comparisons split that weight equally. For example, Opus 5.5 → Sonnet 5.5 ran on two suites, so each comparison gets half the weight of a pair that ran on one. A [mix screen](../records/SELECTION.md#mix-screens) is left out where the same pair has planned trials. We average differences in solve rates and take the geometric mean of cost ratios.

The 95% intervals resample tasks within each suite, using the same draw for every pair. They hold the tested pairs and the choice of better model fixed. A solve-rate interval that includes zero gives an inconclusive answer.

The verdict above the average is the [closing result](../docs/reports/2026-12-29-closing-result/README.md). It is written by hand, because it also rests on patch tests, judges and a person's votes.

## Compare two settings

```sh
node analysis/scripts/compare-settings.mjs --a pair=fable-sonnet,setting=lean,trial=1 --b pair=fable-sonnet,setting=default docs/reports/2026-12-19-astra-lean-planner/runs-claude.csv
```

The [command](scripts/compare-settings.mjs), also `npm run compare -- <arguments>`, prints tasks solved, cost per attempt and the change in each, A against B, with a 95% interval. It reads CSV run lists and harness `results.jsonl` files, which may be mixed. If a CSV and a results file hold the same run, the file named first supplies it. A filter is `field=value` pairs on top-level fields, all of which must match (`source` is a published row's `provenance.source`); `--where` applies to both sides.

Each task weighs the same: its attempts are averaged first, so a task with more attempts on one side does not shift the comparison. Only tasks with a counted attempt on both sides enter a figure. The command lists the others and leaves them out. The intervals resample tasks as in [Intervals](#intervals).

On a results file it applies rules 1 and 2 of [selection](../records/SELECTION.md#rules-shared-by-every-table) and not rule 4, so pick trials with a filter such as `rep=1`.

## Screen a configuration

```sh
npm run screen -- --a arm=<screen arm> --b arm=base-pi-opus56-high <screen results.jsonl> records/swe-rebench/results.jsonl
```

The [command](scripts/screen.mjs) prints the same figures and the verdict of the [entry screen](../docs/guides/configurations.md#screen-first). It refuses runs that are not the screen's 68.

## Planner prompt study

```sh
node analysis/scripts/prompt-study.mjs
```

The [command](scripts/prompt-study.mjs) prints the tables of the [planner prompt study](../docs/reports/2026-12-19-astra-lean-planner/README.md#against-each-planner-alone): three pairs under the lean prompt, the default prompt and the Neon setup, each against its planner's model by itself. `--json` prints every figure. Its [module](lib/prompt-study.mjs) names the run lists and the filter of each side.

Tasks solved and cost follow [Compare two settings](#compare-two-settings). Patch quality comes from a [panel that only ranks](judging/README.md): one patch per setting on the tasks that every setting of a pair solved. For two settings, a task's value is the share of its judgements, over judges and orders, that rank the first above the second. The figure is the mean over tasks, with an interval as in [Judge preference](#judge-preference). The leaderboard counts only the Claude runs with the default prompt.
