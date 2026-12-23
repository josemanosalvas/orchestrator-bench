"""Locations shared by the council scripts. Standard library only.

Everything that used to be a hard-coded home-directory path is supplied by
environment variables. Values that can be missing are resolved lazily: importing
this module never fails, and reading a name whose variable is unset raises an
error that names the variable.

  PLAN_EXECUTE_EVALS_HOME   directory holding sbp-results.jsonl, reb-results.jsonl,
                            long-results.jsonl, session-results.jsonl and results/
                            (in the archive: the first worker's workspaces/ directory)
  SWEBENCH_PRO_TASKS        checkout of scaleapi/SWE-bench_Pro-os, v2/tasks
  SWE_REBENCH_TASKS         adapted SWE-rebench tasks, v2/tasks
  LONG_TASKS                the long-tasks repository, v2/tasks
  T3_STATE_DB               T3 state database (default ~/.t3/userdata/statev2.sqlite)
  T3_BIN                    the t3 executable (default t3 from PATH)
  JUDGE_CWD                 directory the judge threads are started in (default: cwd)
  HARD51_ORDER              hard51-order.tsv (default <EVALS_HOME>/sbp-queue/hard51-order.tsv)
  TASKS_TSV                 long-task list (default <EVALS_HOME>/sbp-long/tasks.tsv)

The councils keep their working state (key/, sets/, stage/) in the current
working directory; run each script from a work directory.
"""

import os


def _need(name):
    v = os.environ.get(name)
    if not v:
        raise RuntimeError(f'environment variable {name} is not set')
    return v


def evals_home():
    v = os.environ.get('PLAN_EXECUTE_EVALS_HOME')
    if v:
        return v
    raise RuntimeError('set PLAN_EXECUTE_EVALS_HOME to the directory holding the result records')


def swebench_pro_tasks():
    return _need('SWEBENCH_PRO_TASKS')


def swe_rebench_tasks():
    return _need('SWE_REBENCH_TASKS')


def long_tasks():
    return _need('LONG_TASKS')


def hard51_order():
    return os.environ.get('HARD51_ORDER') or os.path.join(evals_home(), 'sbp-queue', 'hard51-order.tsv')


def long_tasks_tsv():
    return os.environ.get('TASKS_TSV') or os.path.join(evals_home(), 'sbp-long', 'tasks.tsv')


T3_STATE_DB = os.environ.get('T3_STATE_DB') or os.path.expanduser('~/.t3/userdata/statev2.sqlite')
T3_BIN = os.environ.get('T3_BIN') or 't3'
JUDGE_CWD = os.environ.get('JUDGE_CWD') or os.getcwd()

_LAZY = {
    'EVALS_HOME': evals_home,
    'SWEBENCH_PRO_TASKS': swebench_pro_tasks,
    'SWE_REBENCH_TASKS': swe_rebench_tasks,
    'LONG_TASKS': long_tasks,
    'HARD51_ORDER': hard51_order,
    'LONG_TASKS_TSV': long_tasks_tsv,
}


def __getattr__(name):
    if name in _LAZY:
        return _LAZY[name]()
    raise AttributeError(name)
