# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 low → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/17 tasks, 1 trial per task.
- Resolved: 2 of 3 runs, 66.7% [20.8, 93.9] (95% interval).
- Mean cost per run: $0.395.
- Time per run: median 114.1 s, mean 154.2 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 0.0% | +66.7 pts [0.0, 100.0] |
| Mean cost per task | $0.395 | $0.222 | +$0.173 [0.109, 0.285] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 xhigh

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 0.0% | +66.7 pts [0.0, 100.0] |
| Mean cost per task | $0.395 | $0.540 | −$0.145 [-0.453, 0.034] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
