# SWE-rebench: claude-opus-5-6 high → claude-sonnet-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/44 tasks, 1 trial per task.
- Resolved: 6 of 9 runs, 66.7% [35.4, 87.9] (95% interval).
- Mean cost per run: $0.491.
- Time per run: median 351.6 s, mean 692.2 s.
- Leaderboard: not ranked: it ran 9/44 tasks (task set A). Estimated on all 44: ≈63.1% [43.2, 81.4], about place 10 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 9/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 50.0% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.524 | $0.547 | −$0.024 [-0.164, 0.149] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

### Against claude-sonnet-5-6 low

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 75.0% | 62.5% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.514 | $0.190 | +$0.324 [0.186, 0.516] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
