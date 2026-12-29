# SWE-rebench, post-hoc varying subset (14 tasks): gemini-pro-orchestrator-neon → gemini-flash-worker-agy

Antigravity (through T3) · [`ref-agy-high`](../../../harness/swebench/arms.json) · pair

- The records omit one or more thinking levels.
- Inferred from usage: executor, mode. See [sources](metadata.yaml).

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 6 of 14 runs, 42.9% [21.4, 67.4] (95% interval).
- Mean cost per run: $3.482.
- Time per run: median 666.7 s, mean 876.2 s.
- Ranked by judges: 6 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 3.

## Limitations

- Price assumed for 14 of 14 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gemini-4-neon high

| 14 shared tasks | Pair | [Baseline](../20261224_antigravity_gemini-4-neon-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 42.9% | 50.0% | −7.1 pts [-21.4, 0.0] |
| Mean cost per task | $3.482 | $2.557 | +$0.925 [0.657, 1.225] |

Judges prefer the pair in 45.8% [20.8, 75.0] of judgements (6 sets, swe-rebench-pairs).

- pair: executor inferred, not recorded (source in the entry's metadata.yaml)
- pair: mode inferred, not recorded (source in the entry's metadata.yaml)
- pair: price assumed for 14 of 14 runs
- single: price assumed for 14 of 14 runs
- baseline chosen by us: gemini-4-neon at high stands for gemini-pro-orchestrator-neon, which has no runs by itself

### Against gemini-flash-worker-agy an unrecorded level

The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261224_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)
- 20261225_antigravity_gemini-4-neon-medium (another model (gemini-4-neon) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
