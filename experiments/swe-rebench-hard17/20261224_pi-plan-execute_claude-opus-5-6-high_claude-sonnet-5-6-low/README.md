# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/17 tasks, 1 trial per task.
- Resolved: 1 of 3 runs, 33.3% [6.1, 79.2] (95% interval).
- Mean cost per run: $0.337.
- Time per run: median 103.3 s, mean 174.2 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 33.3% | 0.0% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.337 | $0.288 | +$0.049 [-0.010, 0.091] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 3 runs of base-pi-opus56-high-g, of the entry's 173, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-sonnet-5-6 low

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 50.0% | 0.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.352 | $0.132 | +$0.220 [0.107, 0.333] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
