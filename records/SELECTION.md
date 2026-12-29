# Which runs count

The [leaderboard](../docs/leaderboard.md) uses [selection.mjs](../analysis/lib/selection.mjs). All rows stay in the [records](README.md). Each experiment lists excluded IDs under `set_aside`.

## Rules shared by every table

1. Count the latest grade of the first real attempt per run ID. Matching `started_at` and `ended_at` identify a session. Regrades must agree on `patch.sha256`. Skip infrastructure failures with no model output, cost or change and the [six sessions lost to the #30 machine stall](#issue-30-machine-stall). An ID with no real attempt contributes nothing.
2. Exclude rows with a non-null `void`. On HARD-51 this removes `base-pi` on `openlibrary-53d376b1` r2 and r3 and `openlibrary-6e889f4a` r2, plus `ext-pi` on `navidrome-874b17b8` r2, and three runs that a provider limit cut off: Terra → Luna on `ansible-de5858f4` and `ansible-e9e60012`, and Luna alone on `ansible-d72025be`. ProgramBench excludes Sonnet → Opus on dupl r1. SWE-rebench excludes three planned trials that a provider limit cut off: Fable medium on `hermes-webui-1818` r2 and `azure-search-openai-demo-3025` r3, and Fable medium → Opus on `azure-search-openai-demo-3025` r3. The evaluation access check also excluded Opus 5.6 → Haiku 5.5 on `toqito-1538` r5, [Astra 6.3 → Sol 6.2](#astra-63-screen) on `spack-52244` r3 and [Luna low → Luna high](#openai-shortlist) on `lsdb-1349` r1. Its hard subset excludes three Astra 6.3 runs for the same reason: Astra → Sol on `fromager-1124` and `dbt-databricks-1428`, and Astra alone on `mtplx-21`. The 57 interrupted attempts of the [Astra pilot](#astra-pilot) are void too.
3. Count failures. Empty patches fail. Timeouts retain the grade of the final patch. All six HARD-51 timeouts passed, as did most on SWE-rebench. Fable high timed out and failed on `pygraphistry-1277` in the hard subset.
4. Count a plan when its tasks, trials and configurations were fixed before anyone saw results and every attempt is published. Otherwise count only the first run per task on the 44-task SWE-rebench suite. Keep tasks and extra trials chosen after seeing outcomes out of the ranking. The [17-task](../tasks/sets/swe-rebench-hard17.json) and [14-task](../tasks/sets/swe-rebench-varying14.json) subsets count only runs after selection and have no ranking. A Pi configuration that ran only on a subset is listed in the 44-task table with an [estimated rate](../analysis/README.md#estimated-rate). The suite counts none of its runs.
5. Compare a pair with a single model only within one program and setup. Rank and average Pi runs only. Antigravity runs count in their own comparison, and only the unranked [14-task SWE-rebench subset](../docs/leaderboard.md#swe-rebench-post-hoc-varying-subset-14-tasks) lists them beside Pi runs. Claude Code runs, made with a personal setup, stay in the records and the dated reports.
6. Keep runs regardless of Pi version, commit or working tree status. Fixtures exclude superseded skill, environment and prompt versions.

### Planned trials

A trial qualifies when its arm appears in `PLANNED_RUNS`, its repetition number falls within the plan and it started after the plan was fixed. A plan can give some tasks fewer trials: a [ranked entry](../docs/guides/configurations.md#ranked-entry) has three on the [24 tasks whose outcome changes](#tasks-whose-outcome-changes) and one on the other 20. A [screen](../docs/guides/configurations.md#screen-first) has its own rows in the full suite and any applicable subset selected earlier. Its runs never join a later confirmation. Use the earlier baseline named by the plan for each role or model, or the plan's own baseline if none is named. Unplanned pairs prefer unplanned baselines.

[Issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) registered `swe-rebench-r2` on December 8, 2026 at 17:39 UTC. It specifies five trials on all 44 tasks for `ext-pi-fable-medium-opus-high-r2`, `base-pi-fable-medium-r2` and `base-pi-r2`.

[Issue #26](https://github.com/josemanosalvas/orchestrator-bench/issues/26) registered `swe-rebench-opus56` on December 21, 2026 at 21:09 UTC. It specifies five trials on all 44 tasks for `base-pi-opus56-high`.

[Issue #30](https://github.com/josemanosalvas/orchestrator-bench/issues/30) registered `swe-rebench-opus56-sonnet56` on December 22, 2026 at 20:05 UTC. It specifies five trials on all 44 tasks for `ext-pi-opus56-high-sonnet56-medium`, `ext-pi-opus56-high-sonnet56-high`, `base-pi-sonnet56-medium` and `base-pi-sonnet56-high`. A [comment of December 23 at 09:17 UTC](https://github.com/josemanosalvas/orchestrator-bench/issues/30#issuecomment-7986916967) added `base-pi-opus56-high-r2`, after 190 runs of the four arms had started. Those four count from the issue's time, and the added arm from the comment's. None of the 190 outcomes had been tallied or shared when the arm was added. Pair runs made from the commit the plan started with record prompt version 2 and later ones 3: both ran the prompts of extension `c8260c5`, and both count.

[Issue #34](https://github.com/josemanosalvas/orchestrator-bench/issues/34) registered `swe-rebench-opus56-grid` on December 23, 2026 at 11:16 UTC. It specifies two trials on all 44 tasks for 40 arms: Opus 5.6 planning at `low`, `medium`, `high` and `xhigh` for Sonnet 5.6 and for Opus 5.6 at the same four levels (`ext-pi-opus56-<P>-sonnet56-<E>-g` and `ext-pi-opus56-<P>-opus56-<E>-g`, 16 pairs each), and each model alone at each level (`base-pi-opus56-<L>-g`, `base-pi-sonnet56-<L>-g`). The issue fixes the order of the runs and the comparisons. An [amendment](https://github.com/josemanosalvas/orchestrator-bench/issues/34#issuecomment-8011379759) of December 23, 2026, posted before any score was read and before any trial 2 run started, cut the plan to one trial. The run was then stopped at 328 of 1,760 runs, after one interim read of the scores. Its rows count as planned trials, and its configurations have partial coverage.

[Issue #51](https://github.com/josemanosalvas/orchestrator-bench/issues/51) registered `swe-rebench-fable-pairs` on December 24, 2026 at 12:16 UTC. It specifies five trials on all 44 tasks for `ext-pi-fable-medium-opus56-high`. A comment posted before any run removed its second arm, `ext-pi-fable-medium-sonnet56-medium`. The primary comparison uses Opus alone (`base-pi-opus56-high` from #26). The descriptive comparison uses Fable alone (`base-pi-fable-medium-r2` from #2). A [screen](#mix-screens) of one run per task chose the pair; its runs have other arm names and a row of their own.

[Issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) registered `swe-rebench-opus56-haiku55` on December 24, 2026 at 22:00 UTC. It specifies five trials on all 44 tasks for `ext-pi-opus56-high-haiku55-medium` and `base-pi-haiku55-medium`. The primary comparison uses Opus alone (`base-pi-opus56-high` from #26). One exploratory trial in [issue #49](https://github.com/josemanosalvas/orchestrator-bench/issues/49), which included these 44 tasks, chose the pair; its runs used other arm names and do not count here.

[Issue #63](https://github.com/josemanosalvas/orchestrator-bench/issues/63) registered `swe-rebench-fable-luna` on December 25, 2026 at 07:56 UTC. It specifies five trials on all 44 tasks for `ext-pi-fable-medium-luna-max`. The primary comparison uses Opus alone (`base-pi-opus56-high` from #26). A [screen](#mix-screens) of one run per task chose the pair; its runs have other arm names and a row of their own.

[Issue #83](https://github.com/josemanosalvas/orchestrator-bench/issues/83) registered `swe-rebench-astra63-sol62` on December 25, 2026 at 12:14 UTC. It specifies five fresh trials on all 44 tasks for `base-pi-astra63-high`, `ext-pi-astra63-high-sol62-high` and `base-pi-sol62-high`. The [primary comparison](../docs/reports/2026-12-25-astra-sol/README.md) is with Astra alone. The screen contributes no trials to #83.

[Issue #85](https://github.com/josemanosalvas/orchestrator-bench/issues/85) registered `swe-rebench-antigravity` on December 25, 2026 at 12:33 UTC. It specifies one trial of `ref-agy-high` and `ref-agy-neon` on the 30 tasks they had not run. Their 28 earlier runs, on the [14 varying tasks](../tasks/sets/swe-rebench-varying14.json), also count in the full suite, because both now have a valid run on all 44 tasks. This is an exception to rule 4: those results were known when the plan was posted. The 14 tasks were chosen from Fable and Opus results. The [report](../docs/reports/2026-12-28-antigravity-44-tasks/README.md) compares the two.

[Issue #114](https://github.com/josemanosalvas/orchestrator-bench/issues/114) registered `swe-rebench-astra63-haiku55-screen` on December 26, 2026 at 07:47 UTC. It specifies the 68 runs of an [entry screen](../docs/guides/configurations.md#screen-first) for `screen-astra63-high-haiku55-medium`. The [comparison](../docs/reports/2026-12-26-astra-haiku-5-5/README.md) uses Astra alone (`base-pi-astra63-high` from #83).

[Issue #116](https://github.com/josemanosalvas/orchestrator-bench/issues/116) registered `swe-rebench-opus56-luna6-screen` on December 26, 2026 at 09:34 UTC. It specifies the 68 runs of an [entry screen](../docs/guides/configurations.md#screen-first) for `screen-opus56-high-luna6-max`. The [comparison](../docs/reports/2026-12-26-opus-luna-6/README.md) uses Opus alone (`base-pi-opus56-high` from #26).

[Issue #119](https://github.com/josemanosalvas/orchestrator-bench/issues/119) registered two trials of `ext-pi-opus56-high-haiku55-medium-new`, `base-pi-opus56-high-new` and `base-pi-sonnet56-high-new` on December 26, 2026 at 07:43 UTC, on [141 other SWE-rebench tasks](../tasks/sets/swe-rebench-new.json). They form a suite of their own, `swe-rebench-new`, and never join the 44-task suite. The [report](../docs/reports/2026-12-27-opus-haiku-confirmation/README.md) states the decision.

### Runs without a plan

The 2,821 runs of [issue #49](https://github.com/josemanosalvas/orchestrator-bench/issues/49) form a suite of their own, `swe-rebench-157`. No plan was posted before they started. The third trial and the Haiku runs were chosen after earlier results had been read. Every valid run counts there, but the suite has no ranks and is not in the headline. Its runs on the 44 tasks never join the 44-task suite. The [report](../docs/reports/2026-12-24-fable-opus-sonnet-157-tasks/README.md) describes them.

### OpenAI shortlist

The [five settings](../docs/reports/2026-12-26-openai-shortlist/README.md) and [run order](../docs/reports/2026-12-26-openai-shortlist/order.tsv) were fixed locally on December 26, 2026 at 18:29:29 UTC, before the first run at 18:29:35 UTC. The plan became public with the results. Each setting had one trial on all 44 tasks and a second on the [24 changing tasks](#tasks-whose-outcome-changes).

All 340 attempts are in the records. Seven provider errors count as failures. One trial of Luna low → Luna high was excluded under rule 2, leaving that pair unranked. No trial was replaced. The two pairs with Sol low as executor share the Sol low baseline. The 68 Astra high → Sol high trials join the earlier batches of the same configuration.

### Astra pilot

The [pilot](../docs/reports/2026-12-13-astra-pilot/README.md) ran `astra63-solo`, `astra63-opus`, `astra63-sonnet`, `astra63-sol`, `astra62-solo` and `astra62-sonnet` once each on 12 tasks. The arms and the tasks, drawn at random from the 44, were saved on December 11, 2026 at 23:13:51 UTC, 13 seconds before the first run.

- 57 attempts ended on a provider error, 56 on the usage limit and one on a failed credential check. Each was repeated under a new ID because of the error, whatever its patch did. They are published as void. Seven had produced output, and one patch passed; its repeat passed too.
- The plan ends on December 13 at 00:00 UTC. Later runs of `astra63-solo` and `astra63-sol` count only on the 17-task subset.
- The 12 runs each of `astra63-solo` and `astra63-sol` are [pooled](#batches-of-one-configuration) with later runs of the same models. The other four arms have rows of their own.
- We added the plan to `PLANNED_RUNS` on December 25, with the results known. No rule changed.

### Planner prompt study

The [study](../docs/reports/2026-12-19-astra-lean-planner/README.md) of December 19–21, 2026 compared planner prompts. Its 144 runs with the default prompt of the leaderboard's configurations are in the records. Its [other settings](../docs/reports/2026-12-19-astra-lean-planner/README.md#method) stay off the leaderboard. The plans were private notes, fixed before the runs they cover:

| Fixed (UTC) | Runs, one trial per task |
|---|---|
| December 19, 15:51 | `ext-pi-fable-medium-sonnet-high` and `ext-pi-fable-medium-opus-high` on the 12 tasks of the [Astra pilot](#astra-pilot) |
| December 19, 23:06 | `ext-pi-fable-medium-sonnet-high` and `ext-pi` on the other 32 tasks |
| December 21, 16:45 | `base-pi-fable-medium` on the same 32 tasks |

- The pairs for the 32 tasks were chosen after the results on the 12 were known. Together the two stages give Fable 5.2 → Sonnet 5.5 one trial on all 44.
- A second trial on the 12 tasks was added after the first was read. Its 24 runs count only in the 17-task subset, where every later run counts.
- We added both plans to `PLANNED_RUNS` on December 25, with the results known. No rule changed.
- The Fable pairs are compared with `base-pi-fable-medium-r2` and `base-pi-r2` from #2, which cover all 44 tasks. The study's Fable runs cover 32. `ext-pi` keeps its earlier baselines. The subsets keep their own.

### Astra 6.3 screen

A private plan fixed the [11 configurations](../docs/reports/2026-12-25-astra-6-3-screen/arms.json), all 44 tasks and one trial per task on December 24, 2026 at 16:54:04 UTC, before the first attempt. The plan kept the screen separate from confirmation. We decided to rank screens after publication. The [report](../docs/reports/2026-12-25-astra-6-3-screen/README.md) includes all 492 attempts. Six had no model output and two more ended at a provider limit, leaving 484 valid runs.

The screen report uses its own single models and the Fable, Opus and Sonnet baselines from #2, #26 and #30. All attempts remain in the records.

Once all 660 attempts of #83 were recorded, the leaderboard replaced the 132 screen runs for Astra, Sol and Astra → Sol with 659 valid runs. The void attempt on `spack-52244` completes the schedule without contributing a score. The pilot's 12 runs each of Astra and Astra → Sol still count in the overall rows. The other eight screen configurations stay in the rankings, with #83 providing the new Astra baseline.

### Mix screens

Three screens of December 24, 2026 ran six pairs once per task: Fable 5.2 planning for Opus 5.6, Sonnet 5.6 and Luna 6, Astra 6.3 planning for Opus 5.6 and Sonnet 5.6, and Sol 6.2 planning for Luna 6. The arms end in `-scr`. Each screen fixed its pairs, the order of the 44 tasks and this rule before its first run:

- The tasks that Opus 5.6 alone (`base-pi-opus56-high` from #26) fails most often come first.
- Pass at 29 of 44 solved. Keep at 25 to 28 if the pair costs less per run than Opus alone on the same tasks. Otherwise drop.
- Stop once later runs cannot change the verdict, or once 29 is out of reach and the pair has cost over 10% more after 15 runs.

The three Fable pairs ran all 44 tasks. Astra → Opus stopped after 18, Sol → Luna after 29 and Astra → Sonnet after 34. Sol → Luna has no other runs, so its rate is [estimated](../analysis/README.md#estimated-rate). No run was void or repeated. The Astra pairs ran on Pi 1.11.0, the others on 1.7.0.

All 213 runs are in the records. Each pair has one row: a screen's runs are [pooled](#batches-of-one-configuration) with the five trials of #51 or #63, or with the [Astra 6.3 screen](#astra-63-screen). A first good result picked Fable → Luna for more runs, which lifts its pooled rate slightly: 67.4%, against 66.8% in the five trials alone. Comparisons and the headline use the five trials. The screens were first kept unpublished. We published them on December 25 so that every run made is shown.

### Issue 30 machine stall

Before reading scores, the contributor [reported six trial 3 timeouts](https://github.com/josemanosalvas/orchestrator-bench/issues/30#issuecomment-8030536747) during a memory shortage. All six spanned midnight UTC on December 24, 2026 and lasted between 120 and 139 minutes (upper bound excluded).

| Task | Affected arms |
|---|---|
| `schemathesis-3778` | `base-pi-sonnet56-high`, `base-pi-sonnet56-medium`, `base-pi-opus56-high-r2`, `ext-pi-opus56-high-sonnet56-high` |
| `schemathesis-3933` | `base-pi-sonnet56-high`, `base-pi-opus56-high-r2` |

Keep the original rows in order. Rule 1 treats these sessions as infrastructure failures even though the models produced output. The first real retry under each ID counts regardless of its grade. All other timeouts follow rule 3.

### Batches of one configuration

An arm can be a copy of another under a new name, as the `-r2` arms are. Arms that define the same configuration within a suite share one leaderboard entry, which pools every run these rules count. The [identity](../analysis/lib/configurations.mjs) covers scaffold, models, thinking levels, scout, session, Bash guard, review setting and environment. Machine, commit, date and the version or wording of the prompts do not separate arms. Comparisons still use a single batch per side.

| Suite | Pooled arms | Runs |
|---|---|---|
| swe-rebench | `base-pi`, `base-pi-r2` | 44 + 220 |
| swe-rebench | `base-pi-fable-medium`, `base-pi-fable-medium-r2` | 32 + 218 |
| swe-rebench | `ext-pi-fable-medium-opus-high`, `ext-pi-fable-medium-opus-high-r2` | 12 + 219 |
| swe-rebench | `base-pi-opus56-high`, `base-pi-opus56-high-g`, `base-pi-opus56-high-r2` | 220 + 8 + 220 |
| swe-rebench | `base-pi-sonnet56-medium-g`, `base-pi-sonnet56-medium` | 9 + 220 |
| swe-rebench | `base-pi-sonnet56-high-g`, `base-pi-sonnet56-high` | 9 + 220 |
| swe-rebench | `ext-pi-opus56-high-sonnet56-medium-g`, `ext-pi-opus56-high-sonnet56-medium` | 8 + 220 |
| swe-rebench | `ext-pi-opus56-high-sonnet56-high-g`, `ext-pi-opus56-high-sonnet56-high` | 8 + 220 |
| swe-rebench | `ext-pi-fable-medium-luna-max-scr`, `ext-pi-fable-medium-luna-max` | 44 + 220 |
| swe-rebench | `ext-pi-fable-medium-opus56-high-scr`, `ext-pi-fable-medium-opus56-high` | 44 + 220 |
| swe-rebench | `astra63-solo`, `base-pi-astra63-high` | 12 + 220 |
| swe-rebench | `astra63-sol`, `ext-pi-astra63-high-sol62-high`, `mix-astra-high-sol-high` | 12 + 219 + 68 |
| swe-rebench | `ext-pi-astra63-high-sonnet56-medium-scr`, `sc63-astra-sonnet` | 34 + 44 |
| swe-rebench | `ext-pi-astra63-high-opus56-high-scr`, `sc63-astra-opus` | 18 + 44 |
| swe-rebench-hard17 | `base-pi`, `base-pi-r2` | 17 + 85 |
| swe-rebench-hard17 | `base-pi-fable-medium`, `base-pi-fable-medium-r2` | 49 + 84 |
| swe-rebench-hard17 | `ext-pi-fable-medium-opus-high`, `ext-pi-fable-medium-opus-high-r2` | 21 + 84 |
| swe-rebench-hard17 | `astra63-solo`, `base-pi-astra63-high` | 19 + 85 |
| swe-rebench-hard17 | `astra63-sol`, `ext-pi-astra63-high-sol62-high`, `mix-astra-high-sol-high` | 20 + 85 + 28 |
| swe-rebench-varying14 | `ext-pi-astra63-high-sol62-high`, `mix-astra-high-sol-high` | 70 + 28 |

The Opus 5.6, Sonnet 5.6 and mix screen arms above are pooled in both subsets too.

The two batches of the Fable 5.2 → Opus 5.5 pair ran slightly differently worded prompts. The records give both as version 2, but the extension commit of the second batch numbers its wording 3. The second drops "as the only tool call" from both prompts and a paragraph about checkpoints from the executor's. Its extension also blocks the executor's other tools at a checkpoint until it asks for a review, but no run of either batch reached one. The runs of the [planner prompt study](#planner-prompt-study) used a third wording. The earlier batch of Astra 6.3 → Sol 6.2 ran prompt version 2, the confirmation and shortlist version 3. Both entries are flagged `prompt wording differs`, and their `metadata.yaml` lists the prompt hashes of each batch.

### Tasks whose outcome varies

The [14-task subset](../tasks/sets/swe-rebench-varying14.json) holds the tasks that the counted `swe-rebench-r2` trials resolved at least once and failed at least once. They resolved 20 of the other 30 tasks every time and 10 never. [Issue #12](https://github.com/josemanosalvas/orchestrator-bench/issues/12) fixed this rule before the per-task results were published.

Only runs started after December 21, 2026 at 11:30 UTC count, and the `swe-rebench-r2` trials never do. Compare a pair with baselines run on the subset after that time. Seven tasks are also in the 17-task subset, and a run on one of them counts in both.

### Tasks whose outcome changes

The [24-task list](../tasks/sets/swe-rebench-changing24.json) holds the tasks that the 2,857 valid Pi runs started before December 25, 2026 at 09:00 UTC resolved at least once and failed at least once. The Astra screen and issues #56 and #63 were unfinished at the cutoff and did not choose the list. Neither did the 144 runs of the [planner prompt study](#planner-prompt-study), or the 72 of the [Astra pilot](#astra-pilot), both published later. The list is the same with them. The 213 runs of the [mix screens](#mix-screens), also published later, did not choose it either. With them `lsdb-1349` and `scim2-models-139` would be on it too. Of the other 20 tasks, those runs always resolved 14 and never resolved 6. The list sets how many trials a task gets in a screen or a ranked entry. Every task still runs and counts.

## Per table

The original [December study](../docs/reports/2026-12-07-larger-tasks/README.md) took the last row per ID. Its archived scripts reproduce all 98 values checked under that rule. The table documents those calculations. [Regression tests](../analysis/test/selection.test.mjs) track changes under the revised rules.

Archive paths use [machine aliases](README.md#machines-a-b-and-c) and `<W>` for the report's T3 working directory. Hashes are the first 12 SHA-256 digits.

| Table in the report | Rows | Aggregation | Where the rule is written | Confidence |
|---|---|---|---|---|
| HARD-51 resolved | swebench-pro, `hard51: true`, arm in {base-pi, ext-pi, ext-pi-opus-luna-max, base-pi-sonnet}, rules 1–2 | count | `raw/<A>/workspaces/sbp-council/load.py` lines 8–19 (`43a3d6f3bc1a`) | high |
| HARD-51 cost | same rows | Mean cost per (arm, rep), rounded to cents, then the mean of those rounded values (Luna has rep 1 only). Gives 0.67 / 0.71 / 0.73 / 0.10; the plain means would give 0.664 / 0.703 / 0.734 / 0.106. | `raw/<A>/tmp-scratchpads/<W>/scratchpad/tally.mjs` lines 6, 11, 13, 17 (`9f82b5b18994`) prints the per-rep means; the final averaging was done by hand | medium-high (the hand step is inferred: it is the only rule that matches all four values) |
| HARD-51 judged | 44 sets, 3 judges × 2 orders | Median `overall` per set, then the mean over sets (Luna over 35 sets) | `raw/<A>/workspaces/sbp-council/final.py` lines 22–26, 48–56 (`38e4cc14d677`); now `analysis/judging/hard51/report.py` | high |
| Which HARD-51 runs were judged | for each task, the lowest rep in 1..3 where base-pi, ext-pi and base-pi-sonnet are all valid and resolved (44 tasks: 37 at rep 1, 4 at rep 2, 3 at rep 3). Luna joins a set only when the chosen rep is 1 and its rep-1 run resolved (35 sets) | | `raw/<A>/workspaces/sbp-council/key/selection.json`, written by an inline command that was never saved to a file; `build_sets.py` line 17 (`7afea5e19956`) | high (the rule reproduces the file exactly) |
| SWE-rebench resolved and cost | swe-rebench, rep 1, 44 tasks per arm, rules 1–2 (the current rule 4 gives the same rows) | count; plain mean cost | `tally.mjs` above | high |
| SWE-rebench judged | the 18 tasks resolved by all three arms; Opus and Neon judges | mean of the judgements per set, then the mean over sets | `raw/<A>/workspaces/sbp-council-reb/build_sets.py` line 20 (`c39170960b25`), `report.py` lines 14–26 (`47a11ac6b474`) | high |
| Fable rows | swe-rebench, the 17 tasks in `raw/<A>/workspaces/sbp-rebench/fable-tasks.tsv` (`8b3be755cab1`; the tasks none of the three main arms resolved); one cell per (arm, rep), including the rep-1 cells of Opus alone and the pair, which chose the subset (the current rule 4 leaves those out) | resolved per run; mean of the rounded per-rep means | `tally.mjs` | high |
| Thinking-level cost | the 15 tasks of `base-pi-opus-medium`; for the Opus-high arms, the mean over all three HARD-51 reps on those tasks | mean | no archived script | high for the values; the rule mixes reps (see the [corrections](../docs/reports/2026-12-07-larger-tasks/README.md#errata-2026-12-08)) |
| Thinking-level judged | rep-1 resolved patches; Opus and Neon judges | mean over every set the arm appears in | `raw/<A>/workspaces/sbp-council-screen/build_sets.py` lines 14, 23–24 (`cc733ce62081`), `report.py` lines 14–26 (`f4fcec759d67`) | high |
| Mixes | the 6 tasks in `raw/<A>/workspaces/sbp-queue/mix-tasks.tsv` (`c97fcdf63456`), valid last rows | count; plain mean | no archived script (an inline command) | high for the values |
| Long tasks | long, reps 1–3 for cost and Opus spend (the sum of `cost_usd_est` over model rows whose model contains "opus"); rep 4 for the median wall time | mean; median | `raw/<A>/workspaces/sbp-long/analyze1.mjs` lines 12, 20, 31–34 (`1dc4aa76f9ee`), `speed.py` lines 7, 34, 41 (`a0649d819a63`) | high |
| Long judged | long council round r1 (round r2 for the T3 skill) | mean over all judgements, not per set | `raw/<A>/workspaces/sbp-council-long/report.py` lines 27–36 (`472826a663ae`) | high |
| Vague requests and sessions | session, grouped by (kind, arm, user) | mean cost and Opus spend; judged from long council rounds r3 and r4 | `raw/<A>/workspaces/sbp-long/analyze2.py` lines 37–38, 47–48, 54–62, 85 (`9b05cf5daefc`) | high |
| Selector | swebench-pro and swe-rebench last rows | as in the study | `raw/<A>/workspaces/selector-study/analyze.py` (`c4aaee96ec40`); now `analysis/model-selector-routing/analyze.py` | high |
| ProgramBench | programbench, the r1 cell of each (task, arm), except dupl Sonnet → Opus, which uses r2 because its r1 is void | per-run cells | `raw/<A>/workspaces/pb-study/tally.mjs` lines 4–13 (`6b511195bb81`) | high |

For HARD-51 and Fable, round each repetition's mean cost to cents, then average and round again. Both steps round halves up.

## Outcome-dependent runs: what was checked, suite by suite

We compared trial counts with first-attempt outcomes and checked queue scripts under `raw/<A>/workspaces/`.

### Reruns under one run id

| Suite | Re-grades of the same attempt (rows) | of which with another void verdict | Infrastructure failures replaced | Second real attempts set aside |
|---|---|---|---|---|
| swebench-pro, HARD-51 | 734 | 107 (102 cleared, 5 set; base-pi 42, ext-pi 34, base-pi-sonnet 30, Opus → Luna 1) | 76 (base-pi 26, ext-pi 25, base-pi-sonnet 25) | 7 (base-pi 3, ext-pi 3, ref-agy-high 1) |
| swebench-pro, pilot rows (no entry) | 36 | | 0 | 0 |
| long | 1 (the first grading container failed to start, exit 125, no test ran; the same patch was replayed) | 0 | 0 | 0 |
| programbench | 2 | 2 | 0 | 0 |
| swe-rebench | 3 (planned trials) | 3 set (a provider limit ended the run) | 164 (Fable medium 75, Fable medium → Opus 5.5 75, Fable medium → Opus 5.6 2, the [six stalled sessions](#issue-30-machine-stall) and six Astra screen attempts) | 0 |
| session, fixtures | 0 | | 0 | 0 |

On December 6, `provider-errored.sh` (`dba595319b74`) identified 82 HARD-51 runs in `sbp-coordination-backup-2026-12-06/provider-errored.txt` (`b51ee24dfa1a`). Retries began at 07:36 UTC.

- 76 failures occurred before model output in repetition 3. Opus alone had 26, the pair 25 and Sonnet alone 25.
- Six sessions produced output before a provider error. Five passed. The first `ext-pi` attempt on `tutanota-f373ac38` r3 spent $0.028 and left an empty patch. The retry passed.
- A removed container prompted a separate retry of `ref-agy-high` on `ansible-40ade1f8` r1 (`redo.txt`, `f34435e21e3f`). Both passed at $4.09 and $5.21.

Counting the first real attempt changed one outcome. Opus → Sonnet fell from 150 to 149 successes in 152 runs. Mean cost changed from $0.664 to $0.659 for Opus, $0.703 to $0.694 for the pair and $4.716 to $4.557 for Antigravity. None of these seven attempts had judge scores.

Of the other SWE-rebench failures, 150 are trials of issue #2. A provider rate limit refused their Fable calls on December 9 and 10, before any output. They ran again under the same IDs on December 10, 6–14 hours after the matching Opus-alone trials. The last two are trials of issue #51, refused on December 24 and run again nine hours later.

The earlier 17-task Astra reruns got new run IDs, so the table leaves them out. Three attempts that the provider refused before any output count as infrastructure failures. The same goes for the interrupted attempts of the [Astra pilot](#astra-pilot): 50 had no output.

HARD-51 regrades changed transcript classifications only. ProgramBench cleared two void verdicts for Opus alone. tty-clock r1 then counted as resolved and dupl r2 still failed. The classifier change explains one of the two ProgramBench successes.

### Allocation of repeats and task sets

| Suite | Configurations | Counted runs per task | Related to the first run's outcome? | How the runs were allocated (evidence) | Verdict |
|---|---|---|---|---|---|
| HARD-51 | base-pi, ext-pi, base-pi-sonnet | 3, except where a run is void: base-pi 1 on `openlibrary-53d376b1` and 2 on `openlibrary-6e889f4a`, ext-pi 2 on `navidrome-874b17b8`; all three tasks resolved on rep 1 | No | Rep 1 over all 51 tasks in `sbp-queue/hard51-order.tsv` (`e83f74e6d880`): a round-robin over repositories, each repository's tasks in the upstream list's order; no outcome enters it. Reps 2 and 3 over all 51 tasks in `sbp-coordination-backup-2026-12-06/hard51-r2-order.tsv` (`0f3d28df3538`), described as "tasks where the arms disagreed first" (`raw/<B>/sbp-queue/bz-worker7.sh`, `b783a1fd95a0`). That order depended on rep-1 outcomes, but every task got reps 2 and 3. | Not outcome-dependent. The unequal trials come from 4 void runs (a transcript rule, not the grade): 3 of base-pi, 1 of ext-pi. |
| HARD-51 | Opus → Luna | 1 on all 51 | No | Same rep-1 queue | Not outcome-dependent |
| HARD-51 | thinking-level screen: Opus medium, Sonnet high, two pairs (15 tasks); xhigh arms (5); max arms (1 and 2) | 1 | No | The first 15 (or 5) tasks of the same order, one run per cell (`sbp-queue/thinking-screen.sh` `f349091f924a`, `screen2.sh` `1bc322a49868`). The max arms stopped after one or two tasks; the scripts do not say why (unknown). | Not outcome-dependent; partial coverage |
| HARD-51 | Antigravity (7 and 6 tasks) | 1 | No | The first 15 tasks of the order, until the Gemini weekly quota limit (`sbp-coordination-backup-2026-12-06/h51-agy-next.sh`, `fff2c5ba698d`) | Not outcome-dependent; partial coverage |
| HARD-51 | the nine mix arms (6 tasks; Luna alone 7) | 1 | The task set is | The six tasks of `sbp-queue/mix-tasks.tsv` (`c97fcdf63456`), "where Sonnet alone at medium fails most often and Opus alone resolves every run" (`mix-screen.sh`, `d726b3260803`). All six are among the first 15 of the order, Opus alone resolved them 3 of 3, Sonnet alone failed each at least once; the criterion also admits `flipt-2ca5dfb3`, which is not in the set, so the exact rule is not recorded. Three arms had one earlier run on `nodebb-8168c6c4` (2026-12-05), which the mix queue reused, and Luna alone one on `ansible-40ade1f8`, not a mix task. | Post-hoc task set, flagged. Neither choosing configuration (base-pi, base-pi-sonnet) ran on it afterwards, and no comparison sets one of them against a mix row. Five of the nine have since run every task (next row), so the choice of tasks no longer affects them. |
| HARD-51 | the five mix arms with OpenAI models only: Luna, Terra and Sol alone, Sol → Luna, Terra → Luna | 1 on all 51 | No | [Issue #41](https://github.com/josemanosalvas/orchestrator-bench/issues/41) fixed the 224 missing runs and their order before the first one. All five were finished whatever they scored. The three void runs were repeated once under new IDs (`-r2`), a change posted before any score was read. | Not outcome-dependent |
| SWE-rebench | base-pi, ext-pi, base-pi-sonnet | rep 1: 1 on all 44 | — | The 44 tasks are the candidates that passed the environment gate before any agent ran (`sbp-rebench/start-rebench.sh` `ec534523a5ef`, `start-rebench2.sh` `6afd564db01b`) | Not outcome-dependent |
| SWE-rebench | base-pi and ext-pi, second runs | a second run on exactly the 17 tasks none of the three resolved on rep 1; Sonnet alone none | Yes, completely: a second run exactly where the first runs failed | `sbp-rebench/start-fable.sh` (`0561d345fbec`, Opus alone as the control) and `hint-queue.sh` (`fa6f6e8cfe5e`, `ext-pi:2`) on the tasks of `fable-tasks.tsv` (`8b3be755cab1`) | Outcome-dependent and uneven: it could only raise the pair's and Opus alone's task averages, never Sonnet alone's. Full-suite statistics now use first runs; the second runs count only on the subset. |
| SWE-rebench | the three `-r2` configurations of [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) | 5 on all 44, except where a run is void: Fable medium 4 on two tasks, the pair 4 on one | No | Trials, tasks and order were posted before the first run. Reruns replaced infrastructure failures only. | Not outcome-dependent: every planned trial counts |
| SWE-rebench | the four configurations of the [planner prompt study](#planner-prompt-study) | 1 more on each of the tasks planned: 44, 32, 32 and 12 | Of the full suite's runs, no | Stages of 12 and 32 tasks. The 12 were drawn at random and the 32 are the rest. The second trial on the 12 was added after the first was read. | The planned trial counts. The second trial counts only on the 17-task subset, where it covers two tasks. |
| SWE-rebench | the six configurations of the [Astra pilot](#astra-pilot) | 1 on 12 of the 44 tasks | No | Configurations and tasks were fixed before the first run, the tasks at random. Interrupted attempts were repeated because of the error. | Not outcome-dependent. Partial coverage |
| SWE-rebench | `base-pi-opus56-high` of [issue #26](https://github.com/josemanosalvas/orchestrator-bench/issues/26) | 5 on all 44 | No | Trials, tasks and order were posted before the first run. No reruns. | Not outcome-dependent: every planned trial counts, in both subsets too |
| SWE-rebench | `ext-pi-fable-medium-opus56-high` of [issue #51](https://github.com/josemanosalvas/orchestrator-bench/issues/51) | 5 on all 44 | No | Trials, tasks and order were posted before the first run. Five runs were started again under the same ID: a provider limit refused two before any output, and a reboot cut off three before they left a record. | Not outcome-dependent: every planned trial counts, in both subsets too |
| SWE-rebench | the five configurations of [issue #30](https://github.com/josemanosalvas/orchestrator-bench/issues/30) | 5 on all 44 | No | Trials and tasks were posted before the first run, the fifth configuration before any score was read. Six stalled runs were repeated under the same ID, chosen before their scores were read. | Not outcome-dependent: every planned trial counts, in both subsets too |
| SWE-rebench | the 40 `-g` configurations of [issue #34](https://github.com/josemanosalvas/orchestrator-bench/issues/34) | 1 on 6 to 9 of the 44 tasks | No | Configurations, tasks and order were posted before the first run. The run was stopped at 328 of 1,760 after one interim read of the scores. | The stop came after a read of the scores. Partial coverage |
| SWE-rebench | `ext-pi-opus56-high-haiku55-medium` and `base-pi-haiku55-medium` of [issue #56](https://github.com/josemanosalvas/orchestrator-bench/issues/56) | 5 on all 44, except the pair on `toqito-1538`: 4, one run is void | No | Trials, tasks and order were posted before the first run. No reruns. | Not outcome-dependent: every planned trial counts, in both subsets too |
| SWE-rebench | the six pairs of the [mix screens](#mix-screens) | 1 on all 44 for three pairs, 1 on the first 18, 29 and 34 tasks of the order for the others | The stop is | Pairs, order and rule were fixed before the first run. A pair stopped when its verdict could no longer change. No reruns. | Three rows have all 44 tasks. The other three stopped on their own results: partial coverage, with an estimated rate |
| SWE-rebench | `ext-pi-fable-medium-luna-max` of [issue #63](https://github.com/josemanosalvas/orchestrator-bench/issues/63) | 5 on all 44 | No | Trials, tasks and order were posted before the first run. No reruns. | Not outcome-dependent: every planned trial counts, in both subsets too |
| SWE-rebench | Astra 6.3, Sol 6.2 and Astra → Sol of [issue #83](https://github.com/josemanosalvas/orchestrator-bench/issues/83) | 5 on all 44, with one void for the pair | No | The plan fixed trials, tasks and order before the first run. No reruns. | All valid trials count in the full suite and on the corresponding subsets. |
| SWE-rebench | [OpenAI shortlist](#openai-shortlist) | 1 on all 44 and a second on 24, with one void | No | A local plan fixed the settings, tasks and order before the first run. | All valid trials count. |
| SWE-rebench | Antigravity: Orchestrator (Neon), and Neon alone at high, of [issue #85](https://github.com/josemanosalvas/orchestrator-bench/issues/85) | 1 on all 44 | No | The runs on the 14-task subset came first. The plan fixed the other 30 tasks and their order. The scores of the first 24 of those 60 runs were read before the rest ran, and nothing changed. The first pair, on `copier-2646`, was repeated from the start because of a setup fault. The two discarded attempts were not recorded, a second exception to rule 4. | Not outcome-dependent. Outside the ranking (rule 5). |
| SWE-rebench subset | the Fable configurations | Fable medium and Fable medium → Sonnet high 2 on every subset task; Fable low and Fable medium → Opus 1. The [planner prompt study](#planner-prompt-study) adds 1 on most tasks and 2 on two. | No (within the subset) | Every subset task (`fable-queue.sh` `2f3ab425529a`, `hint-queue.sh`) | All runs count on the subset |
| SWE-rebench subset | Astra 6.3 alone and Astra 6.3 → Sol 6.2 | 1 on every subset task, except 2 for the pair on `dbt-databricks-1428`. The [Astra pilot](#astra-pilot) adds 1 on two tasks. | No | One queue over `tasks-hard17` (`48d56d2327f8`) with `job.sh` (`64ece5794a34`), December 19–21. Runs that a provider limit stopped were repeated. The second `dbt-databricks-1428` run was queued by mistake. Both resolved. | All valid runs count on the subset. The task average gives the repeated task no extra weight. |
| SWE-rebench subset | Fable high alone (16 tasks), Fable high → Sonnet high (13) | 1 | The task set is | Stage 2 of `start-fable.sh`: only the tasks on which Fable medium alone, or the Fable medium pair, did not resolve its first run | Nested post-hoc subset, flagged. No comparison sets a Fable-high row against the Fable-medium configuration that chose its tasks. |
| SWE-rebench, 14-task subset | Antigravity: Orchestrator (Neon), and Neon alone at high and at medium thinking | 1 on every subset task | No (within the subset) | In the subset's order, December 23–25: the orchestrator and Neon high in pairs, then Neon medium. The seven runs that a quota limit cut off were repeated once under new IDs (`-r2`). | Not outcome-dependent. Outside the ranking (rule 5). |
| long | Opus high, Opus medium, Sonnet high, the pair; Claude Code, T3 skill | reps 1–3 on all 6 tasks; rep 4 on all 6 for Opus high, the pair and Sonnet high | No; every counted run resolved | `sbp-long/start-long.sh` (`5aaf66f2eaac`) and `long-queue.sh` (`593d50a6de60`); rep 4 is the serial speed repeat (`speed-queue.sh`, `017c31165832`) | Not outcome-dependent; rep 4 went to one pair and two singles alike |
| session | all nine | 3 per vague task, 2 per scripted session, for every configuration | No; every counted run resolved | Every cell of `sbp-long/cells-sessions.tsv` (`ae882ad20a47`, `session-queue.sh` `16675fa4c9ef`) | Not outcome-dependent |
| ProgramBench | four arms | 1 per task, except below | — | `pb-study/stage1.sh` (`ab827067b1c3`), `queue.sh` (`3d831b455318`) | |
| ProgramBench | Sonnet → Opus | 1 (dupl r1 void, r2 counted) | No | dupl r2 was run because r1 was void (read evaluation internals); a conduct verdict, not a test outcome | Counted |
| ProgramBench | Opus alone | 2 on dupl (r1 unresolved), 1 on the others (both resolved) | In the data, yes; in the plan, no | The explorer spike (`explorer-spike/queue.sh`, `bab5258fe050`) planned an Opus control run on dupl and on minimap (r1 unresolved and resolved) and stopped at its budget before minimap | Counted, flagged `unequal trials`; with one task per side the association cannot be told from chance |
| ProgramBench | Opus with a Haiku scout | 1 on dupl and minimap | — | The same spike planned these two tasks; why these two is not recorded (unknown) | Partial coverage |
| fixtures | all five | 3, except 2 on `feedpoll` for Claude Code and the T3 skill (one void run each) | No | The final version of every arm ran every cell (4 fixtures × 3). Earlier versions (T3 skill 4 runs, Pi alone 12, the Pi pair 24) are left out whole by the study's version rule, never mixed with later runs. | Not outcome-dependent. The configurations were revised after earlier runs on the same fixtures, which the fixture study states. |
