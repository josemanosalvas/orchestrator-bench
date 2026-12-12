# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-medium-sonnet-max`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking medium.
- Executor: `claude-sonnet-5-5`, thinking max.
- Bash guard: allowlist.

## Results

- Tasks: 1 of 51 in the suite. Counted runs: 1; 1 trial per task.
- Resolved: 1 of 1 runs, 100.0% [20.6, 100.0] (95%, wilson); averaged over tasks 100.0% [20.6, 100.0].
- Mean cost per run: $0.636 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 144.6 s, mean 144.6 s.
- Leaderboard: unranked (task set H). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 1 task (fewer than 20).
- 1 of 1 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-medium/README.md) share 1 task. Trial counts were 1 for the pair and 1 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [no interval] |
| Mean cost per task | $0.636 | $0.240 | +$0.397 [no interval] |

No shared judged sets.

- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- fewer than two common tasks: no interval
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against the executor alone

No match for claude-sonnet-5-5 at max, alone, in pi. No single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite.

Excluded alternatives

- 20261206_pi_claude-sonnet-5-5-medium (same model at medium, not max)
- 20261206_pi_claude-sonnet-5-5-high (same model at high, not max)
- 20261206_pi_claude-sonnet-5-5-xhigh (same model at xhigh, not max)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
