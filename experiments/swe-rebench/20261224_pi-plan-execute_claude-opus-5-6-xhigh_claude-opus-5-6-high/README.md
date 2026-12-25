# SWE-rebench: claude-opus-5-6 xhigh → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 7 of 8 runs, 87.5% [52.9, 97.8] (95% interval).
- Mean cost per run: $0.999.
- Time per run: median 646.6 s, mean 993.9 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set C). Estimated on all 44: ≈70.3% [57.3, 88.4], about place 1 of the 11 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 11 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 85.7% | 71.4% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $1.082 | $1.159 | −$0.077 [-0.232, 0.090] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 7 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 85.7% | 57.1% | +28.6 pts [0.0, 71.4] |
| Mean cost per task | $1.082 | $0.580 | +$0.502 [0.257, 0.794] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
