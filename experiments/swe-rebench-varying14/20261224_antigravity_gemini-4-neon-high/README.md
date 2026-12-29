# SWE-rebench, post-hoc varying subset (14 tasks): gemini-4-neon high

Antigravity (through T3) · [`ref-agy-neon`](../../../harness/swebench/arms.json) · single

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 7 of 14 runs, 50.0% [26.8, 73.2] (95% interval).
- Mean cost per run: $2.557.
- Time per run: median 616.2 s, mean 758.9 s.
- Ranked by judges: 6 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 2.

## Limitations

- Price assumed for 14 of 14 runs (gemini-4-neon-high priced as gemini-4-neon); not counted in the cost: cache_write.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
