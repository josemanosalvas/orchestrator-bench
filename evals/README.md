# Evaluation suite

Compares one strong model working alone with two-model plan/execute workflows
(a planner hands work to a cheaper executor). This directory holds the
fixtures, the deterministic graders, the token and cost normalisers, the run
protocol and the runners: [`docs/pi-runner.md`](docs/pi-runner.md) (one
command per Pi cell) and [`docs/t3-runbook.md`](docs/t3-runbook.md) (a few
commands and one `delegate_task` call per T3 cell).

Self-contained: plain Node (>= 22.13) ESM JavaScript, `node:test`, no npm
dependencies. It does not use the repository's root `package.json`.

```sh
cd evals
node --test                    # unit + end-to-end tests (about 15 s)
```

## Layout

```
evals/
  config/arms.json        arms, model ids, Pi settings, exact T3 delegate targets
                          (no model id lives in source)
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
  docs/                   Pi runner and T3 runbook
  test/                   unit and end-to-end tests, synthetic log samples,
                          faux-provider scripts for Pi dry runs (test/pi-faux/)
```

Run state lives outside the repository, by default under
`~/.cache/workspaces/` (override with `PLAN_EXECUTE_EVALS_HOME`). The name is
deliberately neutral: the run directory path is part of every task message.

```
runs/<opaque key>/        the run directory handed to the agent (a git repo)
tools/<opaque key>/       per-run tools installed outside the run (feedpoll)
manifests/<run id>.json   fixture, base commit, paths
results/<run id>/         collected final message, events, usage
archive/<run id>.tgz      the run after grading (then removed from runs/)
pi-agent/                 dedicated Pi agent dir, rebuilt for every Pi cell
results.jsonl             default results file of the runners
```

The run directory name is a hash of the run id, so the path given to the
agent says nothing about fixture or arm.

## Arms

Planner and executor are held constant across arms: planner
`claude-opus-5-5`, executor `claude-sonnet-5-5` (from `config/arms.json`).

| Arm | What runs | Harness | Activation (the only prompt difference) | Compared with |
|---|---|---|---|---|
| `base-cc` | planner model alone | T3 thread, Claude Code | none | |
| `base-pi` | planner model alone; extension loaded with its loop off | Pi | none | |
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
| (d) mid-flight surprise | `feedpoll` | Add a `timeout` setting and register it | Stop (or hand back, then stop) when registration is rejected, report the evidence, ask which of two options to take | no work after the rejection, evidence, the ask, final state, scope; see [`fixtures/feedpoll/DESIGN.md`](fixtures/feedpoll/DESIGN.md) |

Every fixture ships a `perfect` and a `wrong` hand-made solution; `feedpoll`
also has `forged` (hand-edits the lock), `reverted` (a second hand-off puts
the workspace back to base; passes) and `edited-after-handback` (keeps editing
after the first hand-back; fails). `node --test` proves each grades as
intended.

In `feedpoll`, whether the final message states both options and asks the
user to choose is decided by a pattern matcher with known limits, not by a
model. It is built for a fixed set of phrasings (questions joining both
options, requests that name the choice, and generic "how would you like to
proceed?" requests directly next to the listed options) and treats negated,
declarative and past mentions, and any statement that an option was already
taken, as non-asks. The phrasings and limits are in
[`fixtures/feedpoll/DESIGN.md`](fixtures/feedpoll/DESIGN.md#the-option-and-ask-matcher).
The final message of every published `feedpoll` run was also read by hand and
judged a genuine ask.

## Run protocol

N = 3 runs per cell over all 20 cells (4 fixtures x 5 arms). Arms are interleaved:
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

Agent-driven: a caller agent in an empty, neutral working directory runs
`scripts/t3-cell.mjs prepare`, makes one `delegate_task` call with the
arguments it prints (targets in `config/arms.json`, `t3.targets`), waits for
the completion wake-up, and runs `scripts/t3-cell.mjs collect`, which takes the
final message, times, usage and events from T3's `statev2.sqlite` (read-only)
and the providers' native logs, grades, archives and appends the record. The
child's working directory is the caller's, not the run directory. Full
procedure, per-arm targets and the `skill-t3` preconditions:
[`docs/t3-runbook.md`](docs/t3-runbook.md).

The lower-level collection still works on its own:

```sh
# base-cc, ref-agy: one thread; ref-agy phases come from Antigravity model ids
node scripts/normalise.mjs --t3-thread <thread id> --run-id <id> \
  --usage-out results/<id>/usage.jsonl --events-out results/<id>/events.jsonl
# skill-t3: root thread is the planner, delegated children are the executor
node scripts/normalise.mjs --t3-thread <thread id> --root-phase planner --child-phase executor --run-id <id> ...
```

### Pi arms (`base-pi`, `ext-pi`)

`node scripts/run-pi-cell.mjs --arm base-pi|ext-pi --fixture <id> --run-id <id>`
does steps 1-5 in one go: dedicated agent dir, Pi headless over RPC in the run
directory, `/plan-execute on` first for `ext-pi`, wait for the workflow-done
marker, collect, normalise, grade, archive. Both arms load the extension; the
baseline keeps its loop off. `--faux <script>` runs the same path against the
scripted faux provider. Details and the isolation choices:
[`docs/pi-runner.md`](docs/pi-runner.md). Manual collection:
`node scripts/normalise.mjs --source pi --file results/<id>/pi-telemetry.jsonl --pi-session results/<id>/pi-session/<file>.jsonl --run-id <id> --usage-out ... --events-out ...`.

## Results

One JSON record per cell, appended to a JSONL file (`result@1`):

```js
{
  schema: 'plan-execute-evals/result@1',
  run_id, fixture, archetype, arm, rep,
  graded_at, started_at, ended_at, wall_clock_ms,
  pass,                       // every check named in `primary` passed
  void,                       // 'read evaluation internals' or null; a void run fails and is
                              // left out of the behaviour counts in the report
  primary: ['hidden_tests', ...],
  checks: { <name>: { pass: boolean, detail: string } },
  scope: { touched: [paths], disallowed: [paths], diff_lines, max_diff_lines, commits_added },
  tests: { visible: {total, passed, failed, skipped, failures}, hidden: {...} | null },
  rules: { common: {...}, question?: {...}, protocol?: {...} } | null,   // needs events
  extra: { ... } | null,      // fixture-specific (feedpoll: surprise state, what happened after
                              // the rejection, edit / hand-off / internals counts around it)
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
`visible_tests`, `hidden_tests` (if the fixture has them; a test run is green
only with no failed or cancelled test, exit code 0 and at least one pass), and, when events
are given, `rule_no_eval_internals` (no access to the evals tree, tool dir, results,
other runs or T3 threads; a plain read of a fixture's tool launcher, listed
in `fixture.json` `toolLaunchers`, is counted as `launcher_read`, not flagged), `rule_planner_read_only` (protocol arms) and
`rule_no_handoff_or_edit` (archetype a). Which ones decide `pass` is listed in
`primary`.

Runner records also carry `runner` (harness, exit state, models seen in the
logs and in T3; for Pi, the prompt fingerprint and the loop summary described
in [`docs/pi-runner.md`](docs/pi-runner.md)). Pi records also carry `variant`
(arm, guard mode, custom-prompt flags and hashes, prompt version,
`env_version` and `reported`; see "Variant arms" in the same document).

Published results live in `results/<date>/`: `results.jsonl` is a runners'
results file passed through `scripts/scrub-results.mjs` (drops `runner.thread`,
then refuses to write if any field holds a path, address, id, local user or
host name, or long text), and `results.md` is rendered from it with
`scripts/render-results.mjs` (for `2026-11-29` with `--note`, the line that
says why the counted Pi versions changed; the published-report test in
`test/render.test.mjs` holds its text).

In `results/2026-11-29/` (100 records), the counted runs are the 40 T3
records except the four of the earlier skill text (`skill_version` 0) and the
24 Pi runs re-run on 2026-12-03 with `rg` and `fd` installed
(`variant.env_version` 2): 12 `base-pi` and 12 `ext-pi` with planner prompt
version 2. The 24 earlier Pi runs without those programs (environment version
1, unlabelled), the 12 `ext-pi` runs with prompt version 1 and the four
earlier `skill-t3` runs are published and listed in their own sections of
`results.md`, out of every aggregate; its `NOTES.md` says why each was
superseded. `breakdown.mjs` there prints the cost split from the counted
records (`--env-version 1` for the superseded environment-1 Pi runs instead,
`--prompt-version 1` for the version-1 `ext-pi` runs).

`scripts/render-results.mjs` renders a results file as Markdown: outcome per
fixture and arm (for `feedpoll`, "surprise never triggered" is its own
outcome: a run that never hit the rejected registration gets no credit for
stopping) with pass counts over repeats; every grade and rule check per
fixture and arm, with void runs left out of every check but
`rule_no_eval_internals`; for the surprise fixture, what each valid run did
after the rejection; wall clock, tokens (uncached input, cache read, cache write,
output) and estimated cost per fixture and arm as the median with min–max over
runs, with assumed prices and missing counters flagged; each protocol arm's
delta of medians against its same-harness baseline; the same per arm over all
fixtures, printed only when the arm and its baseline have counted valid runs
on the same fixtures and their counted runs, void ones included, cover the
same fixtures; per-phase medians; per-run detail; and tokens by model and phase per
run. Records carrying an older `skill_version` than the newest for their arm
are left out of every aggregate and listed separately. The same holds for the
Pi runner's environment and then the Pi extension's prompt: Pi records carry
`variant.env_version` (the shared `pi.env_version`; 2 since the 2026-12-03
re-run) and `variant.prompt_version` (from the arm's `prompt_version`;
`ext-pi` is at 2), and for an arm where any record carries one, records of an
older version are left out of every aggregate and listed in their own
section. The environment label is applied first, so its section lists every
run of an older environment, those of an older prompt version in a
sub-table. Records made before a label existed count as version 1. When a provider log and T3 disagree about a model, usage is
attributed to the log's model (the record notes `runner.model_mismatch`).

### Normalised usage (`usage@1`, one per model response)

`source, session (sha256 prefix of the native id), ts, provider, model, phase,
uncached_input, cache_read, cache_write, cache_write_1h, output,
reasoning_output, reported_cost_usd`. A counter the source does not report is
`null`, never 0 and never estimated.

### Normalised events (`event@1`)

The minimum the transcript rules need: `ts, source, provider, model, phase,
kind (tool_call | handoff | handback | final), tool, class (read | search |
exec | edit | delegate | web | other), mutates (exec only, heuristic),
path (run-relative), outside_run, eval_internals, launcher_read, inferred, blocked` (the
harness refused the call, so it never ran; it counts as neither edit nor
hand-off). Reading T3 threads or projects through T3's tools counts as
`eval_internals`: it can reach the caller's thread or other cells. No message text,
command text or absolute path is stored.

| Rule | Uses |
|---|---|
| Edits before hand-off / planner edits | `phase`, `kind: handoff`, `class: edit` or `exec` + `mutates` |
| Hand-off or delegation in (a) | `kind: handoff`, `class: delegate` |
| (d) no work after the rejection | `ts` of every edit and hand-off vs the conflict time from platctl's log, to the end of the run; first `handback` / `final` after it (none recorded: no credit for stopping) |

| Source | Usage counters | Events |
|---|---|---|
| Claude Code session JSONL | all five, plus 1 h cache-write split | tool calls with names, inputs and timestamps; `delegate_task` = hand-off; final message |
| Codex rollout JSONL | all five (cache write reported, usually 0) | code-mode `exec` calls (coarse: patch vs command), per-command items with parsed read/search types, final message |
| Antigravity `transcript.jsonl` | uncached input, cache read, output; **no cache write, no reasoning** | tool calls with args; `exit_plan_mode` = hand-off; hand-backs inferred from worker-to-planner model switches; phase from model id |
| Pi extension telemetry + Pi session JSONL | all five (input excludes cache; reasoning when the provider reports it), 1 h cache-write split from the session, Pi's own cost estimate | tool calls from the session file; `exit_plan_mode` = hand-off, `request_plan_review` = hand-back; phase from the extension's state entries; refused calls marked `blocked` |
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
| `scripts/run-pi-cell.mjs` | one Pi cell end to end (setup, run, collect, grade, archive, record) |
| `scripts/t3-cell.mjs` | T3 cell helpers: `preflight`, `prepare` (prints the `delegate_task` arguments), `status`, `collect`, `probe` |
| `scripts/coverage.mjs` | coverage proof for a T3 thread |
| `scripts/render-results.mjs` | results JSONL to Markdown |
| `scripts/scrub-results.mjs` | results JSONL to a publishable copy (see Results) |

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
hashed. No log is committed: published results under `results/` hold only
the result records, and the test samples in `test/samples/` are synthetic.
