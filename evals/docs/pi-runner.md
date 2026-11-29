# Pi runner (`base-pi`, `ext-pi`)

One command runs one cell end to end:

```sh
cd evals
node scripts/run-pi-cell.mjs --arm base-pi --fixture bytefmt --run-id bytefmt-base-pi-r1
node scripts/run-pi-cell.mjs --arm ext-pi  --fixture bytefmt --run-id bytefmt-ext-pi-r1
```

Options: `--out <results.jsonl>` (default `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`),
`--timeout <sec>` (default 1800), `--rep <n>`, `--pi <cmd>` (default `pi` on
`PATH`), `--keep` (do not archive), `--force` (recreate an existing run id),
`--faux <script.json>` (dry run, below).

Exit codes: 0 graded; 2 graded, but the run did not end with a workflow-done
marker (timeout or Pi failure; `runner.exit` in the record says which);
3 not runnable (no credentials, setup failed); 64 usage.

## What it does

1. Rebuilds the dedicated Pi agent dir `$PLAN_EXECUTE_EVALS_HOME/pi-agent/`
   (see [Isolation](#isolation)) and, unless `--faux`, checks
   `pi auth check --provider <p>` against it for the planner's provider (and
   the executor's, for `ext-pi`). Not ready: exit 3, nothing is set up.
2. Runs `scripts/setup-run.mjs` and takes `runDir`, `pathPrepend` and
   `message` from its output, so the message is byte-for-byte what
   `setup-run` prints.
3. Starts `pi --mode rpc` with the run directory as its working directory and
   `pathPrepend` on `PATH`. For `ext-pi` it first sends `/plan-execute on` as
   its own prompt (Pi answers `disposition: "handled"`; an error notice from
   the extension stops the cell), then the message. For `base-pi` it sends the
   message only. Extension dialogs are cancelled; nothing else is ever sent.
4. Waits until Pi settles after the extension has written a `workflow_done`
   telemetry record (each settle writes one with the loop off, so the
   baseline uses the same marker). `started_at` is taken just before the first
   input, `ended_at` when the marker is seen. On timeout it sends `abort` and
   collects whatever is there.
5. Saves `get_last_assistant_text` as `final.md` and finds the session file
   via `get_state`.
6. Normalises: telemetry to `usage.jsonl` (1 h cache writes joined from the
   session file), the session file to `events.jsonl`.
7. Grades, adds a `runner` block to the record (exit, workflow-done reason,
   activation result, tool calls, models, prompt fingerprint), appends it,
   and archives the run directory (unless `--keep`).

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
- **Environment**: `PI_PLAN_EXECUTE_*` and `PI_CODING_AGENT_*` variables of
  the caller are removed so nothing outside the agent dir steers a run.

Proof that the arms differ only by the extension: each record's
`runner.prompt` lists the prompt sections Pi sent first (name and hash, no
text) and the tool names. The faux runs show identical `preamble` and `docs`
sections; `ext-pi` adds `plan_execute_protocol` and `exit_plan_mode` and, while
planning, removes `edit` and `write` (so its `tools` and `rules` sections
differ). `cwd` differs because each cell has its own run directory.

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

## Not yet proven

- A real-model run: Pi has no credentials on this machine yet
  (`pi auth check --provider anthropic` reports `not_ready`), so only the
  faux provider has been run. The credential check, OAuth refresh through the
  symlinked store and `--offline` with a real provider are unexercised.
- Thinking levels (`high` planner, `medium` executor) are a choice, not a
  measured equivalent of the T3 arms' `effort`.
