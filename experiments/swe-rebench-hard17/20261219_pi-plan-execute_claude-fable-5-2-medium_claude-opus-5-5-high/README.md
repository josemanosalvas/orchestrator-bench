# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high-r2`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 to 8 trials (median 6) per task.
- Resolved: 23 of 105 runs, 21.9% [6.5, 41.3] (95% interval).
- Task average: 22.3% [6.1, 41.2].
- Mean cost per run: $0.856.
- Time per run: median 161.2 s, mean 239.4 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 30.

## Limitations

- Pools 2 batches on different extension commits, with the planner and executor prompts worded differently: 84 of ext-pi-fable-medium-opus-high-r2 (machine C); 21 of ext-pi-fable-medium-opus-high (machine A).
- 17 of 105 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus-high-r2` against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 84 | — |
| Resolved | 22.4% | 21.2% | +1.2 pts [-5.9, 9.4] |
| Mean cost per task | $0.816 | $0.445 | +$0.371 [0.306, 0.436] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 105
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from the pair's planned run (swe-rebench-r2)

### `ext-pi-fable-medium-opus-high-r2` against claude-opus-5-5 high

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 85 | — |
| Resolved | 22.4% | 1.2% | +21.2 pts [5.9, 40.0] |
| Mean cost per task | $0.816 | $0.482 | +$0.334 [0.267, 0.403] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 105
- baseline: only the 85 runs of base-pi-r2, of the entry's 102, from the pair's planned run (swe-rebench-r2)

### `ext-pi-fable-medium-opus-high` against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 21 | 49 | — |
| Resolved | 23.5% | 13.7% | +9.8 pts [-2.0, 23.5] |
| Mean cost per task | $0.857 | $0.498 | +$0.359 [0.281, 0.438] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 81% of runs, single 69%
- pair: only the 21 runs of ext-pi-fable-medium-opus-high, of the entry's 105
- baseline: only the 49 runs of base-pi-fable-medium, of the entry's 133, from outside any planned run, as the pair is

### `ext-pi-fable-medium-opus-high` against claude-opus-5-5 high

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 21 | 17 | — |
| Resolved | 23.5% | 5.9% | +17.6 pts [-5.9, 41.2] |
| Mean cost per task | $0.857 | $0.418 | +$0.439 [0.305, 0.624] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 81% of runs, single 100%
- pair: only the 21 runs of ext-pi-fable-medium-opus-high, of the entry's 105
- baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
