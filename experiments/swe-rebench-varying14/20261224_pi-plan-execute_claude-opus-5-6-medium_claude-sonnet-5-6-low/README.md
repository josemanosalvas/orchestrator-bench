# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 medium → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 1 of 3 runs, 33.3% [6.1, 79.2] (95% interval).
- Mean cost per run: $0.578.
- Time per run: median 99.9 s, mean 695.3 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.578 | $0.480 | +$0.098 [-0.113, 0.362] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.578 | $0.196 | +$0.383 [0.028, 0.870] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
