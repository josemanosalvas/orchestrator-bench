# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 xhigh → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-high-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 3/14 tasks, 1 trial per task.
- Resolved: 3 of 3 runs, 100.0% [43.9, 100.0] (95% interval).
- Mean cost per run: $1.169.
- Time per run: median 342.4 s, mean 689.3 s.
- Leaderboard: unranked (task set G). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 3 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 100.0% | 66.7% | +33.3 pts [0.0, 100.0] |
| Mean cost per task | $1.169 | $1.307 | −$0.138 [-0.399, 0.043] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 3 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 100.0% | 33.3% | +66.7 pts [0.0, 100.0] |
| Mean cost per task | $1.169 | $0.584 | +$0.586 [0.146, 1.212] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 4 runs of base-pi-opus56-high-g, of the entry's 144, from the pair's planned run (swe-rebench-opus56-grid)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
