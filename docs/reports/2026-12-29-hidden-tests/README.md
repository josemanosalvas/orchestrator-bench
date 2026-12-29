# Are the SWE-rebench tests fair?

A SWE-rebench run passes when the tests merged with the original fix pass. The model never sees those tests. We asked two of the benchmarked models whether a correct fix would pass them. **On 79 of 122 tasks, both said it could fail.** No person has checked their answers.

| Tasks | Total | Checked | Both said unfair |
|---|--:|--:|--:|
| Solved by no run | 62 | 62 | 61 |
| Solved by some runs | 68 | 30 | 14 |
| Solved by every run | 55 | 30 | 4 |

Scaled up, that is about 100 of the 185 tasks (90 to 110, counting sampling error only): about 19 of the [44](../../../tasks/sets/swe-rebench.json) and 82 of the [141 newer ones](../../../tasks/sets/swe-rebench-new.json).

## What it means for the results

- If the two models are right, solve rates read low. No run solves 5 of the 44 tasks or 57 of the 141.
- A task that no run solves cannot change which configuration solves more. An unfair task that some runs solve could favour a model that guesses the missing detail or remembers the original fix. We have not measured that.
- No rank or record changes.

## How we checked

We took every task that no run on the leaderboard had solved by December 29, and 30 at random from each of the other two groups. Opus 5.6 and Astra 6.3 read the task text, the tests and the original fix. They were not told the benchmark's results.

They agreed on fair or unfair for 109 of the 122 tasks. Of the 79 that both called unfair:

- On 59, both said a test demands a detail that the task leaves open, such as a name or an exact wording.
- On 16, both said a test checks something outside the task or against it.
- On 4, their reasons differed.

## Limits

- The models could not see the repository or run code. Existing code may settle some of the details they called missing.
- Long texts were cut on 11 tasks.
- We did not check HARD-51 or the other suites.
