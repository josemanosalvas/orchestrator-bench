# SWE-rebench: claude-opus-5-6 low → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 4 of 8 runs, 50.0% [21.5, 78.5] (95% interval).
- Mean cost per run: $0.397.
- Time per run: median 218.2 s, mean 577.9 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set F). Estimated on all 44: ≈57.0% [30.1, 76.9], about place 21 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 50.0% | 50.0% | +0.0 pts [-37.5, 37.5] |
| Mean cost per task | $0.397 | $0.452 | −$0.054 [-0.193, 0.094] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 42.9% | 57.1% | −14.3 pts [-42.9, 0.0] |
| Mean cost per task | $0.417 | $0.206 | +$0.211 [0.092, 0.351] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
