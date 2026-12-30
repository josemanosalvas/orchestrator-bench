# SWE-rebench: claude-opus-5-6 high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-opus-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 28 of 44 runs, 63.6% [48.9, 76.2] (95% interval).
- Mean cost per run: $0.992.
- Time per run: median 243.2 s, mean 330.8 s.
- Ranked by judges: 54 sets (swe-rebench-pairs), 27 sets (swe-rebench-pairs-neon).
- Leaderboard: ranked 7 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 63.6% | 60.9% | +2.7 pts [-2.3, 9.5] |
| Mean cost per task | $0.992 | $0.564 | +$0.429 [0.311, 0.560] |

Judges prefer the pair in 33.3% [21.3, 45.4] of judgements (27 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 27 sets of swe-rebench-pairs-neon (pair preferred 25.9%)
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 63.6% | 60.5% | +3.2 pts [-4.5, 10.9] |
| Mean cost per task | $0.992 | $1.126 | −$0.134 [-0.408, 0.110] |

Judges prefer the pair in 59.3% [46.3, 72.2] of judgements (27 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
