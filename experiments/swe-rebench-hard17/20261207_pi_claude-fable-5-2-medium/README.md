# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-fable-medium`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-fable-5-2`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 17 of 17 in the suite. Counted runs: 34; 2 trials per task.
- Resolved: 3 of 34 runs, 8.8% [0.0, 17.6] (95%, task-bootstrap); averaged over tasks 8.8% [0.0, 17.6].
- Mean cost per run: $0.488 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 70.2 s, mean 161 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 2 on every task.
- 17 tasks (fewer than 20).
- 34 of 34 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
