# SWE-rebench: claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 5 trials per task.
- Resolved: 143 of 220 runs, 65.0% [51.4, 78.2] (95% interval).
- Mean cost per run: $0.819.
- Time per run: median 169.3 s, mean 305 s.
- Leaderboard: ranked 3 of 25 by task-average resolution rate.
- Retried infrastructure failures: 2.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 218 | — |
| Resolved | 65.0% | 64.5% | +0.5 pts [-2.3, 3.6] |
| Mean cost per task | $0.819 | $0.522 | +$0.297 [0.226, 0.370] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-pairs)

### Against claude-opus-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 65.0% | 60.9% | +4.1 pts [-5.0, 13.6] |
| Mean cost per task | $0.819 | $0.564 | +$0.256 [0.193, 0.322] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
