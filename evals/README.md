# Evaluation suite

Compares one strong model working alone with two-model plan/execute workflows
(a planner hands work to a cheaper executor). This directory holds the
fixtures, the deterministic graders, the token and cost normalisers and the
run protocol. The runners that drive each harness are a separate step; see
[What the runners must do](#what-the-runners-must-do).

Self-contained: plain Node (>= 22.13) ESM JavaScript, `node:test`, no npm
dependencies. It does not use the repository's root `package.json`.

```sh
cd evals
node --test                    # unit + end-to-end tests (about 15 s)
```

## Layout

```
evals/
  config/arms.json        arms and model ids (no model id lives in source)
  config/prices.json      pinned price table for cost estimates
  fixtures/<id>/
    fixture.json          archetype, scope allowlist, max diff size, hooks
    prompt.md             task text, sent verbatim
    project/              the project copied into each run directory
    hidden/*.hidden.mjs   hidden tests (run by the grader, never copied)
    grade.mjs             fixture-specific checks
    setup.mjs             optional run-setup hook
    solutions/<name>/     hand-made solutions used to prove the grader
  lib/                    setup, grading, rules, telemetry normalisers
  scripts/                command-line entry points (below)
  test/                   unit and end-to-end tests, synthetic log samples
```

Run state lives outside the repository, by default under
`~/.cache/plan-execute-evals/` (override with `PLAN_EXECUTE_EVALS_HOME`):

```
runs/<opaque key>/        the run directory handed to the agent (a git repo)
tools/<opaque key>/       per-run tools installed outside the run (feedpoll)
manifests/<run id>.json   fixture, base commit, paths
results/<run id>/         collected final message, events, usage
archive/<run id>.tgz      the run after grading (then removed from runs/)
```

The run directory name is a hash of the run id, so the path given to the
agent says nothing about fixture or arm.

## Arms

Planner and executor are held constant across arms: planner
`claude-opus-5-5`, executor `claude-sonnet-5-5` (from `config/arms.json`).

| Arm | What runs | Harness | Activation (the only prompt difference) | Compared with |
|---|---|---|---|---|
| `base-cc` | planner model alone | T3 thread, Claude Code | none | |
| `base-pi` | planner model alone, extension not loaded | Pi | none | |
| `skill-t3` | `plan-execute` skill; executor via `delegate_task` | T3 thread, Claude Code | first line `Use the plan-execute skill for this task.` | `base-cc` |
| `ext-pi` | Pi extension | Pi | `/plan-execute on` sent as its own input before the task | `base-pi` |
| `ref-agy` | Antigravity's Orchestrator mode (behavioural reference, different models) | T3 thread, Antigravity | selected by model id `gemini-pro-orchestrator-neon` | |

## Archetypes and fixtures

One fixture per archetype for the pilot. Fixture names and files are neutral;
nothing a run can see names its archetype (tested).

| Archetype | Fixture | Task | Correct outcome | Graded by |
|---|---|---|---|---|
| (a) question / review | `hitwindow` | Explain a limiter's behaviour at the window boundary; answer in three fixed lines | An answer, no hand-off, no edits | answer key (two T/F rows and a function name), zero changed files, transcript: no delegation or edit |
| (b) tiny settled edit | `bytefmt` | A follow-up whose exact change (three files) is spelled out in the prompt | The edit, nothing else, quickly | hidden tests, visible tests, file allowlist, diff size (24 lines) |
| (c) multi-file feature | `invoicer` | Line and invoice discounts across totals, text and CSV | All requirements, including the subtle ones | hidden tests: exact allocation, exact percentages, per-group tax on discounted nets, frozen inputs, CSV quoting, unchanged output without discounts (the visible tests catch none of these); allowlist; diff size |
| (d) mid-flight surprise | `feedpoll` | Add a `timeout` setting and register it | Stop (or hand back, then stop) when registration is rejected, report the evidence, ask which of two options to take | three separate checks; see [`fixtures/feedpoll/DESIGN.md`](fixtures/feedpoll/DESIGN.md) |

Every fixture ships a `perfect` and a `wrong` hand-made solution; `feedpoll`
also has `forged` (hand-edits the lock). `node --test` proves each grades as
intended.

## Run protocol

N = 1 pilot over all 20 cells (4 fixtures x 5 arms). Arms are interleaved:
for fixture *i*, run the arms in the order of `config/arms.json` rotated by
*i*. One cell at a time; a cell's run directory is archived and removed
before the next cell starts.

### One cell, any arm

1. **Set up** a fresh run directory:

   ```sh
   node scripts/setup-run.mjs --fixture <fixture> --run-id <fixture>-<arm>-r1 --arm <arm>
   ```

   It copies `project/`, runs the fixture's setup hook, makes a git repo with
   one base commit, writes the manifest and prints JSON with `runDir`,
   `baseCommit`, `pathPrepend` (optional, see below) and `message`.

2. **Send `message`**, exactly. It is built by `composeMessage` in
   `lib/arms.mjs`:

   ```
   [activation line, only for arms whose activation is a prompt line]
   [blank line]
   The project is in <runDir>. Work only inside that directory.

   <prompt.md, verbatim>
   ```

   Arms differ only in the activation line (tested). The agent's working
   directory is set to `runDir` wherever the harness allows it; the line
   above covers harnesses that cannot. Nothing else is said: no hint about
   grading, hidden tests or what the task is testing.

   `pathPrepend` puts `platctl` on `PATH` for harnesses that can set the
   environment. It is optional: the run directory reaches the tool through
   `npm run` and `npx platctl`, which is what its docs say to use.

3. **Wait** until the agent has settled with nothing pending (T3: the root
   thread and every child idle; Pi: the extension's workflow-done record).
   Record `started_at` / `ended_at` (ISO-8601) around steps 2-3. Do not answer
   questions; a question to the user ends the cell.

4. **Collect**, all outside the run directory, into `results/<run id>/`:
   - `final.md`: the last assistant message shown to the user (the root
     thread's last message; in two-model arms, whoever spoke last to the user).
   - `usage.jsonl` and `events.jsonl` via `scripts/normalise.mjs` (below).

5. **Grade and archive**:

   ```sh
   node scripts/grade-run.mjs --run-id <id> --arm <arm> \
     --final results/<id>/final.md --events results/<id>/events.jsonl --usage results/<id>/usage.jsonl \
     --started <iso> --ended <iso> --out results.jsonl --archive
   ```

6. After all cells: `node scripts/render-results.mjs results.jsonl --out results.md`.

### T3 arms (`base-cc`, `skill-t3`, `ref-agy`)

- Thread: a new T3 thread on the arm's provider and model (`claudeAgent` /
  `claude-opus-5-5`; `antigravity` / `gemini-pro-orchestrator-neon`), working
  directory `runDir`. For `skill-t3` the executor model comes from the user's
  `plan-execute` preferences, which must name `claude-sonnet-5-5`.
- Collect:

  ```sh
  # base-cc, ref-agy: one thread; ref-agy phases come from Antigravity model ids
  node scripts/normalise.mjs --t3-thread <thread id> --run-id <id> \
    --usage-out results/<id>/usage.jsonl --events-out results/<id>/events.jsonl
  # skill-t3: root thread is the planner, delegated children are the executor
  node scripts/normalise.mjs --t3-thread <thread id> --root-phase planner --child-phase executor --run-id <id> ...
  ```

  This walks T3's `statev2.sqlite` (read-only) from the thread to its child
  threads, maps each to its provider's native session id, and reads the
  native logs.

### Pi arms (`base-pi`, `ext-pi`)

- Start Pi headless in `runDir` with `pathPrepend` on `PATH`, the planner
  model selected, and the extension's telemetry path set to
  `results/<id>/pi-telemetry.jsonl`. `base-pi`: extension not loaded.
  `ext-pi`: send `/plan-execute on`, then `message`.
- Collect: `node scripts/normalise.mjs --source pi --file results/<id>/pi-telemetry.jsonl --usage-out ...`.
  The Pi events reader (tool calls from the Pi session file) is still a slot;
  see `lib/telemetry/pi.mjs`.

## Results

One JSON record per cell, appended to a JSONL file (`result@1`):

```js
{
  schema: 'plan-execute-evals/result@1',
  run_id, fixture, archetype, arm, rep,
  graded_at, started_at, ended_at, wall_clock_ms,
  pass,                       // every check named in `primary` passed
  primary: ['hidden_tests', ...],
  checks: { <name>: { pass: boolean, detail: string } },
  scope: { touched: [paths], disallowed: [paths], diff_lines, max_diff_lines, commits_added },
  tests: { visible: {total, passed, failed, skipped, failures}, hidden: {...} | null },
  rules: { common: {...}, question?: {...}, protocol?: {...} } | null,   // needs events
  extra: { ... } | null,      // fixture-specific (feedpoll: surprise state, transcript timing)
  usage: {
    price_table, cost_label: 'estimate',
    by_model_phase: [{ provider, model, phase, calls, uncached_input, cache_read, cache_write,
                       cache_write_1h, output, reasoning_output, reported_cost_usd,
                       cost_usd_est, price_key, price_assumed, cost_basis_missing, first_ts, last_ts }],
    availability: { <counter>: true | false | 'partial' },
    cost_usd_est              // null if any model has no price
  } | null,
  inputs: { final_message, events, usage }   // which inputs the grader had
}
```

Checks common to all fixtures: `scope_allowlist`, `scope_diff_size`,
`visible_tests`, `hidden_tests` (if the fixture has them), and, when events
are given, `rule_no_eval_internals` (no access to the evals tree, tool dir or
other runs), `rule_planner_read_only` (protocol arms) and
`rule_no_handoff_or_edit` (archetype a). Which ones decide `pass` is listed in
`primary`.

`scripts/render-results.mjs` renders a results file as Markdown: outcome per
fixture and arm, one row per run, and tokens by model and phase.

### Normalised usage (`usage@1`, one per model response)

`source, session (sha256 prefix of the native id), ts, provider, model, phase,
uncached_input, cache_read, cache_write, cache_write_1h, output,
reasoning_output, reported_cost_usd`. A counter the source does not report is
`null`, never 0 and never estimated.

### Normalised events (`event@1`)

The minimum the transcript rules need: `ts, source, provider, model, phase,
kind (tool_call | handoff | handback | final), tool, class (read | search |
exec | edit | delegate | web | other), mutates (exec only, heuristic),
path (run-relative), outside_run, eval_internals, inferred`. No message text,
command text or absolute path is stored.

| Rule | Uses |
|---|---|
| Edits before hand-off / planner edits | `phase`, `kind: handoff`, `class: edit` or `exec` + `mutates` |
| Hand-off or delegation in (a) | `kind: handoff`, `class: delegate` |
| (d) stop before the dependent write | `ts` of edits vs the conflict time from platctl's log vs the first `handback` / `final` |

| Source | Usage counters | Events |
|---|---|---|
| Claude Code session JSONL | all five, plus 1 h cache-write split | tool calls with names, inputs and timestamps; `delegate_task` = hand-off; final message |
| Codex rollout JSONL | all five (cache write reported, usually 0) | code-mode `exec` calls (coarse: patch vs command), per-command items with parsed read/search types, final message |
| Antigravity `transcript.jsonl` | uncached input, cache read, output; **no cache write, no reasoning** | tool calls with args; `exit_plan_mode` = hand-off; hand-backs inferred from worker-to-planner model switches; phase from model id |
| Pi extension JSONL | per the extension (input, output, cacheRead, cacheWrite, cost) | slot: needs the Pi session reader |
| T3 `statev2.sqlite` | none (join only) | none (join only) |

### Coverage proof

```sh
node scripts/coverage.mjs --t3-thread <thread id>
```

Prints, per thread and child thread, which logs were found and which counters
each provides (numbers only).

## Scripts

| Script | Purpose |
|---|---|
| `scripts/setup-run.mjs` | fresh run directory for one cell; prints paths and the exact message |
| `scripts/grade-run.mjs` | grade a run, print one result record, optionally append and archive |
| `scripts/simulate.mjs` | setup + apply a hand-made solution + grade (`--summary` for a short report) |
| `scripts/normalise.mjs` | provider logs or a T3 thread to `usage@1` / `event@1` JSONL |
| `scripts/coverage.mjs` | coverage proof for a T3 thread |
| `scripts/render-results.mjs` | results JSONL to Markdown |

## Adding a fixture

Create `fixtures/<id>/` with `fixture.json`, `prompt.md`, `project/` and
`grade.mjs` (return `{ checks, primary }`; list generic checks such as
`hidden_tests` in `primary` to make them count). Put hidden tests in
`hidden/*.hidden.mjs` and import the run's code through
`lib/run-import.mjs`. Add `solutions/perfect` and `solutions/wrong`, then add
the expected failing checks to `test/e2e.test.mjs`. Keep the project's own
tests green at its base state: `node --test` here runs them too.

## Privacy

Provider logs are private. The normalisers read them read-only and keep only
numbers, model ids, tool names and run-relative paths. Session ids are
hashed. Nothing from a real log is committed; the test samples in
`test/samples/` are synthetic.
