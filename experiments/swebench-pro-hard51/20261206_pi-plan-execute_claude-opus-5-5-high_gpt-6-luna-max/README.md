# SWE-bench Pro, HARD-51: claude-opus-5-5 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-opus-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 1 trial per task.
- Resolved: 48 of 51 runs, 94.1% [84.1, 98.0] (95% interval).
- Mean cost per run: $0.734.
- Time per run: median 634.2 s, mean 873.2 s.
- Judged: 35 sets (swebench-pro-hard51), 35 sets (swebench-pro-hard51-noref).
- Ranked by judges: 41 sets (swebench-pro-hard51-pairs).
- Leaderboard: ranked 3 of 9 by task-average resolution rate.

## Limitations

- 51 of 51 counted runs ran from a harness checkout with uncommitted changes.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 51 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 150 | — |
| Resolved | 94.1% | 96.7% | −2.6 pts [-9.2, 2.6] |
| Mean cost per task | $0.734 | $0.657 | +$0.077 [-0.021, 0.188] |

Judges prefer the pair in 31.0% [18.6, 43.8] of judgements (35 sets, swebench-pro-hard51).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 35 sets of swebench-pro-hard51-noref (pair preferred 28.6%)

### Against gpt-6-luna max

| 51 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 51 | — |
| Resolved | 94.1% | 82.4% | +11.8 pts [2.0, 21.6] |
| Mean cost per task | $0.734 | $0.037 | +$0.697 [0.566, 0.842] |

Judges prefer the pair in 63.4% [51.8, 74.4] of judgements (41 sets, swebench-pro-hard51-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 14%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
