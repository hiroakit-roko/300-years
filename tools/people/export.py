import sys,os,gzip,json,struct,glob; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bodylib import *
DATA=os.path.expanduser('~/Library/Application Support/Blender/5.2/extensions/blender_org/mpfb/data/'); OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','models'); os.makedirs(OUT,exist_ok=True)
def both(n,w): return [('l-'+n,w),('r-'+n,w)]
AS=dict(asian=1.0,caucasian=0.0,african=0.0)
def LIPS(k): return [('mouth-scale-vert-decr',.45*k),('mouth-upperlip-height-decr',.6*k),('mouth-lowerlip-height-decr',.6*k),('mouth-upperlip-volume-decr',.8*k),('mouth-lowerlip-volume-decr',.8*k),('mouth-trans-backward',.35*k)]
PEOPLE={
 'wataru':(dict(gender=1.0,age=.5,muscle=.56,weight=.4,proportions=.8,height=.5,race=dict(asian=.6,caucasian=.4,african=0)),both('eye-scale-incr',.45)+both('eye-height2-incr',.35)+both('eye-corner2-up',.2)+both('cheek-volume-decr',.3)+both('cheek-bones-incr',.15)+[('chin-prominent-incr',.3),('chin-width-decr',.45),('head-oval',.4),('head-fat-decr',.35),('nose-scale-horiz-decr',.4),('nose-volume-decr',.35),('nose-flaring-decr',.35),('nose-point-width-decr',.1),('nose-scale-depth-decr',.25),('mouth-angles-up',.25)]+LIPS(.75)),
 'wataru_old':(dict(gender=1.0,age=.9,muscle=.4,weight=.4,proportions=.7,height=.5,race=dict(asian=.6,caucasian=.4,african=0)),both('eye-scale-incr',.35)+both('eye-height2-incr',.2)+both('cheek-bones-incr',.2)+[('chin-prominent-incr',.3),('chin-width-decr',.35),('head-oval',.3),('nose-scale-horiz-decr',.35),('nose-volume-decr',.3),('nose-flaring-decr',.3),('nose-hump-incr',.1)]+LIPS(.6)),
 'misaki':(dict(gender=0.0,age=.44,muscle=.42,weight=.4,proportions=.9,height=.5,cupsize=.42,firmness=.7,race=dict(asian=.6,caucasian=.4,african=0)),both('eye-scale-incr',.9)+both('eye-height2-incr',.45)+both('eye-corner2-up',.25)+both('cheek-volume-decr',.1)+[('nose-scale-depth-decr',.45),('nose-scale-horiz-decr',.4),('nose-volume-decr',.25),('nose-flaring-decr',.4),('nose-point-width-decr',.1),('nose-point-up',.15),('mouth-angles-up',.38),('head-oval',.5),('chin-width-decr',.5),('chin-height-decr',.15),('chin-prominent-incr',.15),('head-scale-vert-decr',.1)]+LIPS(.8)),
 'hina':(dict(gender=0.0,age=.115,muscle=.5,weight=.48,proportions=.6,height=.5,race=dict(asian=.6,caucasian=.4,african=0)),both('eye-scale-incr',.9)+both('eye-height2-incr',.4)+[('nose-scale-depth-decr',.5),('nose-scale-horiz-decr',.2),('nose-volume-decr',.1),('mouth-angles-up',.38),('chin-width-decr',.3)]+both('cheek-volume-incr',.15)+LIPS(.75)),
 'hunter':(dict(gender=1.0,age=.55,muscle=.88,weight=.42,proportions=.6,height=.48,race=dict(asian=.45,caucasian=.2,african=.35)),[('chin-width-incr',.25),('nose-scale-horiz-incr',.35),('eyebrows-trans-forward',.4),('head-square',.25)]),
 'hunter2':(dict(gender=1.0,age=.48,muscle=.74,weight=.36,proportions=.5,height=.42,race=dict(asian=.6,caucasian=.2,african=.2)),[('nose-point-width-incr',.4),('head-rectangular',.4),('mouth-scale-horiz-incr',.3)]+both('cheek-bones-incr',.5)),
 'elder':(dict(gender=1.0,age=.95,muscle=.45,weight=.4,proportions=.45,height=.4,race=dict(asian=.5,caucasian=.2,african=.3)),[('nose-hump-incr',.45),('head-rectangular',.3)]+both('cheek-bones-incr',.6)+both('eye-bag-incr',.5)),
 'gatherer':(dict(gender=0.0,age=.52,muscle=.6,weight=.45,proportions=.6,height=.42,cupsize=.45,firmness=.6,race=dict(asian=.5,caucasian=.15,african=.35)),both('eye-scale-incr',.35)+[('nose-scale-horiz-incr',.2),('mouth-lowerlip-volume-incr',.3)]+both('cheek-bones-incr',.4)),
 'kid':(dict(gender=1.0,age=.15,muscle=.55,weight=.45,proportions=.5,height=.5,race=dict(asian=.5,caucasian=.2,african=.3)),both('eye-scale-incr',.4)),
 'manB':(dict(gender=1.0,age=.6,muscle=.52,weight=.62,proportions=.5,height=.45,race=dict(asian=.5,caucasian=.5,african=0)),[('head-round',.5),('nose-volume-incr',.4),('chin-width-incr',.3)]+both('cheek-volume-incr',.4)),
 'womanB':(dict(gender=0.0,age=.55,muscle=.5,weight=.5,proportions=.6,height=.45,cupsize=.45,firmness=.6,race=dict(asian=.5,caucasian=.5,african=0)),both('eye-scale-incr',.35)+[('head-oval',.3)]),
}
UNITS={'smile':[('mouth-corner-puller',.62),('eye-left-slit',.25),('eye-right-slit',.25),('nose-left-elevation',.15),('nose-right-elevation',.15)],'open':[('mouth-open',1.0)],'sad':[('mouth-depression',.28),('eyebrows-left-inner-up',.65),('eyebrows-right-inner-up',.65)],'angry':[('eyebrows-left-down',1),('eyebrows-right-down',1),('nose-compression',.4),('mouth-compression',.4)],'brow':[('eyebrows-left-up',1),('eyebrows-right-up',1)],'blink':[('eye-left-closure',1),('eye-right-closure',1)],'wide':[('eye-left-opened-up',1),('eye-right-opened-up',1)],'pucker':[('mouth-pursing',1.0)]}
JN2=['hips','spine','chest','neck','head']+[a+s for s in 'LR' for a in ('arm','fore','tw','hand','thigh','knee','foot')]+[f'f{i}{j}{s}' for s in 'LR' for i in range(1,6) for j in range(1,4)]
BONE={'hips':'spine05','spine':'spine04','chest':'spine02','neck':'neck01','head':'head'}
for s in 'LR':
    BONE.update({'arm'+s:'upperarm01.'+s,'fore'+s:'lowerarm01.'+s,'tw'+s:'lowerarm02.'+s,'hand'+s:'wrist.'+s,'thigh'+s:'upperleg01.'+s,'knee'+s:'lowerleg01.'+s,'foot'+s:'foot.'+s})
    for i in range(1,6):
        for j in range(1,4): BONE[f'f{i}{j}{s}']=f'finger{i}-{j}.{s}'
def j2(n):
    s=n[-1] if n[-2:] in('.L','.R') else ''; k=n.split('.')[0]
    if k.startswith('finger'): return f'f{k[6]}{k[8]}{s}'
    if k=='lowerarm02': return 'tw'+s
    if k in('spine03','spine04'): return 'spine'
    return joint_of(n)
def straight(r):
    for s,k in(('.L',1),('.R',-1)):
        for i in range(4):
            f=i+2; sp=(1.4-i)*.045
            for j in range(3):
                n=f'finger{f}-{j+1}{s}'; d=(r.tl(n)-r.head(n)).normalized(); q=d.rotation_difference(Vector((0,-sp,-1)).normalized()); r.rot(n,q.axis,q.angle)
C=lambda v:(v[0],v[2],-v[1])
only=[a for a in sys.argv if a in PEOPLE]; heads={}; pos={}
for nm,(mac,tg) in PEOPLE.items():
    clear(); b,rr=human(mac,tg); r=Rig(b,rr); setup(r); straight(r); P=r.co.copy(); fl=P[group(b,'body')][:,2].min()
    foot=min((np.array(r.head('foot.L'))[2],)); post=r.mesh(); bod=group(b,'body'); fl=post[bod][:,2].min(); J={}
    for j in JN2:
        D=r.D[BONE[j]]; q=Matrix(D.tolist()).to_quaternion(); h=r.head(BONE[j]); t=D[:3,3].copy(); t[2]-=fl; h=(h[0],h[1],h[2]-fl)
        J[j]=[round(float(x),5) for x in (*C(h),q.x,q.z,-q.y,q.w,*C(t))]
    ey={s:[round(float(x),5) for x in C(P[a:b].mean(0)-np.array([0,0,fl]))]+[round(float(np.linalg.norm(P[a:b]-P[a:b].mean(0),axis=1).max()),5)] for s,a,b in(('L',14598,14670),('R',14670,14742))}; print('PE',nm,ey); crown=float(post[bod][:,2].max()-fl)
    pos[nm]=np.c_[P[:,0],P[:,2],-P[:,1]]; heads[nm]=dict(J=J,eye=ey,h=round(crown,4)); print('PP',nm,round(crown,3),'hy',J['thighL'][1],'arm',J['armL'][:3])
    if nm=='wataru':
        names=[g.name for g in b.vertex_groups]; ix={n:JN2.index(j2(n)) for n in r.names}; n=len(b.data.vertices); W=np.zeros((n,len(JN2)))
        for i,bn in enumerate(r.names): W[:,ix[bn]]+=r.W[:,i]
        o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=np.maximum(w.sum(1,keepdims=True),1e-9); w8=np.round(w*255).astype(int); w8[:,0]+=255-w8.sum(1)
        faces=[list(p.vertices) for p in b.data.polygons]; quads=np.array([f if len(f)==4 else f+[f[2]] for f in faces],'u2'); mask=np.zeros(n,'u1')
        for i,g in enumerate(('lips','fingernails','toenails','ears','scalp','nipple')): mask|=(group(b,g).astype('u1')<<i)
        print('PF',len(quads),'zero',(W.sum(1)<.01).sum())
# ---------- 仕上げの彫り：唇の厚みと幅・顎の細さ・ほうれい線 ----------
SM=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
import collections
_e=np.unique(np.sort(np.concatenate([np.stack([quads[:,i],quads[:,(i+1)%4]],1) for i in range(4)]),1),axis=0).astype(int); _e=_e[_e[:,0]!=_e[:,1]]; _dg=np.bincount(_e.ravel(),minlength=n).astype(float)
def lap(d):
    o=np.zeros_like(d); np.add.at(o,_e[:,0],d[_e[:,1]]); np.add.at(o,_e[:,1],d[_e[:,0]]); return o/np.maximum(_dg,1)[:,None]
LIPV=(mask&1)>0; HEADV=np.zeros(n,bool); HEADV[:15128]=True
SC={'wataru':dict(lip=.29,mw=.0475,jaw=.06,out=.45,fold=.8),'wataru_old':dict(lip=.25,mw=.048,jaw=.05,out=.4,fold=.35),'misaki':dict(lip=.30,mw=.0425,jaw=.10,out=.45,fold=1),'hina':dict(lip=.34,mw=.0325,jaw=.07,out=.4,fold=1)}
def sculpt(nm):
    P=pos[nm].copy(); q=SC[nm]; ec=P[14598:14670].mean(0); X=ec[0]/.03; hd=HEADV&(P[:,1]>ec[1]-.16*X)
    LV=LIPV.copy(); L=P[LV]; m=np.abs(L[:,0])<.004*X; mid=L[m]; h0=np.ptp(mid[:,1]); w0=np.ptp(L[:,0]); 
    top=mid[:,1].max(); bot=mid[:,1].min(); my=bot+(top-bot)*.53; mz=mid[:,2].max(); cor=L[np.argmax(L[:,0])]
    front=SM(ec[2]-.055*X,ec[2]-.02*X,P[:,2])*hd
    # 幅：口角の内側は比例して縮め、外へは滑らかに消す
    ax=np.abs(P[:,0]); hw=w0/2; kw=q['mw']/w0; yy=np.abs(P[:,1]-my)
    fx=np.where(ax<hw,(kw-1)*ax,(kw-1)*hw*(1-SM(hw,hw*2.1,ax))); P[:,0]+=np.sign(P[:,0])*fx*front*(1-SM(h0*.7,h0*2.0,yy))
    # 厚み：合わせ目へ向かって寄せる
    k=q['lip']*q['mw']/h0; u=P[:,1]-my; hh=h0*.52; au=np.abs(u)
    fy=np.where(au<hh,(k-1)*au,(k-1)*hh*(1-SM(hh,hh*2.6,au))); wx=1-SM(hw*1.0,hw*1.7,ax); P[:,1]+=np.sign(u)*fy*front*wx
    # 前への突き出しを抑える
    P[:,2]-=q['out']*.0065*X*np.exp(-(ax/(hw*.95))**2*1.2-(yy/(h0*.62))**2)*front
    # 顎：口の高さから下と、えらを細く
    d=SM(ec[1]-.03*X,ec[1]-.092*X,P[:,1])*(1-SM(ec[1]-.125*X,ec[1]-.155*X,P[:,1])*0+0)*hd; d*=SM(ec[1]-.165*X,ec[1]-.118*X,P[:,1]); P[:,0]*=1-q['jaw']*d
    # ほうれい線：小鼻の脇から口角の外までを、面のつながりでならす
    a=np.array([.0165*X,ec[1]-.040*X]); b=np.array([.031*X,my-.010*X]); t=np.clip(((np.c_[np.abs(P[:,0]),P[:,1]]-a)@(b-a))/((b-a)@(b-a)),0,1); ds=np.linalg.norm(np.c_[np.abs(P[:,0]),P[:,1]]-(a+t[:,None]*(b-a)),axis=1)
    W=(q['fold']*np.exp(-(ds/(.0095*X))**2)*front*(~LV)*(np.arange(n)<13380))[:,None]
    for _ in range(24): P+=(lap(P)-P)*W*.55
    pos[nm]=P; print('SC',nm,'lip %.1f->%.1fmm width %.1f->%.1f'%(h0*1e3,h0*k*1e3,w0*1e3,q['mw']*1e3))
for k in SC: sculpt(k)
LG=group(b,'lips')
def meas(nm):
    P=pos[nm]; L=P[LG]; fr=L[:,2]>L[:,2].max()-.03; L=L[fr]; m=np.abs(L[:,0])<.004; mid=L[m]; e=np.array(heads[nm]['eye']['L'][:3]); mw=np.ptp(L[:,0])
    print('MM',nm,'mouthW %.1f lipH %.1f ratio %.3f eyeDist %.1f'%(mw*1e3,np.ptp(mid[:,1])*1e3,np.ptp(mid[:,1])/mw,2e3*abs(P[14598:14670][:,0].mean())))
for k in ('wataru','wataru_old','misaki','hina','womanB'): meas(k)
base=np.mean([pos[k] for k in pos],0); Q=1.2/32767
def i16(a): return np.clip(np.round(a/Q),-32767,32767).astype('<i2')
buf=bytearray(); secs={}
def put(k,a): 
    while len(buf)%4: buf.append(0)
    secs[k]=[len(buf),a.size,str(a.dtype.str[1:])]; buf.extend(a.tobytes())
put('quads',quads.astype('<u2')); put('si',o.astype('u1')); put('sw',w8.astype('u1')); put('mask',mask)
import numpy as np
b16=i16(base); put('base',b16.T)
for k in pos: put('p_'+k,(i16(pos[k]).astype('i4')-b16).astype('<i2').T)
for u,L in UNITS.items():
    d=np.zeros((n,3))
    for f,w in L:
        for ln in gzip.open(DATA+'targets/expression/units/asian/'+f+'.target.gz','rt'):
            t=ln.split()
            if len(t)==4 and t[0].isdigit(): d[int(t[0])]+=np.array([float(x) for x in t[1:]])*.1*w
    if u=='smile':
        ec=pos['wataru'][14598:14670].mean(0); P=pos['wataru']; sk=(np.arange(n)<13380)&(~LIPV)&(P[:,1]<ec[1]-.012)&(P[:,2]>ec[2]-.08)
        for _ in range(30): d[sk]+=(lap(d)-d)[sk]*.6
    m=np.where(np.abs(d).max(1)>2e-5)[0]; put('ui_'+u,m.astype('<u2')); put('ud_'+u,i16(d[m]).T); print('PU',u,len(m),np.abs(d).max(0))

L=pos['misaki'][14742:14867]; ec=pos['misaki'][14598:14670].mean(0); er=np.linalg.norm(pos['misaki'][14598:14670]-ec,axis=1).max()
qs=[q-14742 for q in quads if 14742<=q.min() and q.max()<=14866]; print('PL',len(qs)); 
import collections
adj=collections.defaultdict(set)
for q in qs:
    for i in range(4): adj[q[i]].add(int(q[(i+1)%4])); adj[q[(i+1)%4]].add(int(q[i]))
seen=set()
for s0 in range(125):
    if s0 in seen: continue
    st=[s0]; comp=[]
    while st:
        v=st.pop()
        if v in seen: continue
        seen.add(v); comp.append(v); st+=adj[v]
    comp.sort(); print('PL',len(comp),comp[0],comp[-1],[(v,round((np.linalg.norm(L[v]-ec)-er)*1000,1),round((L[v]-ec)[0]*1000,1),round((L[v]-ec)[1]*1000,1)) for v in comp[:14]])
H=json.dumps(dict(n=n,q=Q,joints=JN2,sec=secs,people=heads),separators=(',',':')).encode()
while len(H)%4: H+=b' '
open(OUT+'/people.bin','wb').write(struct.pack('<4sI',b'PPL1',len(H))+H+bytes(buf)); d=open(OUT+'/people.bin','rb').read(); print('PZ',len(d),len(gzip.compress(d)))
