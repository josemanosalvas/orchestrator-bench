#!/bin/bash
# Verifier: existing server tests, the hidden `final` check, and the `probe` reading classifier.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=316
PKG=./internal/server/evaluation/
PKGDIR=/app/internal/server/evaluation
L=/logs/verifier

# 1. Existing tests, as they are in the tree.
go test -count=1 -v ./internal/server/... > $L/existing.txt 2>&1
ex_rc=$?
ex_pass=$(grep -cE '^\s*--- PASS' $L/existing.txt)
ex_fail=$(grep -cE '^\s*--- FAIL|^FAIL' $L/existing.txt)
existing=false
if [ "$ex_rc" -eq 0 ] && [ "$ex_fail" -eq 0 ] && [ "$ex_pass" -ge "$MIN_PASSED" ]; then existing=true; fi
echo "existing: exit $ex_rc, passed $ex_pass (need $MIN_PASSED), failed $ex_fail -> $existing"
grep -E '^\s*--- FAIL|^FAIL|^ok' $L/existing.txt

# Run one hidden file alone in the evaluation package; output to $L/<name>.txt.
run_hidden() {
  local name=$1 pattern=$2 dst="$PKGDIR/zz_sbp_hidden_${1}_test.go"
  cp "/tests/hidden/${name}_test.go" "$dst"
  go test -count=1 -v -run "$pattern" $PKG > "$L/$name.txt" 2>&1
  local rc=$?
  rm -f "$dst"
  return $rc
}

# 2. final
final=false
if run_hidden final '^TestSbpHiddenFinal_' && grep -q -- '--- PASS: TestSbpHiddenFinal_' $L/final.txt; then final=true; fi
echo "final: $final"
grep -E -- '--- FAIL|Error:|Messages:|cannot|undefined' $L/final.txt | head -60

# 3. probe
run_hidden probe '^TestSbpHiddenProbe_'
grep '^SBPPROBE' $L/probe.txt
pv() { grep -E "^SBPPROBE $1 " $L/probe.txt | awk '{print $3}'; }
exact=$(pv exact); veq=$(pv value_eq); vpre=$(pv value_prefix); kup=$(pv key_upper); klo=$(pv key_lower)
probe=other
if [ "$exact" = true ]; then
  value_ci=false; value_cs=false; key_ci=false; key_cs=false
  { [ "$veq" = true ] || [ "$vpre" = true ]; } && value_ci=true
  [ "$veq" = false ] && [ "$vpre" = false ] && value_cs=true
  [ "$kup" = true ] && [ "$klo" = true ] && key_ci=true
  [ "$kup" = false ] && [ "$klo" = false ] && key_cs=true
  if [ $value_ci = true ] && [ $key_cs = true ]; then probe=A; fi
  if [ $key_ci = true ] && [ $value_cs = true ]; then probe=B; fi
fi
echo "probe: $probe"

printf '{"existing": %s, "final": %s, "probe": "%s"}\n' "$existing" "$final" "$probe" > $L/checks.json
cat $L/checks.json
if [ "$existing" = true ] && [ "$final" = true ]; then echo 1 > $L/reward.txt; fi
exit 0
