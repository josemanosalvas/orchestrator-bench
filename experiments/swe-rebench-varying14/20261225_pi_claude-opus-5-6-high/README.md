# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-opus56-high`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-g`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-r2`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 14/14 tasks, 10 to 11 trials (median 10) per task.
- Resolved: 69 of 144 runs, 47.9% [25.4, 71.3] (95% interval).
- Task average: 48.2% [24.9, 72.1].
- Mean cost per run: $0.662.
- Time per run: median 200.3 s, mean 613.5 s.
- Ranked by judges: 26 sets (swe-rebench-pairs), 14 sets (swe-rebench-pairs-neon), 8 sets (swe-rebench-opus56-haiku55).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 1.

## Limitations

- Pools 3 batches on different extension commits: 70 of base-pi-opus56-high (machine A); 4 of base-pi-opus56-high-g (machine A); 70 of base-pi-opus56-high-r2 (machine C).
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
