"""Blind sets for the SWE-rebench check: tasks all three arms resolve, one patch per arm.
No reference fix. Two seeded orders, neutral labels. The key goes to key/, never into a set."""

import json, os, random, hashlib, collections
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import paths

REC = os.path.join(paths.EVALS_HOME, 'reb-results.jsonl')
RES = os.path.join(paths.EVALS_HOME, 'results')
TASKS = paths.SWE_REBENCH_TASKS
SEED = 'sbp-council-reb-2026-12-06'
ARMS = ['base-pi', 'ext-pi', 'base-pi-sonnet']
last = {}
for line in open(REC):
    if line.strip():
        d = json.loads(line)
        last[d['run_id']] = d
by = collections.defaultdict(dict)
for d in last.values():
    by[d['task']][d['arm']] = d


def derange(o, rng):
    while True:
        p = o[:]
        rng.shuffle(p)
        if all(a != b for a, b in zip(p, o)):
            return p


key = {'seed': SEED, 'sets': {}}
man = {}
tasks = sorted(t for t, v in by.items() if all(a in v and v[a]['resolved'] and not v[a].get('void') for a in ARMS))
for i, t in enumerate(tasks):
    sid = f's{i + 1:02d}'
    rng = random.Random(f'{SEED}/{t}')
    o1 = ARMS[:]
    rng.shuffle(o1)
    o2 = derange(o1, rng)
    issue = open(f'{TASKS}/{t}/instruction.md').read().strip()
    entry = {'task': t, 'missing': [], 'orders': {}}
    for n, o in ((1, o1), (2, o2)):
        parts = [f'<task>\n{issue}\n</task>']
        lab = {}
        for j, a in enumerate(o):
            L = chr(65 + j)
            rid = by[t][a]['run_id']
            lab[L] = {'arm': a, 'run_id': rid}
            patch = open(f'{RES}/{rid}/model.patch', errors='replace').read().rstrip('\n')
            parts.append(f'<patch label="{L}">\n{patch}\n</patch>')
        body = '\n\n'.join(parts) + '\n'
        # Only the patches can reveal an arm: the task text is the same for all of them.
        for bad in ('sbp-reb', '/home/', '.cache/workspaces', 'base-pi', 'ext-pi'):
            assert not any(bad in p for p in parts[1:]), (sid, bad)
        open(f'sets/{sid}-order{n}.txt', 'w').write(body)
        entry['orders'][str(n)] = {
            'labels': lab,
            'sha256': hashlib.sha256(body.encode()).hexdigest(),
            'chars': len(body),
        }
        for j in ('opus', 'neon'):
            man[f'{sid}-{n}-{j}'] = {'set': sid, 'order': str(n), 'judge': j}
    key['sets'][sid] = entry
    print(sid, t[9:], 'chars', entry['orders']['1']['chars'])
json.dump(key, open('key/sets-key.json', 'w'), indent=1)
if not os.path.exists('key/full.json'):
    json.dump(man, open('key/full.json', 'w'), indent=1)
print('sets', len(tasks), 'judgements', len(man))
