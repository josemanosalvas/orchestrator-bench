# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 low → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-sonnet56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 2 of 4 runs, 50.0% [15.0, 85.0] (95% interval).
- Mean cost per run: $0.433.
- Time per run: median 271.8 s, mean 643.2 s.
- Leaderboard: unranked (task set B). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 50.0% | 25.0% | +25.0 pts [0.0, 75.0] |
| Mean cost per task | $0.433 | $0.406 | +$0.026 [-0.041, 0.094] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 high

| 4 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 50.0% | 25.0% | +25.0 pts [0.0, 75.0] |
| Mean cost per task | $0.433 | $0.416 | +$0.017 [-0.088, 0.095] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-sonnet56-high-g, of the entry's 74, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
