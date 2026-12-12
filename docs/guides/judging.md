# Judging

Model judges score patches from resolved runs without seeing which configuration produced them. The [leaderboard score](../../analysis/README.md#statistics) averages the median score for each judged set. Check the set count, especially when a configuration solved few tasks.

Each panel uses two or three models and one or two candidate orders. Compare scores only within the same judging unit. We publish hashes of the candidate sets and judge replies because the originals can quote upstream code.

- [Scoring criteria](evaluation.md#the-judged-score)
- [Blinding](../../analysis/judging/README.md#how-blinding-worked) and [judge models](../../analysis/judging/README.md#judges)
- [Set selection](../../records/SELECTION.md) and [published fields](../../records/README.md#judging)

New entries carry the `not judged` flag until you [rerun the panel](../../analysis/judging/README.md#running-it-again) with the task checkouts, run results and T3 Code.
