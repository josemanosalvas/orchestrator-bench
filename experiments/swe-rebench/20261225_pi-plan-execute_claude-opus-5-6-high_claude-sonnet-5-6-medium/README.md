# SWE-rebench: claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 138 of 228 runs, 60.5% [46.5, 73.9] (95% interval).
- Task average: 60.5% [46.4, 74.2].
- Mean cost per run: $0.473.
- Time per run: median 190.9 s, mean 436.1 s.
- Leaderboard: ranked 12 of 25 by task-average resolution rate.

## Limitations

- Pools 2 batches: 8 of ext-pi-opus56-high-sonnet56-medium-g (machine A); 220 of ext-pi-opus56-high-sonnet56-medium (machine C).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-medium` against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 60.5% | 60.9% | −0.5 pts [-2.7, 2.3] |
| Mean cost per task | $0.468 | $0.554 | −$0.086 [-0.135, -0.040] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 228
- baseline: only the 220 runs of base-pi-opus56-high-r2, of the entry's 448, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-medium` against claude-sonnet-5-6 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 60.5% | 59.1% | +1.4 pts [-0.5, 4.1] |
| Mean cost per task | $0.468 | $0.206 | +$0.261 [0.215, 0.316] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 228
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-opus-5-6 high, its better model

| 7 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.681 | $0.580 | +$0.101 [-0.074, 0.314] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 8 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 228
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-sonnet-5-6 medium

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.624 | $0.235 | +$0.389 [0.203, 0.638] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 8 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 228
- baseline: only the 9 runs of base-pi-sonnet56-medium-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
