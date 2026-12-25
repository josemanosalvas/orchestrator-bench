# SWE-rebench, post-hoc varying subset (14 tasks): claude-sonnet-5-6 medium

Pi, plan-execute extension loaded with its loop off · [`base-pi-sonnet56-medium-g`](../../../harness/swebench/arms.json), [`base-pi-sonnet56-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 14/14 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 34 of 74 runs, 45.9% [22.7, 70.7] (95% interval).
- Task average: 46.7% [22.9, 71.4].
- Mean cost per run: $0.238.
- Time per run: median 207.6 s, mean 473.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 2 batches: 4 of base-pi-sonnet56-medium-g (machine A); 70 of base-pi-sonnet56-medium (machine C).
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
