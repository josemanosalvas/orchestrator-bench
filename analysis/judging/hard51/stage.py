"""Stage judgements: one directory per (set, order, judge) holding one file. Usage: stage.py <round> s06 s19 ..."""

import sys, json, os, secrets

JUDGES = ['opus', 'sol', 'neon']
from rubric import HEAD

rnd = sys.argv[1]
sets = sys.argv[2:]
key = json.load(open('key/sets-key.json'))['sets']
man_path = f'key/{rnd}.json'
man = json.load(open(man_path)) if os.path.exists(man_path) else {}
for s in sets:
    for o in ('1', '2'):
        labels = sorted(key[s]['orders'][o]['labels'])
        body = HEAD.format(n=len(labels), labels=', '.join(labels)) + open(f'sets/{s}-order{o}.txt').read()
        for j in JUDGES:
            if any(v['set'] == s and v['order'] == o and v['judge'] == j for v in man.values()):
                continue
            h = secrets.token_hex(4)
            d = f'stage/{h}'
            os.makedirs(d)
            open(f'{d}/review.txt', 'w').write(body)
            man[h] = dict(
                set=s,
                order=o,
                judge=j,
                path=os.path.abspath(f'{d}/review.txt'),
                lines=body.count('\n'),
                chars=len(body),
                labels=labels,
            )
json.dump(man, open(man_path, 'w'), indent=1)
for h, v in man.items():
    print(h, v['set'], v['order'], v['judge'], v['lines'], v['chars'])
