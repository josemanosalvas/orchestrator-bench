# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 1) per task.
- Resolved: 5 of 18 runs, 27.8% [5.9, 50.0] (95% interval).
- Task average: 23.5% [5.9, 47.1].
- Mean cost per run: $0.584.
- Time per run: median 176.3 s, mean 196.7 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.
- Retried infrastructure failures: 3.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261221_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 17 | — |
| Resolved | 23.5% | 17.6% | +5.9 pts [0.0, 17.6] |
| Mean cost per task | $0.584 | $0.850 | −$0.266 [-0.368, -0.171] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against the executor alone

No match for gpt-6.2-sol at high, alone, in pi. No single-model configuration of gpt-6.2-sol at high in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
