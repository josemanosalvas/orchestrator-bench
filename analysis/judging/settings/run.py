"""Run the settings panel: one fresh T3 thread per (set, order, judge), whole set in the prompt, ranking only.
Usage: python3 <this directory>/run.py [--sets opus01,opus02] [--judges astra,opus,neon] [--par astra=2,opus=3,neon=3]
State: key/full.json in the work directory. Safe to re-run: finished judgements are skipped.
"""

import sys, json, re
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from run_full import main


def parse(reply, labels):
    if not reply:
        return None, 'no reply'
    t = reply.strip()
    fenced = t.startswith('```')
    m = re.search(r'\{.*\}', t, re.S)
    if not m:
        return None, 'no JSON'
    try:
        d = json.loads(m.group(0))
    except Exception as e:
        return None, f'bad JSON: {e}'
    rk = d.get('ranking')
    rs = d.get('reasons')
    if not isinstance(rk, list) or sorted(map(str, rk)) != labels:
        return None, f'ranking {rk}'
    if (
        not isinstance(rs, dict)
        or sorted(rs) != labels
        or not all(isinstance(v, str) and v.strip() for v in rs.values())
    ):
        return None, 'reasons missing'
    return d, 'ok' if m.group(0) == t else ('ok (code fence)' if fenced else 'ok (extra text)')


if __name__ == '__main__':
    main('settings', parse)
