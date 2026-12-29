# SWE-rebench: claude-fable-5-2 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 28 of 44 runs, 63.6% [48.9, 76.2] (95% interval).
- Mean cost per run: $0.525.
- Time per run: median 133.5 s, mean 181.9 s.
- Ranked by judges: 18 sets (swe-rebench-fable-sonnet56).
- Leaderboard: ranked 7 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 63.6% | 64.5% | −0.9 pts [-4.5, 1.8] |
| Mean cost per task | $0.525 | $0.522 | +$0.003 [-0.078, 0.080] |

Judges prefer the pair in 59.7% [38.9, 80.6] of judgements (18 sets, swe-rebench-fable-sonnet56).

- shell allowlist: on for the pair's planner, never for a single model
- judged (swe-rebench-fable-sonnet56): in 18 of 18 sets the baseline's patch is from another batch of its configuration
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### Against claude-sonnet-5-6 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 63.6% | 59.1% | +4.5 pts [-4.5, 14.1] |
| Mean cost per task | $0.525 | $0.206 | +$0.318 [0.253, 0.391] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
