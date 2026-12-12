# SWE-bench Pro, HARD-51: gemini-pro-orchestrator-neon + gemini-flash-worker-agy (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Antigravity (through T3) (arm `ref-agy-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `gemini-pro-orchestrator-neon`, thinking high.
- Executor: `gemini-flash-worker-agy`, thinking not recorded.
- Inferred `executor`: inferred from the records: usage rows of phase "executor" name this model; the arm definition has executor null.
- Inferred `mode`: pair, because the records show an executor phase.

## Results

- Tasks: 7 of 51 in the suite. Counted runs: 7; 1 trial per task.
- Resolved: 7 of 7 runs, 100.0% [64.6, 100.0] (95%, wilson); averaged over tasks 100.0% [64.6, 100.0].
- Mean cost per run: $4.557 (price table sbp-2026-12-05, `harness/swebench/prices.json`; price assumed for 7 of 7 runs).
- Wall clock per run: median 1196.2 s, mean 1245.8 s.
- Leaderboard: unranked (task set B). Compare only within this task set.
- Second real attempts under a run id, set aside as outcome-dependent (the first attempt counts): `sbp-h51-ansible-40ade1f8-ref-agy-high-r1`.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 7 tasks (fewer than 20).
- 7 of 7 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Price assumed for 7 of 7 runs (gemini-flash-worker-agy priced as gemini-flash-latest; gemini-pro-orchestrator-neon priced as gemini-4-neon); not counted in the cost: cache_write.
- No judge scores.
- Inferred: executor, mode.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

No match for gemini-pro-orchestrator-neon at high, alone, in antigravity. No single-model configuration of gemini-pro-orchestrator-neon at high in antigravity ran in this suite.

Excluded alternatives

- 20261206_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

### Against the executor alone

No match for gemini-flash-worker-agy at an unrecorded level, alone, in antigravity. The executor's thinking level is not set or not recorded, so no single-model configuration can be matched to it.

Excluded alternatives

- 20261206_antigravity_gemini-4-neon-high (another model (gemini-4-neon) in the same scaffold)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
