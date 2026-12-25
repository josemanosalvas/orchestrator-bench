# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-opus56-high-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 15/17 tasks, 1 trial per task.
- Resolved: 1 of 15 runs, 6.7% [1.2, 29.8] (95% interval).
- Mean cost per run: $0.614.
- Time per run: median 174.1 s, mean 188.3 s.
- Leaderboard: unranked (task set D). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261221_pi_gpt-6.3-astra-high, 20261224_pi_gpt-6.3-astra-high_screen.

### Against claude-opus-5-6 high

| 15 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 15 | 75 | — |
| Resolved | 6.7% | 1.3% | +5.3 pts [-4.0, 20.0] |
| Mean cost per task | $0.614 | $0.574 | +$0.040 [-0.096, 0.162] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
