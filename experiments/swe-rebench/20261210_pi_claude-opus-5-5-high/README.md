# SWE-rebench: claude-opus-5-5 high

Pi, plan-execute extension loaded with its loop off · [`base-pi`](../../../harness/config/arms.json), [`base-pi-r2`](../../../harness/swebench/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 6 trials per task.
- Resolved: 153 of 264 runs, 58.0% [43.9, 71.6] (95% interval).
- Mean cost per run: $0.540.
- Time per run: median 207.7 s, mean 435.9 s.
- Judged: 18 sets (swe-rebench).
- Leaderboard: ranked 4 of 6 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 2 batches on different extension commits: 44 of base-pi (2026-12-06, machine A, extension 93c1108 and f338e00); 220 of base-pi-r2 (2026-12-09 to 2026-12-10, machine C, extension e246eb3); judge scores from base-pi only.
- 30 of 264 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty or versions.harness.dirty).

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
