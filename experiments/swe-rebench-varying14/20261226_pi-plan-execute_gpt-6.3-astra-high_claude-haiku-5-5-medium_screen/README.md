# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`screen-astra63-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 2 trials per task.
- Resolved: 12 of 28 runs, 42.9% [21.4, 67.9] (95% interval).
- Mean cost per run: $0.287.
- Time per run: median 162.2 s, mean 291 s.
- Ranked by judges: 11 sets (swe-rebench-pairs), 6 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 70 | — |
| Resolved | 42.9% | 45.7% | −2.9 pts [-21.4, 15.7] |
| Mean cost per task | $0.287 | $1.392 | −$1.106 [-1.622, -0.687] |

Judges prefer the pair in 25.0% [0.0, 58.3] of judgements (6 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 6 sets of swe-rebench-pairs-neon (pair preferred 16.7%)
- baseline from base-pi-astra63-high, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

### Against claude-haiku-5-5 medium

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 70 | — |
| Resolved | 42.9% | 35.7% | +7.1 pts [-10.0, 25.0] |
| Mean cost per task | $0.287 | $0.016 | +$0.271 [0.192, 0.355] |

Judges prefer the pair in 100.0% [56.6, 100.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from base-pi-haiku55-medium, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
