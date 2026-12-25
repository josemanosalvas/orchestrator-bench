# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/17 tasks, 1 trial per task.
- Resolved: 1 of 3 runs, 33.3% [6.1, 79.2] (95% interval).
- Mean cost per run: $0.334.
- Time per run: median 91.8 s, mean 130.1 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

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
| Mean cost per task | $0.307 | $0.190 | +$0.117 [0.048, 0.187] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 0.0% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.334 | $0.150 | +$0.184 [0.080, 0.240] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 3 runs of base-pi-sonnet56-medium-g, of the entry's 88, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
