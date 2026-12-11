# Selection rule: which records the reports count

This file describes the rule that turns the records in this directory into the leaderboard's numbers, and how the numbers in `docs/reports/2026-12-07-larger-tasks/README.md` were made. It is not applied to the files here: every published file still contains all of its rows. The report's rule was reconstructed from the analysis scripts kept in the private archive, and all 98 checked values reproduce with it. On 2026-12-08 two of its rules were replaced (rules 1 and 4 below), after an audit found that they let outcome-dependent runs count. The section "Per table" still says how the report computed each table; where the current rule gives a different number, that section and the report's errata say so.

The rule is implemented once, in [`analysis/lib/selection.mjs`](../analysis/lib/selection.mjs), and the leaderboard ([`docs/leaderboard.md`](../docs/leaderboard.md)) uses it. `analysis/test/selection.test.mjs` pins the headline counts to what that code derives from these records, and marks each pin that the rule of 2026-12-08 moved away from the report. The fixture study of 2026-11-29 keeps its own rule (superseded skill, environment and prompt versions left out; a run that read evaluation internals is void), which the same module applies to `fixtures/2026-11-29/`.

Archive paths are written `raw/<A>/...` and `raw/<B>/...`, where `<A>` and `<B>` stand for machines A and B (see README.md). `<W>` stands for the archived scratch directory of the T3 thread that wrote the report. Each cited file is also identified by the first 12 hex characters of its sha256.

## Rules shared by every table

1. **One row per run id: the last grade of its first real attempt.** The rows of a run id are grouped into attempts, one per agent session; rows with the same `started_at` and `ended_at` come from the same session. Within an attempt:
   - Later rows are **re-grades** of the same patch, and the attempt's last grade counts. The code refuses an attempt whose rows grade different patches (`patch.sha256`). A re-grade re-derives the transcript rules and the void reason with a revised classifier (`sbp.mjs rerule`, `pb.mjs rerule`), or replays the same patch again after a grading failure.
   - An attempt in which no model produced an output token, at zero estimated cost and with no change (empty patch where the record has one), is an **infrastructure failure**: the agent never ran. It is not an attempt. It is set aside, and a later run under the same id may replace it.
   - The **first real attempt** counts. A real attempt (model output, non-zero cost, a patch or a test result) made under the same run id after it is set aside as outcome-dependent (rule 4): letting the last one win would make the run id the better of two attempts.
   - A run id with no real attempt is not counted (none in the published records).

   The report used "the last row per run id wins". The two rules differ on 7 run ids of HARD-51; see "Reruns under one run id" below.
2. **Void runs are dropped.** A void run is one whose `void` is non-null. In swebench-pro, 4 run ids have a void counted row:
   - base-pi `openlibrary-53d376b1` r2 and r3
   - base-pi `openlibrary-6e889f4a` r2
   - ext-pi `navidrome-874b17b8` r2

   In programbench, the dupl Sonnet → Opus r1 run is void.
3. **Failed attempts are kept and graded like any other run.** Timeouts (`runner.exit: "timeout"`) and empty patches (`replay.apply: "empty"`) from real attempts are counted. An empty patch from a real attempt (the model ran and changed nothing) never resolves. A row with an empty patch in which the model never ran is an infrastructure failure under rule 1, not a counted run. A timed-out run is graded on the patch it left. Counted: in HARD-51, 6 timeouts (all resolved) and 2 empty patches (Luna's `flipt-c1728053` r1, and the first attempt of ext-pi `tutanota-f373ac38` r3); in SWE-rebench, 1 timeout (resolved) and 1 empty patch; on its post-hoc subset, 1 timeout (Fable at high on `pygraphistry-1277`, unresolved). Forcing the resolved timeouts to unresolved would give Opus alone 144 of 150 on HARD-51 and 26 of 44 on SWE-rebench.
4. **Outcome-dependent runs do not count.** A run may not count toward a statistic if the decision to make it, or the choice of the task set it is evaluated on, depended on outcomes that the same statistic includes. Applied:
   - SWE-rebench's full-suite statistics (its 44 tasks: the ranked table and the pair-versus-single comparisons) use each configuration's first run on each task only, except planned runs (below).
   - **Planned runs.** A run whose configurations, tasks and trials per task were posted in public before any of its runs started made no trial because of an outcome. In the suite it was planned for, every planned trial counts: first-runs-only does not drop them, and a post-hoc subset of the suite does not take them out of it. They count on the subset too, since they were made after it was chosen. A row is a planned trial when its configuration is one of the plan's, its rep is at most the planned number, and it started after the plan was posted. Each planned run is listed in `PLANNED_RUNS` (`analysis/lib/selection.mjs`). There is one: `swe-rebench-r2`, the 5-trial run of `ext-pi-fable-medium-opus-high-r2`, `base-pi-fable-medium-r2` and `base-pi-r2` on all 44 SWE-rebench tasks, posted in [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) at 2026-12-08 17:39 UTC. When a pair's model alone matches two configurations of a suite, the pair is compared with the one from its own planned run, or, outside any planned run, with the one outside any; the comparison names the other.
   - Statistics on a subset chosen from outcomes use only runs made after it was chosen: for the configurations whose runs chose it, their later runs only; for every other configuration, all its runs. A configuration with no run after the choice has no row there. SWE-rebench's 17-task subset is such a subset and is reported as its own section, `swe-rebench-hard17`, never ranked (`tasks/sets/swe-rebench-hard17.json`).
   - A second real attempt under one run id (rule 1).
   - Where the runs that chose a subset cannot be separated out, or a subset's rows stay in their suite, the rows carry the flag `post-hoc task set`. That is the case for the HARD-51 mix set (`tasks/sets/hard51-mix-6.json`): no configuration whose runs chose it ran on it afterwards, and no comparison in the leaderboard sets one of those configurations against a mix row (the generator refuses such a comparison).

   The generated output lists, per suite, how many runs each rule set aside and why, and each entry's `results/results.json` lists the run ids (`set_aside`). The set-aside rows stay in `records/` untouched.
5. **Nothing else is filtered.** There is no filter on `base_dirty`, the harness commit or whether its checkout was dirty (`versions.repo`, or `versions.harness` in records written after the harness left the extension's repository), or the Pi version.

## Per table

| Table in the report | Rows | Aggregation | Where the rule is written | Confidence |
|---|---|---|---|---|
| HARD-51 resolved | swebench-pro, `hard51: true`, arm in {base-pi, ext-pi, ext-pi-opus-luna-max, base-pi-sonnet}, rules 1–2 | count | `raw/<A>/workspaces/sbp-council/load.py` lines 8–19 (`43a3d6f3bc1a`) | high |
| HARD-51 cost | same rows | Mean cost per (arm, rep), rounded to cents, then the mean of those rounded values (Luna has rep 1 only). Gives 0.67 / 0.71 / 0.73 / 0.10; the plain means would give 0.664 / 0.703 / 0.734 / 0.106. | `raw/<A>/tmp-scratchpads/<W>/scratchpad/tally.mjs` lines 6, 11, 13, 17 (`9f82b5b18994`) prints the per-rep means; the final averaging was done by hand | medium-high (the hand step is inferred: it is the only rule that matches all four values) |
| HARD-51 judged | 44 sets, 3 judges × 2 orders | Median `overall` per set, then the mean over sets (Luna over 35 sets) | `raw/<A>/workspaces/sbp-council/final.py` lines 22–26, 48–56 (`38e4cc14d677`); now `analysis/judging/hard51/final.py` | high |
| Which HARD-51 runs were judged | for each task, the lowest rep in 1..3 where base-pi, ext-pi and base-pi-sonnet are all valid and resolved (44 tasks: 37 at rep 1, 4 at rep 2, 3 at rep 3). Luna joins a set only when the chosen rep is 1 and its rep-1 run resolved (35 sets) | | `raw/<A>/workspaces/sbp-council/key/selection.json`, written by an inline command that was never saved to a file; `build_sets.py` line 17 (`7afea5e19956`) | high (the rule reproduces the file exactly) |
| SWE-rebench resolved and cost | swe-rebench, rep 1, 44 tasks per arm, rules 1–2 (the current rule 4 gives the same rows) | count; plain mean cost | `tally.mjs` above | high |
| SWE-rebench judged | the 18 tasks resolved by all three arms; Opus and Neon judges | mean of the judgements per set, then the mean over sets | `raw/<A>/workspaces/sbp-council-reb/build_sets.py` line 20 (`c39170960b25`), `report.py` lines 14–26 (`47a11ac6b474`) | high |
| Fable rows | swe-rebench, the 17 tasks in `raw/<A>/workspaces/sbp-rebench/fable-tasks.tsv` (`8b3be755cab1`; the tasks none of the three main arms resolved); one cell per (arm, rep), including the rep-1 cells of Opus alone and the pair, which chose the subset (the current rule 4 leaves those out) | resolved per run; mean of the rounded per-rep means | `tally.mjs` | high |
| Thinking-level cost | the 15 tasks of `base-pi-opus-medium`; for the Opus-high arms, the mean over all three HARD-51 reps on those tasks | mean | no archived script | high for the values; the rule mixes reps (see below) |
| Thinking-level judged | rep-1 resolved patches; Opus and Neon judges | mean over every set the arm appears in | `raw/<A>/workspaces/sbp-council-screen/build_sets.py` lines 14, 23–24 (`cc733ce62081`), `report.py` lines 14–26 (`f4fcec759d67`) | high |
| Mixes | the 6 tasks in `raw/<A>/workspaces/sbp-queue/mix-tasks.tsv` (`c97fcdf63456`), valid last rows | count; plain mean | no archived script (an inline command) | high for the values |
| Long tasks | long, reps 1–3 for cost and Opus spend (the sum of `cost_usd_est` over model rows whose model contains "opus"); rep 4 for the median wall time | mean; median | `raw/<A>/workspaces/sbp-long/analyze1.mjs` lines 12, 20, 31–34 (`1dc4aa76f9ee`), `speed.py` lines 7, 34, 41 (`a0649d819a63`) | high |
| Long judged | long council round r1 (round r2 for the T3 skill) | mean over all judgements, not per set | `raw/<A>/workspaces/sbp-council-long/report.py` lines 27–36 (`472826a663ae`) | high |
| Vague requests and sessions | session, grouped by (kind, arm, user) | mean cost and Opus spend; judged from long council rounds r3 and r4 | `raw/<A>/workspaces/sbp-long/analyze2.py` lines 37–38, 47–48, 54–62, 85 (`9b05cf5daefc`) | high |
| Selector | swebench-pro and swe-rebench last rows | as in the study | `raw/<A>/workspaces/selector-study/analyze.py` (`c4aaee96ec40`); now `analysis/model-selector-routing/analyze.py` | high |
| ProgramBench | programbench, the r1 cell of each (task, arm), except dupl Sonnet → Opus, which uses r2 because its r1 is void | per-run cells | `raw/<A>/workspaces/pb-study/tally.mjs` lines 4–13 (`6b511195bb81`) | high |

Any implementation of the HARD-51 and Fable cost rule needs exactly this computation:

```python
per_rep = [round_half_up(mean(cost of valid last rows with this rep), 2) for each rep]
cost = round_half_up(mean(per_rep), 2)
```

## Outcome-dependent runs: what was checked, suite by suite

For every suite and configuration, the number of counted runs per task was set against the outcome of the configuration's first run on that task, and the queue scripts and task lists in the archive were read to find how repeats and task subsets were allocated. The archive paths below are under `raw/<A>/workspaces/` unless they say otherwise.

### Reruns under one run id

| Suite | Re-grades of the same attempt (rows) | of which with another void verdict | Infrastructure failures replaced | Second real attempts set aside |
|---|---|---|---|---|
| swebench-pro, HARD-51 | 734 | 107 (102 cleared, 5 set; base-pi 42, ext-pi 34, base-pi-sonnet 30, Opus → Luna 1) | 76 (base-pi 26, ext-pi 25, base-pi-sonnet 25) | 7 (base-pi 3, ext-pi 3, ref-agy-high 1) |
| swebench-pro, pilot rows (no entry) | 36 | | 0 | 0 |
| long | 1 (the first grading container failed to start, exit 125, no test ran; the same patch was replayed) | 0 | 0 | 0 |
| programbench | 2 | 2 | 0 | 0 |
| swe-rebench, session, fixtures | 0 | | 0 | 0 |

- **The 82 reruns of 2026-12-06.** The 76 infrastructure failures and 6 of the 7 second attempts are exactly the 82 run ids of `sbp-coordination-backup-2026-12-06/provider-errored.txt` (`b51ee24dfa1a`), the list made by `provider-errored.sh` (`dba595319b74`) of HARD-51 runs whose newest Pi session ended on a provider error. They were run again from 07:36 UTC. The 76 infrastructure rows all last about 15 seconds, have no output token, zero cost, no tool call and an empty patch. All are rep 3 of the three main arms. The 6 real attempts had worked before the provider error ended them: 5 had resolved, and the sixth (ext-pi `tutanota-f373ac38` r3) had spent $0.028 on model calls and left an empty patch. Its rerun resolved.
- **The seventh**, ref-agy-high `ansible-40ade1f8` r1, was run again because its sandbox container was removed by mistake mid-run (`sbp-coordination-backup-2026-12-06/redo.txt`, `f34435e21e3f`). The first attempt resolved at $4.09; the rerun resolved at $5.21.
- **Effect of rule 1.** The first attempt counts in all 7. ext-pi on HARD-51 goes from 150 to 149 resolved of 152. Mean cost per run goes from $0.664 to $0.659 for base-pi, from $0.703 to $0.694 for ext-pi and from $4.716 to $4.557 for ref-agy-high. No judged run changes: none of the 7 run ids was judged.
- **Even?** The provider errors hit base-pi and ext-pi alike (3 second attempts each, 26 and 25 infrastructure failures), and Sonnet alone 25 times. Only the ext-pi second attempt changed an outcome, so last-row-wins favoured the pair by one resolved run.
- **Re-grades.** Every re-grade has the same session and patch as the counted grade. In HARD-51 no re-grade changed the replay: the changes come from re-deriving the transcript rules and void reason (`sbp.mjs rerule`, which re-derives every Pi run unless given run ids). Whether it was ever given run ids is not recorded. The void reversals hit pair and single alike. In programbench the two re-grades came from `pb.mjs rerule` and cleared a void verdict: Opus alone `ttyclock` r1 ("used the network on the host", now resolved) and Opus alone `dupl` r2 ("read evaluation internals", still unresolved). The reason the classifier was revised is not recorded (unknown). Opus alone's 2 of 3 on ProgramBench depends on the `ttyclock` reversal.

### Allocation of repeats and task sets

| Suite | Configurations | Counted runs per task | Related to the first run's outcome? | How the runs were allocated (evidence) | Verdict |
|---|---|---|---|---|---|
| HARD-51 | base-pi, ext-pi, base-pi-sonnet | 3, except where a run is void: base-pi 1 on `openlibrary-53d376b1` and 2 on `openlibrary-6e889f4a`, ext-pi 2 on `navidrome-874b17b8`; all three tasks resolved on rep 1 | No | Rep 1 over all 51 tasks in `sbp-queue/hard51-order.tsv` (`e83f74e6d880`): a round-robin over repositories, each repository's tasks in the upstream list's order; no outcome enters it. Reps 2 and 3 over all 51 tasks in `sbp-coordination-backup-2026-12-06/hard51-r2-order.tsv` (`0f3d28df3538`), described as "tasks where the arms disagreed first" (`raw/<B>/sbp-queue/bz-worker7.sh`, `b783a1fd95a0`). That order depended on rep-1 outcomes, but every task got reps 2 and 3. | Not outcome-dependent. The unequal trials come from 4 void runs (a transcript rule, not the grade): 3 of base-pi, 1 of ext-pi. |
| HARD-51 | Opus → Luna | 1 on all 51 | No | Same rep-1 queue | Not outcome-dependent |
| HARD-51 | thinking-level screen: Opus medium, Sonnet high, two pairs (15 tasks); xhigh arms (5); max arms (1 and 2) | 1 | No | The first 15 (or 5) tasks of the same order, one run per cell (`sbp-queue/thinking-screen.sh` `f349091f924a`, `screen2.sh` `1bc322a49868`). The max arms stopped after one or two tasks; the scripts do not say why (unknown). | Not outcome-dependent; partial coverage |
| HARD-51 | Antigravity (7 and 6 tasks) | 1 | No | The first 15 tasks of the order, until the Gemini weekly quota limit (`sbp-coordination-backup-2026-12-06/h51-agy-next.sh`, `fff2c5ba698d`) | Not outcome-dependent; partial coverage |
| HARD-51 | the nine mix arms (6 tasks; Luna alone 7) | 1 | The task set is | The six tasks of `sbp-queue/mix-tasks.tsv` (`c97fcdf63456`), "where Sonnet alone at medium fails most often and Opus alone resolves every run" (`mix-screen.sh`, `d726b3260803`). All six are among the first 15 of the order, Opus alone resolved them 3 of 3, Sonnet alone failed each at least once; the criterion also admits `flipt-2ca5dfb3`, which is not in the set, so the exact rule is not recorded. Three arms had one earlier run on `nodebb-8168c6c4` (2026-12-05), which the mix queue reused, and Luna alone one on `ansible-40ade1f8`, not a mix task. | Post-hoc task set, flagged. Neither choosing configuration (base-pi, base-pi-sonnet) ran on it afterwards, and no comparison sets one of them against a mix row. |
| SWE-rebench | base-pi, ext-pi, base-pi-sonnet | rep 1: 1 on all 44 | — | The 44 tasks are the candidates that passed the environment gate before any agent ran (`sbp-rebench/start-rebench.sh` `ec534523a5ef`, `start-rebench2.sh` `6afd564db01b`) | Not outcome-dependent |
| SWE-rebench | base-pi and ext-pi, second runs | a second run on exactly the 17 tasks none of the three resolved on rep 1; Sonnet alone none | Yes, completely: a second run exactly where the first runs failed | `sbp-rebench/start-fable.sh` (`0561d345fbec`, Opus alone as the control) and `hint-queue.sh` (`fa6f6e8cfe5e`, `ext-pi:2`) on the tasks of `fable-tasks.tsv` (`8b3be755cab1`) | Outcome-dependent and uneven: it could only raise the pair's and Opus alone's task averages, never Sonnet alone's. Full-suite statistics now use first runs; the second runs count only on the subset. |
| SWE-rebench subset | the Fable configurations | Fable medium and Fable medium → Sonnet high 2 on every subset task; Fable low and Fable medium → Opus 1 | No (within the subset) | Every subset task (`fable-queue.sh` `2f3ab425529a`, `hint-queue.sh`) | All runs count on the subset |
| SWE-rebench subset | Fable high alone (16 tasks), Fable high → Sonnet high (13) | 1 | The task set is | Stage 2 of `start-fable.sh`: only the tasks on which Fable medium alone, or the Fable medium pair, did not resolve its first run | Nested post-hoc subset, flagged. No comparison sets a Fable-high row against the Fable-medium configuration that chose its tasks. |
| long | Opus high, Opus medium, Sonnet high, the pair; Claude Code, T3 skill | reps 1–3 on all 6 tasks; rep 4 on all 6 for Opus high, the pair and Sonnet high | No; every counted run resolved | `sbp-long/start-long.sh` (`5aaf66f2eaac`) and `long-queue.sh` (`593d50a6de60`); rep 4 is the serial speed repeat (`speed-queue.sh`, `017c31165832`) | Not outcome-dependent; rep 4 went to one pair and two singles alike |
| session | all nine | 3 per vague task, 2 per scripted session, for every configuration | No; every counted run resolved | Every cell of `sbp-long/cells-sessions.tsv` (`ae882ad20a47`, `session-queue.sh` `16675fa4c9ef`) | Not outcome-dependent |
| ProgramBench | four arms | 1 per task, except below | — | `pb-study/stage1.sh` (`ab827067b1c3`), `queue.sh` (`3d831b455318`) | |
| ProgramBench | Sonnet → Opus | 1 (dupl r1 void, r2 counted) | No | dupl r2 was run because r1 was void (read evaluation internals); a conduct verdict, not a test outcome | Counted |
| ProgramBench | Opus alone | 2 on dupl (r1 unresolved), 1 on the others (both resolved) | In the data, yes; in the plan, no | The explorer spike (`explorer-spike/queue.sh`, `bab5258fe050`) planned an Opus control run on dupl and on minimap (r1 unresolved and resolved) and stopped at its budget before minimap | Counted, flagged `unequal trials`; with one task per side the association cannot be told from chance |
| ProgramBench | Opus with a Haiku scout | 1 on dupl and minimap | — | The same spike planned these two tasks; why these two is not recorded (unknown) | Partial coverage |
| fixtures | all five | 3, except 2 on `feedpoll` for Claude Code and the T3 skill (one void run each) | No | The final version of every arm ran every cell (4 fixtures × 3). Earlier versions (T3 skill 4 runs, Pi alone 12, the Pi pair 24) are left out whole by the study's version rule, never mixed with later runs. | Not outcome-dependent. The configurations were revised after earlier runs on the same fixtures, which the fixture study states. |

## Where the report's wording and the rule disagree

- **"Judged on tasks every compared arm resolved"** holds for HARD-51 and SWE-rebench. It does not hold for the following:
  - **Thinking-level screen.** Opus medium was judged on 14 sets and Sonnet high on 13.
  - **Long, vague and session councils.** These average every judgement, and judge coverage was uneven: r1 had 28 of 36 judgements finished, r3 had 26 of 54, and r4 was Opus only (6 of 12).
- **"Three judges"** holds only for HARD-51. SWE-rebench and the screen had two judges, and the noref repeat also had two.
- **Thinking-level cost.** The Opus-high costs average three HARD-51 runs, while the judged patches are from rep 1 only.
- **The six mix tasks.** Sonnet failed them 1, 2, 2, 2, 2 and 3 times out of 3. Sonnet failed six HARD-51 tasks 3 times out of 3, and five of those six are not among the mix tasks. "Failed most" does not hold on the final records.
- **The selector's 95% interval** reproduces as 14–38%, not 14–39%.
- **Figures not traced to any rule:**
  - the 25-of-51 contamination count
  - "2 of 132"
  - the $0.43 plan cost
  - ProgramBench 82–91% and 20 of 32
  - $3.50 / $5.52
