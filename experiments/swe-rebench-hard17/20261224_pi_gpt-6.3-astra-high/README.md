# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high

Pi, plan-execute extension loaded with its loop off · [`astra63-solo`](../../../harness/swebench/arms.json), [`sc63-astra`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 2 to 3 trials (median 2) per task.
- Resolved: 7 of 36 runs, 19.4% [2.9, 38.9] (95% interval).
- Task average: 20.6% [5.9, 41.2].
- Mean cost per run: $0.881.
- Time per run: median 249.8 s, mean 296 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 1.

## Limitations

- Pools 2 batches on different extension commits: 19 of astra63-solo (machine A); 17 of sc63-astra (machine A).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
