# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 3 of 4 runs, 75.0% [30.1, 95.4] (95% interval).
- Mean cost per run: $0.972.
- Time per run: median 363.9 s, mean 671.7 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high

| 4 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 75.0% | 25.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.972 | $0.517 | +$0.455 [0.177, 0.865] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 144, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-opus-5-6 xhigh, its better model

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 75.0% | 50.0% | +25.0 pts [-50.0, 100.0] |
| Mean cost per task | $0.972 | $1.092 | −$0.120 [-0.411, 0.168] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
