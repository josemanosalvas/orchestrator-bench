# SWE-rebench, post-hoc hard subset (17 tasks): gemini-pro-orchestrator-neon → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $2.939.
- Time per run: median 636.8 s, mean 737.6 s.
- Ranked by judges: 2 sets (swe-rebench-pairs).
- Leaderboard: unranked, because it did not run in Pi. Compare it only with runs of the same program.
- Void runs left out: 1.

## Limitations

- Price assumed for 17 of 17 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gemini-4-neon high

| 17 shared tasks | Pair | [Baseline](../20261227_antigravity_gemini-4-neon-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 11.8% | 11.8% | +0.0 pts [-18.4, 18.4] |
| Mean cost per task | $2.939 | $2.080 | +$0.859 [0.670, 1.083] |

Judges prefer the pair in 50.0% [0.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- pair: executor inferred, not recorded (source in the entry's metadata.yaml)
- pair: mode inferred, not recorded (source in the entry's metadata.yaml)
- pair: price assumed for 17 of 17 runs
- single: price assumed for 17 of 17 runs
- baseline chosen by us: gemini-4-neon at high stands for gemini-pro-orchestrator-neon, which has no runs by itself

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261227_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)
- 20261225_antigravity_gemini-4-neon-medium (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
