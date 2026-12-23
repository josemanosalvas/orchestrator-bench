"""Blind sets for the scripted sessions (steps 2 and 3): the final tree of each run, as a diff against the start.
Usage: python3 <this directory>/build_session_sets.py <round> <vague|session> <arm/user,arm/user,...> [reps]
One set per task and repeat; candidates are the cells' runs that ended correct and valid."""

import sys, json, random, hashlib, collections, glob
import os as _o, sys as _s

_s.path.insert(0, _o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))))
import paths

H = paths.EVALS_HOME
TASKS = paths.LONG_TASKS
rnd, kind, cells = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
reps = [int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else '1,2,3').split(',')]
last = {}
for l in open(f'{H}/session-results.jsonl'):
    if l.strip():
        d = json.loads(l)
        last[d['run_id']] = d
recs = [r for r in last.values() if r['kind'] == kind]
SEED = f'sbp-council-long/{rnd}'
key = {'seed': SEED, 'sets': {}}
i = 0
skipped = []
for tid in sorted({r['task'] for r in recs}):
    short = (
        next(r for r in recs if r['task'] == tid)['run_id']
        .replace('sbp-sess-', '')
        .split('-base-')[0]
        .split('-ext-')[0]
        .split('-skill-')[0]
    )
    rng = random.Random(f'{SEED}/{short}')
    base = cells[:]
    rng.shuffle(base)
    script = json.load(open(f'{TASKS}/{tid}/session.json'))['turns']
    head = 'The user asked for this work over several messages, in the order below. Each candidate is the final state of the code after all of them, as one diff against the starting code. Judge it against all the messages together; where a later message changes an earlier one, the later one counts.'
    task = head + '\n\n' + '\n\n'.join(f'Message {n + 1}:\n{t["text"]}' for n, t in enumerate(script))
    for rep in reps:
        have = []
        for c in base:
            arm, user = c.split('/')
            r = next(
                (x for x in recs if x['task'] == tid and x['arm'] == arm and x['user'] == user and x['rep'] == rep),
                None,
            )
            if r and not r['void'] and r['resolved']:
                have.append((c, r))
            else:
                skipped.append((short, rep, c))
        if len(have) < 2:
            continue
        k = i % len(have)
        order = have[k:] + have[:k]
        i += 1
        sid = f'{rnd}-{short}-r{rep}'
        parts = [f'<task>\n{task}\n</task>']
        lab = {}
        for j, (c, r) in enumerate(order):
            L = chr(65 + j)
            lab[L] = {'arm': c, 'run_id': r['run_id']}
            files = sorted(glob.glob(f"{H}/results/{r['run_id']}/turns/*/model.patch"))
            patch = open(files[-1], errors='replace').read()
            assert hashlib.sha256(patch.encode()).hexdigest() == r['turns'][-1]['patch']['sha256'], (sid, c)
            parts.append(f'<patch label="{L}">\n{patch.rstrip(chr(10))}\n</patch>')
        body = '\n\n'.join(parts) + '\n'
        for bad in (
            'sbp-long',
            'sbp-sess',
            '/home/',
            '.cache/workspaces',
            'base-pi',
            'ext-pi',
            'skill-t3',
            'base-cc',
            'plan-execute',
        ):
            assert bad not in body, (sid, bad)
        open(f'sets/{sid}.txt', 'w').write(body)
        key['sets'][sid] = {
            'task': tid,
            'short': short,
            'rep': rep,
            'labels': lab,
            'sha256': hashlib.sha256(body.encode()).hexdigest(),
            'chars': len(body),
        }
json.dump(key, open(f'key/{rnd}-key.json', 'w'), indent=1)
S = key['sets']
print(len(S), 'sets;', sum(e['chars'] for e in S.values()), 'chars; skipped', skipped)
pos = collections.Counter((v['arm'], L) for e in S.values() for L, v in e['labels'].items())
for c in cells:
    print(c, [pos[(c, L)] for L in 'ABCDEF'[: len(cells)]])
