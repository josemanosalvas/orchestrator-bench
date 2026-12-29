# SWE-rebench, 157 tasks: claude-opus-5-6 high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-sonnet56-medium-b1`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 157/157 tasks, 2 to 3 trials (median 3) per task.
- Resolved: 291 of 470 runs, 61.9% [54.7, 69.1] (95% interval).
- Task average: 62.0% [54.6, 69.2].
- Mean cost per run: $0.425.
- Time per run: median 139.4 s, mean 267.6 s.
- Leaderboard: not ranked: it ran 157/157 tasks. No plan was posted before these runs, and the later ones were chosen after earlier results had been read.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 470 | 470 | — |
| Resolved | 62.0% | 60.3% | +1.7 pts [-0.8, 4.5] |
| Mean cost per task | $0.426 | $0.463 | −$0.037 [-0.060, -0.014] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 470 | 470 | — |
| Resolved | 62.0% | 54.5% | +7.5 pts [4.1, 11.4] |
| Mean cost per task | $0.426 | $0.177 | +$0.248 [0.223, 0.275] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench-157/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
