# SWE-rebench: claude-opus-5-6 medium → claude-opus-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-medium-opus56-medium-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/44 tasks, 1 trial per task.
- Resolved: 3 of 6 runs, 50.0% [18.8, 81.2] (95% interval).
- Mean cost per run: $0.638.
- Time per run: median 315.8 s, mean 379 s.
- Leaderboard: not ranked: it ran 6/44 tasks (task set K). Estimated on all 44: ≈60.7% [43.5, 76.9], about place 16 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 6/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 medium, its better model

| 6 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 50.0% | 50.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.638 | $0.470 | +$0.168 [0.009, 0.336] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
