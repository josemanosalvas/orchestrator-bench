# SWE-rebench: claude-opus-5-6 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 6 of 9 runs, 66.7% [35.4, 87.9] (95% interval).
- Mean cost per run: $0.438.
- Time per run: median 155.1 s, mean 680.2 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set A). Estimated on all 44: ≈63.1% [48.3, 78.9], about place 10 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.481 | $0.468 | +$0.013 [-0.136, 0.180] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 9 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 9 | 9 | — |
| Resolved | 66.7% | 55.6% | +11.1 pts [0.0, 33.3] |
| Mean cost per task | $0.438 | $0.225 | +$0.212 [0.088, 0.375] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 9 runs of base-pi-sonnet56-medium-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
