# SWE-rebench, post-hoc varying subset (14 tasks): gemini-pro-orchestrator-neon high → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 6 of 14 runs, 42.9% [21.4, 67.4] (95% interval).
- Mean cost per run: $3.482.
- Time per run: median 666.7 s, mean 876.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 3.

## Limitations

- Price assumed for 14 of 14 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

### Against gemini-pro-orchestrator-neon high

No single-model configuration of gemini-pro-orchestrator-neon at high in antigravity ran in this suite.

Excluded alternatives

- 20261224_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)
- 20261225_antigravity_gemini-4-neon-medium (another model (gemini-4-neon) in the same scaffold)

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261224_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)
- 20261225_antigravity_gemini-4-neon-medium (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
