# SWE-rebench: gpt-6.2-astra high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`astra62-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 12/44 tasks, 1 trial per task.
- Resolved: 8 of 12 runs, 66.7% [39.1, 86.2] (95% interval).
- Mean cost per run: $0.467.
- Time per run: median 95.9 s, mean 293.4 s.
- Leaderboard: not ranked: it ran 12/44 tasks (task set B). Estimated on all 44: ≈53.6% [35.2, 68.2], about place 24 of the 27 ranked.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 8.

## Limitations

- No judge scores.
- Ran 12/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.2-astra high, its better model

| 12 shared tasks | Pair | [Baseline](../20261212_pi_gpt-6.2-astra-high_pilot/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 66.7% | 66.7% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $0.467 | $0.778 | −$0.311 [-0.583, -0.086] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-5 medium

| 12 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 66.7% | 66.7% | +0.0 pts [-25.0, 25.0] |
| Mean cost per task | $0.467 | $0.055 | +$0.411 [0.320, 0.514] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 0% of runs, single 68%
- baseline from base-pi-sonnet, specified by the pair's plan (swe-rebench-astra-pilot)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
