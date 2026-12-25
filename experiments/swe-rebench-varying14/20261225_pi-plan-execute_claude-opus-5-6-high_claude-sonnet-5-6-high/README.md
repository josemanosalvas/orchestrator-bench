# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-high-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 40 of 73 runs, 54.8% [30.7, 78.1] (95% interval).
- Task average: 55.2% [31.9, 78.6].
- Mean cost per run: $0.700.
- Time per run: median 322.8 s, mean 472.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 3 of ext-pi-opus56-high-sonnet56-high-g (machine A); 70 of ext-pi-opus56-high-sonnet56-high (machine C).
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-high-g` against claude-opus-5-6 high, its better model

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.494 | $0.584 | −$0.089 [-0.387, 0.321] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 3 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 73
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 144, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-high-g` against claude-sonnet-5-6 high

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.494 | $0.474 | +$0.020 [-0.343, 0.328] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 3 runs of ext-pi-opus56-high-sonnet56-high-g, of the entry's 73
- baseline: only the 4 runs of base-pi-sonnet56-high-g, of the entry's 74, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-high` against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 55.7% | 48.6% | +7.1 pts [-1.4, 17.1] |
| Mean cost per task | $0.708 | $0.667 | +$0.041 [-0.045, 0.122] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 73
- baseline: only the 70 runs of base-pi-opus56-high-r2, of the entry's 144, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-high` against claude-sonnet-5-6 high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 55.7% | 45.7% | +10.0 pts [1.4, 20.0] |
| Mean cost per task | $0.708 | $0.408 | +$0.301 [0.175, 0.485] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-opus56-high-sonnet56-high, of the entry's 73
- baseline: only the 70 runs of base-pi-sonnet56-high, of the entry's 74, from the pair's planned run (swe-rebench-opus56-sonnet56)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
