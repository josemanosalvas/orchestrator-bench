# Task sources

## Suites

| Suite | Source | Runner |
|---|---|---|
| HARD-51 | [51 IDs](../../tasks/sets/hard-51.json) from Scale AI's SWE-bench Pro V2 at `66f92766bba642462d4bbe5479e83f91f9211862` | `sbp.mjs` |
| Pilot | [Three tasks](../../tasks/sets/pilot-1.json) from the same checkout, one each from navidrome, ansible and NodeBB. | `sbp.mjs`, unranked |
| SWE-rebench | [44 IDs](../../tasks/sets/swe-rebench.json) from a [Harbor export](#swe-rebench-tasks). The records omit the version. | `sbp.mjs` |
| SWE-rebench, new tasks | [141 other IDs](../../tasks/sets/swe-rebench-new.json) from the same export, for [issue #119](https://github.com/josemanosalvas/orchestrator-bench/issues/119) | `sbp.mjs` |
| SWE-rebench, 157 tasks | [The 44 and 113 more IDs](../../tasks/sets/swe-rebench-157.json) from the same export, for [issue #49](https://github.com/josemanosalvas/orchestrator-bench/issues/49) | `sbp.mjs`, unranked |
| [Long](../../tasks/long/) | Six original tasks in SWE-bench Pro images | `sbp.mjs` with `PLAN_EXECUTE_SBP_ROOT` pointing to `tasks/long` |
| [Session](../../tasks/session/) | Six two-message requests and three eight-message sessions | `sbp-session.mjs` or `sbp-session-t3.mjs` |
| ProgramBench | tty-clock, dupl and code-minimap at `895f659`, with mini-swe-agent's prompt at `04d809c` | [`pb.mjs`](../../harness/programbench/README.md) |
| [Fixtures](../../tasks/fixtures/) | [Pinned versions](../../records/fixtures/2026-11-29/stimuli.sha256) of bytefmt, feedpoll, hitwindow and invoicer | `run-pi-cell.mjs` or [`t3-cell.mjs`](t3-runs.md) |

## What the repository holds, and what it must not

Commit original tasks, upstream IDs, source revisions, sizes and hashes. Keep checkouts and images outside the repository. Exclude upstream prompts, tests, reference fixes, model patches, transcripts, test output and judge replies. See [licences](../../THIRD_PARTY_NOTICES.md).

## Task format

For new sources, use [Harbor](https://github.com/harbor-framework/harbor) directories. The [Node loader](../../harness/swebench/tasks.mjs) reads these files.

| File | Required content |
|---|---|
| `instruction.md` | Task prompt |
| `task.toml` | `docker_image`, `cpus` and `memory_mb` under `[environment]`. Set `timeout_sec` under `[agent]` and `[verifier]`. |
| `tests/test.sh` | Write 1 or 0 to `/logs/verifier/reward.txt`. The grader copies tests after the run. |
| `solution/gold_patch.diff` | Reference patch for `gate` |

Long and session tasks name an image and omit `environment/`, `solution/` and `schema_version`. They lack an oracle solution. Sessions also use `session.json` and `tests/hidden/`. Fixtures and ProgramBench use separate graders.

## SWE-rebench tasks

Install Harbor (`pipx install harbor`, tested with 0.28.0) and Docker. The download includes 860 tasks (73 MB). The build pulls images for the 44 selected tasks.

```sh
harbor download "swe-rebench/swe-rebench-leaderboard@sha256:c90d7716b4ab56bd545dd31af46a808ff3ce44c0537fba041524c5dad353a159" -o ~/.cache/sbp/harbor
node harness/swebench/rebench.mjs --src ~/.cache/sbp/harbor/swe-rebench-leaderboard --out ~/.cache/sbp/swe-rebench --set swe-rebench --build
PLAN_EXECUTE_SBP_ROOT=~/.cache/sbp/swe-rebench node harness/swebench/sbp.mjs gate --set swe-rebench
```

Use the same `PLAN_EXECUTE_SBP_ROOT` for runs and write the records to `reb-results.jsonl`. The publisher assigns the suite by results file name, and `sbp.mjs` writes `sbp-results.jsonl` unless `--out` names another file.

```sh
PLAN_EXECUTE_SBP_ROOT=~/.cache/sbp/swe-rebench node harness/swebench/sbp.mjs run-pi --arm <pi arm> --task <id> --run-id sbp-reb-<name> --out "$PLAN_EXECUTE_EVALS_HOME/reb-results.jsonl"
```

To try a configuration at about a third of the cost, [screen it](configurations.md#screen-first). Results on the [14 tasks whose outcome varied in the first planned runs](../../tasks/sets/swe-rebench-varying14.json) are [not ranked](../../records/SELECTION.md#tasks-whose-outcome-varies).

Runs record `benchmark.name` from the task directory: `swe-rebench` when it holds `task.harbor.toml`, `orchestrator-bench-long` for `tasks/long` and `swebench-pro-v2` otherwise. Name SWE-rebench run IDs `sbp-reb-*` by convention.

| Suite | Results file | Runner and `--out` |
|---|---|---|
| SWE-bench Pro | `sbp-results.jsonl` | `sbp.mjs`, the default |
| SWE-rebench | `reb-results.jsonl` | `sbp.mjs --out "$PLAN_EXECUTE_EVALS_HOME/reb-results.jsonl"` |
| Long | `long-results.jsonl` | `sbp.mjs --out "$PLAN_EXECUTE_EVALS_HOME/long-results.jsonl"` with `PLAN_EXECUTE_SBP_ROOT` at `tasks/long` |
| Session | `session-results.jsonl` | `sbp-session.mjs` or `sbp-session-t3.mjs collect`, each with `--out "$PLAN_EXECUTE_EVALS_HOME/session-results.jsonl"`; the default is `sbp-session-results.jsonl` |
| ProgramBench | `pb-results.jsonl` | `pb.mjs`, the default |

The [converter](../../harness/swebench/rebench.mjs) prefixes directories with `instance_`, converts memory limits, extracts the patch from `solution/solve.sh` and puts `/opt/conda/envs/testbed/bin` first on `PATH`. It preserves `task.harbor.toml` and `instruction.harbor.md`.

To match the recorded prompts, it normalises line endings, trims the issue and adds a final newline. It prefixes the issue with this text and a blank line.

> A code repository is available in the `/testbed` directory. Your task is to make the changes necessary to resolve the following issue:

The runner substitutes "the project directory" for the path. The first recorded runs used a private converter. It gave the same IDs, resource limits, timeouts and reference patches. Both dataset versions in Harbor's registry held the same files.

## Adding a task source

1. Agree on schema and publisher changes in an issue. Document upstream licences and mark any you cannot verify.
2. Convert tasks outside the repository. Check that the [reference patch passes and an empty patch fails](../../harness/swebench/README.md#run).
3. Add `tasks/sets/<name>.json` following [hard-51.json](../../tasks/sets/hard-51.json).
4. Define [arms](configurations.md), register the suite in [`SUITES`](../../analysis/lib/selection.mjs) and [`SUITE_INFO`](../../analysis/lib/model.mjs), and test the grading rule.
5. Run the suite, [publish the records](../../records/README.md#regenerate-the-records) and rebuild the leaderboard.
