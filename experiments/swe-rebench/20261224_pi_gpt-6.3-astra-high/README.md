# SWE-rebench: gpt-6.3-astra high

Pi, plan-execute extension loaded with its loop off · [`astra63-solo`](../../../harness/swebench/arms.json), [`sc63-astra`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 1) per task.
- Resolved: 37 of 56 runs, 66.1% [50.9, 79.7] (95% interval).
- Task average: 63.6% [47.7, 77.3].
- Mean cost per run: $1.054.
- Time per run: median 260.7 s, mean 383.5 s.
- Ranked by judges: 9 sets (swe-rebench-settings).
- Leaderboard: ranked 6 of 27 by task-average resolution rate.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 8.
- Set aside as outcome-dependent, 18 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 2 batches on different extension commits: 12 of astra63-solo (machine A); 44 of sc63-astra (machine A).
- Judges ranked its patches and gave no scores.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
