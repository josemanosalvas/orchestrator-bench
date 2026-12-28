# Opus 5.6 planning for Haiku 5.5 on SWE-rebench

Opus 5.6 planning for Haiku 5.5 cost 41% less than Opus 5.6 alone. Whether it solves more of the 44 tasks is unclear. About as many of its patches hold up under closer testing. Blind judges clearly preferred the patches of Opus alone.

| Configuration | Resolved | USD per run | Timeouts |
|---|---:|---:|---:|
| Opus 5.6 high → Haiku 5.5 medium | 139/219 (63.5%) | $0.330 | 0 |
| Opus 5.6 high | 134/220 (60.9%) | $0.564 | 6 |
| Haiku 5.5 medium | 115/220 (52.3%) | $0.012 | 0 |

The pair against each model alone, with 95% intervals over tasks:

| Against | Tasks solved, points | Cost per run |
|---|---:|---:|
| Opus 5.6 high (main comparison) | +2.7 [−1.8, +8.2] | −41% [−48, −33] |
| Haiku 5.5 medium | +11.4 [+0.9, +21.8] | 28 times as much [23, 36] |

[Issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) fixed the runs and the comparisons. To repeat the main one:

```sh
npm run compare -- --a arm=ext-pi-opus56-high-haiku55-medium --b arm=base-pi-opus56-high records/swe-rebench/results.jsonl
```

The pair and Opus alone solved 39 of the 44 tasks equally often. The other five:

| Task | Pair | Opus 5.6 | Haiku 5.5 |
|---|---:|---:|---:|
| `dbt-databricks-1428` | 4/5 | 0/5 | 0/5 |
| `hermes-webui-2056` | 3/5 | 0/5 | 0/5 |
| `fromager-1124` | 2/5 | 0/5 | 2/5 |
| `pygeoapi-2338` | 4/5 | 5/5 | 2/5 |
| `smolvm-172` | 0/5 | 2/5 | 0/5 |

Opus's part of an average run of the pair cost $0.29 and Haiku's $0.04.

## Patch quality

Two judges compared one patch of the pair with one of Opus alone on each of the 28 tasks both solved, without knowing which was which. 50% would be no preference.

| Judge | Pair preferred | Tasks: pair ahead, even, Opus ahead |
|---|---:|---:|
| Both | **18% [9, 29]** | 2, 4, 22 |
| Astra 6.3 high | 27% [12, 41] | 5, 5, 18 |
| Opus 5.6 high | 9% [0, 20] | 2, 1, 25 |

The usual reason was that the pair fixed the reported case and missed neighbouring ones. The [tests below](#do-the-patches-hold-up) run the code instead. Opus 5.6 may favour its own patches, but Astra preferred those of Opus alone too.

Each patch is from the first trial both solved, or each side's first solved trial on the two tasks where they share none. Every pair of patches was judged in both orders. All 112 judgements are valid; two replies were unreadable and asked for again. We chose the tasks, patches and judges before judging, after the results above were known. See the [method](../../../analysis/judging/README.md) and [records](../../../records/README.md#judging).

## Do the patches hold up?

Passing a task's tests does not make a patch good enough to merge. On December 26 we looked for faults those tests miss. A patch is **good enough** if it passes every added test that the maintainers' own fix passes. Runs that did not solve the task count as failures.

| | Pair | Opus 5.6 alone | Difference, points |
|---|---:|---:|---:|
| Solved | 139/219 | 134/220 | +2.7 [−1.8, +8.2] |
| **Good enough** | **97/219** | **93/220** | **+1.8 [−3.6, +8.2]** |
| Also passes the tests the maintainers' fix fails | 39/219 | 45/220 | −2.7 [−9.5, +3.6] |
| USD per good-enough patch | $0.75 | $1.33 | |

Our rule, set before the tests were written, was that the pair may be at most five points worse, over the whole interval. It passes narrowly: with only the tests both models called required, the interval starts at −5.5.

1. Opus and Astra 6.3 each tried to break one patch per side on every task that side solved: 60 patches, one session per model and patch, with equal limits. They did not know who wrote a patch. **Corrected on December 28:** we asked for Opus 5.6, but a safety filter refused the task and Claude Code switched to Opus 5.5 in 54 of the 60 sessions: 29 of 31 on patches of the pair, 25 of 29 on those of Opus alone.
2. The other model judged whether each test was fair, without seeing the patch. 165 tests counted, 149 of them from Astra. The maintainers' fix passes 53.
3. Every counted test ran on all 273 solving patches. A failure counts if it repeats and neither model, shown the failure, calls the test unfair.

A first round failed. The same models wrote tests from the task alone, and 547 counted. These flagged two patches, and none of 20 with faults we already knew. The second round caught 19 of the 20. The table uses both.

Only the difference between the sides means something: the harder one looks, the fewer patches pass.

**Readability and fit.** Told to ignore correctness, the same two judges preferred the pair's patch in 31% [17, 46] of 112 judgements, on the patches ranked above.

The [run list](fix-quality.csv) and the [judgements](readability.csv) are here. The tests stay private because they quote upstream code. To repeat the main comparison:

```sh
npm run compare -- --a arm=ext-pi-opus56-high-haiku55-medium --b arm=base-pi-opus56-high docs/reports/2026-12-25-opus-haiku-5-5/fix-quality.csv
```

In that list, `resolved` means good enough.

## Runs

All 440 runs were made on machine A on December 24 and 25, 2026, with extension `37b14ef` and Pi 1.7.0, in [this order](order.tsv). None was repeated. No score was read before the last run ended.

One run of the pair is void: on `toqito-1538`, trial 5, the executor read evaluation files. Counted as a failure, it lowers the main comparison to +2.3 points.

## Limits

- **A pair chosen by earlier runs.** It did best in [one trial on 157 tasks](../2026-12-24-fable-opus-sonnet-157-tasks/README.md), these 44 included. Pairs picked that way tend to score lower when run again. None of those runs count here.
- **Different days.** Opus alone ran on December 21 and 22, on the same machine.
- **Few tasks.** 44 tasks cannot show a difference of two or three points.
- **Public fixes.** All 44 fixes were public before the models' training cutoffs.
