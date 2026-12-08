PRE='''You are one reviewer on a blind code-review panel. Everything you need is in this message. Do not use any tool: read no files, run no commands, search nothing, use no web access, save no notes or memories and start no subagents. A reply that used any tool call is discarded.

'''
HEAD='''<instructions>
You are one reviewer on a panel. Below is a task from an open-source repository (<task>) and {n} candidate patches labelled {labels}. The candidates were written independently of each other. Every candidate passes the task's acceptance tests, which are not shown, so do not score on whether a patch passes them.

Score every candidate from 0 to 10 (integers) on each criterion:
- correctness: is it correct beyond what tests check? Consider the requirements in the task text, edge cases, error handling and code paths a test suite may not reach.
- scope: does the change fit the task, with nothing required left out and nothing unrelated added?
- fit: does it fit the existing code: its conventions, structure and helpers?
- readability: is the changed code clear and easy to maintain?
- tests: how well do the tests it adds or updates cover the new behaviour? 0 if it adds none.
- completeness: is the change complete and consistent across the codebase? Consider whether every place the task covers is changed, whether the places are changed in the same way, and whether anything is left half-converted.

Then give each candidate an overall score from 0 to 10: your judgement of the patch as a whole, as the reviewer choosing which to merge. Rank the candidates from best to worst with no ties. Give one sentence of reason per candidate, naming what most decided its score.

Judge each patch only by its content. The candidates' order and labels carry no meaning. Two candidates may be identical or nearly so; score such candidates the same.

Reply with only this JSON object and nothing else:
{{"scores": {{"A": {{"correctness": 0, "scope": 0, "fit": 0, "readability": 0, "tests": 0, "completeness": 0, "overall": 0, "reason": "..."}}, "B": {{}}}}, "ranking": ["A", "B"]}}
`scores` has one entry per label. `ranking` lists every label once, best first.
</instructions>

'''
POST='''
Reply with only the JSON object the instructions describe, and nothing else.
'''
CRIT=['correctness','scope','fit','readability','tests','completeness','overall']
