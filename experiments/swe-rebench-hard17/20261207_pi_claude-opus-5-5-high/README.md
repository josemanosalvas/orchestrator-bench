# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5 high

Pi, plan-execute extension loaded with its loop off · [`base-pi`](../../../harness/config/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 1 of 17 runs, 5.9% [1.0, 27.0] (95% interval).
- Mean cost per run: $0.418.
- Time per run: median 184.7 s, mean 324.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
