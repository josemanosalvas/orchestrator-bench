# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-opus56-high-scr`](../../../harness/swebench/arms.json), [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 3 of 32 runs, 9.4% [0.0, 20.0] (95% interval).
- Task average: 11.8% [0.0, 26.5].
- Mean cost per run: $0.595.
- Time per run: median 165.2 s, mean 305 s.
- Ranked by judges: 3 sets (swe-rebench-pairs), 2 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 15 of ext-pi-astra63-high-opus56-high-scr (machine B); 17 of sc63-astra-opus (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-astra63-high-opus56-high-scr` against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261221_pi_gpt-6.3-astra-high, 20261225_pi_gpt-6.3-astra-high.

### `ext-pi-astra63-high-opus56-high-scr` against claude-opus-5-6 high

| 15 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 75 | — |
| Resolved | 6.7% | 1.3% | +5.3 pts [-4.0, 20.0] |
| Mean cost per task | $0.614 | $0.574 | +$0.040 [-0.096, 0.162] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 15 runs of ext-pi-astra63-high-opus56-high-scr, of the entry's 32
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

### `sc63-astra-opus` against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 11.8% | 17.6% | −5.9 pts [-17.6, 0.0] |
| Mean cost per task | $0.578 | $0.931 | −$0.353 [-0.598, -0.179] |

Judges prefer the pair in 75.0% [50.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 2 sets of swe-rebench-pairs-neon (pair preferred 75.0%)
- pair: only the 17 runs of sc63-astra-opus, of the entry's 32
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

### `sc63-astra-opus` against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 11.8% | 12.9% | −1.2 pts [-18.8, 16.5] |
| Mean cost per task | $0.578 | $0.554 | +$0.024 [-0.109, 0.128] |

Judges prefer the pair in 50.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of sc63-astra-opus, of the entry's 32
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
