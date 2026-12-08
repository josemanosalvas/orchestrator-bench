import sys, json, statistics as st; import os as _os; sys.path[:0] = [_os.path.dirname(_os.path.abspath(__file__)), _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))]
from load import *
M=json.load(open('key/measures.json')); L=json.load(open('key/labels.json'))
def med(x): return st.median(x) if x else float('nan')
def q(x,p):
    x=sorted(x); return x[min(len(x)-1,int(p*len(x)))]
def table(filt,title):
    print('\n##',title)
    print('arm|n|src med|ref med|ratio med|ratio IQR|>2x ref|<0.5x ref|file recall|runs w/ extra src files|extra files med(of those)|jaccard|wrote tests|test lines added med (writers)|test lines med all')
    for a in ARMS:
        rs=[v for v in M.values() if v['arm']==a and filt(v)]
        if not rs: continue
        ratio=[v['src']/v['ref_src'] for v in rs if v['ref_src']>0]
        rec=[v['common']/v['ref_files'] for v in rs if v['ref_files']]
        jac=[v['common']/(v['files']+v['ref_files']-v['common']) for v in rs if (v['files']+v['ref_files']-v['common'])>0]
        extra=[v['files']-v['common'] for v in rs]
        wt=[v['test_add'] for v in rs if v['test_add']>0]
        print(f"{NAME[a]}|{len(rs)}|{med([v['src'] for v in rs]):.0f}|{med([v['ref_src'] for v in rs]):.0f}|{med(ratio):.2f}|{q(ratio,.25):.2f}-{q(ratio,.75):.2f}|{sum(r>2 for r in ratio)}|{sum(r<.5 for r in ratio)}|{st.mean(rec):.2f}|{sum(e>0 for e in extra)}|{med([e for e in extra if e>0]):.0f}|{st.mean(jac):.2f}|{len(wt)} ({len(wt)/len(rs):.0%})|{med(wt):.0f}|{med([v['test_add'] for v in rs]):.0f}")
table(lambda v:True,'all valid runs')
table(lambda v:v['rep']==1,'repeat 1 only')
table(lambda v:v['resolved'],'resolved runs only')
table(lambda v:v['rep']==1 and v['resolved'],'repeat 1 resolved')
print('\n## final message')
recs={d['run_id']:d for d in valid(records())}
for a in ARMS:
    c=collections.Counter(); n=0
    for rid,o in L.items():
        if recs[rid]['arm']!=a: continue
        n+=1; c[o['level']]+=1; c[('f',o['level'],recs[rid]['resolved'])]+=1
        c['rf']+=o['reports_failure']
    print(NAME[a],n,{k:v for k,v in c.items() if isinstance(k,str)}, 'fail by level',{k[1]:v for k,v in c.items() if isinstance(k,tuple) and not k[2]})
# test-writing vs resolved
print('\n## wrote tests vs outcome')
for a in ARMS:
    c=collections.Counter((v['test_add']>0,v['resolved']) for v in M.values() if v['arm']==a)
    print(NAME[a],dict(c))
