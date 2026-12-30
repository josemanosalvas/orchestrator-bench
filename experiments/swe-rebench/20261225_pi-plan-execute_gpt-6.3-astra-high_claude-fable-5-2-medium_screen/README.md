# SWE-rebench: gpt-6.3-astra high → claude-fable-5-2 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-fable`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 25 of 44 runs, 56.8% [42.2, 70.3] (95% interval).
- Mean cost per run: $1.162.
- Time per run: median 235.7 s, mean 335.5 s.
- Ranked by judges: 23 sets (swe-rebench-pairs), 23 sets (swe-rebench-pairs-neon).
- Leaderboard: ranked 19 of 32 by task-average resolution rate.
- Void runs left out: 2.
- Retried infrastructure failures: 2.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 56.8% | 60.5% | −3.6 pts [-15.5, 7.7] |
| Mean cost per task | $1.162 | $1.126 | +$0.036 [-0.119, 0.197] |

Judges prefer the pair in 35.9% [20.7, 52.2] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 23 sets of swe-rebench-pairs-neon (pair preferred 45.7%)
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the confirmation (swe-rebench-astra63-sol62)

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
