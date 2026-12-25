# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 low → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 3 of 4 runs, 75.0% [30.1, 95.4] (95% interval).
- Mean cost per run: $0.816.
- Time per run: median 251.2 s, mean 473.3 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 75.0% | 25.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.816 | $0.406 | +$0.410 [0.166, 0.807] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 xhigh, its better model

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 75.0% | 50.0% | +25.0 pts [-50.0, 100.0] |
| Mean cost per task | $0.816 | $1.092 | −$0.276 [-0.576, 0.009] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
