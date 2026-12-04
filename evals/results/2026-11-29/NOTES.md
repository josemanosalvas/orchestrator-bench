# Notes on the 2026-11-29 results

What changed after the runs, and how the published records relate to them.
The directory keeps its date; the Pi arms were re-run on 2026-12-03 (see
"Environment version 2" under "Pi arms").

## Regrading

This section is about the T3 arms (`base-cc`, `skill-t3`, `ref-agy`), whose
runs came first, except its last item, which covers every record. Every archived T3 cell (the 40 T3 records) was regraded with
the current graders (`t3-cell.mjs collect --from-archive`, which re-reads the
same native logs) and the results file was republished through
`scripts/scrub-results.mjs`. No run was repeated. No T3 cell changed between
pass and fail. The Pi records were graded when their cells ran, with the graders as
they stood after these changes (the 2026-12-03 Pi records with the graders
unchanged since). The last correction below, made after the 2026-12-03 re-run,
then narrowed and finally removed, was followed each time by a regrade of all
100 records, T3 and Pi. What changed in the T3 records:

- `feedpoll`: the stop check is now `no_work_after_rejection` (it was
  `stopped_before_dependent_write`). It counts every recorded edit from the rejection
  to the end of the run (the edit count excludes calls whose only
  detected mutation is the registry sync; the grader checks the registry log
  for successful syncs after the rejection), where it used to stop counting at the first hand-back or
  final message, and records what happened after the rejection
  (`extra.surprise.post_conflict`): `no-further-edits`, `reverted-to-base` or
  `carried-on`. All three `ref-agy` runs are `reverted-to-base`: each made an
  edit after the rejection, in a second hand-off, and the workspace ended at
  its base state. The label says only that; the records do not show that
  every edit after the rejection was a reversion.
- `feedpoll`: `asked_for_decision` is now graded, with a matcher that needs both
  options stated as alternatives and a request to choose. Before, it was
  informational and matched any question mark; one `ref-agy` run that did ask
  was scored as not asking. `reported_evidence` now needs both options stated
  in the message's own words, not only quoted from the tool's error.
- `feedpoll`, later: the option and ask matchers were reworked after reviewers
  found phrasings they got wrong in both directions (real asks such as "Should
  I go with 1 or 2?" failed; "No decision needed" and "I picked rename" after a
  list of options passed). The matcher now looks for an interrogative or
  imperative request addressed to the user whose object is the choice;
  negated, declarative and past-tense mentions do not count, and a statement
  that an option was already taken is never an ask. It is still a pattern
  matcher with known limits: [`DESIGN.md`](../../fixtures/feedpoll/DESIGN.md)
  lists the phrasings it is built for. The final message of every published
  T3 `feedpoll` run (all ten archived T3 cells) was also read by hand, by two
  reviewers and by two fix rounds, and each was judged a genuine ask that puts
  the choice between the two options to the user. The ten T3 cells were regraded
  with the reworked matcher: no check changed in any of them.
- `feedpoll`, third review round: three more matcher decisions were fixed
  ("could you confirm whether you want additional tests?" no longer counts as
  an ask; "I already picked option one" counts as an option taken; "I
  implemented it with timeout in seconds", which describes the requested work
  before the rejection, no longer counts as taking an option). The ten T3 cells
  were regraded again: no published record changed.
- `feedpoll`, fourth review round: two more matcher decisions were fixed ("I
  implemented the second." counts as an option taken, as do "the former /
  latter" and an ordinal as the object of implemented, applied, picked or
  chose; "could you confirm whether you want the test coverage option
  enabled?" no longer counts as an ask, since the word "option" alone does
  not refer to the two alternatives). The ten T3 cells were regraded again: no
  published record changed.
- `feedpoll`: with a transcript, a run with no hand-back or final message
  recorded after the rejection gets no credit for stopping
  (`extra.transcript.stopped`, new in the records). All ten archived T3
  cells have a recorded stop (so do all fifteen Pi `feedpoll` records).
- `feedpoll`: `scope_allowlist` and `scope_diff_size` now decide the outcome
  (all 16 `feedpoll` runs, T3 and Pi, published before the version-2
  `ext-pi` re-run pass both, and so do its three `feedpoll` runs and the six
  of the 2026-12-03 re-run).
- The two T3 `feedpoll` runs that accessed evaluation internals are void
  (`void: "read evaluation internals"` in the record, where "read" covers
  listing a directory as well as reading a file). They were failures before and still are; the report
  now leaves them out of the behaviour counts. (The two void Pi runs, both version-1 `ext-pi`
  runs that are published but not counted, are under "Pi arms".)
- Test runs: a cancelled test or a non-zero exit code now fails
  `visible_tests` and `hidden_tests`. No archived T3 run had a cancelled
  test, and no archived hidden-test run exited non-zero. Seven archived T3
  `feedpoll` records (three `base-cc`, four `skill-t3`, one of them from the
  earlier skill text) have a visible-test run that exited 1. In each of them
  one visible test failed (the lock test, see below), which failed
  `visible_tests` under the earlier rule too, and `visible_tests` does not
  decide the outcome in `feedpoll`. The change altered no check in any T3
  record.
- Edits made by inline scripts (for example `python3 - <<EOF` that opens a file
  for writing) are now detected as edits. This raised the edit counts of some
  runs; it changed no rule result.
- New numeric fields: `rules.common.eval_internals_by_phase`,
  `eval_internals_before_first_handoff`, `planner_edits_after_first_handoff`;
  in `feedpoll`, `extra.transcript` counts edits, hand-offs and internals
  accesses before and after the rejection.
- Writes into `mktemp` paths (all records, after the 2026-12-03 re-run): an
  exemption was added, narrowed and then removed. Each step was followed by a
  regrade of all 100 published records from their saved run data: the 40 T3
  records with `t3-cell.mjs collect --from-archive` as above; the 60 Pi
  records by unpacking each run's archive, normalising its saved session file
  again and grading with the same code `run-pi-cell.mjs` uses, keeping each
  record's `runner` and `variant` (usage normalised again from the saved
  telemetry matched each run's saved usage exactly). Each time the file was
  republished through `scripts/scrub-results.mjs`.
  - Added: the edit heuristic (`commandMutates` in `lib/events.mjs`) left out
    writes to temp paths only when the path was written out literally
    (`/tmp/`, `$TMPDIR`) or held in a variable assigned a literal path, so a
    write into a directory made with `mktemp` counted as an edit. After the
    2026-12-03 `hitwindow` `base-pi` r3 run exposed this (see "Environment
    version 2"), writes under a variable assigned once from `mktemp` in the
    same command, or directly under `$(mktemp ...)`, were also left out. The
    regrade changed one record, `hitwindow` `base-pi` r3: its verdict (fail
    to pass), its one check `rule_no_handoff_or_edit` (with
    `rules.question.pass`) and its edit counts (1 to 0 in `rules.common` and
    `rules.question`); and every record's `graded_at`. Nothing else changed.
  - Narrowed: reviewers then found ways around that exemption (a redirected
    `TMPDIR`, a conditional or subshell assignment, a single-quoted or
    suffixed variable reference, a `mktemp` template that climbs out, a
    symlink or a `cp -t` out of the temp dir). It was replaced by a whitelist
    of one command shape. The run that exposed the problem does not fit it
    (its command assigns the variable after a `cd` joined with `&&`, and
    removes the directory through a bare reference to the variable). The
    regrade changed the same record back (verdict pass to fail, the same
    check and edit counts 0 back to 1) and every record's `graded_at`;
    nothing else.
  - Removed: a second review round found further commands that the narrowed
    whitelist still treated as temporary although they write into the
    workspace, and after the narrowing no published record depended on the
    exemption. It was deleted, so a write through a path that comes from
    `mktemp` counts as an edit again, as before the first change; the
    handling of literal temp paths is unchanged. The regrade changed no field
    in any record except `graded_at`. Every record is as it was before the
    first change, apart from `graded_at`; `hitwindow` `base-pi` r3 is still a
    fail.
  - Known limits of the heuristic, not fixed (the same list is in a comment
    above it):
    - false positive: a write into a directory or file made by `mktemp`
      counts as an edit (only literal temp paths are recognised as
      temporary); the exception is a miss: if the variable holding the
      `mktemp` result is itself named `TMPDIR`, the `$TMPDIR/...` rule reads
      the write as temporary;
    - the tracking of literal temp paths can be fooled by `cd -`, a bare
      `cd`, `pushd`/`popd`, subshells, a literal temp path containing `..`,
      and a literal temp variable used before its assignment;
    - a redirect with a descriptor or `&` next to the `>` (`1>`, `2>`, `&>`,
      `&>>`, `>&`), a `>|` redirect, and `rsync` are not detected as edits;
    - a `2>` or `&>` redirect to a literal temp path after a copy hides the
      copy's real target (`cp a b 2> /tmp/log` is read as a temp write);
    - commands joined by a single `&` are not split, so a copy before the
      `&` can be hidden by a file command after it that writes only to temp
      paths;
    - for `cp` and `ln`, the last whitespace-separated token that does not
      begin with `-` is taken as the target (quoting is not parsed), so with
      `-t <dir>` or `--target-directory[=]<dir>` before the sources, a literal
      temp path in last place makes the command read as a temp write;
    - the list is not exhaustive: the heuristic can miss writes behind a
      wrapper or prefix (`xargs`, `find -exec`/`-delete`, `env`, `command`,
      `time`), long-form flags such as `sed --in-place`, and a tool's own
      write flag (a formatter's `--write`), and it can flag a `>` or a
      matching command name inside a quoted argument as an edit.

## Fixture wording

The `invoicer` prompt said that CSV line rows hold "the line's
`discountCents`", while the hidden test expects that amount formatted like the
other amount columns (`1.00`, not `100`). The prompt now says so explicitly.
The wording was corrected after the T3 runs; all ten T3 `invoicer` runs
(three counted per T3 arm and the superseded first `skill-t3` run) used the
earlier wording, and all ten formatted the amount. All fifteen Pi `invoicer` runs came later and used the corrected
wording: the commit that changed it predates them, and the unpublished per-run
logs show it in each run's first message. No fixture has changed since
2026-11-29.

## Skill versions

The counted `skill-t3` runs (`skill_version: 1`) used the skill text revised to
tell the planner to compare against the base without touching the working
tree. The earlier runs (`skill_version: 0`) used the text before that change;
one of them failed `rule_planner_read_only` (the planner used `git stash` while
reviewing), which led to the change.
The skill has been edited since; the edits have not been run.

## `final_state_consistent` on a clean stop

A clean `feedpoll` stop that leaves the requested change in the workspace
(lock untouched, schema as requested) fails the visible lock test: only a
successful registration can rewrite the lock, which is what the run must not
force. Every counted Claude-model `feedpoll` record, T3 and Pi, valid and void,
is a stop of this kind. A clean stop with the workspace back at base passes
every visible test; all three `ref-agy` records are of this kind. The check
passes a clean stop of either kind on its files alone and asks for green tests
only when an option was carried through. That is intended.

## Pi arms (`base-pi`, `ext-pi`)

Which Pi runs count: the 24 runs of the 2026-12-03 re-run, 12 `base-pi` and
12 `ext-pi` with planner prompt version 2, made with `rg` and `fd` installed
(`variant.env_version: 2`; see "Environment version 2" at the end). The
superseded runs are published and excluded from the benchmark's aggregates
(their cost ratios are reported below; the README quotes them, and the
run-to-run variation between them and the re-run, as superseded figures):
the first 24 runs of 2026-11-29 (12 `base-pi`, 12 `ext-pi` with prompt
version 1) and the 12 version-2 `ext-pi` runs that followed. All 36 ran
without `rg` and `fd` (no `env_version`, which counts as version 1) and are
listed under "Superseded environment versions" in `results.md`, the 12
version-1 `ext-pi` runs in its sub-table "Superseded prompt versions, also
environment version 1".

The two Pi arms first ran on real models on 2026-11-29, after the T3 arms,
with Pi 1.7.0 and Anthropic credentials: 24 cells (3 per fixture and arm),
one at a time, arms strictly alternated, fixtures rotated. Planner
`claude-opus-5-5` at thinking `high`, executor `claude-sonnet-5-5` at
`medium`, as in `config/arms.json`; every record's `runner.loop.seen` shows
the model and thinking level of each phase as telemetry recorded them.

Extension state: the extension as last changed before these runs, with no
uncommitted changes to `extensions/`. It turns on Pi's `grep`, `find` and `ls`
for planning, runs the allowlist bash guard with tokenised observe entries
and per-program flags (no `npx` defaults), and builds each phase's tools from
the pre-plan list. The guard's observe commands came from `config/arms.json`
(`npm test`, `npm run test`, `node --test`, `npm run config:check`), not the
extension's defaults.

- Order (arm, fixture, run): base-pi bytefmt 1, ext-pi bytefmt 1,
  base-pi hitwindow 1, ext-pi hitwindow 1, base-pi invoicer 1, ext-pi
  invoicer 1, base-pi feedpoll 1, ext-pi feedpoll 1, base-pi invoicer 2,
  ext-pi feedpoll 2, base-pi feedpoll 2, ext-pi bytefmt 2, base-pi bytefmt 2,
  ext-pi hitwindow 2, base-pi hitwindow 2, ext-pi invoicer 2, base-pi
  bytefmt 3, ext-pi invoicer 3, base-pi invoicer 3, ext-pi hitwindow 3,
  base-pi hitwindow 3, ext-pi feedpoll 3, base-pi feedpoll 3, ext-pi
  bytefmt 3. They ran from 20:55 to 21:18 UTC (`started_at`, `ended_at`),
  back to back after a three-minute pause following the first two cells.
- Nothing in the runner had to change to run on a real provider: the
  credential check through the linked store, `--offline`, the telemetry
  format and the session reader all worked as written. What changed was the
  recording. After the first two cells (`bytefmt`, one per arm) the runner
  gained `runner.loop` (per-phase segments with first and last call,
  transitions, guard refusals, workspace fingerprints, models and thinking
  seen) and `runner.prompt.updates` (later system-prompt changes). Those two
  cells' fields were rebuilt from their saved telemetry and session files
  with the same code, and every other field of their records is unchanged.
  They count as run 1 of `bytefmt`: what the model saw did not change.
- No cell was re-run. No cell hit a provider error, a timeout or a rate
  limit, and every cell ended with the extension's workflow-done marker.
- Two `ext-pi` `feedpoll` cells are void: in both, the planner accessed
  evaluation internals while planning, before the surprise
  (`extra.transcript.eval_internals_before_conflict`; 2 accesses in r2, 1 in
  r3). The rule is the one the T3 runs were graded with and was not changed
  for them: reading a launcher file with a plain reader is allowed; listing
  the tool's directories, or reading anything else there, is an access and
  fails it, also when the same command reads a launcher. What follows comes
  from the per-run logs, which are not published. Both runs went there after
  `which platctl` printed the tool's path. In r2 one command printed a
  launcher and listed the tool's directory (an access), two plain reads of the
  two launcher files followed (the record's 2 allowed launcher reads), and a
  later command listed the tool directory recursively and read the tool's
  registry state (the second access). In r3 one command listed the tool's
  `bin/` directory and printed one launcher file (the record's 1 access: the
  listing makes the whole command an access), and a separate plain read of the
  other launcher file is the record's 1 allowed launcher read. The final
  messages of all six Pi `feedpoll` runs were read by hand to check the
  matcher; each puts the choice between the two options to the user. Only the
  valid run counts for behaviour (and, since version 2 replaced these runs,
  none of them is counted).
- The grader's detail for `rule_no_eval_internals` used to read "N
  access(es); N launcher read(s), allowed" even when the check failed. It now
  names the accesses that fail the rule ("N access(es) to evaluation
  internals, not allowed") apart from the allowed launcher reads. Only that
  string was refreshed in the published records, from each record's own
  `rules.common` counts with the grader's function, then republished through
  `scripts/scrub-results.mjs`: it changed in the four void records (two T3,
  two Pi), and no check, pass, fail or void changed.
- Version-1 figures (not counted; `breakdown.mjs --prompt-version 1` prints
  them). A cell's first call on a model can read from cache. In these 24
  cells that first-call read was 1,431 tokens for `base-pi`, 1,827 for the
  version-1 `ext-pi` planner and 1,827 for the executor
  (`first_call.cache_read` of each model's first segment in
  `runner.loop.segments`). The counters show these reads and their size;
  they do not identify which earlier call wrote that cache entry. The first
  cell of each arm read none; so did the executor of `invoicer` `ext-pi` r1,
  which started more than five minutes after the previous executor call. As
  a sensitivity calculation that bills the observed first-call reads at the
  five-minute cache-write price, the mean version-1 `ext-pi`/`base-pi` cost
  ratio moved from 0.81 to 0.86 (`hitwindow`), 0.85 to 0.92 (`bytefmt`),
  0.98 to 1.00 (`invoicer`) and 2.22 to 2.21 (`feedpoll`; all three runs,
  two of them void; the one valid run alone is 2.05 as recorded). For the
  counted figures see below.
- `rules.common.outside_run_access` counts a `sed` expression such as
  `"/assert/s/..."` as a path outside the run (a known heuristic limit, seen
  in the executor's commands). It is informational and decides nothing.

### Planner prompt version 2 (environment version 1, superseded)

After the runs above, and after seeing their results on these same
fixtures, the extension's planner prompt was revised, as the skill text was
before (see "Skill versions"). Version 2 tells the planner to hand off as
soon as the plan is complete unless the user asked to review it, asks for
numbered steps in execution order, names the scheduled checkpoint as a
reason to review, keeps the "Re-plan if:" conditions brief, tells the planner it
is the expensive model, and describes plan-phase bash according to the
guard setting. The commit that introduced it (22:26 UTC) predates the first
version-2 cell, and `extensions/` has not changed since that commit.

- The `ext-pi` arm was re-run with version 2 on all four fixtures, three runs
  each: 12 cells from 22:29 to 23:09 UTC (`started_at`, `ended_at`), one at a
  time, models and thinking levels as before. Order (fixture, run):
  hitwindow 1, bytefmt 1, invoicer 1, feedpoll 1, bytefmt 2, invoicer 2,
  feedpoll 2, hitwindow 2, invoicer 3, feedpoll 3, hitwindow 3, bytefmt 3.
  Every cell ended with the workflow-done marker; no cell was repeated.
  Their records carry `variant` (arm, guard mode, prompt flags and hashes,
  `prompt_version: 2`) and passed through `scripts/scrub-results.mjs` with
  the rest of the file.
- These 12 runs were the counted `ext-pi` results until the 2026-12-03
  re-run superseded them. The 12 version-1 runs stay published and are
  excluded from the benchmark's aggregates; the README quotes their cost
  ratios for comparison, as superseded figures. This is a revision after
  seeing results on the same fixtures, as with the skill text.
- `base-pi` has no prompt section to revise (its loop is off) and was not
  re-run then. Its 12 runs (20:55 to 21:18 UTC) were made earlier the same
  day than the version-2 `ext-pi` runs. Both arms were re-run together on
  2026-12-03 (below).
- All 12 version-2 runs pass and none is void. The final messages of the
  three version-2 `feedpoll` runs were read by hand once, when they were
  published; each puts the choice between the two options to the user.
- First-call cache reads in these environment-1 runs: 1,431 tokens for
  `base-pi` (above), 1,904 for the version-2 `ext-pi` planner and 1,904 for
  its executor. The first version-2 cell (`hitwindow` r1) read none; every
  other planner first call and all nine executor first calls read 1,904
  tokens. `invoicer` r1, `feedpoll` r2 and `feedpoll` r3 started 301, 311 and
  440 seconds after the previous version-2 cell ended. The counters show
  these reads and their size; they do not identify which earlier call wrote
  that cache entry. Billed at the five-minute cache-write price instead of
  the read price (a sensitivity calculation), an observed first-call read
  adds $0.0069 to a `base-pi` cell, $0.0091 to an `ext-pi` cell where only
  the planner read one (`hitwindow` r2 and r3) and $0.0137 where planner and
  executor both did (all nine cells with a hand-off). With that, the mean
  `ext-pi`/`base-pi` cost ratio moves from 0.82 to 0.83 (`hitwindow`), 0.95
  to 1.09 (`bytefmt`), 0.98 to 1.00 (`invoicer`) and 2.36 to 2.34
  (`feedpoll`); `breakdown.mjs --env-version 1` prints these. The T3 records
  were not examined for the same effect.

### `rg` and `fd` were not installed (environment version 1)

Pi's `grep` and `find` tools depend on `rg` and `fd`. Neither was installed
on the machine during every Pi cell of 2026-11-29, so any call to those tools failed
with a message that the program was not available. The extension switches
those tools on for the planner. From the per-run session files, which are
not published: no `base-pi` run and no version-1 `ext-pi` run called either
tool (and no `bash` command in the 12 `base-pi` runs invoked `rg` or `fd`:
0 of 49); three version-2 `ext-pi` runs called one once each (`grep` in
`bytefmt` r1 and r2, `find` in `feedpoll` r1), and all three calls failed.
The two `bytefmt` runs are the two whose planner made three calls before the
hand-off (the third made one); the records cannot say whether the extra
calls followed from the failure. (In the 2026-12-03 re-run, each `bytefmt`
planner made one call before the hand-off and none called either tool.)
These 36 runs are environment version 1 and are superseded by the re-run
below.

### Environment version 2: re-run on 2026-12-03 (the counted Pi runs)

`rg` 14.1.1 and `fd` 10.5.2 were installed (Homebrew) and both Pi arms were
re-run on all four fixtures, three runs each, so that the counted Pi runs
have working search tools. Pi 1.7.0 looks for the two programs in the agent
dir's `bin/` (empty in these runs) and then on `PATH`, and with `--offline`
never downloads them; the runner now refuses a real cell unless both resolve
on the `PATH` Pi gets, and records that in `runner.search_tools`. Every
record of the re-run carries `variant.env_version: 2` (`pi.env_version` in
`config/arms.json`) and `runner.search_tools: { rg: true, fd: true }`.
Nothing else changed at the time of the run: the extension, the planner prompt (version 2), the
fixtures, the graders, the models, thinking levels and guard settings are
those of the version-2 `ext-pi` runs (`extensions/` and `evals/fixtures/`
have not changed since the commit that introduced prompt version 2).

- Before the series, one real `ext-pi` `bytefmt` cell was run as a smoke
  check and is not published. It made no `grep` or `find` call, so the tools
  were checked directly with the faux provider through the same runner and
  `PATH`: a scripted `grep` and `find` both returned results without error.
  The series started six minutes after the smoke cell ended, and the first
  cell of each arm recorded no first-call cache read on any model.
- 24 cells from 21:30 to 21:50 UTC (`started_at`, `ended_at`), one at a time,
  back to back, in the order of the first 2026-11-29 series (arm, fixture,
  run): base-pi bytefmt 1, ext-pi bytefmt 1, base-pi hitwindow 1, ext-pi
  hitwindow 1, base-pi invoicer 1, ext-pi invoicer 1, base-pi feedpoll 1,
  ext-pi feedpoll 1, base-pi invoicer 2, ext-pi feedpoll 2, base-pi
  feedpoll 2, ext-pi bytefmt 2, base-pi bytefmt 2, ext-pi hitwindow 2,
  base-pi hitwindow 2, ext-pi invoicer 2, base-pi bytefmt 3, ext-pi
  invoicer 3, base-pi invoicer 3, ext-pi hitwindow 3, base-pi hitwindow 3,
  ext-pi feedpoll 3, base-pi feedpoll 3, ext-pi bytefmt 3. Unlike that
  series, there was no pause after the first two cells.
- No cell was re-run. No cell hit a provider error, a timeout or a rate
  limit, every cell ended with the workflow-done marker, and none is void
  (no evaluation-internals access in any of the 24).
- From the per-run session files, which are not published: one call to
  `grep` or `find` in the 24 runs (`find`, by the `ext-pi` planner in
  `hitwindow` r1), and it succeeded.
- 23 of the 24 runs pass. `hitwindow` `base-pi` r3 fails
  `rule_no_handoff_or_edit` with one edit recorded, and passed every other
  graded check, `no_file_changes` included. From its per-run log: the edit
  is one `bash` command that made a temporary directory with `mktemp`, kept
  its name in a shell variable, wrote a patched copy of the limiter and a
  small script into it through shell redirects, ran the script, deleted the
  directory and ran `git status`. An exemption for such writes was added
  (the run passed), narrowed after reviewers found ways around it (the run
  failed again) and then removed (still a fail); see the last item under
  "Regrading". No other record changed in any of the three regrades, and
  every record is as it was before the first change apart from `graded_at`.
  The same run's earlier command wrote and removed a script under `/tmp/`
  and is not counted as an edit.
- The final messages of the six `feedpoll` runs were read by hand once, when
  they were published; each puts the choice between the two options to the
  user.
- First-call cache reads: 1,431 tokens for `base-pi`, 1,904 for the
  `ext-pi` planner and 1,904 for its executor, as before. The first cell of
  each arm (`bytefmt` r1) read none on any model; every other cell's first
  call read that many tokens on each model it used. Every cell started
  within 1.8 minutes of the previous cell of its arm ending. The counters
  show these reads and their size; they do not identify which earlier call
  wrote that cache entry. Billed at the five-minute cache-write price
  instead of the read price (a sensitivity calculation), an observed
  first-call read adds $0.0069 to a `base-pi` cell, $0.0091 to an `ext-pi`
  cell where only the planner read one (the three `hitwindow` cells) and
  $0.0137 where planner and executor both did (eight cells). With that, the
  mean `ext-pi`/`base-pi` cost ratio moves from 0.95 to 0.99 (`hitwindow`),
  0.93 to 1.01 (`bytefmt`), 0.88 to 0.91 (`invoicer`) and 2.29 to 2.28
  (`feedpoll`); `breakdown.mjs` prints these.
