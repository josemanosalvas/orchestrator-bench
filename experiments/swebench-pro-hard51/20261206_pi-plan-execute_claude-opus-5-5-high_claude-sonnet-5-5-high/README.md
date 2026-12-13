# SWE-bench Pro, HARD-51: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 15/51 tasks, 1 trial per task.
- Resolved: 15 of 15 runs, 100.0% [79.6, 100.0] (95% interval).
- Mean cost per run: $0.811.
- Time per run: median 388.4 s, mean 539 s.
- Patch scores: 6.70 (15 sets, swebench-pro-thinking-screen).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- 7 of 15 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 45 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.811 | $0.718 | +$0.093 [0.001, 0.207] |
| Judged | 6.70 | 8.13 | −1.43 [-2.33, -0.53] (15, swebench-pro-thinking-screen) |

- harness checkout with uncommitted changes: pair 47% of runs, single 100%

### Against the executor alone

| 15 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 15 | — |
| Resolved | 100.0% | 86.7% | +13.3 pts [0.0, 33.3] |
| Mean cost per task | $0.811 | $0.197 | +$0.614 [0.457, 0.789] |
| Judged | 6.54 | 4.92 | +1.62 [0.58, 2.58] (13, swebench-pro-thinking-screen) |

- harness checkout with uncommitted changes: pair 47% of runs, single 53%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
