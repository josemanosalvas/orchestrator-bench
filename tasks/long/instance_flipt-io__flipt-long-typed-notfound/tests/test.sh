#!/bin/bash
# The storage and server tests as they are at the base commit, and the completeness check.
RESET_PATHS=":(glob)**/*_test.go"
TEST_FORMAT=go
MIN_PASSED=797
run_tests() { go test -v ./errors/... ./internal/storage/... ./internal/server/... 2>&1; }
. /tests/verify.sh
