# Reading the leaderboard

## How to read the tables

Compare configurations on the same tasks. Matching letters identify identical subsets within a group. For pairs, use the [paired difference](leaderboard.md#pair-versus-each-model-alone). A 95% interval that includes zero leaves the direction uncertain.

## Known limitations

- **Scope.** Every row is a Pi run. The rows of early runs in other programs (106) stay in the [records](../records/README.md) and the dated reports.
- **Setup.** Pi ran bare: no skills, context files, MCP servers or extensions besides plan-execute.
- **Pairs.** Except on ProgramBench, the planner could run only the shell commands on an allowlist, which the extension ships switched off. Pairs used several planner prompts, all from before the [change of December 21, 2026](https://github.com/josemanosalvas/pi-orchestrator-mode/pull/5).
- **Coverage.** Every ranked HARD-51 configuration had fewer than five trials per task. Unequal trial counts give some tasks more weight in the run rate. Rankings weight tasks equally.
- **Selection.** The [17 SWE-rebench tasks](../tasks/sets/swe-rebench-hard17.json) were the ones all three original configurations missed. Their results cannot estimate performance on the full suite.
- **Reproducibility.** All ranked HARD-51 configurations used [uncommitted changes](../records/README.md#what-versionsrepodirty-true-means). One machine's changes were lost. Public hashes cannot substitute for the private patches and transcripts needed to regrade runs or check memorisation.
- **Machines.** Some configurations on SWE-rebench ran on different machines. Opus 5.5 at high resolved 57.3% on one and 61.4% on the other, which had one trial per task ([details](reports/2026-12-22-opus-5-6/README.md#limits)). Its entry [pools both](../records/SELECTION.md#batches-of-one-configuration). Comparisons with pairs use one batch.
- **Cost.** Runs were paid by subscription and priced at list prices. OpenAI runs report no cache writes, so their cost may be low.
- **Judging.** Only passing patches qualify. Check the set count and compare preferences within one panel and round.
- **Long tasks.** On 2026-12-21, after the runs, we [added checks](reports/2026-12-21-long-grader-check/README.md) for stated requirements the graders missed. Outside NodeBB the added checks read the code without running it. Every configuration passes all six tasks, so they compare cost and judge preference only.
- **Protocol.** All pairs ran in Pi, most with [infrequent review](reports/2026-12-07-larger-tasks/README.md#why). The [SWE runner](../harness/swebench/README.md#differences-from-the-benchmarks-locked-protocol) allows host network access and differs from the official protocol in time limits and grading.
