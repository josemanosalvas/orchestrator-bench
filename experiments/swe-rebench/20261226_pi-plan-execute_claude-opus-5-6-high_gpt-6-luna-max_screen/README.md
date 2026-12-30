# SWE-rebench: claude-opus-5-6 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`screen-opus56-high-luna6-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 43 of 68 runs, 63.2% [47.9, 77.9] (95% interval).
- Task average: 64.8% [50.0, 78.4].
- Mean cost per run: $0.451.
- Time per run: median 537 s, mean 686.3 s.
- Ranked by judges: 47 sets (swe-rebench-pairs), 27 sets (swe-rebench-pairs-neon).
- Leaderboard: ranked 5 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 220 | — |
| Resolved | 64.8% | 60.9% | +3.9 pts [-1.8, 11.4] |
| Mean cost per task | $0.472 | $0.564 | −$0.091 [-0.208, 0.021] |

Judges prefer the pair in 18.5% [8.3, 30.6] of judgements (27 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 27 sets of swe-rebench-pairs-neon (pair preferred 11.1%)
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

### Against gpt-6-luna max

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 44 | — |
| Resolved | 64.8% | 50.0% | +14.8 pts [2.3, 28.4] |
| Mean cost per task | $0.472 | $0.026 | +$0.447 [0.343, 0.566] |

Judges prefer the pair in 87.5% [78.8, 95.0] of judgements (20 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from sc63-luna, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
