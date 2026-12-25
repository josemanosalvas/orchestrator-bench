# SWE-rebench: gpt-6.3-astra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`sc63-astra-luna`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 24 of 44 runs, 54.5% [40.1, 68.3] (95% interval).
- Mean cost per run: $0.288.
- Time per run: median 407.3 s, mean 535.6 s.
- Leaderboard: ranked 21 of 27 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 54.5% | 63.6% | −9.1 pts [-20.5, 0.0] |
| Mean cost per task | $0.288 | $1.083 | −$0.795 [-0.995, -0.611] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 44 runs of sc63-astra, of the entry's 56, from the pair's planned run (swe-rebench-astra63-screen)

### Against gpt-6-luna max

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 54.5% | 50.0% | +4.5 pts [-9.1, 15.9] |
| Mean cost per task | $0.288 | $0.026 | +$0.262 [0.205, 0.326] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
