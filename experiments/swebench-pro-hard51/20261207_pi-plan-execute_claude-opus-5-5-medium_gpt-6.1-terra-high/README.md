# SWE-bench Pro, HARD-51: claude-opus-5-5 medium → gpt-6.1-terra high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-medium-terra-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/51 tasks, 1 trial per task.
- Resolved: 4 of 6 runs, 66.7% [30.0, 90.3] (95% interval).
- Mean cost per run: $0.605.
- Time per run: median 135.8 s, mean 645.1 s.
- Leaderboard: not ranked: it ran 6/51 tasks (task set B). Estimated on all 51: ≈79.1% [25.4, 96.8], about place 9 of the 9 ranked.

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
| Resolved | 66.7% | 100.0% | −33.3 pts [-66.7, 0.0] |
| Mean cost per task | $0.605 | $0.337 | +$0.269 [-0.024, 0.677] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against gpt-6.1-terra high

| 6 shared tasks | Pair | [Baseline](../20261223_pi_gpt-6.1-terra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 83.3% | −16.7 pts [-66.7, 33.3] |
| Mean cost per task | $0.605 | $0.054 | +$0.552 [0.250, 1.027] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 12%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
