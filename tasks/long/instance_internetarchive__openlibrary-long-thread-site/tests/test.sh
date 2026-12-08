#!/bin/bash
# The import tests (the package's own tests as the change left them, the others as at the base commit)
# and the completeness check.
RESET_PATHS="openlibrary/plugins/importapi/tests openlibrary/tests/catalog :(glob)openlibrary/catalog/merge/test_*.py"
TEST_FORMAT=pytest
MIN_PASSED=138
run_tests() {
  export PYTHONPATH="$PWD" OL_CONFIG="$PWD/conf/openlibrary.yml"
  pytest -p no:cacheprovider -v openlibrary/catalog/add_book/tests openlibrary/plugins/importapi/tests \
    openlibrary/catalog/merge openlibrary/tests/catalog 2>&1
}
. /tests/verify.sh
