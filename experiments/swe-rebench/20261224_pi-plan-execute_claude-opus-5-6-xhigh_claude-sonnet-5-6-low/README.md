# SWE-rebench: claude-opus-5-6 xhigh → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 6 of 8 runs, 75.0% [40.9, 92.9] (95% interval).
- Mean cost per run: $0.567.
- Time per run: median 493.5 s, mean 973.4 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set C). Estimated on all 44: ≈66.4% [51.8, 84.2], about place 1 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 71.4% | 71.4% | +0.0 pts [-42.9, 42.9] |
| Mean cost per task | $0.606 | $1.159 | −$0.553 [-1.041, -0.204] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 low

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 62.5% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.567 | $0.190 | +$0.376 [0.255, 0.537] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
