# Opus 5.6 planning for Sonnet 5.6 on SWE-rebench

Neither pair solved clearly more or fewer of the 44 tasks than Opus 5.6 alone. With Sonnet 5.6 at medium the pair cost 16% less. With Sonnet at high it cost about the same.

leothiemard made the runs.

| Configuration | Resolved | USD per run | Timeouts |
|---|---:|---:|---:|
| Opus 5.6 high → Sonnet 5.6 high | 140/220 (63.6%) | $0.574 | 3 |
| Opus 5.6 high | 134/220 (60.9%) | $0.554 | 5 |
| Opus 5.6 high → Sonnet 5.6 medium | 133/220 (60.5%) | $0.468 | 4 |
| Sonnet 5.6 high | 131/220 (59.5%) | $0.340 | 11 |
| Sonnet 5.6 medium | 130/220 (59.1%) | $0.206 | 2 |

Differences with 95% intervals over tasks:

| Configuration | Against | Tasks solved, points | Cost per run |
|---|---|---:|---:|
| Opus → Sonnet medium (main comparison) | Opus alone | −0.5 [−2.7, +1.8] | −16% [−22, −8] |
| Opus → Sonnet high (main comparison) | Opus alone | +2.7 [−0.5, +6.8] | +4% [−4, +11] |
| Opus → Sonnet medium | Sonnet medium alone | +1.4 [−0.9, +4.1] | +127% [+105, +150] |
| Opus → Sonnet high | Sonnet high alone | +4.1 [+0.5, +8.2] | +69% [+55, +84] |
| Opus → Sonnet high | Opus → Sonnet medium | +3.2 [+0.9, +6.4] | +23% [+15, +31] |

[Issue #30](https://github.com/josemanosalvas/orchestrator-bench/issues/30) fixed the runs and these comparisons, the first two as the main ones. The last two intervals exclude zero, but they are secondary, not corrected for the number of comparisons, and rest on few tasks. To repeat a row:

```sh
npm run compare -- --a arm=ext-pi-opus56-high-sonnet56-medium --b arm=base-pi-opus56-high-r2 records/swe-rebench/results.jsonl
```

## Sonnet alone

Sonnet 5.6 at medium, by itself, solved about as many tasks as Opus alone for 63% less: −1.8 points [−4.5, +0.9]. At high it cost 39% less: −1.4 points [−3.6, +0.9]. The plan did not list these two comparisons.

The 44 tasks are too few to call them equal. In [exploratory runs on 157 tasks](../2026-12-24-fable-opus-sonnet-157-tasks/README.md), which include these 44, Sonnet at medium solved 5.8 points fewer than Opus alone [−9.4, −2.5].

## Runs

All 1,100 runs were made on machine C on December 22 to 25, 2026, with extension `c8260c5` and Pi 1.7.0. No score was compared before the last run ended.

- **Fifth configuration.** Opus alone was added to the plan after 190 runs of the others had started, before any score was read. For trial 1 and part of trial 2 it ran hours after the others.
- **Six repeated runs.** A memory shortage stalled six runs of trial 3 until they timed out. They were [set aside and repeated](../../../records/SELECTION.md#issue-30-machine-stall) before any score was read. With the original six, the main comparisons are 0.0 and +3.2 points, and no conclusion changes.

## Limits

- **Few tasks.** 44 tasks cannot show a difference of two or three points.
- **Lost work at the time limit.** Six of the eight timeouts that failed were cut off while the model had put its changes aside with `git stash`, so the graded patch lacks some or all of them.
- **No run times.** The load on the machine changed between trials.
- **Public fixes.** All 44 fixes were public before the models' training cutoffs.
