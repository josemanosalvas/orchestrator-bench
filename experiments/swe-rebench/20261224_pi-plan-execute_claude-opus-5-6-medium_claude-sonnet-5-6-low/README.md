# SWE-rebench: claude-opus-5-6 medium → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 7/44 tasks, 1 trial per task.
- Resolved: 4 of 7 runs, 57.1% [25.0, 84.2] (95% interval).
- Mean cost per run: $0.526.
- Time per run: median 323.1 s, mean 623.3 s.
- Leaderboard: not ranked: it ran 7/44 tasks (task set G). Estimated on all 44: ≈60.3% [44.3, 75.8], about place 14 of the 27 ranked.

## Limitations

- No judge scores.
- Ran 7/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.526 | $0.468 | +$0.059 [-0.074, 0.200] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.526 | $0.206 | +$0.321 [0.141, 0.535] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
