# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-opus-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 8 of 14 runs, 57.1% [32.6, 78.6] (95% interval).
- Mean cost per run: $1.154.
- Time per run: median 208.4 s, mean 356.4 s.
- Ranked by judges: 14 sets (swe-rebench-pairs), 7 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 57.1% | 48.6% | +8.6 pts [-7.1, 28.6] |
| Mean cost per task | $1.154 | $0.665 | +$0.490 [0.255, 0.763] |

Judges prefer the pair in 28.6% [10.7, 46.4] of judgements (7 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 7 sets of swe-rebench-pairs-neon (pair preferred 21.4%)
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 57.1% | 45.7% | +11.4 pts [0.0, 27.1] |
| Mean cost per task | $1.154 | $1.392 | −$0.238 [-0.721, 0.208] |

Judges prefer the pair in 67.9% [50.0, 85.7] of judgements (7 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
