# SWE-rebench: gemini-pro-orchestrator-neon → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 27 of 44 runs, 61.4% [46.6, 74.3] (95% interval).
- Mean cost per run: $3.027.
- Time per run: median 666.7 s, mean 777.7 s.
- Ranked by judges: 27 sets (swe-rebench-pairs).
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.
- Void runs left out: 3.

## Limitations

- Price assumed for 44 of 44 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gemini-4-neon high

| 44 shared tasks | Pair | [Baseline](../20261227_antigravity_gemini-4-neon-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 61.4% | 63.6% | −2.3 pts [-6.8, 0.0] |
| Mean cost per task | $3.027 | $2.205 | +$0.823 [0.668, 0.986] |

Judges prefer the pair in 67.6% [54.6, 80.6] of judgements (27 sets, swe-rebench-pairs).

- pair: executor inferred, not recorded (source in the entry's metadata.yaml)
- pair: mode inferred, not recorded (source in the entry's metadata.yaml)
- pair: price assumed for 44 of 44 runs
- single: price assumed for 44 of 44 runs
- baseline chosen by us: gemini-4-neon at high stands for gemini-pro-orchestrator-neon, which has no runs by itself

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261227_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
