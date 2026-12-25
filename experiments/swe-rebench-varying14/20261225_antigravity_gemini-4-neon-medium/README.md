# SWE-rebench, post-hoc varying subset (14 tasks): gemini-4-neon medium

Antigravity (through T3) · [`ref-agy-neon-medium`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 8 of 14 runs, 57.1% [32.6, 78.6] (95% interval).
- Mean cost per run: $1.173.
- Time per run: median 308.9 s, mean 404.4 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.

## Limitations

- Price assumed for 14 of 14 runs (gemini-4-neon-medium priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
