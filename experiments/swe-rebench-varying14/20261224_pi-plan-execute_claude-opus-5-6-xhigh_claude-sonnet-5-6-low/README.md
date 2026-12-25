# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 xhigh → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 2 of 3 runs, 66.7% [20.8, 93.9] (95% interval).
- Mean cost per run: $0.497.
- Time per run: median 205.2 s, mean 717.1 s.
- Leaderboard: unranked (task set D). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 66.7% | +0.0 pts [-100.0, 100.0] |
| Mean cost per task | $0.497 | $1.307 | −$0.811 [-1.891, 0.018] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 33.3% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.497 | $0.196 | +$0.301 [0.136, 0.399] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
