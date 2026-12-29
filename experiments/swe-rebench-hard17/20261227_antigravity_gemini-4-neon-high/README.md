# SWE-rebench, post-hoc hard subset (17 tasks): gemini-4-neon high

Antigravity (through T3) · [`ref-agy-neon`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $2.080.
- Time per run: median 501.4 s, mean 646.2 s.
- Ranked by judges: 2 sets (swe-rebench-pairs).
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.

## Limitations

- Price assumed for 17 of 17 runs (gemini-4-neon-high priced as gemini-4-neon); not counted in the cost: cache_write.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
