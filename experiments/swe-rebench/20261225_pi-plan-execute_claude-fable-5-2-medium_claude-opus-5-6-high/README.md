# SWE-rebench: claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 6 trials per task.
- Resolved: 172 of 264 runs, 65.2% [51.5, 78.4] (95% interval).
- Mean cost per run: $0.815.
- Time per run: median 169.3 s, mean 310.6 s.
- Ranked by judges: 26 sets (swe-rebench-pairs).
- Leaderboard: ranked 4 of 32 by task-average resolution rate.
- Retried infrastructure failures: 2.

## Limitations

- Pools 2 batches: 44 of ext-pi-fable-medium-opus56-high-scr (machine B); 220 of ext-pi-fable-medium-opus56-high (machine B).
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus56-high-scr` against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 65.9% | 64.5% | +1.4 pts [-5.5, 7.3] |
| Mean cost per task | $0.795 | $0.522 | +$0.273 [0.176, 0.368] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of ext-pi-fable-medium-opus56-high-scr, of the entry's 264
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-opus56-high-scr` against claude-opus-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 220 | — |
| Resolved | 65.9% | 60.9% | +5.0 pts [-4.1, 15.0] |
| Mean cost per task | $0.795 | $0.564 | +$0.231 [0.137, 0.329] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of ext-pi-fable-medium-opus56-high-scr, of the entry's 264
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-opus56-high` against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 218 | — |
| Resolved | 65.0% | 64.5% | +0.5 pts [-2.3, 3.6] |
| Mean cost per task | $0.819 | $0.522 | +$0.297 [0.226, 0.370] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-fable-medium-opus56-high, of the entry's 264
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-pairs)

### `ext-pi-fable-medium-opus56-high` against claude-opus-5-6 high

| 44 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 220 | — |
| Resolved | 65.0% | 60.9% | +4.1 pts [-5.0, 13.6] |
| Mean cost per task | $0.819 | $0.564 | +$0.256 [0.193, 0.322] |

Judges prefer the pair in 11.5% [3.8, 21.2] of judgements (26 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-fable-medium-opus56-high, of the entry's 264
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
