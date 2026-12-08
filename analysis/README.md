# Analysis

Code that turns the published records into numbers.

| Path | What it does |
|---|---|
| [`lib/selection.mjs`](lib/selection.mjs) | The selection rule of [records/SELECTION.md](../records/SELECTION.md): which rows count and what a counted run's outcome is. The only implementation of it. |
| [`lib/configurations.mjs`](lib/configurations.mjs) | A configuration (scaffold, mode, planner and executor with thinking levels) from the arm definitions, checked against the records. |
| [`lib/stats.mjs`](lib/stats.mjs) | The statistics defined below. |
| [`lib/judged.mjs`](lib/judged.mjs) | Judged quality from `records/judging/`. |
| [`lib/leaderboard.mjs`](lib/leaderboard.mjs), [`scripts/build-leaderboard.mjs`](scripts/build-leaderboard.mjs) | Build `experiments/` and [docs/leaderboard.md](../docs/leaderboard.md). |
| [`judging/`](judging/README.md) | The blind-judge councils that produced `records/judging/`. |

`npm run build:leaderboard` regenerates every entry under `experiments/`, `experiments/leaderboard.json` and `docs/leaderboard.md` from `records/`; `npm run check:leaderboard` writes nothing and fails on any difference. `analysis/test/leaderboard.test.mjs` runs the same comparison in `npm test`, and `analysis/test/selection.test.mjs` pins the 2026-12-07 report's headline counts to what the selection code derives.

## Statistics

Every number in the leaderboard is computed here, from counted runs only (last row per run id, void runs dropped; see [records/SELECTION.md](../records/SELECTION.md)).

**Units.** A *run* is one agent session on one task. A *task* is an upstream instance (or a fixture). *Trials per task* is the number of counted runs of a configuration on a task; the minimum, median and maximum are reported. Each run is one attempt (pass@1); repeated runs are independent trials, never best-of-k.

**Configuration.** Arm definitions are read the way each suite's runner read them (`harness/config/arms.json` plus the suite's arms file). Pi thinking levels come from the arm or the shared `pi` defaults, T3 levels from the arm's T3 target. The records' observed models and levels (Pi loop segments, usage rows) are compared with the definition, and any difference is reported as a mismatch. A field no definition states is listed under `inferred` with its source. In the session suite, the session kind and the scripted user are part of the configuration.

**Resolved rate.**
- *Over runs*: resolved runs divided by counted runs, the figure the reports give. Leaderboard rows are ranked by it.
- *Over tasks*: the mean over tasks of each task's resolved share. It weights tasks equally, and it differs from the run rate when tasks have different numbers of runs (flagged `unequal trials`).
- *95% interval*: Wilson when every task has exactly one run; otherwise a percentile bootstrap that resamples tasks with replacement, so that the trials of one task stay together. If every run resolved, or none did, the bootstrap has no spread and the interval is Wilson over tasks (one observation per task).
- *Bootstrap*: 10,000 resamples, a fixed seed (20261208, combined with an FNV-1a hash of a label naming the quantity, so adding a quantity changes no other), percentile limits at 2.5% and 97.5%.

**Cost.** The plain mean of `usage.cost_usd_est` over counted runs, with the price table(s) the records name (`harness/config/prices.json` or `harness/swebench/prices.json`) and the number of runs priced at an assumed rate. The 2026-12-07 report averaged per-rep means rounded to cents for HARD-51 and the Fable rows; `reportRoundedCost` in `lib/stats.mjs` reproduces that rule for the pinning test only.

**Wall clock.** Median and mean of `wall_clock_ms` over counted runs.

**ProgramBench score.** The mean share of hidden tests passed; resolved means every test passed.

**Judged quality.** Per judging unit (one council, or one round of the long council): for each set, the median `overall` score of a run across the set's valid judgements (every judge and order); then the mean over the sets the configuration appears in. The number of sets is always stated. When a configuration appears in several units, the row shows the unit with the most sets (ties: HARD-51, thinking screen, HARD-51 without reference, SWE-rebench, long rounds r1 to r4), and every unit is listed in the entry. Scores from different units used different rubrics and judges and are not compared across rows. This rule is the HARD-51 council's; the reports used a mean per set (SWE-rebench, thinking screen) or a mean over all judgements (long rounds), so those judged values here differ slightly from the report.

**Pair versus single.** For every pair configuration, two comparisons in the same suite: (a) its planner model alone and (b) its executor model alone, each at the pair's thinking level for that model, in the matching single-model scaffold (Pi with the loop off for the Pi extension, Claude Code for the T3 skill, Antigravity for Antigravity), with the same session kind and user, and without a scout phase. Only an exact match is used; when there is none, the output says so and lists the near matches it did not use. On the tasks both configurations ran:
- resolved: the mean over common tasks of (pair's resolved share − single's resolved share);
- cost: the mean over common tasks of (pair's mean cost − single's mean cost);
- judged: per judging unit, the mean over sets where both appear of the difference of set medians; the unit with most common sets is shown first;
- each with a paired percentile bootstrap over tasks (or sets), and whether its 95% interval excludes zero. An interval of [0, 0] means the two were equal on every common task.

**Flags** (stated next to the numbers in every entry):
- fewer than 5 trials per task (Terminal-Bench's minimum);
- fewer than 20 tasks;
- tasks with unequal numbers of runs;
- counted runs from a dirty harness checkout (`versions.repo.dirty`), or with no harness commit recorded;
- prices assumed for some model, and cost counters missing (Antigravity logs lack cache writes);
- no judge scores, or fewer than 10 judged sets;
- a model or thinking level in the records that differs from the definition;
- configuration fields that had to be inferred.
