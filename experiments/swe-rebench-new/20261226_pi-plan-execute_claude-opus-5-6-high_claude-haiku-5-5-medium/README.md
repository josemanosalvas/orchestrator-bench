# SWE-rebench, 141 new tasks: claude-opus-5-6 high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-haiku55-medium-new`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 141/141 tasks, 2 trials per task.
- Resolved: 146 of 282 runs, 51.8% [43.6, 59.6] (95% interval).
- Mean cost per run: $0.247.
- Time per run: median 130.4 s, mean 216.7 s.
- Ranked by judges: 60 sets (swe-rebench-new-opus), 60 sets (swe-rebench-new-sonnet).
- Leaderboard: ranked 2 of 3 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high

| 141 shared tasks | Pair | [Baseline](../20261226_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 282 | 282 | — |
| Resolved | 51.8% | 53.5% | −1.8 pts [-5.0, 1.1] |
| Mean cost per task | $0.247 | $0.348 | −$0.101 [-0.126, -0.078] |

Judges prefer the pair in 14.2% [7.9, 21.7] of judgements (60 sets, swe-rebench-new-opus).

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-haiku-5-5 medium

No single-model configuration of claude-haiku-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench-new/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
