# SWE-rebench: claude-opus-5-6 high → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 7 of 9 runs, 77.8% [45.3, 93.7] (95% interval).
- Mean cost per run: $0.940.
- Time per run: median 474.3 s, mean 887.5 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set C). Estimated on all 44: ≈68.4% [54.8, 85.0], about place 1 of the 27 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 50.0% | +25.0 pts [0.0, 62.5] |
| Mean cost per task | $1.008 | $0.547 | +$0.461 [0.244, 0.707] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-opus-5-6 xhigh, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 62.5% | +12.5 pts [-25.0, 50.0] |
| Mean cost per task | $1.008 | $1.070 | −$0.062 [-0.267, 0.140] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
