# Fixtures (2026-11-29): gemini-pro-orchestrator-neon → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy`](../../../harness/config/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 4/4 tasks, 3 trials per task.
- Resolved: 12 of 12 runs, 100.0% [51.0, 100.0] (95% interval).
- Mean cost per run: $0.437.
- Time per run: median 147.3 s, mean 184.6 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- 12 of 12 counted runs record no harness commit (no versions.repo).
- Price assumed for 12 of 12 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.

## Single-model comparisons

### Against the planner alone

No match for gemini-pro-orchestrator-neon at an unrecorded level, alone, in antigravity. The planner's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

### Against the executor alone

No match for gemini-flash-worker-agy at an unrecorded level, alone, in antigravity. The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/fixtures/2026-11-29/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
