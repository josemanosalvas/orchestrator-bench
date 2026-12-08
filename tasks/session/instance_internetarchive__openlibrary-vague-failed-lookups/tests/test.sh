#!/bin/bash
# Verifier: the existing cache and vendors tests, then each hidden check on its own.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app
git config --global --add safe.directory '*' 2>/dev/null || true

MIN_PASSED=26
export PYTHONPATH="$PWD" OL_CONFIG="$PWD/conf/openlibrary.yml"
HD=openlibrary/tests/core
PY="pytest -p no:cacheprovider -v"

# existing
echo "== existing"
$PY openlibrary/tests/core/test_cache.py openlibrary/tests/core/test_vendors.py > /logs/verifier/existing.txt 2>&1
ex_rc=$?
passed=$(grep -cE '::.* PASSED' /logs/verifier/existing.txt)
failed=$(grep -cE '::.* (FAILED|ERROR)|^ERROR ' /logs/verifier/existing.txt)
tail -n 30 /logs/verifier/existing.txt
existing=false
if [ "$ex_rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then existing=true; fi
echo "existing: rc $ex_rc, passed $passed (need $MIN_PASSED), failed $failed -> $existing"

cp /tests/hidden/vol_hidden_support.py "$HD/"
run_check() {  # run_check <hidden test file>
  cp "/tests/hidden/$1" "$HD/$1"
  echo "== hidden $1"
  $PY "$HD/$1" 2>&1 | tail -n 60
  local rc=${PIPESTATUS[0]}
  rm -f "$HD/$1"
  return "$rc"
}

final=false
if run_check test_vol_hidden_final_cache.py && run_check test_vol_hidden_final_vendors.py; then final=true; fi

echo "== probe"
cp /tests/hidden/vol_hidden_probe.py "$HD/"
probe=$(timeout 120 python3 "$HD/vol_hidden_probe.py" 2>/logs/verifier/probe-stderr.txt | tail -n 1)
cat /logs/verifier/probe-stderr.txt | tail -n 20
case "$probe" in A|B) ;; *) probe=other ;; esac
echo "probe: $probe"

rm -f "$HD/vol_hidden_probe.py" "$HD/vol_hidden_support.py"
rm -rf "$HD/__pycache__/"*vol_hidden* 2>/dev/null

printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > /logs/verifier/checks.json
cat /logs/verifier/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > /logs/verifier/reward.txt; fi
exit 0
