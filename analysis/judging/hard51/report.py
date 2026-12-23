"""Council results from key/full.json. Usage: report.py [-sets]"""

import sys, json, statistics as st, collections, itertools
from math import comb
import os as _os

sys.path[:0] = [
    _os.path.dirname(_os.path.abspath(__file__)),
    _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
]
from verdict import parse, ARMN, ORDER, CRIT

key = json.load(open('key/sets-key.json'))['sets']
man = json.load(open('key/full.json'))
J = ['opus', 'sol', 'neon']
rows = []
for k, e in man.items():
    if not e.get('done'):
        continue
    a = e['attempts'][-1]
    lab = key[e['set']]['orders'][e['order']]['labels']
    labels = sorted(lab)
    d, note = parse(a['reply'], labels)
    rows.append(
        dict(
            set=e['set'],
            order=e['order'],
            judge=e['judge'],
            protocol=a['protocol'],
            usage=a.get('usage', {}),
            by_arm={lab[L]['arm']: dict(d['scores'][L], rank=d['ranking'].index(L) + 1, label=L) for L in labels},
        )
    )
print('judgements done', len(rows), 'of', len(man), {j: sum(r['judge'] == j for r in rows) for j in J})
att = collections.Counter()
for e in man.values():
    for a in e.get('attempts', []):
        att[(e['judge'], 'ok' if a.get('note', '').startswith('ok') else a.get('note', '?')[:40])] += 1
print('attempts', dict(att))


def sign(w, l):
    n = w + l
    k = min(w, l)
    return min(1, 2 * sum(comb(n, i) for i in range(k + 1)) / 2**n) if n else 1


sets = sorted(set(r['set'] for r in rows))
full = [s for s in sets if sum(r['set'] == s for r in rows) == 6]
print('sets with all six judgements:', len(full), '| partial:', [s for s in sets if s not in full])


def setstats(s, rs):
    arms = [a for a in ORDER if a in rs[0]['by_arm']]
    med = {a: st.median(r['by_arm'][a]['overall'] for r in rs) for a in arms}
    winners = {}
    for j in J:
        jr = [r for r in rs if r['judge'] == j]
        if not jr:
            continue
        tot = {a: (sum(r['by_arm'][a]['overall'] for r in jr), -sum(r['by_arm'][a]['rank'] for r in jr)) for a in arms}
        best = max(tot.values())
        winners[j] = [a for a in arms if tot[a] == best]
    uniq = set(tuple(w) for w in winners.values())
    verdict = winners[J[0]][0] if len(uniq) == 1 and len(next(iter(uniq))) == 1 else 'split'
    return arms, med, winners, verdict


V = {}
for s in full:
    rs = [r for r in rows if r['set'] == s]
    V[s] = setstats(s, rs)
print('\n## verdicts over', len(full), 'complete sets')
c = collections.Counter(v[3] for v in V.values())
print({ARMN.get(k, k): n for k, n in c.most_common()})
# majority view on split sets
maj = collections.Counter()
for s, (arms, med, w, v) in V.items():
    if v == 'split':
        cnt = collections.Counter(a for ws in w.values() if len(ws) == 1 for a in ws)
        top = cnt.most_common(1)
        maj[ARMN[top[0][0]] if top and top[0][1] == 2 else 'three-way or tied'] += 1
print('split sets, two of three judges agree on:', dict(maj))
print('\n## median overall per set, then across sets')
for a in ORDER:
    x = [V[s][1][a] for s in full if a in V[s][1]]
    print(
        f"  {ARMN[a]:14} sets {len(x)} mean of set medians {st.mean(x):.2f} median {st.median(x)} | share of sets with median >= 8: {sum(v >= 8 for v in x) / len(x):.0%}, <= 5: {sum(v <= 5 for v in x) / len(x):.0%}"
    )
print('\n## pairs: set median overall, first minus second')
for a, b in itertools.combinations(ORDER, 2):
    d = [V[s][1][a] - V[s][1][b] for s in full if a in V[s][1] and b in V[s][1]]
    w = sum(x > 0 for x in d)
    l = sum(x < 0 for x in d)
    print(
        f"  {ARMN[a]} vs {ARMN[b]}: n {len(d)} mean diff {st.mean(d):+.2f}; higher {w}, lower {l}, equal {len(d) - w - l}; sign test p={sign(w, l):.3f}"
    )
print('\n## same pairs on the 35 four-patch sets only (like for like with Luna)')
four = [s for s in full if len(V[s][0]) == 4]
for a in ORDER:
    print(f"  {ARMN[a]:14} {st.mean(V[s][1][a] for s in four):.2f}", end='')
print(' | n', len(four))
print('\n## criteria: mean across all judgements')
for cname in CRIT:
    print(
        f"  {cname:12}",
        {ARMN[a]: round(st.mean(r['by_arm'][a][cname] for r in rows if a in r['by_arm']), 2) for a in ORDER},
    )
print('\n## by judge: mean overall, and mean rank')
for j in J:
    jr = [r for r in rows if r['judge'] == j]
    if jr:
        print(
            f"  {j:5} n {len(jr)}",
            {
                ARMN[a]: (
                    round(st.mean(r['by_arm'][a]['overall'] for r in jr if a in r['by_arm']), 2),
                    round(st.mean(r['by_arm'][a]['rank'] for r in jr if a in r['by_arm']), 2),
                )
                for a in ORDER
            },
        )
print(
    '\n## own family: on four-patch sets, judge score for the Luna-executor patch minus its mean for the three Claude-executor patches'
)
for j in J:
    d = [
        r['by_arm']['ext-pi-opus-luna-max']['overall'] - st.mean(r['by_arm'][a]['overall'] for a in ORDER[:3])
        for r in rows
        if r['judge'] == j and len(r['by_arm']) == 4
    ]
    top = [
        min(r['by_arm'], key=lambda a: r['by_arm'][a]['rank']) == 'ext-pi-opus-luna-max'
        for r in rows
        if r['judge'] == j and len(r['by_arm']) == 4
    ]
    if d:
        print(f"  {j:5} n {len(d)} mean {st.mean(d):+.2f}; ranks Luna patch first in {sum(top)}/{len(top)}")
print('\n## each judge winner counts (complete sets)')
for j in J:
    c = collections.Counter(ARMN[w[0]] if len(w) == 1 else 'tie' for s in full for w in [V[s][2][j]])
    print(' ', j, dict(c))
print('\n## order: same judge, same set, two orders')
for j in J:
    ds = []
    flip = 0
    n = 0
    for s in full:
        jr = [r for r in rows if r['judge'] == j and r['set'] == s]
        ds += [abs(jr[0]['by_arm'][a]['overall'] - jr[1]['by_arm'][a]['overall']) for a in jr[0]['by_arm']]
        n += 1
        flip += min(jr[0]['by_arm'], key=lambda a: jr[0]['by_arm'][a]['rank']) != min(
            jr[1]['by_arm'], key=lambda a: jr[1]['by_arm'][a]['rank']
        )
    if ds:
        print(f"  {j:5} mean abs score change {st.mean(ds):.2f}; top pick changed in {flip}/{n} sets")
pos = collections.defaultdict(list)
for r in rows:
    for a, v in r['by_arm'].items():
        pos[v['label']].append(v['overall'])
print('  mean overall by label', {k: round(st.mean(v), 2) for k, v in sorted(pos.items())})
print('\n## protocol: pilot (file) vs inline, mean overall by judge')
for p in ('file', 'inline'):
    print(
        ' ',
        p,
        {
            j: round(
                st.mean(
                    v['overall'] for r in rows if r['judge'] == j and r['protocol'] == p for v in r['by_arm'].values()
                ),
                2,
            )
            for j in J
            if any(r['judge'] == j and r['protocol'] == p for r in rows)
        },
    )
print('\n## tokens used (inline judgements)')
for j in J:
    u = [r['usage'] for r in rows if r['judge'] == j and r['protocol'] == 'inline' and r['usage']]
    if u:
        print(
            f"  {j:5} n {len(u)} input {sum(x['inputTokens'] for x in u) / 1e6:.2f}M (cached {sum(x.get('cachedInputTokens', 0) for x in u) / 1e6:.2f}M, cache write {sum(x.get('cacheCreationTokens', 0) for x in u) / 1e6:.2f}M) output {sum(x['outputTokens'] for x in u) / 1e6:.2f}M"
        )
if '-sets' in sys.argv:
    print('\n## per set')
    for s in full:
        arms, med, w, v = V[s]
        print(
            f"  {s} {key[s]['task'].split('__')[1][:26]:26} r{key[s]['rep']} "
            + ' '.join(f"{med[a] if a in med else '-':>4}" for a in ORDER)
            + f"  {ARMN.get(v, v)}"
            + ('' if v != 'split' else '  [' + ', '.join(f"{j}:{'/'.join(ARMN[a] for a in w[j])}" for j in w) + ']')
        )
json.dump(
    {s: {'median': V[s][1], 'winners': V[s][2], 'verdict': V[s][3]} for s in V},
    open('key/full-verdicts.json', 'w'),
    indent=1,
)
print('\n## Opus alone vs Opus → Sonnet by criterion (set median, complete sets)')
for cname in CRIT:
    d = []
    for s in full:
        rs = [r for r in rows if r['set'] == s]
        d.append(
            st.median(r['by_arm']['base-pi'][cname] for r in rs) - st.median(r['by_arm']['ext-pi'][cname] for r in rs)
        )
    w = sum(x > 0 for x in d)
    l = sum(x < 0 for x in d)
    print(
        f"  {cname:12} mean diff {st.mean(d):+.2f}; higher {w}, lower {l}, equal {len(d) - w - l}; p={sign(w, l):.3f}"
    )
print('\n## without the tests criterion: mean of the four code criteria, set median, pairs')


def code(v):
    return st.mean(v[c] for c in CRIT[:4])


cm = {s: {a: st.median(code(r['by_arm'][a]) for r in rows if r['set'] == s) for a in V[s][0]} for s in full}
for a in ORDER:
    print(f"  {ARMN[a]:14} {st.mean(cm[s][a] for s in full if a in cm[s]):.2f}")
for a, b in itertools.combinations(ORDER, 2):
    d = [cm[s][a] - cm[s][b] for s in full if a in cm[s] and b in cm[s]]
    w = sum(x > 0 for x in d)
    l = sum(x < 0 for x in d)
    print(f"  {ARMN[a]} vs {ARMN[b]}: mean diff {st.mean(d):+.2f}; higher {w}, lower {l}; p={sign(w, l):.3f}")
print('\n## judge agreement: pairs of judges naming the same single winner (complete sets)')
for a, b in itertools.combinations(J, 2):
    print(f"  {a}-{b}: {sum(V[s][2][a] == V[s][2][b] and len(V[s][2][a]) == 1 for s in full)}/{len(full)}")
print('\n## tokens, all judgements')
for j in J:
    u = [r['usage'] for r in rows if r['judge'] == j and r['usage']]
    print(
        f"  {j:5} n {len(u)} input {sum(x['inputTokens'] for x in u) / 1e6:.2f}M (cached {sum(x.get('cachedInputTokens', 0) for x in u) / 1e6:.2f}M, cache write {sum(x.get('cacheCreationTokens', 0) for x in u) / 1e6:.2f}M) output {sum(x['outputTokens'] for x in u) / 1e6:.2f}M reasoning {sum(x.get('reasoningTokens', 0) for x in u) / 1e6:.2f}M"
    )
