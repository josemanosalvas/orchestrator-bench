# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sol62-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 5 trials per task.
- Resolved: 36 of 70 runs, 51.4% [27.1, 75.7] (95% interval).
- Mean cost per run: $0.479.
- Time per run: median 200.3 s, mean 313 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 51.4% | 45.7% | +5.7 pts [-5.7, 22.9] |
| Mean cost per task | $0.479 | $1.392 | −$0.913 [-1.357, -0.542] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6.2-sol high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 51.4% | 50.0% | +1.4 pts [-7.1, 10.0] |
| Mean cost per task | $0.479 | $0.332 | +$0.148 [0.055, 0.252] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
