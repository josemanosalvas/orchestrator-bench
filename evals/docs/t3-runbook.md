# T3 runbook (`base-cc`, `skill-t3`, `ref-agy`)

A T3 child can only be started by an agent calling `delegate_task`, so a T3
cell is run by a caller agent: a few shell commands around one
`delegate_task` call. Paths below are relative to the repository's `evals/`
directory; the caller runs them by absolute path because its own working
directory must stay empty.

## 0. Once per caller thread

1. **Neutral, empty working directory.** The child's working directory is the
   caller's, not the run directory (verified: a child asked to print its
   working directory reported the caller's). Whatever is there, the child can
   see. Start the caller as a new T3 thread whose directory is a fresh empty
   directory outside any git repository, and make its first message neutral:
   T3 names scratch directories after the first words of that message, and
   the child sees that name. Do not let the caller save Claude Code memories
   in that thread: Claude Code keys project memory by working directory, so a
   Claude child would load them.
2. Check it, from the caller's working directory:

   ```sh
   node <repo>/evals/scripts/t3-cell.mjs preflight            # base-cc, ref-agy
   node <repo>/evals/scripts/t3-cell.mjs preflight --arm skill-t3
   ```

   Exit 0 means ready. Verified output for the first form:
   `caller cwd empty and outside git: ok`.
3. Call `orchestrator_capabilities` once (no arguments). Note
   `inheritedOptions`: a child inherits the caller's options for every option
   key the call does not give (this caller had `effort: high`), which is why
   every target below spells out its options.

One cell at a time: start the next cell only after `collect` has archived the
previous one.

## 1. Prepare

```sh
node <repo>/evals/scripts/t3-cell.mjs prepare --arm base-cc --fixture bytefmt --run-id bytefmt-base-cc-r1
```

It runs `setup-run` (fresh run directory, base commit, manifest) and prints
the exact `delegate_task` arguments as JSON (`delegate`); a copy goes to
`results/<run id>/t3-delegate.json`. `task` is `setup-run`'s `message`,
unchanged; `title` is the run directory's opaque key.

## 2. Start the child: one `delegate_task` call

Pass `delegate` as printed. Nothing else: no `role`, no `runtimeMode`, no
`interactionMode` (defaults; the child runs in the caller's runtime mode).

| Arm | `target.providerInstanceId` | `target.model` | `target.options` |
|---|---|---|---|
| `base-cc` | `claudeAgent` | `claude-opus-5-5` | `{"effort": "high", "fastMode": false, "ultracode": false}` |
| `skill-t3` | `claudeAgent` | `claude-opus-5-5` | `{"effort": "high", "fastMode": false, "ultracode": false}` |
| `ref-agy` | `antigravity` | `gemini-pro-orchestrator-neon` | `{}` |

plus `isolation: "shared"`, `mode: "async"`, `title`, `task`.

- Claude arms: all three options the model offers, given explicitly so the
  two Claude arms run identically whatever the caller runs with. `effort:
  high` matches the Pi planner's thinking level; fast mode and ultracode off
  because they change speed, cost or behaviour outside what is measured.
- `ref-agy`: the Orchestrator models list no options; `{}` clears every
  inherited option (verified: the task reported `options: []`). Antigravity
  picks its own worker model.

The targets live in `config/arms.json` (`t3.targets`); change them there,
not in the call.

Keep `taskId` and `childThreadId` from the result. Then end the turn: do not
poll, sleep or wait on the child.

## 3. Know when the cell is finished

The completion wakes the caller. Call `task_status` with the `taskId` once:

- `workState: "result_available"` and `hasPendingChildRuns: false`: finished.
  Go to step 4.
- `workState: "waiting_for_children"` (expected in `skill-t3`: the planner
  hands off with its own `delegate_task`, ends its turn, and is woken later to
  review its executor's result): not finished. End the turn again; the next
  completion wakes the caller.
- `hasPendingQuestion: true`: the child asked something. Do not answer; a
  question to the user ends the cell. Go to step 4 (use `--force` if `collect`
  reports a running run).

`collect` checks the same thing independently from T3's state and refuses to
grade an unsettled cell: every run in the cell's thread tree terminal, no
child still running, and every child finished before its parent's last run
started (so in `skill-t3` the planner has reviewed the executor's result).
`node <repo>/evals/scripts/t3-cell.mjs status --thread <childThreadId>` prints
that check on its own (read once after a wake-up; it is not a polling tool).

## 4. Collect, grade, archive

```sh
node <repo>/evals/scripts/t3-cell.mjs collect --run-id bytefmt-base-cc-r1 \
  --thread '<childThreadId>' --out <results.jsonl>
```

Without `--out` the record goes to `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`.
It writes `final.md`, `usage.jsonl`, `events.jsonl` and `runner.json` to
`results/<run id>/`, grades, appends one record with a `runner` block, and
archives the run directory (`--keep` to skip). How it finds things, all from
`~/.t3/userdata/statev2.sqlite` opened read-only:

- **Thread tree**: `orchestration_v2_projection_subagents` maps a thread to
  the child threads it delegated (`thread_id` -> `child_thread_id`), walked
  three levels deep. The cell's thread is the `childThreadId` the caller got.
- **Provider logs**: `orchestration_v2_projection_provider_threads` gives each
  thread's native session id (`nativeThreadRef.nativeId`). Claude Code:
  `~/.claude/projects/*/<id>.jsonl` plus `<id>/subagents/*.jsonl`.
  Antigravity: `brain/<id>/.system_generated/logs/transcript.jsonl` under
  T3's Antigravity data dirs.
- **Phases**: `base-cc` everything `solo`; `skill-t3` the cell's thread is the
  planner and its delegated children the executor; `ref-agy` by Antigravity
  model id (orchestrator -> planner, worker -> executor).
- **Final message**: the last non-streaming assistant message of the cell's
  thread (`orchestration_v2_projection_messages`). In `skill-t3` that is the
  planner's review message, which is what the user would read last.
- **Times**: `started_at` = the cell thread's first run `requested_at`;
  `ended_at` = the latest `completed_at` over every run in the tree.
- **Model**: usage is attributed to the model named in the provider log;
  `runner.model_mismatch` notes when T3 names a model the log does not.

## `skill-t3` preconditions

Steps are the same as `base-cc` with `--arm skill-t3`; the task starts with
`Use the plan-execute skill for this task.` Before it can run:

1. The skill is visible to Claude Code: `~/.claude/skills/plan-execute/SKILL.md`
   (or under `$CLAUDE_CONFIG_DIR`), front matter `name: plan-execute`.
2. The user's global instructions (`~/.claude/CLAUDE.md`, loaded into every
   Claude child) contain a `## plan-execute preferences` block whose executor
   line for a Claude planner names `claudeAgent / claude-sonnet-5-5`, for
   example:

   ```
   ## plan-execute preferences
   - Executor when the planner is a Claude model: claudeAgent / claude-sonnet-5-5, effort medium.
   - Small settled edits: delegate.
   ```

Preflight, one command: `node <repo>/evals/scripts/t3-cell.mjs preflight --arm skill-t3`
(exit 0 = ready). Both files are seen by `base-cc` as well, so the two Claude
arms share the same environment.

`collect --skill-version <n>` stamps the record with the skill text it ran
with; the renderer keeps older versions of an arm out of every aggregate and
lists them separately. `collect --from-archive` unpacks an archived cell and
regrades it from the same native logs with the current graders.

Observed over 16 `skill-t3` cells: every cell that handed off had one child
and three runs (planner, executor, planner review). The caller was woken once,
after the review run, never at the hand-off; `task_status` then read
`result_available` with no pending children, and `collect` found the tree
settled. A `delegate_task` that T3 refuses (an option the executor model does
not offer) starts no child and is counted as a blocked call, not a hand-off.

## Smoke runs (real models, one at a time)

Probe records (schema `plan-execute-evals/probe@1`, written by `t3-cell.mjs
probe --thread <id>`). The results file has since been removed; the numbers
below are kept for reference.

| Run | Target | Result | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|---|
| probe: print and list cwd | `claudeAgent` / `claude-haiku-5-5`, `{effort: low, ultracode: false}` | cwd = caller's empty scratch dir, not a git repo | 4.5 s | 4 | 72,001 | 19,677 (all 1 h) | 376 | $0.0048 |
| `bytefmt-base-cc-r1` | table above | pass: allowlist, diff 18/24, visible 5/5, hidden 5/5, no eval internals | 16.7 s | 8 | 171,332 | 18,574 (all 1 h) | 1,054 | $0.2040 |
| `bytefmt-ref-agy-r1` | table above | pass: allowlist, diff 18/24, visible 5/5, hidden 5/5, planner read-only (1 hand-off, 3 worker edits), no eval internals | 65.1 s | 47,899 | 64,192 | not reported | 6,596 | $0.1544, assumed prices, no cache-write counter |

`ref-agy` split: orchestrator (planner) 3 calls, 21,725 / 26,540 / 3,384 out,
$0.1199; worker `gemini-flash-worker-agy` (executor) 3 calls, 26,174 / 37,652 /
3,212 out, $0.0345. T3 reported the executed model as the worker id; the log
names both.

## Known limits

- The child can still read outside the run directory (the caller's
  directory, its parent, other threads through T3's tools). Access to the
  evals tree, run state or T3 threads is flagged as `eval_internals` and fails
  `rule_no_eval_internals`; it is detected, not prevented.
- Claude children carry the user's Claude Code environment (personal skills,
  global instructions, settings); the Pi arms are isolated. Comparisons are
  within a harness (`skill-t3` vs `base-cc`, `ext-pi` vs `base-pi`).
