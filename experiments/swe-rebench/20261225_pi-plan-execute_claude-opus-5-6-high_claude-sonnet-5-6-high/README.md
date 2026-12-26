# SWE-rebench: claude-opus-5-6 high → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-high-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 145 of 228 runs, 63.6% [50.2, 76.8] (95% interval).
- Task average: 63.6% [49.5, 76.5].
- Mean cost per run: $0.577.
- Time per run: median 219.9 s, mean 434.7 s.
- Leaderboard: ranked 10 of 28 by task-average resolution rate.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 8 of ext-pi-opus56-high-sonnet56-high-g (machine A); 220 of ext-pi-opus56-high-sonnet56-high (machine C).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-high` against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 63.6% | 60.9% | +2.7 pts [-0.5, 6.8] |
| Mean cost per task | $0.574 | $0.554 | +$0.020 [-0.018, 0.059] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 228
- baseline: only the 220 runs of base-pi-opus56-high-r2, of the entry's 448, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-high` against claude-sonnet-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 63.6% | 59.5% | +4.1 pts [0.5, 8.6] |
| Mean cost per task | $0.574 | $0.340 | +$0.234 [0.178, 0.301] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 228
- baseline: only the 220 runs of base-pi-sonnet56-high, of the entry's 229, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-high-g` against claude-opus-5-6 high, its better model

| 7 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.726 | $0.580 | +$0.146 [-0.132, 0.449] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 8 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 228
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-high-g` against claude-sonnet-5-6 high

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.667 | $0.418 | +$0.249 [0.034, 0.464] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 8 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 228
- baseline: only the 9 runs of base-pi-sonnet56-high-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
