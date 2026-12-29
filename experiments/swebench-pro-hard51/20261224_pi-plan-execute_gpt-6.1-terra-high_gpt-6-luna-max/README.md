# SWE-bench Pro, HARD-51: gpt-6.1-terra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-terra-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 1 trial per task.
- Resolved: 41 of 51 runs, 80.4% [67.5, 89.0] (95% interval).
- Mean cost per run: $0.080.
- Time per run: median 721.9 s, mean 780.7 s.
- Ranked by judges: 77 sets (swebench-pro-hard51-pairs).
- Leaderboard: ranked 8 of 9 by task-average resolution rate.
- Void runs left out: 2.

## Limitations

- 6 of 51 counted runs ran from a harness checkout with uncommitted changes.
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.1-terra high, its better model

| 51 shared tasks | Pair | [Baseline](../20261223_pi_gpt-6.1-terra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 51 | — |
| Resolved | 80.4% | 84.3% | −3.9 pts [-11.8, 3.9] |
| Mean cost per task | $0.080 | $0.055 | +$0.024 [0.016, 0.034] |

Judges prefer the pair in 67.5% [56.3, 78.1] of judgements (40 sets, swebench-pro-hard51-pairs).

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6-luna max

| 51 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 51 | — |
| Resolved | 80.4% | 82.4% | −2.0 pts [-13.7, 9.8] |
| Mean cost per task | $0.080 | $0.037 | +$0.043 [0.032, 0.054] |

Judges prefer the pair in 79.1% [68.2, 88.5] of judgements (37 sets, swebench-pro-hard51-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 12% of runs, single 14%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
