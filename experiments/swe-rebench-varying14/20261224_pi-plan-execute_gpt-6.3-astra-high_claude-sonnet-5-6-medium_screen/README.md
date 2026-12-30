# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json), [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 9 of 24 runs, 37.5% [15.4, 63.6] (95% interval).
- Task average: 46.4% [21.4, 71.4].
- Mean cost per run: $0.418.
- Time per run: median 138.6 s, mean 181.4 s.
- Ranked by judges: 6 sets (swe-rebench-pairs), 6 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 10 of ext-pi-astra63-high-sonnet56-medium-scr (machine B); 14 of sc63-astra-sonnet (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-sonnet56-medium-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.3-astra-high.

### `ext-pi-astra63-high-sonnet56-medium-scr` against claude-sonnet-5-6 medium

| 10 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 10 | 50 | — |
| Resolved | 20.0% | 26.0% | −6.0 pts [-32.0, 16.0] |
| Mean cost per task | $0.420 | $0.203 | +$0.217 [0.112, 0.329] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 10 runs of ext-pi-astra63-high-sonnet56-medium-scr, of the entry's 24
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

### `sc63-astra-sonnet` against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 50.0% | 45.7% | +4.3 pts [-17.1, 25.7] |
| Mean cost per task | $0.417 | $1.392 | −$0.976 [-1.490, -0.569] |

Judges prefer the pair in 25.0% [0.0, 58.3] of judgements (6 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 6 sets of swe-rebench-pairs-neon (pair preferred 16.7%)
- pair: only the 14 runs of sc63-astra-sonnet, of the entry's 24
- baseline from the confirmation (swe-rebench-astra63-sol62)

### `sc63-astra-sonnet` against claude-sonnet-5-6 medium, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 50.0% | 47.1% | +2.9 pts [-4.3, 12.9] |
| Mean cost per task | $0.417 | $0.238 | +$0.179 [0.094, 0.285] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 14 runs of sc63-astra-sonnet, of the entry's 24
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
