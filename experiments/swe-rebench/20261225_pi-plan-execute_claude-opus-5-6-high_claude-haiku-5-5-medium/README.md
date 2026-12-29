# SWE-rebench: claude-opus-5-6 high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 4 to 5 trials (median 5) per task.
- Resolved: 139 of 219 runs, 63.5% [49.5, 76.6] (95% interval).
- Task average: 63.6% [50.0, 76.8].
- Mean cost per run: $0.330.
- Time per run: median 205.6 s, mean 375.1 s.
- Ranked by judges: 28 sets (swe-rebench-opus56-haiku55), 25 sets (swe-rebench-pairs).
- Leaderboard: ranked 7 of 32 by task-average resolution rate.
- Void runs left out: 1.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 63.6% | 60.9% | +2.7 pts [-1.8, 8.2] |
| Mean cost per task | $0.333 | $0.564 | −$0.230 [-0.290, -0.176] |

Judges prefer the pair in 17.9% [8.9, 28.6] of judgements (28 sets, swe-rebench-opus56-haiku55).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-haiku55)

### Against claude-haiku-5-5 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 63.6% | 52.3% | +11.4 pts [1.4, 21.8] |
| Mean cost per task | $0.333 | $0.012 | +$0.321 [0.256, 0.398] |

Judges prefer the pair in 97.0% [92.0, 100.0] of judgements (25 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
