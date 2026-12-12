# SWE-rebench: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 44 of 44 in the suite. Counted runs: 44; 1 trial per task.
- Resolved: 19 of 44 runs, 43.2% [29.7, 57.8] (95%, wilson); averaged over tasks 43.2% [29.7, 57.8].
- Mean cost per run: $0.058 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 32.7 s, mean 82.6 s.
- Judged: 4.58 on 18 sets of swe-rebench (median across judgements per set, then mean).
- Leaderboard: ranked 3 of 3 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 30 of 44 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
