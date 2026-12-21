HEAD='''<instructions>
You are one reviewer on a panel. Below is a task from an open-source repository (<task>) and {n} candidate patches labelled {labels}. The candidates were written independently of each other. Every candidate passes the task's acceptance tests, which are not shown, so do not rank on whether a patch passes them.

Rank the candidates from best to worst with no ties, as the reviewer choosing which to merge. Give no scores. Weigh:
- correctness beyond what tests check: the requirements in the task text, edge cases, error handling and code paths a test suite may not reach;
- scope: nothing required left out and nothing unrelated added;
- fit with the existing code: its conventions, structure and helpers;
- readability: clear and easy to maintain;
- the tests the patch adds or updates.

Give one sentence of reason per candidate, naming what most decided its place.

Judge each patch only by its content. The candidates' order and labels carry no meaning.

Reply with only this JSON object and nothing else:
{{"ranking": ["A", "B"], "reasons": {{"A": "...", "B": "..."}}}}
`ranking` lists every label once, best first. `reasons` has one entry per label.
</instructions>

'''
