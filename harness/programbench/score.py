"""Score one ProgramBench eval.json with the benchmark's own rules, as `programbench info` does.

Run inside the grader's environment:
    uvx --from <grader> python -I score.py <eval.json> <instance id>
Prints one JSON object.
"""

import json
import sys
from collections import Counter
from importlib.metadata import version
from pathlib import Path

from programbench.eval.eval import EvaluationResult
from programbench.utils.load_data import (
    get_active_branches,
    get_expected_tests,
    get_ignored_tests,
    load_all_instances,
)

eval_json, instance_id = Path(sys.argv[1]), sys.argv[2]
instance = {i["instance_id"]: i for i in load_all_instances(include_tests=True)}.get(instance_id)
if instance is None:
    sys.exit(f"unknown instance: {instance_id}")
raw = EvaluationResult.model_validate_json(eval_json.read_text())
active = get_active_branches(instance)
result = (
    raw.for_branches(active).only_expected(get_expected_tests(instance)).without_ignored(get_ignored_tests(instance))
)
ignored_branches = {b for b in raw.test_branches if b not in set(active)}
warnings = [w for w in result.warnings if not any(f"branch {b}" in w for b in ignored_branches)]
steps = Counter()
for entry in raw.log:
    steps[entry.get("step", "")] += entry.get("wall_time") or 0
print(
    json.dumps(
        {
            "programbench_version": version("programbench"),
            "tests": len(result),
            "passed": result.n_resolved,
            "score": result.score,
            "by_status": dict(Counter(t.status for t in result.test_results)),
            "error_code": result.error_code,
            "branches": len(active),
            "branch_errors": {b: [e.error_code for e in errs] for b, errs in result.test_branch_errors.items()},
            "system_errors": result.n_system_errors,
            "warnings": len(warnings),
            "executable_hash": result.executable_hash,
            "compile_sec": round(steps.get("compile", 0), 1),
            "tests_sec": round(steps.get("run_tests", 0), 1),
            "not_passed": sorted(t.full_name for t in result.test_results if t.status != "passed"),
        }
    )
)
