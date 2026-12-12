# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-fable`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-fable-5-2`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 16 of 17 in the suite. Counted runs: 16; 1 trial per task.
- Resolved: 3 of 16 runs, 18.8% [6.6, 43.0] (95%, wilson); averaged over tasks 18.8% [6.6, 43.0].
- Mean cost per run: $1.628 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 278 s, mean 560.3 s.
- Leaderboard: unranked (task set B). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 16 tasks (fewer than 20).
- 16 of 16 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
