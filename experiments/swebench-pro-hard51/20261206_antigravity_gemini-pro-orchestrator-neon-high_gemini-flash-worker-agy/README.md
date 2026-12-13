# SWE-bench Pro, HARD-51: gemini-pro-orchestrator-neon high → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 7/51 tasks, 1 trial per task.
- Resolved: 7 of 7 runs, 100.0% [64.6, 100.0] (95% interval).
- Mean cost per run: $4.557.
- Time per run: median 1196.2 s, mean 1245.8 s.
- Leaderboard: unranked (task set B). Compare only within this task set.
- Excluded repeat attempts: `sbp-h51-ansible-40ade1f8-ref-agy-high-r1`.

## Limitations

- 7 of 7 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Price assumed for 7 of 7 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.

## Single-model comparisons

### Against the planner alone

No match for gemini-pro-orchestrator-neon at high, alone, in antigravity. No single-model configuration of gemini-pro-orchestrator-neon at high in antigravity ran in this suite.

Excluded alternatives

- 20261206_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

### Against the executor alone

No match for gemini-flash-worker-agy at an unrecorded level, alone, in antigravity. The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261206_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
