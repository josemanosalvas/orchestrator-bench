# SWE-rebench, post-hoc hard subset (17 tasks): gemini-4-neon high

Antigravity (through T3) · [`ref-agy-neon`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 7/17 tasks, 1 trial per task.
- Resolved: 0 of 7 runs, 0.0% [0.0, 35.4] (95% interval).
- Mean cost per run: $2.556.
- Time per run: median 682.3 s, mean 785.5 s.
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.

## Limitations

- Price assumed for 7 of 7 runs (gemini-4-neon-high priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
