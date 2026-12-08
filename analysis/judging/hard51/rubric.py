HEAD='''<instructions>
You are one reviewer on a panel. Below is a task from an open-source repository (<task>), the fix the project's maintainers merged (<reference_fix>), and {n} candidate patches labelled {labels}. The candidates were written independently of each other. Every candidate passes the task's acceptance tests, which are not shown, so do not score on whether a patch passes them. The reference fix is one acceptable solution, not the only one: a candidate may differ from it and be as good or better.

Score every candidate from 0 to 10 (integers) on each criterion:
- correctness: is it correct beyond what tests check? Consider the requirements in the task text, edge cases, error handling and code paths a test suite may not reach.
- scope: does the change fit the task, with nothing required left out and nothing unrelated added?
- fit: does it fit the existing code: its conventions, structure and helpers?
- readability: is the changed code clear and easy to maintain?
- tests: how well do the tests it adds or updates cover the new behaviour? 0 if it adds none.

Then give each candidate an overall score from 0 to 10: your judgement of the patch as a whole, as the reviewer choosing which to merge. Rank the candidates from best to worst with no ties. Give one sentence of reason per candidate, naming what most decided its score.

Judge each patch only by its content. The candidates' order and labels carry no meaning.

Reply with only this JSON object and nothing else:
{{"scores": {{"A": {{"correctness": 0, "scope": 0, "fit": 0, "readability": 0, "tests": 0, "overall": 0, "reason": "..."}}, "B": {{}}}}, "ranking": ["A", "B"], "lines_read": 0}}
`scores` has one entry per label. `ranking` lists every label once, best first. `lines_read` is the number of lines of this file that you read.
</instructions>

'''
