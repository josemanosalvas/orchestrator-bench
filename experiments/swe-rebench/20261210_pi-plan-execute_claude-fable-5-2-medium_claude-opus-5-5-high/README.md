# SWE-rebench: claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high-r2`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 4 to 5 trials (median 5) per task.
- Resolved: 143 of 219 runs, 65.3% [51.6, 78.4] (95% interval).
- Task average: 65.0% [51.4, 78.2].
- Mean cost per run: $0.870.
- Time per run: median 178.4 s, mean 279.5 s.
- Leaderboard: ranked 1 of 24 by task-average resolution rate.
- Void runs left out: 1.
- Retried infrastructure failures: 75.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 218 | — |
| Resolved | 65.0% | 64.5% | +0.5 pts [-2.7, 3.6] |
| Mean cost per task | $0.872 | $0.522 | +$0.350 [0.285, 0.416] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-5 high

| 44 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 65.0% | 57.3% | +7.7 pts [0.5, 16.8] |
| Mean cost per task | $0.872 | $0.540 | +$0.331 [0.272, 0.387] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-r2, of the entry's 264, from the pair's planned run (swe-rebench-r2)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
