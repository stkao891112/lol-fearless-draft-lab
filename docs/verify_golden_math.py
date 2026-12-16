# -*- coding: utf-8 -*-
# Fearless Draft Lab 規格書 §3.8 黃金測資獨立驗算腳本（Python 3 標準庫可直跑）
# 執行：python docs/verify_golden_math.py
import math
TW={'SIG':1.0,'COM':0.75,'BAK':0.35}
STATES={'0:0':(1.00,1.00),'1:0':(0.95,1.05),'0:1':(1.05,0.95),'2:0':(0.85,1.10),'1:1':(1.05,0.90),
        '0:2':(1.40,0.35),'2:1':(0.85,1.05),'1:2':(1.35,0.25),'2:2':(1.50,0.00)}
TAGS=['Engage','Frontline','AP','AD','Scaling','Peel','Pick','Lane']
# champ: (pr+br, primary, secondary)
META={
 'Aurora':(0.50,['AP','Pick'],['Lane']),
 'Ornn':(0.40,['Frontline','Engage'],[]),
 'Poppy':(0.35,['Frontline','Peel'],['Engage']),
 'Wukong':(0.55,['Engage','AD'],['Frontline']),
 'Jarvan IV':(0.45,['Engage','Pick'],['Frontline']),
 'Azir':(0.70,['Scaling','AP'],['Lane']),
 'Hwei':(0.55,['AP','Pick'],['Scaling']),
 'Viktor':(0.30,['Scaling','AP'],[]),
 'Xayah':(0.50,['AD','Peel'],[]),
 'Lucian':(0.45,['AD','Lane'],[]),
 'Draven':(0.20,['Lane','AD'],[]),
 'Thresh':(0.45,['Pick','Peel'],['Engage']),
 'Nami':(0.40,['Peel','Lane'],['Engage']),
 # APX
 'Jayce':(0.50,['Lane','AD'],[]),
 'Gwen':(0.45,['AP','Scaling'],['Frontline']),
 'Camille':(0.30,['Pick'],['Lane']),
 'Lee Sin':(0.75,['Pick','Lane'],['Engage']),
 'Nidalee':(0.40,['Lane','Pick'],['AP']),
 'Graves':(0.30,['AD'],['Lane']),
 'LeBlanc':(0.50,['Pick','AP'],[]),
 'Sylas':(0.55,['AP'],['Engage']),
 'Cassiopeia':(0.20,['Scaling','AP'],[]),
 'Zeri':(0.55,['Scaling','AD'],[]),
 'Caitlyn':(0.45,['Lane','AD'],[]),
 'Smolder':(0.25,['Scaling'],[]),
 'Leona':(0.60,['Engage','Frontline'],[]),
 'Lulu':(0.35,['Peel'],['Scaling']),
 'Karma':(0.30,['Lane','Peel'],[]),
}
# team -> list of (player, role, champ, tier, w, n, cv, tags)
SMB=[('Bastion','TOP','Aurora','COM',5,7,0.50,['REVEAL']),('Bastion','TOP','Ornn','COM',4,6,0.45,[]),('Bastion','TOP','Poppy','BAK',1,2,0.60,['INS']),
 ('Kestrel','JGL','Wukong','SIG',9,12,0.55,[]),('Kestrel','JGL','Jarvan IV','COM',5,8,0.45,[]),('Kestrel','JGL','Poppy','COM',4,5,0.80,['INS']),
 ('Soren','MID','Azir','SIG',11,14,0.65,[]),('Soren','MID','Hwei','COM',6,8,0.70,[]),('Soren','MID','Viktor','BAK',2,3,0.40,[]),('Soren','MID','Aurora','BAK',1,2,0.50,['REVEAL']),
 ('Vale','BOT','Xayah','SIG',10,13,0.55,[]),('Vale','BOT','Lucian','COM',5,7,0.50,[]),('Vale','BOT','Draven','BAK',1,1,0.40,[]),
 ('Halden','SUP','Thresh','SIG',8,11,0.60,[]),('Halden','SUP','Nami','COM',5,8,0.50,[]),('Halden','SUP','Poppy','BAK',0,0,0.60,['INS'])]
APX=[('Ironside','TOP','Jayce','SIG',8,11,0.55,[]),('Ironside','TOP','Gwen','COM',4,6,0.50,[]),('Ironside','TOP','Camille','BAK',1,2,0.40,[]),
 ('Corvid','JGL','Lee Sin','SIG',10,13,0.75,['BAIT']),('Corvid','JGL','Nidalee','BAK',2,4,0.50,[]),('Corvid','JGL','Graves','BAK',2,3,0.35,[]),
 ('Quill','MID','LeBlanc','SIG',9,12,0.60,[]),('Quill','MID','Sylas','COM',5,7,0.55,[]),('Quill','MID','Cassiopeia','BAK',1,2,0.40,[]),
 ('Rook','BOT','Zeri','SIG',9,12,0.55,[]),('Rook','BOT','Caitlyn','COM',4,7,0.50,[]),('Rook','BOT','Smolder','BAK',1,2,0.35,[]),
 ('Marrow','SUP','Leona','COM',7,9,0.60,[]),('Marrow','SUP','Lulu','BAK',2,4,0.40,[]),('Marrow','SUP','Karma','BAK',1,3,0.35,[])]

def clamp(x,a=0,b=1): return max(a,min(b,x))
def shr(w,n): return (w+2.5)/(n+5)
def reff(team,p,excl=None): return sum(TW[t] for (pl,r,c,t,*_) in team if pl==p and c!=excl)
def cov(team,tag,excl=None):
    best={}
    for (pl,r,c,t,*_) in team:
        if c==excl: continue
        best[c]=max(best.get(c,0),TW[t])
    s=0
    for c,tw in best.items():
        pr,prim,sec=META[c]
        if tag in prim: s+=tw
        elif tag in sec: s+=0.5*tw
    return round(s,4)
def band(x): return 100 if x<1.0 else 65 if x<2.0 else 25 if x<3.0 else 0
def bname(x): return 'BANKRUPT' if x<1.0 else 'CRITICAL' if x<2.0 else 'THIN' if x<3.0 else 'HEALTHY'
def entries(team,c): return [e for e in team if e[2]==c]
def assigned(team,c):
    es=entries(team,c); return max(es,key=lambda e:(TW[e[3]],e[5]))
def P(team,c):
    best=None
    for e in entries(team,c):
        pl,r,_,t,w,n,cv,tags=e
        M=100*min(1,META[c][0]/0.85)
        if n==0: prof=0
        else:
            vol=100*min(1,math.log(1+n)/math.log(13)); perf=100*clamp((shr(w,n)-0.35)/0.40); prof=0.55*vol+0.45*perf
        roles=len(set(x[0] for x in entries(team,c)))
        flex=min(1,(roles-1)/2)
        sc=1-min(1,(reff(team,pl)-TW[t])/3)
        L=100*clamp(0.4*flex+0.4*sc+0.2*cv)
        need=[g for g in TAGS if cov(team,g)<3.0]
        prim=META[c][1]; fit=100*len([g for g in prim if g in need])/max(1,len(prim))
        p=0.4*M+0.3*prof+0.2*L+0.1*fit
        rec=dict(pl=pl,M=M,prof=prof,L=L,flex=flex,sc=sc,cv=cv,fit=fit,P=p)
        if best is None or p>best['P']: best=rec
    return best
def dpool(team,c,ins=True):
    e=assigned(team,c); pl,t,tags=e[0],e[3],e[7]
    d=100*TW[t]/max(1,reff(team,pl))
    if ins and 'INS' in tags: d=min(100,d+20)
    return d,pl
def dfunc(team,c):
    prim=META[c][1]; pens=[band(cov(team,g,c)) for g in prim]
    if not pens: return 0
    return 0.7*max(pens)+0.3*sum(pens)/len(pens)
def debt(team,c,s):
    wn,wf=STATES[s]
    dp,pl=dpool(team,c); df=dfunc(team,c)
    rev=25 if 'REVEAL' in assigned(team,c)[7] and s not in ('0:2','1:2','2:2') else 0
    # reveal tag check any entry
    if any('REVEAL' in e[7] for e in entries(team,c)) and s not in ('0:2','1:2','2:2'): rev=25
    raw=min(100,0.5*dp+0.5*df+rev)
    D=clamp(wf*raw,0,100)
    p=P(team,c)['P']; net=wn*p-D
    if D>=65 and wf>=0.80: st='HOLD'
    elif net>=20 and D<55: st='PLAY NOW'
    else: st='CONDITIONAL'
    return dict(dp=dp,df=df,rev=rev,raw=raw,D=D,P=p,net=net,st=st)
def ban(c,s):
    wn,wf=STATES[s]; p=P(APX,c)['P']; sb,_=dpool(APX,c,False); sf=dfunc(APX,c)
    return min(100,(0.35*p+0.35*sb+0.30*sf)*(1+0.1*wf)),p,sb,sf

print('Coverage SMB',{g:cov(SMB,g) for g in TAGS})
print('Coverage APX',{g:cov(APX,g) for g in TAGS})
print('APX w/o Leona',{g:cov(APX,g,'Leona') for g in TAGS})
for team,name in ((SMB,'SMB'),(APX,'APX')):
    print(name,'Reff',{p:reff(team,p) for p in dict.fromkeys(e[0] for e in team)})
for s in ['2:1','1:2','2:2']:
    print('--',s)
    for c in ['Azir','Hwei','Viktor','Aurora','Poppy','Wukong','Xayah','Thresh','Ornn','Jarvan IV','Lucian','Nami','Draven']:
        d=debt(SMB,c,s); print(f"{c:10} P={d['P']:.2f} Dp={d['dp']:.2f} Df={d['df']:.2f} rev={d['rev']} raw={d['raw']:.2f} D={d['D']:.2f} net={d['net']:.2f} {d['st']}")
    bl=sorted(set(e[2] for e in APX),key=lambda c:-ban(c,s)[0])
    for c in bl[:6]:
        b=ban(c,s); print(f"  BAN {c:10} {b[0]:.2f} P={b[1]:.2f} Sb={b[2]:.2f} Sf={b[3]:.2f}")
for c in ['Azir','Hwei','Leona','Lee Sin']:
    t=SMB if c in ('Azir','Hwei') else APX
    print(c,{k:round(v,4) if isinstance(v,float) else v for k,v in P(t,c).items()})
print('Leona Df detail',[ (g,cov(APX,g,'Leona')) for g in META['Leona'][1]])
print('Azir Df detail',[ (g,cov(SMB,g,'Azir')) for g in META['Azir'][1]])
print('Hwei Df detail',[ (g,cov(SMB,g,'Hwei')) for g in META['Hwei'][1]])
print('==== after Corvid change')
print('APX Reff',{p:reff(APX,p) for p in dict.fromkeys(e[0] for e in APX)})
print('APX cov',{g:cov(APX,g) for g in TAGS})
print('APX w/o Leona',{g:cov(APX,g,'Leona') for g in TAGS})
for s in STATES:
    a=debt(SMB,'Azir',s); h=debt(SMB,'Hwei',s); l=ban('Leona',s)[0]; ls=ban('Lee Sin',s)[0]
    print(f"{s} Azir D={a['D']:.2f} net={a['net']:.2f} {a['st']} | Hwei D={h['D']:.2f} net={h['net']:.2f} {h['st']} | Leona={l:.2f} LeeSin={ls:.2f}")
print('Full ban 2:1')
for c in sorted(set(e[2] for e in APX),key=lambda c:-ban(c,'2:1')[0]):
    b=ban(c,'2:1'); print(f"  {c:11} {b[0]:.2f} P={b[1]:.2f} Sb={b[2]:.2f} Sf={b[3]:.2f}")
for c in ['Lee Sin','Zeri']: print(c,{k:round(v,4) if isinstance(v,float) else v for k,v in P(APX,c).items()})
print('Lee Sin Df',[(g,cov(APX,g,'Lee Sin')) for g in META['Lee Sin'][1]])
print('Zeri Df',[(g,cov(APX,g,'Zeri')) for g in META['Zeri'][1]])
print('SMB w/o Azir',{g:cov(SMB,g,'Azir') for g in TAGS})
print('SMB w/o Hwei',{g:cov(SMB,g,'Hwei') for g in TAGS})
print('Soren Reff w/o Azir',reff(SMB,'Soren','Azir'),'w/o Hwei',reff(SMB,'Soren','Hwei'))
for s in ['2:1']:
  for c in ['Aurora','Poppy']:
    d=debt(SMB,c,s); print(c,{k:round(v,2) if isinstance(v,float) else v for k,v in d.items()}, P(SMB,c))
