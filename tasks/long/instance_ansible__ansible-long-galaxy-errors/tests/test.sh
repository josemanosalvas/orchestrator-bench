#!/bin/bash
# The Galaxy unit tests as they are at the base commit, and the completeness check.
RESET_PATHS="test/units"
TEST_FORMAT=pytest
MIN_PASSED=309
run_tests() {
  python -m pytest -p no:cacheprovider -c test/lib/ansible_test/_data/pytest/config/default.ini --rootdir "$PWD" -v \
    test/units/galaxy/ test/units/cli/test_galaxy.py test/units/cli/galaxy/ 2>&1
}
. /tests/verify.sh
