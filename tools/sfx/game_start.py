# /// script
# dependencies=["numpy","scipy","matplotlib"]
# ///
# 開始の音：大鐘と一撃 → 低弦と遠い男声がふくらむ → 二つ目の鐘が遠くで鳴り、残響に消える。一撃・地鳴りは Lumina SFX の録音、鐘と声は計算
import numpy as np,glob,sys
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
sr=48000; N=int(10.5*sr); t=np.arange(N)/sr; rng=np.random.default_rng(7)
bp=lambda x,lo,hi,o=2:sosfilt(butter(o,[lo,hi],'band',fs=sr,output='sos'),x); lp=lambda x,f,o=2:sosfilt(butter(o,f,'low',fs=sr,output='sos'),x); hp=lambda x,f,o=2:sosfilt(butter(o,f,'high',fs=sr,output='sos'),x)
def stem(n,speed=1.0):
    f=glob.glob(f'stems/**/*{n}*.wav',recursive=True)[0]; r,x=wavfile.read(f); x=x.astype(float)/(np.iinfo(x.dtype).max if x.dtype.kind=='i' else 1)
    if x.ndim==1: x=np.c_[x,x]
    m=int(len(x)/r*sr/speed); q=np.linspace(0,len(x)-1,m); return np.c_[np.interp(q,np.arange(len(x)),x[:,0]),np.interp(q,np.arange(len(x)),x[:,1])]/np.abs(x).max()
dry=np.zeros((N,2)); wet=np.zeros((N,2))
def put(b,x,at,g,p=0.0):
    if x.ndim==1: x=np.c_[x*np.sqrt((1-p)/2)*1.414,x*np.sqrt((1+p)/2)*1.414]
    i=int(at*sr); n=min(len(x),N-i); b[i:i+n]+=g*x[:n]
# 大鐘：実際の鐘の倍音比（ハム・プライム・短三度・五度・オクターブ…）。各倍音は 2 本でうなる
def bell(f,dur,hit=1.0):
    m=int(dur*sr); T=np.arange(m)/sr; y=np.zeros((m,2))
    for r,a,d in [(.5,.9,5.5),(1,.8,3.8),(1.183,.62,3.0),(1.506,.35,2.2),(2,.75,2.4),(2.51,.26,1.4),(2.66,.22,1.2),(3.01,.3,1.0),(4.17,.2,.62),(5.43,.14,.4),(6.8,.09,.26),(8.2,.06,.17)]:
        for s in (-1,1):
            q=f*r*(1+s*.0009*rng.uniform(.5,1.4)); w=a*np.exp(-T/d)*np.sin(2*np.pi*q*T+rng.uniform(0,6.28)); y[:,0]+=w*(.6-.25*s); y[:,1]+=w*(.6+.25*s)
    att=1-np.exp(-T/.0025); y*=att[:,None]; k=bp(rng.standard_normal(m),300,2600)*np.exp(-T/.018)*.5*hit; return (y+k[:,None])/4
env=lambda a,b,c,d:np.interp(t,[0,a,b,c,d,N/sr],[0,0,1,.8,0,0])**1.5
def strings(f,g,e,pan):
    y=np.zeros((N,2))
    for k in range(9):
        det=2**((rng.normal(0,5.5))/1200); vib=.0022*np.sin(2*np.pi*rng.uniform(4.6,5.6)*t+rng.uniform(0,6.28))*np.clip((t-1)/2,0,1); ph=2*np.pi*np.cumsum(f*det*(1+vib))/sr+rng.uniform(0,6.28); s=np.zeros(N)
        for h in range(1,int(min(26,5200/f))): s+=np.sin(h*ph)/h**1.05*(.75+.25*np.cos(h*1.7+k))
        p=np.clip(pan+rng.uniform(-.35,.35),-1,1); s*=1+.08*lp(rng.standard_normal(N),6)*40*.05; y[:,0]+=s*np.sqrt((1-p)/2); y[:,1]+=s*np.sqrt((1+p)/2)
    bright=np.stack([lp(y[:,c],420)*(1-e)+lp(y[:,c],2800)*e for c in (0,1)],1); return bright*e[:,None]*g/9
def choir(f,g,e,pan):
    y=np.zeros((N,2))
    for k in range(10):
        det=2**(rng.normal(0,9)/1200); vib=.0045*np.sin(2*np.pi*rng.uniform(4.4,5.8)*t+rng.uniform(0,6.28))*np.clip((t-1.5)/2,0,1); ph=2*np.pi*np.cumsum(f*det*(1+vib))/sr+rng.uniform(0,6.28); s=sum(np.sin(h*ph)/h**1.1 for h in range(1,int(3600/f)))
        s=s+.10*rng.standard_normal(N); b=rng.uniform(.95,1.05); s=1.0*bp(s,430*b,560*b,1)+.65*bp(s,780*b,960*b,1)+.16*bp(s,2350*b,2800*b,1)   # 「オー」
        p=np.clip(pan+rng.uniform(-.8,.8),-1,1); y[:,0]+=s*np.sqrt((1-p)/2); y[:,1]+=s*np.sqrt((1+p)/2)
    return y*e[:,None]*g/10
D=36.71 # D1
# 一撃（0.12 秒）
at=.12
put(dry,stem('heavy-metal-door-slam',.42),at,.42); put(wet,stem('heavy-metal-door-slam',.42),at,.5); put(dry,stem('deep-industrial-blast',.7),at,.55); put(wet,stem('single-blast-through-a-cave-mouth',.75),at,.4); put(dry,stem('distant-rolling-thunder',.8),.35,.34)
T=np.arange(int(4*sr))/sr; sub=np.sin(2*np.pi*(D*T+ (58-D)*.06*(1-np.exp(-T/.06))))*np.exp(-T/1.1)*(1-np.exp(-T/.004)); put(dry,sub,at,.62)
b=bell(D*4,8.5); put(dry,b,at,.42); put(wet,b,at,.55)
# ふくらみ：D-A の空五度、上で E♭ が一度こすれて D へ解ける
e=env(.5,3.9,5.2,8.8)
for f,g,p in [(D,.5,0),(D*2,.62,-.35),(D*3,.4,.35),(D*4,.3,-.15)]: s=strings(f,g,e,p); dry+=.42*s; wet+=.5*s
fall=env(1.3,3.0,3.5,4.3); rise=env(3.2,4.4,5.4,8.8)
for f,g,ee,p in [(D*8*2**(1/12),.17,fall,.3),(D*8,.2,rise,.2),(D*8*2**(3/12),.13,rise,-.3)]: s=strings(f,g,ee,p); dry+=.25*s; wet+=.5*s
ce=env(1.6,4.6,5.6,9.0)
for f,g,p in [(D*2,1.0,-.3),(D*3,.85,.3),(D*4,.8,0),(D*4*2**(3/12),.42,.4)]: s=choir(f,g,ce,p); wet+=2.4*s; dry+=.45*s
# 二つ目の鐘は、頂点で遠くから
b2=bell(D*4,6,.4); put(wet,np.stack([lp(b2[:,c],1500) for c in (0,1)],1),4.25,.62); put(dry,sub,4.25,.42); put(wet,stem('distant-blast-roll',.7),4.2,.35)
# 大聖堂の残響（6秒、高い音ほど早く消える）
m=int(6.5*sr); q=np.arange(m)/sr; ir=np.zeros((m,2))
for lo,hi,rt,g in [(40,250,5.6,1),(250,900,5.0,.9),(900,2600,3.6,.6),(2600,7000,1.9,.3)]:
    for c in (0,1): ir[:,c]+=g*bp(rng.standard_normal(m),lo,hi)*np.exp(-6.9*q/rt)
ir*=(1-np.exp(-q/.035))[:,None]; ir/=np.sqrt((ir**2).sum(0)); W=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in (0,1)],1)
x=dry+.62*W; mid=x.mean(1,keepdims=True); x=mid+.72*(x-mid); pres=np.stack([bp(x[:,c],380,3200,1) for c in (0,1)],1); x=x+1.1*pres; lo=np.stack([lp(x[:,c],75) for c in (0,1)],1); x=x-.35*lo; x=np.stack([hp(x[:,c],26) for c in (0,1)],1); x/=np.abs(x).max(); x=np.tanh(1.55*x)/np.tanh(1.55)
fade=np.interp(t,[0,.004,8.2,N/sr],[0,1,1,0])**1.6; x*=fade[:,None]; x*=.89/np.abs(x).max()
wavfile.write('game_start.wav',sr,(x*32767).astype(np.int16))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
F,a=plt.subplots(2,1,figsize=(12,7)); a[0].plot(t,x[:,0],lw=.3); a[1].specgram(x.mean(1),4096,sr,noverlap=3072,vmin=-150); a[1].set_yscale('symlog',linthresh=100); a[1].set_ylim(20,8000); F.savefig('start.png')
for i in range(0,10): s=x[i*sr:(i+1)*sr]; L=lambda z:round(20*np.log10(np.sqrt((z**2).mean())+1e-9),1); mo=s.mean(1); print(i,'rms',L(s),'sub<80',L(lp(mo,80)),'80-400',L(bp(mo,80,400)),'400-3k',L(bp(mo,400,3000)))
print('mono ratio',round(np.corrcoef(x[:,0],x[:,1])[0,1],2))
