# SWE-bench Pro, HARD-51: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 15/51 tasks, 1 trial per task.
- Resolved: 15 of 15 runs, 100.0% [79.6, 100.0] (95% interval).
- Mean cost per run: $0.811.
- Time per run: median 388.4 s, mean 539 s.
- Judged: 15 sets (swebench-pro-thinking-screen).
- Leaderboard: not ranked: it ran 15/51 tasks (task set A). Estimated on all 51: ≈93.5% [89.5, 97.9], about place 4 of the 9 ranked.

## Limitations

- 7 of 15 counted runs ran from a harness checkout with uncommitted changes.
- Ran 15/51 tasks: the rate on all 51 is estimated from the 9 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 45 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-20.4, 20.4] |
| Mean cost per task | $0.811 | $0.718 | +$0.093 [0.001, 0.207] |

Judges prefer the pair in 16.7% [3.3, 31.7] of judgements (15 sets, swebench-pro-thinking-screen).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 47% of runs, single 100%

### Against claude-sonnet-5-5 high

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 15 | — |
| Resolved | 100.0% | 86.7% | +13.3 pts [0.0, 33.3] |
| Mean cost per task | $0.811 | $0.197 | +$0.614 [0.457, 0.789] |

Judges prefer the pair in 84.6% [69.2, 96.2] of judgements (13 sets, swebench-pro-thinking-screen).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 47% of runs, single 53%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
