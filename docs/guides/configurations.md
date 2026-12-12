# Configurations

The harness calls a configuration an *arm*. Each arm specifies a scaffold, a mode (`single` or `pair`), and the model and thinking level for each role. A single model uses the planner slot.

The leaderboard compares a pair with each model running alone at its original thinking level in the same suite. It lists near matches when an exact baseline is missing.

| Pair | Single-model baseline |
|---|---|
| `pi-plan-execute` | `pi` with the extension loaded and the loop off |
| `t3-skill` | `claude-code` without the skill |
| `antigravity` | `antigravity` |

## How an arm is defined

The runner loads [shared Pi settings and fixture arms](../../harness/config/arms.json) and the suite's [SWE-bench](../../harness/swebench/arms.json) or [ProgramBench](../../harness/programbench/arms.json) file. For local arms, add a file with `--arms-file` or `PLAN_EXECUTE_EVALS_ARMS_FILE`.

| Field | Meaning |
|---|---|
| `id` | A unique name for the arm in run records. |
| `harness` | `pi` (the harness starts Pi) or `t3` (a caller agent starts a T3 child session, [the T3 runs guide](t3-runs.md)). |
| `protocol` | `true` when the plan-execute loop is on, which makes the arm a pair. |
| `baseline` | The id of the arm to compare it with, where the definition names one. The leaderboard picks baselines itself by the rule above. |
| `planner`, `executor` | `{ provider, id }`, or `$planner`, `$executor` and `$reference`, the models named under `models` in `arms.json`. For a Pi baseline, set `protocol` to `false` and put the model in `planner`. See `base-pi-sonnet` for an example.

## Adding a configuration

1. Before the first run, open a "new configuration" issue. Specify the scaffold, models, thinking levels, suites and trials per task. Agree with the maintainer on how to submit results.
2. Define the arm and any missing baselines. On SWE-rebench, add the public plan to `PLANNED_RUNS` in `analysis/lib/selection.mjs` so [all planned trials count](../../records/SELECTION.md). Otherwise only the first attempt per task counts.
3. Commit any harness and extension changes. [Run](quickstart.md) every task from clean checkouts. Aim for five trials per task. The leaderboard ranks only configurations with full coverage.
4. After the maintainer publishes the records, run `npm run build:leaderboard`, then `npm test`. The generator dates each [experiment](../../experiments/README.md) by its last counted run.

## How records enter

The [publisher](../../harness/scripts/publish-records.mjs) rebuilds all records and manifests from one private archive. It cannot merge archives. The maintainer must add outside results to that archive before [publication](records.md). Do not submit records in a pull request.

Before sharing results, check them for leaks.

```sh
node harness/scripts/scrub-results.mjs <results.jsonl> --out <checked.jsonl>
```

The script removes `runner.thread` and stops if it finds a possible path, address, identifier, credential or private name. It checks the local user and host names plus `ORCHESTRATOR_BENCH_PRIVATE_NAMES`. The publisher repeats the leak check and validates each row against its schema.

## Submission checklist

Copy this checklist into the issue or pull request. It follows SWE-bench's submission format.

- [ ] Describe the scaffold version, custom prompts and other differences from existing entries.
- [ ] Count one attempt per run (pass@1). Plan repeats and task subsets in advance. Never pick the best attempt or drop failures.
- [ ] Keep evaluation tests, hidden checks, reference patches and extra hints out of the configuration and prompts.
- [ ] Report web access. Do not look up solutions. ProgramBench voids runs that use web tools.
- [ ] Report coverage and trials per task. Explain any shortfall (`trials`) or variation (`unequal trials`).
- [ ] For pairs, include both single-model baselines.
- [ ] Explain any `model/level mismatch` between the arm and the records.
- [ ] Include usage and the price table for each run. Identify assumed prices and missing counters.
- [ ] Record both commits and disclose uncommitted changes. Save the diff if possible.
- [ ] Check schemas and run `node harness/scripts/check-leaks.mjs --all`. Omit patches, transcripts, test output, judge replies and task text. Keep originals for hash verification.
