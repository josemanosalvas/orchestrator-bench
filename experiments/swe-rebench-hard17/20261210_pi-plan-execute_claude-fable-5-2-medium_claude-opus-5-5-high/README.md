# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high-r2`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 4 to 5 trials (median 5) per task.
- Resolved: 19 of 84 runs, 22.6% [6.0, 41.2] (95% interval).
- Task average: 22.4% [5.9, 41.2].
- Mean cost per run: $0.812.
- Time per run: median 151.1 s, mean 221.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 75.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 84 | — |
| Resolved | 22.4% | 21.2% | +1.2 pts [-5.9, 9.4] |
| Mean cost per task | $0.816 | $0.445 | +$0.371 [0.306, 0.436] |

No shared judged sets.

- baseline from the pair's planned run (swe-rebench-r2); also matching, not used: 20261207_pi_claude-fable-5-2-medium

### Against the executor alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 84 | 85 | — |
| Resolved | 22.4% | 1.2% | +21.2 pts [5.9, 40.0] |
| Mean cost per task | $0.816 | $0.482 | +$0.334 [0.267, 0.403] |

No shared judged sets.

- baseline from the pair's planned run (swe-rebench-r2); also matching, not used: 20261207_pi_claude-opus-5-5-high

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
