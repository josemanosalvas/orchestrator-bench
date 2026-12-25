# SWE-rebench, post-hoc hard subset (17 tasks): gemini-4-neon medium

Antigravity (through T3) · [`ref-agy-neon-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 7/17 tasks, 1 trial per task.
- Resolved: 1 of 7 runs, 14.3% [2.6, 51.3] (95% interval).
- Mean cost per run: $1.136.
- Time per run: median 294.6 s, mean 402.6 s.
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.
- Void runs left out: 2.

## Limitations

- Price assumed for 7 of 7 runs (gemini-4-neon-medium priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
