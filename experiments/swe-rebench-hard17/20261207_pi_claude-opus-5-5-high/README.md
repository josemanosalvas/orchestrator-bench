# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 17 of 17 in the suite. Counted runs: 17; 1 trial per task.
- Resolved: 1 of 17 runs, 5.9% [1.1, 27.0] (95%, wilson); averaged over tasks 5.9% [1.1, 27.0].
- Mean cost per run: $0.418 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 184.7 s, mean 324.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 17 tasks (fewer than 20).
- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
