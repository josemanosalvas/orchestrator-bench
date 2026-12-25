# SWE-rebench: gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 26 of 44 runs, 59.1% [44.4, 72.3] (95% interval).
- Mean cost per run: $0.366.
- Time per run: median 119.8 s, mean 224.1 s.
- Leaderboard: ranked 18 of 29 by task-average resolution rate.
- Retried infrastructure failures: 1.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 59.1% | 63.6% | −4.5 pts [-13.6, 4.5] |
| Mean cost per task | $0.366 | $1.083 | −$0.717 [-0.899, -0.556] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

### Against claude-sonnet-5-6 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 59.1% | 59.1% | −0.0 pts [-9.1, 8.2] |
| Mean cost per task | $0.366 | $0.206 | +$0.159 [0.112, 0.220] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
