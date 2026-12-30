# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`screen-opus56-high-luna6-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 2 trials per task.
- Resolved: 15 of 28 runs, 53.6% [28.6, 78.6] (95% interval).
- Mean cost per run: $0.477.
- Time per run: median 537 s, mean 692.9 s.
- Ranked by judges: 11 sets (swe-rebench-pairs), 7 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 70 | — |
| Resolved | 53.6% | 48.6% | +5.0 pts [-8.6, 22.9] |
| Mean cost per task | $0.477 | $0.665 | −$0.187 [-0.470, 0.019] |

Judges prefer the pair in 7.1% [0.0, 21.4] of judgements (7 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 7 sets of swe-rebench-pairs-neon (pair preferred 14.3%)
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

### Against gpt-6-luna max

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 14 | — |
| Resolved | 53.6% | 28.6% | +25.0 pts [7.1, 50.0] |
| Mean cost per task | $0.477 | $0.029 | +$0.448 [0.298, 0.623] |

Judges prefer the pair in 93.8% [81.3, 100.0] of judgements (4 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from sc63-luna, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
