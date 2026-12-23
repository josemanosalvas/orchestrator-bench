# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium

Pi, plan-execute extension loaded with its loop off · [`base-pi-fable-medium`](../../../harness/swebench/arms.json), [`base-pi-fable-medium-r2`](../../../harness/swebench/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 6 to 7 trials (median 7) per task.
- Resolved: 21 of 118 runs, 17.8% [5.1, 32.8] (95% interval).
- Task average: 17.6% [5.0, 31.9].
- Mean cost per run: $0.456.
- Time per run: median 70.2 s, mean 177.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 75.

## Limitations

- Pools 2 batches on different extension commits: 34 of base-pi-fable-medium (2026-12-07, machine A, extension 93c1108); 84 of base-pi-fable-medium-r2 (2026-12-09 to 2026-12-10, machine C, extension e246eb3).
- 34 of 118 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty or versions.harness.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
