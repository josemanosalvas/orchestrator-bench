# SWE-rebench: claude-opus-5-6 low → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-low-sonnet56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $0.518.
- Time per run: median 261.7 s, mean 500.2 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set D). Estimated on all 44: ≈63.2% [47.4, 79.8], about place 10 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 low, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 50.0% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.518 | $0.408 | +$0.110 [-0.003, 0.270] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 high

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 50.0% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.518 | $0.407 | +$0.111 [0.001, 0.260] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 9 runs of base-pi-sonnet56-high-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
