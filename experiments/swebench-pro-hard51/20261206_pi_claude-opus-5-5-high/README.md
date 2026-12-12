# SWE-bench Pro, HARD-51: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 51 of 51 in the suite. Counted runs: 150; trials per task 1 to 3 (median 3).
- Resolved: 145 of 150 runs, 96.7% [92.8, 99.3] (95%, task-bootstrap); averaged over tasks 96.7% [92.8, 99.4].
- Mean cost per run: $0.659 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 316.7 s, mean 435.5 s.
- Judged: 7.88 on 44 sets of swebench-pro-hard51 (median across judgements per set, then mean). Also: 8.13 on 15 sets of swebench-pro-thinking-screen; 7.67 on 44 sets of swebench-pro-hard51-noref.
- Leaderboard: ranked 2 of 4 by task-average resolution rate.
- Void runs left out: 3.
- Infrastructure failures replaced by a later run under the same id (no model output, zero cost, no change): 26.
- Second real attempts under a run id, set aside as outcome-dependent (the first attempt counts): `sbp-h51-element-web-5dfde12c-base-pi-r3`, `sbp-h51-qutebrowser-3e21c821-base-pi-r3`, `sbp-h51-webclients-e65cc5f3-base-pi-r3`.

## Limitations

- Fewer than 5 trials per task: 1 to 3 (median 3).
- Tasks have different numbers of counted runs (1 to 3), so the run-level rate weights some tasks more than others; the task-averaged rate is 96.7%.
- 150 of 150 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
