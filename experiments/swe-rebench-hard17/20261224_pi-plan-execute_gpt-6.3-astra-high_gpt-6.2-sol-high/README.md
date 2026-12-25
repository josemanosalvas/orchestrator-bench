# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json), [`sc63-astra-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 2 to 3 trials (median 2) per task.
- Resolved: 8 of 37 runs, 21.6% [5.1, 43.2] (95% interval).
- Task average: 20.6% [5.9, 41.2].
- Mean cost per run: $0.491.
- Time per run: median 189.2 s, mean 215 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.
- Infrastructure failures not retried under the same ID: 4.

## Limitations

- Pools 2 batches on different extension commits, with the planner prompt worded differently: 20 of astra63-sol (machine A); 17 of sc63-astra-sol (machine A).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `astra63-sol` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 20 | 19 | — |
| Resolved | 23.5% | 17.6% | +5.9 pts [0.0, 17.6] |
| Mean cost per task | $0.580 | $0.864 | −$0.284 [-0.407, -0.172] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 20 runs of astra63-sol, of the entry's 37
- baseline: only the 19 runs of astra63-solo, of the entry's 36, from outside any planned run, as the pair is

### `astra63-sol` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.2-sol-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 20 | 17 | — |
| Resolved | 23.5% | 5.9% | +17.6 pts [0.0, 35.3] |
| Mean cost per task | $0.580 | $0.248 | +$0.332 [0.240, 0.432] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 20 runs of astra63-sol, of the entry's 37

### `sc63-astra-sol` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 17.6% | 23.5% | −5.9 pts [-17.6, 0.0] |
| Mean cost per task | $0.351 | $0.842 | −$0.491 [-0.670, -0.325] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of sc63-astra-sol, of the entry's 37
- baseline: only the 17 runs of sc63-astra, of the entry's 36, from the pair's planned run (swe-rebench-astra63-screen)

### `sc63-astra-sol` against gpt-6.2-sol high

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.2-sol-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 17.6% | 5.9% | +11.8 pts [0.0, 29.4] |
| Mean cost per task | $0.351 | $0.248 | +$0.103 [0.044, 0.168] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of sc63-astra-sol, of the entry's 37

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
