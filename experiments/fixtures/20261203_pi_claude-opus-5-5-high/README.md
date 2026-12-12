# Fixtures (2026-11-29): claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 4 of 4 in the suite. Counted runs: 12; 3 trials per task.
- Resolved: 11 of 12 runs, 91.7% [75.0, 100.0] (95%, task-bootstrap); averaged over tasks 91.7% [75.0, 100.0].
- Mean cost per run: $0.141 (price table 2026-11-29, `harness/config/prices.json`).
- Wall clock per run: median 34.4 s, mean 46.5 s.
- Leaderboard: ranked 5 of 5 by task-average resolution rate.
- Runs of a superseded version left out: 12.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 4 tasks (fewer than 20).
- 12 of 12 counted runs record no harness commit (no versions.repo).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/fixtures/2026-11-29/results.jsonl`](../../../records/fixtures/2026-11-29/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
