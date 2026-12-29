# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sol62-high`](../../../harness/swebench/arms.json), [`mix-astra-high-sol-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 7 trials per task.
- Resolved: 51 of 98 runs, 52.0% [26.5, 76.5] (95% interval).
- Mean cost per run: $0.472.
- Time per run: median 209.9 s, mean 314.9 s.
- Ranked by judges: 8 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 70 of ext-pi-astra63-high-sol62-high (machine A); 28 of mix-astra-high-sol-high (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-sol62-high` against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 51.4% | 45.7% | +5.7 pts [-5.7, 22.9] |
| Mean cost per task | $0.479 | $1.392 | −$0.913 [-1.357, -0.542] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-astra63-high-sol62-high, of the entry's 98

### `ext-pi-astra63-high-sol62-high` against gpt-6.2-sol high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 51.4% | 50.0% | +1.4 pts [-7.1, 10.0] |
| Mean cost per task | $0.479 | $0.332 | +$0.148 [0.055, 0.252] |

Judges prefer the pair in 21.9% [6.3, 40.6] of judgements (8 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-astra63-high-sol62-high, of the entry's 98

### `mix-astra-high-sol-high` against gpt-6.3-astra high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.3-astra-high.

### `mix-astra-high-sol-high` against gpt-6.2-sol high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
