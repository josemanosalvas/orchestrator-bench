# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-opus56-high`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-g`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-r2`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 10 to 11 trials (median 10) per task.
- Resolved: 23 of 173 runs, 13.3% [1.1, 30.2] (95% interval).
- Task average: 13.4% [1.1, 30.5].
- Mean cost per run: $0.540.
- Time per run: median 180.2 s, mean 379.3 s.
- Ranked by judges: 7 sets (swe-rebench-pairs), 4 sets (swe-rebench-pairs-neon), 3 sets (swe-rebench-opus56-haiku55).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 3 batches on different extension commits: 85 of base-pi-opus56-high (machine A); 3 of base-pi-opus56-high-g (machine A); 85 of base-pi-opus56-high-r2 (machine C).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
