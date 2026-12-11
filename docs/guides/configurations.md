# Configurations

A **configuration** is the unit the leaderboard ranks: a scaffold, a mode, a planner model with its thinking level and, for a pair, an executor model with its thinking level. This page says how a configuration is defined in the harness (where the code calls the definition an **arm**), how it becomes an entry on the leaderboard, and what a submission has to satisfy.

| Part | Values in the records today |
|---|---|
| Scaffold | `pi` (Pi with the plan-execute extension loaded and its loop off), `pi-plan-execute` (the same with the loop on), `claude-code` (through T3 Code), `t3-skill` (Claude Code with the plan-execute skill), `antigravity` (Antigravity's Orchestrator mode, through T3 Code) |
| Mode | `single`: one model does everything. `pair`: the planner plans and the executor carries the plan out. |
| Planner | A model id and a thinking level. For a single model, this is the model. |
| Executor | A model id and a thinking level, for a pair. |

The single-model configuration in the scaffold that matches a pair's is its **baseline**: for `pi-plan-execute` it is `pi` (the same program, extension loaded, loop off), for `t3-skill` it is `claude-code`, for `antigravity` it is `antigravity`. The leaderboard compares each pair with two baselines, its planner model alone and its executor model alone, each at the pair's thinking level for that model. Only an exact match is used. Without one the comparison says so and names the near matches it did not use. A pair therefore needs those single-model configurations run in the same suite, or its comparison has no numbers.

## How an arm is defined

Arms live in [`harness/config/arms.json`](../../harness/config/arms.json) (the fixture study's five arms and the shared Pi settings) and in the suite's own arms file ([`harness/swebench/arms.json`](../../harness/swebench/arms.json) for the SWE-bench Pro style suites, [`harness/programbench/arms.json`](../../harness/programbench/arms.json) for ProgramBench). A suite's runner loads `config/arms.json` plus its own file, and `--arms-file` or `PLAN_EXECUTE_EVALS_ARMS_FILE` adds a third, for arms you do not want in the repository.

| Field | Meaning |
|---|---|
| `id` | The arm's name. A run record carries it. It must be new. |
| `harness` | `pi` (the harness starts Pi) or `t3` (a caller agent starts a T3 child session, [the T3 runs guide](t3-runs.md)). |
| `protocol` | `true` when the plan-execute loop is on, which makes the arm a pair. |
| `baseline` | The id of the arm to compare it with, where the definition names one. The leaderboard picks baselines itself by the rule above. |
| `planner`, `executor` | `{ provider, id }`, or `$planner`, `$executor` and `$reference`, the models named under `models` in `arms.json`. A single-model arm has no executor. |
| `plannerThinking`, `executorThinking` | The thinking level. When absent, the shared `pi` defaults apply (`high` for the planner, `medium` for the executor). |
| `activation` | How the loop is switched on: a command sent first (`/plan-execute on`), a line in the prompt, or the model id. |
| `prompt_version`, `skill_version` | The version of the planner and executor prompt, or of the skill, that the arm was defined against. |
| `extension` | `bashGuard` (`allowlist` or `off`) and paths to a custom planner or executor prompt. Pi arms only. |
| `scout` | ProgramBench only: a model that probes the reference first and leaves notes for the arm's model. |

A single-model arm for a Pi pair is the same arm with `protocol` false and the model in the planner slot, for example `base-pi-sonnet`. Look at existing arms of each kind before writing one.

## Adding a configuration

1. **Open a "new configuration" issue** with the scaffold, the models, the thinking levels, the suites and the number of trials per task. This is the step where the maintainer and you agree how your result files will get into the repository (see "How records enter" below). Post the plan before the first run: on SWE-rebench, where the leaderboard otherwise counts only each configuration's first run on each task, all the trials of a plan posted in advance count once the plan is added to `PLANNED_RUNS` in `analysis/lib/selection.mjs` ([records/SELECTION.md](../../records/SELECTION.md), rule 4).
2. **Define the arm** in an arms file, and the baselines a pair needs. Check that a model or level you write is the one the records will show: a record whose observed model or level differs from the definition is flagged `model/level mismatch`.
3. **Run every task of the suite.** Only a configuration that completed every task of the suite is ranked. The target is five trials per task, the same number on every task. Runs go through the harness: [quickstart.md](quickstart.md) and the READMEs of each task source.
4. **Run from clean checkouts.** Commit the harness and the extension first. A run made with uncommitted changes in either is flagged `dirty` and cannot be reproduced exactly.
5. **Get the records published.** See below.
6. **Rebuild.** `npm run build:leaderboard` writes the entry `experiments/<suite>/<YYYYMMDD>_<configuration>/`, updates the leaderboard and the README block, and `npm test` checks that the committed files match. You never write an entry by hand: the date in its name is the date of the last counted run, and everything in it (counts, run ids, statistics and flags) comes from the records and the arm definitions.

## How records enter

Records enter this repository only through [`harness/scripts/publish-records.mjs`](../../harness/scripts/publish-records.mjs). It reads the result files of a private archive in a fixed layout (one `workspaces/` directory per machine under `raw/`; the machine holding `sbp-results.jsonl`, `reb-results.jsonl`, `long-results.jsonl`, `session-results.jsonl` and `pb-results.jsonl` is "machine A"), validates every row against its schema, checks it for leaks, and rewrites `records/` as a whole, deterministically, with a manifest per file. It does not merge a second archive into the first. [records.md](records.md) describes it.

So an outside contributor cannot open a pull request that adds records, and there is no pipeline for outside submissions yet. The script cannot merge a second archive into the first, so the maintainer would have to add your result files to the archive's own before running it. That has not happened yet, and the way to do it is for the issue to settle. Before you send result files, you can check them for leaks:

```sh
node harness/scripts/scrub-results.mjs <results.jsonl> --out <checked.jsonl>
```

It drops the one field that identifies a conversation (`runner.thread`) and stops with the location of anything that looks like a path, an address, an id, a credential or a private name (the machine's own names and `ORCHESTRATOR_BENCH_PRIVATE_NAMES`). The publish script runs the same leak check again, and a check against each record's schema.

## Submission checklist

Adapted from the checklist of SWE-bench's `experiments` repository, in our own words, for a configuration of this benchmark. Copy it into the issue or the pull request.

- [ ] **One attempt per run (pass@1).** Each run is a single attempt. Repeated runs of a task are trials planned before their outcomes were known: no repeat was made, and no task subset chosen, because of earlier outcomes. No run was picked or dropped after its tests were seen, and no best-of-k selection was applied.
- [ ] **No use of test knowledge.** Neither the configuration nor its prompts use the task's tests, its reference patch, its hidden checks or any hint beyond the task text. The harness voids a run that reads evaluation files, but it cannot see what a prompt or a scaffold was built from.
- [ ] **No lookup of solutions.** The agent did not search the web for the task's fix. Web tool calls are counted in every record, and in ProgramBench they void the run. State whether the configuration had web access.
- [ ] **Trials per task.** Five on every task, which is the target. If fewer, the entry carries the `trials` flag, and if the numbers differ between tasks, `unequal trials`. Say how many, and why.
- [ ] **Every task of the suite.** Otherwise the configuration is listed under partial coverage and not ranked.
- [ ] **The baselines a pair needs.** The planner model alone and the executor model alone, at the pair's thinking levels, in the matching scaffold, on the same suite. Otherwise the pair has no proper baseline.
- [ ] **Models and levels as defined.** The model ids and thinking levels in the records match the arm's definition, or the difference is stated.
- [ ] **Cost reported for every run.** Each run has its usage, priced from the price table named in the record. Any price assumed for a model, and any missing counter, is stated.
- [ ] **Commits.** The harness commit and the extension commit are recorded, from clean working trees. If a tree was dirty, say so, and keep the diff if you can.
- [ ] **Records through the publish script and the leak check.** The records pass the schemas and `node harness/scripts/check-leaks.mjs --all`. No patch, transcript, test output, judge reply or task text is submitted.
- [ ] **What is different about this configuration.** A paragraph in the issue: the scaffold and its version, the prompts if they are not the repository's, and anything else a reader needs to compare it with the rows next to it.

SWE-bench also asks for reasoning traces and a technical report. This benchmark publishes neither traces nor patches, so it asks for neither; the hashes in the records are what an auditor with access to your files can check.
