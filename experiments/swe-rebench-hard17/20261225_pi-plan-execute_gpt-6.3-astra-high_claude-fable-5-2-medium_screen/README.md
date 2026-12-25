# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-fable-5-2 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-fable`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $0.962.
- Time per run: median 214.2 s, mean 246.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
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
| Resolved | 11.8% | 23.5% | −11.8 pts [-29.4, 0.0] |
| Mean cost per task | $0.962 | $0.842 | +$0.119 [0.008, 0.223] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261221_pi_gpt-6.3-astra-high

### Against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 11.8% | 21.2% | −9.4 pts [-29.4, 10.6] |
| Mean cost per task | $0.962 | $0.445 | +$0.516 [0.396, 0.652] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
