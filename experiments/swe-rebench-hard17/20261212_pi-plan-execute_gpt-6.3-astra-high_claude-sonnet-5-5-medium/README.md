# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`astra63-sonnet`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 0 of 2 runs, 0.0% [0.0, 65.8] (95% interval).
- Mean cost per run: $0.850.
- Time per run: median 240.7 s, mean 240.7 s.
- Leaderboard: unranked (task set E). Compare only within this task set.
- Infrastructure failures not retried under the same ID: 1.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 2 shared tasks | Pair | [Baseline](../20261221_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 4 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $0.850 | $1.364 | −$0.513 [-0.866, -0.161] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from outside any planned run, as the pair is; also matching, not used: 20261224_pi_gpt-6.3-astra-high_screen

### Against claude-sonnet-5-5 medium

No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
