# Selection rule: which records the reports count

This file describes the rule that turned the records in this directory into the numbers in `docs/reports/2026-12-07-larger-tasks/README.md`. It is not applied to the files here: every published file still contains all of its rows. The rule was reconstructed from the analysis scripts kept in the private archive. All 98 checked values reproduce with it.

The rule is implemented once, in [`analysis/lib/selection.mjs`](../analysis/lib/selection.mjs), and the leaderboard ([`docs/leaderboard.md`](../docs/leaderboard.md)) uses it. `analysis/test/selection.test.mjs` pins the report's headline counts to what that code derives from these records. The fixture study of 2026-11-29 keeps its own rule (superseded skill, environment and prompt versions left out; a run that read evaluation internals is void), which the same module applies to `fixtures/2026-11-29/`.

Archive paths are written `raw/<A>/...`, where `<A>` stands for machine A (see README.md). `<W>` stands for the archived scratch directory of the T3 thread that wrote the report. Each cited file is also identified by the first 12 hex characters of its sha256.

## Rules shared by every table

1. **The last row per `run_id` wins.** Earlier rows never count. In swebench-pro, the last row is also always the latest `graded_at`. In the published files, the last row is the one with `provenance.occurrence == provenance.occurrences`.
2. **Void runs are dropped.** A void run is one whose `void` is non-null. In swebench-pro, 4 run ids have a void last row:
   - base-pi `openlibrary-53d376b1` r2 and r3
   - base-pi `openlibrary-6e889f4a` r2
   - ext-pi `navidrome-874b17b8` r2

   In programbench, the dupl Sonnet → Opus r1 run is void on its last row.
3. **Failed runs are kept and graded like any other run.** Timeouts (`runner.exit: "timeout"`: 6 in swebench-pro, 2 in swe-rebench) and empty patches (`replay.apply: "empty"`: 1 in swebench-pro, 1 in swe-rebench) are counted. An empty patch never resolves. A timed-out run is graded on the patch it left: all 6 swebench-pro timeouts and 1 of the 2 swe-rebench timeouts resolved, and the report's counts include them (forcing them unresolved would give Opus alone 144 of 150 on HARD-51 and 26 of 44 on SWE-rebench).
4. **Nothing else is filtered.** There is no filter on `base_dirty`, `versions.repo.commit`, `versions.repo.dirty`, the Pi version, or the number of repeats. HARD-51 has reps 1 to 3.

## Per table

| Table in the report | Rows | Aggregation | Where the rule is written | Confidence |
|---|---|---|---|---|
| HARD-51 resolved | swebench-pro, `hard51: true`, arm in {base-pi, ext-pi, ext-pi-opus-luna-max, base-pi-sonnet}, rules 1–2 | count | `raw/<A>/workspaces/sbp-council/load.py` lines 8–19 (`43a3d6f3bc1a`) | high |
| HARD-51 cost | same rows | Mean cost per (arm, rep), rounded to cents, then the mean of those rounded values (Luna has rep 1 only). Gives 0.67 / 0.71 / 0.73 / 0.10; the plain means would give 0.664 / 0.703 / 0.734 / 0.106. | `raw/<A>/tmp-scratchpads/<W>/scratchpad/tally.mjs` lines 6, 11, 13, 17 (`9f82b5b18994`) prints the per-rep means; the final averaging was done by hand | medium-high (the hand step is inferred: it is the only rule that matches all four values) |
| HARD-51 judged | 44 sets, 3 judges × 2 orders | Median `overall` per set, then the mean over sets (Luna over 35 sets) | `raw/<A>/workspaces/sbp-council/final.py` lines 22–26, 48–56 (`38e4cc14d677`); now `analysis/judging/hard51/final.py` | high |
| Which HARD-51 runs were judged | for each task, the lowest rep in 1..3 where base-pi, ext-pi and base-pi-sonnet are all valid and resolved (44 tasks: 37 at rep 1, 4 at rep 2, 3 at rep 3). Luna joins a set only when the chosen rep is 1 and its rep-1 run resolved (35 sets) | | `raw/<A>/workspaces/sbp-council/key/selection.json`, written by an inline command that was never saved to a file; `build_sets.py` line 17 (`7afea5e19956`) | high (the rule reproduces the file exactly) |
| SWE-rebench resolved and cost | swe-rebench, rep 1, 44 tasks per arm, rules 1–2 | count; plain mean cost | `tally.mjs` above | high |
| SWE-rebench judged | the 18 tasks resolved by all three arms; Opus and Neon judges | mean of the judgements per set, then the mean over sets | `raw/<A>/workspaces/sbp-council-reb/build_sets.py` line 20 (`c39170960b25`), `report.py` lines 14–26 (`47a11ac6b474`) | high |
| Fable rows | swe-rebench, the 17 tasks in `raw/<A>/workspaces/sbp-rebench/fable-tasks.tsv` (`8b3be755cab1`; the tasks none of the three main arms resolved); one cell per (arm, rep) | resolved per run; mean of the rounded per-rep means | `tally.mjs` | high |
| Thinking-level cost | the 15 tasks of `base-pi-opus-medium`; for the Opus-high arms, the mean over all three HARD-51 reps on those tasks | mean | no archived script | high for the values; the rule mixes reps (see below) |
| Thinking-level judged | rep-1 resolved patches; Opus and Neon judges | mean over every set the arm appears in | `raw/<A>/workspaces/sbp-council-screen/build_sets.py` lines 14, 23–24 (`cc733ce62081`), `report.py` lines 14–26 (`f4fcec759d67`) | high |
| Mixes | the 6 tasks in `raw/<A>/workspaces/sbp-queue/mix-tasks.tsv` (`c97fcdf63456`), valid last rows | count; plain mean | no archived script (an inline command) | high for the values |
| Long tasks | long, reps 1–3 for cost and Opus spend (the sum of `cost_usd_est` over model rows whose model contains "opus"); rep 4 for the median wall time | mean; median | `raw/<A>/workspaces/sbp-long/analyze1.mjs` lines 12, 20, 31–34 (`1dc4aa76f9ee`), `speed.py` lines 7, 34, 41 (`a0649d819a63`) | high |
| Long judged | long council round r1 (round r2 for the T3 skill) | mean over all judgements, not per set | `raw/<A>/workspaces/sbp-council-long/report.py` lines 27–36 (`472826a663ae`) | high |
| Vague requests and sessions | session, grouped by (kind, arm, user) | mean cost and Opus spend; judged from long council rounds r3 and r4 | `raw/<A>/workspaces/sbp-long/analyze2.py` lines 37–38, 47–48, 54–62, 85 (`9b05cf5daefc`) | high |
| Selector | swebench-pro and swe-rebench last rows | as in the study | `raw/<A>/workspaces/selector-study/analyze.py` (`c4aaee96ec40`); now `studies/model-selector-routing/analyze.py` | high |
| ProgramBench | programbench, the r1 cell of each (task, arm), except dupl Sonnet → Opus, which uses r2 because its r1 is void | per-run cells | `raw/<A>/workspaces/pb-study/tally.mjs` lines 4–13 (`6b511195bb81`) | high |

Any implementation of the HARD-51 and Fable cost rule needs exactly this computation:

```python
per_rep = [round_half_up(mean(cost of valid last rows with this rep), 2) for each rep]
cost = round_half_up(mean(per_rep), 2)
```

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
