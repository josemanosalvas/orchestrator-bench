# SWE-rebench: claude-opus-5-6 xhigh → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-sonnet56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $0.556.
- Time per run: median 514.7 s, mean 889.5 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set E). Estimated on all 44: ≈60.3% [44.6, 75.4], about place 14 of the 27 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 71.4% | −14.3 pts [-42.9, 0.0] |
| Mean cost per task | $0.587 | $1.159 | −$0.572 [-1.064, -0.189] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-32.4, 32.4] |
| Mean cost per task | $0.556 | $0.235 | +$0.322 [0.216, 0.455] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 9 runs of base-pi-sonnet56-medium-g, of the entry's 229, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
