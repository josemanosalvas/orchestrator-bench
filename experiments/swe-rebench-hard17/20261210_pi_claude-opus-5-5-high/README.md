# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5 high

Pi, plan-execute extension loaded with its loop off · [`base-pi`](../../../harness/config/arms.json), [`base-pi-r2`](../../../harness/swebench/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 6 trials per task.
- Resolved: 2 of 102 runs, 2.0% [0.0, 4.9] (95% interval).
- Mean cost per run: $0.471.
- Time per run: median 134.5 s, mean 289.7 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- Pools 2 batches on different extension commits: 17 of base-pi (2026-12-07, machine A, extension 93c1108); 85 of base-pi-r2 (2026-12-09 to 2026-12-10, machine C, extension e246eb3).
- 17 of 102 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty or versions.harness.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
