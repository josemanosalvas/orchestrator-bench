# SWE-rebench: claude-opus-5-6 xhigh → claude-sonnet-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 5 of 9 runs, 55.6% [26.7, 81.1] (95% interval).
- Mean cost per run: $0.729.
- Time per run: median 588.4 s, mean 961 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set C). Estimated on all 44: ≈57.0% [37.7, 73.1], about place 18 of the 27 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 50.0% | 62.5% | −12.5 pts [-37.5, 0.0] |
| Mean cost per task | $0.778 | $1.070 | −$0.292 [-0.626, -0.021] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 high

| 9 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 55.6% | 55.6% | +0.0 pts [-29.9, 29.9] |
| Mean cost per task | $0.729 | $0.398 | +$0.331 [0.202, 0.494] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 9 runs of base-pi-sonnet56-high-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
