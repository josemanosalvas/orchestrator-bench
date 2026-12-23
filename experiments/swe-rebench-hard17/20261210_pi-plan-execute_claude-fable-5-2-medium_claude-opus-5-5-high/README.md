# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus-high-r2`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 6) per task.
- Resolved: 23 of 101 runs, 22.8% [6.9, 42.0] (95% interval).
- Task average: 22.5% [6.9, 41.2].
- Mean cost per run: $0.820.
- Time per run: median 151.8 s, mean 230.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 75.

## Limitations

- Pools 2 batches on different extension commits, with the planner and executor prompts worded differently: 17 of ext-pi-fable-medium-opus-high (2026-12-07, machine A, extension 93c1108); 84 of ext-pi-fable-medium-opus-high-r2 (2026-12-09 to 2026-12-10, machine C, extension e246eb3).
- 17 of 101 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty or versions.harness.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus-high` against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 34 | — |
| Resolved | 23.5% | 8.8% | +14.7 pts [2.9, 29.4] |
| Mean cost per task | $0.857 | $0.488 | +$0.369 [0.286, 0.454] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of ext-pi-fable-medium-opus-high, of the entry's 101
- baseline: only the 34 runs of base-pi-fable-medium, of the entry's 118, from outside any planned run, as the pair is

### `ext-pi-fable-medium-opus-high` against the executor alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 23.5% | 5.9% | +17.6 pts [-5.9, 41.2] |
| Mean cost per task | $0.857 | $0.418 | +$0.439 [0.301, 0.632] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of ext-pi-fable-medium-opus-high, of the entry's 101
- baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is

### `ext-pi-fable-medium-opus-high-r2` against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 84 | — |
| Resolved | 22.4% | 21.2% | +1.2 pts [-5.9, 9.4] |
| Mean cost per task | $0.816 | $0.445 | +$0.371 [0.306, 0.436] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 101
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 118, from the pair's planned run (swe-rebench-r2)

### `ext-pi-fable-medium-opus-high-r2` against the executor alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 85 | — |
| Resolved | 22.4% | 1.2% | +21.2 pts [5.9, 40.0] |
| Mean cost per task | $0.816 | $0.482 | +$0.334 [0.267, 0.403] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 101
- baseline: only the 85 runs of base-pi-r2, of the entry's 102, from the pair's planned run (swe-rebench-r2)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
