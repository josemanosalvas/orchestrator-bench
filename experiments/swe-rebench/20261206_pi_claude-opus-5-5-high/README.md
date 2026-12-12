# SWE-rebench: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 44 of 44 in the suite. Counted runs: 44; 1 trial per task.
- Resolved: 27 of 44 runs, 61.4% [46.6, 74.3] (95%, wilson); averaged over tasks 61.4% [46.6, 74.3].
- Mean cost per run: $0.537 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 236.6 s, mean 430.4 s.
- Judged: 7.89 on 18 sets of swe-rebench (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 3 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on the post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 30 of 44 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
