# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/14 tasks, 1 trial per task.
- Resolved: 1 of 4 runs, 25.0% [4.6, 69.9] (95% interval).
- Mean cost per run: $0.788.
- Time per run: median 253.9 s, mean 669.3 s.
- Leaderboard: unranked (task set B). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 25.0% | 25.0% | +0.0 pts [-49.0, 49.0] |
| Mean cost per task | $0.788 | $0.517 | +$0.271 [0.146, 0.439] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 74, from the pair's planned run (swe-rebench-opus56-grid)

### Against the executor alone

| 4 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 4 | 4 | — |
| Resolved | 25.0% | 25.0% | +0.0 pts [-49.0, 49.0] |
| Mean cost per task | $0.788 | $0.517 | +$0.271 [0.146, 0.439] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 74, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
