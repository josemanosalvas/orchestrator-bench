# SWE-bench Pro, HARD-51: claude-opus-5-5 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-opus-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/51 tasks, 1 trial per task.
- Resolved: 6 of 6 runs, 100.0% [61.0, 100.0] (95% interval).
- Mean cost per run: $0.432.
- Time per run: median 345.6 s, mean 558.2 s.
- Leaderboard: not ranked: it ran 6/51 tasks (task set B). Estimated on all 51: ≈92.5% [87.9, 98.7], about place 4 of the 9 ranked.

## Limitations

- 6 of 6 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).
- Ran 6/51 tasks: the rate on all 51 is estimated from the 7 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 medium, its better model

| 6 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.432 | $0.337 | +$0.095 [-0.046, 0.256] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against gpt-6-luna max

| 6 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.432 | $0.042 | +$0.390 [0.264, 0.513] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 14%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
