"""Run one council round: one judgement per (set, judge), the whole set in the prompt.
Usage: python3 <this directory>/run.py <round> [--judges opus,sol] [--par 2] [--sets a,b]
State: key/<round>-run.json. Safe to re-run: finished judgements are skipped."""

import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from rubric import PRE, HEAD, POST, CRIT
import judge, paths, verdict


def parse(reply, labels):
    return verdict.parse(reply, labels, CRIT)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('round')
    parser.add_argument('--judges', default='opus,sol')
    parser.add_argument('--sets')
    parser.add_argument('--par', type=int, default=2)
    args = parser.parse_args()
    path = f'key/{args.round}-run.json'
    judges = args.judges.split(',')
    sets = args.sets.split(',') if args.sets else None
    key = json.load(open(f'key/{args.round}-key.json'))['sets']
    paths.only_process(path)
    man = json.load(open(path)) if os.path.exists(path) else {}
    for s in sorted(key):
        for j in judges:
            man.setdefault(f'{s}/{j}', {'set': s, 'judge': j})
    judge.save(man, path)

    def prompt(e):
        labels = sorted(key[e['set']]['labels'])
        head = HEAD.format(n=len(labels), labels=', '.join(labels))
        return PRE + head + open(f"sets/{e['set']}.txt").read() + POST, labels

    def first(k):
        s = key[man[k]['set']]
        return s['rep'], s['chars']

    queues = {
        j: sorted(
            (
                k
                for k, e in man.items()
                if e['judge'] == j and not e.get('done') and judge.tries(e) < 3 and (not sets or e['set'] in sets)
            ),
            key=first,
        )
        for j in judges
    }
    judge.run(man, path, queues, args.par, prompt, parse)
