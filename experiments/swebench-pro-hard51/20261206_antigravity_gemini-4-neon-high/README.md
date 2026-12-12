# SWE-bench Pro, HARD-51: gemini-4-neon

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Antigravity (through T3) (arm `ref-agy-neon`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `gemini-4-neon`, thinking high.

## Results

- Tasks: 6 of 51 in the suite. Counted runs: 6; 1 trial per task.
- Resolved: 6 of 6 runs, 100.0% [61.0, 100.0] (95%, wilson); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $2.989 (price table sbp-2026-12-05, `harness/swebench/prices.json`; price assumed for 6 of 6 runs).
- Wall clock per run: median 982.3 s, mean 987.7 s.
- Leaderboard: unranked (task set D). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 6 tasks (fewer than 20).
- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Price assumed for 6 of 6 runs (gemini-4-neon-high priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- 6 run(s) where the model in the provider's log differs from the one T3 was asked for (runner.model_mismatch): log gemini-4-neon-high.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
