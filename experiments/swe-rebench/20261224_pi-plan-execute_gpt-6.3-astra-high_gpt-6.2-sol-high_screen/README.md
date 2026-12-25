# SWE-rebench: gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`sc63-astra-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 27 of 44 runs, 61.4% [46.6, 74.3] (95% interval).
- Mean cost per run: $0.421.
- Time per run: median 224.2 s, mean 328.1 s.
- Leaderboard: ranked 10 of 25 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 61.4% | 63.6% | −2.3 pts [-11.4, 4.5] |
| Mean cost per task | $0.421 | $1.083 | −$0.662 [-0.818, -0.517] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

### Against gpt-6.2-sol high

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.2-sol-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 61.4% | 54.5% | +6.8 pts [0.0, 15.9] |
| Mean cost per task | $0.421 | $0.282 | +$0.139 [0.080, 0.212] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
