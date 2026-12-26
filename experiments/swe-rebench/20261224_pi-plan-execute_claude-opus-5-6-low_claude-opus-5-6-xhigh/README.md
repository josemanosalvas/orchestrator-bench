# SWE-rebench: claude-opus-5-6 low → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 6 of 8 runs, 75.0% [40.9, 92.9] (95% interval).
- Mean cost per run: $0.709.
- Time per run: median 211.8 s, mean 387.7 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set F). Estimated on all 44: ≈68.9% [55.0, 86.3], about place 1 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 50.0% | +25.0 pts [0.0, 50.0] |
| Mean cost per task | $0.709 | $0.408 | +$0.301 [0.166, 0.515] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 xhigh, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 71.4% | 57.1% | +14.3 pts [-28.6, 57.1] |
| Mean cost per task | $0.764 | $1.066 | −$0.303 [-0.509, -0.113] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
