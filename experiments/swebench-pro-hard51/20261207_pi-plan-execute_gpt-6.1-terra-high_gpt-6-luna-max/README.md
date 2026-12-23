# SWE-bench Pro, HARD-51: gpt-6.1-terra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-terra-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/51 tasks, 1 trial per task.
- Resolved: 4 of 6 runs, 66.7% [30.0, 90.3] (95% interval).
- Mean cost per run: $0.109.
- Time per run: median 828.8 s, mean 1011.1 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_gpt-6.1-terra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 83.3% | −16.7 pts [-50.0, 0.0] |
| Mean cost per task | $0.109 | $0.054 | +$0.055 [0.020, 0.094] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against the executor alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 100.0% | −33.3 pts [-66.7, 0.0] |
| Mean cost per task | $0.109 | $0.042 | +$0.066 [0.021, 0.125] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
