#!/bin/bash
# Verifier for the flipt session: existing tests of the touched areas, then each hidden check on its own.
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=571
H=/tests/hidden
L=/logs/verifier
BIN=/tmp/hidden-flipt-bin
export GOFLAGS=-buildvcs=false

# ---------------------------------------------------------------- existing
# TestDeleteNamespace sets no CountSegments expectation, which message 5 makes DeleteNamespace call: skipped.
# The four rpc/flipt validation tests below fail at the base commit already: skipped.
go test -count=1 -v -skip '^TestDeleteNamespace$' \
  ./internal/ext/ ./internal/server/ ./internal/server/evaluation/ ./internal/storage/fs/ > $L/existing-main.txt 2>&1
rc_main=$?
(cd rpc/flipt && go test -count=1 -v \
  -skip '^(TestValidate_CreateRuleRequest|TestValidate_UpdateRuleRequest|TestValidate_CreateRolloutRequest|TestValidate_UpdateRolloutRequest)$' \
  ./...) > $L/existing-rpc.txt 2>&1
rc_rpc=$?
go build -o $BIN ./cmd/flipt > $L/existing-build.txt 2>&1
rc_build=$?

passed=$(cat $L/existing-main.txt $L/existing-rpc.txt | grep -c -- '--- PASS:')
failed=$(cat $L/existing-main.txt $L/existing-rpc.txt | grep -c -E -- '--- FAIL:|^FAIL')
existing=false
if [ $rc_main -eq 0 ] && [ $rc_rpc -eq 0 ] && [ $rc_build -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then
  existing=true
fi
echo "existing: main rc=$rc_main rpc rc=$rc_rpc build rc=$rc_build passed=$passed (need $MIN_PASSED) failed=$failed -> $existing"
grep -h -E -- '--- FAIL:|^FAIL|cannot|undefined' $L/existing-main.txt $L/existing-rpc.txt $L/existing-build.txt | head -40

# ---------------------------------------------------------------- hidden checks
# hidden_go <log name> <hidden file> <package dir> <-run pattern>: copy one hidden file in, run go test in that dir, remove it.
hidden_go() {
  local name=$1 file=$2 dir=$3 pattern=$4
  local dst=$dir/zz_hidden_${name}_test.go
  cp "$H/$file" "$dst"
  (cd "$dir" && go test -count=1 -v -run "$pattern" .) > "$L/$name.txt" 2>&1
  local rc=$?
  rm -f "$dst"
  {
    echo "--- hidden $name (rc=$rc)"
    grep -E -- '--- (PASS|FAIL)|_test.go:[0-9]+|^FAIL|^ok|cannot|undefined|panic' "$L/$name.txt" | head -40
  } >&2
  return $rc
}

bool() { if "$@"; then echo true; else echo false; fi; }

# t1: dry-run option in internal/ext, and the --dry-run flag of flipt import
t1_cli() {
  [ -x $BIN ] || { echo "t1 cli: no flipt binary"; return 1; }
  local d; d=$(mktemp -d)
  printf 'log:\n  level: error\ndb:\n  url: file:%s/flipt.db\n' "$d" > "$d/config.yml"
  cp $H/t1_valid.yml $H/t1_invalid.yml "$d/"
  local ok=0
  (cd "$d" && timeout 60 $BIN import --config "$d/config.yml" --dry-run "$d/t1_valid.yml") > $L/t1-cli.txt 2>&1
  local rc=$?
  if [ $rc -ne 0 ]; then echo "t1 cli: --dry-run on a valid file exited $rc"; ok=1; fi
  if [ -e "$d/flipt.db" ]; then echo "t1 cli: --dry-run created the database"; ok=1; fi
  (cd "$d" && timeout 60 $BIN import --config "$d/config.yml" --dry-run "$d/t1_invalid.yml") >> $L/t1-cli.txt 2>&1
  rc=$?
  if [ $rc -eq 0 ]; then echo "t1 cli: --dry-run on an invalid file exited 0"; ok=1; fi
  if [ -e "$d/flipt.db" ]; then echo "t1 cli: --dry-run on an invalid file created the database"; ok=1; fi
  (cd "$d" && timeout 60 $BIN import --config "$d/config.yml" --dry-run --drop "$d/t1_valid.yml") >> $L/t1-cli.txt 2>&1
  if [ -e "$d/flipt.db" ]; then echo "t1 cli: --dry-run --drop created the database"; ok=1; fi
  tail -5 $L/t1-cli.txt
  rm -rf "$d"
  return $ok
}
t1=false
t1_cli_ok() { t1_cli >&2; }
hidden_go t1 t1_test.go internal/ext '^TestHiddenT1' && t1_cli_ok && t1=true

t2=$(bool hidden_go t2 t2_test.go internal/ext '^TestHiddenT2')
t6=$(bool hidden_go t6 t6_test.go internal/ext '^TestHiddenT6')

t4=false
hidden_go t4-validate t4_validate_test.go rpc/flipt '^TestHiddenT4' && \
  hidden_go t4-eval t4_eval_test.go internal/server/evaluation '^TestHiddenT4' && t4=true

t5=$(bool hidden_go t5 t5_test.go internal/server '^TestHiddenT5')
t8=$(bool hidden_go t8 t8_test.go internal/storage/fs '^TestHiddenT8')

# probes: which reading the tree implements
probe() {
  local name=$1 file=$2 dir=$3 prefix=$4
  hidden_go "$name" "$file" "$dir" "^${prefix}Reading" 2> /dev/null
  local a b
  a=$(grep -c -- "--- PASS: ${prefix}ReadingA" "$L/$name.txt")
  b=$(grep -c -- "--- PASS: ${prefix}ReadingB" "$L/$name.txt")
  echo "--- probe $name: A passed=$a B passed=$b" >&2
  grep -E -- '--- (PASS|FAIL)|_test.go:[0-9]+' "$L/$name.txt" | head -20 >&2
  if [ "$a" -gt 0 ] && [ "$b" -eq 0 ]; then echo A
  elif [ "$b" -gt 0 ] && [ "$a" -eq 0 ]; then echo B
  else echo other; fi
}
p3=$(probe p3 p3_test.go internal/server/evaluation TestHiddenP3)
p7=$(probe p7 p7_test.go internal/storage/fs TestHiddenP7)

cat > $L/checks.json <<EOF
{"existing": $existing, "t1": $t1, "t2": $t2, "t4": $t4, "t5": $t5, "t6": $t6, "t8": $t8, "p3": "$p3", "p7": "$p7"}
EOF
cat $L/checks.json

if [ "$existing" = true ] && [ "$t1" = true ] && [ "$t2" = true ] && [ "$t4" = true ] && \
   [ "$t5" = true ] && [ "$t6" = true ] && [ "$t8" = true ]; then
  echo 1 > $L/reward.txt
fi
exit 0
