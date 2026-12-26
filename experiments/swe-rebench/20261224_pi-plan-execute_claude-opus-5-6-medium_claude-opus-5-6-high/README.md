# SWE-rebench: claude-opus-5-6 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $0.577.
- Time per run: median 380.5 s, mean 685.9 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set E). Estimated on all 44: ≈60.6% [45.2, 75.7], about place 14 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.614 | $0.468 | +$0.147 [0.079, 0.208] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 7 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 57.1% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $0.614 | $0.580 | +$0.034 [-0.014, 0.078] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 8 runs of base-pi-opus56-high-g, of the entry's 448, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
