# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 6 trials per task.
- Resolved: 24 of 102 runs, 23.5% [6.9, 42.2] (95% interval).
- Mean cost per run: $0.765.
- Time per run: median 135.3 s, mean 190.7 s.
- Ranked by judges: 2 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 17 of ext-pi-fable-medium-opus56-high-scr (machine B); 85 of ext-pi-fable-medium-opus56-high (machine B).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus56-high-scr` against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 23.5% | 21.2% | +2.4 pts [-15.3, 17.6] |
| Mean cost per task | $0.713 | $0.445 | +$0.268 [0.172, 0.363] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of ext-pi-fable-medium-opus56-high-scr, of the entry's 102
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-opus56-high-scr` against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [-11.8, 32.9] |
| Mean cost per task | $0.713 | $0.554 | +$0.159 [-0.001, 0.304] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of ext-pi-fable-medium-opus56-high-scr, of the entry's 102
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-opus56-high` against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 84 | — |
| Resolved | 23.5% | 21.2% | +2.4 pts [-4.7, 9.4] |
| Mean cost per task | $0.776 | $0.445 | +$0.331 [0.273, 0.385] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-fable-medium-opus56-high, of the entry's 102
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-pairs)

### `ext-pi-fable-medium-opus56-high` against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [-9.4, 31.8] |
| Mean cost per task | $0.776 | $0.554 | +$0.222 [0.118, 0.309] |

Judges prefer the pair in 50.0% [0.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-fable-medium-opus56-high, of the entry's 102
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
