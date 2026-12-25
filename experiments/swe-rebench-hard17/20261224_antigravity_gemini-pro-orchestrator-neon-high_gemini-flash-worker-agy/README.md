# SWE-rebench, post-hoc hard subset (17 tasks): gemini-pro-orchestrator-neon high → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 7/17 tasks, 1 trial per task.
- Resolved: 0 of 7 runs, 0.0% [0.0, 35.4] (95% interval).
- Mean cost per run: $3.504.
- Time per run: median 674 s, mean 875.3 s.
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.
- Void runs left out: 1.

## Limitations

- Price assumed for 7 of 7 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gemini-4-neon high

| 7 shared tasks | Pair | [Baseline](../20261224_antigravity_gemini-4-neon-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-35.4, 35.4] |
| Mean cost per task | $3.504 | $2.556 | +$0.948 [0.535, 1.463] |

No shared judged sets.

- pair: executor inferred, not recorded (source in the entry's metadata.yaml)
- pair: mode inferred, not recorded (source in the entry's metadata.yaml)
- pair: price assumed for 7 of 7 runs
- single: price assumed for 7 of 7 runs
- baseline chosen by us: gemini-4-neon stands for gemini-pro-orchestrator-neon, which has no runs by itself

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261224_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)
- 20261225_antigravity_gemini-4-neon-medium (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
