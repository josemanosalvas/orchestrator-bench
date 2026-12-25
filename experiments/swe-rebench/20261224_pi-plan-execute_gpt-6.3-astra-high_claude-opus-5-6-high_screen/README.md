# SWE-rebench: gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 24 of 44 runs, 54.5% [40.1, 68.3] (95% interval).
- Mean cost per run: $0.709.
- Time per run: median 171 s, mean 428.6 s.
- Leaderboard: ranked 18 of 25 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 54.5% | 63.6% | −9.1 pts [-20.5, 0.0] |
| Mean cost per task | $0.709 | $1.083 | −$0.374 [-0.495, -0.264] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

### Against claude-opus-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 54.5% | 60.9% | −6.4 pts [-15.9, 2.3] |
| Mean cost per task | $0.709 | $0.564 | +$0.145 [0.027, 0.281] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
