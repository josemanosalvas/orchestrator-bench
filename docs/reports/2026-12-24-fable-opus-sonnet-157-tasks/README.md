# Fable 5.2 and Opus 5.6 planning for Sonnet 5.6 and Haiku 5.5 on 157 SWE-rebench tasks

Opus 5.6 planning for Haiku 5.5 solved more tasks than Opus 5.6 alone and cost a third less, in one trial per task. The other three pairs solved about as many as their planner alone.

leothiemard made the runs and first reported them in [issue #49](https://github.com/josemanosalvas/orchestrator-bench/issues/49). **They are exploratory:** no plan was posted before they started, and later passes were chosen after earlier results had been read. They stay off the leaderboard and out of the [published records](../../../records/README.md).

| Configuration | Trials | Resolved | USD per run |
|---|---:|---:|---:|
| Opus 5.6 high → Haiku 5.5 medium | 1 | 64.7% [57.1, 71.8] | $0.31 |
| Opus 5.6 high → Sonnet 5.6 medium | 3 | 62.0% [54.8, 69.2] | $0.43 |
| Opus 5.6 high | 3 | 60.3% [52.9, 67.7] | $0.46 |
| Fable 5.2 medium → Sonnet 5.6 medium | 3 | 60.1% [52.7, 67.3] | $0.45 |
| Fable 5.2 medium → Haiku 5.5 medium | 1 | 59.2% [51.6, 66.9] | $0.37 |
| Fable 5.2 medium | 3 | 58.4% [51.2, 65.6] | $0.42 |
| Sonnet 5.6 medium | 3 | 54.5% [47.1, 61.7] | $0.18 |
| Haiku 5.5 medium | 1 | 43.9% [36.3, 51.6] | $0.01 |

Differences on the same tasks, with 95% intervals over tasks:

| Configuration | Against | Tasks solved, points | Cost per run |
|---|---|---:|---:|
| Opus → Haiku | Opus alone | +4.7 [+1.5, +8.3] | −32% [−39, −25] |
| Opus → Sonnet | Opus alone | +1.7 [−0.8, +4.5] | −8% [−12, −3] |
| Fable → Haiku | Fable alone | +0.8 [−2.5, +4.0] | −12% [−20, −4] |
| Fable → Sonnet | Fable alone | +1.7 [−1.3, +4.7] | +7% [−1, +15] |
| Sonnet alone | Opus alone | −5.8 [−9.4, −2.5] | −62% [−63, −60] |

The Opus → Haiku result is one of many comparisons. [Issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) tests it with a plan posted in advance, on the 44 leaderboard tasks.

## Runs

The 157 tasks are the 44 of the leaderboard and 113 from October 2025 to March 2026 whose real fix adds 20 or more lines. The runs were made on December 23 and 24, 2026 on ten rented machines, with Pi 1.7.0 and extension `c8260c5`. The list prices put them at about $1,014.

Five of the 2,826 planned runs are missing, because the test of `pyjanitor-1593` draws random input and failed on the real fix. One Opus → Haiku run is void: it listed the folder that holds the other runs.

## Limits

- **One trial with Haiku.** In the other configurations, about one task in ten changed its outcome between trials.
- **Lost work at the time limit.** Six failed runs were cut off while the model had put its changes aside with `git stash`.
- **Public fixes.** All 157 fixes were public before the models' training cutoffs.

Issue #49 has the remaining details.

## Data

[results.jsonl](results.jsonl) holds the 2,821 [records](../../../records/README.md#schemas-and-fields), and [arms.json](arms.json) the eight configurations. The records are those of the issue without `runner.prompt.sections.cwd`, which the published records leave out too. To repeat a row:

```sh
npm run compare -- --a arm=ext-pi-opus56-high-haiku55-medium-b2 --b arm=base-pi-opus56-high-b1 docs/reports/2026-12-24-fable-opus-sonnet-157-tasks/results.jsonl
```
