# SWE-rebench: claude-fable-5-2 medium → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-fable-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 28 of 44 runs, 63.6% [48.9, 76.2] (95% interval).
- Mean cost per run: $0.925.
- Time per run: median 180.7 s, mean 251.2 s.
- Ranked by judges: 23 sets (swe-rebench-pairs).
- Leaderboard: ranked 7 of 32 by task-average resolution rate.
- Retried infrastructure failures: 3.

## Limitations

- Judges ranked its patches and gave no scores.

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

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 63.6% | 60.5% | +3.2 pts [-10.5, 17.3] |
| Mean cost per task | $0.925 | $1.126 | −$0.201 [-0.465, 0.013] |

Judges prefer the pair in 18.5% [6.5, 31.5] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
