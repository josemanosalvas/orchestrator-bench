# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 low → claude-sonnet-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-sonnet56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 2 of 4 runs, 50.0% [15.0, 85.0] (95% interval).
- Mean cost per run: $0.756.
- Time per run: median 328.4 s, mean 719 s.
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
| Mean cost per task | $0.756 | $0.406 | +$0.350 [0.080, 0.721] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 xhigh

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 50.0% | 25.0% | +25.0 pts [0.0, 75.0] |
| Mean cost per task | $0.756 | $0.633 | +$0.123 [-0.075, 0.322] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
