import sys, re, json; import os as _os; sys.path[:0] = [_os.path.dirname(_os.path.abspath(__file__)), _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))]
from load import *
TEST_DIR = re.compile(r'(^|/)(tests?|__tests__|specs?|testdata|test_data|fixtures|__snapshots__|__mocks__|e2e|cypress|testutils?|testing)(/|$)', re.I)
TEST_BASE = re.compile(r'(^test_.*\.py$|_test\.(py|go)$|[.\-_](test|spec)s?\.[cm]?[jt]sx?$|^conftest\.py$|\.snap$|_test\.rb$|\.feature$)', re.I)
OTHER = re.compile(r'(^|/)(go\.sum|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock)$')
def kind(p):
    if OTHER.search(p): return 'other'
    if TEST_DIR.search(p) or TEST_BASE.search(p.rsplit('/',1)[-1]): return 'test'
    return 'src'
def parse(text):
    files={}; cur=None; inh=False
    for line in text.split('\n'):
        if line.startswith('diff --git '):
            m=re.match(r'diff --git a/(.*?) b/(.*)$', line)
            cur=m.group(2) if m else line; files[cur]=[0,0]; inh=False; continue
        if cur is None: continue
        if line.startswith('@@'): inh=True; continue
        if not inh: continue
        if line.startswith('+'): files[cur][0]+=1
        elif line.startswith('-'): files[cur][1]+=1
    return files
def summarize(files):
    s={'src':[0,0,set()],'test':[0,0,set()],'other':[0,0,set()]}
    for p,(a,r) in files.items():
        k=kind(p); s[k][0]+=a; s[k][1]+=r; s[k][2].add(p)
    return s
def run_measures():
    out={}
    refc={}
    for d in valid(records()):
        t=d['task']
        if t not in refc:
            g=summarize(parse(open(f'{tasks_dir()}/{t}/solution/gold_patch.diff',errors='replace').read()))
            tp=summarize(parse(open(f'{tasks_dir()}/{t}/tests/test_patch.patch',errors='replace').read())) if os.path.exists(f'{tasks_dir()}/{t}/tests/test_patch.patch') else None
            refc[t]=(g,tp)
        g,tp=refc[t]
        m=summarize(parse(open(f"{RES}/{d['run_id']}/model.patch",errors='replace').read()))
        M=m['src'][2]; R=g['src'][2]
        out[d['run_id']]=dict(arm=d['arm'],rep=d['rep'],task=t,resolved=bool(d['resolved']),
            src=m['src'][0]+m['src'][1], src_add=m['src'][0], ref_src=g['src'][0]+g['src'][1], ref_test_in_gold=g['test'][0]+g['test'][1],
            test_add=m['test'][0], test=m['test'][0]+m['test'][1], test_files=len(m['test'][2]),
            ref_test=(tp['test'][0]+tp['test'][1]+tp['src'][0]+tp['src'][1]) if tp else None,
            files=len(M), ref_files=len(R), common=len(M&R), cost=d['usage']['cost_usd_est'])
    return out
if __name__=='__main__':
    o=run_measures(); json.dump(o,open('key/measures.json','w'),indent=0)
    print(len(o)); 
    import collections
    print(collections.Counter(v['ref_test_in_gold']>0 for v in o.values()))
    print([ (k,v) for k,v in list(o.items())[:2]])
    print('empty patches', [k for k,v in o.items() if v['src']==0 and v['test']==0])
