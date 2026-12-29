# SWE-rebench, 157 tasks: claude-opus-5-6 high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-haiku55-medium-b2`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 156/157 tasks, 1 trial per task.
- Resolved: 101 of 156 runs, 64.7% [57.0, 71.8] (95% interval).
- Mean cost per run: $0.311.
- Time per run: median 178.8 s, mean 279.6 s.
- Leaderboard: not ranked: it ran 156/157 tasks. No plan was posted before these runs, and the later ones were chosen after earlier results had been read.
- Void runs left out: 1.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 156 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 156 | 467 | — |
| Resolved | 64.7% | 60.0% | +4.7 pts [1.5, 8.1] |
| Mean cost per task | $0.311 | $0.458 | −$0.146 [-0.184, -0.109] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-haiku-5-5 medium

| 156 shared tasks | Pair | [Baseline](../20261224_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 156 | 156 | — |
| Resolved | 64.7% | 43.6% | +21.2 pts [14.7, 28.2] |
| Mean cost per task | $0.311 | $0.010 | +$0.301 [0.266, 0.339] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench-157/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
