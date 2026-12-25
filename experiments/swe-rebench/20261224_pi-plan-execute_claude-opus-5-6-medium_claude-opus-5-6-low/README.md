# SWE-rebench: claude-opus-5-6 medium → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 7/44 tasks, 1 trial per task.
- Resolved: 5 of 7 runs, 71.4% [35.9, 91.8] (95% interval).
- Mean cost per run: $0.524.
- Time per run: median 300.8 s, mean 358.3 s.
- Leaderboard: not ranked: it ran 7/44 tasks (task set F). Estimated on all 44: ≈66.6% [50.6, 86.0], about place 1 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 7/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 6 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 66.7% | 50.0% | +16.7 pts [0.0, 50.0] |
| Mean cost per task | $0.569 | $0.470 | +$0.099 [-0.037, 0.278] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 low

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 71.4% | 57.1% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $0.524 | $0.438 | +$0.086 [0.009, 0.199] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
