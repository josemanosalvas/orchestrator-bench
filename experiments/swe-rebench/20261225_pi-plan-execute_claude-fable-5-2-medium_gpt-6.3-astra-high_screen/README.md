# SWE-rebench: claude-fable-5-2 medium → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-fable-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 28 of 44 runs, 63.6% [48.9, 76.2] (95% interval).
- Mean cost per run: $0.925.
- Time per run: median 180.7 s, mean 251.2 s.
- Leaderboard: ranked 8 of 29 by task-average resolution rate.
- Retried infrastructure failures: 3.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 63.6% | 64.5% | −0.9 pts [-10.9, 9.5] |
| Mean cost per task | $0.925 | $0.522 | +$0.403 [0.284, 0.517] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 63.6% | 63.6% | +0.0 pts [-13.6, 13.6] |
| Mean cost per task | $0.925 | $1.083 | −$0.158 [-0.366, 0.017] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261212_pi_gpt-6.3-astra-high_pilot

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
