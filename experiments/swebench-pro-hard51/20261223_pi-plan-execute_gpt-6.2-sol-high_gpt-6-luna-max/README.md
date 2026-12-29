# SWE-bench Pro, HARD-51: gpt-6.2-sol high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-sol-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 1 trial per task.
- Resolved: 44 of 51 runs, 86.3% [74.3, 93.2] (95% interval).
- Mean cost per run: $0.229.
- Time per run: median 776 s, mean 879.6 s.
- Ranked by judges: 82 sets (swebench-pro-hard51-pairs).
- Leaderboard: ranked 5 of 9 by task-average resolution rate.

## Limitations

- 6 of 51 counted runs ran from a harness checkout with uncommitted changes.
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.2-sol high, its better model

| 51 shared tasks | Pair | [Baseline](../20261223_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 51 | — |
| Resolved | 86.3% | 90.2% | −3.9 pts [-11.8, 3.9] |
| Mean cost per task | $0.229 | $0.338 | −$0.109 [-0.136, -0.081] |

Judges prefer the pair in 29.1% [19.2, 39.5] of judgements (43 sets, swebench-pro-hard51-pairs).

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6-luna max

| 51 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 51 | — |
| Resolved | 86.3% | 82.4% | +3.9 pts [-7.8, 15.7] |
| Mean cost per task | $0.229 | $0.037 | +$0.192 [0.164, 0.224] |

Judges prefer the pair in 93.6% [88.5, 98.7] of judgements (39 sets, swebench-pro-hard51-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 12% of runs, single 14%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
