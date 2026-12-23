import json, os
import os as _o, sys as _s

_s.path.insert(0, _o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))))
import paths

REC = os.path.join(paths.EVALS_HOME, 'sbp-results.jsonl')
RES = os.path.join(paths.EVALS_HOME, 'results')


def tasks_dir():
    return paths.SWEBENCH_PRO_TASKS  # resolved on use, so importing needs no task checkout


ARMS = ['base-pi', 'ext-pi', 'base-pi-sonnet', 'ext-pi-opus-luna-max']
NAME = {
    'base-pi': 'Opus alone',
    'ext-pi': 'Opus → Sonnet',
    'base-pi-sonnet': 'Sonnet alone',
    'ext-pi-opus-luna-max': 'Opus → Luna',
}


def records():
    last = {}
    with open(REC) as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            d = json.loads(line)
            last[d['run_id']] = d
    out = [d for d in last.values() if d.get('hard51') is True and d.get('arm') in ARMS]
    return out


def valid(recs):
    return [d for d in recs if not d.get('void')]
