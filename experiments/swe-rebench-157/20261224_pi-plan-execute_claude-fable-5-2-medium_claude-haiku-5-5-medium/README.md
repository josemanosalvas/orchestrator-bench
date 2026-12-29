# SWE-rebench, 157 tasks: claude-fable-5-2 medium → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-haiku55-medium-b2`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 157/157 tasks, 1 trial per task.
- Resolved: 93 of 157 runs, 59.2% [51.4, 66.6] (95% interval).
- Mean cost per run: $0.365.
- Time per run: median 101.1 s, mean 189.7 s.
- Leaderboard: not ranked: it ran 157/157 tasks. No plan was posted before these runs, and the later ones were chosen after earlier results had been read.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 157 | 470 | — |
| Resolved | 59.2% | 58.4% | +0.8 pts [-2.5, 4.2] |
| Mean cost per task | $0.365 | $0.416 | −$0.051 [-0.087, -0.015] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-haiku-5-5 medium

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 157 | 157 | — |
| Resolved | 59.2% | 43.9% | +15.3 pts [8.9, 21.7] |
| Mean cost per task | $0.365 | $0.010 | +$0.355 [0.317, 0.396] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench-157/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
