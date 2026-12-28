# Astra, Sol and Luna on SWE-rebench

**Sol low alone solved 55.7% of tasks at $0.093 per run.** Neither low-effort planner improved on it. Astra high planning for Sol high led by 3.4 percentage points at 4.8 times the cost. The 95% interval for the gain includes zero. Both the planner and Sol's effort changed, so this comparison cannot isolate the effect of planning.

The two settings tied on 41 of 44 tasks. Astra high → Sol high passed one extra trial on each of `hermes-webui-1818`, `pennylane-9298` and `mtplx-21`.

## Five settings tested on December 26

The planner is on the left. The models were GPT-6.3 Astra, GPT-6.2 Sol and GPT-6 Luna. Each task has equal weight in solve rates and estimated costs at [list prices](../../../harness/swebench/prices.json). Times are median session lengths in minutes, excluding grading. Another benchmark shared the machine.

| Fresh configuration | Tasks | First pass | Solved runs | Solve rate [95% interval] | USD/run | Minutes |
|---|---:|---:|---:|---:|---:|---:|
| Astra high → Sol high | 44 | 26/44 | 39/68 | 59.1% [44.3%, 72.7%] | $0.447 | 3.6 |
| Sol low | 44 | 25/44 | 36/68 | 55.7% [40.9%, 70.5%] | $0.093 | 1.9 |
| Luna low → Sol low | 44 | 23/44 | 32/68 | 51.1% [36.4%, 65.9%] | $0.099 | 1.8 |
| Astra low → Sol low | 44 | 22/44 | 32/68 | 51.1% [36.4%, 65.9%] | $0.201 | 1.9 |
| Luna low → Luna high | 43 | 14/43 | 20/67 | 33.7% [20.9%, 47.7%] | $0.007 | 1.5 |

## Against Sol low alone

Each difference uses the tasks with valid results on both sides. Negative cost means a saving. Brackets show 95% intervals from 10,000 paired resamples of tasks.

| Pair | Shared tasks | Solve rate change in points | Cost change in % |
|---|---:|---:|---:|
| Astra high → Sol high | 44 | +3.4 [0.0, +8.0] | +382 [+327, +450] |
| Luna low → Sol low | 44 | -4.5 [-13.6, +4.5] | +7 [-12, +28] |
| Astra low → Sol low | 44 | -4.5 [-12.5, +1.1] | +117 [+82, +158] |
| Luna low → Luna high | 43 | -23.3 [-39.5, -7.0] | -92 [-94, -90] |

The [leaderboard](../../leaderboard.md#swe-rebench) combines the 68 new Astra high → Sol high runs with 231 earlier ones for **58.6% across 299 runs**. It averages cost across runs. Luna low → Luna high has an observed rate on 43 tasks here and an unranked estimate for all 44 on the leaderboard.

## Earlier Claude and OpenAI pairs

Fable 5.2 medium → Luna max led the eight previously published pairs. Its lead over the fresh Astra high → Sol high result was 8.3 points with a paired 95% interval of −1.1 to +18.9. The dates, repeat counts and Pi versions differ. No Claude runs were added.

| Published pair | Runs | Solve rate | USD/run | Minutes | Pi |
|---|---:|---:|---:|---|
| Fable medium → Luna max | 264 | 67.4% | $0.598 | 4.9 | 1.7.0 |
| Opus high → Luna max | 68 | 64.8% | $0.472 | 9.0 | 1.7.0 |
| Fable medium → Astra high | 44 | 63.6% | $0.925 | 3.0 | 1.10.0 |
| Opus high → Astra high | 44 | 63.6% | $0.992 | 4.1 | 1.10.0 |
| Astra high → Sonnet medium | 78 | 56.8% | $0.363 | 2.0 | 1.10.0, 1.11.0 |
| Astra high → Fable medium | 44 | 56.8% | $1.162 | 3.9 | 1.10.0 |
| Astra high → Haiku medium | 68 | 55.7% | $0.242 | 2.5 | 1.10.0 |
| Astra high → Opus high | 62 | 55.7% | $0.711 | 2.9 | 1.10.0, 1.11.0 |

## How the runs counted

The [schedule](order.tsv) was fixed locally before the first run and published with the results. Each setting ran all 44 tasks once and the [24 changing tasks](../../../tasks/sets/swe-rebench-changing24.json) twice in total. Pi 1.10.0 used harness `fc4fe044` and extension `37b14ef6`. Pairs used prompt version 3, the shell allowlist and review on handback.

All 340 attempts finished, at an estimated $56.99 in total. The [selection rules](../../../records/SELECTION.md#openai-shortlist) excluded one Luna low → Luna high run on `lsdb-1349` for access to evaluation internals. Of the 339 counted runs, 159 passed and 180 failed. None timed out or was retried. The benchmark measured test passes. Patch quality was not reviewed separately.

## Effect of provider errors

All seven sessions with provider errors failed and counted. Five ended with a blocked request and two with a prompt flagged for potential policy violations. None hit a usage limit. The last column removes every affected task from all five configurations for a sensitivity check. This subset was chosen after the runs. It does not replace the main scores.

| Setting | Provider errors | 43 shared tasks | 36 shared tasks without errors |
|---|---:|---:|---:|
| Astra high → Sol high | 0 | 60.5% | 58.3% |
| Sol low | 0 | 57.0% | 54.2% |
| Luna low → Sol low | 1 | 52.3% | 54.2% |
| Astra low → Sol low | 1 | 52.3% | 52.8% |
| Luna low → Luna high | 5 | 33.7% | 40.3% |

## Reproduce the main comparison

```sh
npm run compare -- --a arm=mix-astra-high-sol-high --b arm=mix-sol-low records/swe-rebench/results.jsonl
```
