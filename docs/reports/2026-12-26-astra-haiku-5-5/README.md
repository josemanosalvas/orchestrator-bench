# Screen: Astra 6.3 planning for Haiku 5.5 on SWE-rebench

**Abandon.** Astra planning for Haiku solved 4.8 percentage points fewer tasks than Astra alone, at 79% lower cost per run. The [screening rule](../../guides/configurations.md#screen-first) drops a pair that solves more than 2.5 points fewer, whatever it saves.

The 95% interval runs from 14.5 points fewer to 4.3 more, so the screen does not show that the pair is worse than Astra.

| Configuration | Runs | Solve rate | Mean USD per run | Median minutes |
|---|---:|---:|---:|---:|
| Astra 6.3 | 220 | 60.5% | $1.126 | 4.9 |
| Astra 6.3 → Haiku 5.5 | 68 | 55.7% | $0.242 | 2.5 |
| Haiku 5.5 | 220 | 52.3% | $0.012 | 1.3 |

Each of the 44 tasks has equal weight in solve rates and mean costs. Costs use the benchmark's [list prices](../../../harness/swebench/prices.json). Astra ran at high reasoning effort and Haiku at medium. The runs of Astra alone come from [issue #83](https://github.com/josemanosalvas/orchestrator-bench/issues/83) and those of Haiku alone from [issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56).

| Pair against | Solve rate change in percentage points | Relative cost change |
|---|---:|---:|
| Astra 6.3 | −4.8 [−14.5, +4.3] | −79% [−82%, −75%] |
| Haiku 5.5 | +3.4 [−6.8, +13.0] | +1,970% [+1,497%, +2,616%] |

Astra's planning made up 91% of the pair's cost.

## How the screen ran

[Issue #114](https://github.com/josemanosalvas/orchestrator-bench/issues/114#issuecomment-8087949818) fixed the plan before the first run. On December 26, 2026, Pi 1.10.0 ran the 44 tasks once and the [24 changing tasks](../../../tasks/sets/swe-rebench-changing24.json) a second time, in [this order](order.tsv), up to four at once. The pair used harness `3902d55`, extension `37b14ef`, prompt version 3, the shell allowlist and review on handback. Astra alone ran on harness `31f6354`.

All 68 runs finished and count. None timed out or was void, and every run handed off at least once. They cost $16.66 in total at list prices.

## Reproduce the comparison

```sh
npm run screen -- --a arm=screen-astra63-high-haiku55-medium --b arm=base-pi-astra63-high records/swe-rebench/results.jsonl
```
