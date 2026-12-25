# SWE-rebench: claude-opus-5-6 xhigh → claude-sonnet-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 7/44 tasks, 1 trial per task.
- Resolved: 6 of 7 runs, 85.7% [48.7, 97.4] (95% interval).
- Mean cost per run: $1.298.
- Time per run: median 560.7 s, mean 965.2 s.
- Leaderboard: not ranked: it ran 7/44 tasks (task set E). Estimated on all 44: ≈72.3% [60.4, 92.2], about place 1 of the 24 ranked.

## Limitations

- No judge scores.
- Ran 7/44 tasks: the rate on all 44 is estimated from the 24 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 85.7% | 71.4% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $1.298 | $1.159 | +$0.139 [-0.088, 0.375] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 xhigh

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 85.7% | 57.1% | +28.6 pts [0.0, 57.1] |
| Mean cost per task | $1.298 | $0.712 | +$0.585 [0.257, 0.964] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
