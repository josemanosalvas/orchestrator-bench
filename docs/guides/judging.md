# Judging

The blind judged score is described in [How a run is graded](evaluation.md#the-judged-score). This page points to the pages that hold the detail.

| Question | Where it is answered |
|---|---|
| How were the candidates blinded, and what did a judge see and not see? | [analysis/judging/README.md](../../analysis/judging/README.md#how-blinding-worked) |
| Which judge models were used, and which councils exist? | [analysis/judging/README.md](../../analysis/judging/README.md#judges) |
| What is published in `records/judging/`, and what is kept private? | [analysis/judging/README.md](../../analysis/judging/README.md#what-is-published-and-what-is-not) and [records/README.md](../../records/README.md#judging) |
| How does a judgement become the number in the leaderboard? | [analysis/README.md](../../analysis/README.md#statistics), "Judged quality" |
| Which sets were judged, and where does the report's wording differ from the rule? | [records/SELECTION.md](../../records/SELECTION.md) |

Three facts to keep in mind when reading a judged score:

- The judges are models, and the panel differs between councils (two or three judges, one or two orders of the candidates). Scores from different councils are not compared.
- The sets the judges saw, their replies and their reasons are not published, only their hashes, because they quote upstream code.
- A judged score needs a run that resolved the task. A configuration that resolves few tasks is judged on a few sets, and the leaderboard shows how many.

To judge a new configuration, the council code in `analysis/judging/` has to be run again, with the task checkouts, the run results and T3 Code for the judge threads ([analysis/judging/README.md](../../analysis/judging/README.md#running-it-again)). Without that, a new entry has no judged score and carries the `not judged` flag.
