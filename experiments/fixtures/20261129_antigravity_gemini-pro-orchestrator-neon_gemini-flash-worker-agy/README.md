# Fixtures (2026-11-29): gemini-pro-orchestrator-neon + gemini-flash-worker-agy (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Antigravity (through T3) (arm `ref-agy`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `gemini-pro-orchestrator-neon`, thinking not recorded.
- Executor: `gemini-flash-worker-agy`, thinking not recorded.
- Inferred `executor`: inferred from the records: usage rows of phase "executor" name this model; the arm definition has executor null.
- Inferred `mode`: pair, because the records show an executor phase.

## Results

- Tasks: 4 of 4 in the suite. Counted runs: 12; 3 trials per task.
- Resolved: 12 of 12 runs, 100.0% [51.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [51.0, 100.0].
- Mean cost per run: $0.437 (price table 2026-11-29, `harness/config/prices.json`; price assumed for 12 of 12 runs).
- Wall clock per run: median 147.3 s, mean 184.6 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 4 tasks (fewer than 20).
- 12 of 12 counted runs record no harness commit (no versions.repo).
- Price assumed for 12 of 12 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- Inferred: executor, mode.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

No match for gemini-pro-orchestrator-neon at an unrecorded level, alone, in antigravity. The planner's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

### Against the executor alone

No match for gemini-flash-worker-agy at an unrecorded level, alone, in antigravity. The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/fixtures/2026-11-29/results.jsonl`](../../../records/fixtures/2026-11-29/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
