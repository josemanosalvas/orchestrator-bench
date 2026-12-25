# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`astra63-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/17 tasks, 1 trial per task.
- Resolved: 0 of 2 runs, 0.0% [0.0, 65.8] (95% interval).
- Mean cost per run: $1.341.
- Time per run: median 270.1 s, mean 270.1 s.
- Leaderboard: unranked (task set G). Compare only within this task set.
- Infrastructure failures not retried under the same ID: 1.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 2 shared tasks | Pair | [Baseline](../20261221_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 4 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $1.341 | $1.364 | −$0.023 [-0.162, 0.116] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from outside any planned run, as the pair is; also matching, not used: 20261224_pi_gpt-6.3-astra-high_screen

### Against claude-opus-5-5 high

| 2 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 2 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $1.341 | $0.749 | +$0.592 [0.509, 0.675] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 0% of runs, single 100%
- baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
