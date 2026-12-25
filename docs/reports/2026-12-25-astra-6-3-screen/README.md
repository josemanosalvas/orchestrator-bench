# Astra 6.3 on 44 SWE-rebench tasks

Astra planning for Sol solved 27 tasks, one fewer than Astra alone, at 61% lower estimated cost per run. It solved all 24 tasks Sol solved and three more, at 49% higher cost. Against Astra it gained one task and lost two.

Each configuration ran once per task. No pair clearly beat both its members on solve rate. The [five-trial study](../2026-12-25-astra-sol/README.md) replaced the screen runs for Astra, Sol and Astra → Sol in the [rankings](../../leaderboard.md#swe-rebench).

## Results

The planner is on the left of the arrow. Astra 6.3, Sol 6.2 and Opus 5.6 used high reasoning effort, Fable 5.2 and Sonnet 5.6 medium, and Luna 6 max.

| Configuration | Solved out of 44 | Mean USD per run | Median minutes |
|---|---:|---:|---:|
| Fable → Astra | 28 | $0.925 | 3.0 |
| Opus → Astra | 28 | $0.992 | 4.1 |
| Astra | 28 | $1.083 | 4.3 |
| Astra → Sol | 27 | $0.421 | 3.7 |
| Astra → Sonnet | 26 | $0.366 | 2.0 |
| Astra → Fable | 25 | $1.162 | 3.9 |
| Sol | 24 | $0.282 | 4.6 |
| Astra → Luna | 24 | $0.288 | 6.8 |
| Astra → Astra | 24 | $0.667 | 2.9 |
| Astra → Opus | 24 | $0.709 | 2.8 |
| Luna | 22 | $0.026 | 6.9 |

## Each pair against its members

Each cell gives the change in solve rate in percentage points, its 95% interval over tasks, and the change in mean cost per run. Each task has equal weight. The intervals do not account for choosing a pair after seeing the results. One trial per task cannot establish that two configurations solve equally often.

| Pair | Against planner alone | Against executor alone |
|---|---|---|
| Astra → Sol | −2.3 [−11.4, +4.5], −61% | +6.8 [0.0, +15.9], +49% |
| Fable → Astra | −0.9 [−11.4, +9.5], +77% | 0.0 [−13.6, +13.6], −15% |
| Opus → Astra | +2.7 [−2.3, +9.1], +76% | 0.0 [−6.8, +6.8], −8% |
| Astra → Sonnet | −4.5 [−13.6, +4.5], −66% | 0.0 [−8.6, +8.2], +77% |
| Astra → Fable | −6.8 [−18.2, +4.5], +7% | −7.7 [−17.7, +1.4], +123% |
| Astra → Luna | −9.1 [−20.5, 0.0], −73% | +4.5 [−6.8, +18.2], +1,009% |
| Astra → Astra | −9.1 [−20.5, 0.0], −38% | Same model |
| Astra → Opus | −9.1 [−20.5, 0.0], −35% | −6.4 [−15.9, +2.3], +26% |

The [published single-model runs](../../../records/swe-rebench/results.jsonl) for Fable (#2), Opus (#26) and Sonnet (#30) used Pi 1.7.0 on different dates and possibly different machines. Each had five trials per task except for two Fable trials cut off by provider limits. The newer Opus baseline (#30) gives the same solve rate as #26. Against it, Opus → Astra cost 79% more and Astra → Opus cost 28% more.

## How the screen ran

On December 24–25, 2026, Pi 1.10.0 ran the [44 tasks](../../../tasks/sets/swe-rebench.json) with harness `31f6354` and extension `37b14ef`. Pairs used prompt version 3, the shell allowlist and the default review when the executor handed work back. All 352 paired runs handed off at least once. No web calls were recorded. The order within each task was shuffled before the runs. Concurrency rose from three to twelve, with at most one Fable run at a time. Times include contention.

[results.jsonl](results.jsonl) contains 492 records in source order for the [11 configurations](arms.json), with the run-directory hashes removed. The [selection rules](../../../records/SELECTION.md) exclude six attempts with no model output and two interruptions at a provider limit. The latter have replacements with distinct IDs. All 484 task and configuration pairs have one valid grade. None timed out. The [list prices](../../../harness/swebench/prices.json) put the counted attempts at $304.46 and the interruptions at $0.28. All models had prices and the required usage counters.

To reproduce the comparison with Astra alone, run this from the repository root.

```sh
npm run compare -- --a arm=sc63-astra-sol --b arm=sc63-astra docs/reports/2026-12-25-astra-6-3-screen/results.jsonl
```
