# SWE-rebench: claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $0.624.
- Time per run: median 173.6 s, mean 853.4 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.681 | $0.580 | +$0.101 [-0.074, 0.314] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 228, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-sonnet-5-6 medium

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.624 | $0.235 | +$0.389 [0.203, 0.638] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
