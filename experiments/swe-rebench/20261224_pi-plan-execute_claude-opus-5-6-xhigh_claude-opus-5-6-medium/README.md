# SWE-rebench: claude-opus-5-6 xhigh → claude-opus-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 6 of 9 runs, 66.7% [35.4, 87.9] (95% interval).
- Mean cost per run: $0.701.
- Time per run: median 410.3 s, mean 646 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set B). Estimated on all 44: ≈63.1% [42.9, 81.7], about place 10 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-37.5, 37.5] |
| Mean cost per task | $0.745 | $1.070 | −$0.325 [-0.756, -0.009] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 medium

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 71.4% | 57.1% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $0.770 | $0.468 | +$0.302 [0.134, 0.515] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
