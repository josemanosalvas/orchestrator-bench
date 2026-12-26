# SWE-rebench: claude-opus-5-6 low → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 6 of 9 runs, 66.7% [35.4, 87.9] (95% interval).
- Mean cost per run: $0.543.
- Time per run: median 431.9 s, mean 600.1 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set C). Estimated on all 44: ≈63.2% [48.0, 78.8], about place 11 of the 28 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 28 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 9 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 66.7% | 55.6% | +11.1 pts [0.0, 33.3] |
| Mean cost per task | $0.543 | $0.421 | +$0.122 [0.055, 0.195] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 50.0% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.575 | $0.547 | +$0.027 [-0.048, 0.125] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
