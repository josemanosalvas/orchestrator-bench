# SWE-rebench, post-hoc hard subset (17 tasks): claude-sonnet-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-sonnet56-high-g`](../../../harness/swebench/arms.json), [`base-pi-sonnet56-high`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 13 of 88 runs, 14.8% [2.3, 31.4] (95% interval).
- Task average: 14.9% [2.0, 31.6].
- Mean cost per run: $0.320.
- Time per run: median 228 s, mean 395.3 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 2.

## Limitations

- Pools 2 batches: 3 of base-pi-sonnet56-high-g (machine A); 85 of base-pi-sonnet56-high (machine C).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
