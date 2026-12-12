# ProgramBench: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `scout-pi-haiku-max-opus-xhigh`, defined in `harness/programbench/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking xhigh.
- Scout phase first: `claude-haiku-5-5`, thinking max, at most 1200 s.
- Bash guard: allowlist.

## Results

- Tasks: 2 of 3 in the suite. Counted runs: 2; 1 trial per task.
- Resolved: 1 of 2 runs, 50.0% [9.4, 90.5] (95%, wilson); averaged over tasks 50.0% [9.4, 90.5].
- Mean score (share of hidden tests passed): 99.8%.
- Mean cost per run: $8.306 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 3214.8 s, mean 3214.8 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 2 tasks (fewer than 20).
- 2 of 2 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/programbench/results.jsonl`](../../../records/programbench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
