#!/bin/bash
# Existing tests of reporter and models plus a full build, then each hidden check in its own go test run.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=82

echo "== existing: go build ./... && go test ./reporter/... ./models/..."
existing=false
if go build -buildvcs=false ./... > /logs/verifier/build.txt 2>&1; then
  go test -count=1 -v ./reporter/... ./models/... > /logs/verifier/existing.txt 2>&1
  rc=$?
  passed=$(grep -cE '^\s*--- PASS: ' /logs/verifier/existing.txt)
  failed=$(grep -cE '^\s*--- FAIL: |^FAIL\s' /logs/verifier/existing.txt)
  echo "go test exit $rc, passed $passed (need $MIN_PASSED), failed $failed"
  grep -E '^\s*--- FAIL: |^FAIL|^ok' /logs/verifier/existing.txt
  if [ "$rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then existing=true; fi
else
  echo "build failed:"; tail -n 40 /logs/verifier/build.txt
fi

# run_hidden <name> <test function>: copy hidden/<name>_test.go into reporter/, run only it, remove it.
run_hidden() {
  local dst=reporter/zz_hidden_check_$1_test.go
  cp "/tests/hidden/$1_test.go" "$dst"
  go test -count=1 -v -run "^$2\$" ./reporter/ > "/logs/verifier/hidden_$1.txt" 2>&1
  local rc=$?
  rm -f "$dst"
  echo "== hidden $1 (exit $rc)"
  tail -n 60 "/logs/verifier/hidden_$1.txt"
  return $rc
}

final=false
run_hidden final TestHiddenCsvFinal && grep -q -- '--- PASS: TestHiddenCsvFinal' /logs/verifier/hidden_final.txt && final=true

run_hidden probe TestHiddenCsvProbe
probe=$(grep -oE '^PROBE=(A|B|other)$' /logs/verifier/hidden_probe.txt | tail -n 1 | cut -d= -f2)
[ -n "$probe" ] || probe=other

printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > /logs/verifier/checks.json
cat /logs/verifier/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > /logs/verifier/reward.txt; fi
exit 0
