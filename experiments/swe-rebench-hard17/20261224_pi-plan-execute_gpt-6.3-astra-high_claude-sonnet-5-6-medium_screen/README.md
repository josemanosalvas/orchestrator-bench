# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 3 of 17 runs, 17.6% [6.2, 41.0] (95% interval).
- Mean cost per run: $0.360.
- Time per run: median 117.3 s, mean 176.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 17.6% | 23.5% | −5.9 pts [-17.6, 0.0] |
| Mean cost per task | $0.360 | $0.842 | −$0.483 [-0.629, -0.354] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261221_pi_gpt-6.3-astra-high

### Against claude-sonnet-5-6 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 14.1% | +3.5 pts [-14.1, 21.2] |
| Mean cost per task | $0.360 | $0.190 | +$0.169 [0.109, 0.252] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
