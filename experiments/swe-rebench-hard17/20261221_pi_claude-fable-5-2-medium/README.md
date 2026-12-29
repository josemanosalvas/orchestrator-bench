# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium

Pi, plan-execute extension loaded with its loop off · [`base-pi-fable-medium-r2`](../../../harness/swebench/arms.json), [`base-pi-fable-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 7 to 8 trials (median 8) per task.
- Resolved: 25 of 133 runs, 18.8% [6.0, 34.1] (95% interval).
- Task average: 18.7% [5.9, 34.3].
- Mean cost per run: $0.452.
- Time per run: median 70.4 s, mean 174.1 s.
- Ranked by judges: 3 sets (swe-rebench-fable-sonnet56), 3 sets (swe-rebench-settings).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 30.

## Limitations

- Pools 2 batches on different extension commits: 84 of base-pi-fable-medium-r2 (machine C); 49 of base-pi-fable-medium (machine A).
- 34 of 133 counted runs ran from a harness checkout with uncommitted changes.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
