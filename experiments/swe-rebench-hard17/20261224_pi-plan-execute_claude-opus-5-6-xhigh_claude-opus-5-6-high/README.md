# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 xhigh → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 1 of 2 runs, 50.0% [9.5, 90.5] (95% interval).
- Mean cost per run: $0.770.
- Time per run: median 302.2 s, mean 302.2 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 2 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 50.0% | 0.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.770 | $0.587 | +$0.183 [0.043, 0.322] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 2 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 50.0% | 0.0% | +50.0 pts [0.0, 100.0] |
| Mean cost per task | $0.770 | $0.273 | +$0.496 [0.146, 0.847] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 3 runs of base-pi-opus56-high-g, of the entry's 173, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
