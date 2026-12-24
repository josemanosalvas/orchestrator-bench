# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 0 of 2 runs, 0.0% [0.0, 65.8] (95% interval).
- Mean cost per run: $0.349.
- Time per run: median 81.7 s, mean 81.7 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.349 | $0.273 | +$0.076 [0.036, 0.115] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 3 runs of base-pi-opus56-high-g, of the entry's 88, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-sonnet-5-6 medium

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.349 | $0.152 | +$0.197 [0.100, 0.294] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
