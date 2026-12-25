# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 medium → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 1 of 3 runs, 33.3% [6.1, 79.2] (95% interval).
- Mean cost per run: $0.808.
- Time per run: median 198.3 s, mean 538.8 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 33.3% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.808 | $0.480 | +$0.328 [0.114, 0.679] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 xhigh, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 66.7% | −33.3 pts [-100.0, 0.0] |
| Mean cost per task | $0.808 | $1.307 | −$0.499 [-1.073, -0.021] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
