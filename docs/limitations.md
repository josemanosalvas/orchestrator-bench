# Reading the leaderboard

## How to read the tables

Compare configurations on the same tasks. Matching letters identify identical subsets within a group. For pairs, use the [paired difference](leaderboard.md#pair-versus-each-model-alone). A 95% interval that includes zero leaves the direction uncertain. A rate marked ≈ is an [estimate](../analysis/README.md#estimated-rate) for a configuration that ran part of the tasks. In tests it was off by 3 to 6 points on SWE-rebench and by more on HARD-51.

## Known limitations

- **Scope.** Every ranked row is a Pi run, and so is every pair in the headline. Antigravity's orchestrator is compared only with Gemini 4 Neon in Antigravity, on 6 to 44 tasks run once each. Its prompts are not public, and its prices are assumed.
- **Setup.** Pi ran bare: no skills, context files, MCP servers or extensions besides plan-execute.
- **Pairs.** Except on ProgramBench, the planner could run only the shell commands on an allowlist, which the extension ships switched off. Their planner prompts varied: only the Opus 5.6 pairs and the Astra 6.3 screen had the extension's current [cap on the planner's reading](https://github.com/josemanosalvas/pi-orchestrator-mode/pull/5).
- **Coverage.** Every ranked HARD-51 configuration had fewer than five trials per task. Unequal trial counts give some tasks more weight in the run rate. Rankings weight tasks equally.
- **Selection.** The [17 SWE-rebench tasks](../tasks/sets/swe-rebench-hard17.json) were the ones all three original configurations missed. Their results cannot estimate performance on the full suite.
- **Hidden tests.** Two models judged the tests of 122 of the 185 SWE-rebench tasks. On 79, both said that a correct fix could fail them. That suggests about 19 of the 44 tasks and 82 of the 141 newer ones, so solve rates may read low. No person has checked this ([details](reports/2026-12-29-hidden-tests/README.md)).
- **Reproducibility.** The HARD-51 runs from before December 23 used [uncommitted changes](../records/README.md#what-versionsrepodirty-true-means): all runs of the four configurations with Claude, and 6 or 7 of 51 for the [five with OpenAI models only](reports/2026-12-24-openai-hard51/README.md). One machine's changes were lost. Public hashes cannot substitute for the private patches and transcripts needed to regrade runs or check memorisation.
- **Machines.** The five OpenAI-only configurations on HARD-51 ran mostly on another machine and two weeks after the four with Claude. Some configurations on SWE-rebench ran on different machines. Opus 5.5 at high resolved 57.3% on one and 61.4% on the other, which had one trial per task ([details](reports/2026-12-22-opus-5-6/README.md#limits)). Its entry [pools both](../records/SELECTION.md#batches-of-one-configuration). Comparisons with pairs use one batch.
- **Cost.** Runs were paid by subscription and priced at list prices. OpenAI runs report no cache writes, so their cost may be low.
- **Judging.** Only passing patches qualify. Check the set count and compare preferences within one panel and round. Opus 5.6 and Astra 6.3 [disagree about Opus 5.6](reports/2026-12-29-judging-25-comparisons/README.md#do-judges-favour-their-own-model). On 30 pairs of patches a person [mostly disagreed with the blind judges](reports/2026-12-29-closing-result/README.md#a-person-checks-the-judges).
- **Long tasks.** Every configuration passes all six tasks, so they compare cost and judge preference only. [Checks added after the runs](reports/2026-12-21-long-grader-check/README.md) cover stated requirements the graders missed. Outside NodeBB they read the code without running it.
- **Protocol.** Most pairs ran with [infrequent review](reports/2026-12-07-larger-tasks/README.md#why). The [SWE runner](../harness/swebench/README.md#differences-from-the-benchmarks-locked-protocol) allows host network access and differs from the official protocol in time limits and grading.
