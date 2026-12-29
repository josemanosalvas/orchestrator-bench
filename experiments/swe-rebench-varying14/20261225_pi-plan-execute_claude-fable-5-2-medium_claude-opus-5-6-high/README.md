# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 6 trials per task.
- Resolved: 53 of 84 runs, 63.1% [41.7, 83.3] (95% interval).
- Mean cost per run: $0.897.
- Time per run: median 184.6 s, mean 260.8 s.
- Ranked by judges: 7 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 14 of ext-pi-fable-medium-opus56-high-scr (machine B); 70 of ext-pi-fable-medium-opus56-high (machine B).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus56-high-scr` against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### `ext-pi-fable-medium-opus56-high-scr` against claude-opus-5-6 high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 64.3% | 48.6% | +15.7 pts [-4.3, 40.0] |
| Mean cost per task | $0.889 | $0.665 | +$0.225 [0.007, 0.425] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 14 runs of ext-pi-fable-medium-opus56-high-scr, of the entry's 84
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-opus56-high` against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### `ext-pi-fable-medium-opus56-high` against claude-opus-5-6 high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 70 | 70 | — |
| Resolved | 62.9% | 48.6% | +14.3 pts [-4.3, 35.7] |
| Mean cost per task | $0.899 | $0.665 | +$0.235 [0.121, 0.334] |

Judges prefer the pair in 21.4% [0.0, 50.0] of judgements (7 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 70 runs of ext-pi-fable-medium-opus56-high, of the entry's 84
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
