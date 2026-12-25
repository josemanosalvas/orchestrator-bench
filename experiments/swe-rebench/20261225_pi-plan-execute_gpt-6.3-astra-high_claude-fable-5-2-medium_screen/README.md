# SWE-rebench: gpt-6.3-astra high → claude-fable-5-2 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-fable`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 25 of 44 runs, 56.8% [42.2, 70.3] (95% interval).
- Mean cost per run: $1.162.
- Time per run: median 235.7 s, mean 335.5 s.
- Leaderboard: ranked 21 of 29 by task-average resolution rate.
- Void runs left out: 2.
- Retried infrastructure failures: 2.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 56.8% | 63.6% | −6.8 pts [-18.2, 4.5] |
| Mean cost per task | $1.162 | $1.083 | +$0.079 [-0.035, 0.200] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

### Against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 56.8% | 64.5% | −7.7 pts [-17.3, 1.4] |
| Mean cost per task | $1.162 | $0.522 | +$0.640 [0.459, 0.851] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
