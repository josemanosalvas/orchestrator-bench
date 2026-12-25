# SWE-bench Pro, HARD-51: claude-opus-5-5 medium → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-medium-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 15/51 tasks, 1 trial per task.
- Resolved: 15 of 15 runs, 100.0% [79.6, 100.0] (95% interval).
- Mean cost per run: $0.563.
- Time per run: median 259 s, mean 435.1 s.
- Judged: 15 sets (swebench-pro-thinking-screen).
- Leaderboard: not ranked: it ran 15/51 tasks (task set A). Estimated on all 51: ≈93.5% [89.3, 97.9], about place 4 of the 9 ranked.

## Limitations

- 7 of 15 counted runs ran from a harness checkout with uncommitted changes.
- Ran 15/51 tasks: the rate on all 51 is estimated from the 9 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 medium, its better model

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 15 | — |
| Resolved | 100.0% | 93.3% | +6.7 pts [0.0, 20.0] |
| Mean cost per task | $0.563 | $0.469 | +$0.094 [0.021, 0.172] |

Judges prefer the pair in 35.7% [17.9, 55.4] of judgements (14 sets, swebench-pro-thinking-screen).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 47% of runs, single 53%

### Against claude-sonnet-5-5 high

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 15 | — |
| Resolved | 100.0% | 86.7% | +13.3 pts [0.0, 33.3] |
| Mean cost per task | $0.563 | $0.197 | +$0.366 [0.284, 0.463] |

Judges prefer the pair in 61.5% [40.4, 82.7] of judgements (13 sets, swebench-pro-thinking-screen).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 47% of runs, single 53%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
