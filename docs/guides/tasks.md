# Tasks

A **task** is one unit of work given to an agent: a statement, a repository state, and tests or checks that grade the result. A **suite** is a set of tasks with one grading rule. This page lists the suites, says where their tasks come from and what the repository holds of them, states the task format decision, and says how to add a source.

## Suites

| Suite | Tasks | Source and version | Run through | Grading |
|---|---|---|---|---|
| `swebench-pro-hard51` | 51 | SWE-bench Pro V2 (Scale AI), repository checkout at commit `66f92766bba642462d4bbe5479e83f91f9211862`, the HARD-51 list `v2/hard51_ids.txt` | `harness/swebench/sbp.mjs` | Patch replay |
| (pilot) | 3 | The same checkout: one navidrome, one ansible and one NodeBB task, the id with the smallest sha256 of `sbp-pilot-1:<id>` in each | `harness/swebench/sbp.mjs` | Patch replay. Run once per configuration to test the pipeline; published, no leaderboard entry |
| `swe-rebench` | 44 | SWE-rebench, as downloaded through Harbor (`swe-rebench/swe-rebench-leaderboard`), the list [`tasks/sets/swe-rebench.json`](../../tasks/sets/swe-rebench.json). The records do not name the dataset version, and have `benchmark.commit` null | `harness/swebench/sbp.mjs`, after [conversion](#swe-rebench-tasks) | Patch replay |
| `long` | 6 | [`tasks/long/`](../../tasks/long/): written for this benchmark, one per upstream repository (NodeBB, ansible, element-web, flipt, vuls, openlibrary). Records carry the commit of the long-tasks repository they were written in | `harness/swebench/sbp.mjs` with `PLAN_EXECUTE_SBP_ROOT=tasks/long` | Patch replay |
| `session` | 9 | [`tasks/session/`](../../tasks/session/): written for this benchmark. Six vague requests of two messages and three scripted sessions of eight messages, on the same six repositories | `harness/swebench/sbp-session.mjs`, `sbp-session-t3.mjs` | End-state checks after the last message |
| `programbench` | 3 | ProgramBench (Meta), checkout at commit `895f659`, with the baseline task text of mini-swe-agent at `04d809c`. The tasks are tty-clock, dupl and code-minimap | `harness/programbench/pb.mjs` | `programbench eval` |
| `fixtures` | 4 | [`tasks/fixtures/`](../../tasks/fixtures/): `bytefmt`, `feedpoll`, `hitwindow`, `invoicer`, written for the study of 2026-11-29 and pinned by hash in [`records/fixtures/2026-11-29/stimuli.sha256`](../../records/fixtures/2026-11-29/stimuli.sha256) | `harness/scripts/run-pi-cell.mjs`, `harness/scripts/t3-cell.mjs` | Fixture checks |

The task counts, the records files and the number of entries per suite are in [experiments/README.md](../../experiments/README.md). How each grading rule works is in [evaluation.md](evaluation.md).

## What the repository holds, and what it must not

The repository holds:

- the id lists in [`tasks/sets/`](../../tasks/sets/) (`hard-51.json`, `pilot-1.json`, `swe-rebench.json`, and the two subsets chosen from outcomes, `swe-rebench-hard17.json` and `hard51-mix-6.json`), each with its source and purpose;
- the tasks written for this benchmark (`tasks/long/`, `tasks/session/`, `tasks/fixtures/`);
- per-run sizes and sha256 hashes in the records.

It must not hold any of the following, in the tree or in a record:

- the statement, the tests or the reference patch of an upstream task. The public SWE-bench Pro tasks come from open-source repositories, most of them under GPL-3.0 or AGPL-3.0, and the licence of the SWE-rebench task content was not verified ([THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md));
- a model's patch, test output, a transcript or a judge's reply, all of which quote or paraphrase task text;
- task images, or checkouts of an upstream task source. They live outside the repository and are found through the environment variables in the [quickstart](quickstart.md#what-you-need).

The leak check and the published-records tests refuse long strings and the shapes that would carry such text (`node harness/scripts/check-leaks.mjs --all`).

## Task format

**The format going forward is the Harbor task directory**, the format Terminal-Bench 2 and SWE-bench Pro V2 use. Our runner stays the Node harness. Replacing it with Harbor's runner, and exporting records in Harbor's result and trajectory formats, are deferred. New task sources arrive as Harbor task directories or through an existing Harbor adapter.

A Harbor task is a directory with an `instruction.md` (the prompt), a `task.toml` (name, timeouts, the environment's image and limits), an `environment/` directory or an image reference, `tests/test.sh` (which writes the reward, 1 or 0, to `/logs/verifier/reward.txt`), and `solution/solve.sh` for the reference solution. The details are in [Harbor's documentation](https://github.com/harbor-framework/harbor).

What our runner reads from a task directory today ([`harness/swebench/tasks.mjs`](../../harness/swebench/tasks.mjs)):

| In the task | Used for |
|---|---|
| `task.toml`, `[environment] docker_image` | The image the agent's commands and the grader run in. Required. |
| `task.toml`, `cpus`, `memory_mb` under `[environment]`; `timeout_sec` under `[agent]` and `[verifier]` | Container limits and the two time limits. |
| `instruction.md` | The task text. |
| `tests/` | Uploaded into the grading container after the agent finishes. `tests/test.sh` must write the reward. |
| `solution/gold_patch.diff` | Only by the `gate` command, which checks that the reference patch resolves the task and an empty patch does not. |

How far each local task kind is from a Harbor task, as of version 0.1.0:

| Tasks | Have | Do not have |
|---|---|---|
| SWE-bench Pro V2 | They are Harbor tasks, read from the upstream checkout. | Nothing to add. |
| `swe-rebench` | Harbor tasks, as Harbor exports them. | The layout the runner reads: the `instance_` prefix, an image in `task.toml`, `memory_mb` and `solution/gold_patch.diff`. [`harness/swebench/rebench.mjs`](../../harness/swebench/rebench.mjs) converts them ([below](#swe-rebench-tasks)). |
| `tasks/long/` | `instruction.md`, `task.toml` (with `[task]`, `[metadata]`, `[verifier]`, `[agent]`, `[environment]` and an image), `tests/test.sh` with helper scripts. | `solution/`, so Harbor's `oracle` agent has nothing to run. An `environment/` directory: the image is only named. `schema_version` in `task.toml`. Nobody has run Harbor's `task lint` or `oracle` on them. |
| `tasks/session/` | The same files as the long tasks, without `[metadata]`; `tests/hidden/` holds the checks. | Everything above, and a place for the scripted user. `session.json` holds the messages, with a check or a probe each, and `instruction.md` is the first message. Harbor's multi-step tasks and simulated user are a different mechanism, and the mapping has not been made. |
| `tasks/fixtures/` | `fixture.json`, `prompt.md`, `project/`, `hidden/`, `grade.mjs`, `solutions/`. | A `task.toml` and a `tests/test.sh`. The fixtures use their own format and grader. |
| ProgramBench | Read from its own repository, by its own loader. | Not a Harbor task directory in this harness. |

## SWE-rebench tasks

A Harbor export of `swe-rebench/swe-rebench-leaderboard` is not in the layout the runner reads. Its task directories have no `instance_` prefix; its `task.toml` names no image, because `environment/Dockerfile` builds one from a prebuilt `swerebench/...` image (adding `uv` and `/logs`); its memory limit is `memory = '8G'`, not `memory_mb`; the reference patch is a here-document inside `solution/solve.sh`; and `instruction.md` is the bare issue text, without the sentence naming the repository's path, which the runner replaces with "the project directory" and refuses to run without. [`harness/swebench/rebench.mjs`](../../harness/swebench/rebench.mjs) writes a converted copy of each task and builds its image, as the recorded runs had them:

- **Task text.** ``A code repository is available in the `/testbed` directory. Your task is to make the changes necessary to resolve the following issue:``, a blank line, then the issue text, trimmed, with CRLF line endings made LF (3 of the 44 tasks have them), ending with one newline.
- **Image.** The Harbor `environment/Dockerfile` with one line added at the end, `ENV PATH=/opt/conda/envs/testbed/bin:$PATH`. The prebuilt image puts the base interpreter first on `PATH`; this puts the task's Python environment first, so `python` under `sbx` is the interpreter that has the project installed. The converted task's `environment/` holds that Dockerfile.

The converter leaves the Harbor `task.toml` and `instruction.md` beside the new ones as `task.harbor.toml` and `instruction.harbor.md`. Nothing it writes is in this repository. The repository's maintainer compared an earlier version of this converter with the conversion the recorded runs used, a private script, on all 44 tasks. The task text and image above are as that conversion makes them; `cpus`, `memory_mb`, both timeouts, the reference patches and the task ids already matched. The image names and the output layout differ, which does not change a run.

The records do not name the version of the dataset their runs downloaded. All 44 tasks of [`tasks/sets/swe-rebench.json`](../../tasks/sets/swe-rebench.json) are in the version below, and the two versions in Harbor's registry hold the same files. With Docker usable by your user and Harbor installed (`pipx install harbor`, version 0.28.0 here), from the root of this repository:

```sh
harbor download "swe-rebench/swe-rebench-leaderboard@sha256:c90d7716b4ab56bd545dd31af46a808ff3ce44c0537fba041524c5dad353a159" -o ~/.cache/sbp/harbor
cd harness
node swebench/rebench.mjs --src ~/.cache/sbp/harbor/swe-rebench-leaderboard --out ~/.cache/sbp/swe-rebench --set swe-rebench --build
PLAN_EXECUTE_SBP_ROOT=~/.cache/sbp/swe-rebench node swebench/sbp.mjs gate --set swe-rebench
```

The download holds all 860 tasks of the dataset (73 MB); the build pulls one image per task. The last command checks that each reference patch resolves its task and an empty patch does not. Run the tasks with `PLAN_EXECUTE_SBP_ROOT` set the same way. The runner labels their records `swebench-pro-v2`; the publish script relabels rows whose run id starts with `sbp-reb-` as `swe-rebench` ([records.md](records.md)), so use that prefix.

## Adding a task source

1. **Get the tasks as Harbor task directories.** Use an existing Harbor adapter for the source if there is one, or write one. Keep the output outside this repository.
2. **Check the licence.** Read the source's licence and, for task content derived from other repositories, theirs. Add what you find to [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md), and write "not verified" for what you could not establish.
3. **Prove the tasks are solvable and gradable.** The reference patch resolves each task and an empty patch does not. The `gate` command of `harness/swebench/sbp.mjs` does this for the tasks of a set ([harness/swebench/README.md](../../harness/swebench/README.md#run)); it needs Docker and the upstream checkout, and was not run for this page. Running Harbor's own `oracle` and `nop` agents on the same tasks and requiring the same rewards from our runner is the check we want and have not yet done.
4. **Commit only the ids.** Add `tasks/sets/<name>.json`, with `name`, `purpose`, `source` (benchmark, repository, commit, list) and `tasks`, as in [`hard-51.json`](../../tasks/sets/hard-51.json). Tasks you wrote yourself may go under `tasks/<kind>/` if they contain no upstream text.
5. **Define how the suite is run and read.** Add the arms the suite uses (see [configurations.md](configurations.md)), and an entry in `SUITES` of [`analysis/lib/selection.mjs`](../../analysis/lib/selection.mjs) and in `SUITE_INFO` of [`analysis/lib/leaderboard.mjs`](../../analysis/lib/leaderboard.mjs), with the records file, the number of tasks and the grading rule. This is a code change with tests.
6. **Run, publish, rebuild.** Runs go through the harness, the records through the publish script ([records.md](records.md)), and the entries and the leaderboard come from `npm run build:leaderboard`.

Open an issue before you start: a new source changes the schemas and the publish script, so the maintainer needs to agree on its shape.
