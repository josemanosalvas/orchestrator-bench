# SWE-rebench: gpt-6.3-astra high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`astra63-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 12/44 tasks, 1 trial per task.
- Resolved: 9 of 12 runs, 75.0% [46.8, 91.1] (95% interval).
- Mean cost per run: $0.631.
- Time per run: median 131.4 s, mean 293.8 s.
- Leaderboard: not ranked: it ran 12/44 tasks (task set A). Estimated on all 44: ≈59.1% [44.1, 73.5], about place 15 of the 25 ranked.
- Void runs left out: 2.
- Infrastructure failures not retried under the same ID: 9.

## Limitations

- No judge scores.
- Ran 12/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 12 shared tasks | Pair | [Baseline](../20261212_pi_gpt-6.3-astra-high_pilot/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 75.0% | 75.0% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $0.631 | $0.951 | −$0.321 [-0.528, -0.144] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra-pilot); also matching, not used: 20261224_pi_gpt-6.3-astra-high_screen

### Against claude-sonnet-5-5 medium

| 12 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 75.0% | 66.7% | +8.3 pts [-16.7, 33.3] |
| Mean cost per task | $0.631 | $0.055 | +$0.575 [0.420, 0.777] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 0% of runs, single 68%
- baseline from base-pi-sonnet, specified by the pair's plan (swe-rebench-astra-pilot)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
