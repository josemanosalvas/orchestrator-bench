# SWE-bench Pro, HARD-51: gpt-6.2-sol high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-sol-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/51 tasks, 1 trial per task.
- Resolved: 4 of 6 runs, 66.7% [30.0, 90.3] (95% interval).
- Mean cost per run: $0.361.
- Time per run: median 1144.1 s, mean 1276.9 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 66.7% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.361 | $0.399 | −$0.037 [-0.151, 0.061] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against the executor alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 100.0% | −33.3 pts [-66.7, 0.0] |
| Mean cost per task | $0.361 | $0.042 | +$0.319 [0.201, 0.436] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
