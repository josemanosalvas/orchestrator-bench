# SWE-rebench: claude-opus-5-5 high

Pi, plan-execute extension loaded with its loop off · [`base-pi`](../../../harness/config/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 27 of 44 runs, 61.4% [46.6, 74.3] (95% interval).
- Mean cost per run: $0.537.
- Time per run: median 236.6 s, mean 430.4 s.
- Patch scores: 7.89 (18 sets, swe-rebench).
- Leaderboard: ranked 3 of 6 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on the post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- 30 of 44 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
