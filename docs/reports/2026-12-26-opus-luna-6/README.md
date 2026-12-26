# Screen: Opus 5.6 planning for Luna 6 on SWE-rebench

**Go on.** Opus planning for Luna solved 3.9 percentage points more tasks than Opus alone, at 16% lower cost per run. The [screening rule](../../guides/configurations.md#screen-first) keeps a pair that solves more than 2.5 points more. The next step is a [ranked entry](../../guides/configurations.md#ranked-entry) of 92 new runs.

Neither gain is certain: both 95% intervals include no change.

| Configuration | Runs | Solve rate | Mean USD per run | Median minutes |
|---|---:|---:|---:|---:|
| Opus 5.6 → Luna 6 | 68 | 64.8% | $0.472 | 9.0 |
| Opus 5.6 → Haiku 5.5 | 219 | 63.6% | $0.333 | 3.4 |
| Opus 5.6 | 220 | 60.9% | $0.564 | 3.4 |
| Luna 6 | 44 | 50.0% | $0.026 | 6.9 |

Each of the 44 tasks has equal weight in solve rates and mean costs. Costs use the benchmark's [list prices](../../../harness/swebench/prices.json). Opus ran at high reasoning effort, Luna at max and Haiku at medium. The other rows come from issues [#56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) and [#26](https://github.com/josemanosalvas/orchestrator-bench/issues/26) and the [Astra 6.3 screen](../2026-12-25-astra-6-3-screen/README.md). Times include other work on the machine.

| Pair against | Solve rate change in percentage points | Relative cost change |
|---|---:|---:|
| Opus 5.6 | +3.9 [−1.8, +11.1] | −16% [−34%, +3%] |
| Luna 6 | +14.8 [+1.1, +28.4] | +1,721% [+1,315%, +2,191%] |
| Opus 5.6 → Haiku 5.5 | +1.1 [−2.0, +4.3] | +42% [+12%, +76%] |
| Fable 5.2 → Luna 6 | −2.0 [−13.4, +9.1] | −21% [−36%, −2%] |

With Opus planning, Luna cost more than Haiku with no clear gain in solve rate. Opus's planning made up 92% of the pair's cost.

## How the screen ran

[Issue #116](https://github.com/josemanosalvas/orchestrator-bench/issues/116#issuecomment-8089835999) fixed the plan before the first run. On December 26, 2026, Pi 1.7.0 ran the 44 tasks once and the [24 changing tasks](../../../tasks/sets/swe-rebench-changing24.json) a second time, in [this order](order.tsv), up to three at once. The pair used harness `5a7b440`, extension `37b14ef`, prompt version 3, the shell allowlist and review on handback.

All 68 runs finished and count. None timed out or was void, and every run handed off at least once. They cost $30.67 in total at list prices.

## Reproduce the comparison

```sh
npm run screen -- --a arm=screen-opus56-high-luna6-max --b arm=base-pi-opus56-high records/swe-rebench/results.jsonl
```
