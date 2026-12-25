# SWE-rebench: gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json), [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 40 of 78 runs, 51.3% [37.0, 65.8] (95% interval).
- Task average: 56.8% [43.2, 70.5].
- Mean cost per run: $0.355.
- Time per run: median 118.1 s, mean 231.9 s.
- Leaderboard: ranked 18 of 27 by task-average resolution rate.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 34 of ext-pi-astra63-high-sonnet56-medium-scr (machine B); 44 of sc63-astra-sonnet (machine A).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `sc63-astra-sonnet` against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 59.1% | 63.6% | −4.5 pts [-13.6, 4.5] |
| Mean cost per task | $0.366 | $1.083 | −$0.717 [-0.899, -0.556] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of sc63-astra-sonnet, of the entry's 78
- baseline: only the 44 runs of sc63-astra, of the entry's 56, from the pair's planned run (swe-rebench-astra63-screen)

### `sc63-astra-sonnet` against claude-sonnet-5-6 medium

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 59.1% | 59.1% | −0.0 pts [-9.1, 8.2] |
| Mean cost per task | $0.366 | $0.206 | +$0.159 [0.112, 0.220] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of sc63-astra-sonnet, of the entry's 78
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

### `ext-pi-astra63-high-sonnet56-medium-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261212_pi_gpt-6.3-astra-high_pilot, 20261224_pi_gpt-6.3-astra-high_screen.

### `ext-pi-astra63-high-sonnet56-medium-scr` against claude-sonnet-5-6 medium

| 34 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 34 | 170 | — |
| Resolved | 41.2% | 47.1% | −5.9 pts [-17.1, 3.5] |
| Mean cost per task | $0.341 | $0.193 | +$0.148 [0.110, 0.191] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 34 runs of ext-pi-astra63-high-sonnet56-medium-scr, of the entry's 78
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
