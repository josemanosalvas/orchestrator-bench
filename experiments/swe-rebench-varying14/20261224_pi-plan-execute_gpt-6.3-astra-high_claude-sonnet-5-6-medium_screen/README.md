# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 7 of 14 runs, 50.0% [26.8, 73.2] (95% interval).
- Mean cost per run: $0.417.
- Time per run: median 208 s, mean 200.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 50.0% | 57.1% | −7.1 pts [-21.4, 0.0] |
| Mean cost per task | $0.417 | $1.280 | −$0.864 [-1.195, -0.584] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 50.0% | 47.1% | +2.9 pts [-4.3, 12.9] |
| Mean cost per task | $0.417 | $0.238 | +$0.179 [0.094, 0.285] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
