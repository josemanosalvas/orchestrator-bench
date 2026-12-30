# SWE-rebench: gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-opus56-high-scr`](../../../harness/swebench/arms.json), [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 1) per task.
- Resolved: 26 of 62 runs, 41.9% [29.0, 56.7] (95% interval).
- Task average: 55.7% [40.9, 69.3].
- Mean cost per run: $0.751.
- Time per run: median 175.9 s, mean 375 s.
- Ranked by judges: 47 sets (swe-rebench-pairs), 24 sets (swe-rebench-pairs-neon).
- Leaderboard: ranked 22 of 32 by task-average resolution rate.

## Limitations

- Pools 2 batches: 18 of ext-pi-astra63-high-opus56-high-scr (machine B); 44 of sc63-astra-opus (machine A).
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `sc63-astra-opus` against gpt-6.3-astra high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 54.5% | 60.5% | −5.9 pts [-15.0, 1.8] |
| Mean cost per task | $0.709 | $1.126 | −$0.417 [-0.582, -0.270] |

Judges prefer the pair in 57.3% [41.7, 72.9] of judgements (24 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 24 sets of swe-rebench-pairs-neon (pair preferred 64.6%)
- pair: only the 44 runs of sc63-astra-opus, of the entry's 62
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the confirmation (swe-rebench-astra63-sol62)

### `sc63-astra-opus` against claude-opus-5-6 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 54.5% | 60.9% | −6.4 pts [-15.9, 2.3] |
| Mean cost per task | $0.709 | $0.564 | +$0.145 [0.027, 0.281] |

Judges prefer the pair in 37.0% [23.9, 51.1] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of sc63-astra-opus, of the entry's 62
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

### `ext-pi-astra63-high-opus56-high-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261212_pi_gpt-6.3-astra-high_pilot, 20261225_pi_gpt-6.3-astra-high.

### `ext-pi-astra63-high-opus56-high-scr` against claude-opus-5-6 high

| 18 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 90 | — |
| Resolved | 11.1% | 4.4% | +6.7 pts [-5.6, 23.3] |
| Mean cost per task | $0.854 | $0.632 | +$0.222 [0.004, 0.488] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 18 runs of ext-pi-astra63-high-opus56-high-scr, of the entry's 62
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
