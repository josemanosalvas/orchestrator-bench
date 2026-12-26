# Confirmation: Opus 5.6 planning for Haiku 5.5 on 141 new tasks

**Confirmed by the rule posted before the runs, at the edge of its first limit.** The pair cost 29% less than Opus 5.6 alone and solved 1.8 percentage points fewer runs. At about the price of Sonnet 5.6 alone it solved 8.5 points more. Blind judges preferred the patches of both single models.

| Configuration | Solved | USD per run | Timeouts |
|---|---:|---:|---:|
| Opus 5.6 high → Haiku 5.5 medium | 146/282 (51.8%) | $0.247 | 1 |
| Opus 5.6 high | 151/282 (53.5%) | $0.348 | 1 |
| Sonnet 5.6 high | 122/282 (43.3%) | $0.232 | 3 |

## Decision

[Issue #119](https://github.com/josemanosalvas/orchestrator-bench/issues/119) fixed three conditions. Brackets are 95% intervals over tasks.

| Condition | Result | Met |
|---|---:|---|
| Solve rate against Opus alone: interval above −5 points | −1.8 [−4.96, +1.1] | yes, narrowly |
| Cost against Opus alone: interval below −20% | −29% [−35, −23] | yes |
| Solve rate against Sonnet alone: interval above 0 | +8.5 [+2.8, +14.5] | yes |

- **The first condition nearly failed.** One more lost run of the pair would have broken it. The lower end is −4.96 in the exact calculation; `npm run compare`, which draws samples, prints −4.6.
- **The gain seen before did not repeat.** On the [44 tasks](../2026-12-25-opus-haiku-5-5/README.md) the pair was 2.7 points ahead of Opus alone, and 4.7 on the [157 tasks](../2026-12-24-fable-opus-sonnet-157-tasks) it was picked from. There is no sign here that it solves more.
- The pair and Opus alone solved 128 of the 141 tasks equally often. Opus was ahead on nine and the pair on four.
- Opus's planning made up 93% of the pair's cost.

## Patch quality

Opus 5.6 and Astra 6.3, both at high effort, compared two patches of a task without knowing who wrote them. 50% would be no preference. The plan reports this beside the decision.

| Pair against | Both judges | Astra 6.3 | Opus 5.6 | Tasks: pair ahead, even, single ahead |
|---|---:|---:|---:|---:|
| Opus 5.6 alone | **14% [8, 21]** | 13% [6, 22] | 15% [8, 23] | 4, 7, 49 |
| Sonnet 5.6 alone | **30% [20, 39]** | 37% [25, 48] | 22% [12, 33] | 11, 12, 37 |

Each comparison has 60 tasks, drawn at random from the 76 and 61 that both sides solved, in both orders. All 480 judgements are valid; 24 replies of Astra were unreadable and asked for again. See the [method](../../../analysis/judging/README.md).

A preference does not say whether a patch is good enough. The issue also promises [tests that try to break the patches](../2026-12-25-opus-haiku-5-5/README.md#do-the-patches-hold-up) of the pair and of Opus alone. They have not run yet.

## How it ran

- 846 runs on December 26, 2026: [141 tasks](../../../tasks/sets/swe-rebench-new.json), three configurations, two trials, in [this order](order.tsv). Pi 1.7.0, harness `239ac25`, extension `37b14ef`, prompt version 3. All finished, none was void.
- Two machines shared the runs, as [noted on the issue](https://github.com/josemanosalvas/orchestrator-bench/issues/119#issuecomment-8100721602). A task's three configurations ran on the same machine within a trial.
- One run failed three times during setup on the second machine, before any model call, because of a Git setting. It ran after the fix.
- One score was seen by accident before the end, and changed nothing. Scores were first compared after the last run.
- The tasks are in Python and older than the models' training cutoffs.

```sh
npm run compare -- --a arm=ext-pi-opus56-high-haiku55-medium-new --b arm=base-pi-opus56-high-new records/swe-rebench-new/results.jsonl
npm run compare -- --a arm=ext-pi-opus56-high-haiku55-medium-new --b arm=base-pi-sonnet56-high-new records/swe-rebench-new/results.jsonl
```
