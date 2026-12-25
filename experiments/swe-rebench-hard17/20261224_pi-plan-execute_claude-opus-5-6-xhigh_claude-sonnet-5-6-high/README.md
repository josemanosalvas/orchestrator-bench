# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 xhigh → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/17 tasks, 1 trial per task.
- Resolved: 0 of 3 runs, 0.0% [0.0, 56.1] (95% interval).
- Mean cost per run: $0.538.
- Time per run: median 248.5 s, mean 234.1 s.
- Leaderboard: unranked (task set D). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.538 | $0.540 | −$0.002 [-0.009, 0.007] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 high

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $0.538 | $0.243 | +$0.295 [0.106, 0.580] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 3 runs of base-pi-sonnet56-high-g, of the entry's 88, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
