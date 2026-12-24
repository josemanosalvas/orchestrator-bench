"""Blind sets for the settings panel: per pair, the tasks every candidate resolved, one patch per candidate.
Candidates are the pair with the lean prompt, the default prompt and the Neon setup, and its planner's model by itself.
No reference fix. Two seeded orders, neutral labels. The key goes to key/, never into a set.
Usage: build_sets.py [group ...]   (opus, fable, astra; default all). Run from a work directory."""

import csv, json, os, random, hashlib, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import paths

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
REP = os.path.join(REPO, 'docs', 'reports')
SEED = 'settings-panel-2026-12-21'
JUDGES = ['astra', 'opus', 'neon']


def need(name):
    v = os.environ.get(name)
    if not v:
        raise SystemExit(f'set {name}')
    return v


def from_csv(path, want, idcol='run_id'):
    """{task: (run id, resolved)} for the rows of a published run list that match `want`."""
    out = {}
    for r in csv.DictReader(open(os.path.join(REP, path))):
        if all(r.get(k) == v for k, v in want.items()):
            assert r['task'] not in out, (path, want, r['task'])
            out[r['task']] = (r[idcol], r['resolved'] == '1')
    return out


def from_jsonl(path, arm, rep=1, tasks=None):
    """{task: (run id, resolved)}: the latest grade of each run, void runs dropped, the earliest run of each task kept."""
    last = {}
    for line in open(path):
        if line.strip():
            d = json.loads(line)
            if d['arm'] == arm and d.get('rep', 1) == rep:
                last[d['run_id']] = d
    out = {}
    for d in sorted(last.values(), key=lambda d: d['started_at']):
        if d.get('void') or (tasks is not None and d['task'] not in tasks):
            continue
        out.setdefault(d['task'], (d['run_id'], bool(d['resolved'])))
    return out


def groups():
    S = need('SETTINGS_RUNS')  # holds default/, leanpair/ and neon/, each with reb-results.jsonl and results/
    cl = lambda pair, setting: from_csv(
        '2026-12-19-astra-lean-planner/runs-claude.csv', {'pair': pair, 'setting': setting, 'trial': '1'}
    )
    t32 = set(cl('opus-sonnet', 'default'))
    g = {}
    g['opus'] = {
        'lean': (cl('opus-sonnet', 'lean'), f'{S}/leanpair'),
        'default': (cl('opus-sonnet', 'default'), f'{S}/default'),
        'neon': (cl('opus-sonnet', 'neon'), f'{S}/neon'),
        'solo': (
            from_jsonl(os.path.join(REPO, 'records', 'swe-rebench', 'results.jsonl'), 'base-pi', tasks=t32),
            paths.EVALS_HOME,
        ),
    }
    g['fable'] = {
        'lean': (cl('fable-sonnet', 'lean'), f'{S}/leanpair'),
        'default': (cl('fable-sonnet', 'default'), f'{S}/default'),
        'neon': (cl('fable-sonnet', 'neon'), f'{S}/neon'),
        'solo': (from_jsonl(f'{S}/default/reb-results.jsonl', 'base-pi-fable-medium', tasks=t32), f'{S}/default'),
    }
    pilot = lambda arm: from_csv('2026-12-13-astra-pilot/runs.csv', {'arm': arm})
    g['astra'] = {
        'lean': (
            from_csv('2026-12-19-astra-lean-planner/runs.csv', {'arm': 'astra63-sol-lean', 'rep': '1'}),
            need('ASTRA_LEAN_RUNS'),
        ),
        'default': (pilot('astra63-sol'), need('ASTRA_PILOT_RUNS')),
        'solo': (pilot('astra63-solo'), need('ASTRA_PILOT_RUNS')),
    }
    return g


def derange(o, rng):
    while True:
        p = o[:]
        rng.shuffle(p)
        if all(a != b for a, b in zip(p, o)):
            return p


if __name__ == '__main__':
    TASKS = paths.SWE_REBENCH_TASKS
    os.makedirs('key', exist_ok=True)
    os.makedirs('sets', exist_ok=True)
    kp = 'key/sets-key.json'
    key = json.load(open(kp)) if os.path.exists(kp) else {'seed': SEED, 'sets': {}}
    mp = 'key/full.json'
    man = json.load(open(mp)) if os.path.exists(mp) else {}
    G = groups()
    bad_words = ['sbp-reb', '/home/', '.cache/', 'base-pi', 'ext-pi', 'neon-setup', '-lean', 'astra63', 'plan-execute']
    for name in sys.argv[1:] or list(G):
        cand = G[name]
        arms = list(cand)
        for a, (runs, _) in cand.items():
            print(name, a, 'attempts', len(runs), 'resolved', sum(ok for _, ok in runs.values()))
        tasks = sorted(t for t in cand[arms[0]][0] if all(t in cand[a][0] and cand[a][0][t][1] for a in arms))
        for i, t in enumerate(tasks):
            sid = f'{name}{i + 1:02d}'
            rng = random.Random(f'{SEED}/{name}/{t}')
            o1 = arms[:]
            rng.shuffle(o1)
            o2 = derange(o1, rng)
            issue = open(f'{TASKS}/{t}/instruction.md').read().strip()
            entry = {'group': name, 'task': t, 'orders': {}}
            for n, o in ((1, o1), (2, o2)):
                parts = [f'<task>\n{issue}\n</task>']
                lab = {}
                for j, a in enumerate(o):
                    L = chr(65 + j)
                    rid = cand[a][0][t][0]
                    lab[L] = {'arm': a, 'run_id': rid}
                    patch = open(f'{cand[a][1]}/results/{rid}/model.patch', errors='replace').read().rstrip('\n')
                    assert patch.strip(), (sid, a, rid)
                    parts.append(f'<patch label="{L}">\n{patch}\n</patch>')
                body = '\n\n'.join(parts) + '\n'
                hits = [b for b in bad_words if b in body]
                if hits:
                    print('  CHECK', sid, n, hits)
                open(f'sets/{sid}-order{n}.txt', 'w').write(body)
                entry['orders'][str(n)] = {
                    'labels': lab,
                    'sha256': hashlib.sha256(body.encode()).hexdigest(),
                    'chars': len(body),
                    'flagged': hits,
                }
                for j in JUDGES:
                    man.setdefault(f'{sid}-{n}-{j}', {'set': sid, 'order': str(n), 'judge': j})
            if sid in key['sets']:
                assert key['sets'][sid]['orders']['1']['sha256'] == entry['orders']['1']['sha256'], (
                    f'{sid} changed since it was built'
                )
            key['sets'][sid] = entry
            print(' ', sid, t[9:], 'chars', entry['orders']['1']['chars'])
        print(name, 'sets', len(tasks))
    json.dump(key, open(kp, 'w'), indent=1)
    json.dump(man, open(mp, 'w'), indent=1)
    print('judgements', len(man))
