"""Blind sets for a pair against one model alone on SWE-rebench: one patch per side on every task both solved.
The patches are from the first trial both solved, or each side's first solved trial where they share none. No reference
fix. Two seeded orders: the second swaps the patches. The key goes to key/, never into a set.
Usage: build_sets.py <pair arm>=<runs dir> <single arm>=<runs dir> --seed <text> [--judges opus56,astra]
  [--records <results.jsonl>] [--max-tasks 60]
With --max-tasks the seed draws that many of the tasks both solved.
A runs dir holds results/<run id>/model.patch. Run from a work directory with key/ and sets/."""

import argparse, collections, hashlib, json, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import paths

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
BAD = ['sbp-reb', '/home/', '.cache/', 'base-pi', 'ext-pi', 'plan-execute', 'orchestrator', 'haiku', 'opus', 'claude']

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument('sides', nargs=2)
parser.add_argument('--seed', required=True)
parser.add_argument('--judges', default='opus56,astra')
parser.add_argument('--records', default=os.path.join(REPO, 'records', 'swe-rebench', 'results.jsonl'))
parser.add_argument('--max-tasks', type=int)
args = parser.parse_args()
dirs = dict(s.split('=', 1) for s in args.sides)
arms = list(dirs)

solved = {a: collections.defaultdict(dict) for a in arms}
for line in open(args.records):
    r = json.loads(line)
    if r['arm'] in dirs and r['resolved'] and not r['void']:
        solved[r['arm']][r['task']][r['rep']] = r

key = {'seed': args.seed, 'sets': {}}
state = {}
tasks = sorted(set(solved[arms[0]]) & set(solved[arms[1]]))
print('tasks both solved', len(tasks))
if args.max_tasks and len(tasks) > args.max_tasks:
    tasks = sorted(random.Random(f'{args.seed}/tasks').sample(tasks, args.max_tasks))
for i, task in enumerate(tasks):
    sid = f's{i + 1:02d}'
    shared = set.intersection(*(set(solved[a][task]) for a in arms))
    runs, patches = {}, {}
    for a in arms:
        r = solved[a][task][min(shared or solved[a][task])]
        raw = open(f"{dirs[a]}/results/{r['run_id']}/model.patch", 'rb').read()
        assert hashlib.sha256(raw).hexdigest() == r['patch']['sha256'], f"{r['run_id']}: not the published patch"
        runs[a] = r['run_id']
        patches[a] = raw.decode(errors='replace').rstrip('\n')
    order = arms[:]
    random.Random(f'{args.seed}/{task}').shuffle(order)
    issue = open(f'{paths.SWE_REBENCH_TASKS}/{task}/instruction.md').read().strip()
    # Words that could name a side. Most hits are the project's own text: look at each before judging.
    for name, text in [('task', issue), *patches.items()]:
        hits = [w for w in BAD if w in text.lower()]
        if hits:
            print('  CHECK', sid, name, hits)
    orders = {}
    for n, o in (('1', order), ('2', order[::-1])):
        parts = [f'<task>\n{issue}\n</task>']
        parts += [f'<patch label="{L}">\n{patches[a]}\n</patch>' for L, a in zip('AB', o)]
        body = '\n\n'.join(parts) + '\n'
        with open(f'sets/{sid}-order{n}.txt', 'w') as f:
            f.write(body)
        orders[n] = {
            'labels': {L: {'arm': a, 'run_id': runs[a]} for L, a in zip('AB', o)},
            'sha256': hashlib.sha256(body.encode()).hexdigest(),
            'chars': len(body),
        }
        for j in args.judges.split(','):
            state[f'{sid}-{n}-{j}'] = {'set': sid, 'order': n, 'judge': j}
    key['sets'][sid] = {'group': 'pair', 'task': task, 'same_trial': bool(shared), 'orders': orders}

if os.path.exists('key/full.json'):
    raise SystemExit('key/full.json exists: these sets are being judged')
json.dump(key, open('key/sets-key.json', 'w'), indent=1)
json.dump(state, open('key/full.json', 'w'), indent=1)
print('sets', len(key['sets']), 'judgements', len(state))
