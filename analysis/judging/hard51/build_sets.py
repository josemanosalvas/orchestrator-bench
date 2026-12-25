"""Build the blind sets. Each set is written twice, in two seeded orders, with neutral labels.
The key (seed, label -> arm, run id) is written to key/, never into a set."""

import sys, json, random, hashlib, os, collections

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import paths
from verdict import ARMN, ORDER

SEED = 'sbp-council-2026-12-06'
RES = os.path.join(paths.EVALS_HOME, 'results')
last = {}
for line in open(os.path.join(paths.EVALS_HOME, 'sbp-results.jsonl')):
    if line.strip():
        d = json.loads(line)
        last[d['run_id']] = d
R = {
    (d['task'], d['rep'], d['arm']): d
    for d in last.values()
    if d.get('hard51') is True and d.get('arm') in ORDER and not d.get('void')
}
sel = json.load(open('key/selection.json'))
os.makedirs('sets', exist_ok=True)
key = {'seed': SEED, 'sets': {}}


def derange(order, rng):
    while True:
        p = order[:]
        rng.shuffle(p)
        if all(a != b for a, b in zip(p, order)):
            return p


for i, t in enumerate(sorted(sel)):
    rep = sel[t]
    sid = f"s{i + 1:02d}"
    arms = ['base-pi', 'ext-pi', 'base-pi-sonnet']
    if rep == 1 and (t, 1, 'ext-pi-opus-luna-max') in R and R[(t, 1, 'ext-pi-opus-luna-max')]['resolved']:
        arms.append('ext-pi-opus-luna-max')
    rng = random.Random(f'{SEED}/{t}')
    o1 = arms[:]
    rng.shuffle(o1)
    o2 = derange(o1, rng)
    issue = open(f'{paths.SWEBENCH_PRO_TASKS}/{t}/instruction.md').read().strip()
    gold = open(f'{paths.SWEBENCH_PRO_TASKS}/{t}/solution/gold_patch.diff', errors='replace').read().rstrip('\n')
    entry = {'task': t, 'rep': rep, 'orders': {}}
    for n, order in ((1, o1), (2, o2)):
        parts = [f"<task>\n{issue}\n</task>", f"<reference_fix>\n{gold}\n</reference_fix>"]
        lab = {}
        for j, a in enumerate(order):
            L = chr(65 + j)
            rid = R[(t, rep, a)]['run_id']
            lab[L] = {'arm': a, 'run_id': rid}
            patch = open(f"{RES}/{rid}/model.patch", errors='replace').read().rstrip('\n')
            parts.append(f"<patch label=\"{L}\">\n{patch}\n</patch>")
        body = "\n\n".join(parts) + "\n"
        for bad in ('sbp-h51', '/home/', '.cache/workspaces', 'base-pi', 'ext-pi'):
            assert bad not in body, (sid, bad)
        open(f'sets/{sid}-order{n}.txt', 'w').write(body)
        entry['orders'][str(n)] = {
            'labels': lab,
            'sha256': hashlib.sha256(body.encode()).hexdigest(),
            'chars': len(body),
        }
    key['sets'][sid] = entry
json.dump(key, open('key/sets-key.json', 'w'), indent=1)
S = key['sets']
print(
    len(S),
    sum(len(e['orders']['1']['labels']) == 4 for e in S.values()),
    collections.Counter(e['rep'] for e in S.values()),
)
# position balance
pos = collections.Counter()
for e in S.values():
    for n, o in e['orders'].items():
        for L, v in o['labels'].items():
            pos[(v['arm'], L)] += 1
for a in ORDER:
    print(ARMN[a], [pos[(a, L)] for L in 'ABCD'])
