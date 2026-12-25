# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 14 of 87 runs, 16.1% [2.2, 33.3] (95% interval).
- Task average: 16.3% [2.0, 33.9].
- Mean cost per run: $0.492.
- Time per run: median 131.8 s, mean 298.6 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 2 of ext-pi-opus56-high-sonnet56-medium-g (machine A); 85 of ext-pi-opus56-high-sonnet56-medium (machine C).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-opus-5-6 high, its better model

| 2 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.349 | $0.273 | +$0.076 [0.036, 0.115] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 2 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 87
- baseline: only the 3 runs of base-pi-opus56-high-g, of the entry's 173, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-sonnet-5-6 medium

| 2 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.349 | $0.152 | +$0.197 [0.100, 0.294] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 2 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 87
- baseline: only the 3 runs of base-pi-sonnet56-medium-g, of the entry's 88, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-medium` against claude-opus-5-6 high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 16.5% | 14.1% | +2.4 pts [0.0, 7.1] |
| Mean cost per task | $0.495 | $0.535 | −$0.040 [-0.122, 0.026] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 87
- baseline: only the 85 runs of base-pi-opus56-high-r2, of the entry's 173, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-medium` against claude-sonnet-5-6 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 16.5% | 14.1% | +2.4 pts [0.0, 5.9] |
| Mean cost per task | $0.495 | $0.190 | +$0.305 [0.214, 0.422] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 87
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from the pair's planned run (swe-rebench-opus56-sonnet56)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
