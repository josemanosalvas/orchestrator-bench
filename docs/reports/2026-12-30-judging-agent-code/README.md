# The tests pass. Is the code ready to merge?

We ran coding agents more than 7,000 times, mostly on real issues from open-source projects. Whether the tests pass is easy to measure. This is what we learned about the harder question: would you merge the patch?

## Passing tests settles less than it seems

- **Some passing patches have faults.** On 141 Python tasks, two models tried to break the passing patches by writing extra tests. About one patch in five (55 of 297) failed a test that the project's own fix passes. [Details](../2026-12-27-opus-haiku-confirmation/README.md#do-the-patches-hold-up)
- **Some failing patches may be fine.** Two models read the hidden tests of 122 tasks, half of which no agent had solved. On 79, both said that a correct fix could fail, mostly because a test demands a detail the task leaves open, such as a name. No person has checked this. [Details](../2026-12-29-hidden-tests/README.md)

## The agent's own account doesn't fill the gap

- **Its testing and its report didn't predict success.** We tried about 60 signals from the transcripts, such as which checks the agent ran and what it claimed at the end. For a given task and setup, none told passing runs from failing ones.
- **It may not mention what it left out.** On 16 hard tasks, Haiku 5.5 carried out plans written by stronger models. In 20 of 32 runs it left something in the plan undone or half done, usually something small. Its final message didn't mention 38 of the 45 missed items. When Astra 6.3, Sonnet 5.6 or Opus 5.6 did the same job, 3 of 64 runs missed something.

## A model judge answers the question you ask

The maintainer of this benchmark compared 30 pairs of passing patches without knowing which model wrote them. They chose a side in 17 and called 13 about the same. We asked model judges about the same pairs, with two different questions.

| Question to the judges | Agreed with the person |
|---|---:|
| Which patch would you merge? Weigh correctness, scope, fit, readability and tests. | 1 of 12 |
| Which patch has less noise: comments that restate the code, repeated tests, code for impossible cases, unrelated changes? | 16 of 17 |

The first row leaves out five pairs on which the judges had no clear favourite. Asked which to merge, they mostly chose the larger patch. The person always chose the smaller one, and gave noise as the reason. [Details](../2026-12-29-closing-result/README.md#a-person-checks-the-judges)

This is a lead, not proof. We wrote the second question after seeing the votes, and "pick the smaller patch" would have matched all 17. The noise judges also chose a side on 10 of the 13 pairs the person called the same.

## One comparison says little

- **The same model gives different patches.** We took two passing patches by Opus 5.6 for each of 40 tasks. A model reader said they behaved differently on 22, and preferred one of the two on 18.
- **Judges disagree with each other.** Shown the same two patches in the other order, a judge kept its choice about 90% of the time. Opus 5.6 and Astra 6.3 chose the same patch about 75% of the time.

So if one model's patch beats another's on a single task, that may be chance.

## What we would do

These are our conclusions. We have not tested them as a way of working.

1. **Try to break the patch.** Ask a second model for tests that make it fail, then check that each test is fair.
2. **Check the patch against the plan**, item by item. Don't rely on the final message.
3. **Work out what bothers you in a patch, and ask the judge about that.** Compare its answers with your own on a few dozen patches before you trust it.
4. **Compare models over many tasks**, with judges from two makers. Include two runs of the same model, to see how much is chance.

## Limits

- One person voted, in a few minutes, on TypeScript and JavaScript only.
- The check against the plan and the reading of the 40 tasks are the opinion of Claude models. When a second reader looked at 14 cases, the two agreed on whether the patches behaved the same in 13, but on whether one was better in only 6.
- The 60 signals were counts and word patterns. We did not have a model read each transcript.
- Patches, transcripts and the judges' reasons stay private because they quote other projects' code.
