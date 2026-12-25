# SWE-rebench: gpt-6.3-astra high → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`astra63-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 12/44 tasks, 1 trial per task.
- Resolved: 10 of 12 runs, 83.3% [55.2, 95.3] (95% interval).
- Mean cost per run: $1.011.
- Time per run: median 171.2 s, mean 355.5 s.
- Leaderboard: not ranked: it ran 12/44 tasks (task set A). Estimated on all 44: ≈64.4% [51.1, 78.6], about place 5 of the 25 ranked.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 8.

## Limitations

- No judge scores.
- Ran 12/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 12 shared tasks | Pair | [Baseline](../20261212_pi_gpt-6.3-astra-high_pilot/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 83.3% | 75.0% | +8.3 pts [0.0, 25.0] |
| Mean cost per task | $1.011 | $0.951 | +$0.060 [-0.089, 0.230] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra-pilot); also matching, not used: 20261224_pi_gpt-6.3-astra-high_screen

### Against claude-opus-5-5 high, its better model

| 12 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 60 | — |
| Resolved | 83.3% | 83.3% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $1.011 | $0.575 | +$0.436 [0.243, 0.665] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-r2, of the entry's 264, from base-pi-r2, specified by the pair's plan (swe-rebench-astra-pilot)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
