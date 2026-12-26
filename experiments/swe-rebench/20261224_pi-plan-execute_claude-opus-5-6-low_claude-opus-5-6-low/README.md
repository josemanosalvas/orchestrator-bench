# SWE-rebench: claude-opus-5-6 low → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 5 of 9 runs, 55.6% [26.7, 81.1] (95% interval).
- Mean cost per run: $0.476.
- Time per run: median 177 s, mean 555.1 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set C). Estimated on all 44: ≈57.0% [33.4, 75.9], about place 19 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 9 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 55.6% | 55.6% | +0.0 pts [-33.3, 33.3] |
| Mean cost per task | $0.476 | $0.421 | +$0.055 [-0.000, 0.109] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
