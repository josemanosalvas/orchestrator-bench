# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-opus56-high-scr`](../../../harness/swebench/arms.json), [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 7 of 22 runs, 31.8% [13.6, 55.0] (95% interval).
- Task average: 42.9% [17.9, 67.9].
- Mean cost per run: $0.900.
- Time per run: median 244.3 s, mean 409.8 s.
- Ranked by judges: 10 sets (swe-rebench-pairs), 5 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 8 of ext-pi-astra63-high-opus56-high-scr (machine B); 14 of sc63-astra-opus (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-opus56-high-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.3-astra-high.

### `ext-pi-astra63-high-opus56-high-scr` against claude-opus-5-6 high

| 8 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 40 | — |
| Resolved | 25.0% | 10.0% | +15.0 pts [-12.5, 47.5] |
| Mean cost per task | $1.096 | $0.732 | +$0.364 [-0.038, 0.874] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 8 runs of ext-pi-astra63-high-opus56-high-scr, of the entry's 22
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

### `sc63-astra-opus` against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 35.7% | 45.7% | −10.0 pts [-27.1, 0.0] |
| Mean cost per task | $0.788 | $1.392 | −$0.604 [-0.956, -0.301] |

Judges prefer the pair in 20.0% [0.0, 40.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 5 sets of swe-rebench-pairs-neon (pair preferred 50.0%)
- pair: only the 14 runs of sc63-astra-opus, of the entry's 22
- baseline from the confirmation (swe-rebench-astra63-sol62)

### `sc63-astra-opus` against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 35.7% | 48.6% | −12.9 pts [-28.6, -1.4] |
| Mean cost per task | $0.788 | $0.665 | +$0.123 [-0.096, 0.345] |

Judges prefer the pair in 20.0% [0.0, 40.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 14 runs of sc63-astra-opus, of the entry's 22
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
