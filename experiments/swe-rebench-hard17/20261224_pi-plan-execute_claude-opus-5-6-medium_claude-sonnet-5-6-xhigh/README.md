# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 medium → claude-sonnet-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 0 of 2 runs, 0.0% [0.0, 65.8] (95% interval).
- Mean cost per run: $0.574.
- Time per run: median 241.2 s, mean 241.2 s.
- Leaderboard: unranked (task set G). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.574 | $0.190 | +$0.384 [0.103, 0.665] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 xhigh

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.574 | $0.353 | +$0.222 [-0.003, 0.446] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
