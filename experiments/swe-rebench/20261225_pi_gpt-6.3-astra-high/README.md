# SWE-rebench: gpt-6.3-astra high

Pi, plan-execute extension loaded with its loop off · [`astra63-solo`](../../../harness/swebench/arms.json), [`base-pi-astra63-high`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 44/44 tasks, 5 to 6 trials (median 5) per task.
- Resolved: 142 of 232 runs, 61.2% [47.2, 75.1] (95% interval).
- Task average: 60.7% [46.4, 75.0].
- Mean cost per run: $1.117.
- Time per run: median 292.8 s, mean 407.7 s.
- Ranked by judges: 193 sets (swe-rebench-pairs), 97 sets (swe-rebench-pairs-neon), 9 sets (swe-rebench-settings).
- Leaderboard: ranked 13 of 32 by task-average resolution rate.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 8.
- Set aside as outcome-dependent, 18 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Pools 2 batches on different extension commits: 12 of astra63-solo (machine A); 220 of base-pi-astra63-high (machine A).
- Judges ranked its patches and gave no scores.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
