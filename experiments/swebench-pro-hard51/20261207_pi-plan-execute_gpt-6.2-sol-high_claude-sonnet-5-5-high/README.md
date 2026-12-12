# SWE-bench Pro, HARD-51: gpt-6.2-sol + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-sol-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `gpt-6.2-sol`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 6 of 51 in the suite. Counted runs: 6; 1 trial per task.
- Resolved: 5 of 6 runs, 83.3% [43.6, 97.0] (95%, wilson); averaged over tasks 83.3% [43.6, 97.0].
- Mean cost per run: $0.621 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 386.8 s, mean 662.2 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 6 tasks (fewer than 20).
- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_gpt-6.2-sol-high/README.md) share 6 tasks. Trial counts were 6 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 83.3% | 66.7% | +16.7 pts [0.0, 50.0] |
| Mean cost per task | $0.621 | $0.399 | +$0.222 [0.102, 0.379] |

No shared judged sets.

- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) share 6 tasks. Trial counts were 6 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 83.3% | 66.7% | +16.7 pts [0.0, 50.0] |
| Mean cost per task | $0.621 | $0.130 | +$0.491 [0.330, 0.692] |

No shared judged sets.

- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
