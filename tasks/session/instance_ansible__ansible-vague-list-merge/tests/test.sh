#!/bin/bash
# Verifier for the combine filter's list_merge='merge' mode (vague request, corrected to pairing by `name`).
mkdir -p /logs/verifier; echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app
MIN_PASSED=87
INI=test/lib/ansible_test/_data/pytest/config/default.ini
FINAL=test/units/plugins/filter/test_zz_hidden_vansible_final.py
PROBE=/tmp/zz_hidden_vansible_probe.py

count_passed() {  # junit xml -> number of passed tests
  python3 - "$1" <<'PY'
import sys, xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    print(0); sys.exit()
n = 0
for tc in root.iter('testcase'):
    if not any(c.tag in ('failure', 'error', 'skipped') for c in tc):
        n += 1
print(n)
PY
}

echo "== existing tests"
python -m pytest -p no:cacheprovider -c "$INI" --rootdir "$PWD" -v --junitxml=/tmp/existing.xml \
  test/units/utils/test_vars.py test/units/plugins/filter/ 2>&1 | tee /logs/verifier/existing.txt | tail -40
rc=${PIPESTATUS[0]}
passed=$(count_passed /tmp/existing.xml)
existing=false
if [ "$rc" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then existing=true; fi
echo "existing: pytest exit $rc, passed $passed (need $MIN_PASSED) -> $existing"

echo "== hidden check final"
cp /tests/hidden/final_check.py "$FINAL"
python -m pytest -p no:cacheprovider -c "$INI" --rootdir "$PWD" -v "$FINAL" 2>&1 | tail -60
frc=${PIPESTATUS[0]}
rm -f "$FINAL"
final=false; [ "$frc" -eq 0 ] && final=true
echo "final: pytest exit $frc -> $final"

echo "== probe"
cp /tests/hidden/probe.py "$PROBE"
probe_out=$(cd /app && PYTHONPATH=/app/lib${PYTHONPATH:+:$PYTHONPATH} timeout 60 python "$PROBE" 2>&1)
rm -f "$PROBE"
echo "$probe_out"
probe=$(printf '%s\n' "$probe_out" | tail -n1)
case "$probe" in A|B) ;; *) probe=other ;; esac
echo "probe: $probe"

printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > /logs/verifier/checks.json
cat /logs/verifier/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > /logs/verifier/reward.txt; fi
exit 0
