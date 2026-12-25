# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-high-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 18 of 87 runs, 20.7% [4.7, 38.8] (95% interval).
- Task average: 20.8% [5.9, 39.2].
- Mean cost per run: $0.622.
- Time per run: median 205.4 s, mean 344.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 2 of ext-pi-opus56-high-sonnet56-high-g (machine A); 85 of ext-pi-opus56-high-sonnet56-high (machine C).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-high-g` against claude-opus-5-6 high, its better model

| 2 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.677 | $0.273 | +$0.404 [0.321, 0.487] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 2 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 87
- baseline: only the 3 runs of base-pi-opus56-high-g, of the entry's 173, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-high-g` against claude-sonnet-5-6 high

| 2 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.677 | $0.245 | +$0.432 [0.328, 0.535] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 2 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 87
- baseline: only the 3 runs of base-pi-sonnet56-high-g, of the entry's 88, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-high` against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 21.2% | 14.1% | +7.1 pts [0.0, 16.5] |
| Mean cost per task | $0.620 | $0.535 | +$0.086 [0.023, 0.151] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 87
- baseline: only the 85 runs of base-pi-opus56-high-r2, of the entry's 173, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-high` against claude-sonnet-5-6 high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 21.2% | 15.3% | +5.9 pts [-1.2, 15.3] |
| Mean cost per task | $0.620 | $0.323 | +$0.298 [0.181, 0.456] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 87
- baseline: only the 85 runs of base-pi-sonnet56-high, of the entry's 88, from the pair's planned run (swe-rebench-opus56-sonnet56)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
