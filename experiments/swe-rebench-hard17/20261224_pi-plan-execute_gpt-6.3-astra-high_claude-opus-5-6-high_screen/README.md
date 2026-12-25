# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $0.578.
- Time per run: median 163.3 s, mean 407.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 11.8% | 23.5% | −11.8 pts [-29.4, 0.0] |
| Mean cost per task | $0.578 | $0.842 | −$0.264 [-0.388, -0.150] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra63-screen); also matching, not used: 20261221_pi_gpt-6.3-astra-high

### Against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 11.8% | 12.9% | −1.2 pts [-18.8, 16.5] |
| Mean cost per task | $0.578 | $0.554 | +$0.024 [-0.109, 0.128] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
