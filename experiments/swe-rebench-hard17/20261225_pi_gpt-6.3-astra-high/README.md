# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high

Pi, plan-execute extension loaded with its loop off · [`astra63-solo`](../../../harness/swebench/arms.json), [`base-pi-astra63-high`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 6 to 7 trials (median 6) per task.
- Resolved: 18 of 104 runs, 17.3% [0.0, 35.3] (95% interval).
- Task average: 17.6% [0.0, 35.3].
- Mean cost per run: $0.928.
- Time per run: median 256.4 s, mean 312.2 s.
- Ranked by judges: 13 sets (swe-rebench-pairs), 7 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 1.

## Limitations

- Pools 2 batches on different extension commits: 19 of astra63-solo (machine A); 85 of base-pi-astra63-high (machine A).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
