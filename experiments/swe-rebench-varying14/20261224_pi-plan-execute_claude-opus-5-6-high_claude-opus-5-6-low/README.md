# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 2 of 3 runs, 66.7% [20.8, 93.9] (95% interval).
- Mean cost per run: $0.588.
- Time per run: median 192.3 s, mean 492.9 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 33.3% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.588 | $0.584 | +$0.005 [-0.079, 0.107] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 144, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-opus-5-6 low

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 66.7% | 33.3% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $0.588 | $0.477 | +$0.111 [0.072, 0.146] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
