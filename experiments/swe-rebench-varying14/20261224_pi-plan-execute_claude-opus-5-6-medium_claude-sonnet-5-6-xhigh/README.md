# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 medium → claude-sonnet-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 2 of 3 runs, 66.7% [20.8, 93.9] (95% interval).
- Mean cost per run: $0.625.
- Time per run: median 179 s, mean 402.7 s.
- Leaderboard: unranked (task set D). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 33.3% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.625 | $0.480 | +$0.144 [0.103, 0.209] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 xhigh

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 33.3% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.625 | $0.754 | −$0.129 [-0.303, -0.003] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
