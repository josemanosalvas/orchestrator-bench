#!/bin/bash
# The type check (project files only: the image's dependencies have three type errors of their own)
# and the jest suites that exercise the callers, as the change left them; then the completeness check.
RESET_PATHS=""
TEST_FORMAT=jest
MIN_PASSED=53
run_tests() {
  npx tsc --noEmit --jsx react > /logs/verifier/tsc.txt 2>&1
  local tsc_rc=$?
  local n; n=$(grep -cE '^(src|test)/.*error TS' /logs/verifier/tsc.txt)
  # A type check that finished passes or lists errors.
  if [ "$tsc_rc" -ne 0 ] && ! grep -q 'error TS' /logs/verifier/tsc.txt; then echo "the type check did not finish: exit $tsc_rc"; n=1; fi
  echo "type errors in src/ and test/: $n"
  grep -E '^(src|test)/.*error TS' /logs/verifier/tsc.txt | head -50
  npx jest --silent --maxWorkers=2 --forceExit --json --outputFile=/tmp/jest.json \
    test/Avatar-test.ts test/HtmlUtils-test.tsx test/Notifier-test.ts \
    test/components/views/dialogs/InviteDialog-test.tsx test/components/views/dialogs/SpotlightDialog-test.tsx \
    test/components/views/messages/MVideoBody-test.tsx test/components/views/right_panel/UserInfo-test.tsx \
    test/utils/export-test.tsx 2>&1
  local rc=$?
  echo "=====JSON-BEGIN====="; cat /tmp/jest.json 2>/dev/null; echo; echo "=====JSON-END====="
  [ "$n" -eq 0 ] && [ "$rc" -eq 0 ]
}
. /tests/verify.sh
