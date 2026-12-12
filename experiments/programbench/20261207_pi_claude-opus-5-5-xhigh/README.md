# ProgramBench: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-opus-xhigh`, defined in `harness/programbench/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking xhigh.
- Bash guard: allowlist.

## Results

- Tasks: 3 of 3 in the suite. Counted runs: 4; trials per task 1 to 2 (median 1).
- Resolved: 2 of 4 runs, 50.0% [0.0, 100.0] (95%, task-bootstrap); averaged over tasks 66.7% [0.0, 100.0].
- Mean score (share of hidden tests passed): 99.6%.
- Mean cost per run: $9.448 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 2510.1 s, mean 2786 s.
- Leaderboard: ranked 1 of 4 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 1 to 2 (median 1).
- Tasks have different numbers of counted runs (1 to 2), so the run-level rate weights some tasks more than others; the task-averaged rate is 66.7%.
- 3 tasks (fewer than 20).
- 4 of 4 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/programbench/results.jsonl`](../../../records/programbench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
