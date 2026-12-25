# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-g`](../../../harness/swebench/arms.json), [`ext-pi-opus56-high-sonnet56-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 35 of 73 runs, 47.9% [24.7, 71.6] (95% interval).
- Task average: 48.6% [25.5, 72.1].
- Mean cost per run: $0.536.
- Time per run: median 246.1 s, mean 410.4 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 3 of ext-pi-opus56-high-sonnet56-medium-g (machine A); 70 of ext-pi-opus56-high-sonnet56-medium (machine C).
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-opus-5-6 high, its better model

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.766 | $0.584 | +$0.183 [-0.146, 0.658] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 3 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 73
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 144, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-medium-g` against claude-sonnet-5-6 medium

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.766 | $0.261 | +$0.505 [0.100, 1.159] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 3 runs of ext-pi-opus56-high-sonnet56-medium-g, of the entry's 73
- baseline: only the 4 runs of base-pi-sonnet56-medium-g, of the entry's 74, from the pair's planned run (swe-rebench-opus56-grid)

### `ext-pi-opus56-high-sonnet56-medium` against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 48.6% | 48.6% | −0.0 pts [-5.7, 7.1] |
| Mean cost per task | $0.526 | $0.667 | −$0.141 [-0.251, -0.040] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 73
- baseline: only the 70 runs of base-pi-opus56-high-r2, of the entry's 144, from the pair's planned run (swe-rebench-opus56-sonnet56)

### `ext-pi-opus56-high-sonnet56-medium` against claude-sonnet-5-6 medium

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 48.6% | 47.1% | +1.4 pts [-2.9, 5.7] |
| Mean cost per task | $0.526 | $0.238 | +$0.288 [0.191, 0.430] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-opus56-high-sonnet56-medium, of the entry's 73
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from the pair's planned run (swe-rebench-opus56-sonnet56)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
