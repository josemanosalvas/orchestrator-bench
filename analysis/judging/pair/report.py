"""Report a panel of pair/build_sets.py from its work directory: how often judges prefer the pair's patch.
The measure and its interval are those of settings/report.py. Usage: report.py <pair arm> <single arm>"""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'settings'))
from report import line, load

pair, single = sys.argv[1:]
man, rows = load()
print(f'valid judgements {len(rows)} of {len(man)}')
for judge in [None, *sorted({r['judge'] for r in rows})]:
    mine = [r for r in rows if judge in (None, r['judge'])]
    x = line(mine, pair, single, f'{pair}/{single}/{judge}')
    first = sum(r['label_rank']['A'] == 1 for r in mine)
    lo, hi = x['ci95']
    print(
        f"{judge or 'all':8} pair preferred {100 * x['preference']:.0f}% [{100 * lo:.0f}, {100 * hi:.0f}], "
        f"tasks {x['tasks_a_ahead']}/{x['tasks_even']}/{x['tasks_b_ahead']} (pair/even/single), "
        f'patch shown first preferred {first} of {len(mine)}'
    )
