# Submit a configuration

## Adding a configuration

1. Open a "new configuration" issue before the first run. List the software that runs the models (the scaffold), model IDs, thinking levels, suites and planned trials. Agree with the maintainer on how to share results.
2. For SWE-rebench, register the public plan in `PLANNED_RUNS` in [selection.mjs](../../analysis/lib/selection.mjs). Otherwise [only the first attempt per task counts](../../records/SELECTION.md).
3. Define the configuration and its baselines. [Run](quickstart.md) every task from clean harness and extension checkouts. Aim for five trials per task.
4. Once the maintainer publishes the records, [rebuild the leaderboard](../../analysis/README.md) and run `npm test`.

## How an arm is defined

An arm is a named configuration. Runners load [shared settings](../../harness/config/arms.json) and the [SWE](../../harness/swebench/arms.json) or [ProgramBench](../../harness/programbench/arms.json) arms. Use `--arms-file` or `PLAN_EXECUTE_EVALS_ARMS_FILE` for local additions.

| Field | Value |
|---|---|
| `id` | Unique arm name |
| `harness` | `pi` or [`t3`](t3-runs.md) |
| `protocol` | `true` enables the plan-execute loop |
| `planner`, `executor` | `{ provider, id }` or a shared alias (`$planner`, `$executor`, `$reference`). Single models use only `planner`. |
| `plannerThinking`, `executorThinking` | Pi defaults to `high` for planning and `medium` for execution. T3 uses the target settings. |
| `activation` | `/plan-execute on`, a prompt line or the model ID |
| `prompt_version`, `skill_version` | Prompt or skill revision |
| `extension` | Pi prompt paths, `bashGuard` (`allowlist` or `off`) and `review`: `never`, `stuck` (when the executor hands back; the default) or `final` (then and once more at the end). `review` needs an extension checkout that has the setting. |
| `scout` | ProgramBench model that probes the reference first |
| `baseline` | Optional comparison arm ID. The leaderboard matches baselines independently. |

Run each member of a pair alone in the same suite at the same thinking level. For Pi, set `protocol` to `false` as in `base-pi-sonnet`.

The baseline of `pi-plan-execute` is `pi`, with the extension loaded and its loop off. A pair that runs in another program needs a baseline in that program with the same setup. The leaderboard ranks Pi runs only.

## How records enter

The maintainer imports results into a single [private archive](../../records/README.md#regenerate-the-records). Keep raw files out of pull requests. Before sharing results, remove `runner.thread` and check for leaks.

```sh
node harness/scripts/scrub-results.mjs <results.jsonl> --out <checked.jsonl>
```

## Submission checklist

- [ ] Describe the scaffold version, custom prompts, web access and any model or thinking-level mismatch.
- [ ] Exclude evaluation tests, reference patches and extra hints. Never look up solutions.
- [ ] Count one attempt per run. Report failed attempts and explain missing tasks or uneven trial counts.
- [ ] Include both baselines for pairs.
- [ ] Report usage, price tables, assumed prices and missing counters.
- [ ] Record both commits and preserve any uncommitted changes for verification.
- [ ] Check schemas and run `node harness/scripts/check-leaks.mjs --all`. Follow the [publication rules](tasks.md#what-the-repository-holds-and-what-it-must-not).
