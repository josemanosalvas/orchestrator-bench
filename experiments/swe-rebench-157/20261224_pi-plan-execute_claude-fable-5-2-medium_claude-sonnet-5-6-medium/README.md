# SWE-rebench, 157 tasks: claude-fable-5-2 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet56-medium-b1`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 157/157 tasks, 2 to 3 trials (median 3) per task.
- Resolved: 282 of 470 runs, 60.0% [52.6, 67.4] (95% interval).
- Task average: 60.1% [52.7, 67.3].
- Mean cost per run: $0.446.
- Time per run: median 108.2 s, mean 214.3 s.
- Leaderboard: not ranked: it ran 157/157 tasks. No plan was posted before these runs, and the later ones were chosen after earlier results had been read.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 470 | 470 | — |
| Resolved | 60.1% | 58.4% | +1.7 pts [-1.3, 4.7] |
| Mean cost per task | $0.446 | $0.416 | +$0.029 [-0.003, 0.062] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-6 medium

| 157 shared tasks | Pair | [Baseline](../20261224_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 470 | 470 | — |
| Resolved | 60.1% | 54.5% | +5.6 pts [0.6, 10.6] |
| Mean cost per task | $0.446 | $0.177 | +$0.268 [0.238, 0.300] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench-157/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
