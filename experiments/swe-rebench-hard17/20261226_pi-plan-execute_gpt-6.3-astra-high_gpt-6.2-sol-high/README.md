# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json), [`ext-pi-astra63-high-sol62-high`](../../../harness/swebench/arms.json), [`mix-astra-high-sol-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 7 to 9 trials (median 8) per task.
- Resolved: 21 of 133 runs, 15.8% [1.5, 34.1] (95% interval).
- Task average: 14.7% [1.5, 32.4].
- Mean cost per run: $0.411.
- Time per run: median 184.4 s, mean 229.4 s.
- Ranked by judges: 2 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.
- Infrastructure failures not retried under the same ID: 4.

## Limitations

- Pools 3 batches on different extension commits, with the planner prompt worded differently: 20 of astra63-sol (machine A); 85 of ext-pi-astra63-high-sol62-high (machine A); 28 of mix-astra-high-sol-high (machine A).
- Judges ranked its patches and gave no scores.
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
- pair: only the 20 runs of astra63-sol, of the entry's 133
- baseline: only the 19 runs of astra63-solo, of the entry's 104, from outside any planned run, as the pair is

### `astra63-sol` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 20 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [0.0, 24.7] |
| Mean cost per task | $0.580 | $0.250 | +$0.330 [0.243, 0.429] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 20 runs of astra63-sol, of the entry's 133

### `ext-pi-astra63-high-sol62-high` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 12.9% | 17.6% | −4.7 pts [-23.5, 12.9] |
| Mean cost per task | $0.382 | $0.931 | −$0.549 [-0.861, -0.342] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-astra63-high-sol62-high, of the entry's 133
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the pair's planned run (swe-rebench-astra63-sol62)

### `ext-pi-astra63-high-sol62-high` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 12.9% | 12.9% | +0.0 pts [-9.4, 8.2] |
| Mean cost per task | $0.382 | $0.250 | +$0.133 [0.062, 0.208] |

Judges prefer the pair in 12.5% [0.0, 25.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-astra63-high-sol62-high, of the entry's 133

### `mix-astra-high-sol-high` against gpt-6.3-astra high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261221_pi_gpt-6.3-astra-high, 20261225_pi_gpt-6.3-astra-high.

### `mix-astra-high-sol-high` against gpt-6.2-sol high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
