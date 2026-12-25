# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.2-astra high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`astra62-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 0 of 2 runs, 0.0% [0.0, 65.8] (95% interval).
- Mean cost per run: $0.715.
- Time per run: median 235.5 s, mean 235.5 s.
- Leaderboard: unranked (task set G). Compare only within this task set.
- Infrastructure failures not retried under the same ID: 1.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.2-astra high

| 2 shared tasks | Pair | [Baseline](../20261212_pi_gpt-6.2-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.715 | $1.450 | −$0.735 [-1.401, -0.068] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-5 medium

No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
