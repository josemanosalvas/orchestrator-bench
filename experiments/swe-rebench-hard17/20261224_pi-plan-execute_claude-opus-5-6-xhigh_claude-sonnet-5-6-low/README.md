# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 xhigh → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 1 of 2 runs, 50.0% [9.5, 90.5] (95% interval).
- Mean cost per run: $0.433.
- Time per run: median 166.7 s, mean 166.7 s.
- Leaderboard: unranked (task set H). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 50.0% | 0.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.433 | $0.587 | −$0.154 [-0.326, 0.018] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 50.0% | 0.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.433 | $0.132 | +$0.301 [0.136, 0.466] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
