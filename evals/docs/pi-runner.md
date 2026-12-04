# Pi runner (`base-pi`, `ext-pi`)

One command runs one cell end to end:

```sh
cd evals
node scripts/run-pi-cell.mjs --arm base-pi --fixture bytefmt --run-id bytefmt-base-pi-r1
node scripts/run-pi-cell.mjs --arm ext-pi  --fixture bytefmt --run-id bytefmt-ext-pi-r1
```

Options: `--arms-file <arms.json>` (arms outside the public `config/arms.json`;
see [Variant arms](#variant-arms)), `--out <results.jsonl>` (default `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`),
`--timeout <sec>` (default 1800), `--rep <n>`, `--pi <cmd>` (default `pi` on
`PATH`), `--keep` (do not archive), `--force` (recreate an existing run id),
`--faux <script.json>` (dry run, below).

Exit codes: 0 graded; 2 graded, but the run did not end with a workflow-done
marker (timeout or Pi failure; `runner.exit` in the record says which);
3 not runnable (`rg` or `fd` missing, no credentials, setup failed); 64 usage.

## What it does

1. Unless `--faux`, checks that `rg` and `fd` resolve to executable files on
   the `PATH` Pi will get: Pi's `grep` and `find` tools run them, and Pi only
   looks there and in the agent dir's empty `bin/` (with `--offline` it never
   downloads them). Either missing: exit 3, nothing is set up. The record's
   `runner.search_tools` holds the result as `{ rg, fd }` booleans.
2. Rebuilds the dedicated Pi agent dir `$PLAN_EXECUTE_EVALS_HOME/pi-agent/`
   (see [Isolation](#isolation)) and, unless `--faux`, checks
   `pi auth check --provider <p>` against it for the planner's provider (and
   the executor's, for `ext-pi`). Not ready: exit 3, nothing is set up.
3. Runs `scripts/setup-run.mjs` and takes `runDir`, `pathPrepend` and
   `message` from its output, so the message is byte-for-byte what
   `setup-run` prints.
4. Starts `pi --mode rpc` with the run directory as its working directory and
   `pathPrepend` on `PATH`. For `ext-pi` it first sends `/plan-execute on` as
   its own prompt (Pi answers `disposition: "handled"`; an error notice from
   the extension stops the cell), then the message. For `base-pi` it sends the
   message only. Extension dialogs are cancelled; nothing else is ever sent.
5. Waits until Pi settles after the extension has written a `workflow_done`
   telemetry record (each settle writes one with the loop off, so the
   baseline uses the same marker). `started_at` is taken just before the first
   input, `ended_at` when the marker is seen. On timeout it sends `abort` and
   collects whatever is there.
6. Saves `get_last_assistant_text` as `final.md` and finds the session file
   via `get_state`.
7. Normalises: telemetry to `usage.jsonl` (1 h cache writes joined from the
   session file), the session file to `events.jsonl`.
8. Grades, adds a `runner` block to the record (exit, workflow-done reason,
   activation result, tool calls, search tools, models, prompt fingerprint, loop summary)
   and a `variant` block (see [Variant arms](#variant-arms)), appends it, and
   archives the run directory (unless `--keep`).

Everything it writes is under `results/<run id>/`, outside the run directory:
`pi-telemetry.jsonl`, `pi-session/<session>.jsonl`, `final.md`,
`usage.jsonl`, `events.jsonl`, `runner.json`.

## Isolation

Both arms see the same environment; the only difference is the extension's
loop being on or off.

- **Same extension, loaded in both arms.** `--no-extensions -e
  extensions/plan-execute/index.ts`. The config written to the agent dir has
  `enabled: false`, so `base-pi` runs with the loop off (no prompt section, no
  hand-off tools, write tools unchanged) and `ext-pi` turns it on with its
  activation command, exactly as a user would. Loading it in the baseline as
  well keeps the telemetry format and the workflow-done marker identical.
- **Dedicated agent dir** (`--agent-dir`): `settings.json` with no packages,
  `plan-execute.json`, and nothing else. No personal settings, packages,
  global `AGENTS.md`, skills, prompt templates, themes or models file.
- **Flags**: `--no-skills --no-prompt-templates --no-themes
  --no-context-files --no-mcp --no-approve --offline`. Project-local files are
  ignored (`--no-approve`); none of the fixtures ships an `AGENTS.md` or
  `CLAUDE.md` anyway. `--offline` only stops startup update and catalog
  checks.
- **Models**: planner and executor ids from `config/arms.json` (`models`),
  thinking levels and the guard's observe commands from its `pi` section.
  Pi starts on the planner with `--model` and `--thinking`; the extension
  switches to the executor after a hand-off.
- **Credentials**: Pi reads them per provider. The agent dir gets a symlink
  `auth.json -> ~/.pi/agent/auth.json` (Pi's own store; override with
  `PI_EVAL_AUTH_FILE`), so `pi auth login anthropic` once is enough and token
  refreshes write back. Provider environment variables such as
  `ANTHROPIC_API_KEY` pass through. Credentials of other tools are never read.
- **Environment**: `PI_PLAN_EXECUTE_*` and `PI_CODING_AGENT_*` variables,
  `NODE_OPTIONS` and `NODE_TEST_CONTEXT` of the caller are removed so nothing
  outside the agent dir steers a run.

Proof that the arms differ only by the extension: each record's
`runner.prompt` lists the prompt sections Pi sent first (name and hash, no
text) and the tool names. The faux runs show identical `preamble` and `docs`
sections; `ext-pi` adds `plan_execute_protocol` and `exit_plan_mode` and, while
planning, removes `edit` and `write` (so its `tools` and `rules` sections
differ). `cwd` differs because each cell has its own run directory.
`runner.prompt.updates` lists every later system-prompt change in the same
form (the phase it was written in, the changed sections' hashes, tools added
and removed): in `ext-pi`, the switch to the executor restores `edit` and
`write`, adds `request_plan_review`, and its `rules` section hashes the same
as the baseline's.

## Variant arms

An arm can carry extension settings for its cells, and arms that are not in
the public `config/arms.json` can be run from a file of your own, so a prompt
or guard variant runs without editing the repository. Name the file with
`--arms-file <path>` or `PLAN_EXECUTE_EVALS_ARMS_FILE`; its arms are added to
the public ones (an id already defined there is an error). Example, with one
arm that runs the loop with its own planner prompt and the guard off:

```json
{
  "note": "Private variants; not published.",
  "arms": [
    {
      "id": "ext-pi-planner-draft",
      "harness": "pi",
      "protocol": true,
      "baseline": "base-pi",
      "planner": "$planner",
      "executor": "$executor",
      "activation": { "type": "command", "text": "/plan-execute on" },
      "telemetry": ["pi"],
      "prompt_version": 1,
      "extension": {
        "bashGuard": "off",
        "plannerPromptPath": "prompts/planner-draft.md"
      }
    }
  ]
}
```

```sh
node scripts/run-pi-cell.mjs --arms-file /path/to/variants/arms.json \
  --arm ext-pi-planner-draft --fixture bytefmt --run-id bytefmt-draft-r1
```

- `extension` takes `bashGuard` (`allowlist` or `off`), `plannerPromptPath`
  and `executorPromptPath` (relative to the arms file), and nothing else. They
  are written into the agent dir's `plan-execute.json`; anything left out
  comes from the shared `pi` section (guard) or the built-in prompts. Pi arms
  of the public file may carry it too.
- `$planner` / `$executor` resolve against the public `models`; the Pi
  runner always runs the public planner and executor ids.
- A prompt file that is missing, unreadable or empty stops the cell before
  anything is set up (exit 3).
- `prompt_version` (a positive integer) labels the prompt the arm runs; the
  report keeps only an arm's newest version in its aggregates (see the
  README's "Results").

**Environment version.** `env_version` in the shared `pi` section of
`config/arms.json` (a positive integer, now 2) labels the machine environment
both Pi arms run in, and every real Pi record carries it as
`variant.env_version` (a `--faux` run skips the `rg`/`fd` check and records
`null`); a record without it counts as version 1. Version 1 is the 2026-11-29
runs, made without `rg` and `fd`, so every call to Pi's `grep` and `find`
failed; version 2 has both, and the check above makes that a precondition.
Raise the label whenever the environment changes in a way that could change
what Pi can do. Like `skill_version` and `prompt_version`, the report keeps
only each arm's newest `env_version` in every aggregate and lists older runs
under "Superseded environment versions" (`LABELS` in `lib/render.mjs`). The
environment label is applied before the prompt label, so that section lists
every run of an older environment, those of an older prompt version in a
sub-table. The report refuses to render when a protocol arm and its baseline
are counted at different environment versions (an arm with no labelled
record counts as version 1) or differ in `runner.faux`, or when the counted
records of one arm carry more than one known planner-prompt or
executor-prompt hash (hashes of records with `reported: false`, and `null`
hashes, are ignored), more than one known `bash_guard` setting, or both faux and real
runs. It warns about a fixture that only superseded runs of an arm cover.

The record's `variant` block says what ran, without paths or text:
`arm`, `bash_guard`, `planner_prompt` and `executor_prompt` (each
`{ custom, sha256 }`, as the extension reported them in its `session_config`
telemetry record; `sha256` is the hash of the section text, built-in or
custom), `prompt_version` (from the arm, `null` without one), `env_version` (from the
shared `pi` section, above; `null` in a `--faux` run) and `reported`
(whether that telemetry record was found; without it the flags come from the
arm's settings and the hashes are `null`). A custom prompt's text is kept out
of the results directory: in the saved session file, and in `final.md`, each
occurrence is replaced by `[custom prompt sha256:<hash>]`. `runner.prompt`
still hashes the section as Pi sent it (with Pi's section tags), because it is
computed before that replacement.

## Loop summary (`runner.loop`)

Numbers from the extension's telemetry, no text:

- `segments`: consecutive model calls of one phase and transition, in order.
  `kind` is `solo` (loop off), `plan` (planning a user message), `execute`
  or `review` (the planner after a hand-back). Each has `model`, `thinking`,
  `calls`, `trigger` (what started it), the summed counters with
  `cost_usd_est`, and the counters of its first and last call
  (`first_call`, `last_call`). The first call of an `execute` segment is the
  executor's first call after the model switch; the last call of the `plan`
  segment before it gives the context size at the hand-off.
- `transitions` (`to`, `trigger`, target model), `transition_failed`,
  `bash_blocked` (guard refusals while planning), `checkpoint_steers`,
  `plan_fingerprints` (`start`, `end`, `changed`: planning turns whose
  workspace fingerprint changed), `workflow_done` reasons.
- `seen`: each phase / model / thinking combination with its call count, as
  telemetry recorded it, so the record shows which model ran each phase at
  which thinking level.

## Dry run with the faux provider

```sh
node scripts/run-pi-cell.mjs --arm base-pi --fixture bytefmt --run-id bytefmt-base-pi-faux \
  --faux test/pi-faux/bytefmt-base-pi.json
node scripts/run-pi-cell.mjs --arm ext-pi --fixture bytefmt --run-id bytefmt-ext-pi-faux \
  --faux test/pi-faux/bytefmt-ext-pi.json
```

`--faux` loads `extensions/plan-execute/test/fixtures/faux-provider.ts` (needs
the repository's `node_modules`) and swaps the models for `faux/planner-model`
and `faux/executor-model`; every other flag, the agent dir and the whole
collection and grading path are the same as a real run. The scripts in
`test/pi-faux/` play a correct solution; the `ext-pi` one also has the planner
try a write that the guard blocks. `node --test` runs both cells when a `pi`
binary is available. With real credentials the same command without `--faux`
runs the real models.

## Normalised data

- `usage@1` from `assistant_message` telemetry: `input` is uncached input
  (Pi's providers subtract cache reads and writes), `cacheRead`, `cacheWrite`,
  `output`, `reasoning` when reported, Pi's own cost estimate as
  `reported_cost_usd`, and `cache_write_1h` from the session file. Phase:
  `plan` -> planner, `execute` -> executor, loop off -> `solo`.
- `event@1` from the session file: `read`, `grep`/`find`/`ls`, `edit`/`write`,
  `bash` (mutation heuristic), `exit_plan_mode` = hand-off,
  `request_plan_review` = hand-back, the last text-only assistant message =
  final. Phase comes from the extension's `plan-execute-state` entries. A call
  the harness refused (plan-phase guard, inactive tool, mixed hand-off batch)
  is kept with `blocked: true` and does not count as an edit or a hand-off.
  No message text, command text or absolute path is stored.

## Real-model runs

The runner has run both arms against Anthropic's models. All 60 Pi cells
published in [`results/2026-11-29/`](../results/2026-11-29/) came from it: 24
on 2026-11-29 (both arms, `ext-pi` with prompt version 1), 12 `ext-pi` cells
with prompt version 2 later that day, and the 24 cells of the 2026-12-03
re-run of both arms with `rg` and `fd` installed (environment version 2, the
counted Pi runs). One more real cell, a smoke check before the re-run, is not
published. The credential check through the linked store and `--offline`
with a real provider worked unchanged. What the real runs needed was more
recording, not different running: the loop summary above was added after the
first two cells (their summaries were rebuilt from their saved telemetry and
session files with the same code), and the `rg`/`fd` check and
`env_version` label were added before the re-run. Whether a token refresh
through the link happened during the runs is not recorded.

Thinking levels (`high` planner, `medium` executor) are a choice, not a
measured equivalent of the T3 arms' `effort`.
