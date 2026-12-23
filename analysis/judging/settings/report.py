"""Report the settings panel from key/full.json and key/sets-key.json in the work directory.
For two candidates, the preference is the share of a task's valid judgements, over judges and orders, that rank the
first above the second, averaged over tasks; 50% is no preference. The 95% interval resamples tasks 10,000 times.
Usage: report.py [--json out.json]"""

import json, random, sys, collections, statistics as st

NAME = {'lean': 'lean prompt', 'default': 'default prompt', 'neon': 'Neon setup', 'solo': 'planner alone'}
PAIRS = [
    ('lean', 'solo'),
    ('default', 'solo'),
    ('neon', 'solo'),
    ('lean', 'default'),
    ('lean', 'neon'),
    ('neon', 'default'),
]


def load():
    man = json.load(open('key/full.json'))
    key = json.load(open('key/sets-key.json'))['sets']
    rows = []
    for k, e in sorted(man.items()):
        if not e.get('done'):
            continue
        a = [x for x in e['attempts'] if x.get('note', '').startswith('ok') and not x.get('tools')][-1]
        t = a['reply']
        d = json.loads(t[t.index('{') : t.rindex('}') + 1])
        lab = key[e['set']]['orders'][e['order']]['labels']
        rows.append(
            {
                'set': e['set'],
                'group': key[e['set']]['group'],
                'task': key[e['set']]['task'],
                'order': e['order'],
                'judge': e['judge'],
                'rank': {lab[L]['arm']: i + 1 for i, L in enumerate(d['ranking'])},
                'label_rank': {L: i + 1 for i, L in enumerate(d['ranking'])},
                'usage': a.get('usage', {}),
            }
        )
    return man, rows


def pref(rows, a, b):
    """{task: share of judgements ranking a above b}"""
    by = collections.defaultdict(list)
    for r in rows:
        if a in r['rank'] and b in r['rank']:
            by[r['task']].append(r['rank'][a] < r['rank'][b])
    return {t: sum(v) / len(v) for t, v in by.items()}


def interval(xs, seed):
    rng = random.Random(seed)
    n = len(xs)
    bs = sorted(sum(xs[rng.randrange(n)] for _ in range(n)) / n for _ in range(10000))
    return bs[249], bs[9749]


def line(rows, a, b, seed):
    p = pref(rows, a, b)
    if not p:
        return None
    xs = [p[t] for t in sorted(p)]
    lo, hi = interval(xs, seed)
    return {
        'a': a,
        'b': b,
        'tasks': len(xs),
        'preference': sum(xs) / len(xs),
        'ci95': [lo, hi],
        'excludes_half': lo > 0.5 or hi < 0.5,
        'tasks_a_ahead': sum(x > 0.5 for x in xs),
        'tasks_even': sum(x == 0.5 for x in xs),
        'tasks_b_ahead': sum(x < 0.5 for x in xs),
    }


if __name__ == '__main__':
    man, rows = load()
    out = {'judgements': {'valid': len(rows), 'planned': len(man)}, 'groups': {}}
    print(f"valid judgements {len(rows)} of {len(man)}")
    fmt = lambda x: (
        f"{100 * x['preference']:.0f}% [{100 * x['ci95'][0]:.0f}, {100 * x['ci95'][1]:.0f}]{'*' if x['excludes_half'] else ' '} tasks {x['tasks_a_ahead']}/{x['tasks_even']}/{x['tasks_b_ahead']}"
    )
    for g in sorted({r['group'] for r in rows}):
        gr = [r for r in rows if r['group'] == g]
        judges = sorted({r['judge'] for r in gr})
        print(
            f"\n## {g}: {len({r['task'] for r in gr})} tasks, {len(gr)} judgements ({', '.join(f'{j} {sum(r['judge'] == j for r in gr)}' for j in judges)})"
        )
        out['groups'][g] = {'tasks': len({r['task'] for r in gr}), 'comparisons': []}
        for a, b in PAIRS:
            x = line(gr, a, b, f'{g}/{a}/{b}')
            if not x:
                continue
            x['by_judge'] = {j: line([r for r in gr if r['judge'] == j], a, b, f'{g}/{a}/{b}/{j}') for j in judges}
            out['groups'][g]['comparisons'].append(x)
            print(
                f"  {NAME[a]:>14} over {NAME[b]:<14} {fmt(x)}   | "
                + '  '.join(f"{j} {100 * x['by_judge'][j]['preference']:.0f}%" for j in judges)
            )
        print(
            '  mean rank: '
            + '  '.join(f"{NAME[a]} {st.mean(r['rank'][a] for r in gr):.2f}" for a in NAME if a in gr[0]['rank'])
        )
    print('\n## checks')
    for j in sorted({r['judge'] for r in rows}):
        jr = [r for r in rows if r['judge'] == j]
        pos = collections.defaultdict(list)
        same = []
        for r in jr:
            for L, k in r['label_rank'].items():
                pos[(len(r['label_rank']), L)].append(k)
        bys = collections.defaultdict(dict)
        for r in jr:
            bys[r['set']][r['order']] = min(r['rank'], key=r['rank'].get)
        same = [v['1'] == v['2'] for v in bys.values() if len(v) == 2]
        print(
            f"  {j}: mean rank by label "
            + ' '.join(f"{n}:{L}={st.mean(v):.2f}" for (n, L), v in sorted(pos.items()))
            + f"; same top pick in both orders {sum(same)}/{len(same)}"
        )
    if '--json' in sys.argv:
        json.dump(out, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
