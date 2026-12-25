#!/bin/bash
# Verifier: the project type check and the editor/Markdown jest suites as the model left them (existing),
# then each hidden check alone (final, probe), copied into test/editor/ and removed again.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=103
L=/logs/verifier
H=test/editor/zz-sbp-hidden

# jest_counts <json>: prints "passed failed total runtime_errors" (all 0 and runtime 1 when no report)
jest_counts() {
  python3 - "$1" <<'PY'
import json, sys
try:
    d = json.load(open(sys.argv[1]))
    print(d["numPassedTests"], d["numFailedTests"], d["numTotalTests"], d["numRuntimeErrorTestSuites"])
except Exception:
    print(0, 0, 0, 1)
PY
}

# ---- existing: type check (errors in project files only) and the four suites
npx tsc --noEmit --jsx react > $L/tsc.txt 2>&1
tsc_rc=$?
nerr=$(grep -cE '^(src|test)/.*error TS' $L/tsc.txt)
# A type check that finished passes or lists errors.
if [ "$tsc_rc" -ne 0 ] && ! grep -q 'error TS' $L/tsc.txt; then echo "the type check did not finish: exit $tsc_rc"; nerr=1; fi
echo "type errors in src/ and test/: $nerr"
grep -E '^(src|test)/.*error TS' $L/tsc.txt | head -50

rm -f /tmp/existing.json
npx jest --silent --maxWorkers=2 --forceExit --json --outputFile=/tmp/existing.json \
  test/editor/deserialize-test.ts test/editor/serialize-test.ts test/editor/roundtrip-test.ts test/Markdown-test.ts \
  > $L/existing.txt 2>&1
read -r p f t r <<< "$(jest_counts /tmp/existing.json)"
echo "existing suites: passed $p failed $f total $t runtime-errors $r (need $MIN_PASSED passed)"
if [ "$f" -ne 0 ] || [ "$r" -ne 0 ]; then
  python3 -c "
import json
d = json.load(open('/tmp/existing.json'))
for s in d['testResults']:
    if s['status'] != 'passed': print(s['name'], s.get('message', '')[:2000])
" 2>/dev/null || tail -50 $L/existing.txt
fi
existing=false
if [ "$nerr" -eq 0 ] && [ "$f" -eq 0 ] && [ "$r" -eq 0 ] && [ "$p" -ge "$MIN_PASSED" ]; then existing=true; fi

# ---- hidden checks, one jest run each
cp /tests/hidden/common.ts $H-common.ts
run_hidden() {  # run_hidden <name>: leaves the report in /tmp/hidden-<name>.json
  cp "/tests/hidden/$1-test.ts" "$H-$1-test.ts"
  rm -f "/tmp/hidden-$1.json"
  npx jest --maxWorkers=2 --forceExit --json --outputFile="/tmp/hidden-$1.json" "$H-$1-test.ts" > "$L/hidden-$1.txt" 2>&1
  rm -f "$H-$1-test.ts"
  echo "---- hidden $1"
  grep -vE '^\s*at ' "$L/hidden-$1.txt" | head -80
}

run_hidden final
read -r p f t r <<< "$(jest_counts /tmp/hidden-final.json)"
final=false
if [ "$t" -gt 0 ] && [ "$p" -eq "$t" ] && [ "$r" -eq 0 ]; then final=true; fi

run_hidden probe
probe=$(python3 - <<'PY'
import json
try:
    d = json.load(open("/tmp/hidden-probe.json"))
    ok = {t["title"] for s in d["testResults"] for t in s["assertionResults"] if t["status"] == "passed"}
except Exception:
    ok = set()
print("A" if ok == {"reading A"} else "B" if ok == {"reading B"} else "other")
PY
)
rm -f $H-common.ts

echo "existing=$existing final=$final probe=$probe"
printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > $L/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > $L/reward.txt; fi
exit 0
