# Blind patch judging

Judges score patches from resolved runs without seeing model names or which agents worked together. Each row below describes a panel: the judge models that scored one group of patches. The records call it a `council`. See [published scores](../../records/README.md#judging) for completed judgements.

| Directory | Panel (`council` in `records/judging/`) | Candidates | Reference fix shown | Orders | Judges |
|---|---|---|---|---|---|
| `hard51/` | `swebench-pro-hard51` | base-pi, ext-pi, base-pi-sonnet, plus ext-pi-opus-luna-max on 35 of the 44 sets | yes | 2 | opus, sol, neon |
| `noref/` | `swebench-pro-hard51-noref` | the same sets as `hard51/`, with the reference fix removed | no | 1 (order 1) | opus, sol |
| `reb/` | `swe-rebench` | base-pi, ext-pi, base-pi-sonnet on the 18 tasks all three resolved | no | 2 | opus, neon |
| `screen/` | `swebench-pro-thinking-screen` | the thinking-level arms, plus two HARD-51 anchors (rep 1), on 15 tasks | no | 2 | opus, neon |
| `settings/` | `swe-rebench-settings` | per pair, its planner's model by itself and the pair under the lean prompt, the default prompt and the Neon setup, on the tasks all of them resolved: 13 with Opus → Sonnet, 16 with Fable → Sonnet, 9 with Astra → Sol (no Neon setup) | no | 2 | astra, opus, neon |
| `pair/` | `swe-rebench-opus56-haiku55` | Opus 5.6 → Haiku 5.5 and Opus 5.6 alone on the 28 tasks both solved | no | 2 | opus56, astra |
| `pair/` | `swe-rebench-new-opus`, `swe-rebench-new-sonnet` | the same pair against Opus 5.6 alone and Sonnet 5.6 alone, on 60 of the new tasks both solved | no | 2 | opus56, astra |
| `pair/` | `swe-rebench-pairs` | 20 comparisons of a pair with one of its models alone, on every task both solved | no | 2 | opus56, astra |
| `pair/` | `swe-rebench-pairs-neon` | the 151 sets of `swe-rebench-pairs` in which a Claude model wrote one patch and an OpenAI model the other | no | 2 | neon |
| `pair/` | `swebench-pro-hard51-pairs` | 5 such comparisons on HARD-51 | no | 2 | opus56, astra |
| `pair/` | `swe-rebench-fable-sonnet56` | Fable 5.2 → Sonnet 5.6 and Fable 5.2 alone on the 18 tasks both solved | no | 2 | opus56, astra |
| `long/` | `long-vague-session`, rounds r1–r4 | r1: long tasks; r2: long tasks against the T3 skill and Claude Code; r3: vague requests; r4: scripted sessions | no | 1 | opus, sol (r1, r3), neon (r2–r4) |

## Judges

[`judges.json`](judges.json) defines the `judge_model` recorded with each judgement.

| Key | Provider | Model | Option |
|---|---|---|---|
| opus | claudeAgent | claude-opus-5-5 | effort=high |
| opus56 | claudeAgent | claude-opus-5-6 | effort=high |
| sol | codex | gpt-6.2-sol | reasoningEffort=high |
| neon | antigravity | gemini-4-neon | thought_level=high |
| astra | codex | gpt-6.3-astra | reasoningEffort=high |

## How blinding worked

1. The builder collected the task, each unmodified `model.patch` and, for HARD-51 only, the reference fix. It rejected patches containing arm names, run ID prefixes or home and cache paths. A task's own text may contain a path, since it is the same for every candidate. The `settings/` builder reports such a set and leaves the decision to us: it reported one, for a path in the task text, and we kept it.
2. It assigned letters with `random.Random("<panel seed>/<task>")` and kept the mapping in `key/`. When a second order existed, every patch changed position. We checked label balance across arms.
3. Each judge received the rubric and set inline in a fresh session: in the `pair/` panel through the model's own command-line program with tools off, in the earlier panels as a T3 thread. For 17 HARD-51 judgements the set was a file that the judge read with tools. Judges ranked candidates without ties, scored each criterion and overall quality from 0 to 10, and gave one sentence per candidate. In `settings/` and `pair/` they ranked and gave the sentence, with no scores.
4. We checked every reply for tool calls, in the program's output or in T3's database. Any other tool use or an unparseable answer triggered a retry, up to three attempts. Only replies that passed both checks qualified. Since December 28, 2026 a reply also fails if Claude Code names another model than the judge's, because it can switch models after a safety refusal. Earlier Claude replies in the `pair/` panel were not checked for this. On that day 16 of the 240 Opus 5.6 questions of issue #119 were asked again, and Opus 5.6 answered all 16.

## What is published and what is not

[Records](../../records/README.md#judging) include scores, attempt outcomes and SHA-256 hashes. Candidate sets, replies and reasons can quote upstream code. The archive retains those texts, T3 IDs and errors. HARD-51 verification labels and patch measurements are separate analyses and remain private.

## Running it again

Use a clean working directory for `key/`, `sets/` and `stage/`. Configure paths in the environment.

| Variable | What it points to |
|---|---|
| `PLAN_EXECUTE_EVALS_HOME` (required) | The directory holding `sbp-results.jsonl`, `reb-results.jsonl`, `long-results.jsonl`, `session-results.jsonl` and the per-run `results/<run id>/model.patch`. In the archive, this is machine A's `workspaces/`. |
| `SWEBENCH_PRO_TASKS` | `v2/tasks` in a checkout of `scaleapi/SWE-bench_Pro-os`: task directories with `instruction.md` and `solution/gold_patch.diff` (`hard51/`, `noref/`, `screen/`). |
| `SWE_REBENCH_TASKS` | `v2/tasks` of the adapted SWE-rebench tasks, for `reb/`, `settings/` and `pair/`. |
| `SETTINGS_RUNS`, `ASTRA_LEAN_RUNS`, `ASTRA_PILOT_RUNS` | For `settings/`: the run directories of the [planner prompt study](../../docs/reports/2026-12-19-astra-lean-planner/README.md), each with `results/<run id>/model.patch`. The first holds `default/`, `leanpair/` and `neon/`. |
| `LONG_TASKS` | `v2/tasks` of the long tasks, for `long/`. |
| `T3_STATE_DB` | T3's state database, opened read-only by `collect.py` for the panels judged in T3 threads. Defaults to T3's standard location under the home directory. |
| `HARD51_ORDER` | The HARD-51 task order. Defaults to `<EVALS_HOME>/sbp-queue/hard51-order.tsv`. |
| `TASKS_TSV` | The long-task list. Defaults to `<EVALS_HOME>/sbp-long/tasks.tsv`. |
| `COUNCIL_HARD51_DIR` | Used by `noref/compare.py`: the work directory of the `hard51/` panel. |

1. Create `key/` and `sets/`, then build the sets with `build_sets.py`. Long rounds use `long/build.py` and `long/build_session_sets.py`. `pair/build_sets.py` takes any pair and single model on SWE-rebench, and `pair/build_panel.py` many comparisons at once. Two panels need more:
   - `hard51/` reads `key/selection.json`, a map from task to repeat. No script writes it: [the rule](../../records/SELECTION.md) is published. After `build_sets.py`, run `hard51/stage.py full s01 s02 …` with every set to write `key/full.json`.
   - `noref/` has no builder. Copy the `hard51/` work directory before it is judged, remove the `<reference_fix>` block from each set, and keep only the order 1 entries of opus and sol in `key/full.json`.
2. From the work directory, run `python3 <judging>/run_full.py <panel>` with `hard51`, `noref`, `reb` or `screen`. Here `<judging>` is the absolute path to this directory. For `settings/` and `pair/` use `python3 <judging>/settings/run.py`, for long rounds `python3 <judging>/long/run.py <round>`. All skip finished judgements. Only one process at a time can judge a panel or round. [`judge.py`](judge.py) calls `claude` and `codex` on their subscription sign-in and removes API keys. It starts no T3 thread. For the Gemini judge set `ANTIGRAVITY_BIN` to a signed-in Antigravity program (`agy`), or it is skipped. Antigravity cannot turn tools off, so they are denied.
3. Use `noref/compare.py` for the no-reference comparison and `report.py` elsewhere. See [aggregation rules](../README.md#judge-preference). The published `settings/` judgements need no private file: see the [study command](../README.md#planner-prompt-study).

`collect.py`, `verdict.py` and `inline.py` in this directory are shared by `hard51/`, `noref/`, `reb/` and `screen/`, and `arm_report.py` by the reports of `reb/` and `screen/`. `hard51/stage.py <round> <sets>` writes one file per set, order and judge under `stage/` and lists them in `key/<round>.json`. `collect.py <round>` and `verdict.py <round>` read the entries of that list that have a `childThreadId`, the judge's T3 thread. No script here sets it.
