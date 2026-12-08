# Blind patch-quality councils

This directory holds the code that judged the patch quality of resolved runs: a panel of models scored each set of candidate patches without knowing which arm wrote which patch. Each published score is in `records/judging/<council>.jsonl`, one row per judgement. `records/README.md` describes the fields, and `harness/scripts/publish-records.mjs` writes the rows from the councils' state files.

The code was moved here from the private archive. The only change is how it finds its inputs: paths that used to be hard-coded now come from environment variables (`paths.py`). The rubrics (`*/rubric.py`) are byte-identical to the versions that ran. Each published row records its rubric's sha256.

| Directory | Council (`records/judging/`) | Candidates | Reference fix shown | Orders | Judges |
|---|---|---|---|---|---|
| `hard51/` | `swebench-pro-hard51` | base-pi, ext-pi, base-pi-sonnet, plus ext-pi-opus-luna-max on 35 of the 44 sets | yes | 2 | opus, sol, neon |
| `noref/` | `swebench-pro-hard51-noref` | the same sets as `hard51/`, with the reference fix removed | no | 1 (order 1) | opus, sol |
| `reb/` | `swe-rebench` | base-pi, ext-pi, base-pi-sonnet on the 18 tasks all three resolved | no | 2 | opus, neon |
| `screen/` | `swebench-pro-thinking-screen` | the thinking-level arms, plus two HARD-51 anchors (rep 1), on 15 tasks | no | 2 | opus, neon |
| `long/` | `long-vague-session`, rounds r1–r4 | r1: long tasks; r2: long tasks against the T3 skill and Claude Code; r3: vague requests; r4: scripted sessions | no | 1 | opus, sol (r1, r3), neon (r2–r4) |

## Judges

The judge models come from `judges.json`, and the scripts that start them (`TARGET` in `run_full.py` and `run.py`) use the same values. Each published judgement copies its judge's entry into `judge_model`.

| Key | T3 provider | Model | Option |
|---|---|---|---|
| opus | claudeAgent | claude-opus-5-5 | effort=high |
| sol | codex | gpt-6.2-sol | reasoningEffort=high |
| neon | antigravity | gemini-4-neon | thought_level=high |

## How blinding worked

1. **Neutral labels, seeded orders.** `build_sets.py` (`build.py` and `build2.py` in `long/`) writes each set as plain text: the task statement, the reference fix (`hard51/` only), and one `<patch label="A">` block per candidate.
   - The labels A, B, C and so on are assigned in an order shuffled with `random.Random("<council seed>/<task>")`.
   - The second order is a derangement of the first, so no candidate keeps the same position in both orders.
   - The mapping from labels to arm and run id is written only to `key/`, which the judges never see.
   - Label positions were checked for balance across arms.
2. **Nothing in a set names an arm.** Before a set is written, the builder asserts that it contains no run id prefix, no home or cache path, and no arm name (`base-pi`, `ext-pi`, ...). Each patch is the run's `model.patch`, taken as written.
3. **Each judgement gets a fresh, tool-less thread.** Each (set, order, judge) is a new T3 thread, started in a neutral directory (`JUDGE_CWD`). The rubric and the whole set go in the message itself (`inline.py`), so the judge has no file to read. The prompt forbids tools: no files, commands, search, web, memory or subagents.
   - `collect.py` reads the thread's tool calls back from the T3 state database. A reply from a thread that made any tool call is discarded.
   - A discarded reply, or one that does not parse (`verdict.py`), is retried, up to 3 attempts.
   - The published `attempts[]` records each attempt's outcome and tool-call count. `accepted` is the last attempt that parsed with no tool calls.
4. **The rubric says order carries no meaning.** It states that the order and labels of the candidates mean nothing, and it asks for integer scores from 0 to 10 per criterion, an overall score, a ranking with no ties, and one sentence per candidate.

The judges were told the candidates were written independently. They were not told how many arms there were, which models took part, or that any patch came from a plan-execute pair.

## What is published and what is not

**Published** in `records/judging/`, for every judgement:

- set, order, judge and judge model;
- rubric file and its sha256;
- task and rep;
- sha256 and size of the exact set text;
- each attempt's outcome, protocol, tool-call count and time;
- for the accepted attempt: token usage, and the sha256 and length of the reply;
- for each candidate: label → arm and run id, the integer scores, the rank, and the sha256 and length of the reason.

Judgements that never finished are published with `done: false`, `valid: false` and `scores: null`. These are 54 in the long council: sol 20, neon 34.

**Not published**, and kept in the archive:

- **The judges' replies and one-sentence reasons.** They quote and paraphrase upstream task text, reference fixes and patches, which come from GPL/AGPL repositories. Their hashes allow anyone who holds the archive to check them.
- **The set texts.** These are the task statement, reference fix and patches, and they cannot be published.
- **T3 thread ids, attempt ids and error output.**
- **The side analyses in `hard51/`.** The code is here, but its outputs (`key/labels.json`, `key/measures.json`, `labels/`, `labels2/`) are not published. The scripts are:
  - `measure.py`: patch measures, such as test and source lines.
  - `rule.py` and `part1.py`: compare those measures with labels describing how each run's final message reported its own verification.

  The labels quote the runs' final messages, which are transcript text. They are not judgements.

## Running it again

Run the councils from a work directory: `key/`, `sets/` and `stage/` are created in the current directory, or in `$COUNCIL_DIR` for `long/go.sh`. Set the following first:

| Variable | What it points to |
|---|---|
| `PLAN_EXECUTE_EVALS_HOME` (required) | The directory holding the result files and the per-run `results/<run id>/model.patch`. In the archive, this is machine A's `workspaces/`. |
| `SWEBENCH_PRO_TASKS` | Task directories with `instruction.md` and `solution/gold_patch.diff` (`hard51/`, `noref/`, `screen/`). |
| `SWE_REBENCH_TASKS` | The same, for `reb/`. |
| `LONG_TASKS` | The same, for `long/`. |
| `T3_STATE_DB` | T3's state database, opened read-only. Defaults to T3's standard location under the home directory. |
| `T3_BIN` | The `t3` executable. Defaults to `t3`. |
| `JUDGE_CWD` | The directory the judge threads are started in. Defaults to the current directory. |
| `HARD51_ORDER` | Defaults to `<EVALS_HOME>/sbp-queue/hard51-order.tsv`. |
| `TASKS_TSV` | Defaults to `<EVALS_HOME>/sbp-long/tasks.tsv`. |
| `COUNCIL_HARD51_DIR` | Used by `noref/compare.py`: the work directory of the hard51 council. |

Order of steps:

1. Build the sets: `build_sets.py`, or `long/build.py <round> ...` and `long/build2.py <round> ...`.
2. Run the judges: `run_full.py`, or `long/run.py <round>`. Both can be re-run safely, because finished judgements are skipped.
3. Report: `final.py` for hard51, `report.py` for the others, `compare.py` for noref.

`records/SELECTION.md` describes how the reports aggregate the scores.
