# Shared part of every long-task verifier. The task's test.sh sets:
#   RESET_PATHS   git pathspecs put back to the base commit before the tests run (may be empty)
#   run_tests     a function that runs the chosen existing tests, output to stdout
#   TEST_FORMAT   go | pytest | mocha-spec | jest (how summarize.py reads the test output)
#   MIN_PASSED    the fewest passing tests that count as "the tests pass"
# With /tests/expected_pass.txt (one test name per line), the tests pass when every listed test passes.
# /tests/requirements.py lists where the patch breaks a stated requirement that neither the tests nor completeness.py see.
# Reward is 1 only when the tests pass, the completeness check reads 100 and that list is empty.
set -uo pipefail
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app 2>/dev/null || cd /testbed || exit 1
git config --global --add safe.directory '*' 2>/dev/null || true
if [ -n "${RESET_PATHS:-}" ]; then
  set -f
  # shellcheck disable=SC2086
  git checkout -q HEAD -- $RESET_PATHS || echo "WARN: could not reset test files" >&2
  set +f
fi
run_tests > /logs/verifier/tests.txt 2>&1
tests_rc=$?
python3 /tests/summarize.py "$TEST_FORMAT" /logs/verifier/tests.txt /logs/verifier/output.json
passed=$(python3 -c "import json;print(sum(t['status']=='PASSED' for t in json.load(open('/logs/verifier/output.json'))['tests']))")
failed=$(python3 -c "import json;print(sum(t['status'] in ('FAILED','ERROR') for t in json.load(open('/logs/verifier/output.json'))['tests']))")
python3 /tests/completeness.py . > /logs/verifier/completeness.json 2> /logs/verifier/completeness-stderr.txt
percent=$(python3 -c "import json;print(json.load(open('/logs/verifier/completeness.json'))['percent'])" 2>/dev/null || echo 0)
echo "$percent" > /logs/verifier/completeness.txt
# No bytecode cache: as root it would leave files in the mounted /tests that the harness cannot remove.
PYTHONDONTWRITEBYTECODE=1 python3 /tests/requirements.py . > /logs/verifier/requirements.json 2> /logs/verifier/requirements-stderr.txt
# A check that breaks counts as not met, and says so.
breaches=$(python3 -c "import json;print(len(json.load(open('/logs/verifier/requirements.json'))['breaches']))" 2>/dev/null || echo "check failed")
tests_ok=0
if [ -f /tests/expected_pass.txt ]; then
  # Some tests of the chosen files fail in this image at the base commit: the tests that pass there must all pass.
  missing=$(python3 -c "
import json
ok = {t['name'] for t in json.load(open('/logs/verifier/output.json'))['tests'] if t['status'] == 'PASSED'}
want = [l.rstrip('\\n') for l in open('/tests/expected_pass.txt') if l.strip()]
miss = [w for w in want if w not in ok]
open('/logs/verifier/missing_tests.txt', 'w').write('\\n'.join(miss))
print(len(miss))")
  echo "expected tests not passing: $missing"
  if [ "$missing" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then tests_ok=1; fi
elif [ "$tests_rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then tests_ok=1; fi
echo "$tests_ok" > /logs/verifier/tests_ok.txt
echo "tests: exit $tests_rc, passed $passed (need $MIN_PASSED), failed $failed -> ok=$tests_ok; completeness $percent%; broken requirements: $breaches"
if [ "$tests_ok" -eq 1 ] && [ "$percent" = "100.0" ] && [ "$breaches" = 0 ]; then echo 1 > /logs/verifier/reward.txt; exit 0; fi
exit 1
