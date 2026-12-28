# SWE-bench Pro, HARD-51: gemini-pro-orchestrator-neon → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 7/51 tasks, 1 trial per task.
- Resolved: 7 of 7 runs, 100.0% [64.6, 100.0] (95% interval).
- Mean cost per run: $4.557.
- Time per run: median 1196.2 s, mean 1245.8 s.
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.
- Excluded repeat attempts: 1.

## Limitations

- 7 of 7 counted runs ran from a harness checkout with uncommitted changes.
- Price assumed for 7 of 7 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gemini-4-neon high

| 6 shared tasks | Pair | [Baseline](../20261206_antigravity_gemini-4-neon-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $4.680 | $2.989 | +$1.692 [0.820, 2.775] |

No shared judged sets.

- pair: executor inferred, not recorded (source in the entry's metadata.yaml)
- pair: mode inferred, not recorded (source in the entry's metadata.yaml)
- pair: price assumed for 7 of 7 runs
- single: price assumed for 6 of 6 runs
- baseline chosen by us: gemini-4-neon at high stands for gemini-pro-orchestrator-neon, which has no runs by itself

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261206_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
