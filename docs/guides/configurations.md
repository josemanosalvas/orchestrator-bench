# Submit a configuration

## Adding a configuration

1. Open a "new configuration" issue before the first run. List the software that runs the models (the scaffold), model IDs, thinking levels and suites. Agree with the maintainer on how to share results.
2. Define the configuration and its baselines. [Run](quickstart.md) from clean harness and extension checkouts.
3. On SWE-rebench, [screen](#screen-first) the configuration. If the screen says go on, run the [ranked entry](#ranked-entry).
4. Once the maintainer publishes the records, [rebuild the leaderboard](../../analysis/README.md) and run `npm test`.

## Screen first

The screen is 68 runs: every one of the [44 tasks](../../tasks/sets/swe-rebench.json) once, and the [24 whose outcome changes](../../tasks/sets/swe-rebench-changing24.json) a second time. Fix the configurations, tasks and trials in the issue before the first run. Register it under its own arm names in [`PLANNED_RUNS`](../../analysis/lib/selection.mjs) with `screen: true`.

Compare a pair with its better model, the one with the higher solve rate on the [leaderboard](../leaderboard.md), using that model's published runs:

```sh
npm run screen -- --a arm=<screen arm> --b arm=<baseline arm> <screen results.jsonl> records/swe-rebench/results.jsonl
```

| Tasks solved, against the better model | Verdict |
|---|---|
| More than 2.5 points above | Go on |
| More than 2.5 points below | Abandon |
| In between | Go on if at least 10% cheaper per run, otherwise abandon |

If only one of the pair's models has published runs, screen against that one. If the pair goes on, run the other model alone as a ranked entry and apply the rule again against it.

The screen tells a gap of 10 points from none. It misjudges about one gap of 5 points in ten. Publish every attempt, even if you abandon the configuration. A screen that covers all 44 tasks gets its own row in the rankings and a dated [report](../README.md#studies).

## Ranked entry

A ranked entry is 92 new runs under a new arm name: three on each of the 24 changing tasks and one on each of the other 20. Once complete, it replaces the screen row in the rankings. Never add screen runs to its totals. The screen stays in the records and its report.

Until then, published Pi runs on at least five tasks put the configuration in the [leaderboard](../leaderboard.md) with an [estimated rate](../../analysis/README.md#estimated-rate) and no rank.

Post the plan in the issue before the first run and register it in `PLANNED_RUNS` in [selection.mjs](../../analysis/lib/selection.mjs) with `...RANKED_ENTRY`. Map each screen arm to its new arm in the screen's `confirmation` field. Without a plan, [only the first attempt per task counts](../../records/SELECTION.md). Plans posted before [the change](https://github.com/josemanosalvas/orchestrator-bench/pull/81) merged on December 25, 2026, including [#83](https://github.com/josemanosalvas/orchestrator-bench/issues/83), keep their five trials.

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
| `baseline` | Fixture arms only: the arm the fixture report compares it with. The leaderboard finds baselines itself. |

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
