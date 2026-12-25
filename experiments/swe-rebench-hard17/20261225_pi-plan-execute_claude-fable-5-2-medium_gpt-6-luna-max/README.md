# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 trials per task.
- Resolved: 26 of 85 runs, 30.6% [12.9, 50.6] (95% interval).
- Mean cost per run: $0.440.
- Time per run: median 274.7 s, mean 362.4 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 84 | — |
| Resolved | 30.6% | 21.2% | +9.4 pts [0.0, 21.2] |
| Mean cost per task | $0.440 | $0.445 | −$0.005 [-0.149, 0.114] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-luna)

### Against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
