"""Run one blind panel from its work directory. Finished judgements in key/full.json are skipped."""

import argparse, json
from pathlib import Path
from runpy import run_path

from inline import prompt
from verdict import parse
import judge
import paths

HERE = Path(__file__).resolve().parent
MAN = 'key/full.json'


def main(panel=None, parse_reply=parse):
    parser = argparse.ArgumentParser(description=__doc__)
    if panel is None:
        parser.add_argument('panel', choices=['hard51', 'noref', 'reb', 'screen'])
    parser.add_argument('--sets', help='comma-separated; default all')
    parser.add_argument('--judges', help='comma-separated keys of judges.json; default all in key/full.json')
    parser.add_argument('--par', type=int, default=3, help='judgements at a time per judge')
    args = parser.parse_args()
    rubric = run_path(str(HERE / (panel or args.panel) / 'rubric.py'))['HEAD']
    paths.only_process(MAN)
    man = json.loads(Path(MAN).read_text())
    sets = args.sets.split(',') if args.sets else None
    judges = args.judges.split(',') if args.judges else sorted({e['judge'] for e in man.values()})
    queues = {
        j: [
            k
            for k, e in sorted(man.items())
            if e['judge'] == j and not e.get('done') and judge.tries(e) < 3 and (not sets or e['set'] in sets)
        ]
        for j in judges
    }
    judge.run(man, MAN, queues, args.par, lambda e: prompt(e['set'], e['order'], rubric), parse_reply)


if __name__ == '__main__':
    main()
