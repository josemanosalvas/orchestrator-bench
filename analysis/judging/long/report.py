"""Report one council round. Usage: report.py <round> [-v]"""

import json, os, sys, statistics as st, collections

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from rubric import CRIT
from run import parse

rnd = sys.argv[1]
key = json.load(open(f'key/{rnd}-key.json'))['sets']
man = json.load(open(f'key/{rnd}-run.json'))
NAME = {
    'base-pi': 'Opus alone (high)',
    'base-pi-opus-medium': 'Opus alone (medium)',
    'ext-pi-opus-sonnet-high': 'Pair (shared conversation)',
    'base-pi-sonnet-high': 'Sonnet alone (high)',
    'skill-t3': 'Pair (skill, brief only)',
    'base-cc': 'Opus alone (Claude Code)',
    'ext-pi-opus-medium-sonnet-high': 'Pair (medium planner)',
    'ext-pi-opus-sonnet-high/plan-first': 'Pair, plan first',
    'base-pi/direct': 'Opus alone, direct',
    'base-pi/plan-first': 'Opus alone, plan first',
    'base-pi-sonnet-high/plan-first': 'Sonnet alone, plan first',
    'ext-pi-opus-sonnet-high/direct': 'Pair (shared conversation), session',
    'base-pi-sonnet-high/direct': 'Sonnet alone, session',
    'skill-t3/direct': 'Pair (skill), session',
    'base-cc/direct': 'Opus alone (Claude Code), session',
}
J = {}  # (set, judge) -> {arm: scores + rank + label}
for k, e in man.items():
    if not e.get('done'):
        continue
    lab = key[e['set']]['labels']
    labels = sorted(lab)
    d, _ = parse(e['attempts'][-1]['reply'], labels)
    J[(e['set'], e['judge'])] = {
        lab[L]['arm']: dict(d['scores'][L], rank=d['ranking'].index(L) + 1, label=L) for L in labels
    }
judges = sorted(set(j for _, j in J))
for a in sorted({a for v in J.values() for a in v}):
    NAME.setdefault(a, a)
arms = [a for a in NAME if any(a in v for v in J.values())]
print(f'round {rnd}: {len(J)} judgements of {len(man)};', {j: sum(k[1] == j for k in J) for j in judges})
print('not done:', sorted(k for k, e in man.items() if not e.get('done')))
tokens = collections.Counter()
for e in man.values():
    for a in e.get('attempts', []):
        for kk, v in (a.get('usage') or {}).items():
            tokens[(e['judge'], kk)] += v
print('tokens:', dict(tokens))
both = sorted(s for s in key if all((s, j) in J for j in judges))
print(f'sets judged by every judge ({", ".join(judges)}): {len(both)}: {both}')


def table(title, ks):
    print(f'\n## {title} ({len(ks)} judgements)')
    print('arm | n | ' + ' | '.join(CRIT) + ' | code criteria | mean rank | first place')
    for a in arms:
        v = [J[k][a] for k in ks if a in J[k]]
        if not v:
            continue
        print(
            ' | '.join(
                [NAME[a], str(len(v))]
                + [f'{st.mean(x[c] for x in v):.2f}' for c in CRIT]
                + [
                    f"{st.mean(st.mean(x[c] for c in ('correctness', 'scope', 'fit', 'readability', 'completeness')) for x in v):.2f}",
                    f"{st.mean(x['rank'] for x in v):.2f}",
                    str(sum(x['rank'] == 1 for x in v)),
                ]
            )
        )


table('all judgements', sorted(J))
for j in judges:
    table(f'judge {j}', [k for k in sorted(J) if k[1] == j])
if len(judges) > 1 and both:
    for j in judges:
        table(f'judge {j}, sets judged by every judge', [(s, j) for s in both])


def setscore(s, a, js, crit='overall'):
    v = [J[(s, j)][a][crit] for j in js if (s, j) in J and a in J[(s, j)]]
    return st.mean(v) if v else None


def pairs(title, sets, js):
    print(f'\n## {title}: differences in overall score, one value per set (mean over judges {",".join(js)})')
    for a, b in [(x, y) for i, x in enumerate(arms) for y in arms[i + 1 :]]:
        diffs = [(setscore(s, a, js), setscore(s, b, js)) for s in sets]
        diffs = [x - y for x, y in diffs if x is not None and y is not None]
        if diffs:
            print(
                f'  {NAME[a]} minus {NAME[b]}: {st.mean(diffs):+.2f} (higher {sum(d > 0 for d in diffs)}, lower {sum(d < 0 for d in diffs)}, equal {sum(d == 0 for d in diffs)}; {len(diffs)} sets)'
            )


pairs('all sets, every available judge', sorted(key), judges)
for j in judges:
    pairs(f'judge {j}', sorted(s for s in key if (s, j) in J), [j])
if len(judges) > 1 and both:
    pairs('sets judged by every judge', both, judges)
print('\n## per task: mean overall by arm (all judgements), and completeness')
for t in dict.fromkeys(e['short'] for e in key.values()):
    ks = [k for k in J if key[k[0]]['short'] == t]
    print(
        f'  {t} ({len(ks)}): '
        + '; '.join(
            f"{NAME[a]} {st.mean(J[k][a]['overall'] for k in ks if a in J[k]):.2f} / {st.mean(J[k][a]['completeness'] for k in ks if a in J[k]):.2f}"
            for a in arms
            if any(a in J[k] for k in ks)
        )
    )
pos = collections.defaultdict(list)
for v in J.values():
    for a, x in v.items():
        pos[x['label']].append(x['overall'])
print('\nby position label (overall):', {k: round(st.mean(v), 2) for k, v in sorted(pos.items())})
if len(judges) > 1 and both:
    agree = sum(len({min(J[(s, j)], key=lambda a: J[(s, j)][a]['rank']) for j in judges}) == 1 for s in both)
    print(f'judges rank the same patch first in {agree} of {len(both)} sets')
if '-v' in sys.argv:
    for k in sorted(J):
        print('\n', k)
        for a in arms:
            if a in J[k]:
                print(f"   {NAME[a]} [{J[k][a]['overall']}, #{J[k][a]['rank']}]: {J[k][a]['reason']}")
