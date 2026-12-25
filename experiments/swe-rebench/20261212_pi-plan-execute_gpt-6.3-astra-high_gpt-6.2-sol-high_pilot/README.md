# SWE-rebench: gpt-6.3-astra high → gpt-6.2-sol high

Pi + plan-execute extension (loop on) · [`astra63-sol`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 12/44 tasks, 1 trial per task.
- Resolved: 9 of 12 runs, 75.0% [46.8, 91.1] (95% interval).
- Mean cost per run: $0.694.
- Time per run: median 192.2 s, mean 243.3 s.
- Ranked by judges: 9 sets (swe-rebench-settings).
- Leaderboard: not ranked: it ran 12/44 tasks (task set A). Estimated on all 44: ≈59.1% [43.7, 73.3], about place 15 of the 25 ranked.
- Void runs left out: 1.
- Infrastructure failures not retried under the same ID: 12.
- Set aside as outcome-dependent, 20 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Judges ranked its patches and gave no scores.
- Ran 12/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 12 shared tasks | Pair | [Baseline](../20261212_pi_gpt-6.3-astra-high_pilot/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 75.0% | 75.0% | +0.0 pts [-24.2, 24.2] |
| Mean cost per task | $0.694 | $0.951 | −$0.257 [-0.477, -0.097] |

Judges prefer the pair in 61.1% [35.2, 83.3] of judgements (9 sets, swe-rebench-settings).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the pair's planned run (swe-rebench-astra-pilot); also matching, not used: 20261224_pi_gpt-6.3-astra-high_screen

### Against gpt-6.2-sol high

The pair's planned run (swe-rebench-astra-pilot) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261224_pi_gpt-6.2-sol-high_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
