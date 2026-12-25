# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json), [`ext-pi-astra63-high-sol62-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 6 to 7 trials (median 6) per task.
- Resolved: 16 of 105 runs, 15.2% [1.9, 32.7] (95% interval).
- Task average: 14.7% [1.0, 31.4].
- Mean cost per run: $0.425.
- Time per run: median 183.5 s, mean 225.6 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.
- Infrastructure failures not retried under the same ID: 4.

## Limitations

- Pools 2 batches on different extension commits, with the planner prompt worded differently: 20 of astra63-sol (machine A); 85 of ext-pi-astra63-high-sol62-high (machine A).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `astra63-sol` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 20 | 19 | — |
| Resolved | 23.5% | 17.6% | +5.9 pts [0.0, 17.6] |
| Mean cost per task | $0.580 | $0.864 | −$0.284 [-0.407, -0.172] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 20 runs of astra63-sol, of the entry's 105
- baseline: only the 19 runs of astra63-solo, of the entry's 104, from outside any planned run, as the pair is

### `astra63-sol` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 20 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [0.0, 24.7] |
| Mean cost per task | $0.580 | $0.250 | +$0.330 [0.243, 0.429] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 20 runs of astra63-sol, of the entry's 105

### `ext-pi-astra63-high-sol62-high` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 12.9% | 17.6% | −4.7 pts [-23.5, 12.9] |
| Mean cost per task | $0.382 | $0.931 | −$0.549 [-0.861, -0.342] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-astra63-high-sol62-high, of the entry's 105
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the pair's planned run (swe-rebench-astra63-sol62)

### `ext-pi-astra63-high-sol62-high` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 12.9% | 12.9% | +0.0 pts [-9.4, 8.2] |
| Mean cost per task | $0.382 | $0.250 | +$0.133 [0.062, 0.208] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-astra63-high-sol62-high, of the entry's 105

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
