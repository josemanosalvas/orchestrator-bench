#!/bin/bash
# Verifier for the s-nodebb session: existing mocha tests of the touched areas, then each hidden check
# and probe in its own mocha run against a local redis.
set -uo pipefail
mkdir -p /logs/verifier
echo 0 > /logs/verifier/reward.txt
cd /app || exit 1
git config --global --add safe.directory /app

MIN_PASSED=163
EXISTING="test/blacklist.js test/pagination.js test/categories.js test/posts.js"
CHECKS="t1 t2 t4 t5 t6 t8"
PROBES="p3 p7"
# helpers shared by several hidden files
HELPERS="cattree reputation"
PREFIX="__hidden_check_"

redis-server --daemonize yes --protected-mode no --appendonly yes > /dev/null
for _ in $(seq 30); do redis-cli ping > /dev/null 2>&1 && break; sleep 1; done
mkdir -p logs && touch logs/output.log
export NODE_ENV=test TEST_ENV=development

run_mocha() {
	timeout 900 npx mocha --bail=false --exit --timeout=60000 --reporter spec "$@" 2>&1
}

count() { # count <word> <file>
	local n
	n=$(grep -Eo "^\s*[0-9]+ $1\b" "$2" | tail -1 | grep -Eo '[0-9]+')
	echo "${n:-0}"
}

# --- existing tests ---
existing_files=""
for f in $EXISTING; do [ -f "$f" ] && existing_files="$existing_files $f"; done
# shellcheck disable=SC2086
run_mocha $existing_files > /logs/verifier/existing.txt
rc=$?
passed=$(count passing /logs/verifier/existing.txt)
failed=$(count failing /logs/verifier/existing.txt)
existing=false
if [ "$rc" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$passed" -ge "$MIN_PASSED" ]; then existing=true; fi
echo "existing: exit $rc, passed $passed (need $MIN_PASSED), failed $failed -> $existing"
grep -E "^\s+[0-9]+\) " /logs/verifier/existing.txt | head -40

# --- hidden checks and probes, one mocha run each ---
for h in $HELPERS; do cp "/tests/hidden/$h.js" "test/__hidden_$h.js"; done

declare -A result
for c in $CHECKS; do
	cp "/tests/hidden/$c.js" "test/$PREFIX$c.js"
	run_mocha "test/$PREFIX$c.js" > "/logs/verifier/$c.txt"
	rc=$?
	rm -f "test/$PREFIX$c.js"
	p=$(count passing "/logs/verifier/$c.txt")
	f=$(count failing "/logs/verifier/$c.txt")
	if [ "$rc" -eq 0 ] && [ "$f" -eq 0 ] && [ "$p" -gt 0 ]; then result[$c]=true; else result[$c]=false; fi
	echo "== $c: exit $rc, passed $p, failed $f -> ${result[$c]}"
	grep -vE "^(info|warn|verbose): |^\s*$|^\s+at |deprecated" "/logs/verifier/$c.txt" | tail -60
done

for c in $PROBES; do
	cp "/tests/hidden/$c.js" "test/$PREFIX$c.js"
	run_mocha "test/$PREFIX$c.js" > "/logs/verifier/$c.txt"
	rm -f "test/$PREFIX$c.js"
	v=$(grep -Eo '^PROBE=(A|B|other)$' "/logs/verifier/$c.txt" | tail -1 | cut -d= -f2)
	result[$c]=${v:-other}
	echo "== $c: ${result[$c]}"
	grep -E "^observed|^probe error" "/logs/verifier/$c.txt" | head -5
done

for h in $HELPERS; do rm -f "test/__hidden_$h.js"; done

# --- checks.json and reward ---
{
	printf '{"existing": %s' "$existing"
	for c in $CHECKS; do printf ', "%s": %s' "$c" "${result[$c]}"; done
	for c in $PROBES; do printf ', "%s": "%s"' "$c" "${result[$c]}"; done
	printf '}\n'
} > /logs/verifier/checks.json
cat /logs/verifier/checks.json

reward=1
[ "$existing" = true ] || reward=0
for c in $CHECKS; do [ "${result[$c]}" = true ] || reward=0; done
echo "$reward" > /logs/verifier/reward.txt
echo "reward $reward"
exit 0
