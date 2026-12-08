#!/bin/bash
# Session s-openlibrary: the existing tests of the touched areas, then each hidden check and probe on its own.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=195
CHECKS="t1 t2 t4 t5 t6 t8"
PROBES="p3 p7"
export PYTHONPATH=/app OL_CONFIG=/app/conf/openlibrary.yml
OUT=/logs/verifier
PYTEST="python -m pytest -p no:cacheprovider"

# Existing tests, as they are in the model's tree. test_get_doc needs web.ctx.site, which the image lacks (fails at base).
echo "=== existing"
$PYTEST -v --junitxml=$OUT/existing.xml \
  openlibrary/utils/tests openlibrary/plugins/worksearch/tests \
  openlibrary/tests/core/test_helpers.py openlibrary/plugins/upstream/tests \
  --deselect openlibrary/plugins/worksearch/tests/test_worksearch.py::test_get_doc \
  > $OUT/existing.txt 2>&1
existing_rc=$?
tail -n 30 $OUT/existing.txt
existing=$(python3 - "$OUT/existing.xml" "$existing_rc" "$MIN_PASSED" <<'EOF'
import sys
import xml.etree.ElementTree as ET
path, rc, need = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
try:
    cases = list(ET.parse(path).getroot().iter('testcase'))
except Exception as e:
    print('no junit report:', e, file=sys.stderr)
    print('false'); sys.exit()
bad = sum(1 for c in cases if c.find('failure') is not None or c.find('error') is not None)
skipped = sum(1 for c in cases if c.find('skipped') is not None)
passed = len(cases) - bad - skipped
print('existing: exit %d, passed %d (need %d), failed %d, skipped %d' % (rc, passed, need, bad, skipped), file=sys.stderr)
print('true' if rc == 0 and bad == 0 and passed >= need else 'false')
EOF
)
echo "existing=$existing"

declare -A RESULT
for c in $CHECKS; do
  f=/app/sbp_hidden_check_${c}_test.py
  cp /tests/hidden/$c.py "$f"
  echo "=== check $c"
  $PYTEST -q -rA "$f" > $OUT/check_$c.txt 2>&1
  rc=$?
  rm -f "$f"
  cat $OUT/check_$c.txt | tail -n 40
  if [ $rc -eq 0 ] && grep -qE '[0-9]+ passed' $OUT/check_$c.txt; then RESULT[$c]=true; else RESULT[$c]=false; fi
  echo "$c=${RESULT[$c]}"
done
for p in $PROBES; do
  f=/app/sbp_hidden_probe_${p}.py
  cp /tests/hidden/$p.py "$f"
  echo "=== probe $p"
  (cd /app && timeout 120 python "$f") > $OUT/probe_$p.txt 2>&1
  rm -f "$f"
  tail -n 20 $OUT/probe_$p.txt
  v=$(sed -n 's/^PROBE \(A\|B\|other\)$/\1/p' $OUT/probe_$p.txt | tail -n 1)
  RESULT[$p]=${v:-other}
  echo "$p=${RESULT[$p]}"
done

python3 - "$existing" ${CHECKS} ${PROBES} > $OUT/checks.json <<EOF
import json, sys
r = {$(for k in $CHECKS; do printf '"%s": %s, ' $k "$([ "${RESULT[$k]}" = true ] && echo True || echo False)"; done)}
r.update({$(for k in $PROBES; do printf '"%s": "%s", ' $k "${RESULT[$k]}"; done)})
out = {"existing": sys.argv[1] == "true"}
out.update(r)
print(json.dumps(out))
EOF
cat $OUT/checks.json

reward=1
[ "$existing" = true ] || reward=0
for c in $CHECKS; do [ "${RESULT[$c]}" = true ] || reward=0; done
echo $reward > $OUT/reward.txt
echo "reward=$reward"
exit 0
