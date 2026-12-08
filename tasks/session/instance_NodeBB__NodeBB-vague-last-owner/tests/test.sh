#!/bin/bash
# v-nodebb: the sole owner leaving a group. existing = test/groups.js as in the tree;
# final and probe = hidden mocha files, each run on its own.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=127
L=/logs/verifier

redis-server --daemonize yes --protected-mode no --appendonly no --save '' --dir /tmp > /dev/null
for _ in $(seq 30); do redis-cli ping > /dev/null 2>&1 && break; sleep 1; done
mkdir -p logs && touch logs/output.log

run_mocha() { # <test file> <output file>
  NODE_ENV=test TEST_ENV=development timeout 1200 npx mocha --bail=false --timeout=60000 --exit "$1" > "$2" 2>&1
}
count() { # <word> <output file>
  local n
  n=$(grep -E "^\s*[0-9]+ $1\b" "$2" | tail -1 | grep -oE '[0-9]+' | head -1)
  echo "${n:-0}"
}

# existing
run_mocha test/groups.js $L/existing.txt
rc=$?
passed=$(count passing $L/existing.txt)
failed=$(count failing $L/existing.txt)
existing=false
if [ "$rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then existing=true; fi
echo "existing: exit $rc, passing $passed (need $MIN_PASSED), failing $failed -> $existing"

# final
F=test/zz-hidden-vnb-final-check.js
cp /tests/hidden/final.js $F
run_mocha $F $L/final.txt
rc=$?
rm -f $F
fp=$(count passing $L/final.txt)
ff=$(count failing $L/final.txt)
final=false
if [ "$rc" -eq 0 ] && [ "$ff" -eq 0 ] && [ "$fp" -eq 2 ]; then final=true; fi
echo "final: exit $rc, passing $fp, failing $ff -> $final"
grep -E "AssertionError|Error:|^\s+[0-9]+\) " $L/final.txt | head -20

# probe
P=test/zz-hidden-vnb-probe-check.js
cp /tests/hidden/probe.js $P
echo other > $L/probe.txt
PROBE_OUT=$L/probe.txt run_mocha $P $L/probe-run.txt
rm -f $P
probe=$(tr -d '[:space:]' < $L/probe.txt)
case "$probe" in A|B) ;; *) probe=other ;; esac
grep -E "^probe:" $L/probe-run.txt
echo "probe: $probe"

printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > $L/checks.json
cat $L/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > $L/reward.txt; fi
exit 0
