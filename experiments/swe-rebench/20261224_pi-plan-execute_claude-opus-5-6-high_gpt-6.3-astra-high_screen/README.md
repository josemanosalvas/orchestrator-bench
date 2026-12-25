# SWE-rebench: claude-opus-5-6 high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-opus-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 28 of 44 runs, 63.6% [48.9, 76.2] (95% interval).
- Mean cost per run: $0.992.
- Time per run: median 243.2 s, mean 330.8 s.
- Leaderboard: ranked 8 of 29 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 63.6% | 60.9% | +2.7 pts [-2.3, 9.5] |
| Mean cost per task | $0.992 | $0.564 | +$0.429 [0.311, 0.560] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 63.6% | 63.6% | +0.0 pts [-6.8, 6.8] |
| Mean cost per task | $0.992 | $1.083 | −$0.090 [-0.297, 0.102] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
