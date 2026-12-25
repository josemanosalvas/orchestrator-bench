# SWE-rebench: claude-opus-5-6 high → claude-opus-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 3 of 8 runs, 37.5% [13.7, 69.4] (95% interval).
- Mean cost per run: $0.717.
- Time per run: median 272.4 s, mean 897 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set D). Estimated on all 44: ≈50.0% [24.2, 69.3], about place 26 of the 27 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 27 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 37.5% | 50.0% | −12.5 pts [-37.5, 0.0] |
| Mean cost per task | $0.717 | $0.547 | +$0.169 [0.033, 0.361] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-opus-5-6 medium

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 42.9% | 57.1% | −14.3 pts [-42.9, 0.0] |
| Mean cost per task | $0.748 | $0.468 | +$0.280 [0.116, 0.505] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
