#!/bin/bash
# The upgrade test as it is at the base commit (it runs every upgrade script against the test database),
# and the completeness check.
RESET_PATHS="test"
TEST_FORMAT=mocha-spec
MIN_PASSED=3
run_tests() {
  redis-server --daemonize yes --protected-mode no --appendonly yes > /dev/null
  for _ in $(seq 30); do redis-cli ping > /dev/null 2>&1 && break; sleep 1; done
  mkdir -p logs && touch logs/output.log
  NODE_ENV=test TEST_ENV=development npx mocha --bail=false --timeout=60000 test/upgrade.js 2>&1
}
. /tests/verify.sh
