#!/usr/bin/env python3
"""Where a pair's planner cost goes, from Pi's per-call telemetry.

usage: analyze.py --counted counted.json --runs DIR [--runs DIR ...]
                  [--csv LABEL=runs.csv ...] --out results/phases.csv

--counted  the output of counted.mjs (the leaderboard's counted pair runs)
--runs     a directory of saved runs, one `<run id>/pi-telemetry.jsonl` each
--csv      a report's runs.csv (pilot runs outside the leaderboard), with a label

Each planner call is one of three phases: `plan` is the call that hands the plan
to the executor, `reading` every earlier call of that planning turn, and `review`
every call after the executor hands back. Its cost is also split by token type
with the SWE price table; reasoning is the part of output Pi reports as reasoning.
A run is kept only when its telemetry adds up to the cost its record reports.
"""

import argparse, collections, csv, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PRICES = json.load(open(os.path.join(HERE, '../../harness/swebench/prices.json')))['models']


def token_costs(model, u):
    p = PRICES[model]
    for tier in p.get('tiers', []):
        if u['input'] + u['cacheRead'] + u['cacheWrite'] > tier['input_tokens_above']:
            p = tier
    return {
        'new_input': (u['input'] * p['input'] + u['cacheWrite'] * p.get('cache_write_5m', 0)) / 1e6,
        'cached_input': u['cacheRead'] * p['cache_read'] / 1e6,
        'output': u['output'] * p['output'] / 1e6,
    }


def calls_of(path):
    calls, last_plan = [], None
    for line in open(path):
        m = json.loads(line)
        if m['type'] == 'assistant_message':
            phase = 'execute' if m['phase'] != 'plan' else 'review' if m.get('planKind') == 'review' else 'reading'
            c = {
                'phase': phase,
                'model': m['model'],
                'thinking': m.get('thinking'),
                'cost': m.get('cost') or 0,
                'usage': m['usage'],
            }
            calls.append(c)
            last_plan = c if m['phase'] == 'plan' else None
        elif m['type'] == 'transition' and m['from'] == 'plan' and m['to'] == 'execute':
            if last_plan and last_plan['phase'] == 'reading':
                last_plan['phase'] = 'plan'
            last_plan = None
    return calls


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--counted', required=True)
    ap.add_argument('--runs', action='append', required=True)
    ap.add_argument('--csv', action='append', default=[])
    ap.add_argument('--out', required=True)
    a = ap.parse_args()

    wanted = [(r['source'], r['run_id'], r['planner_usd'], r['executor_usd'], None) for r in json.load(open(a.counted))]
    for spec in a.csv:
        label, path = spec.split('=', 1)
        for r in csv.DictReader(open(path)):
            if '|' in r['models']:
                wanted.append((label, r['run_id'], None, None, float(r['estimated_usd'])))

    groups, dropped = collections.defaultdict(list), collections.Counter()
    for source, run_id, planner_usd, executor_usd, total_usd in wanted:
        path = next((p for d in a.runs if os.path.exists(p := os.path.join(d, run_id, 'pi-telemetry.jsonl'))), None)
        if not path:
            dropped[source, 'no telemetry'] += 1
            continue
        calls = calls_of(path)
        planner = [c for c in calls if c['phase'] != 'execute']
        executor = [c for c in calls if c['phase'] == 'execute']
        if not planner or not executor:
            dropped[source, 'no planner or executor call'] += 1
            continue
        p_usd, e_usd = sum(c['cost'] for c in planner), sum(c['cost'] for c in executor)
        same = (
            abs(p_usd + e_usd - total_usd) < 1e-4
            if total_usd is not None
            else abs(p_usd - planner_usd) < 1e-4 and abs(e_usd - executor_usd) < 1e-4
        )
        if not same:
            dropped[source, 'telemetry of another attempt'] += 1
            continue
        settings = [{(c['model'], c['thinking']) for c in side} for side in (planner, executor)]
        if any(len(s) != 1 for s in settings):
            dropped[source, 'several models in one role'] += 1
            continue
        run = collections.Counter(
            runs=1, usd=p_usd + e_usd, planner_usd=p_usd, reviewed=int(any(c['phase'] == 'review' for c in planner))
        )
        for c in planner:
            run[c['phase']] += c['cost']
            parts = token_costs(c['model'], c['usage'])
            assert abs(sum(parts.values()) - c['cost']) <= 1e-6 + 1e-4 * c['cost'], (
                run_id,
                c['model'],
                'price table does not reproduce the call cost',
            )
            run.update(parts)
            if c['usage']['output']:
                run['reasoning'] += parts['output'] * min(1, c['usage'].get('reasoning', 0) / c['usage']['output'])
        ((pm, pt),) = settings[0]
        ((em, et),) = settings[1]
        groups[source, f'{pm} {pt}', f'{em} {et}'].append(run)

    fields = [
        'source',
        'planner',
        'executor',
        'runs',
        'usd_per_run',
        'planner_usd_per_run',
        'planner_share',
        'reading',
        'plan',
        'review',
        'runs_with_review',
        'new_input',
        'cached_input',
        'output',
        'reasoning',
    ]
    with open(a.out, 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator='\n')
        w.writeheader()
        for (source, planner, executor), runs in sorted(groups.items()):
            t = collections.Counter()
            for r in runs:
                t.update(r)
            n, p = t['runs'], t['planner_usd']
            share = {
                k: round(t[k] / p, 3)
                for k in ['reading', 'plan', 'review', 'new_input', 'cached_input', 'output', 'reasoning']
            }
            w.writerow(
                {
                    'source': source,
                    'planner': planner,
                    'executor': executor,
                    'runs': n,
                    'usd_per_run': round(t['usd'] / n, 3),
                    'planner_usd_per_run': round(p / n, 3),
                    'planner_share': round(p / t['usd'], 3),
                    'runs_with_review': round(t['reviewed'] / n, 3),
                    **share,
                }
            )
    print(f"{sum(len(v) for v in groups.values())} runs in {len(groups)} configurations", file=sys.stderr)
    for (source, why), n in sorted(dropped.items()):
        print(f'dropped {n}: {source}, {why}', file=sys.stderr)


if __name__ == '__main__':
    main()
