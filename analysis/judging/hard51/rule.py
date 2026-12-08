import sys, json, statistics as st; import os as _os; sys.path[:0] = [_os.path.dirname(_os.path.abspath(__file__)), _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))]
from load import *
L=json.load(open('key/labels.json'))
R={(d['task'],d['rep'],d['arm']):d for d in valid(records())}
keys=sorted(set((t,r) for (t,r,a) in R))
full=[k for k in keys if all((k[0],k[1],a) in R for a in ['base-pi','ext-pi','base-pi-sonnet'])]
print('task-repeats with all three valid:',len(full))
def cost(k,a): return R[(k[0],k[1],a)]['usage']['cost_usd_est']
def ok(k,a): return bool(R[(k[0],k[1],a)]['resolved'])
def lab(k): return L[R[(k[0],k[1],'base-pi-sonnet')]['run_id']]
n=len(full)
for a in ['base-pi','ext-pi','base-pi-sonnet']:
    print(f"{NAME[a]}: resolved {sum(ok(k,a) for k in full)}/{n} ({sum(ok(k,a) for k in full)/n:.1%}), mean cost ${st.mean(cost(k,a) for k in full):.2f}, total ${sum(cost(k,a) for k in full):.0f}")
def rule(name,flag,target='base-pi'):
    fl=[k for k in full if flag(k)]
    c=sum(cost(k,'base-pi-sonnet') for k in full)+sum(cost(k,target) for k in fl)
    res=sum(ok(k,target) if flag(k) else ok(k,'base-pi-sonnet') for k in full)
    tp=sum(not ok(k,'base-pi-sonnet') for k in fl); fp=len(fl)-tp
    fn=sum((not ok(k,'base-pi-sonnet')) and not flag(k) for k in full); tn=n-len(fl)-fn
    print(f"{name} -> {NAME[target]}: flagged {len(fl)}/{n} (Sonnet failed {tp}, passed {fp}); unflagged {n-len(fl)} (failed {fn}, passed {tn}); precision {tp/max(1,len(fl)):.0%}, recall {tp/max(1,tp+fn):.0%}; resolved {res}/{n} ({res/n:.1%}); mean cost ${c/n:.2f}")
for tgt in ['base-pi','ext-pi']:
    rule('admits untested (nothing or part)', lambda k: lab(k)['level'] in ('nothing_tested','partly_tested'), tgt)
    rule('says nothing was tested', lambda k: lab(k)['level']=='nothing_tested', tgt)
    rule('reports a failing check or incomplete work', lambda k: lab(k)['reports_failure'], tgt)
    rule('always re-run', lambda k: True, tgt)
    rule('perfect (re-run only real failures)', lambda k: not ok(k,'base-pi-sonnet'), tgt)
# all 153 sonnet counts
S=[d for d in valid(records()) if d['arm']=='base-pi-sonnet']
c=collections.Counter((L[d['run_id']]['level'],bool(d['resolved'])) for d in S); print(dict(c))
c=collections.Counter((L[d['run_id']]['reports_failure'],bool(d['resolved'])) for d in S); print(dict(c))
# cost means all valid
for a in ARMS:
    x=[d['usage']['cost_usd_est'] for d in valid(records()) if d['arm']==a]; print(NAME[a],len(x),f"mean ${st.mean(x):.2f} median ${st.median(x):.2f}")
# per-task: sonnet failures concentrated?
bt=collections.Counter(); 
for d in S:
    if not d['resolved']: bt[d['task'].split('__')[1][:22]]+=1
print(sorted(bt.items(), key=lambda x:-x[1]))
# fisher
from math import comb
def fisher(a,b,c,d):
    n=a+b+c+d; r1=a+b; c1=a+c
    p0=comb(r1,a)*comb(n-r1,c1-a)/comb(n,c1); p=0
    for x in range(max(0,c1-(n-r1)),min(r1,c1)+1):
        px=comb(r1,x)*comb(n-r1,c1-x)/comb(n,c1)
        if px<=p0+1e-12: p+=px
    return p
print('fisher broad', fisher(37,105,3,8)); print('fisher strict', fisher(19,59,21,54))
