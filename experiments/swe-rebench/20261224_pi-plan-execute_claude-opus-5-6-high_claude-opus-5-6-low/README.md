# SWE-rebench: claude-opus-5-6 high → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 6 of 8 runs, 75.0% [40.9, 92.9] (95% interval).
- Mean cost per run: $0.590.
- Time per run: median 270.8 s, mean 508.6 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set C). Estimated on all 44: ≈66.4% [51.8, 84.1], about place 1 of the 24 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 24 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 7 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 71.4% | 57.1% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $0.634 | $0.580 | +$0.054 [-0.049, 0.175] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-opus-5-6 low

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 62.5% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.590 | $0.449 | +$0.141 [0.079, 0.222] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
