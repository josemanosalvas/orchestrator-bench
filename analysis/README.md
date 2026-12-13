# Analysis

Code that turns the published records into numbers.

| Path | What it does |
|---|---|
| [`lib/selection.mjs`](lib/selection.mjs) | The selection rule of [records/SELECTION.md](../records/SELECTION.md): which rows count and what a counted run's outcome is. The only implementation of it. |
| [`lib/configurations.mjs`](lib/configurations.mjs) | A configuration (scaffold, mode, planner and executor with thinking levels) from the arm definitions, checked against the records. |
| [`lib/stats.mjs`](lib/stats.mjs) | The statistics defined below. |
| [`lib/judged.mjs`](lib/judged.mjs) | Judged quality from `records/judging/`. |
| [`lib/leaderboard.mjs`](lib/leaderboard.mjs), [`scripts/build-leaderboard.mjs`](scripts/build-leaderboard.mjs) | Build `experiments/`, [docs/leaderboard.md](../docs/leaderboard.md) and the results block of the [root README](../README.md) (the text between its two `leaderboard` comments; the rest of the README is written by hand). |
| [`lib/site.mjs`](lib/site.mjs), [`scripts/build-site.mjs`](scripts/build-site.mjs), [`site/`](site/) | Build the results page, [`site/index.html`](../site/index.html): the leaderboard's numbers as tables and charts, in one self-contained file. |
| [`judging/`](judging/README.md) | The blind-judge councils that produced `records/judging/`. |

`npm run build:leaderboard` regenerates every entry under `experiments/`, `experiments/leaderboard.json`, `docs/leaderboard.md` and the results block of `README.md` from `records/`; `npm run check:leaderboard` writes nothing and fails on any difference. `analysis/test/leaderboard.test.mjs` runs the same comparison in `npm test`, and `analysis/test/selection.test.mjs` pins the 2026-12-07 report's headline counts to what the selection code derives.

`npm run build:site` writes `site/index.html` from the same model and the three sources in `analysis/site/` (`page.html`, `page.css`, `page.js`); `npm run check:site` writes nothing and fails on any difference, and `analysis/test/site.test.mjs` runs the same comparison in `npm test`. `analysis/test/site-page.test.mjs` loads the page's script in `node:vm` and checks the part of it that touches no DOM: the scales, the coordinates of every figure for every suite and selection, and the sentences of the findings. The page computes no statistic: its data is `experiments/leaderboard.json` plus, for each configuration, the counted and resolved trials of each task, the share of estimated cost by role, the wall clock and the text of each flag. It loads nothing from the network, so it can be opened from disk or served as a static file.

## Statistics

Every number in the leaderboard is computed here, from counted runs only (the first real attempt of each run id at its last grade, void runs dropped, outcome-dependent runs set aside; see [records/SELECTION.md](../records/SELECTION.md)). Each suite's section in `docs/leaderboard.md`, its `set_aside` field in `leaderboard.json` and each entry's `set_aside` list how many rows were set aside and why.

**Units.** A *run* is one agent session on one task. A *task* is an upstream instance (or a fixture). *Trials per task* is the number of counted runs of a configuration on a task; the minimum, median and maximum are reported. Each run is one attempt (pass@1); repeated runs are counted as trials, never best-of-k. A repeat only counts as a trial if the decision to make it did not depend on outcomes the same statistic includes (below).

**Outcome-dependent runs.** A run may not count toward a statistic if the decision to make it, or the choice of the task set it is evaluated on, depended on outcomes that the same statistic includes. `selection.mjs` applies this per suite: on SWE-rebench, where second runs were made only on the 17 tasks none of the three 44-task configurations resolved first, full-suite statistics use each configuration's first run per task (`firstRunOnly`), except the trials of a planned run, whose trials per task were posted before any of its runs (`PLANNED_RUNS`), which all count; the 17-task subset is its own section (`swe-rebench-hard17`), not ranked, counting only runs started after the subset was chosen and none of the runs that chose it. A subset chosen from outcomes whose choosing configurations did not run on it again (the six tasks of the HARD-51 mixed-model screen, and Fable high's tasks inside the 17) keeps its rows but is flagged `post-hoc task set`, and no comparison sets a choosing configuration against a row on it. A later real attempt under the same run id (`rerun-after-attempt`) is set aside on the same ground. [records/SELECTION.md](../records/SELECTION.md#outcome-dependent-runs-what-was-checked-suite-by-suite) gives the evidence for every suite.

**Configuration.** Arm definitions are read the way each suite's runner read them (`harness/config/arms.json` plus the suite's arms file). Pi thinking levels come from the arm or the shared `pi` defaults, T3 levels from the arm's T3 target. The records' observed models and levels (Pi loop segments, usage rows) are compared with the definition, and any difference is reported as a mismatch. A field no definition states is listed under `inferred` with its source. In the session suite, the session kind and the scripted user are part of the configuration.

**Resolved rate.**
- *Over runs*: resolved runs divided by counted runs, the figure the reports give.
- *Over tasks*: the mean over tasks of each task's resolved share. It weights tasks equally, and it differs from the run rate when tasks have different numbers of runs (flagged `unequal trials`). Ranked rows are ranked by it.
- *95% interval*: Wilson when every task has exactly one run; otherwise a percentile bootstrap that resamples tasks with replacement, so that the trials of one task stay together. If every run resolved, or none did, the bootstrap has no spread and the interval is Wilson over tasks (one observation per task).
- *Bootstrap*: 10,000 resamples, a fixed seed (20261208, combined with an FNV-1a hash of a label naming the quantity, so adding a quantity changes no other), percentile limits at 2.5% and 97.5%.

**Cost.** *Mean cost per run* (entries, ranked and partial tables) is the plain mean of `usage.cost_usd_est` over counted runs, with the price table(s) the records name (`harness/config/prices.json` or `harness/swebench/prices.json`) and the number of runs priced at an assumed rate. The 2026-12-07 report averaged per-rep means rounded to cents for HARD-51 and the Fable rows; `reportRoundedCost` in `lib/stats.mjs` reproduces that rule for the pinning test only. *Δ cost per task* (pair-versus-single tables) is the mean over common tasks of the difference of each side's mean cost per run on that task, so tasks weigh equally whatever their number of runs.

**Wall clock.** Median and mean of `wall_clock_ms` over counted runs.

**ProgramBench score.** The mean share of hidden tests passed; resolved means every test passed.

**Judged quality.** Per judging unit (one council, or one round of the long council): for each set, the median `overall` score of a run across the set's valid judgements (every judge and order); then the mean over the sets the configuration appears in. The number of sets is always stated. When a configuration appears in several units, the row shows the unit with the most sets (ties: HARD-51, thinking screen, HARD-51 without reference, SWE-rebench, long rounds r1 to r4), and every unit is listed in the entry. Scores from different units used different rubrics and judges and are not compared across rows. This rule is the HARD-51 council's; the reports used a mean per set (SWE-rebench, thinking screen) or a mean over all judgements (long rounds), so those judged values here differ slightly from the report.

**Coverage and ranking.** As on SWE-bench, only configurations that cover the whole task set are ranked. A configuration's coverage is the number of tasks with at least one counted run over the tasks in its task set. The task set is the suite, with two specifics: HARD-51 is the 51 tasks of `tasks/sets/hard-51.json`, and the session suite is split by session kind, vague requests (6 tasks) and scripted sessions (3 tasks), whose task lists do not overlap; the scripted user is a condition of the configuration, so configurations with different users on the same kind are ranked together. SWE-rebench is the 44 tasks in its records. The 17 tasks the Fable configurations ran (exactly the tasks none of the three 44-task configurations resolved in its first run) are a post-hoc subset drawn from results: a separate section, never ranked, listed with the task-set letters below. On HARD-51 the rows on the six tasks of the mixed-model screen are flagged `post-hoc task set`. Configurations with full coverage are ranked by the resolved rate over tasks, ties sharing a rank. The others are listed as partial coverage, not ranked, ordered by task count and then name, with a task-set letter: equal letters mean the same tasks, and partial rows are comparable only with rows of the same letter. `leaderboard.json` gives `ranked`, `rank` (null when not ranked), `coverage` and `task_set` for every entry, and each entry's `metadata.yaml` repeats them under `leaderboard`.

**Pair versus single.** For every pair configuration, two comparisons in the same suite: (a) its planner model alone and (b) its executor model alone, each at the pair's thinking level for that model, in the matching single-model scaffold (Pi with the loop off for the Pi extension, Claude Code for the T3 skill, Antigravity for Antigravity), with the same session kind and user, and without a scout phase. Only an exact match is used; when there is none, the output says so and lists the near matches it did not use. On the tasks both configurations ran:
- resolved: the mean over common tasks of (pair's resolved share − single's resolved share);
- cost: the mean over common tasks of (pair's mean cost − single's mean cost);
- judged: per judging unit, the mean over sets where both appear of the difference of set medians; the unit with most common sets is shown first;
- each with a paired percentile bootstrap over tasks (or sets), and whether its 95% interval excludes zero. An interval of [0, 0] means the two were equal on every common task.
- notes: every difference in conditions between the two sides that the model knows: a scaffold difference beyond the Pi loop switch (the T3 skill against plain Claude Code), the bash guard, model or level mismatches, inferred fields, assumed prices, different shares of runs from a dirty harness checkout, and judged units other than the one shown.

Within each suite, comparisons where both sides have full coverage are listed first, then those where only the pair has, then the rest.

**Flags** (stated next to the numbers in every entry):
- fewer than 5 trials per task (Terminal-Bench's minimum);
- fewer than 20 tasks;
- tasks with unequal numbers of runs;
- counted runs from a dirty harness checkout (`versions.repo.dirty`, or `versions.harness.dirty` in records written after the harness left the extension's repository), or with no harness commit recorded;
- prices assumed for some model, and cost counters missing (Antigravity logs lack cache writes);
- no judge scores, or fewer than 10 judged sets;
- a model or thinking level in the records that differs from the definition;
- configuration fields that had to be inferred;
- a task set chosen from outcomes (`post-hoc task set`).
