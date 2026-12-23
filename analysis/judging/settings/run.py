"""Run the settings panel: one fresh T3 thread per (set, order, judge), whole set in the prompt, ranking only.
Usage: python3 <this directory>/run.py [--sets opus01,opus02] [--judges astra,opus,neon] [--par astra=2,opus=3,neon=3]
State: key/full.json in the work directory. Safe to re-run: finished judgements are skipped.
The thread handling, the tool check and the retries are those of reb/run_full.py."""

import sys, json, os, re, threading

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(os.path.dirname(HERE), 'reb')]
import run_full as R

sys.path.insert(0, HERE)
from importlib import util

_s = util.spec_from_file_location('settings_rubric', os.path.join(HERE, 'rubric.py'))
rubric = util.module_from_spec(_s)
_s.loader.exec_module(rubric)
JUDGES = json.load(open(os.path.join(os.path.dirname(HERE), 'judges.json')))['judges']
R.TARGET = {k: (v['provider'], v['model'], v['option']) for k, v in JUDGES.items()}


def prompt(s, o):
    key = json.load(open('key/sets-key.json'))['sets']
    labels = sorted(key[s]['orders'][o]['labels'])
    return R.PRE_TEXT + rubric.HEAD.format(n=len(labels), labels=', '.join(labels)) + open(
        f'sets/{s}-order{o}.txt'
    ).read() + R.POST_TEXT, labels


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


import inline

R.PRE_TEXT = inline.PRE
R.POST_TEXT = inline.POST
R.prompt = prompt
R.parse = parse
if __name__ == '__main__':
    man = json.load(open(R.MAN))
    sets = R.arg('--sets', None)
    judges = R.arg('--judges', 'astra,opus,neon').split(',')
    par = dict(x.split('=') for x in R.arg('--par', 'astra=2,opus=3,neon=3').split(','))
    tries = lambda e: sum(not a.get('note', '').startswith('run failed') for a in e.get('attempts', []))
    ths = []
    for j in judges:
        q = [
            k
            for k, e in sorted(man.items())
            if e['judge'] == j and not e.get('done') and tries(e) < 3 and (not sets or e['set'] in sets.split(','))
        ]
        st = {'stop': False, 'consec': 0}
        print(j, 'queued', len(q), flush=True)
        for _ in range(int(par.get(j, 1))):
            t = threading.Thread(target=R.worker, args=(man, j, q, st))
            t.start()
            ths.append(t)
    for t in ths:
        t.join()
    print('done:', sum(bool(e.get('done')) for e in man.values()), 'of', len(man), flush=True)
