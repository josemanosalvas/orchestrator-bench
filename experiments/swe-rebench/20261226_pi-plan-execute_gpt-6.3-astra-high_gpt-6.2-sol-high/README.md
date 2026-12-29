# SWE-rebench: gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json), [`ext-pi-astra63-high-sol62-high`](../../../harness/swebench/arms.json), [`mix-astra-high-sol-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 5 to 8 trials (median 7) per task.
- Resolved: 175 of 299 runs, 58.5% [44.5, 72.2] (95% interval).
- Task average: 58.6% [44.5, 72.7].
- Mean cost per run: $0.448.
- Time per run: median 213.2 s, mean 317.2 s.
- Ranked by judges: 27 sets (swe-rebench-pairs), 9 sets (swe-rebench-settings).
- Leaderboard: ranked 17 of 32 by task-average resolution rate.
- Void runs left out: 2.
- Infrastructure failures not retried under the same ID: 12.
- Set aside as outcome-dependent, 20 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 3 batches on different extension commits, with the planner prompt worded differently: 12 of astra63-sol (machine A); 219 of ext-pi-astra63-high-sol62-high (machine A); 68 of mix-astra-high-sol-high (machine A).
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-sol62-high` against gpt-6.3-astra high, its better model

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 58.2% | 60.5% | −2.3 pts [-11.4, 6.4] |
| Mean cost per task | $0.437 | $1.126 | −$0.689 [-0.912, -0.502] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 219 runs of ext-pi-astra63-high-sol62-high, of the entry's 299
- baseline: only the 220 runs of base-pi-astra63-high, of the entry's 232, from the pair's planned run (swe-rebench-astra63-sol62)

### `ext-pi-astra63-high-sol62-high` against gpt-6.2-sol high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.2-sol-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 58.2% | 56.8% | +1.4 pts [-3.2, 5.9] |
| Mean cost per task | $0.437 | $0.275 | +$0.162 [0.111, 0.219] |

Judges prefer the pair in 20.4% [12.0, 29.6] of judgements (27 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 219 runs of ext-pi-astra63-high-sol62-high, of the entry's 299

### `mix-astra-high-sol-high` against gpt-6.3-astra high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261212_pi_gpt-6.3-astra-high_pilot, 20261225_pi_gpt-6.3-astra-high.

### `mix-astra-high-sol-high` against gpt-6.2-sol high

The pair's planned run (swe-rebench-openai-shortlist) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

### `astra63-sol` against gpt-6.3-astra high

| 12 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 75.0% | 75.0% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $0.694 | $0.951 | −$0.257 [-0.477, -0.097] |

Judges prefer the pair in 61.1% [35.2, 83.3] of judgements (9 sets, swe-rebench-settings).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 12 runs of astra63-sol, of the entry's 299
- baseline: only the 12 runs of astra63-solo, of the entry's 232, from the pair's planned run (swe-rebench-astra-pilot)

### `astra63-sol` against gpt-6.2-sol high

The pair's planned run (swe-rebench-astra-pilot) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
