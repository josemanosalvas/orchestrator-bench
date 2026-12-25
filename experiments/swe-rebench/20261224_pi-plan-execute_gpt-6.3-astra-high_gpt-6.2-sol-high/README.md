# SWE-rebench: gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json), [`sc63-astra-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 1) per task.
- Resolved: 36 of 56 runs, 64.3% [49.1, 78.0] (95% interval).
- Task average: 61.4% [47.7, 75.0].
- Mean cost per run: $0.479.
- Time per run: median 224.2 s, mean 309.9 s.
- Ranked by judges: 9 sets (swe-rebench-settings).
- Leaderboard: ranked 12 of 27 by task-average resolution rate.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 12.
- Set aside as outcome-dependent, 20 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 2 batches on different extension commits, with the planner prompt worded differently: 12 of astra63-sol (machine A); 44 of sc63-astra-sol (machine A).
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `sc63-astra-sol` against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 61.4% | 63.6% | −2.3 pts [-11.4, 4.5] |
| Mean cost per task | $0.421 | $1.083 | −$0.662 [-0.818, -0.517] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of sc63-astra-sol, of the entry's 56
- baseline: only the 44 runs of sc63-astra, of the entry's 56, from the pair's planned run (swe-rebench-astra63-screen)

### `sc63-astra-sol` against gpt-6.2-sol high

| 44 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.2-sol-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 61.4% | 54.5% | +6.8 pts [0.0, 15.9] |
| Mean cost per task | $0.421 | $0.282 | +$0.139 [0.080, 0.212] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of sc63-astra-sol, of the entry's 56

### `astra63-sol` against gpt-6.3-astra high

| 12 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 75.0% | 75.0% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $0.694 | $0.951 | −$0.257 [-0.477, -0.097] |

Judges prefer the pair in 61.1% [35.2, 83.3] of judgements (9 sets, swe-rebench-settings).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 12 runs of astra63-sol, of the entry's 56
- baseline: only the 12 runs of astra63-solo, of the entry's 56, from the pair's planned run (swe-rebench-astra-pilot)

### `astra63-sol` against gpt-6.2-sol high

The pair's planned run (swe-rebench-astra-pilot) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261224_pi_gpt-6.2-sol-high_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
