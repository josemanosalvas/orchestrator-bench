# SWE-rebench, post-hoc hard subset (17 tasks): claude-sonnet-5-6 medium

Pi, plan-execute extension loaded with its loop off · [`base-pi-sonnet56-medium-g`](../../../harness/swebench/arms.json), [`base-pi-sonnet56-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 12 of 88 runs, 13.6% [0.0, 30.7] (95% interval).
- Task average: 13.7% [0.0, 31.4].
- Mean cost per run: $0.189.
- Time per run: median 149.4 s, mean 252.4 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 3 of base-pi-sonnet56-medium-g (machine A); 85 of base-pi-sonnet56-medium (machine C).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
