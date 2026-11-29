# plan-execute for Pi

A [Pi](https://pi.dev) (`@earendil-works/pi-coding-agent`) extension that runs a two-model
loop in one conversation:

- a **planner** (your strongest model) reads, investigates and decides, read-only;
- an **executor** (a cheaper, faster model) does the work and returns control to the planner
  as soon as the plan stops fitting reality.

Both models share the same thread, so the executor sees everything the planner saw, and the
planner sees everything the executor did. The extension switches the model, thinking level,
tools and one system-prompt section at each hand-off.

Pinned and tested against Pi **1.7.0** (Node **>= 22.19**).

## Contents

- [How it behaves](#how-it-behaves)
- [Install](#install)
- [Configure](#configure)
- [Authenticate the models](#authenticate-the-models)
- [Telemetry and the workflow-done marker](#telemetry-and-the-workflow-done-marker)
- [Headless runs](#headless-runs)
- [Running under T3 Code](#running-under-t3-code)
- [Development and tests](#development-and-tests)
- [Pi primitives used](#pi-primitives-used)
- [Limitations](#limitations)

## How it behaves

Each **user message** goes to the planner model for a planning turn, at any point in the
conversation. While planning:

- `write` and `edit` are removed (plus any tools listed in `planDisabledTools`); every other
  tool stays, including MCP and other extensions' tools.
- `bash` stays, behind a guard (see `bashGuard`) that allows read-only commands and the
  project's configured observe commands (tests, builds, queries).
- The planner either answers directly (for a question or a review, with no hand-off), or calls
  `exit_plan_mode(plan)`.

Calling `exit_plan_mode` hands off. Once the planner's run has settled, the extension switches to
the executor model and thinking level, restores the writing tools, adds `request_plan_review`,
and starts the executor's run with a hidden `[plan handoff]` message holding the plan.

The executor hands back with `request_plan_review(report)` when the plan does not fit (a
"Re-plan if:" sign, a missing file or symbol, an unexplained verification failure, an
undecided choice, an unplanned hard-to-undo action). That starts a **review turn**: the
planner receives the report in a hidden message that begins with `[plan review]`. The
planner reviews and either hands off again, closes out, or asks the user.

Two more things start a review turn:

- **User input during execution.** A message typed (or sent over RPC) while the executor is
  working is held back. Tool calls already running finish; calls that had not started are
  blocked; the run stops; the planner gets a `[plan review]` message with the user's text
  (and images) and a note that work may be partial.
- **Scheduled review** (off by default). After `reviewEveryToolCalls` executor tool calls,
  the executor is steered to finish its current step and hand back with a progress report.

When a run settles and no hand-off is pending, the workflow is done: the extension records a
**workflow-done** marker. There is no review on completion: an executor that finishes simply
reports and stops.

Hand-off tools must be the only tool call in their message. A message that mixes
`exit_plan_mode` or `request_plan_review` with other calls has every call in it rejected,
with an explanation, and the model tries again.

If the user aborts a run (Esc, or a host's stop button) after a hand-off was accepted in that
run, the hand-off is cancelled.

The prompt sections are plain Markdown files:
[`extensions/plan-execute/prompts/planner.md`](../extensions/plan-execute/prompts/planner.md)
and [`executor.md`](../extensions/plan-execute/prompts/executor.md). The hand-off and review
message templates are in
[`extensions/plan-execute/prompts.ts`](../extensions/plan-execute/prompts.ts).

## Install

### 1. Node >= 22.19 side by side (only if your default Node is older)

Pi 1.x needs Node >= 22.19. If your default `node` is older and you do not want to change it,
install a newer Node 22 next to it and give `pi` a wrapper that uses it. Example for Linux
x64 with user-local installs in `~/.local` (adjust the version to the current 22.x release):

```bash
V=v22.23.5    # any Node 22 >= 22.19
cd "$(mktemp -d)"
curl -fsSLO "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz"
curl -fsSL "https://nodejs.org/dist/$V/SHASUMS256.txt" | grep " node-$V-linux-x64.tar.xz\$" | sha256sum -c -
mkdir -p ~/.local/opt && tar -xJf "node-$V-linux-x64.tar.xz" -C ~/.local/opt/
NODE_HOME=~/.local/opt/node-$V-linux-x64
"$NODE_HOME/bin/node" -v
```

### 2. Pi

Install Pi into that Node's own global prefix, then add a wrapper on your `PATH`:

```bash
PATH="$NODE_HOME/bin:$PATH" npm install -g --prefix "$NODE_HOME" @earendil-works/pi-coding-agent@1.7.0

mkdir -p ~/.local/bin
cat > ~/.local/bin/pi <<EOF
#!/bin/sh
# Pi needs Node >= 22.19; run it on the side-by-side Node without changing the default node.
NODE_HOME="$NODE_HOME"
PATH="\$NODE_HOME/bin:\$PATH" exec "\$NODE_HOME/bin/node" "\$NODE_HOME/lib/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js" "\$@"
EOF
chmod +x ~/.local/bin/pi
pi --version     # 1.7.0
```

The wrapper puts the newer Node first on `PATH` for Pi and everything Pi starts (its shell
tool, `npm` for `pi install`), so commands the agent runs inside Pi see that Node too. Your
login shell's `node` is unchanged. If your default Node is already >= 22.19, a plain
`npm install -g @earendil-works/pi-coding-agent@1.7.0` is enough.

### 3. This package

From a local checkout:

```bash
pi install /path/to/pi-plan-execute
pi list
```

Expected output (the path is shown relative to `~/.pi/agent/settings.json`):

```text
Installing /path/to/pi-plan-execute...
Installed /path/to/pi-plan-execute
User packages:
  ../../path/to/pi-plan-execute
    /path/to/pi-plan-execute
```

`pi install` with a local path loads the package in place (no copy): edits take effect on the
next start or `/reload`. To try it for one run without installing, use
`pi -e /path/to/pi-plan-execute`.

Check that it loaded: in the TUI, `/plan-execute status`; or headless:

```bash
printf '{"id":"1","type":"get_commands"}\n' | pi --mode rpc --no-session | grep -o '"name":"plan-execute"'
```

Until a planner and an executor are configured the extension stays off and silent.

## Configure

The config file is `~/.pi/agent/plan-execute.json` (more precisely `<agent-dir>/plan-execute.json`;
the agent dir follows `PI_CODING_AGENT_DIR` / `--agent-dir`). Example with placeholders:

```json
{
  "planner":  { "provider": "<provider>", "model": "<strong-model-id>", "thinking": "high" },
  "executor": { "provider": "<provider>", "model": "<cheaper-model-id>", "thinking": "medium" },
  "bashGuard": "allowlist",
  "observeCommands": ["npm test", "npm run build", "make check"],
  "planDisabledTools": ["<mcp-tool-that-writes>"],
  "reviewEveryToolCalls": 0,
  "telemetryPath": "/path/to/plan-execute.jsonl"
}
```

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Start sessions with the loop on (`/plan-execute on|off` toggles per session). |
| `planner`, `executor` | none | `provider` and `model` as in Pi's model registry (`pi --list-models`), optional `thinking`: `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. Both are required. |
| `bashGuard` | `allowlist` | `allowlist`: while planning, `bash` runs only read-only commands and `observeCommands`. `off`: no guard. |
| `observeCommands` | `[]` | Command prefixes the planner may run, e.g. the project's test and build commands. |
| `planDisabledTools` | `[]` | Extra tools removed while planning (on top of `write` and `edit`), e.g. MCP tools with side effects. |
| `reviewEveryToolCalls` | `0` | Scheduled review after this many executor tool calls; `0` turns it off. |
| `telemetryPath` | unset | JSONL telemetry file; unset turns telemetry off. |

Overrides, strongest last: file → environment → CLI flags.

| Environment variable | Overrides |
|---|---|
| `PI_PLAN_EXECUTE_CONFIG` | path of the config file |
| `PI_PLAN_EXECUTE_ENABLED` | `enabled` (`1`/`0`, `true`/`false`, `on`/`off`) |
| `PI_PLAN_EXECUTE_PLANNER` | `planner`, as `provider/model` or `provider/model:thinking` |
| `PI_PLAN_EXECUTE_EXECUTOR` | `executor`, same format |
| `PI_PLAN_EXECUTE_BASH_GUARD` | `bashGuard` |
| `PI_PLAN_EXECUTE_REVIEW_EVERY` | `reviewEveryToolCalls` |
| `PI_PLAN_EXECUTE_TELEMETRY` | `telemetryPath` |

| Flag | Overrides |
|---|---|
| `--plan-execute-config <path>` | config file path |
| `--plan-execute-telemetry <path>` | `telemetryPath` |

While the loop is on, the extension owns model selection: at session start it selects the
model of the current phase, and each run switches as needed. Picking a model by hand (`/model`)
lasts until the next run start.

The UI shows one status line, `plan · provider/model` (or `review`, `execute`), and the
`/plan-execute on|off|status` command.

## Authenticate the models

Pi resolves credentials per provider; the extension never handles keys. Each of the two
configured providers needs working credentials, otherwise the switch to that role fails
visibly and the loop stays in its current phase.

**Anthropic** (provider `anthropic`):

- API key: `export ANTHROPIC_API_KEY=...` before starting Pi, or store it with
  `pi auth login anthropic --api-key` / `/login`.
- Claude Pro/Max subscription: `pi auth login anthropic` (or `/login anthropic` in the TUI)
  and choose "Anthropic (Claude Pro/Max)"; Pi stores the OAuth token in
  `~/.pi/agent/auth.json`.
- Also recognised: `ANTHROPIC_OAUTH_TOKEN`, `ANTHROPIC_AUTH_TOKEN`.

**OpenAI**:

- Provider `openai`: `export OPENAI_API_KEY=...`, or `pi auth login openai` and choose
  "OpenAI (ChatGPT subscription)".
- Provider `openai-codex`: `pi auth login openai-codex` ("OpenAI (ChatGPT Plus/Pro)", OAuth
  only).

Check readiness without starting a session: `pi auth check --provider anthropic` prints
`ready`, `not_ready` or `invalid`.

Model ids in Pi 1.7.0's bundled catalog (resolved through `ModelRegistry.find`):

| Model | Provider / id |
|---|---|
| Claude Opus 5.5 | `anthropic/claude-opus-5-5` |
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5` |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5-5` |
| GPT 6.x | `openai/` and `openai-codex/`: `gpt-6-astra`, `gpt-6-luna`, `gpt-6-sol`, `gpt-6.1-sol`, `gpt-6.1-terra`, `gpt-6.2-astra`, `gpt-6.2-sol` (`openai/` also has `gpt-6-cyber` and `-healthcare` variants) |

Minimum to run a real pair, for example an Anthropic planner and executor:

1. `pi auth login anthropic` (subscription) or `export ANTHROPIC_API_KEY=...`.
2. Write `~/.pi/agent/plan-execute.json` with `planner` and `executor` set to the ids you want.
3. `pi`, then type a task.

## Telemetry and the workflow-done marker

With `telemetryPath` set, the extension appends one JSON object per line. Every record has
`type`, `ts` (ms since epoch) and `sessionId`.

| `type` | When | Main fields |
|---|---|---|
| `assistant_message` | each assistant `message_end` | `enabled`, `phase` (`plan`/`execute`), `planKind` (`user`/`review`), `transitionId`, `provider`, `model`, `thinking`, `stopReason`, `usage` {`input`, `output`, `cacheRead`, `cacheWrite`, `totalTokens`, `reasoning` when reported}, `cost` (Pi's catalog estimate), `messageTimestamp` |
| `transition` | a hand-off is dispatched | `transitionId`, `from`, `to` (`execute`/`review`), `trigger` (`plan`/`executor`/`scheduled`/`user`), target `provider`/`model` |
| `transition_failed` | a model switch failed | `transitionId`, `to`, `error` |
| `checkpoint_steer` | a scheduled review was requested | `executorToolCalls` |
| `plan_fingerprint` | start and end of each planning turn | `at` (`start`/`end`), `hash`, `statusLines`, `changed` (on `end`) |
| `bash_blocked` | the guard blocked a planning command | `command` |
| `workflow_done` | a run settled with nothing pending | `enabled`, `reason` (`completed`/`aborted`/`switch_failed`), `phase`, `transitionId` |

`plan_fingerprint` hashes `git status --porcelain`, the diff against `HEAD` and the contents
of untracked files (only inside a git work tree). `changed: true` on an `end` record means
planning modified the workspace.

The same workflow-done event is also written to the session as a custom entry
(`plan-execute-done`). One `agent_settled` is **not** the end of a task: a hand-off starts
another run right after it.

With the loop turned off (but telemetry configured), records carry `enabled: false`,
`assistant_message` records are still written and every settle writes `workflow_done`, so
single-model baseline runs can use the same driver and telemetry format.

## Headless runs

[`extensions/plan-execute/examples/headless-driver.mjs`](../extensions/plan-execute/examples/headless-driver.mjs)
starts `pi --mode rpc --no-session`, sends one prompt, waits for the `workflow_done` record,
and prints that run's telemetry records to stdout:

```bash
node extensions/plan-execute/examples/headless-driver.mjs --cwd /path/to/repo \
  --telemetry /tmp/run.jsonl "Add input validation to the signup form"
```

Arguments after `--` go to `pi` (for example `--session-dir`, `--model`, `-e`). Dialogs are
cancelled automatically. Exit codes: 0 done, 1 Pi failed, 2 timeout.

`pi -p "..."` (print mode) also works: the follow-up runs complete before Pi exits.

## Running under T3 Code

Findings from reading T3 Code's Pi provider driver (T3 0.1.6), not from a live run:

- T3 starts `pi --mode rpc` with `--session <file>` (or `--no-session`), the user's
  "Launch arguments" and its own `--extension <t3 MCP extension>`; `binaryPath` defaults to
  `pi` on `PATH`, so the wrapper above works as long as T3's environment has `~/.local/bin` on
  `PATH`. Its compatibility manifest marks Pi `>= 0.84.3` as supported and `>= 1.0.0` as
  recommended; 1.7.0 qualifies.
- Chat sessions do **not** pass `--no-extensions`, so globally installed packages (this one)
  load. T3's auxiliary Pi processes (text generation, fork helpers) pass `--no-extensions
  --no-tools`, so the loop does not run there.
- T3 treats each `agent_settled` as "maybe done" and probes `get_state`; the next run started
  by a hand-off emits `agent_start` right after, which keeps T3's turn open. If Pi ever starts
  work after T3 has closed the turn, T3 stops the session ("Pi started agent work outside an
  active T3 turn"); that is why a user abort cancels a pending hand-off.
- T3 sends mid-turn user messages as `prompt` with `streamingBehavior: "steer"`; the
  extension turns those into a review turn during execution, as in the TUI.
- T3 sends `set_model` only when the user changes the model picker. With the loop on, the
  extension's per-run switch wins, so T3's picker does not control which model runs. Choose
  T3's "default" (inherit) model for Pi threads to avoid confusion.
- `setStatus` and `notify` arrive at T3 as RPC extension UI records.
- T3's MCP tools stay available while planning unless listed in `planDisabledTools`.

## Development and tests

```bash
npm install
npm run check        # typecheck + all tests
npm test             # tests only
```

Both need Node >= 22.19 on `PATH` (the test script refuses older versions). Tests use Node's
built-in runner with TypeScript type stripping; no build step.

- Unit tests (`test/state.test.ts`, `test/config-guard.test.ts`): the pure state machine,
  config loading and the bash guard.
- Lifecycle tests (`test/lifecycle.test.ts`): a real Pi `AgentSessionRuntime` from the pinned
  SDK loads the extension from its file path; a scripted model built on `fauxProvider` from
  `@earendil-works/pi-ai` stands in for both roles and asserts, per request, which model was
  called, which tools were offered and which prompt section was active. Covered:
  plan → execute; execute → review → execute; mixed tool batches rejected; model switch
  failure (planner and executor); user input mid-execution; user abort; scheduled review;
  direct answers with the bash guard and fingerprint; resume, fork and tree navigation; the
  command.
- CLI tests (`test/cli.test.ts`): the real `pi` binary (devDependency) in RPC mode through the
  headless driver, and in print mode, with
  [`test/fixtures/faux-provider.ts`](../extensions/plan-execute/test/fixtures/faux-provider.ts)
  loaded via `-e` as the scripted provider.

No test needs network access or credentials.

## Pi primitives used

Verified against Pi 1.7.0's docs and source, and by running (✔ run = exercised by a test or a
manual run; docs = read in docs/source only).

| Primitive | How it is used | Status |
|---|---|---|
| `before_agent_start`, `event.messageType`, `event.message.customType` | decide the run's phase from what started it | ✔ run |
| `ctx.modelRegistry.find`, `await pi.setModel` | switch model; `false` = no configured auth | ✔ run (false path); throw path docs/source only |
| `pi.setThinkingLevel` after `setModel` | `setModel` resets thinking to the model's default, so it is set afterwards | ✔ run |
| `event.systemPromptOptions.sections` | one section, `plan_execute_protocol`, swapped per phase; Pi sends a section patch rather than a new prompt | ✔ run (content); cache behaviour docs only |
| `pi.getActiveTools` / `pi.setActiveTools` | per-phase loadout computed from the current list | ✔ run |
| `registerTool` with `terminate: true`, `executionMode: "sequential"`, `defaultActive: false` | hand-off tools | ✔ run |
| `tool_call` block | reject mixed hand-off batches; plan-phase bash guard; stop unstarted calls after user input | ✔ run |
| `agent_settled` + `pi.sendMessage({display:false}, {triggerTurn:true})` | dispatch the next run | ✔ run |
| `tool_execution_end` | count executor tool calls | ✔ run |
| `pi.sendMessage(..., {deliverAs: "steer"})` | scheduled-review steer | ✔ run |
| `input` (`streamingBehavior`, `source`), `{action: "handled"}` | hold user input during execution | ✔ run (interactive source); RPC source docs/source only |
| `turn_end` + `ctx.abort()` | stop after the running tool batch | ✔ run |
| `pi.appendEntry`, `ctx.sessionManager.getBranch()` on `session_start` / `session_tree` | persist and restore state | ✔ run (resume, fork, tree) |
| `message_end` | telemetry | ✔ run |
| `registerFlag` / `getFlag` | `--plan-execute-*` flags | ✔ run (telemetry flag) |
| `registerCommand`, `ctx.ui.setStatus`, `ctx.ui.notify` | command and status line | ✔ run (SDK; `setStatus` also seen over RPC) |
| `pi.exec` | git fingerprint | ✔ run |
| Package manifest `pi.extensions`, `pi install <local path>` | packaging | ✔ run |

Where Pi differs from what one might expect:

- `tool_execution_start` fires **before** `tool_call`. "Let the current tool batch finish"
  is therefore implemented as: calls that have not passed `tool_call` yet are blocked, calls
  already executing finish, then the run is aborted at `turn_end`.
- A run requested from an `agent_settled` handler starts after all settled handlers and after
  the `agent_settled` event has gone out to SDK/RPC subscribers. Over RPC a client sees
  `agent_settled` between planner and executor runs, hence the explicit workflow-done marker.
  In-process, `session.prompt()` resolves only after the whole chain, so print mode works.
- Custom messages reach the model as user-role messages; the model does not see `customType`,
  so the hand-off and review messages carry their own `[plan handoff]` / `[plan review]`
  headers.

## Limitations

- The bash guard is pattern matching, not a sandbox: `ls && python3 -c ...` style evasions
  are possible. The workspace fingerprint is the reliable signal that planning stayed
  read-only.
- A hand-off is only in memory between the hand-off call and the end of that run. If Pi exits
  in that window, the hand-off is lost; resuming restores the phase before it.
- If the user types in the few milliseconds between a run settling and the next hand-off run
  starting, Pi treats it as an idle prompt and both messages land in the same run.
- After `/tree` navigation the tools follow the restored phase immediately; the model switches
  at the next run start.
- Nothing has been run against real provider models yet; prompt quality and the
  planner's/executor's adherence to the protocol are what the evaluation suite measures.
