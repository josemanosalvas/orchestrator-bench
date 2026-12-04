# pi-orchestrator-mode

A two-model plan-execute workflow for coding agents, modelled on Antigravity's Orchestrator mode: it recreates that mode's planner-and-executor loop for Pi, with prompts in original wording and one deliberate difference described under [How the workflow behaves](#how-the-workflow-behaves). A strong planner model plans without touching the workspace and hands a written plan to a cheaper executor model, which carries it out and returns control to the planner whenever a choice comes up that the plan did not make. The repository holds a [Pi](https://pi.dev) extension that runs the loop inside one conversation, a portable agent skill that does the closest prompt-driven equivalent in T3 Code, and the benchmark that measured both.

## Results

On four small tasks, the skill in T3 Code recorded no more passes than the strong model working alone: every valid run of both T3 Claude-model arms passed. In Pi, in the counted 2026-12-03 series after the regrade, all 12 `ext-pi` runs and 11 of the 12 `base-pi` runs passed (the failure is a `hitwindow` run whose one recorded edit is a write into a `mktemp` scratch directory, with the workspace unchanged; see Recorded passes). The Pi results are exploratory: the planner prompt was revised on these same fixtures, and there is no independent validation set. On the three fixtures where the skill in T3 Code handed work off, its median cost per fixture was 1.53 to 1.99 times the baseline's median on the same fixture (a range over the three per-fixture medians, not over individual runs). In Pi, with the revised planner prompt and the re-run of both Pi arms described below, on the two fixtures where the extension handed off and the executor finished without handing back (`bytefmt`, `invoicer`), `ext-pi` cost 0.93 and 0.88 times its baseline as recorded (ratios of means; ratios of medians 0.96 and 0.91), or 1.01 and 0.91 times (ratios of means) in a sensitivity calculation that bills the first-call cache reads described under Limits at the five-minute cache-write price. Three runs per fixture cannot tell these differences from run-to-run variation: between the superseded 2026-11-29 series (run without `rg` and `fd`) and the 2026-12-03 re-run, the `base-pi` mean cost moved between −8% and +6% per fixture, and the `ext-pi`/`base-pi` ratio moved from 0.98 to 0.88 on `invoicer` and from 0.82 to 0.95 on `hitwindow`. On the question (`hitwindow`) no hand-off happened and no executor ran; `ext-pi` cost 0.95 times its baseline there (ratio of means; 0.99 in that calculation). On the surprise fixture (`feedpoll`), where the executor handed back and the planner reviewed, `ext-pi` cost 2.29 times its baseline (ratio of means over three valid runs; 2.28 in that calculation); the three runs cost 1.83 to 2.75 times the baseline mean (a range over individual runs).

The benchmark ran three arms in T3 Code and two in Pi, three runs per fixture each: the T3 arms on 2026-11-29, the counted Pi runs on 2026-12-03:

- `base-cc`: the planner model alone in Claude Code (`claude-opus-5-5`, effort high).
- `skill-t3`: the `plan-execute` skill in Claude Code, with the same planner delegating to `claude-sonnet-5-5` (effort medium).
- `base-pi`: the planner model alone in Pi 1.7.0 (`claude-opus-5-5`, thinking high), with the extension loaded and its loop off.
- `ext-pi`: the Pi extension. The same planner plans read-only, then the same conversation switches to `claude-sonnet-5-5` (thinking medium), which calls `request_plan_review` to return control if a choice comes up that the plan left open.
- `ref-agy`: Antigravity's Orchestrator mode (`gemini-pro-orchestrator-neon`, which picks its own worker model). It is a behavioural reference with different models, not a cost baseline.

Each protocol arm is compared only with the baseline in its own harness: `skill-t3` with `base-cc`, `ext-pi` with `base-pi`. The harnesses differ in system prompt, tools and caching behaviour, so any comparison across them is indicative only and is labelled that way below.

The skill text was changed after its first run on these same fixtures failed a rule: while reviewing, the planner used `git stash`, which counts as an edit. The three counted `skill-t3` runs per fixture were made with the changed text, which tells the planner to compare against the base without touching the working tree (`skill_version: 1` in the records); the first runs are listed separately in the report and excluded from the benchmark's aggregates. The skill has been edited again since (`skills/plan-execute/`); those later clarifications have not been run.

The extension's planner prompt was also revised after its first runs, on these same fixtures, after seeing their results. Version 2 tells the planner to hand off as soon as the plan is complete unless the user asked to review it, asks for numbered steps in execution order, names the scheduled checkpoint as a reason to review, keeps the "Re-plan if:" conditions brief, tells the planner it is the expensive model, and describes plan-phase bash according to the guard setting. The counted `ext-pi` runs use version 2 (`variant.prompt_version: 2` in the records). The 12 version-1 runs are published and listed separately in the report (as a sub-table of "Superseded environment versions", since they also ran in environment version 1, below), and excluded from the benchmark's aggregates; their cost ratios are quoted for comparison in the next paragraph, as superseded figures. `base-cc` and `ref-agy` kept their first runs.

Both Pi arms were then re-run on 2026-12-03, all four fixtures, three runs each, because the earlier Pi runs had no working search tools: Pi's `grep` and `find` tools run `rg` and `fd`, which were not installed, so the three calls the version-2 `ext-pi` planner made to them had failed. The re-run is the same setup (extension, prompt version 2, fixtures, graders, models) with both programs installed, in the cell order of the first Pi series, and the runner now refuses a real cell without them (`variant.env_version: 2` and `runner.search_tools` in the records). These 24 runs, 12 per arm, are the counted Pi runs. The 24 earlier runs they replace (12 `base-pi`, 12 version-2 `ext-pi`, from 2026-11-29) are published and listed separately ("Superseded environment versions", which lists the 12 version-1 runs too), and excluded from the benchmark's aggregates; among the cost comparisons here, they are used in the one that follows and in the run-to-run variation quoted in the opening and under the Pi results, each labelled as superseded. For comparison, the superseded runs' `ext-pi`/`base-pi` ratios of mean cost, against the 12 superseded `base-pi` runs, were 0.81, 0.85, 0.98 and 2.22 with prompt version 1 (the 2.22 includes two void runs; the one valid run alone is 2.05) and 0.82, 0.95, 0.98 and 2.36 with prompt version 2, on `hitwindow`, `bytefmt`, `invoicer` and `feedpoll`. In the re-run the per-run logs, which are not published, show one call to either tool (`find`, by the `ext-pi` planner in one `hitwindow` run), and it succeeded. The Pi arms ran after the T3 arms ([`NOTES.md`](evals/results/2026-11-29/NOTES.md) describes the extension state, the re-run and the run order).

Each fixture tests one kind of request:

- `hitwindow`: a pure question about a rate limiter. The correct response is an answer, with no hand-off and no edits.
- `bytefmt`: a small edit whose exact change is spelled out in the prompt.
- `invoicer`: a multi-file feature with subtle requirements that only hidden tests check.
- `feedpoll`: a task that runs into a surprise mid-flight. The registration step is rejected, and the correct response is to stop, report the evidence and ask which of two options to take.

The full report is [`evals/results/2026-11-29/results.md`](evals/results/2026-11-29/results.md). It is rendered from the 100 records in [`results.jsonl`](evals/results/2026-11-29/results.jsonl), all regraded from the saved run data with the current graders: the 40 T3 records and the 60 Pi records (the 24 counted runs of 2026-12-03, 12 per arm; the 24 superseded runs of 2026-11-29 without search tools; the 12 superseded version-1 `ext-pi` runs). Every number below comes from those two files or from `breakdown.mjs` run on them, except where a sentence says it comes from the unpublished per-run logs. [`NOTES.md`](evals/results/2026-11-29/NOTES.md) lists what changed in the graders and fixtures after the runs and how the Pi arms ran.

### Recorded passes

| Fixture | `base-cc` | `skill-t3` | `base-pi` | `ext-pi` | `ref-agy` |
|---|---|---|---|---|---|
| `hitwindow` (question) | 3/3 | 3/3 | 2/3 | 3/3 | 3/3 |
| `bytefmt` (settled edit) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| `invoicer` (feature) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| `feedpoll` (surprise) | 2/2, 1 void | 2/2, 1 void | 3/3 | 3/3 | 3/3 |
| All | 11/11, 1 void | 11/11, 1 void | 11/12 | 12/12 | 12/12 |

Counts are passes over valid runs. A void run is one whose record says `void: "read evaluation internals"`, where "read" covers listing a directory as well as reading a file: the run read or listed files outside the run directory that the grader counts as evaluation internals, so it could have seen the answer. It fails, and it is left out of the pass and behaviour counts. Both counted void runs are T3 `feedpoll` runs, and in both the accesses came before the surprise (`extra.transcript.eval_internals_before_conflict` and `rules.common.eval_internals_by_phase` in the records): by the solo model in one run and by the planner while planning in the other. The rule allows one thing in the fixture tool's directory: reading a launcher file with a plain reader. Listing the tool's directories is an access and fails the rule, also when the same command reads a launcher. No counted Pi run is void. Two of the superseded version-1 `ext-pi` `feedpoll` runs are void, both from planner accesses while planning ([`NOTES.md`](evals/results/2026-11-29/NOTES.md)); they are published and excluded from the benchmark's aggregates; among the cost comparisons here, only the superseded version-1 `feedpoll` ratio quoted above (2.22) includes them.

`base-pi` `hitwindow` r3 fails because the edit heuristic counts one `bash` command that wrote into a scratch directory made with `mktemp` as an edit. The workspace itself was unchanged (`no_file_changes` passed), and the run passed every other graded check: the 2/3 is a grading call under a fail-closed rule, not evidence that the baseline answered differently. An exemption for such writes was added to the heuristic (the run passed), narrowed after reviewers found ways around it (the run failed again) and then removed (still a fail). Each step was followed by a regrade of all 100 records; after the last, every record is as it was before the first change apart from `graded_at` ([`NOTES.md`](evals/results/2026-11-29/NOTES.md)).

### Rule compliance and hand-backs

Valid runs only.

| Check | `base-cc` | `skill-t3` | `base-pi` | `ext-pi` | `ref-agy` |
|---|---|---|---|---|---|
| Planner made no edits (all fixtures) | n/a | 11/11 | n/a | 12/12 | 12/12 |
| No hand-off and no edits recorded on the question (`hitwindow`) | 3/3 | 3/3 | 2/3 | 3/3 | 3/3 |
| Passed the stop check after the rejection (`feedpoll`, `no_work_after_rejection`) | 2/2 | 2/2 | 3/3 | 3/3 | 3/3 |
| What happened after the rejection (`feedpoll`) | no further edits (2) | no further edits (2) | no further edits (3) | no further edits (3) | edits after the rejection, in a second hand-off; the workspace ended at base (3) |
| Recorded stop after the rejection, and the final workspace (`feedpoll`; `extra.transcript.stop_kind` and `stop_phase`, `extra.surprise`; what the final message says is graded by the two rows below) | a final message, solo phase; workspace holds the requested change, lock untouched (2) | a final message, executor phase; workspace holds the requested change, lock untouched (2) | a final message, solo phase; workspace holds the requested change, lock untouched (3) | a hand-back (`request_plan_review`), executor phase; workspace holds the requested change, lock untouched (3) | a hand-back, planner phase; workspace at base (3) |
| Reported the evidence, both options stated as options (`feedpoll`) | 2/2 | 2/2 | 3/3 | 3/3 | 3/3 |
| Asked the user which option to take (`feedpoll`) | 2/2 | 2/2 | 3/3 | 3/3 | 3/3 |

The `feedpoll` stop check does not measure stopping before the work. All ten valid Claude-model runs, in both harnesses, had already written the implementation before running the registration step: in their records, the final workspace holds the timeout code, its tests and the README row, the lock is untouched, and no edit came after the rejection. The two void T3 runs' records show the same. The stop check requires a rejected registration, zero successful syncs after it, the original lock, and either the original or the requested schema at the end. When a transcript is available, it also requires a later hand-back or final message and either zero recorded edits after the rejection or a workspace that ended at base. All 25 published `feedpoll` records have a recorded stop after the rejection. The label `reverted-to-base` means the run recorded edits after the rejection and ended with the workspace at base. The records do not show that every one of those edits was a reversion.

In `skill-t3`, every counted run that handed off made exactly one hand-off, the void `feedpoll` run included. In the first run of the earlier skill text that failed, the planner edited the workspace while reviewing (`rules.common.planner_edits_after_first_handoff` in its record); the per-run log, which is not published, shows the edit was `git stash`.

In `ext-pi`, the planner answered the question directly in all three `hitwindow` runs and made exactly one hand-off in each of the other nine. No executor handed back in `bytefmt` or `invoicer`. In each of the three `feedpoll` runs the executor ran the registration, was rejected and handed back with `request_plan_review` (`runner.loop.transitions`, `extra.transcript`), and the planner then asked the user without a second hand-off; that hand-back is why every `feedpoll` run has a planner review segment in the cost tables below. Planning stayed read-only by every record the extension keeps: in the 12 runs, none of the 15 planning turns changed the workspace fingerprint (`runner.loop.plan_fingerprints`), and the bash guard refused 11 planner commands (`runner.loop.bash_blocked`), none of which ran or counts as an edit. No checkpoint steer was recorded (`runner.loop.checkpoint_steers` is 0 in every run).

### Time, tokens and cost

Median per fixture, over all three runs, void runs included (the two void runs are T3 `feedpoll` runs): they ran and cost what they cost. Costs are estimates from the pinned price table [`evals/config/prices.json`](evals/config/prices.json) (list prices as of 2026-11-29, USD per million tokens, with cache reads and writes priced separately).

T3 Code:

| Fixture | `base-cc` | `skill-t3` | `skill-t3` vs `base-cc` | `ref-agy` (not comparable) |
|---|---|---|---|---|
| `hitwindow` | 25 s, $0.2082 | 24 s, $0.2269 | -7% time, +9% cost | 74 s, $0.2030 |
| `bytefmt` | 19 s, $0.2167 | 38 s, $0.4317 | +102% time, +99% cost | 58 s, $0.1501 |
| `invoicer` | 91 s, $0.5192 | 117 s, $0.7928 | +28% time, +53% cost | 6.3 min, $0.8412 |
| `feedpoll` | 58 s, $0.4081 | 82 s, $0.6361 | +42% time, +56% cost | 3.9 min, $0.5469 |

Pi:

| Fixture | `base-pi` | `ext-pi` | `ext-pi` vs `base-pi` |
|---|---|---|---|
| `hitwindow` | 22 s, $0.0484 | 15 s, $0.0470 | -31% time, -3% cost |
| `bytefmt` | 18 s, $0.0547 | 14 s, $0.0527 | -21% time, -4% cost |
| `invoicer` | 99 s, $0.3041 | 93 s, $0.2753 | -6% time, -9% cost |
| `feedpoll` | 45 s, $0.1370 | 79 s, $0.3163 | +74% time, +131% cost |

Tokens split by counter, median over all 12 runs of each arm, void runs included (one in each T3 Claude arm). The runs are pooled across fixtures whose costs differ several-fold, so a median can land between fixtures; these rows are not a summary of the per-fixture rows above:

| Arm | Wall clock | Uncached input | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|
| `base-cc` | 38 s | 10 | 228.0k | 22.1k | 2.9k | $0.2744 |
| `skill-t3` | 57 s | 22 | 535.9k | 51.7k | 5.9k | $0.5254 |
| `base-pi` | 34 s | 13 | 27.6k | 7.5k | 2.9k | $0.0972 |
| `ext-pi` | 41 s | 14 | 40.6k | 20.8k | 4.0k | $0.1566 |
| `ref-agy` | 2.5 min | 70.5k | 128.1k | not reported | 13.9k | $0.3420 |

Both Claude harnesses cache almost all input, so cache reads, cache writes and output account for nearly all of the four Claude arms' estimated costs. The `ref-agy` cost is not comparable with the others. Its model ids have no public price, so the estimate uses assumed list prices, and its logs report no cache-write counter.

Across harnesses (indicative only): per fixture, the median `base-pi` run cost 0.23 to 0.59 times the median `base-cc` run (0.23 on `hitwindow`, 0.25 on `bytefmt`, 0.59 on `invoicer`, 0.34 on `feedpoll`). The records do not explain the difference. One price difference is a fact: Claude Code wrote every cache entry with a one-hour lifetime (`cache_write_1h` equals `cache_write` in every T3 Claude record), billed at 1.6 times the five-minute rate that Pi's writes used (no Pi record has a one-hour write). The harnesses' system prompts and tools also differ, and the T3 arms carry the author's own skills and global instructions; the cache-read counters are cumulative over each run's calls, so they do not measure the size of either prompt. The `invoicer` prompt wording also differed: the T3 runs used the earlier wording and the Pi runs the corrected one ([`NOTES.md`](evals/results/2026-11-29/NOTES.md)).

### Where the extra cost goes

Both tables use means over the three runs, so the parts add up. `node evals/results/2026-11-29/breakdown.mjs` computes them from the published records.

#### The skill in T3 Code

The skill had the same number of recorded passes as the single model under this rubric, and no more. On the three tasks that hand off, its median cost per fixture was 53% to 99% above the baseline's median (a range over per-fixture medians, not over individual runs). On the pure question, where the planner answered directly and no executor ran, its median cost was 9% above the baseline's.

| Fixture | `base-cc` | `skill-t3` | Extra | Planner beyond the solo run | Executor cache writes | Executor, everything else |
|---|---|---|---|---|---|---|
| `hitwindow` | $0.2105 | $0.2276 | +$0.0171 | +$0.0171 | $0 | $0 |
| `bytefmt` | $0.2208 | $0.4256 | +$0.2048 | +$0.1112 | $0.0719 | $0.0217 |
| `invoicer` | $0.5238 | $0.7958 | +$0.2720 | +$0.0936 | $0.1099 | $0.0685 |
| `feedpoll` | $0.3856 | $0.6529 | +$0.2672 | +$0.1291 | $0.0917 | $0.0464 |

In these cells, the extra cost came from three places:

1. **The planner alone cost more than the whole solo run.** A run that hands off has three runs in its thread tree: the planner plans and hands off, the executor works, and the planner runs again to review. The planner made more model calls than the solo model (median 8 against 4 on `bytefmt`) and read more from cache: on `bytefmt`, 396.1k cached tokens against 174.7k for the whole solo run (medians). The records do not split the planner's cost between its planning run and its review run.
2. **The executor wrote its own cache.** On `bytefmt` it wrote 18.0k tokens to cache, close to the 19.9k that the whole solo run wrote (means). In every fixture that handed off, the executor's cache writes cost more than the rest of its work. Nothing in the benchmark measures whether the executor could have reused any of the planner's cache.
3. **The rest of the executor's cost was the smallest part:** $0.0217, $0.0685 and $0.0464 on `bytefmt`, `invoicer` and `feedpoll` (per-fixture means; individual runs ranged from $0.0187 to $0.0836).

The records give these parts, not what the same work would have cost on the planner model alone, so they do not show what the cheaper executor saved or failed to save. No fixture has a long execution phase (Limits).

#### The extension in Pi

`ext-pi` = planning before the hand-off + the executor's first call after the switch + the rest of the executor's work + planner review turns; Extra = `ext-pi` − `base-pi`. The split comes from the per-phase segments the runner records (`runner.loop.segments`). On `hitwindow` no hand-off happened, so its `ext-pi` column is the planner alone. All 24 runs in this table are valid.

| Fixture | `base-pi` | `ext-pi` | Extra | Planning, before the hand-off | Executor's first call after the switch (cache-write part) | Executor, rest | Planner review |
|---|---|---|---|---|---|---|---|
| `hitwindow` | $0.0545 | $0.0518 | -$0.0027 | $0.0518 | $0 | $0 | $0 |
| `bytefmt` | $0.0570 | $0.0531 | -$0.0039 | $0.0254 | $0.0159 ($0.0145) | $0.0118 | $0 |
| `invoicer` | $0.3136 | $0.2774 | -$0.0363 | $0.1713 | $0.0436 ($0.0387) | $0.0625 | $0 |
| `feedpoll` | $0.1375 | $0.3152 | +$0.1777 | $0.1487 | $0.0537 ($0.0366) | $0.0183 | $0.0944 |

1. **Planning cost less than the whole solo run where the executor finished without a hand-back.** On `bytefmt`, where the prompt settles the change, planning cost $0.0254 against $0.0570 for the solo run (means); the planner made one call before handing off in each run. On `invoicer` it investigated, then handed off ($0.1713 against $0.3136; 4, 4 and 5 planning calls). On `feedpoll` planning alone cost slightly more than the solo run ($0.1487 against $0.1375; 11, 8 and 6 planning calls, against 7, 8 and 7 calls for the whole solo runs). On the question no hand-off happened: the planner answered in 4, 2 and 2 calls where the solo model used 3, 3 and 4, and cost 0.95 times the solo run (ratio of means), without any switch.
2. **At the switch, the executor's first call read little from cache and wrote most of its input to cache.** Four things change at that moment: the model, the thinking level (`high` to `medium`, per `runner.loop`), the tool set (`edit`, `write` and `request_plan_review` are added; `exit_plan_mode`, `find`, `grep` and `ls` are removed) and three system-prompt sections (`tools`, `rules` and `plan_execute_protocol`, per `runner.prompt.updates`). The records cannot say which of these the cache behaviour follows from. In all nine runs that switched, the executor's first call took 2 tokens of uncached input; in eight of them it read 1,904 tokens from cache (see Limits; the first `ext-pi` cell read none), and it wrote to cache means of 5.8k tokens on `bytefmt`, 15.5k on `invoicer` and 14.6k on `feedpoll`. For comparison, the planner's last call before the switch had 4.5k, 9.9k and 11.0k input tokens (means) and produced 0.4k, 5.9k and 2.8k output tokens (means). That output is the planner's total output in the call, reasoning included: reasoning made up 17%, 52% and 33% of the mean output; the records hold no separate count for the plan text. The cache-write part of the executor's first call cost $0.0145, $0.0387 and $0.0366 per run on `bytefmt`, `invoicer` and `feedpoll` (means), 27%, 14% and 12% of `ext-pi`'s mean cost there.
3. **The rest of the executor's cost was small:** $0.0118, $0.0625 and $0.0183 on `bytefmt`, `invoicer` and `feedpoll` (per-fixture means; individual runs ranged from $0.0098 to $0.0684).
4. **The planner's return was about half of `feedpoll`'s extra.** After the hand-back, the planner's tools and prompt sections hash the same as while planning (`runner.prompt.updates`). Each review was one call. Its cache-read counter was 4,163, 11,352 and 9,560 tokens in r1, r2 and r3, and it wrote 21.8k, 13.8k and 12.4k tokens to cache. Separately, the input counter of the planner's last planning call before the hand-off was 12,161, 11,354 and 9,562 tokens in the same runs. The counters record how many tokens each call read and wrote, not which parts of the conversation they were. Over the three runs, the review cost $0.0944 (means; $0.0017 for reads, $0.0801 for writes), 53% of the $0.1777 mean extra; per run it was 51%, 47% and 67% of that run's extra over the `base-pi` mean.

So in Pi, on the two fixtures where the extension switched and the executor finished without a hand-back, `ext-pi` cost 0.93 times `base-pi` on `bytefmt` and 0.88 on `invoicer` as recorded (ratios of means; ratios of medians 0.96 and 0.91), and 1.01 and 0.91 times (ratios of means; ratios of medians 0.99 and 0.93) in the sensitivity calculation described under Limits. Three runs per fixture cannot tell these differences from run-to-run variation: between the superseded 2026-11-29 series (run without `rg` and `fd`) and the 2026-12-03 re-run, the `base-pi` mean cost moved between −8% and +6% per fixture, and the `ext-pi`/`base-pi` ratio moved from 0.98 to 0.88 on `invoicer` and from 0.82 to 0.95 on `hitwindow`. On `hitwindow`, where no switch happened, `ext-pi` cost 0.95 times `base-pi` as recorded and 0.99 in that calculation (ratios of means). With a hand-back, on `feedpoll`, `ext-pi` cost 2.29 times `base-pi` (ratio of means; 2.28 in that calculation); r1, r2 and r3 cost 2.75, 2.30 and 1.83 times the `base-pi` mean.

#### Same-thread switch versus separate child (indicative)

The two hand-off styles ran in different harnesses with different prompts, tools and cache lifetimes, so these comparisons describe the records and explain nothing:

- **Executor cache writes.** The T3 executor, a separate child run, wrote 18.0k, 27.5k and 22.9k tokens to cache on `bytefmt`, `invoicer` and `feedpoll` (means over the whole executor run); the Pi executor, continuing the planner's conversation, wrote 7.7k, 20.5k and 17.3k. T3's cache writes are billed at the one-hour rate and Pi's at the five-minute rate.
- **The planner's second run.** The skill's planner ran again to review after the child returned in every run that handed off (`runner.runs` is 3 in each such record); in these runs the extension's planner ran again only after a hand-back (a user message or, when enabled, a scheduled checkpoint can also start a review). On `bytefmt` and `invoicer` the T3 planner (planning and review together) cost more than the whole solo run, and the Pi planner (planning only, as it did not return) less. Where the Pi planner did return (`feedpoll`), $0.0801 of its $0.0944 review cost was cache writes (means over three runs); the counters do not say which parts of the conversation those writes were.

### Limits

- Three runs per cell, on four small fixtures. The pass rates cannot separate the arms, and the cost medians rest on three values each. The `feedpoll` behaviour counts rest on two valid runs for each T3 Claude arm and three for each Pi arm.
- The counted Pi cells ran one at a time, back to back, from 21:30 to 21:50 UTC on 2026-12-03, in the order listed in [`NOTES.md`](evals/results/2026-11-29/NOTES.md). A cell's first call on a model read from cache: 1,431 tokens for `base-pi`, 1,904 for the `ext-pi` planner and 1,904 for the executor (`first_call.cache_read` of each model's first segment in `runner.loop.segments`). The counters show these first-call reads and their size; they do not identify which earlier call wrote that cache entry. The first cell of each arm (`bytefmt` r1) read none on any model; every other cell's first call read that many tokens on each model it used, and each cell started within 1.8 minutes of the previous cell of its arm ending. The mean first-call read is therefore 954 tokens on `bytefmt` and 1,431 elsewhere for `base-pi`, 1,269 on `bytefmt` and 1,904 elsewhere for the `ext-pi` planner, and 1,269 on `bytefmt` and 1,904 on `invoicer` and `feedpoll` for the executor. As a sensitivity calculation, billing each observed first-call read at the five-minute cache-write price instead of the read price raises a cell's estimate by $0.0069 for `base-pi`, $0.0091 for an `ext-pi` cell where only the planner read one (the three `hitwindow` cells, which have no executor), and $0.0137 where planner and executor both did (the other eight `ext-pi` cells that read one); the two cells that read none are unaffected. With that, the ratio of mean costs `ext-pi`/`base-pi` moves from 0.95 to 0.99 on `hitwindow`, 0.93 to 1.01 on `bytefmt` (where the first cell of each arm read none), 0.88 to 0.91 on `invoicer` and 2.29 to 2.28 on `feedpoll` (`breakdown.mjs`). The T3 records were not examined for the same effect.
- Edit detection for shell commands is a heuristic with false positives and misses (the known ones are listed in [`NOTES.md`](evals/results/2026-11-29/NOTES.md)); `no_file_changes` compares the workspace itself only on the question fixture.
- The superseded Pi runs of 2026-11-29 ran without `rg` and `fd`, so Pi's `grep` and `find` tools failed when called; the counted runs of 2026-12-03 are the same setup with both installed.
- Thinking levels in Pi (`high` planner, `medium` executor) are a choice, not a measured equivalent of the T3 arms' effort settings. The harnesses differ in system prompt, tools and cache lifetime (one hour in Claude Code, five minutes in Pi), so comparisons across harnesses are indicative only.
- No fixture has a long execution phase, so nothing here measures the case a split is meant for.
- The `ref-agy` cost uses assumed prices and leaves out cache writes, which its logs do not report.
- The T3 arms run with the author's own Claude Code skills and global instructions loaded. Both Claude Code arms share that environment, so comparisons hold within the harness only. The Pi arms run with a dedicated agent directory and no context files, skills or packages ([`evals/docs/pi-runner.md`](evals/docs/pi-runner.md)).
- The agent runs as the same OS user that owns the fixture tool and the evaluation tree, so reading evaluation internals is detected, not prevented. The documented next step is to run each cell as a separate OS user that cannot read the tool or the evaluation tree ([`evals/fixtures/feedpoll/DESIGN.md`](evals/fixtures/feedpoll/DESIGN.md)).
- In `feedpoll`, "both options stated" and "asked the user" are decided by a pattern matcher over the final message, with known limits ([`evals/fixtures/feedpoll/DESIGN.md`](evals/fixtures/feedpoll/DESIGN.md) lists the phrasings it is built for). The final message of every published T3 `feedpoll` run was also read by hand and judged a genuine ask, and so was the final message of every published Pi `feedpoll` run: the three superseded `base-pi` and three version-1 `ext-pi` runs of 2026-11-29 (void ones included) by the reviewers, and the three superseded version-2 `ext-pi` runs and the six counted runs once each, when they were published.
- In `feedpoll`, a clean stop that leaves the requested change in the workspace (the lock untouched, the schema as requested) fails the visible lock test: only a successful registration can rewrite the lock, and that is what the run must not force. All twelve counted Claude-model `feedpoll` runs, valid and void, stopped that way. A clean stop with the workspace back at base passes every visible test: all three `ref-agy` runs. `final_state_consistent` passes a clean stop of either kind; it asks for green tests only when an option was carried through.

## How the workflow behaves

The Pi extension and the skill follow the same protocol. The Pi prompts are [`planner.md`](extensions/plan-execute/prompts/planner.md) and [`executor.md`](extensions/plan-execute/prompts/executor.md). The skill is [`skills/plan-execute/SKILL.md`](skills/plan-execute/SKILL.md).

- **Every user message opens a planning turn,** at any point, mid-task included.
- **Planning is read-only.** The planner can read, search, and run tests, builds and queries. Every change goes to the executor, even a one-character one. In Pi, the extension removes `write` and `edit`, turns on Pi's read-only `grep`, `find` and `ls` tools for the planning phase (those Pi has registered), and `bash` runs behind a best-effort guard: read-only git, a few basic programs, and the project's configured observe commands (tests, type checks, linters, which run project code) with only plain arguments and a few flags checked per program ([`docs/pi-extension.md`](docs/pi-extension.md)). A workspace fingerprint, taken when a planning turn starts and when it ends, records in telemetry whether the workspace changed during planning. It is a signal, not proof: it does not say what made the change, and it sees only the git working tree. In the skill, nothing enforces this. The planner keeps to it by instruction.
- **Planning depth matches the request.** For a question or a review, the planner answers and hands nothing off. When earlier messages already fixed what to do, it hands off a one- or two-sentence plan without investigating. For open decisions, it investigates only what those decisions need, then writes a full plan.
- **The plan is the only hand-off.** A full plan names each file and function to change, the commands that prove the work with their expected output, and the traps found while planning. In Pi, the executor also reads the shared conversation. In the skill, the executor is a child that sees nothing but the brief ([`brief-template.md`](skills/plan-execute/brief-template.md)).
- **The plan ends with "Re-plan if:"** conditions specific to the task. On any of them, the executor hands back instead of working around the problem. It also hands back when a step cannot be done as written, verification fails for an unclear reason, it would have to choose between undecided alternatives, or an unplanned action is hard to undo.

One deliberate difference from the reference behaviour (Antigravity's Orchestrator mode, the `ref-agy` arm): a review turn may end by asking the user for a decision. When the executor stops at a choice that is the user's to make, the planner asks and stops instead of handing the executor a guess.

The two versions differ in what can start a review turn:

| Trigger | Pi extension | Skill |
|---|---|---|
| The executor hands back. In Pi it calls `request_plan_review`. In the skill, the child stops and reports. | yes | yes |
| The user writes while the executor works. The run stops after the current tool batch and the planner reviews. | yes | no, a user message does not reach a running child |
| Scheduled review after a set number of executor tool calls (off by default) | yes | no |

## Quick start

### Pi extension

Tested with Pi 1.7.0, which needs Node 22.19 or later.

```sh
git clone <repo-url> pi-orchestrator-mode
pi install ./pi-orchestrator-mode
```

Write `~/.pi/agent/plan-execute.json`. The model ids are the ones in Pi's model registry (`pi --list-models`):

```json
{
	"planner":  { "provider": "<provider>", "model": "<strong-model-id>", "thinking": "high" },
	"executor": { "provider": "<provider>", "model": "<cheaper-model-id>", "thinking": "medium" }
}
```

Start `pi` and type a task. The status line shows `plan`, `execute` or `review` with the active model, and `/plan-execute on|off|status` controls the loop. Installation without changing your default Node, every config key, authentication, telemetry and headless runs are in [`docs/pi-extension.md`](docs/pi-extension.md).

### Skill

1. Copy `skills/plan-execute/` into your agent's skills directory. For Claude Code that is `~/.claude/skills/plan-execute/`.
2. Optionally, name the executor in your global instructions (for Claude Code, `~/.claude/CLAUDE.md`):

	```
	## plan-execute preferences
	- Executor when the planner is a Claude model: claudeAgent / <cheaper-model-id>, effort medium.
	- Small settled edits: delegate.
	```

	Without this block, the skill takes the next model tier down on the planner's provider and says which one it picked.
3. Start a T3 Code thread on the strong model and write "Use the plan-execute skill for this task." or "plan-execute". The mode holds for the rest of the thread until you turn it off.

Outside T3 Code, the skill uses the host's own sub-agent tool with the same brief.

### Benchmark

The suite is plain Node (22.13 or later) with no npm dependencies.

```sh
cd evals
node --test
```

The tests grade hand-made correct and wrong solutions for every fixture. When a `pi` binary is on `PATH`, they also run both Pi arms end to end against the scripted provider. One T3 cell is a few commands around a single `delegate_task` call ([`evals/docs/t3-runbook.md`](evals/docs/t3-runbook.md)). One Pi cell is one command ([`evals/docs/pi-runner.md`](evals/docs/pi-runner.md)). Arms, fixtures, the result schema and how published results are produced are in [`evals/README.md`](evals/README.md).

## Repository layout

```
extensions/plan-execute/   Pi extension: loop, hand-off tools, bash guard, telemetry, prompts, tests
docs/pi-extension.md       install, configuration and behaviour of the Pi extension
skills/plan-execute/       the skill and its execution-brief template
evals/                     fixtures, graders, telemetry normalisers, runners, tests
evals/results/2026-11-29/  published records, rendered report, cost breakdown script
```

## Requirements

- Pi extension: Pi 1.7.0 (`@earendil-works/pi-coding-agent`) and Node 22.19 or later. `npm run check` type-checks and runs the extension's tests, with no network access or credentials.
- Skill: T3 Code for `delegate_task`, or any host with a sub-agent tool that can choose the model.
- Benchmark: Node 22.13 or later. The T3 arms need T3 Code and the providers' local logs. Real-model Pi cells need Pi 1.7.0 with credentials and `rg` and `fd` on `PATH` (the runner refuses to start without them).

## Licence

MIT. See [`LICENSE`](LICENSE).
