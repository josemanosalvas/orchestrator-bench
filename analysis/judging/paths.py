"""Locations shared by the council scripts, from the environment variables listed in README.md.

Importing this module never fails: reading a name whose variable is unset raises an error that names the variable.
The councils keep their working state (key/, sets/, stage/) in the current directory: run each script from a work
directory.
"""

import fcntl, os


def need(name):
    v = os.environ.get(name)
    if not v:
        raise RuntimeError(f'environment variable {name} is not set')
    return v


T3_STATE_DB = os.environ.get('T3_STATE_DB') or os.path.expanduser('~/.t3/userdata/statev2.sqlite')
T3_BIN = os.environ.get('T3_BIN') or 't3'
JUDGE_CWD = os.environ.get('JUDGE_CWD') or os.getcwd()

_locks = []


def only_process(state):
    """Stop unless this is the only process that writes this state file: each one saves the whole file from memory."""
    f = open(state + '.lock', 'w')
    try:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit(f'another process is judging with {state}: wait for it to end')
    _locks.append(f)  # an open file keeps the lock


_HOME = 'PLAN_EXECUTE_EVALS_HOME'
_LAZY = {
    'EVALS_HOME': lambda: need(_HOME),
    'SWEBENCH_PRO_TASKS': lambda: need('SWEBENCH_PRO_TASKS'),
    'SWE_REBENCH_TASKS': lambda: need('SWE_REBENCH_TASKS'),
    'LONG_TASKS': lambda: need('LONG_TASKS'),
    'HARD51_ORDER': lambda: os.environ.get('HARD51_ORDER') or os.path.join(need(_HOME), 'sbp-queue/hard51-order.tsv'),
    'LONG_TASKS_TSV': lambda: os.environ.get('TASKS_TSV') or os.path.join(need(_HOME), 'sbp-long/tasks.tsv'),
}


def __getattr__(name):
    if name in _LAZY:
        return _LAZY[name]()
    raise AttributeError(name)
