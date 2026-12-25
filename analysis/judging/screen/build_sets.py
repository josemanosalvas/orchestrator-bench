"""Blind sets for the thinking-level screen: per task, the resolved patches of the four screen
arms plus two anchors from HARD-51 (repeat 1). No reference fix. Two seeded orders, neutral labels.
The key (label -> arm, run id) goes to key/, never into a set."""

import json, os, random, hashlib, collections
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import paths

REC = os.path.join(paths.EVALS_HOME, 'sbp-results.jsonl')
RES = os.path.join(paths.EVALS_HOME, 'results')
TASKS = paths.SWEBENCH_PRO_TASKS
SEED = 'sbp-council-screen-2026-12-06'
ARMS = [
    'base-pi',
    'ext-pi',
    'base-pi-opus-medium',
    'ext-pi-opus-sonnet-high',
    'ext-pi-opus-medium-sonnet-high',
    'base-pi-sonnet-high',
]
last = {}
for line in open(REC):
    if line.strip():
        d = json.loads(line)
        last[d['run_id']] = d
order = [l.split('\t') for l in open(paths.HARD51_ORDER).read().strip().split('\n')][:15]


def derange(o, rng):
    while True:
        p = o[:]
        rng.shuffle(p)
        if all(a != b for a, b in zip(p, o)):
            return p


key = {'seed': SEED, 'sets': {}}
man = {}
for i, (short, t) in enumerate(order):
    sid = f's{i + 1:02d}'
    runs = {}
    for a in ARMS:
        d = last.get(f'sbp-h51-{short}-{a}-r1')
        if d and d['resolved'] and not d.get('void') and d['task'] == t:
            runs[a] = d
    arms = [a for a in ARMS if a in runs]
    if len(arms) < 2:
        print(sid, short, 'skipped: fewer than two patches to compare')
        continue
    rng = random.Random(f'{SEED}/{t}')
    o1 = arms[:]
    rng.shuffle(o1)
    o2 = derange(o1, rng)
    issue = open(f'{TASKS}/{t}/instruction.md').read().strip()
    entry = {'task': t, 'short': short, 'missing': [a for a in ARMS if a not in runs], 'orders': {}}
    for n, o in ((1, o1), (2, o2)):
        parts = [f'<task>\n{issue}\n</task>']
        lab = {}
        for j, a in enumerate(o):
            L = chr(65 + j)
            rid = runs[a]['run_id']
            lab[L] = {'arm': a, 'run_id': rid}
            patch = open(f'{RES}/{rid}/model.patch', errors='replace').read().rstrip('\n')
            parts.append(f'<patch label="{L}">\n{patch}\n</patch>')
        body = '\n\n'.join(parts) + '\n'
        for bad in ('sbp-h51', '/home/', '.cache/workspaces', 'base-pi', 'ext-pi'):
            assert bad not in body, (sid, bad)
        open(f'sets/{sid}-order{n}.txt', 'w').write(body)
        entry['orders'][str(n)] = {
            'labels': lab,
            'sha256': hashlib.sha256(body.encode()).hexdigest(),
            'chars': len(body),
        }
        for j in ('opus', 'neon'):
            man[f'{sid}-{n}-{j}'] = {'set': sid, 'order': str(n), 'judge': j}
    key['sets'][sid] = entry
    print(sid, short, len(arms), 'patches; missing', entry['missing'], 'chars', entry['orders']['1']['chars'])
json.dump(key, open('key/sets-key.json', 'w'), indent=1)
if not os.path.exists('key/full.json'):
    json.dump(man, open('key/full.json', 'w'), indent=1)
pos = collections.Counter()
for e in key['sets'].values():
    for o in e['orders'].values():
        for L, v in o['labels'].items():
            pos[(v['arm'], L)] += 1
for a in ARMS:
    print(a, [pos[(a, L)] for L in 'ABCDEF'])
print('judgements', len(man))
