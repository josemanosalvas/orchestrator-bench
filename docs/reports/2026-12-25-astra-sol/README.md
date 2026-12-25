# Astra 6.3 planning for Sol 6.2 on SWE-rebench

Astra planning for Sol cost **61% less** per run than Astra alone. The pair's solve rate was 2.27 percentage points lower. The 95% interval extends to a loss of 11.36 points, so the study could not rule out a loss of five points or more.

Sol alone cost the least. Adding Astra as planner raised cost by 59% with no clear gain in solve rate. The pair had the shortest median run time.

| Configuration | Solved runs | Solve rate | Mean USD per run | Median minutes |
|---|---:|---:|---:|---:|
| Astra 6.3 | 133/220 | 60.45% | $1.126 | 4.9 |
| Astra 6.3 → Sol 6.2 | 127/219 | 58.18% | $0.437 | 3.5 |
| Sol 6.2 | 125/220 | 56.82% | $0.275 | 4.6 |

Each of the 44 tasks has equal weight in solve rates and mean costs. The pair had four valid runs on one task and five on the other 43. That is why its solve rate differs slightly from 127 divided by 219. Costs use the benchmark's [list prices](../../../harness/swebench/prices.json).

## Decision

[Issue #83](https://github.com/josemanosalvas/orchestrator-bench/issues/83) required both a lower solve rate bound above −5 percentage points and an upper cost bound below 0% against Astra. Only the cost criterion passed. The table gives the pair's change from each model alone, with two-sided 95% intervals from 10,000 paired bootstrap samples of the 44 tasks.

| Baseline | Solve rate change in percentage points | Relative cost change |
|---|---:|---:|
| Astra 6.3 | −2.27 [−11.36, +6.82] | −61.21% [−65.74%, −55.89%] |
| Sol 6.2 | +1.36 [−3.64, +5.91] | +58.75% [+40.16%, +80.13%] |

The [screen](../2026-12-25-astra-6-3-screen/README.md) selected this pair. Five fresh trials per configuration and task tested repeatability on those same tasks. This comparison excludes all earlier runs. The [leaderboard](../../leaderboard.md#swe-rebench) also includes 12 [pilot](../2026-12-13-astra-pilot/README.md) runs each for Astra and the pair in their overall rows. Its comparison tables use different bootstrap seeds, so interval endpoints can differ slightly.

## Run checks

All 660 attempts followed the registered order. Both models used high reasoning effort in Pi 1.10.0 at standard speed. The pair used prompt version 3, the shell allowlist and review on handback. Its 219 valid runs had 269 handoffs. Neither model handed off when running alone.

- Astra reached the 50-minute limit twice. Both patches counted. The patch for `hermes-webui-1818` passed and the one for `pygraphistry-1277` failed. There were no other runner errors.
- The evaluation access check voided the pair's third trial on `spack-52244`. The flagged output showed the location of a tool and ordinary repository information. We saw no hidden test or reference answer. The trial stayed void and was never repeated.

Estimated list cost totalled $403.71 for the 659 valid runs and $404.43 for all 660 attempts. The valid runs recorded these token counts and no cache writes.

| Configuration | Uncached input | Cached input | Output |
|---|---:|---:|---:|
| Astra 6.3 | 10,431,118 | 203,072,038 | 2,076,710 |
| Astra 6.3 → Sol 6.2 | 12,684,585 | 142,733,725 | 1,677,285 |
| Sol 6.2 | 10,869,900 | 185,207,832 | 2,028,196 |

## Reproduce the comparisons

Run these commands from the repository root against the [published records](../../../records/swe-rebench/results.jsonl).

```sh
npm run compare -- --a arm=ext-pi-astra63-high-sol62-high --b arm=base-pi-astra63-high records/swe-rebench/results.jsonl
npm run compare -- --a arm=ext-pi-astra63-high-sol62-high --b arm=base-pi-sol62-high records/swe-rebench/results.jsonl
```
