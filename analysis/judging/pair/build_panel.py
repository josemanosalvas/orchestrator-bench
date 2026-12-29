"""Blind sets for many pair-against-single comparisons in one panel: two patches per set, one set per comparison and task
that both solved. The rules are those of build_sets.py: the first trial both solved, or each side's first solved trial
where they share none, no reference fix, and a second order that swaps the patches.
Usage: build_panel.py <pair arm>=<single arm> ... --seed <text> --records <results.jsonl> --tasks <task directories>
  --task-set <tasks/sets/*.json> --runs <runs dir> [--runs <runs dir>] [--judges opus56,astra,neon]
A runs dir holds results/<run id>/model.patch; a patch counts only if its hash is the published one.
Run from a work directory with key/ and sets/."""

import argparse, collections, hashlib, json, os, random, re

BAD = r'sbp-reb|sbp-|/home/|\.cache/|base-pi|ext-pi|plan-execute|orchestrator|\b(?:haiku|opus|sonnet|fable|claude|astra|luna|terra|codex|gemini|antigravity)\b'

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument('comparisons', nargs='+')
parser.add_argument('--seed', required=True)
parser.add_argument('--records', required=True)
parser.add_argument('--tasks', required=True)
parser.add_argument('--task-set', required=True)
parser.add_argument('--runs', action='append', required=True)
parser.add_argument('--judges', default='opus56,astra,neon')
args = parser.parse_args()
if os.path.exists('key/full.json'):
    raise SystemExit('key/full.json exists: these sets are being judged')
comparisons = [c.split('=') for c in args.comparisons]
arms = {a for c in comparisons for a in c}
task_set = set(json.load(open(args.task_set))['tasks'])

last = {}
for line in open(args.records):
    r = json.loads(line)
    if r['arm'] in arms and r['task'] in task_set and not r['void']:
        last[r['run_id']] = r
solved = {a: collections.defaultdict(dict) for a in arms}
for r in last.values():
    if r['resolved']:
        solved[r['arm']][r['task']][r['rep']] = r


def patch(r):
    for d in args.runs:
        try:
            raw = open(f"{d}/results/{r['run_id']}/model.patch", 'rb').read()
        except FileNotFoundError:
            continue
        if hashlib.sha256(raw).hexdigest() == r['patch']['sha256']:
            return raw.decode(errors='replace').rstrip('\n')
    raise SystemExit(f"{r['run_id']}: no patch with the published hash")


key = {'seed': args.seed, 'sets': {}}
state = {}
bodies = {}
for pair, single in comparisons:
    tasks = sorted(set(solved[pair]) & set(solved[single]))
    print(f'{pair} against {single}: {len(tasks)} tasks both solved')
    for task in tasks:
        sid = f"s{len(key['sets']) + 1:03d}"
        shared = set(solved[pair][task]) & set(solved[single][task])
        runs = {a: solved[a][task][min(shared or solved[a][task])] for a in (pair, single)}
        patches = {a: patch(r) for a, r in runs.items()}
        issue = open(f'{args.tasks}/{task}/instruction.md').read().strip()
        # Words that could name a side. Most hits are the project's own text: look at each before judging.
        for name, text in patches.items():
            hits = collections.Counter(m.lower() for m in re.findall(BAD, text, re.I))
            if hits:
                print('  CHECK', sid, task, name, dict(hits))
        order = [pair, single]
        random.Random(f'{args.seed}/{pair}/{single}/{task}').shuffle(order)
        orders = {}
        for n, o in (('1', order), ('2', order[::-1])):
            parts = [f'<task>\n{issue}\n</task>']
            parts += [f'<patch label="{L}">\n{patches[a]}\n</patch>' for L, a in zip('AB', o)]
            body = '\n\n'.join(parts) + '\n'
            bodies[f'sets/{sid}-order{n}.txt'] = body
            orders[n] = {
                'labels': {L: {'arm': a, 'run_id': runs[a]['run_id']} for L, a in zip('AB', o)},
                'sha256': hashlib.sha256(body.encode()).hexdigest(),
                'chars': len(body),
            }
            for j in args.judges.split(','):
                state[f'{sid}-{n}-{j}'] = {'set': sid, 'order': n, 'judge': j}
        key['sets'][sid] = {'group': f'{pair}={single}', 'task': task, 'same_trial': bool(shared), 'orders': orders}

for path, body in bodies.items():
    with open(path, 'w') as f:
        f.write(body)
json.dump(key, open('key/sets-key.json', 'w'), indent=1)
json.dump(state, open('key/full.json', 'w'), indent=1)
chars = sorted(len(b) for b in bodies.values())
print(
    'sets', len(key['sets']), 'judgements', len(state), 'characters: median', chars[len(chars) // 2], 'most', chars[-1]
)
