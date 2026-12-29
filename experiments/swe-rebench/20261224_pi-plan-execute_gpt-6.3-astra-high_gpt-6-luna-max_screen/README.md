# SWE-rebench: gpt-6.3-astra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`sc63-astra-luna`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 24 of 44 runs, 54.5% [40.1, 68.3] (95% interval).
- Mean cost per run: $0.288.
- Time per run: median 407.3 s, mean 535.6 s.
- Ranked by judges: 42 sets (swe-rebench-pairs).
- Leaderboard: ranked 25 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 54.5% | 60.5% | −5.9 pts [-16.8, 4.5] |
| Mean cost per task | $0.288 | $1.126 | −$0.838 [-1.082, -0.620] |

Judges prefer the pair in 15.2% [5.4, 26.1] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the confirmation (swe-rebench-astra63-sol62)

### Against gpt-6-luna max

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 54.5% | 50.0% | +4.5 pts [-9.1, 15.9] |
| Mean cost per task | $0.288 | $0.026 | +$0.262 [0.205, 0.326] |

Judges prefer the pair in 93.4% [86.8, 98.7] of judgements (19 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
