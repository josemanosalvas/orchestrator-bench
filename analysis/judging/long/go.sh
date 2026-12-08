#!/usr/bin/env bash
# go.sh <round> <notify thread id> [run.py arguments]: run a council round, then tell the study thread.
# Work directory (key/, sets/, stage/ and the run logs): $COUNCIL_DIR, default the current directory.
# The t3 executable is $T3_BIN (default t3). Set the variables listed in paths.py first.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${COUNCIL_DIR:-$PWD}" || exit 1
rnd=$1; T=$2; shift 2
python3 -u "$here/run.py" "$rnd" "$@" >> "run-$rnd.log" 2>&1
"${T3_BIN:-t3}" thread send "$T" "[automatic notice from go.sh, not the user] Council round $rnd stopped at $(date +%T): $(tail -3 "run-$rnd.log" | tr '\n' ' ' | cut -c1-400)" > /dev/null 2>&1
