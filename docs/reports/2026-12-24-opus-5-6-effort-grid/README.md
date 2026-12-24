# Reasoning effort in Opus 5.6 pairs: stopped early

This run was stopped at 328 of 1,760 planned runs. On the six tasks that every configuration ran, more reasoning on either side cost more and took longer. Six tasks are too few to say whether it solved more.

The plan crossed four reasoning levels (low, medium, high, xhigh) on the planner and on the executor, for Opus 5.6 planning for Sonnet 5.6 and for Opus 5.6, plus each model alone at each level: 40 configurations.

## Cost

USD per run, mean over the six tasks. Rows are the planner's level, columns the executor's.

| Opus → Sonnet | low | medium | high | xhigh |
|---|---:|---:|---:|---:|
| **low** | $0.43 | $0.38 | $0.60 | $1.00 |
| **medium** | $0.55 | $0.50 | $0.81 | $0.71 |
| **high** | $0.58 | $0.71 | $0.75 | $1.23 |
| **xhigh** | $0.63 | $0.58 | $0.86 | $1.38 |

| Opus → Opus | low | medium | high | xhigh |
|---|---:|---:|---:|---:|
| **low** | $0.50 | $0.58 | $0.63 | $0.81 |
| **medium** | $0.57 | $0.64 | $0.62 | $0.88 |
| **high** | $0.64 | $0.79 | $0.87 | $1.15 |
| **xhigh** | $0.84 | $0.77 | $1.12 | $1.16 |

| Alone | low | medium | high | xhigh |
|---|---:|---:|---:|---:|
| Opus 5.6 | $0.48 | $0.47 | $0.57 | $1.17 |
| Sonnet 5.6 | $0.21 | $0.27 | $0.48 | $0.73 |

Raising one side from low to xhigh, averaged over the other side's four levels, with 95% intervals over the six tasks:

| Pair | Side raised | USD per run | Minutes per run |
|---|---|---:|---:|
| Opus → Sonnet | planner | +0.26 [+0.13, +0.38] | +4.6 [+1.9, +8.3] |
| Opus → Sonnet | executor | +0.53 [+0.27, +0.85] | +3.6 [+1.2, +7.2] |
| Opus → Opus | planner | +0.34 [+0.21, +0.47] | +4.3 [+2.3, +6.3] |
| Opus → Opus | executor | +0.36 [+0.21, +0.56] | +4.0 [+1.4, +6.7] |

## Tasks solved

Four of the six tasks gave the same result for all 40 configurations: three always solved, one never. The other two were solved by 10 and by 4 of the 40. Every configuration solved 3, 4 or 5 of the six, which separates none of them.

## Runs

[Issue #34](https://github.com/josemanosalvas/orchestrator-bench/issues/34) fixed the configurations, the tasks and [the order](order.tsv) before the first run. Three changes were posted there:

- The plan was cut from two trials to one before any score was read.
- One interim read of the scores was made, at 311 runs.
- After that read the run was stopped, for time and cost. This departs from the plan.

All 328 finished runs are [published](../../../records/swe-rebench/results.jsonl) and none is void. The [leaderboard](../../leaderboard.md) lists the configurations as partial coverage, without a rank. The eight runs of Opus 5.6 at high alone join that configuration's ranked entry.

## Limits

- **Six tasks, one run each.** The intervals rest on six tasks and would move with more.
- **Stopped after a look at the scores.** The cost figures do not depend on that; any reading of tasks solved would.
- **Two long tasks dominate.** 27 runs reached the 50-minute limit, all on two tasks, of which one is among the six.
- **List prices.** The runs used a subscription sign-in. Costs are what the tokens would cost at list prices.
- **Three further tasks** have 23 to 36 of the 40 configurations and are not used here.
