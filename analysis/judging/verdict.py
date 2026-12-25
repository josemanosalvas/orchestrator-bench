"""Turn judge replies into verdicts. Usage: verdict.py <round> [-v]"""

import sys, json, re, statistics as st, collections
from math import comb
from collect import check

ARMN = {
    'base-pi': 'Opus alone',
    'ext-pi': 'Opus → Sonnet',
    'base-pi-sonnet': 'Sonnet alone',
    'ext-pi-opus-luna-max': 'Opus → Luna',
}
ORDER = ['base-pi', 'ext-pi', 'base-pi-sonnet', 'ext-pi-opus-luna-max']
CRIT = ['correctness', 'scope', 'fit', 'readability', 'tests', 'overall']


def parse(reply, labels, crit=CRIT):
    if not reply:
        return None, 'no reply'
    t = reply.strip()
    fenced = t.startswith('```')
    m = re.search(r'\{.*\}', t, re.S)
    if not m:
        return None, 'no JSON'
    try:
        d = json.loads(m.group(0))
    except Exception as e:
        return None, f'bad JSON: {e}'
    sc = d.get('scores')
    rk = d.get('ranking')
    if not isinstance(sc, dict) or sorted(sc) != labels or not all(isinstance(v, dict) for v in sc.values()):
        return None, f'scores {sc}'[:300]
    if not isinstance(rk, list) or sorted(map(str, rk)) != labels:
        return None, f'ranking {rk}'[:300]
    for L in labels:
        for c in crit:
            if not isinstance(sc[L].get(c), int) or not 0 <= sc[L][c] <= 10:
                return None, f'{L}.{c}={sc[L].get(c)}'
        if not sc[L].get('reason'):
            return None, f'{L} no reason'
    note = 'ok' if m.group(0) == t else ('ok (code fence)' if fenced else 'ok (extra text)')
    return d, note


def sign(w, l):
    n = w + l
    k = min(w, l)
    return min(1, 2 * sum(comb(n, i) for i in range(k + 1)) / 2**n) if n else 1


def load(rnd):
    man = json.load(open(f'key/{rnd}.json'))
    key = json.load(open('key/sets-key.json'))['sets']
    out = []
    for h, v in man.items():
        if 'childThreadId' not in v:
            continue
        r = check(v)
        d, note = parse(r['reply'], v['labels']) if r['done'] else (None, 'running')
        lab = key[v['set']]['orders'][v['order']]['labels']
        row = dict(
            h=h,
            set=v['set'],
            order=v['order'],
            judge=v['judge'],
            done=r['done'],
            tools=r['n_tools'],
            bad=r['bad'],
            note=note,
            lines=v['lines'],
            valid=bool(d) and not r['bad'],
        )
        if d:
            row['lines_read'] = d.get('lines_read')
            row['by_arm'] = {
                lab[L]['arm']: dict(d['scores'][L], rank=d['ranking'].index(L) + 1, label=L) for L in v['labels']
            }
        out.append(row)
    return out


if __name__ == '__main__':
    rnd = sys.argv[1]
    rows = load(rnd)
    print('## runs')
    for r in rows:
        print(
            r['h'],
            r['set'],
            r['order'],
            r['judge'],
            'tools',
            r['tools'],
            'TOOL-VIOLATION' if r['bad'] else '',
            r['note'],
            'lines_read',
            r.get('lines_read'),
            '/',
            r['lines'],
        )
    good = [r for r in rows if r['valid']]
    if not good:
        sys.exit('no valid judgements')
    present = {a for r in good for a in r['by_arm']}
    ORDER = [a for a in ORDER if a in present] + sorted(present - set(ORDER))
    ARMN = {a: ARMN.get(a, a) for a in ORDER}
    sets = sorted(set(r['set'] for r in good))
    print('\n## per set')
    for s in sets:
        rs = [r for r in good if r['set'] == s]
        arms = [a for a in ORDER if a in rs[0]['by_arm']]
        print(f'\n{s}: {len(rs)} judgements')
        print('  arm | ' + ' | '.join(f"{r['judge']}{r['order']}" for r in rs) + ' | median overall | median rank')
        for a in arms:
            print(
                f"  {ARMN[a]:14} | "
                + ' | '.join(f"{r['by_arm'][a]['overall']} (#{r['by_arm'][a]['rank']})" for r in rs)
                + f" | {st.median(r['by_arm'][a]['overall'] for r in rs)} | {st.median(r['by_arm'][a]['rank'] for r in rs)}"
            )
        winners = {}
        for j in sorted(set(r['judge'] for r in rs)):
            jr = [r for r in rs if r['judge'] == j]
            tot = {
                a: (sum(r['by_arm'][a]['overall'] for r in jr), -sum(r['by_arm'][a]['rank'] for r in jr)) for a in arms
            }
            best = max(tot.values())
            winners[j] = [a for a in arms if tot[a] == best]
            tops = [min(arms, key=lambda a: r['by_arm'][a]['rank']) for r in jr]
            print(
                f"  {j}: winner {[ARMN[a] for a in winners[j]]}; top pick per order {[ARMN[a] for a in tops]} ({'same' if len(set(tops)) == 1 else 'CHANGED with order'}; orders judged {len(jr)})"
            )
        common = set.intersection(*[set(w) for w in winners.values()]) if winners else set()
        uniq = set(tuple(w) for w in winners.values())
        print(
            '  VERDICT:',
            f"{ARMN[list(common)[0]]} (all {len(winners)} judges)" if len(uniq) == 1 and len(common) == 1 else 'SPLIT',
        )
        if '-v' in sys.argv:
            for r in rs:
                for a in arms:
                    print(f"     {r['judge']}{r['order']} {ARMN[a]}: {r['by_arm'][a]['reason']}")
    print('\n## mean overall by judge and arm (valid judgements)')
    for j in ['opus', 'sol', 'neon']:
        jr = [r for r in good if r['judge'] == j]
        if not jr:
            continue
        print(
            ' ',
            j,
            len(jr),
            {ARMN[a]: round(st.mean(r['by_arm'][a]['overall'] for r in jr if a in r['by_arm']), 2) for a in ORDER},
        )
    print('\n## mean score by criterion and arm')
    for c in CRIT:
        print(' ', c, {ARMN[a]: round(st.mean(r['by_arm'][a][c] for r in good if a in r['by_arm']), 2) for a in ORDER})
    print('\n## by position label (overall)')
    pos = collections.defaultdict(list)
    for r in good:
        for a, v in r['by_arm'].items():
            pos[v['label']].append(v['overall'])
    print(' ', {k: round(st.mean(v), 2) for k, v in sorted(pos.items())})
