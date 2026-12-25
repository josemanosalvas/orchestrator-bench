# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-fable-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 4 of 17 runs, 23.5% [9.6, 47.3] (95% interval).
- Mean cost per run: $0.887.
- Time per run: median 167.8 s, mean 222.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 3.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 23.5% | 21.2% | +2.4 pts [-16.5, 22.4] |
| Mean cost per task | $0.887 | $0.445 | +$0.441 [0.287, 0.595] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 118, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 23.5% | 23.5% | +0.0 pts [-23.5, 23.5] |
| Mean cost per task | $0.887 | $0.842 | +$0.044 [-0.121, 0.217] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261221_pi_gpt-6.3-astra-high

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
