# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-fable-5-2 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-fable`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 6 of 14 runs, 42.9% [21.4, 67.4] (95% interval).
- Mean cost per run: $1.237.
- Time per run: median 245.7 s, mean 287.3 s.
- Ranked by judges: 5 sets (swe-rebench-pairs), 5 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 1.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 42.9% | 45.7% | −2.9 pts [-24.3, 18.6] |
| Mean cost per task | $1.237 | $1.392 | −$0.155 [-0.416, 0.050] |

Judges prefer the pair in 30.0% [0.0, 70.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 5 sets of swe-rebench-pairs-neon (pair preferred 30.0%)
- baseline from the confirmation (swe-rebench-astra63-sol62)

### Against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
