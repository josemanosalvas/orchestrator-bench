# SWE-rebench: claude-opus-5-6 high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 5 of 9 runs, 55.6% [26.7, 81.1] (95% interval).
- Mean cost per run: $0.770.
- Time per run: median 317.1 s, mean 697.1 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 50.0% | 50.0% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.824 | $0.547 | +$0.276 [0.161, 0.409] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 228, from the pair's planned run (swe-rebench-opus56-grid)

### Against the executor alone

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 50.0% | 50.0% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.824 | $0.547 | +$0.276 [0.161, 0.416] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 228, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
