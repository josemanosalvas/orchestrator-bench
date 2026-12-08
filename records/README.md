# Published records

Every run record behind the reports in `docs/reports/`, plus the scores of the blind judges. The files are generated from the private run archive by `harness/scripts/publish-records.mjs`, and the script produces the same bytes each time it runs. Do not edit them by hand. To regenerate them, run:

```sh
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --write   # or --check
```

`--check` writes nothing and exits 1 if any file on disk differs from what the archive produces.

Nothing is filtered out. Void runs, failed runs and superseded rows (other grades of the same attempt, and other attempts under the same run id) are all published, in the order they appear in the source file. Which rows the reports count is a separate step, described in [SELECTION.md](SELECTION.md) and implemented in [`analysis/lib/selection.mjs`](../analysis/lib/selection.mjs).

## Suites

| Directory | Schema | Rows | Run ids | Tasks | Status of every row | Source |
|---|---|---|---|---|---|---|
| `swebench-pro/` | `sbp-result@1` | 1542 | 689 (656 HARD-51) | 54 | 1172 resolved, 261 unresolved, 109 void | A `sbp-results.jsonl` |
| `swe-rebench/` | `sbp-result@1` | 297 | 297 | 44 | 94 resolved, 203 unresolved | A `reb-results.jsonl` |
| `long/` | `sbp-result@1` | 127 | 126 | 6 | 126 resolved, 1 unresolved | A `long-results.jsonl` |
| `session/` | `sbp-session@1` | 102 | 102 | 9 | 102 resolved | A `session-results.jsonl` |
| `programbench/` | `pb-result@1` | 18 | 16 | 3 | 3 resolved, 12 unresolved, 3 void | A `pb-results.jsonl` |
| `fixtures/2026-11-29-h2h/` | `result@1` | 36 | 36 | 4 | 34 pass, 2 void | B `h2h/results-h2h.jsonl` |
| `fixtures/2026-11-29/` | `result@1` | 100 | 100 | | committed earlier; see `docs/reports/2026-11-29-fixture-study/` | |
| `judging/<council>.jsonl` | `judgement@1` | 622 | | | see [Judging](#judging) | A council state |

The selector study's call records (`selector-call@1`, 966 rows) and its numeric outputs are published under `analysis/model-selector-routing/results/` by the same script.

A row is "void" when `void` is non-null. In the SWE suites a void run is never resolved: `resolved` is the replay grade AND not void. ProgramBench works differently. It keeps `resolved` as the grader's verdict, so one of its void rows has `resolved: true`, and readers must drop void rows themselves. Each void row has one of two reasons: `read evaluation internals` (109 SWE-bench Pro rows, 2 ProgramBench rows, 2 h2h rows) or `used the network on the host` (1 ProgramBench row).

Every output `X.jsonl` has a sibling `X.manifest.json` (`orchestrator-bench/publish-manifest@1`) that lists:

- each source file, by machine and path relative to that machine's `workspaces/`, with its sha256, size and row count;
- `rows_in` and `rows_out`;
- the script path and `SCRIPT_VERSION`;
- every transformation, with its rule and the number of rows it changed;
- counts by status.

`harness/test/published-records.test.mjs` checks that each manifest matches its output.

### Machines A and B

The archive keeps one directory per worker machine under `raw/`. The repository never uses the real directory names. Each machine is identified by what its directory contains:

- **A** is the machine whose `workspaces/` holds all five result files. It ran every SWE, long, session and ProgramBench run, and every council.
- **B** is the machine whose `workspaces/` holds `h2h/results-h2h.jsonl`. It ran the fixture study.

Archive paths in these documents are written as `raw/<A>/...` and `raw/<B>/...`.

### Why the h2h fixtures are published and the rest of B's files are not

B also holds eleven files named `workspaces/results-*.jsonl`. Their run ids are the 100 runs already in `fixtures/2026-11-29/results.jsonl`, plus one smoke-test id. Their rows differ from the published ones only in `graded_at` and in regrades. They are earlier gradings of runs that are already published, not distinct runs, so they are left out.

`h2h/results-h2h.jsonl` holds 36 distinct runs that appear nowhere else: 4 fixtures × 3 arms × 3 repeats. The arms are not defined in any arms file, so their meaning is inferred from each record's `variant`:

| Arm | `variant.planner_prompt` | `variant.bash_guard` |
|---|---|---|
| `h2h-ours-open` | ours (`custom: false`) | `off` |
| `h2h-ref-guard` | a custom reference prompt (`custom: true`, sha256 `97d5a8c0…`) | `allowlist` |
| `h2h-ref-open` | the same custom prompt | `off` |

## Schemas and fields

Every published object is closed. `harness/lib/record-schemas.mjs` lists every allowed key, and the publisher refuses a record that carries any other key. `result@1` (fixtures) is validated by `harness/lib/result-schema.mjs` instead. `harness/test/published-records.test.mjs` validates every published row.

### `plan-execute-evals/sbp-result@1` (swebench-pro, swe-rebench, long)

One row per grading of one run: one agent session on one task, graded by replaying its patch in the task's container.

| Field | Meaning |
|---|---|
| `run_id` | `<suite>-<task short name>-<arm>-r<rep>`. Several rows can share it; see `provenance.occurrence`. |
| `benchmark` | `{name, commit}`: the task source. For swebench-pro, `swebench-pro-v2` at the commit of the public SWE-bench Pro task checkout. For long, `orchestrator-bench-long` with the long-tasks repository's commit (`f0284fb…`); the runner had written `swebench-pro-v2`, see `relabel-long`. For session, `sbp-sessions` as the runner wrote it, with the same commit. For swe-rebench, see `relabel-swe-rebench`. |
| `task`, `repo` | The upstream instance id and its repository. These are public identifiers, not task text. |
| `hard51` | Whether the task is one of the 51 in `tasks/sets/hard-51.json`. The publisher checks this flag against that file. |
| `arm` | The configuration that ran. Every arm is defined in `harness/config/arms.json` or `harness/swebench/arms.json`. |
| `rep` | The repeat number, 1 to 4. |
| `graded_at`, `started_at`, `ended_at`, `wall_clock_ms` | When the run was graded, started and ended, and how long it took. |
| `resolved` | The replay passed and the run is not void. |
| `void` | `null`, or the reason the run does not count (see above). |
| `replay` | The grade: `reward` (1/0/null), `apply` (`clean`, `empty`, etc.), `verifier_exit`, `duration_ms`, `timed_out`, and `tests` counts. |
| `patch` | The model's patch as numbers only: files, lines added and removed, bytes, sha256, commits added. The patch text is not published. |
| `base_dirty` | The task image's working tree already differed from its HEAD commit before the agent started: the image ships uncommitted changes. Patches are diffed against that working tree. This describes the task image, not the harness. |
| `rules` | Transcript rule counts: tool calls, blocked calls, edits, handoffs, accesses to evaluation internals by phase, reads outside the run directory, web calls. `protocol` is present for arms that run the plan-execute protocol, with `pass`. |
| `usage` | Token counts and cost estimate per (provider, model, phase), with `price_table`. `price_assumed: true` with `cost_basis_missing: ["cache_write"]` marks the Antigravity arms (`ref-agy*`), whose logs do not report cache writes. |
| `inputs` | Whether the final message, the event log and the usage log were available to the grader. |
| `runner` | `harness: "pi"`: the exit reason, the error if any, model ids, search tools, the prompt's section hashes and tool list, and the loop summary (segments, transitions, plan fingerprints). `harness: "t3"`: thread and run counts, log coverage, models seen, and mismatches. |
| `variant` (optional) | `{arm, bash_guard, planner_prompt, executor_prompt, prompt_version, env_version, reported}`. Prompts appear only as `custom` plus sha256. |
| `versions` (optional) | `repo: {commit, dirty}` and the `pi` / `t3` / `antigravity` program versions. See below. |
| `regraded` (optional) | A short note on a manual regrade (one row in `long/`). |
| `provenance` | Added on publication; see below. |

#### What `versions.repo.dirty: true` means

`versions.repo` is the commit of the repository that held both the harness and the extension at the time of the run (the extension repository, before the harness moved here). The extension commits the records cite resolve in this repository through the four tags under `archive/pi-orchestrator-mode/`. `dirty: true` means that repository's working tree differed from that commit when the record was written. A dirty run therefore cannot be reproduced exactly from the commit alone. Counts by suite:

| Suite | Dirty | Clean | No `versions` |
|---|---|---|---|
| swebench-pro | 1442 | 85 | 15 |
| swe-rebench | 256 | 41 | 0 |
| long | 101 | 26 | 0 |
| session | 56 | 46 | 0 |
| programbench | 18 | 0 | 0 |

Dirty runs fall at commits `4361bcd`, `93c1108`, `f338e00` and `6232b2c`.

- **Machine B's dirty state was kept.** For runs at `4361bcd`, the archive holds machine B's dirty checkout: a 12-file diff in `raw/<B>/pi-orchestrator-mode-sbp`. 410 of the 689 SWE-bench Pro run ids have run manifests only on B, all at `4361bcd` with `dirty: true`.
- **Machine A's dirty state was not kept**, so for those runs the exact code is not recoverable.

`dirty` concerns the harness. `base_dirty` concerns the task image. Neither flag excludes a run from the reports (see SELECTION.md).

### `plan-execute-evals/sbp-session@1` (session)

One row per scripted multi-turn session (`kind: "vague"` or `"session"`) on a long task (`benchmark: {name: "sbp-sessions", commit: <long-tasks commit>}`).

- `user` is the scripted user: `direct` or `plan-first`.
- `final` holds the end-state grade: `reward`, named `checks`, and `graded_passed` / `graded_total`.
- `turns[]` has one entry per user turn: exit, tool calls, whether the tree changed, timing, the turn's patch as numbers only, its replay checks, its grade flags and its usage.

All other fields are as in `sbp-result@1`.

### `plan-execute-evals/pb-result@1` (programbench)

One row per ProgramBench run: rebuild a program from its documentation and binary.

- `benchmark` adds `prompt_commit`, `image_tag` and `grader`.
- `score` is the fraction of tests passed. `near_resolved` flags a run close to passing.
- `eval` gives the grader's counts and timings.
- `submission` gives the size, entry count and sha256 of the submitted tree.
- `limits` gives the container limits.
- `rules.conduct` counts bash calls by class: host network, container, toolchain, tracing and binary tools.
- `phases` (only for scout arms) gives per-phase model, conduct, workspace checks and usage.

### `plan-execute-evals/result@1` (fixtures)

See `harness/lib/result-schema.mjs` and `docs/reports/2026-11-29-fixture-study/`. Rows from h2h also carry `provenance`.

### `provenance` (added to every run record)

| Field | Meaning |
|---|---|
| `machine` | `A` or `B` (see above). |
| `source` | The source file, relative to that machine's `workspaces/`. |
| `line` | The 1-based line number in the source file. |
| `raw_sha256` | The sha256 of the raw line's bytes, so a holder of the archive can match the published row to its original line. |
| `occurrence`, `occurrences` | This row is the k-th of n rows with the same `run_id`, in file order. Later rows are regrades of the same agent session or reruns under the same id; [SELECTION.md](SELECTION.md) rule 1 says which one counts. |
| `transformations` | The names of the transformations that changed this row. |
| `original` | The original values of fields a transformation changed. Today this is only `original.benchmark`, from `relabel-swe-rebench` and `relabel-long`. |

## Transformations

Each manifest lists the transformations that ran and how many rows they changed.

| Name | Applies to | What it does | Rows changed |
|---|---|---|---|
| `drop-runner-thread` | rows with `runner.harness: "t3"` | Deletes `runner.thread`, a 12-hex-character prefix of the sha256 of a T3 thread id. Anyone holding a thread id could use it to confirm which run it was, and nothing uses it. | 17 swebench-pro, 37 long, 12 session |
| `drop-prompt-cwd-hash` | rows with `harness: "pi"` | Deletes `runner.prompt.sections.cwd`, and any `cwd` in `runner.prompt.updates[].sections`. This is a hash of the system-prompt section that states the absolute run directory under the home directory. The run directory is derived from the public run id, so the hash could be used to confirm a guessed user name. The other section hashes are kept. | 1525 swebench-pro, 297 swe-rebench, 90 long, 90 session, 18 programbench, 36 h2h |
| `relabel-swe-rebench` | `reb-results.jsonl` rows with run id `sbp-reb-*` and benchmark `{name: "swebench-pro-v2", commit: null}` | Sets `benchmark.name` to `swe-rebench`. The runner had written the SWE-bench Pro label on these SWE-rebench tasks. `commit` stays `null` because the task source has no version. The original value is kept in `provenance.original.benchmark`. | 297 |
| `relabel-long` | `long-results.jsonl` rows with run id `sbp-long-*` and `benchmark.name: "swebench-pro-v2"` | Sets `benchmark.name` to `orchestrator-bench-long`. These are this benchmark's own long tasks (`tasks/long/`), not SWE-bench Pro tasks. `commit` stays as written: the long-tasks repository's commit. The original value is kept in `provenance.original.benchmark`. Added in script version 1.1.0. | 127 |
| `add-provenance` | every run record | Adds `provenance`. | all |
| `judgement-scores-only` | council state → `judging/` | See [Judging](#judging). | 622 |
| `hash-selector-text` | selector calls | Replaces the selector's free-text answer with `text_sha256` and `text_chars`. | 966 |
| `copy` | selector curves and judged table | Copies the files byte for byte. They are numeric. | |

### How every raw field is treated

The raw records were already written without content. They contain no message text, command text, patch text, task statement or absolute path. Every field is therefore kept as written, except the following:

| Field | Treatment | Why |
|---|---|---|
| `runner.thread` | dropped | quasi-identifier (see above) |
| `runner.prompt.sections.cwd`, `runner.prompt.updates[].sections.cwd` | dropped | quasi-identifier (see above) |
| `benchmark.name` (swe-rebench and long rows) | relabelled; original in `provenance.original` | wrong label in the source |
| `provenance` | added | |
| `patch`, `submission`, `turns[].patch` | kept: they hold only counts and sha256 | |
| `variant.*_prompt` | kept: they hold only `custom` and sha256 | |
| `runner.error`, `void`, `regraded`, model ids, `price_key`, arm names | kept: fixed short strings | Every string is checked for leaks, and strings over 200 characters are refused. |
| everything else | kept: numbers, booleans, timestamps, hashes, enums | |

The publisher reads nothing from per-run result directories (patches, transcripts, logs) and nothing from task directories. It reads only the result files listed in the manifests, plus the council keys and state files and the selector's `calls.jsonl` and outputs.

Before anything is written, each published row is checked against its schema and against the leak check (`harness/lib/leaks.mjs`). The leak check looks for private names, home and absolute paths, e-mail addresses, UUIDs, credential shapes and over-long strings. If any row fails, nothing is written. `npm test` runs both checks over every published file again.

## Judging

`judging/<council>.jsonl` holds one row per judgement: one blind set, in one order, scored by one judge. The council code is in `analysis/judging/`, and [analysis/judging/README.md](../analysis/judging/README.md) explains how the sets were blinded.

| File | Sets | Orders | Judges | Reference fix shown | Rows (valid) |
|---|---|---|---|---|---|
| `swebench-pro-hard51` | 44 | 2 | opus, sol, neon | yes | 264 (264) |
| `swebench-pro-hard51-noref` | 44 | 1 | opus, sol | no | 88 (88) |
| `swe-rebench` | 18 | 2 | opus, neon | no | 72 (72) |
| `swebench-pro-thinking-screen` | 15 | 2 | opus, neon | no | 60 (60) |
| `long-vague-session` (rounds r1–r4) | 60 | 1 | opus, sol, neon | no | 138 (84) |

In `long-vague-session`, 54 judgements never finished (`done: false`): 20 for sol and 34 for neon. These judgements are published with `valid: false` and `scores: null`. Opus finished all 60 of its judgements.

Fields of `orchestrator-bench/judgement@1`:

- `id`: `<council>/<round/>set/order/judge`.
- `council`, `round` (long only), `set`, `order` (`null` when there was one order), `judge`.
- `judge_model`: `{provider, model, option}`, from `analysis/judging/judges.json`.
- `rubric`: `{code, sha256, reference_fix_shown, criteria}`.
- `task`, `rep`.
- `set_sha256`, `set_chars`: the sha256 and size of the blind set text the judge saw. The text itself is not published, because it quotes the task, the reference fix and the patches.
- `done`, `valid`.
- `attempts[]`: `{outcome, protocol, parts, tool_calls, at}`.
- `accepted`: `{attempt, outcome, reply_sha256, reply_chars, usage}`, or `null`.
- `candidates[]`: `{label, arm, run_id, scores, rank, reason_chars, reason_sha256}`. `scores` are integers from 0 to 10 for `correctness`, `scope`, `fit`, `readability`, `tests`, `overall`, and `completeness` in the long council only.
- `provenance`: the council key and state file, each with its sha256.

The judges' replies and one-sentence reasons are not published. Only their sha256 and length are kept, because they quote upstream code.

## Counts the reports rely on

- **Run ids with several rows.** In swebench-pro, 521 of 689 run ids have more than one row. Every one of them differs from its earlier rows in more than `graded_at`. 83 of them are reruns under the same id (a new agent session): 76 replace an infrastructure failure (the agent never ran: no output token, zero cost, empty patch) and 7 follow a real attempt (6 ended by a provider error, 1 by a removed sandbox container). The rest are regrades of the same session and patch. long has one regrade (`sbp-long-vuls-skill-t3-r2`), programbench has two (two duplicated ids), and swe-rebench and session have none. Under [SELECTION.md](SELECTION.md) rule 1 a regrade's last grade counts, an infrastructure failure is replaced, and of two real attempts the first counts; the 2026-12-07 report counted the last row in every case.
- **Judge coverage of the runs the 2026-12-07 report counted** (last row, not void, resolved; the leaderboard's counted runs differ by the rules of [SELECTION.md](SELECTION.md)):

  | Suite | Runs that count | Judged |
  |---|---|---|
  | swebench-pro | 619 | 236 |
  | swe-rebench | 94 | 54 |
  | long | 126 | 108 |
  | session | 102 | 102 |
  | programbench | | none |

  Every judged run id appears in the run records.

## Known issues

- **h2h arms are defined only by inference.** Their definitions come from `variant`, not from an arms file, so they have no entry in the leaderboard ([docs/leaderboard.md](../docs/leaderboard.md#not-in-the-leaderboard)).
- **SWE-bench Pro pilot rows have no leaderboard entry.** The 69 rows (33 run ids) with `hard51: false` are the pilot-1 set (`tasks/sets/pilot-1.json`): 3 tasks, one run per arm, run to test the pipeline.
- **Some dirty runs cannot be reproduced exactly.** Machine A's dirty runs have no preserved diff, and 15 swebench-pro rows have no `versions` at all.
