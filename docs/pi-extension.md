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
- [The plan-phase bash guard](#the-plan-phase-bash-guard)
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
- Pi's read-only built-in tools `grep`, `find` and `ls` are turned on (`planSearchTools`, on by
  default). Pi 1.7.0 registers them but activates only `read`, `bash`, `edit` and `write` by
  default, so without this the planner would have only `read` and git to search with. Only the
  ones Pi has registered as its own built-ins are turned on: one removed with `--tools` or
  `--exclude-tools`, or replaced by an extension tool of the same name, is not offered. When
  planning ends, exactly the tools it turned on are turned off again, so the executor has the
  tools the user had before planning (a search tool the user already had on stays on). Every
  phase entry derives its tools from that pre-plan list and the current settings, also in a
  resumed session whose `planSearchTools` or `planDisabledTools` changed since it was saved: a
  tool the extension turned on is never handed to the executor as if the user had it.
- `bash` stays, behind a small allowlist (see [The plan-phase bash guard](#the-plan-phase-bash-guard)):
  read-only git, a few basic programs, and the project's observe commands (tests, type checks,
  linters) with plain arguments and a few flags checked per program. For reading and searching files the
  planner uses `read` and the search tools above.
- The planner either answers directly (for a question or a review, with no hand-off), or calls
  `exit_plan_mode(plan)`.

Calling `exit_plan_mode` hands off. Once the planner's run has settled, the extension selects
the executor model and thinking level and starts the executor's run with a hidden
`[plan handoff]` message holding the plan; when that run starts, it restores the writing tools,
adds `request_plan_review` and swaps in the executor's prompt section. If the executor model
cannot be selected, the hand-off is not sent: the loop stays in the planning phase and says so.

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

Tools and the prompt section always match the phase the extension is in, whatever happens to
the model. If the planner model cannot be selected (no credentials, unknown id), a user message
still gets the planner's tools (with `exit_plan_mode`) and prompt section, on whichever model is
active, with a warning each time.

**User input after a hand-off was dispatched but before the executor's run has started** (for
example typed right as the planner's run settles) cancels the hand-off: the message is held
back, the hand-off run is stopped before its first model request, and the planner gets a
`[plan review]` message with the user's text and a note that the hand-off was cancelled. Input
that arrives once the executor's run has started is user input during execution (above).

When a run settles and no hand-off is pending, the workflow is done: the extension records a
**workflow-done** marker. There is no review on completion: an executor that finishes simply
reports and stops.

Hand-off tools must be the only tool call in their message. A message that mixes
`exit_plan_mode` or `request_plan_review` with other calls has every call in it rejected,
with an explanation, and the model tries again.

If the user aborts a run (Esc, or a host's stop button), nothing else starts: a hand-off
accepted in that run is cancelled, and so is a review requested by typing during execution. The
extension tracks the aborts it makes itself separately, so the user's abort always wins.

A message held back for a review turn that then does not start (the user aborted, another run
started first, or the loop was turned off) is not lost: a warning says it was not delivered to
the planner and quotes it, and when there is a UI the text is put back in the editor (in front
of anything already typed there). Images attached to it are not restored; the warning counts
them.

The prompt sections are plain Markdown files:
[`extensions/plan-execute/prompts/planner.md`](../extensions/plan-execute/prompts/planner.md)
and [`executor.md`](../extensions/plan-execute/prompts/executor.md). The planner's paragraph
about its `bash` follows `bashGuard`: `{{bash_guard}}` in `planner.md` is replaced by
[`prompts/bash-guard/allowlist.md`](../extensions/plan-execute/prompts/bash-guard/allowlist.md)
or [`off.md`](../extensions/plan-execute/prompts/bash-guard/off.md). Either section can be
replaced by a file of your own (`plannerPromptPath`, `executorPromptPath`; see
[Your own prompt sections](#your-own-prompt-sections)). The hand-off and review message
templates are in [`extensions/plan-execute/prompts.ts`](../extensions/plan-execute/prompts.ts).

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
pi install /path/to/pi-orchestrator-mode
pi list
```

Expected output (the path is shown relative to `~/.pi/agent/settings.json`):

```text
Installing /path/to/pi-orchestrator-mode...
Installed /path/to/pi-orchestrator-mode
User packages:
  ../../path/to/pi-orchestrator-mode
    /path/to/pi-orchestrator-mode
```

`pi install` with a local path loads the package in place (no copy): edits take effect on the
next start or `/reload`. To try it for one run without installing, use
`pi -e /path/to/pi-orchestrator-mode`.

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
  "observeCommands": ["npm test", "npm run lint", "make check"],
  "planDisabledTools": ["<mcp-tool-that-writes>"],
  "planSearchTools": true,
  "reviewEveryToolCalls": 0,
  "telemetryPath": "/path/to/plan-execute.jsonl",
  "plannerPromptPath": "/path/to/my-planner.md"
}
```

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Start sessions with the loop on (`/plan-execute on|off` toggles per session). |
| `planner`, `executor` | none | `provider` and `model` as in Pi's model registry (`pi --list-models`), optional `thinking`: `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. Both are required. |
| `bashGuard` | `allowlist` | `allowlist`: while planning, `bash` runs only what [the guard](#the-plan-phase-bash-guard) accepts. `off`: no guard; only `write` and `edit` (and `planDisabledTools`) are removed, and the planner's prompt says its `bash` is unchecked and asks it to run only commands that change nothing. |
| `observeCommands` | common test/type-check/lint commands | Command lines the planner may run, matched word by word from the start, followed only by plain arguments and a few flags checked per program ([the rule](#observe-commands)). **They run project code**, which can do anything, including writing files. A configured list replaces the default; `[]` allows none. |
| `planDisabledTools` | `[]` | Extra tools removed while planning (on top of `write` and `edit`), e.g. MCP tools with side effects. |
| `planSearchTools` | `true` | Turn on Pi's read-only `grep`, `find` and `ls` tools while planning (those registered as Pi's built-ins and not already on), and off again afterwards. |
| `reviewEveryToolCalls` | `0` | Scheduled review after this many executor tool calls; `0` turns it off. |
| `telemetryPath` | unset | JSONL telemetry file; unset turns telemetry off. |
| `plannerPromptPath`, `executorPromptPath` | unset | A file whose text replaces that role's built-in prompt section ([details](#your-own-prompt-sections)). A relative path is relative to the config file. |

The default `observeCommands` are `npm test`, `npm run test|check|lint|typecheck`,
`pnpm test`, `pnpm run test|lint|typecheck`, `yarn test|lint|typecheck`, `node --test`,
`pytest`, `python -m pytest`, `python3 -m pytest`, `ruff check`, `mypy`,
`cargo test|check|clippy`, `go test`, `go vet` and `make test|check|lint` (the full list is
`DEFAULT_OBSERVE_COMMANDS` in [`config.ts`](../extensions/plan-execute/config.ts)). They run what
the project already has (its package scripts, Node's test runner, and the Python, Rust, Go and
make commands), in forms that do not write project files in normal use: builds are not defaults;
add a build command to your own list if the planner should run it. Test runners still write their
own caches (`.pytest_cache`, `target/`, …).

No default uses `npx`, and none runs a bare JavaScript tool such as `tsc`: such tools are
normally installed in the project, not on `PATH`, so the bare name runs whatever is first on
`PATH` instead, and `npx`, even with `--no-install`, can reach npm's install
routine (for a project whose `package.json` has a local `bin`) and can run a globally installed
binary instead of the project's. Put type checks and linters in package scripts
(`npm run typecheck`, `npm run lint`), or add `npx` lines to your own `observeCommands`
(`"npx --no-install tsc --noEmit"`) if you accept that the planner may then run a package npm
installs or a global binary, with whatever that program does.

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
| `PI_PLAN_EXECUTE_PLAN_SEARCH_TOOLS` | `planSearchTools` (`1`/`0`, `true`/`false`, `on`/`off`) |
| `PI_PLAN_EXECUTE_PLANNER_PROMPT` | `plannerPromptPath` (relative to Pi's working directory) |
| `PI_PLAN_EXECUTE_EXECUTOR_PROMPT` | `executorPromptPath` (relative to Pi's working directory) |

| Flag | Overrides |
|---|---|
| `--plan-execute-config <path>` | config file path |
| `--plan-execute-telemetry <path>` | `telemetryPath` |

While the loop is on, the extension owns model selection: at session start and after `/tree`
navigation it selects the model of the restored phase, and each run switches as needed. Picking
a model by hand (`/model`) lasts until the next run start. `/plan-execute on` refuses to turn the
loop on when the planner model cannot be selected.

The UI shows one status line, `plan · provider/model` (or `review`, `execute`), and the
`/plan-execute on|off|status` command.

### Your own prompt sections

With `plannerPromptPath` or `executorPromptPath` set, the file's text (trimmed) is that role's
prompt section, verbatim: no placeholder is filled in, so a planner file says itself what its
`bash` may do. Only the section changes; tools, the bash guard, hand-offs and reviews behave
exactly as with the built-in text, so a replacement should still tell the planner to hand off
with `exit_plan_mode` and the executor to hand back with `request_plan_review`. The file is read
when the config is loaded (session start, `/reload`). A missing, unreadable or empty file is
reported as a config warning and that role keeps the built-in section. `/plan-execute status`
says which sections are custom, and telemetry records it (`session_config`) as a flag and a
SHA-256 of the section text, never the path or the text.

## The plan-phase bash guard

With `bashGuard: "allowlist"` (the default), a `bash` call made while planning runs only when
the guard accepts the whole command. It is a best-effort guard for a cooperative model, not a
sandbox (see [Limitations](#limitations)). The planner reads files with `read` and searches with
Pi's `grep`, `find` and `ls` tools (turned on while planning, see [How it behaves](#how-it-behaves)),
so plan-phase bash is kept to read-only git, the basic programs listed below and the project's
observe commands. As a consequence **some harmless shell one-liners are refused** (`sed -n 1,20p f`,
`find . -name '*.ts'`, `sort | uniq -c`, `date`, `awk`, `$VAR`, `CI=1 npm test`, `cd sub`). The
refusal message names the read-only tools the planner has at that moment (`read`, `grep`, `find`,
`ls`, whichever are active); when none is active, or `read` is the only one (it reads but does
not search), it points at `git grep` and `git ls-files` for searching.

What it accepts (implemented in [`guard.ts`](../extensions/plan-execute/guard.ts), decided case
by case in [`test/guard.test.ts`](../extensions/plan-execute/test/guard.test.ts)):

- **Shell grammar.** Simple commands joined by `&&`, `||`, `;`, `|`, `|&` and newlines, with
  single and double quotes, backslash escapes and `#` comments. Here, *unquoted* means neither
  inside quotes nor backslash-escaped. Refused outright: a `$` or backtick that is neither inside
  single quotes nor backslash-escaped, also inside double quotes (so command substitution,
  variables, `$'…'` and even a lone `"$"`; `"cost(\$).js"` and `\$` are accepted), process
  substitution, unquoted `(` or `)` (subshells), unquoted `{` or `}` (grouping and brace
  expansion; quote it: `git show 'HEAD@{1}'`), here-documents and here-strings, a leading
  `NAME=value` assignment, background `&`, a program given as a path (`./x`, `/bin/x`; allowed
  only as a configured observe command, such as `./gradlew test`), and every redirection except
  `2>&1` and redirections to `/dev/null` (`>`, `>>`, `<`, each with an optional descriptor
  number such as `2>`, and `&>`, `&>>`). A quoted redirection target is a file name, never a
  descriptor: `> '&1'` writes a file and is refused. Quoting is tracked per character: an
  unquoted glob character (`*`, `?`, `[`) is a glob even when other parts of the word are quoted
  (`''--out*`).
- **Basic programs**, with any arguments: `pwd`, `ls`, `cat`, `head`, `tail`, `wc`, `grep`,
  `cut`, `tr`, `stat`, `realpath`, `basename`, `dirname`, `uname`, `which`, `echo`, `true`,
  `false`. By their documentation (GNU coreutils, GNU grep, GNU which, bash's `help`) none of them
  has an option that writes a file or runs another program; `echo` is listed only because output
  redirection is refused separately. The bash builtins among them (`pwd`, `echo`, `true`,
  `false`) assign no variable, evaluate no arithmetic and run nothing. Left out on purpose:
  `printf` (`printf -v PATH …` assigns any variable), `test` and `[` (with `-v`, an array
  subscript such as `'a[$(touch x)]'` is evaluated arithmetically and the substitution runs, even
  inside single quotes; `printf -v` does the same), and `cd` (it assigns `PWD` and `OLDPWD`, and
  would let observe commands run another directory's project code; use `git -C <dir>`).
- **git**: any of the global options `-C <dir>`, `--no-pager`, `-P` and `--no-optional-locks`,
  in any order, followed by a subcommand, by nothing, or by `--version` as the last word. Any
  other global option (`-c`, `--config-env`, `--exec-path`, `--git-dir`, `-p`, …) is refused.
  Unquoted glob characters are refused anywhere in a git command (a file named `--output=x`
  would otherwise become an option); a quoted glob is a literal pattern
  (`git log --grep='a*b'`, `git log -- '*.ts'`). Help is refused wherever the word appears, also
  after `--` and as another option's value (`git log --grep -h`):
  `--help`, `--help-all` and their abbreviations (`--he`), and `git help`, which show help
  through `man` (or a browser with `help.format=web`); and `-h`, which only prints usage but is
  refused too so that one rule covers all of git's help (this also refuses `git grep -h`).
  Subcommands:
  - with any options except the denied ones below: `status`, `log`, `show`, `diff`, `blame`,
    `grep`, `rev-parse`, `describe`, `shortlog`, `ls-files`, `ls-tree`, `cat-file`,
    `merge-base`, `name-rev`, `for-each-ref`, `show-ref`, `rev-list`, `count-objects`,
    `cherry`, `range-diff`, `version`;
  - in listing forms only: `branch` and `tag` with listing and filtering options (`-a`, `-r`,
    `-v`, `-l`/`--list`, `--contains`, `--merged`, `--points-at`, `--sort`, `--format`, `-n<N>`
    for tags, …), and a name only in list mode, where it is a pattern; `remote`, `remote -v`,
    `remote get-url`; `stash list`, `stash show`; `worktree list`; `reflog`, `reflog show`,
    `reflog exists`; `config` only as `git config get …` / `git config list …` (the action word
    first) or with exactly one of `--get`, `--get-all`, `--get-regexp`, `--get-urlmatch`,
    `--get-color`, `--get-colorbool`, `--list`/`-l`, plus scope, source (`--file`, `--blob`), type,
    default-value and output options;
  - denied in every subcommand: `--output` (writes a file), `--ext-diff`, `--textconv`,
    `--filters` (run configured programs), `--show-signature` (runs gpg),
    `--open-files-in-pager` (runs a pager), `--upload-pack`, `--receive-pack`, `--exec`,
    `--edit`, and every prefix of them (`--fi`, `--s`), except the real options `--text` and
    `--filter`. They are matched by word anywhere before the first `--`, without parsing which
    option takes a value, so a word git would read as another option's value is refused too
    (`git log --grep --output`). Also denied: the `%G…` and `%(signature)` format placeholders
    (run gpg) inside any word after the subcommand, also after `--`
    (`git log -- 'literal%G.txt'` is refused), and `-O` in a short-option word of `git grep`
    before `--` (runs a pager; a letter that takes a value, `-e`, `-f`, `-A`, `-B`, `-C`, `-m`,
    ends the cluster and takes the next word when it is last). This word matching errs towards
    refusing: both refused examples above are harmless. Other short options are
    not checked: `git log -STIMEOUT`, `git diff -O orderfile`, `git grep -eOops` and
    `git grep -e -O` are accepted, and so is `git log -- --output` (after `--`, only help and
    the placeholders are checked).
  - not allowed at all, among others: `ls-remote`, `fetch`, `remote show` (they contact a
    remote), `help`, `var`, `whatchanged`, and every subcommand that changes the repository.
- **Observe commands**: see below. Each simple command is checked against them first; when its
  words start with an entry, the observe rule alone decides and the rules above are not
  consulted, also for a basic program or git: with `echo` configured, `echo -n hello` is
  refused.

### Observe commands

A command is an observe command when its words start with one of the `observeCommands` entries,
word for word. Entries are split into words by the same rules as the command (quotes and
backslashes included), so `pytest -m 'slow or flaky'` configured matches that command typed with
either kind of quotes. A word of the command with an unquoted glob character (`*`, `?`, `[`)
never matches a configured word, since bash may expand it into other words: with
`node --test '*'` configured, `node --test '*'` matches but `node --test *` does not. These
entries can never match, so each is reported when the config is loaded and ignored: an empty
one; one that is not one simple command (`;`, `&&`, `||`, `|`, a newline or a redirection); one
with something the guard refuses in every command (a `$` or a backtick neither inside single
quotes nor backslash-escaped, an unquoted parenthesis, `{` or `}`, a background `&`, a
here-document or here-string, an unterminated quote; inside single quotes all of these are plain
text, and so is any backslash-escaped one, so `node --test 'cost($).test.js'` and
`node --test "cost(\$).test.js"` are valid entries); one that starts with a
`NAME=value` assignment (`CI=1 npm test`); and one with an unquoted glob character
(`make test *`). **Observe commands run project code** (the tests, the build scripts, the linter's
plugins and configuration), which can write, delete or reach the network whatever the guard
allows. The guard only keeps the planner from adding arguments that change what the configured
command does. Each word after the configured ones must be one of:

- a plain argument (a path, a package pattern, a test name, or a flag's value): it does not start
  with `-` or `@` (an argument file such as `pytest @args` adds any flag), contains no `=` (`make
  check CC=x` is an assignment) and has no unquoted glob character (it could expand to a file
  named like a flag);
- one of the flags below, in any position (also after `--`), and only after an entry whose
  program it is listed for. The program is the entry's first word, except that
  `python -m <module>` and `python3 -m <module>` have the module as their program (`pytest` for
  `python -m pytest`). An entry starting with `npx` has `npx` as its program, not the package it
  runs (the guard does not guess which one that is), and likewise `pnpm dlx`, `yarn dlx` and
  `bunx` have `pnpm`, `yarn` and `bunx`. The filters take their value as
  the next word, or attached with `=` for all but `-k`.

  | Flag | Programs | Meaning | Checked by |
  |---|---|---|---|
  | `--` | every program except `make` (the only flag for `npm`, `pnpm`, `yarn`, `npx` and `bunx`) | end of options; after `npm test --` (pnpm, yarn) the words go to the script | run: npm 10.9 (`npm test -- -run --grep x` hands both words to the script) |
  | `-v` | `node` | prints the version | run: node 22.23 |
  | `-v` | `pytest`, `go`, `cargo`, `ruff`, `mypy` | verbose output | documentation: pytest, `go help testflag` / `go help build`, cargo, ruff and mypy references |
  | `-vv` | `pytest`, `cargo` | more verbose output | documentation |
  | `--verbose` | `pytest`, `cargo`, `ruff`, `mypy` | verbose output | documentation |
  | `-q`, `--quiet` | `pytest`, `cargo`, `ruff` | less output | documentation |
  | `-k` | `pytest` | select tests by expression | documentation |
  | `-run` | `go` | select tests by regular expression | documentation (`go help testflag`) |
  | `--test-name-pattern` | `node` | select tests by name | run: node 22.23 |
  | `--grep` | `mocha` | select tests by name | documentation |
  | `--testNamePattern` | `jest`, `vitest` | select tests by name | documentation |

  `npm`, `pnpm` and `yarn` get no flag but `--`: after `--` every word goes to the project's
  script, whose flags the guard cannot know. `npx` and `bunx` get no flag but `--` either: the
  package they run is not checked, so with `npx --package go jest` configured, `-run` is
  refused. `-run` is Go's filter, but jest reads it as the
  cluster `-r -u -n`, and `-u` updates snapshots; `npm test -- -run` is therefore refused. A
  flag is listed only for the programs where its meaning was checked; node, for example, rejects
  `-q` and `--verbose` as bad options, so they are not listed for it. Only node and npm were
  available to run; the rest is taken from each tool's documentation.

Any other argument starting with `-` is refused, whatever the tool: flags write reports
(`--junitxml`, `-coverprofile`, `--test-reporter-destination`), rewrite sources (`--fix`,
`--add-noqa`, snapshot updates), delete (`pytest --basetemp`) or run programs (`go test -exec`,
`go vet -vettool`, `node --import`, `cargo --config`, `make --eval`), and one spelling means
different things in different tools. `make` takes no extra words at all, not even `--`: they
would be targets and variable assignments, not paths. When several entries match, one that
accepts the arguments is enough. The refusal message asks for the exact command line to be added to `observeCommands`:
with `"go test -count=1"` configured, `go test -count=1 ./...` is accepted, because the
configured words themselves are never checked. Arguments after an npm, pnpm or yarn script name
are passed to the script, which decides what they mean; to let the planner filter tests through
a script, configure the line with the flag (`"npm test -- --grep"`), and the planner may then add
the pattern as a plain word.

With telemetry on (`telemetryPath` set), each refused command is written as a `bash_blocked`
record; with it off, nothing is recorded.

## Authenticate the models

Pi resolves credentials per provider; the extension never handles keys. Each of the two
configured providers needs working credentials. Without them: a planning turn runs with the
planner's role on whichever model is active, with a warning; a hand-off to the executor is not
sent and the loop stays in the planning phase; `/plan-execute on` refuses to start.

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
| `transition_failed` | a model switch failed (hand-off not sent, or planning on the active model) | `transitionId`, `to`, `error` |
| `checkpoint_steer` | a scheduled review was requested | `executorToolCalls` |
| `plan_fingerprint` | start and end of each planning turn | `at` (`start`/`end`), `hash`, `statusLines`, `changed` (on `end`) |
| `bash_blocked` | the guard blocked a planning command (only with telemetry on, like every record here) | `phase` (`plan`), `command` |
| `session_config` | the config was loaded (session start, `/reload`) | `enabled`, `bashGuard`, `plannerPrompt` and `executorPrompt`, each {`custom` (from a prompt file), `hash` (SHA-256 of the section text, hex)} |
| `workflow_done` | a run settled with nothing pending | `enabled`, `reason` (`completed`/`aborted`/`switch_failed`), `phase`, `transitionId` |

`plan_fingerprint` hashes `HEAD`, every ref (`git for-each-ref`), `git status --porcelain`, the
diff against `HEAD` and the contents of untracked, not ignored files (only inside a git work
tree). `changed: true` on an `end` record means planning changed one of those. It is a signal,
not proof: it misses ignored files, files outside the repository, and changes reverted before
the end of the turn.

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
  active T3 turn"); that is why a user abort cancels a pending hand-off and never starts a
  review turn.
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

- Unit tests (`test/state.test.ts`, `test/config-guard.test.ts`, `test/guard.test.ts`,
  `test/prompts.test.ts`, `test/fingerprint.test.ts`, `test/package.test.ts`): the pure state
  machine, config loading (prompt files included), the prompt sections per guard mode,
  the bash guard, the workspace fingerprint against a real git repository, and the third-party
  notice. The guard test is one decision table (every command reviewers reported, the earlier
  tables, the grammar, the git forms and the observe rule) plus a property check: every
  allowed command that is not an observe command is run with `bash -c` in a scratch git
  repository, and the files around it and `.git/config` must be byte-identical afterwards; the
  same check runs the refused builtin repros (`printf -v PATH …`, `test -v 'a[$(…)]'`, …) to show
  that it sees what they do.
- Lifecycle tests (`test/lifecycle.test.ts`): a real Pi `AgentSessionRuntime` from the pinned
  SDK loads the extension from its file path; a scripted model built on `fauxProvider` from
  `@earendil-works/pi-ai` stands in for both roles and asserts, per request, which model was
  called, which tools were offered and which prompt section was active. Covered:
  plan → execute; execute → review → execute; the search tools offered while planning and the
  executor's tools equal to the pre-plan list (Pi's default tools, a user who already has `ls`
  on, an unregistered `find`, `planSearchTools: false`, and a resumed session whose
  `planSearchTools` or `planDisabledTools` changed); mixed tool batches rejected; model switch
  failure (planner and executor, and `/plan-execute on`); user input mid-execution; user input
  between a hand-off and the executor's run (while the run starts, and while the hand-off waits
  for the model switch); user abort (after a hand-off, and after typing mid-execution, where
  the held message is quoted and put back in the editor); a model switch Pi refuses while it is
  still refreshing credentials for a provider registered moments before;
  scheduled review and what it counts; direct answers with the bash guard and fingerprint;
  the planner section for each `bashGuard` mode; prompt files (the sections the models
  receive, telemetry without path or text, a missing file falling back to the built-in);
  resume, fork and tree navigation, and that persisted state entries are consistent; the
  command. [`test/fixtures/test-hooks.ts`](../extensions/plan-execute/test/fixtures/test-hooks.ts)
  is a test-only extension loaded before this one, so tests can act at session start, while a
  run is starting or while a model switch is in progress. An assertion that fails inside a
  scripted model step does not reach the test body (Pi turns the provider exception into an
  assistant message with `stopReason: "error"`), so the harness collects step errors and a
  shared `afterEach` hook fails the test with the first one. The harness waits until Pi lists
  the scripted provider's credentials before the session starts.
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
| `before_agent_start`, `event.messageType`, `event.message.customType`, `details.transitionId` | decide the run's phase from what started it; a hand-off run whose transition is no longer in flight is stale | ✔ run |
| `ctx.abort()` during `before_agent_start` | stop a cancelled or stale hand-off run before its first model request | ✔ run |
| `ctx.modelRegistry.find`, `await pi.setModel` | switch model; `false` = no configured auth | ✔ run (false path); throw path docs/source only |
| `ctx.modelRegistry.refresh({ providers, allowNetwork: false })` | after `setModel` returns `false`, re-check that provider's credentials and retry once | ✔ run |
| `ctx.ui.getEditorText` / `ctx.ui.setEditorText` | put a held message that will not be delivered back in the editor | ✔ run (SDK test UI) |
| `ctx.isIdle()` | do not send a hand-off that would land in another run as a steer | docs/source only |
| `pi.setThinkingLevel` after `setModel` | `setModel` resets thinking to the model's default, so it is set afterwards | ✔ run |
| `event.systemPromptOptions.sections` | one section, `plan_execute_protocol`, swapped per phase; Pi sends a section patch rather than a new prompt | ✔ run (content); cache behaviour docs only |
| `pi.getActiveTools` / `pi.setActiveTools` | per-phase loadout computed from the current list; `setActiveTools` also activates a registered tool that is inactive (Pi's `grep`, `find`, `ls`) and ignores unregistered names | ✔ run |
| `pi.getAllTools()` (`sourceInfo.source === "builtin"`, `exposure`) | which of `grep`, `find`, `ls` are registered as Pi's own built-ins | ✔ run (default tools, `excludeTools`) |
| Loadout restored from the transcript on resume and `/tree` (Pi's `_restoreToolsFromTranscript`) | the plan phase's added tools come back with a plan-phase branch point and are gone at an execute-phase one | ✔ run (resume, fork, tree) |
| `registerTool` with `terminate: true`, `executionMode: "sequential"`, `defaultActive: false` | hand-off tools | ✔ run |
| `tool_call` block | reject mixed hand-off batches; plan-phase bash guard; stop unstarted calls after user input | ✔ run |
| `agent_settled` + `pi.sendMessage({display:false}, {triggerTurn:true})` | dispatch the next run | ✔ run |
| `tool_execution_end` (`durationMs`, `isError`) | count executor tool calls that ran and succeeded | ✔ run |
| `pi.sendMessage(..., {deliverAs: "steer"})` | scheduled-review steer | ✔ run |
| `input` (`streamingBehavior`, `source`), `{action: "handled"}` | hold user input during execution, and while a hand-off is in flight | ✔ run (interactive source); RPC source docs/source only |
| `turn_end` + `ctx.signal` + `ctx.abort()` | stop after the running tool batch, unless the user already aborted | ✔ run |
| `pi.appendEntry`, `ctx.sessionManager.getBranch()` on `session_start` / `session_tree` | persist state at run start and restore it, including the model | ✔ run (resume, fork, tree) |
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
- Work requested during `agent_settled` (by extensions, subscribers, or anything else while
  the settle is being emitted, including during an awaited model switch) is queued and run
  strictly in order, each item to completion. A prompt queued **ahead** of the hand-off (typed
  while the hand-off waits for its model switch) therefore reaches the `input` event before the
  hand-off run starts, and cancels it. A prompt a subscriber submits synchronously from its own
  `agent_settled` listener is queued **behind** the hand-off, which extension handlers always
  queue first; the extension cannot see it until the executor's run has finished.
- A run aborted while it starts still records its starting message: a cancelled hand-off leaves
  its hidden `[plan handoff]` message in the transcript, followed by the `[plan review]` that
  says it was cancelled.
- `pi.setModel` answers `false` from a credential snapshot (`ModelRuntime.hasConfiguredAuth`).
  Registering a provider, from an extension for example, updates that snapshot only after a
  background availability check, so a switch made right after registration (at session start,
  say) can be refused although the provider has credentials. `ModelRegistry.refresh` with
  `providers: [id]` and `allowNetwork: false` re-checks that one provider and awaits the result;
  the extension does that once before reporting a model as unavailable.
- Custom messages reach the model as user-role messages; the model does not see `customType`,
  so the hand-off and review messages carry their own `[plan handoff]` / `[plan review]`
  headers.

## Limitations

- **The bash guard is best-effort, for a cooperative model; it is not a sandbox.** It decides
  from the command text alone. It cannot catch:
  - anything an observe command does: tests, type checks and linters run project code, which can
    write, delete or reach the network; the guard checks only the arguments added to the
    configured command line;
  - git configuration in the repository or the user's environment that makes read commands run
    programs (`core.fsmonitor`, `core.pager` on a terminal, `diff.<driver>.command` with a
    matching `.gitattributes` entry, `textconv` drivers), and git hooks;
  - the process environment Pi was started with (`PATH` with a project directory first,
    `BASH_ENV`, `GIT_EXTERNAL_DIFF`, `LD_PRELOAD`, …);
  - git's own bookkeeping writes: `git status` and `git describe --dirty` may refresh
    `.git/index`;
  - shell behaviour it does not model; it errs towards refusing (unusual quoting, a here-document
    or brace in an odd place);
  - writes made through other tools that stay active while planning (MCP and other extensions'
    tools) unless they are listed in `planDisabledTools`.
- The workspace fingerprint is a signal, not proof that planning stayed read-only: it misses
  ignored files, files outside the repository, and changes reverted before the turn ended.
- A hand-off is only in memory between the hand-off call and the start of the run it sends. If
  Pi exits in that window, the hand-off is lost; resuming restores the phase before it.
- A prompt that an in-process SDK subscriber submits synchronously from its `agent_settled`
  listener runs after the executor's run, not before it (see "Where Pi differs" above). Over RPC
  and in the TUI the next prompt arrives later, while the hand-off run is starting (it cancels
  the hand-off) or once it is running (user input during execution).
- An abort the user makes after the extension has already stopped the run itself (the moment
  between a tool batch finishing and the run settling, after typing mid-execution) cannot be
  told apart from the extension's own; the review turn still starts.
- Real-model runs so far are few (published under `evals/results/`); prompt quality and the
  planner's/executor's adherence to the protocol are what the evaluation suite measures.
