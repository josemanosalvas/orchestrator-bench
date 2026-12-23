"""Build blind sets for one round. Usage: python3 <this directory>/build.py <round> <prefix> <arm,arm,...> [reps]
One set per task and repeat, one seeded order, neutral labels. Key in key/<round>-key.json."""

import sys, json, random, hashlib, collections
import os as _o, sys as _s

_s.path.insert(0, _o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))))
import paths

H = paths.EVALS_HOME
TASKS = paths.LONG_TASKS
rnd, prefix, arms = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
reps = [int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else '1,2,3').split(',')]
REC = sys.argv[5] if len(sys.argv) > 5 else f'{H}/long-results.jsonl'
last = {}
for l in open(REC):
    if l.strip():
        d = json.loads(l)
        last[d['run_id']] = d
tasks = [l.rstrip('\n').split('\t') for l in open(paths.LONG_TASKS_TSV) if l.strip()]
SEED = f'sbp-council-long/{rnd}'
key = {'seed': SEED, 'sets': {}}
i = 0
skipped = []
for short, tid in tasks:
    rng = random.Random(f'{SEED}/{short}')
    base = arms[:]
    rng.shuffle(base)
    issue = open(f'{TASKS}/{tid}/instruction.md').read().strip()
    for rep in reps:
        rids = {a: f'{prefix}-{short}-{a}-r{rep}' for a in arms}
        have = [a for a in base if rids[a] in last and not last[rids[a]].get('void') and last[rids[a]].get('resolved')]
        if len(have) < len(arms):
            skipped.append((short, rep, [a for a in arms if a not in have]))
        if len(have) < 2:
            continue
        k = i % len(have)
        order = have[k:] + have[:k]
        i += 1
        sid = f'{rnd}-{short}-r{rep}'
        parts = [f"<task>\n{issue}\n</task>"]
        lab = {}
        for j, a in enumerate(order):
            L = chr(65 + j)
            lab[L] = {'arm': a, 'run_id': rids[a]}
            patch = open(f"{H}/results/{rids[a]}/model.patch", errors='replace').read().rstrip('\n')
            parts.append(f"<patch label=\"{L}\">\n{patch}\n</patch>")
        body = "\n\n".join(parts) + "\n"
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
for a in arms:
    print(a, [pos[(a, L)] for L in 'ABCDEF'[: len(arms)]])
