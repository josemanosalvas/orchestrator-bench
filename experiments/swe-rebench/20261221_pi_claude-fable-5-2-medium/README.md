# SWE-rebench: claude-fable-5-2 medium

Pi, plan-execute extension loaded with its loop off · [`base-pi-fable-medium-r2`](../../../harness/swebench/arms.json), [`base-pi-fable-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 44/44 tasks, 5 to 6 trials (median 6) per task.
- Resolved: 162 of 250 runs, 64.8% [51.2, 77.7] (95% interval).
- Task average: 65.3% [51.7, 78.0].
- Mean cost per run: $0.530.
- Time per run: median 100.6 s, mean 238.9 s.
- Ranked by judges: 18 sets (swe-rebench-fable-sonnet56), 16 sets (swe-rebench-settings).
- Leaderboard: ranked 3 of 32 by task-average resolution rate.
- Void runs left out: 2.
- Retried infrastructure failures: 75.
- Set aside as outcome-dependent, 34 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 2 batches on different extension commits: 218 of base-pi-fable-medium-r2 (machine C); 32 of base-pi-fable-medium (machine A).
- Judges ranked its patches and gave no scores.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
