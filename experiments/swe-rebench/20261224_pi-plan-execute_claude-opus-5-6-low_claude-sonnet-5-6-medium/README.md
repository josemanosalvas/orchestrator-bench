# SWE-rebench: claude-opus-5-6 low → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 6 of 9 runs, 66.7% [35.4, 87.9] (95% interval).
- Mean cost per run: $0.366.
- Time per run: median 182 s, mean 329.2 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set C). Estimated on all 44: ≈63.2% [48.5, 78.4], about place 12 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 9 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 66.7% | 55.6% | +11.1 pts [0.0, 33.3] |
| Mean cost per task | $0.366 | $0.421 | −$0.055 [-0.152, 0.039] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 9 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 66.7% | 55.6% | +11.1 pts [0.0, 33.3] |
| Mean cost per task | $0.366 | $0.225 | +$0.141 [0.095, 0.185] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 9 runs of base-pi-sonnet56-medium-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
