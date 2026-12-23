"""Compare the same judge on the same set and order, with and without the reference fix.
Judges: opus, sol. Order 1 of all 44 sets.
Usage: COUNCIL_HARD51_DIR=<work directory of the hard51 council> compare.py   (run from the noref work directory)"""

import json, statistics as st, sys
from math import comb
import os as _os

sys.path[:0] = [
    _os.path.dirname(_os.path.abspath(__file__)),
    _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
]
from verdict import parse, ARMN, ORDER, CRIT

key = json.load(open('key/sets-key.json'))['sets']
C = _os.environ.get('COUNCIL_HARD51_DIR') or sys.exit(
    'set COUNCIL_HARD51_DIR to the hard51 work directory (the run with the reference fix)'
)


def rows(path):
    man = json.load(open(path))
    out = {}
    for k, e in man.items():
        if not e.get('done') or e['order'] != '1' or e['judge'] not in ('opus', 'sol'):
            continue
        lab = key[e['set']]['orders']['1']['labels']
        labels = sorted(lab)
        d, _ = parse(e['attempts'][-1]['reply'], labels)
        out[(e['set'], e['judge'])] = {
            lab[L]['arm']: dict(d['scores'][L], rank=d['ranking'].index(L) + 1) for L in labels
        }
    return out


def sign(w, l):
    n = w + l
    k = min(w, l)
    return min(1, 2 * sum(comb(n, i) for i in range(k + 1)) / 2**n) if n else 1


ref = rows(f'{C}/key/full.json')
nor = rows('key/full.json')
both = sorted(set(ref) & set(nor))
print('paired judgements:', len(both), {j: sum(k[1] == j for k in both) for j in ('opus', 'sol')})
for name, R in (('with reference', ref), ('without reference', nor)):
    print(f'\n## {name}: mean overall by arm')
    for j in ('opus', 'sol', 'both'):
        ks = [k for k in both if j == 'both' or k[1] == j]
        print(' ', j.ljust(5), {ARMN[a]: round(st.mean(R[k][a]['overall'] for k in ks if a in R[k]), 2) for a in ORDER})
    print(
        '  code criteria only',
        {ARMN[a]: round(st.mean(st.mean(R[k][a][c] for c in CRIT[:4]) for k in both if a in R[k]), 2) for a in ORDER},
    )
    print(
        '  tests criterion   ', {ARMN[a]: round(st.mean(R[k][a]['tests'] for k in both if a in R[k]), 2) for a in ORDER}
    )
    sets = sorted(set(k[0] for k in both))

    # per set: mean overall across the two judges
    def setscore(s, a):
        v = [R[(s, j)][a]['overall'] for j in ('opus', 'sol') if (s, j) in R and a in R[(s, j)]]
        return st.mean(v) if v else None

    for a, b in (
        ('base-pi', 'ext-pi'),
        ('base-pi', 'ext-pi-opus-luna-max'),
        ('ext-pi', 'ext-pi-opus-luna-max'),
        ('ext-pi', 'base-pi-sonnet'),
    ):
        w = l = e = 0
        diffs = []
        for s in sets:
            x, y = setscore(s, a), setscore(s, b)
            if x is None or y is None:
                continue
            diffs.append(x - y)
            w += x > y
            l += x < y
            e += x == y
        print(
            f'  {ARMN[a]} vs {ARMN[b]}: higher {w} / lower {l} / equal {e}; mean difference {st.mean(diffs):+.2f}; sign test p = {sign(w, l):.3f}'
        )
    top = {}
    for s in sets:
        picks = []
        for j in ('opus', 'sol'):
            r = R[(s, j)]
            picks.append(min(r, key=lambda a: r[a]['rank']))
        top[s] = picks
    agree = [p[0] for p in top.values() if p[0] == p[1]]
    print(
        '  both judges rank the same patch first in',
        len(agree),
        'of',
        len(sets),
        'sets:',
        {ARMN[a]: agree.count(a) for a in ORDER if agree.count(a)},
    )
    print(
        '  first place per judge:',
        {j: {ARMN[a]: sum(top[s][i] == a for s in sets) for a in ORDER} for i, j in enumerate(('opus', 'sol'))},
    )
print('\n## change without the reference (same judge, same set): mean overall difference per arm')
for j in ('opus', 'sol', 'both'):
    ks = [k for k in both if j == 'both' or k[1] == j]
    print(
        ' ',
        j.ljust(5),
        {
            ARMN[a]: round(st.mean(nor[k][a]['overall'] - ref[k][a]['overall'] for k in ks if a in ref[k]), 2)
            for a in ORDER
        },
    )
same = sum(min(ref[k], key=lambda a: ref[k][a]['rank']) == min(nor[k], key=lambda a: nor[k][a]['rank']) for k in both)
print('top pick unchanged in', same, 'of', len(both), 'paired judgements')
