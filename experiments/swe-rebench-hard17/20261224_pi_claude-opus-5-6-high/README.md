# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-opus56-high`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-g`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 11 of 88 runs, 12.5% [0.0, 29.4] (95% interval).
- Task average: 12.7% [0.0, 30.4].
- Mean cost per run: $0.545.
- Time per run: median 167.3 s, mean 397.1 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches on different extension commits: 85 of base-pi-opus56-high (machine A); 3 of base-pi-opus56-high-g (machine A).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
