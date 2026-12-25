# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`sc63-astra-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 8 of 14 runs, 57.1% [32.6, 78.6] (95% interval).
- Mean cost per run: $0.382.
- Time per run: median 237.1 s, mean 312.1 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-21.5, 21.5] |
| Mean cost per task | $0.382 | $1.280 | −$0.898 [-1.215, -0.612] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6.2-sol high

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.2-sol-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 57.1% | 50.0% | +7.1 pts [0.0, 21.4] |
| Mean cost per task | $0.382 | $0.343 | +$0.039 [0.001, 0.075] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
