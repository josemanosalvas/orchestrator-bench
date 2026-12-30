# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json), [`sc63-astra-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 5 of 33 runs, 15.2% [2.9, 31.3] (95% interval).
- Task average: 17.6% [2.9, 35.3].
- Mean cost per run: $0.342.
- Time per run: median 112.1 s, mean 157.9 s.
- Ranked by judges: 2 sets (swe-rebench-pairs), 2 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 16 of ext-pi-astra63-high-sonnet56-medium-scr (machine B); 17 of sc63-astra-sonnet (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-sonnet56-medium-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261221_pi_gpt-6.3-astra-high, 20261225_pi_gpt-6.3-astra-high.

### `ext-pi-astra63-high-sonnet56-medium-scr` against claude-sonnet-5-6 medium

| 16 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 16 | 80 | — |
| Resolved | 12.5% | 8.8% | +3.8 pts [0.0, 11.2] |
| Mean cost per task | $0.323 | $0.188 | +$0.135 [0.084, 0.196] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 16 runs of ext-pi-astra63-high-sonnet56-medium-scr, of the entry's 33
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

### `sc63-astra-sonnet` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 17.6% | +0.0 pts [-17.6, 17.6] |
| Mean cost per task | $0.360 | $0.931 | −$0.571 [-0.867, -0.375] |

Judges prefer the pair in 50.0% [0.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 2 sets of swe-rebench-pairs-neon (pair preferred 50.0%)
- pair: only the 17 runs of sc63-astra-sonnet, of the entry's 33
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

### `sc63-astra-sonnet` against claude-sonnet-5-6 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 14.1% | +3.5 pts [-14.1, 21.2] |
| Mean cost per task | $0.360 | $0.190 | +$0.169 [0.109, 0.252] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of sc63-astra-sonnet, of the entry's 33
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
