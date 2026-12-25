# SWE-bench Pro, HARD-51: claude-sonnet-5-5 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-sonnet-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/51 tasks, 1 trial per task.
- Resolved: 5 of 6 runs, 83.3% [43.6, 97.0] (95% interval).
- Mean cost per run: $0.232.
- Time per run: median 466.8 s, mean 831.4 s.
- Leaderboard: not ranked: it ran 6/51 tasks (task set B). Estimated on all 51: ≈88.2% [54.7, 97.9], about place 5 of the 9 ranked.

## Limitations

- 6 of 6 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).
- Ran 6/51 tasks: the rate on all 51 is estimated from the 7 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-sonnet-5-5 high

| 6 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 83.3% | 66.7% | +16.7 pts [0.0, 50.0] |
| Mean cost per task | $0.232 | $0.130 | +$0.102 [0.060, 0.148] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against gpt-6-luna max, its better model

| 6 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 83.3% | 100.0% | −16.7 pts [-50.0, 0.0] |
| Mean cost per task | $0.232 | $0.042 | +$0.190 [0.117, 0.288] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 14%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
