"""Report a panel judged by opus and neon: mean overall per arm, paired differences, by judge."""

import json, statistics as st, collections, sys

from verdict import parse


def report(N, P):
    """N: arm -> printed name. P: the pairs of arms to compare."""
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
                r['by'][arm][crit]
                for r in rows
                if r['set'] == s and arm in r['by'] and (not judge or r['judge'] == judge)
            ]
            if v:
                out[s] = st.mean(v)
        return out

    full = [s for s in key if not key[s]['missing']]
    print('sets with all patches:', len(full))
    print('\narm | all sets (n) | sets with all patches | opus | neon | no-tests mean | tests | mean rank')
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
                f"{st.mean(setscore(a, judge=j).values()):.2f}" if setscore(a, judge=j) else '-'
                for j in ('opus', 'neon')
            )
            + f" | {st.mean(nt):.2f} | {st.mean(setscore(a, 'tests').values()):.2f} | {st.mean(setscore(a, 'rank').values()):.2f}"
        )
    print('\npaired by set (mean of judgements): A minus B, sets A higher / lower / equal')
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
            print(
                s,
                key[s].get('short') or key[s]['task'][9:],
                {N[a][:22]: round(v, 1) for a in N for v in [setscore(a).get(s)] if v is not None},
            )
