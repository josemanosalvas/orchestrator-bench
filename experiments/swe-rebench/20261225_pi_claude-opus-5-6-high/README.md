# SWE-rebench: claude-opus-5-6 high

Pi, plan-execute extension loaded with its loop off · [`base-pi-opus56-high`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-g`](../../../harness/swebench/arms.json), [`base-pi-opus56-high-r2`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 44/44 tasks, 10 to 11 trials (median 10) per task.
- Resolved: 272 of 448 runs, 60.7% [46.5, 74.2] (95% interval).
- Task average: 60.8% [46.5, 74.4].
- Mean cost per run: $0.559.
- Time per run: median 221.2 s, mean 497.3 s.
- Ranked by judges: 103 sets (swe-rebench-pairs), 54 sets (swe-rebench-pairs-neon), 28 sets (swe-rebench-opus56-haiku55).
- Leaderboard: ranked 12 of 32 by task-average resolution rate.
- Retried infrastructure failures: 2.

## Limitations

- Pools 3 batches on different extension commits: 220 of base-pi-opus56-high (machine A); 8 of base-pi-opus56-high-g (machine A); 220 of base-pi-opus56-high-r2 (machine C).
- Judges ranked its patches and gave no scores.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
