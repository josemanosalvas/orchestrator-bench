# Tasks

A task gives the agent a problem and a starting repository. Tests or checks grade the result. Tasks in a suite share a grading rule.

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

See [experiment counts](../../experiments/README.md) and [grading rules](evaluation.md).

## What the repository holds, and what it must not

Commit [task IDs and sources](../../tasks/sets/), original tasks and record metadata such as sizes and SHA-256 hashes.

Keep upstream checkouts and images [outside the repository](quickstart.md#what-you-need). Never commit upstream prompts, tests or reference patches. Model patches, test output, transcripts and judge replies can also contain [licensed material](../../THIRD_PARTY_NOTICES.md). Omit them from files and records.

Run `node harness/scripts/check-leaks.mjs --all` to check for long strings and other possible leaks.

## Task format

Use [Harbor](https://github.com/harbor-framework/harbor) directories for new sources. The Node runner reads these files directly and writes its own records.

A Harbor task includes `instruction.md`, `task.toml`, an image or `environment/`, and a reference solution in `solution/solve.sh`. The verifier in `tests/test.sh` writes 1 or 0 to `/logs/verifier/reward.txt`.

The [task loader](../../harness/swebench/tasks.mjs) reads the following fields.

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

The [converter](../../harness/swebench/rebench.mjs) adapts Harbor tasks for the runner. It adds the `instance_` prefix, converts memory limits to `memory_mb`, extracts the reference patch from `solution/solve.sh` and builds each image.

To match the recorded runs, it normalises line endings to LF, trims the issue text and adds a final newline. It inserts this prompt before the issue, followed by a blank line.

> A code repository is available in the `/testbed` directory. Your task is to make the changes necessary to resolve the following issue:

The runner replaces the path with "the project directory". The converter appends `ENV PATH=/opt/conda/envs/testbed/bin:$PATH` to Harbor's Dockerfile so `sbx` uses the project's Python interpreter. It saves the originals as `task.harbor.toml` and `instruction.harbor.md`.

The records omit the dataset version. Both Harbor registry versions contained the same files, including [all 44 tasks](../../tasks/sets/swe-rebench.json). A comparison with the original private converter confirmed matching task IDs, CPU and memory limits, timeouts and reference patches. Image names and output paths differ.

Install Harbor with `pipx install harbor` (tested with 0.28.0). Check that your user can run Docker. From the repository root, download the dataset and build the selected images.

```sh
harbor download "swe-rebench/swe-rebench-leaderboard@sha256:c90d7716b4ab56bd545dd31af46a808ff3ce44c0537fba041524c5dad353a159" -o ~/.cache/sbp/harbor
cd harness
node swebench/rebench.mjs --src ~/.cache/sbp/harbor/swe-rebench-leaderboard --out ~/.cache/sbp/swe-rebench --set swe-rebench --build
PLAN_EXECUTE_SBP_ROOT=~/.cache/sbp/swe-rebench node swebench/sbp.mjs gate --set swe-rebench
```

The download holds all 860 tasks of the dataset (73 MB); the build pulls one image per task. The last command checks that each reference patch resolves its task and an empty patch does not. Run the tasks with `PLAN_EXECUTE_SBP_ROOT` set the same way. The runner labels their records `swebench-pro-v2`; the publish script relabels rows whose run id starts with `sbp-reb-` as `swe-rebench` ([records.md](records.md)), so use that prefix.

## Adding a task source

Open an issue first to agree on schema and publisher changes.

1. Use or write a Harbor adapter. Keep converted tasks outside the repository.
2. Check licences for the dataset and its source repositories. Add them to [third-party notices](../../THIRD_PARTY_NOTICES.md). Mark unknown licences "not verified".
3. With Docker and the upstream checkout, run [`gate`](../../harness/swebench/README.md#run). Each reference patch must pass and each empty patch must fail. We have yet to compare the rewards with Harbor's `oracle` and `nop` agents.
4. Add task IDs to `tasks/sets/<name>.json` following [hard-51.json](../../tasks/sets/hard-51.json). Only original tasks free of upstream text belong in `tasks/<kind>/`.
5. Define the [arms](configurations.md). Register the records file, task count and grading rule in [`SUITES`](../../analysis/lib/selection.mjs) and [`SUITE_INFO`](../../analysis/lib/leaderboard.mjs). Add tests.
6. Run the suite, [publish the records](records.md) and run `npm run build:leaderboard`.
