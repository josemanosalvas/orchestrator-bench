# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 low → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 2 of 4 runs, 50.0% [15.0, 85.0] (95% interval).
- Mean cost per run: $0.452.
- Time per run: median 211.4 s, mean 205.2 s.
- Leaderboard: unranked (task set B). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 50.0% | 25.0% | +25.0 pts [0.0, 75.0] |
| Mean cost per task | $0.452 | $0.406 | +$0.045 [-0.027, 0.118] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against the executor alone

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 50.0% | 25.0% | +25.0 pts [0.0, 75.0] |
| Mean cost per task | $0.452 | $0.406 | +$0.045 [-0.027, 0.118] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
