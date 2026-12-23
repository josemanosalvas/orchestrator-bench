"""Report the screen judging: mean overall per arm, paired differences, by judge."""

import json, statistics as st, collections, sys
import os as _os

sys.path[:0] = [
    _os.path.dirname(_os.path.abspath(__file__)),
    _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
]
from verdict import parse

N = {
    'base-pi': 'Opus high alone',
    'ext-pi': 'Opus high > Sonnet medium',
    'base-pi-opus-medium': 'Opus medium alone',
    'ext-pi-opus-sonnet-high': 'Opus high > Sonnet high',
    'ext-pi-opus-medium-sonnet-high': 'Opus medium > Sonnet high',
    'base-pi-sonnet-high': 'Sonnet high alone',
}
man = json.load(open('key/full.json'))
key = json.load(open('key/sets-key.json'))['sets']
rows = []
for k, e in man.items():
    if not e.get('done'):
        continue
    a = [x for x in e['attempts'] if x.get('reply') and not x.get('tools')][-1]
    lab = key[e['set']]['orders'][e['order']]['labels']
    d, _ = parse(a['reply'], sorted(lab))
    rows.append(
        dict(
            set=e['set'],
            order=e['order'],
            judge=e['judge'],
            by={lab[L]['arm']: dict(d['scores'][L], rank=d['ranking'].index(L) + 1) for L in lab},
        )
    )
print('valid judgements', len(rows), 'of', len(man), collections.Counter(r['judge'] for r in rows))


def setscore(arm, crit='overall', judge=None):
    out = {}
    for s in key:
        v = [
            r['by'][arm][crit] for r in rows if r['set'] == s and arm in r['by'] and (not judge or r['judge'] == judge)
        ]
        if v:
            out[s] = st.mean(v)
    return out


full = [s for s in key if not key[s]['missing']]
print('sets with all six patches:', len(full))
print('\narm | all sets (n) | six-patch sets | opus | neon | no-tests mean | tests | mean rank')
for a in N:
    sc = setscore(a)
    f = [sc[s] for s in full if s in sc]
    nt = [
        st.mean(
            st.mean(r['by'][a][c] for c in ('correctness', 'scope', 'fit', 'readability'))
            for r in rows
            if r['set'] == s and a in r['by']
        )
        for s in sc
    ]
    print(
        f"{N[a]:28} | {st.mean(sc.values()):.2f} ({len(sc)}) | {st.mean(f):.2f} | "
        + ' | '.join(
            f"{st.mean(setscore(a, judge=j).values()):.2f}" if setscore(a, judge=j) else '-' for j in ('opus', 'neon')
        )
        + f" | {st.mean(nt):.2f} | {st.mean(setscore(a, 'tests').values()):.2f} | {st.mean(setscore(a, 'rank').values()):.2f}"
    )
print('\npaired by set (mean of judgements): A minus B, sets A higher / lower / equal')
P = [
    ('ext-pi-opus-medium-sonnet-high', 'base-pi'),
    ('ext-pi-opus-medium-sonnet-high', 'base-pi-opus-medium'),
    ('ext-pi-opus-medium-sonnet-high', 'ext-pi-opus-sonnet-high'),
    ('ext-pi-opus-medium-sonnet-high', 'ext-pi'),
    ('ext-pi-opus-sonnet-high', 'base-pi'),
    ('ext-pi-opus-sonnet-high', 'ext-pi'),
    ('base-pi-opus-medium', 'base-pi'),
    ('base-pi-sonnet-high', 'ext-pi-opus-medium-sonnet-high'),
    ('base-pi-sonnet-high', 'base-pi-opus-medium'),
    ('ext-pi', 'base-pi'),
]
for a, b in P:
    x = setscore(a)
    y = setscore(b)
    c = [s for s in x if s in y]
    d = [x[s] - y[s] for s in c]
    print(
        f"  {N[a]} vs {N[b]}: {st.mean(d):+.2f} (n={len(c)}); {sum(v > 0 for v in d)} / {sum(v < 0 for v in d)} / {sum(v == 0 for v in d)}"
    )
if '-v' in sys.argv:
    for s in key:
        print(s, key[s]['short'], {N[a][:22]: round(v, 1) for a in N for v in [setscore(a).get(s)] if v is not None})
