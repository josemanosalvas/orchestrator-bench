# SWE-rebench, post-hoc varying subset (14 tasks): claude-sonnet-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-sonnet56-high-g`](../../../harness/swebench/arms.json), [`base-pi-sonnet56-high`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 14/14 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 33 of 74 runs, 44.6% [21.6, 68.5] (95% interval).
- Task average: 45.2% [22.4, 68.6].
- Mean cost per run: $0.408.
- Time per run: median 304.5 s, mean 621.3 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 2.

## Limitations

- Pools 2 batches: 4 of base-pi-sonnet56-high-g (machine A); 70 of base-pi-sonnet56-high (machine C).
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
