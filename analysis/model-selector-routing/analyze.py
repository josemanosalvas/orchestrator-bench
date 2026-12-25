#!/usr/bin/env python3
"""Score the selectors' routed policies against the existing run records.

usage: python3 -I analyze.py [reb|hard51]
Environment: PLAN_EXECUTE_EVALS_HOME, SELECTOR_CALLS, SELECTOR_PROMPTS,
SELECTOR_JUDGED, SELECTOR_CURVE_DIR (defaults: beside this script).
Reads calls.jsonl (selector answers), the result records, prompts/ (text length)
and judged-reb.json (council scores). Writes nothing but stdout and curve-<set>.csv.
"""

import collections, json, math, os, random, statistics as st, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def evals_home():
    v = os.environ.get('PLAN_EXECUTE_EVALS_HOME')
    if v:
        return v
    raise SystemExit('set PLAN_EXECUTE_EVALS_HOME to the directory holding the result records')


PROMPTS = os.environ.get('SELECTOR_PROMPTS') or os.path.join(HERE, 'prompts')
CALLS = os.environ.get('SELECTOR_CALLS') or os.path.join(HERE, 'calls.jsonl')
JUDGED = os.environ.get('SELECTOR_JUDGED') or os.path.join(HERE, 'judged-reb.json')
CURVE_DIR = os.environ.get('SELECTOR_CURVE_DIR') or HERE
SELECTORS = ['astra', 'fable', 'opus', 'sonnet', 'haiku']
B = 10000
random.seed(20261207)


def load_calls(sset):
    calls = {}
    for l in open(CALLS):
        r = json.loads(l)
        if r['set'] == sset and r['ok']:
            calls[(r['task'], r['selector'], r['rep'])] = r
    return calls


def load_records(path):
    recs = {}
    for l in open(path):
        if l.strip():
            r = json.loads(l)
            recs[r['run_id']] = r
    return recs


def tasks_reb():
    recs = load_records(os.path.join(evals_home(), 'reb-results.jsonl'))
    judged = json.load(open(JUDGED))
    T = {}
    for l in open(os.path.join(PROMPTS, 'reb.tsv')):
        short, inst = l.rstrip('\n').split('\t')
        o, s = recs[f'sbp-reb-{short}-base-pi-r1'], recs[f'sbp-reb-{short}-base-pi-sonnet-r1']
        assert o['task'] == inst and s['task'] == inst and not o['void'] and not s['void']
        j = judged.get(inst, {})
        T[short] = dict(
            O=float(o['resolved'] is True),
            S=float(s['resolved'] is True),
            Oc=o['usage']['cost_usd_est'],
            Sc=s['usage']['cost_usd_est'],
            Oj=j.get('base-pi'),
            Sj=j.get('base-pi-sonnet'),
            length=len(open(os.path.join(PROMPTS, 'reb', short + '.txt')).read()),
        )
    return T


def tasks_hard51():
    recs = load_records(os.path.join(evals_home(), 'sbp-results.jsonl'))
    T = {}
    for l in open(os.path.join(PROMPTS, 'hard51.tsv')):
        short, inst = l.rstrip('\n').split('\t')
        d = {}
        for arm, k in (('base-pi', 'O'), ('base-pi-sonnet', 'S')):
            rs = [r for r in recs.values() if r['task'] == inst and r['arm'] == arm and not r['void']]
            d[k] = st.mean(float(r['resolved'] is True) for r in rs)
            d[k + 'c'] = st.mean(r['usage']['cost_usd_est'] for r in rs)
        d.update(Oj=None, Sj=None, length=len(open(os.path.join(PROMPTS, 'hard51', short + '.txt')).read()))
        T[short] = d
    return T


def metrics(T, names, routes, callcost=None):
    """routes: list of dicts task -> True when sent to Opus (one per repeat); averaged over repeats.
    callcost: list of dicts task -> selector cost for that repeat."""
    n = len(names)
    RO = sum(T[t]['O'] for t in names)
    RS = sum(T[t]['S'] for t in names)
    cO = sum(T[t]['Oc'] for t in names) / n
    cS = sum(T[t]['Sc'] for t in names) / n
    perfect = sum(T[t]['Sc'] if (T[t]['S'] >= T[t]['O'] and T[t]['S'] > 0) else T[t]['Oc'] for t in names) / n
    out = collections.defaultdict(float)
    for i, route in enumerate(routes):
        q = sum(route[t] for t in names) / n
        R = sum(T[t]['O'] if route[t] else T[t]['S'] for t in names)
        C = sum(T[t]['Oc'] if route[t] else T[t]['Sc'] for t in names) / n
        if callcost:
            C += sum(callcost[i][t] for t in names) / n
        out['share'] += q
        out['resolved'] += R
        out['cost'] += C
        out['lift'] += R - (RS + q * (RO - RS))  # over random routing at the same Opus share
        crand = cS + (R - RS) / (RO - RS) * (cO - cS) if RO != RS else float('nan')
        out['ceil'] += (crand - C) / (cO - perfect) if cO != perfect else float('nan')
        out['caught'] += sum(route[t] for t in names if T[t]['O'] > T[t]['S'])
        out['both_s'] += sum(not route[t] for t in names if T[t]['O'] == 1 and T[t]['S'] == 1)
        jn = [t for t in names if T[t]['Oj'] is not None]
        if jn:
            out['judged'] += st.mean(T[t]['Oj'] if route[t] else T[t]['Sj'] for t in jn)
    out = {k: v / len(routes) for k, v in out.items()}
    out['saving'] = 1 - out['cost'] / cO
    return out


def boot(T, routes, callcost):
    names = list(T)
    samples = {'lift': [], 'ceil': [], 'saving': []}
    for _ in range(B):
        bs = random.choices(names, k=len(names))
        m = metrics(T, bs, routes, callcost)
        for k in samples:
            if m[k] == m[k]:
                samples[k].append(m[k])
    ci = {}
    for k, v in samples.items():
        v.sort()
        ci[k] = (v[int(0.025 * len(v))], v[int(0.975 * len(v)) - 1])
    return ci


def auc(pos, neg):
    if not pos or not neg:
        return float('nan')
    return sum((p > q) + 0.5 * (p == q) for p in pos for q in neg) / (len(pos) * len(neg))


def auc_ci(score, label, names):
    a = auc([score[t] for t in names if label[t]], [score[t] for t in names if not label[t]])
    v = []
    for _ in range(B):
        bs = random.choices(names, k=len(names))
        x = auc([score[t] for t in bs if label[t]], [score[t] for t in bs if not label[t]])
        if x == x:
            v.append(x)
    v.sort()
    return a, v[int(0.025 * len(v))], v[int(0.975 * len(v)) - 1]


def row(name, m, ci=None, extra=''):
    c = f"{m['ceil'] * 100:+.0f}%" + (f" [{ci['ceil'][0] * 100:+.0f}, {ci['ceil'][1] * 100:+.0f}]" if ci else '')
    l = f"{m['lift']:+.1f}" + (f" [{ci['lift'][0]:+.1f}, {ci['lift'][1]:+.1f}]" if ci else '')
    j = f"{m['judged']:.2f}" if 'judged' in m else '-'
    s = f"{m['saving'] * 100:+.0f}%" + (f" [{ci['saving'][0] * 100:+.0f}, {ci['saving'][1] * 100:+.0f}]" if ci else '')
    print(
        f"{name:34} | {m['share'] * 100:3.0f}% | {m['resolved']:5.1f} | ${m['cost']:.3f} | {s:16} | "
        f"{m['caught']:.1f} | {m['both_s']:.1f} | {l:18} | {c:18} | {j} {extra}"
    )


def main():
    sset = sys.argv[1] if len(sys.argv) > 1 else 'reb'
    T = tasks_reb() if sset.endswith('reb') else tasks_hard51()
    names = list(T)
    calls = load_calls(sset)
    reps = sorted({k[2] for k in calls})
    n = len(names)
    cat = collections.Counter((T[t]['O'], T[t]['S']) for t in names)
    print(f'set {sset}: {n} tasks; (Opus, Sonnet) outcome counts {sorted(cat.items())}')
    print(
        f"judged tasks: {sum(T[t]['Oj'] is not None for t in names)}; selector calls ok: {len(calls)}; "
        f"selector spend ${sum(r['cost_usd'] for r in calls.values()):.2f}"
    )
    need = {t: T[t]['O'] > T[t]['S'] for t in names}  # Opus does better than Sonnet
    sres = {t: T[t]['S'] == 1 for t in names}  # Sonnet (always) resolves
    print(
        '\npolicy | Opus share | resolved | cost/task | saving vs Opus [95%] | Opus-better tasks sent to Opus (of '
        f"{sum(need.values())}) | both-pass sent to Sonnet (of {sum(T[t]['O'] == 1 and T[t]['S'] == 1 for t in names)}) | "
        'resolved over random at same share [95%] | share of perfect selector\'s saving at equal resolved [95%] | judged'
    )
    fixed = {
        'always Opus': {t: True for t in names},
        'always Sonnet': {t: False for t in names},
        'perfect (Opus where Sonnet fails)': {t: not (T[t]['S'] >= T[t]['O'] and T[t]['S'] > 0) for t in names},
        'oracle (Opus only where it helps)': {t: T[t]['O'] > T[t]['S'] for t in names},
    }
    for k, r in fixed.items():
        row(k, metrics(T, names, [r]))
    med = st.median(T[t]['length'] for t in names)
    r = {t: T[t]['length'] > med for t in names}
    row('length rule (longer half to Opus)', metrics(T, names, [r]), boot(T, [r], None))
    r = {t: T[t]['length'] <= med for t in names}
    row('length rule (shorter half to Opus)', metrics(T, names, [r]), boot(T, [r], None))

    curve = open(os.path.join(CURVE_DIR, f'curve-{sset}.csv'), 'w')
    curve.write('selector,score,threshold,opus_share,resolved,cost,saving,lift,ceil,caught\n')
    summary = {}
    for sel in SELECTORS:
        have = [rep for rep in reps if all((t, sel, rep) in calls for t in names)]
        if not have:
            print(f'{sel}: incomplete')
            continue
        routes = [{t: calls[(t, sel, rep)]['pick'] == 'strong' for t in names} for rep in have]
        cc = [{t: calls[(t, sel, rep)]['cost_usd'] for t in names} for rep in have]
        m = metrics(T, names, routes, cc)
        row(f'{sel}: own pick (mean of {len(have)})', m, boot(T, routes, cc))
        if sset.endswith('reb'):
            K = sum(need.values())
            ps_ = []
            for r in routes:
                k = sum(r[t] for t in names if need[t])
                N = sum(r.values())
                ps_.append(
                    (
                        k,
                        N,
                        sum(math.comb(K, i) * math.comb(n - K, N - i) for i in range(k, min(K, N) + 1))
                        / math.comb(n, N),
                    )
                )
            print(
                '      per repeat: Opus-only tasks sent to Opus, tasks sent to Opus, chance of that many or more by luck: '
                + '; '.join(f'{k} of {K}, {N}, p={p:.3f}' for k, N, p in ps_)
            )
        pc = {t: st.mean(calls[(t, sel, rep)]['p_cheap'] for rep in have) for t in names}
        ps = {t: st.mean(calls[(t, sel, rep)]['p_strong'] for rep in have) for t in names}
        gap = {t: ps[t] - pc[t] for t in names}
        allcost = [{t: sum(c[t] for c in cc) for t in names}]
        if len(have) > 1:
            maj = {t: sum(r[t] for r in routes) * 2 > len(routes) for t in names}
            row(f'{sel}: majority of {len(have)}', metrics(T, names, [maj], allcost), boot(T, [maj], allcost))
        # threshold sweeps (cost includes all repeats' calls); best point is chosen in hindsight
        best = {}
        for label, score, to_opus in (('p_cheap', pc, lambda v, th: v < th), ('gap', gap, lambda v, th: v >= th)):
            ths = sorted(set(score.values()))
            ths = [ths[0] - 1] + [(a + b) / 2 for a, b in zip(ths, ths[1:])] + [ths[-1] + 1]
            for th in ths:
                r = {t: to_opus(score[t], th) for t in names}
                mm = metrics(T, names, [r], allcost)
                curve.write(
                    f"{sel},{label},{th:.4f},{mm['share']:.3f},{mm['resolved']:.2f},{mm['cost']:.4f},{mm['saving']:.3f},{mm['lift']:.2f},{mm['ceil']:.3f},{mm['caught']:.0f}\n"
                )
                if label not in best or mm['ceil'] > best[label][1]['ceil']:
                    best[label] = (th, mm, r)
            th, mm, r = best[label]
            row(f'{sel}: best {label} cut, hindsight', mm, None, f'(cut {th:.3f})')
        summary[sel] = dict(pc=pc, gap=gap, routes=routes, have=have)

    print('\nranking signal: AUC [95% bootstrap]; 0.5 = none')
    print(f"  labels: Sonnet resolves {sum(sres.values())} of {n}; Opus better than Sonnet {sum(need.values())} of {n}")
    opres = [t for t in names if T[t]['O'] == 1]
    scores = {f'{sel} p_cheap': summary[sel]['pc'] for sel in summary}
    scores.update({f'{sel} gap': summary[sel]['gap'] for sel in summary})
    scores['text length (shorter = easier)'] = {t: -T[t]['length'] for t in names}
    if len(summary) >= 3:
        scores[f'mean of {len(summary)} selectors p_cheap'] = {
            t: st.mean(summary[s]['pc'][t] for s in summary) for t in names
        }
    for k, sc in scores.items():
        if k.endswith('gap'):
            a = auc_ci(sc, need, names)
            b = auc_ci(sc, need, opres)
            print(
                f"  {k:34} Opus-better vs rest {a[0]:.2f} [{a[1]:.2f}, {a[2]:.2f}]; Opus-better vs both-pass {b[0]:.2f} [{b[1]:.2f}, {b[2]:.2f}]"
            )
        else:
            a = auc_ci(sc, sres, names)
            neg = {t: -v for t, v in sc.items()}
            b = auc_ci(neg, need, opres)
            print(
                f"  {k:34} Sonnet resolves vs not {a[0]:.2f} [{a[1]:.2f}, {a[2]:.2f}]; Opus-better vs both-pass {b[0]:.2f} [{b[1]:.2f}, {b[2]:.2f}]"
            )

    print('\nstability across repeats')
    for sel, s in summary.items():
        if len(s['have']) < 2:
            continue
        agree = sum(len({r[t] for r in s['routes']}) == 1 for t in names) / n
        within = st.mean(st.pstdev([calls[(t, sel, rep)]['p_cheap'] for rep in s['have']]) for t in names)
        between = st.pstdev(list(s['pc'].values()))
        shares = [sum(r.values()) / n for r in s['routes']]
        rng = (min(s['pc'].values()), max(s['pc'].values()))
        print(
            f"  {sel}: all repeats pick the same model on {agree * 100:.0f}% of tasks; Opus share per repeat {[round(x, 2) for x in shares]}; "
            f"p_cheap SD within task {within:.3f}, between tasks {between:.3f}, range of task means {rng[0]:.2f}-{rng[1]:.2f}"
        )
    if len(summary) > 1:
        print(
            '  agreement between selectors (Pearson r of mean p_cheap):',
            {
                f'{a}-{b}': round(st.correlation(list(summary[a]['pc'].values()), list(summary[b]['pc'].values())), 2)
                for i, a in enumerate(summary)
                for b in list(summary)[i + 1 :]
            },
        )


if __name__ == '__main__':
    main()
