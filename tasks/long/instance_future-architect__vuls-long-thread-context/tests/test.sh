#!/bin/bash
# Build, vet and the tests of the touched packages as they are at the base commit, and the completeness check.
RESET_PATHS=":(glob)**/*_test.go"
TEST_FORMAT=go
MIN_PASSED=128
run_tests() {
  go build -buildvcs=false ./... 2>&1 || return 1
  go vet ./detector/ ./oval/ ./gost/ ./subcmds/ ./server/ 2>&1 || return 1
  go test -v ./detector/... ./oval/... ./gost/... ./subcmds/... ./server/... ./reporter/... ./models/... 2>&1
}
. /tests/verify.sh
