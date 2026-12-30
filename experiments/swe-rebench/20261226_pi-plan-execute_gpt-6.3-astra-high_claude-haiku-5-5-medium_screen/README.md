# SWE-rebench: gpt-6.3-astra high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`screen-astra63-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 36 of 68 runs, 52.9% [38.2, 67.6] (95% interval).
- Task average: 55.7% [40.9, 69.3].
- Mean cost per run: $0.245.
- Time per run: median 151.6 s, mean 244.6 s.
- Ranked by judges: 48 sets (swe-rebench-pairs), 25 sets (swe-rebench-pairs-neon).
- Leaderboard: ranked 22 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 220 | — |
| Resolved | 55.7% | 60.5% | −4.8 pts [-14.8, 4.5] |
| Mean cost per task | $0.242 | $1.126 | −$0.884 [-1.137, -0.664] |

Judges prefer the pair in 17.0% [7.0, 28.0] of judgements (25 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 25 sets of swe-rebench-pairs-neon (pair preferred 18.0%)
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from base-pi-astra63-high, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

### Against claude-haiku-5-5 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 220 | — |
| Resolved | 55.7% | 52.3% | +3.4 pts [-6.8, 12.7] |
| Mean cost per task | $0.242 | $0.012 | +$0.230 [0.192, 0.272] |

Judges prefer the pair in 94.6% [88.0, 100.0] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from base-pi-haiku55-medium, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
