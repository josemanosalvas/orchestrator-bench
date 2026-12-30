# Published records

Each JSON line describes a grade or a judgement. Files preserve source order, including failures, retries and superseded grades. Apply the [selection rules](SELECTION.md) before computing results.

The prefix `plan-execute-evals` dates from when this harness was the `evals/` folder of [pi-orchestrator-mode](https://github.com/josemanosalvas/pi-orchestrator-mode). Schema IDs keep it so published records stay valid, and some environment variables keep it as `PLAN_EXECUTE_`. Newer names start with `orchestrator-bench`.

## Verify the records

```sh
npm test
node harness/scripts/check-leaks.mjs --records
```

Tests check schemas, source order, manifests and HARD-51 membership. The standalone check reports files and leak counts without printing matches. It checks local user and host names automatically. Supply additional names only through the environment.

```sh
ORCHESTRATOR_BENCH_PRIVATE_NAMES=name1,name2 node harness/scripts/check-leaks.mjs --all
```

## Suites

| Directory | Schema | Rows | Run ids | Tasks | Status of every row | Source |
|---|---|---|---|---|---|---|
| `swebench-pro/` | `sbp-result@1` | 1769 | 916 (883 HARD-51) | 54 | 1365 resolved, 292 unresolved, 112 void | A `sbp-results.jsonl` (1542 rows), then B `hard51-openai/sbp-results.jsonl` (224) and `hard51-openai/sbp-redo-results.jsonl` (3) |
| `swe-rebench/` | `sbp-result@1` | 5910 | 5743 | 44 | 3294 resolved, 2533 unresolved, 83 void | A `reb-results.jsonl` (297 rows), C `reb-results.jsonl` (813), then A `hard17/reb-results.jsonl` (41), `opus56/reb-results.jsonl` (220), `opus56-grid/reb-results.jsonl` (328), `agy-varying14/reb-results.jsonl` (28) and `agy-varying14/reb-results-quota.jsonl` (5), then B `fable-pairs/reb-results.jsonl` (222), then A `agy-neon-medium/reb-results.jsonl` (14) and `agy-neon-medium/reb-results-quota.jsonl` (2), then C `opus56-sonnet56/reb-results.jsonl` (1106), then A `astra63-screen/reb-results.jsonl` (492), `opus56-haiku55/reb-results.jsonl` (440), `prompt-study/pilot/reb-results.jsonl` (48), `prompt-study/confirm/reb-results.jsonl` (96), `astra-pilot/reb-results.jsonl` (72) and `astra-pilot/reb-results-aborted.jsonl` (57), then B `mix-screens/reb-results.jsonl` (213) and `fable-luna/reb-results.jsonl` (220), then A `astra63-sol62/reb-results.jsonl` (660), `astra63-haiku55-screen/reb-results.jsonl` (68), `opus56-luna6-screen/reb-results.jsonl` (68) and `openai-shortlist/reb-results.jsonl` (340), then B `agy-rest30/reb-results.jsonl` (60) |
| `swe-rebench-new/` | `sbp-result@1` | 846 | 846 | 141 | 419 resolved, 427 unresolved | A `opus56-haiku55-confirm/reb-results.jsonl` (474 rows), then B `opus56-haiku55-confirm/reb-results.jsonl` (372) |
| `swe-rebench-157/` | `sbp-result@1` | 2821 | 2821 | 157 | 1649 resolved, 1171 unresolved, 1 void | C `tasks-157/reb-results.jsonl` |
| `long/` | `sbp-result@1` | 127 | 126 | 6 | 126 resolved, 1 unresolved | A `long-results.jsonl` |
| `session/` | `sbp-session@1` | 102 | 102 | 9 | 102 resolved | A `session-results.jsonl` |
| `programbench/` | `pb-result@1` | 18 | 16 | 3 | 3 resolved, 12 unresolved, 3 void | A `pb-results.jsonl` |
| `fixtures/2026-11-29-h2h/` | `result@1` | 36 | 36 | 4 | 34 pass, 2 void | B `h2h/results-h2h.jsonl` |
| `fixtures/2026-11-29/` | `result@1` | 100 | 100 | | committed earlier; see `docs/reports/2026-11-29-fixture-study/` | |
| `judging/<council>.jsonl` | `judgement@1` | 1330 | | | see [Judging](#judging) | A council state |

Filter out non-null `void` values even when `resolved` is true. ProgramBench preserves the raw verdict. Evaluation access voided 109 SWE-bench Pro rows, four SWE-rebench rows, two ProgramBench rows and two h2h rows. Host network use voided one ProgramBench row. A failed credential check cut off one SWE-rebench row, and a provider limit the other 79 and three SWE-bench Pro runs.

The 69 SWE-bench Pro rows with `hard51: false` cover 33 pilot IDs outside the leaderboard. The [routing study](../analysis/model-selector-routing/README.md) publishes selector calls separately.

### Machines A, B and C

Archive paths use `raw/<A>/` for the five suite result files and judging state, and `raw/<B>/` for fixtures. The 11 other result files on B contain earlier grades of the same 100 fixture runs and one smoke test. `hard17/reb-results.jsonl` holds the Astra 6.3 runs of December 19–21, 2026, made on A after `raw/<A>/` was copied and kept in a directory of its own. The same directory holds the `swe-rebench-settings` panel of December 21 and, in `opus56/`, the 220 Opus 5.6 runs of [issue #26](https://github.com/josemanosalvas/orchestrator-bench/issues/26), made on A on December 22. `opus56-grid/` holds the 328 runs of [issue #34](https://github.com/josemanosalvas/orchestrator-bench/issues/34) (December 23–24), `agy-varying14/` the 33 [Antigravity runs](../docs/reports/2026-12-25-antigravity-orchestrator/README.md) of December 23–25, and `agy-neon-medium/` the 16 [at medium thinking](../docs/reports/2026-12-25-neon-medium/README.md) of December 25. The 492 rows in `astra63-screen/` match the [Astra screen](../docs/reports/2026-12-25-astra-6-3-screen/results.jsonl) with provenance added. `astra63-sol62/` holds the 660 runs of the [five-trial study](../docs/reports/2026-12-25-astra-sol/README.md). `astra63-haiku55-screen/` and `opus56-luna6-screen/` hold the 68 runs each of the [Astra → Haiku](../docs/reports/2026-12-26-astra-haiku-5-5/README.md) and [Opus → Luna](../docs/reports/2026-12-26-opus-luna-6/README.md) screens. `openai-shortlist/` holds the 340 runs of the [OpenAI shortlist](../docs/reports/2026-12-26-openai-shortlist/README.md). `opus56-haiku55/` holds the 440 runs of [issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) (December 24–25). `prompt-study/` holds the 144 default-prompt runs of the [planner prompt study](SELECTION.md#planner-prompt-study) (December 19–21), and `astra-pilot/` the 72 runs and 57 interrupted attempts of the [Astra pilot](SELECTION.md#astra-pilot) (December 11–12).

`hard51-openai/` holds the runs of [issue #41](https://github.com/josemanosalvas/orchestrator-bench/issues/41), made on B on December 23 and 24 and also kept in a directory of its own. Beside it, `fable-pairs/` holds the 220 runs of [issue #51](https://github.com/josemanosalvas/orchestrator-bench/issues/51), made on B on December 24 and 25. Two of its 222 rows are runs the provider refused before any output. `mix-screens/` holds the 213 runs of the [mix screens](SELECTION.md#mix-screens) of December 24, one file made of each pair's rows in turn, and `fable-luna/` the 220 runs of [issue #63](https://github.com/josemanosalvas/orchestrator-bench/issues/63), made on B on December 25. `opus56-haiku55-confirm/`, on both machines, holds the 846 runs of [issue #119](https://github.com/josemanosalvas/orchestrator-bench/issues/119), made on December 26: trial 1 and trial 2 of the last 17 tasks on A, trial 2 of the first 124 on B. `agy-rest30/` holds the 60 [Antigravity runs](../docs/reports/2026-12-28-antigravity-44-tasks/README.md) of [issue #85](https://github.com/josemanosalvas/orchestrator-bench/issues/85), made on B on December 25–27.

C is the contributor's machine of [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2). `raw/<C>/` holds the results file attached there on December 20, 2026, already scrubbed. `opus56-sonnet56/`, in a directory of its own, holds the 1,106 rows of [issue #30](https://github.com/josemanosalvas/orchestrator-bench/issues/30) (December 22–25), also scrubbed: 1,100 runs and six repeats. Beside it, `tasks-157/` holds the 2,821 rows of [issue #49](https://github.com/josemanosalvas/orchestrator-bench/issues/49), made on ten rented machines on December 23 and 24. The contributor keeps the patches and transcripts.

The h2h file contains 36 distinct runs across four fixtures, three arms and three repeats. We inferred the arms from `variant`, so they have no leaderboard entry.

| Arm | `variant.planner_prompt` | `variant.bash_guard` |
|---|---|---|
| `h2h-ours-open` | ours (`custom: false`) | `off` |
| `h2h-ref-guard` | a custom reference prompt (`custom: true`, sha256 `97d5a8c0…`) | `allowlist` |
| `h2h-ref-open` | the same custom prompt | `off` |

## Schemas and fields

The [record schemas](../harness/lib/record-schemas.mjs) reject unknown fields. The [fixture schema](../harness/lib/result-schema.mjs) rejects them at the top level and in `provenance` only.

### `plan-execute-evals/sbp-result@1` (swebench-pro, swe-rebench, long)

| Field | Meaning |
|---|---|
| `run_id` | `<suite>-<task short name>-<arm>-r<rep>`. Several rows can share it; see `provenance.occurrence`. |
| `benchmark` | `{name, commit}`: the task source. For swebench-pro, `swebench-pro-v2` at the commit of the public SWE-bench Pro task checkout. For long, `orchestrator-bench-long` with the long-tasks repository's commit (`f0284fb…`); the runner had written `swebench-pro-v2`, see `relabel-long`. For session, `sbp-sessions` as the runner wrote it, with the same commit. For swe-rebench, see `relabel-swe-rebench`. |
| `task`, `repo` | The upstream instance id and its repository. These are public identifiers, not task text. |
| `hard51` | Whether the task is one of the 51 in `tasks/sets/hard-51.json`. The publisher checks this flag against that file. |
| `arm` | The configuration that ran. Every arm is defined in `harness/config/arms.json` or `harness/swebench/arms.json`. |
| `rep` | The repeat number, 1 to 5. |
| `graded_at`, `started_at`, `ended_at`, `wall_clock_ms` | When the run was graded, started and ended, and how long it took. |
| `resolved` | The replay passed and the run is not void. |
| `void` | `null`, or the reason the run does not count (see above). |
| `replay` | The grade: `reward` (1/0/null), `apply` (`clean`, `empty`, etc.), `verifier_exit`, `duration_ms`, `timed_out`, and `tests` counts. |
| `patch` | The model's patch as numbers only: files, lines added and removed, bytes, sha256, commits added. The patch text is not published. The patches of trials 3 to 5 of Opus 5.6 on `schemathesis-3778` are about 16 MB each because they include core dumps. The runner has since left new core dumps out and notes how many in `core_dumps_left_out`, which is absent when there were none. |
| `base_dirty` | The task image's working tree already differed from its HEAD commit before the agent started: the image ships uncommitted changes. Patches are diffed against that working tree. This describes the task image, not the harness. Every row made before the Astra 6.3 runs of December 19 can also read `true` for a clean image that tracks files matched by its own `.gitignore`: the runner left those files out of the base tree and of the patch until the fix noted in the [changelog](../CHANGELOG.md#unreleased). |
| `rules` | Transcript rule counts: tool calls, blocked calls, edits, handoffs, accesses to evaluation internals by phase, reads outside the run directory, web calls. `protocol` is present for arms that run the plan-execute protocol, with `pass`. |
| `usage` | Token counts and cost estimate per (provider, model, phase), with `price_table`. `price_assumed: true` with `cost_basis_missing: ["cache_write"]` marks the Antigravity arms (`ref-agy*`), whose logs do not report cache writes. |
| `inputs` | Whether the final message, the event log and the usage log were available to the grader. |
| `runner` | `harness: "pi"`: the exit reason, the error if any, `ended_on` when the session's last reply was a provider error (`provider-limit` or `provider-error`; on 26 SWE-rebench rows and three void SWE-bench Pro rows; the seven void Antigravity rows and the 57 of the Astra pilot lack it, see [Transformations](#transformations)), `signal` when one ended Pi, model ids, search tools, the prompt's section hashes and tool list, and the loop summary (segments, transitions, plan fingerprints). `harness: "t3"`: thread and run counts, log coverage, models seen, and mismatches. |
| `variant` (optional) | `{arm, bash_guard, planner_prompt, executor_prompt, prompt_version, env_version, reported}`, and `review` (`never`, `stuck` or `final`) when the extension has that setting. Runs without it reviewed when the executor handed back, as `stuck` does. Prompts appear only as `custom` plus sha256. |
| `versions` (optional) | Two layouts, never mixed. Combined (the other records from A and B): `repo: {commit, dirty}` and the `pi` / `t3` / `antigravity` program versions. Split (records from C, the Astra 6.3 and Opus 5.6 runs, the Antigravity runs of December 23–27, the runs of issues #41 and #51, and what the runner writes now): `harness` and `extension` (below) and the program versions, `null` for a program that is not installed. See below. |
| `regraded` (optional) | A short note on a manual regrade (one row in `long/`). |
| `provenance` | Added on publication; see below. |

#### The split `versions` layout

| Field | Meaning |
|---|---|
| `harness` | `null` outside git, else `{repo: "orchestrator-bench", commit, dirty}`: this repository's commit, and whether `harness/`, `tasks/` or `package.json` differ from it (`null` if git could not tell). |
| `extension` | `null` for a T3 run without the extension checkout, else `{repo: "pi-orchestrator-mode", commit, dirty, prompts, skill}`: the checkout's commit (`null` outside git) and dirty state. |
| `extension.prompts` | `files`: sha256 of each prompt file by its path under `prompts/` (`bash-guard/off.md`, never an absolute path); `planner`: sha256 of the built planner prompt per bash guard, or `null`; `executor`: sha256 of the built executor prompt, or `null`. |
| `extension.skill` | sha256 of the skill's `SKILL.md` and `brief-template.md` that exist, or `null` without a skill directory. |

Only hashes, commits, booleans, the two repository names, relative paths and version strings appear. The schema (`harness/lib/record-schemas.mjs`) refuses any other field or value shape.

#### What `versions.repo.dirty: true` means

Before the repository split, `versions.repo` identified the combined harness and extension checkout. The archive tags preserve its commits. Uncommitted changes prevent exact reproduction from a commit alone. In the split layout the same flag is `versions.harness.dirty` and `versions.extension.dirty`, one per repository. `base_dirty` describes the task image. Neither flag excludes a run.

| Suite | Dirty | Clean | No `versions` |
|---|---|---|---|
| swebench-pro | 1442 | 312 | 15 |
| swe-rebench | 256 | 5654 | 0 |
| swe-rebench-new | 0 | 846 | 0 |
| swe-rebench-157 | 0 | 2821 | 0 |
| long | 101 | 26 | 0 |
| session | 56 | 46 | 0 |
| programbench | 18 | 0 | 0 |

Dirty checkouts used `4361bcd`, `93c1108`, `f338e00` or `6232b2c`. B preserved a 12-file diff at `4361bcd` in `raw/<B>/pi-orchestrator-mode-sbp`. Only B has manifests for 410 of the 689 SWE-bench Pro IDs from before December 23, all at that dirty revision. A's changes are lost.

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
| `machine` | `A`, `B` or `C` (see above). |
| `source` | The source file, relative to that machine's `workspaces/`. |
| `line` | The 1-based line number in the source file. |
| `raw_sha256` | The sha256 of the raw line's bytes, so a holder of the archive can match the published row to its original line. |
| `occurrence`, `occurrences` | This row is the k-th of n rows with the same `run_id`, in file order. Later rows are regrades of the same agent session or reruns under the same id; [SELECTION.md](SELECTION.md) rule 1 says which one counts. |
| `transformations` | The names of the transformations that changed this row. |
| `original` | The original values of fields a transformation changed. Today this is `original.benchmark`, from `relabel-swe-rebench` and `relabel-long`, `original.void`, from `void-quota-runs` and `void-pilot-aborted`, and `original.resolved`, from `void-pilot-aborted`. `price-from-pi` only fills nulls. |

## Transformations

| Name | Applies to | What it does | Rows changed |
|---|---|---|---|
| `drop-runner-thread` | rows with `runner.harness: "t3"` | Deletes `runner.thread`, a 12-hex-character prefix of the sha256 of a T3 thread id. Anyone holding a thread id could use it to confirm which run it was, and nothing uses it. | 17 swebench-pro, 109 swe-rebench, 37 long, 12 session |
| `drop-prompt-cwd-hash` | rows with `harness: "pi"` | Deletes `runner.prompt.sections.cwd`, and any `cwd` in `runner.prompt.updates[].sections`. This is a hash of the system-prompt section that states the absolute run directory under the home directory. The run directory is derived from the public run id, so the hash could be used to confirm a guessed user name. The other section hashes are kept. | 1752 swebench-pro, 5801 swe-rebench, 846 swe-rebench-new, 2821 swe-rebench-157, 90 long, 90 session, 18 programbench, 36 h2h |
| `relabel-swe-rebench` | `reb-results.jsonl` rows on a task of `tasks/sets/swe-rebench.json` with benchmark `{name: "swebench-pro-v2", commit: null}` | Sets `benchmark.name` to `swe-rebench`. The runner had written the SWE-bench Pro label on these SWE-rebench tasks. `commit` stays `null` because the task source has no version. The original value is kept in `provenance.original.benchmark`. | 1424 |
| `price-from-pi` | `reb-results.jsonl` usage rows of a model the run's price table did not list, now in [prices.json](../harness/swebench/prices.json) | Sets the null `cost_usd_est` to `reported_cost_usd`, which Pi summed per request at the same rates, fills `price_key`, empties `cost_basis_missing` and sets the run's total. The 128 rows use Astra 6.3. Added in script version 1.3.0. | 128 |
| `void-quota-runs` | rows of `agy-varying14/reb-results-quota.jsonl` and `agy-neon-medium/reb-results-quota.jsonl` | Sets `void` to `ended on a provider limit`. Antigravity's quota ended these runs before they left a patch. The runner detects that ending only in Pi sessions and had written `null`, which is kept in `provenance.original.void`. Added in script version 1.8.0. | 7 |
| `void-pilot-aborted` | rows of `astra-pilot/reb-results-aborted.jsonl` | Sets `void` to `ended on a provider limit`, or to `ended on a provider error` on the one run stopped by a failed credential check. The last reply of each session is that error, which the runner of the time did not look for. One of these patches passed, and its `resolved` becomes `false`, as on every void run. Added in script version 1.17.0. | 57 |
| `relabel-long` | `long-results.jsonl` rows with run id `sbp-long-*` and `benchmark.name: "swebench-pro-v2"` | Sets `benchmark.name` to `orchestrator-bench-long`. These are this benchmark's own long tasks (`tasks/long/`), not SWE-bench Pro tasks. `commit` stays as written: the long-tasks repository's commit. The original value is kept in `provenance.original.benchmark`. Added in script version 1.1.0. | 127 |
| `add-provenance` | every run record | Adds `provenance`. | all |
| `judgement-scores-only` | council state → `judging/` | See [Judging](#judging). | 1330 |
| `hash-selector-text` | selector calls | Replaces the selector's free-text answer with `text_sha256` and `text_chars`. | 966 |
| `copy` | selector curves and judged table | Copies the files byte for byte. They are numeric. | |

The publisher reads result files, panel keys and state, and selector outputs. It never reads task directories, patches or transcripts. Every string is checked for leaks, and strings over 200 characters are refused. Fields the table does not name are published unchanged.

## Judging

Each [panel](../analysis/judging/README.md) writes one row per set, order and judge. The long panel has 54 unfinished judgements (20 Sol, 34 Neon) with `valid: false` and `scores: null`.

| File | Sets | Orders | Judges | Reference fix shown | Rows (valid) |
|---|---|---|---|---|---|
| `swebench-pro-hard51` | 44 | 2 | opus, sol, neon | yes | 264 (264) |
| `swebench-pro-hard51-noref` | 44 | 1 | opus, sol | no | 88 (88) |
| `swe-rebench` | 18 | 2 | opus, neon | no | 72 (72) |
| `swebench-pro-thinking-screen` | 15 | 2 | opus, neon | no | 60 (60) |
| `long-vague-session` (rounds r1–r4) | 60 | 1 | opus, sol, neon | no | 138 (84) |
| `swe-rebench-settings` | 38 | 2 | astra, opus, neon | no | 228 (228) |
| `swe-rebench-opus56-haiku55` | 28 | 2 | opus56, astra | no | 112 (112) |
| `swe-rebench-new-opus` | 60 | 2 | opus56, astra | no | 240 (240) |
| `swe-rebench-new-sonnet` | 60 | 2 | opus56, astra | no | 240 (240) |
| `swe-rebench-pairs` | 482 | 2 | opus56, astra | no | 1928 (1928) |
| `swe-rebench-pairs-neon` | 151 | 2 | neon | no | 302 (302) |
| `swebench-pro-hard51-pairs` | 200 | 2 | opus56, astra | no | 800 (799) |
| `swe-rebench-fable-sonnet56` | 18 | 2 | opus56, astra | no | 72 (72) |

In the last eight the judges ranked the patches and gave no scores, so `rubric.criteria` is empty and every `scores` is `null`. In `swe-rebench-settings` a candidate's `arm` is its setting: `lean`, `default`, `neon`, or `solo` for the planner's model by itself. The set id starts with the pair: `opus`, `fable` or `astra`. Most of its `run_id` values are not in `records/`: they are in the [run lists](../docs/reports/2026-12-19-astra-lean-planner/README.md#method) of the report that describes these runs.

Fields of `orchestrator-bench/judgement@1`:

- `id`: `<council>/<round/>set/order/judge`.
- `council`, `round` (long only), `set`, `order` (`null` when there was one order), `judge`.
- `judge_model`: `{provider, model, option}`, from `analysis/judging/judges.json`.
- `rubric`: `{code, sha256, reference_fix_shown, criteria}`.
- `task`, `rep`.
- `set_sha256`, `set_chars`: the sha256 and size of the blind set text the judge saw. The text itself is not published, because it quotes the task, the reference fix and the patches.
- `done`, `valid`.
- `attempts[]`: `{outcome, protocol, parts, tool_calls, at}`. The 17 `swebench-pro-hard51` attempts with protocol `file` say `tool_calls: 0`, but those judges were given the set as a file and read it with 1 to 12 tool calls. All other judges got the set inline.
- `accepted`: `{attempt, outcome, reply_sha256, reply_chars, usage}`, or `null`.
- `candidates[]`: `{label, arm, run_id, scores, rank, reason_chars, reason_sha256}`. `scores` are integers from 0 to 10 for `correctness`, `scope`, `fit`, `readability`, `tests`, `overall`, and `completeness` in the long council only. They are `null` where the judges only ranked.
- `provenance`: the council key and state file, each with its sha256.

## Counts the reports rely on

The December 7 report used the last grade per ID. Its resolved runs had the following judge coverage.

| Suite | Resolved | Judged |
|---|---:|---:|
| SWE-bench Pro | 619 | 236 |
| SWE-rebench | 94 | 54 |
| Long | 126 | 108 |
| Session | 102 | 102 |
| ProgramBench | 3 | 0 |

## Regenerate the records

The maintainer runs the [publisher](../harness/scripts/publish-records.mjs) against the private archive. Replace `<archive>` with its path.

```sh
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --check
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --write
```

`--check` exits with status 1 on differences. `--write` requires every row to pass schema and leak checks first. Each manifest lists source paths, hashes, sizes, row counts, transformations, script version and status totals.
