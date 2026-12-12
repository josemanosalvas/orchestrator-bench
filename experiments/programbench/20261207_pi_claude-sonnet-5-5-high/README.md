# ProgramBench: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet-high`, defined in `harness/programbench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 3 of 3 in the suite. Counted runs: 3; 1 trial per task.
- Resolved: 0 of 3 runs, 0.0% [0.0, 56.1] (95%, wilson); averaged over tasks 0.0% [0.0, 56.1].
- Mean score (share of hidden tests passed): 97.2%.
- Mean cost per run: $3.906 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 2609.7 s, mean 1979.4 s.
- Leaderboard: ranked 2 of 4 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 3 tasks (fewer than 20).
- 3 of 3 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/programbench/results.jsonl`](../../../records/programbench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
