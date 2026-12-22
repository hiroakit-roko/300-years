# /// script
# dependencies=["numpy","scipy"]
# ///
"""節目・知らせ・映画の音。素材はすべて Lumina SFX の録音（書き出した st-*.wav）。ここでするのは、音程と長さの変更、重ね合わせ、広間の響きだけ。
  素材：node scripts/remix.mjs <名前> --id st-<名前> --dest <置き場> --format wav
  使い方：st-*.wav のあるフォルダで uv run lumina.py [名前…] → L_<名前>.wav と L.json（使った素材の一覧）"""
import numpy as np,glob,sys,json,os
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,fftconvolve,resample
sr=48000;rng=np.random.default_rng(7);used=set()
F=lambda x,f,k,o=2:sosfilt(butter(o,f,k,fs=sr,output='sos'),x,axis=0)
C={}
def raw(n):
    if n not in C:
        r,x=wavfile.read(sorted(glob.glob(f'**/st-{n}*.wav',recursive=True))[0]);x=x.astype(float)/(np.iinfo(x.dtype).max if x.dtype.kind=='i' else 1);x=x if x.ndim==2 else np.c_[x,x]
        if r!=sr:x=resample(x,int(len(x)*sr/r))
        C[n]=x/np.abs(x).max()
    used.add(n);return C[n]
def sp(x,k):   # 速さ k 倍（小さいほど低く、長い）
    q=np.arange(0,len(x)-1,k);return np.stack([np.interp(q,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
def one(n,k=1.0,cut=None,lp=None,hp=None,p=0.0):
    y=sp(raw(n),k)
    if cut:m=min(len(y),int(cut*sr));y=y[:m]*np.linspace(1,0,m)[:,None]**1.5
    if lp:y=F(y,lp,'low')
    if hp:y=F(y,hp,'high')
    y=y/np.abs(y).max();return y*np.array([np.sqrt((1-p)/2),np.sqrt((1+p)/2)])*1.414
N_={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def hz(s): a=N_[s[0]]+(1 if '#' in s else -1 if 'b' in s else 0);return 440*2**((a-9)/12+int(s[-1])-4)
# 音程のある素材：名前 → (録音, 録音の音程 Hz)
T={'felt':('logo-felt-signature',438),'glass':('timer-complete-chime',811),'bell':('mechanical-warning-bell-sharp-trip',621),'ewe':('ewe-shaking-a-neck-bell',584),'anvil':('blacksmith-anvil-strike',812)}
def note(k,n,p=0.0,lp=None,cut=None):a,f=T[k];return one(a,hz(n)/f,p=p,lp=lp,cut=cut)
def pad(src,f0,n,dur,a=.5,r=1.2,p=0.0,sec=(.2,.8),lp=None,voices=3):   # 録音の一部を細かく切って重ね、同じ音程のまま伸ばす
    x=sp(raw(src),(hz(n) if isinstance(n,str) else n)/f0);x=x[int(len(x)*sec[0]):int(len(x)*sec[1])];N=int((dur+r)*sr);g=min(int(.28*sr),len(x)//2);w=np.hanning(g)[:,None];y=np.zeros((N+g,2))
    for v in range(voices):
        i=int(rng.uniform(0,g/2))
        while i<N:
            s=rng.integers(0,max(1,len(x)-g));y[i:i+g]+=x[s:s+g]*w;i+=g//2
    y=y[:N];y=F(y,40,'high')
    if lp:y=F(y,lp,'low')
    t=np.arange(N)/sr;y*=np.interp(t,[0,a,max(a+.01,dur),dur+r],[0,1,.85,0])[:,None]**1.4;y/=np.abs(y).max();return y*np.array([np.sqrt((1-p)/2),np.sqrt((1+p)/2)])*1.414
low=lambda n,d,**k:pad('commuter-turboprop-cabin-bulkhead-drone-loop',109,n,d,sec=(0,1),lp=k.pop('lp',900),**k)      # 低いうなり（弦の代わり）
howl=lambda n,d,**k:pad('wolf-howl-behind-the-treeline',465,n,d,sec=(.3,.62),lp=k.pop('lp',2200),voices=5,**k)       # 遠い声（合唱の代わり）
glow=lambda k,d,**q:pad('healing-spell-bloom',588,588*k,d,sec=(.05,.6),**q)                                           # D と F# の澄んだ響き
def horn(k,d,p=0.0,lp=1500):return pad('heavy-truck-horn',1.0,k,d,a=.12,r=.7,sec=(.12,.5),p=p,lp=lp,voices=4)          # 角笛：警笛（E-A-C# の和音）を深く沈める。.172 で根音が D4、.086 で D3
def drum(v=.5,g=1.0,p=0.0):a=one('steel-drum-burst',v,1.4,700,p=p);b=one('heavy-metal-door-slam',v*1.15,1.0,1400,p=p);n=max(len(a),len(b));y=np.zeros((n,2));y[:len(a)]+=.8*a;y[:len(b)]+=.7*b;return g*y/np.abs(y).max()
blast=lambda k=.62:one('deep-industrial-blast',k,2.8);earth=lambda k=.7:one('soft-earth-explosion-heavy-dirt-fall',k,2.0);wood=lambda k=.55:one('loose-timber-shutter-hard-impact-and-scatter',k,.7)
def rise(d,lp=None):x=raw('wide-product-reveal-swell');x=x[:int(len(x)*.58)];y=sp(x,len(x)/(d*sr));y=F(y,lp,'low') if lp else y;y*=np.linspace(0,1,len(y))[:,None]**1.2;y[-1200:]*=np.linspace(1,0,1200)[:,None];return y/np.abs(y).max()
def ir_(rt):
    m=int(min(6.5,rt+1.2)*sr);q=np.arange(m)/sr;ir=np.zeros((m,2))
    for lo,hi,r,g in[(45,250,rt,1),(250,1000,rt*.88,.9),(1000,3000,rt*.6,.5),(3000,8000,rt*.32,.2)]:
        for c in(0,1):ir[:,c]+=g*F(rng.standard_normal(m),[lo,hi],'band')*np.exp(-6.9*q/r)
    ir*=(1-np.exp(-q/.025))[:,None];return ir/np.sqrt((ir**2).sum(0))
J=json.load(open('L.json')) if os.path.exists('L.json') else {}
def make(name,sec,ev,rt=4.2,wetk=.6,drive=1.2,peak=.89,fade=1.4):   # ev: [関数, 時刻, 音量, 響き]
    if len(sys.argv)>1 and name not in sys.argv[1:]:return
    used.clear();N=int(sec*sr);d=np.zeros((N,2));w=np.zeros((N,2))
    for f,at,g,s in ev:x=f();i=int(at*sr);n=min(len(x),N-i);d[i:i+n]+=g*x[:n];w[i:i+n]+=g*s*x[:n]
    ir=ir_(rt);x=d+wetk*np.stack([fftconvolve(w[:,c],ir[:,c])[:N] for c in(0,1)],1);x=x+1.5*F(x,[450,7000],'band',1)-.35*F(x,90,'low');x=F(x,30,'high');x/=np.abs(x).max();x=np.tanh(drive*x)/np.tanh(drive);k=int(fade*sr);x[-k:]*=np.linspace(1,0,k)[:,None]**1.5;x[:96]*=np.linspace(0,1,96)[:,None];x*=peak/np.abs(x).max()
    wavfile.write(f'L_{name}.wav',sr,(x*32767).astype(np.int16));on=x[np.abs(x).max(1)>.02];rms=20*np.log10(np.sqrt((on**2).mean()));J[name]={'sec':sec,'lumina':sorted(used),'rmsDb':round(float(rms),1),'peakDb':round(float(20*np.log10(peak)),1)}
    print(f'{name:13s}{sec:5.1f}s rms{rms:6.1f}',' '.join('%.0f'%(20*np.log10(np.sqrt((x[i:i+sr//2]**2).mean())+1e-6)) for i in range(0,N-sr//2+1,sr//2)),flush=True)
L=lambda f,*a,**k:(lambda:f(*a,**k))
# ---- 小さな知らせ ----
make('good',1.7,[(L(note,'felt','D4',-.15),0,.7,.5),(L(note,'felt','A4',.2),.09,.6,.6)],rt=1.8,wetk=.4,drive=1,fade=.7,peak=.7)
make('quest',2.8,[(L(note,'felt','A3',-.2),0,.6,.6),(L(note,'felt','D4',.2),.16,.8,.7),(L(note,'ewe','D4',0,2500),.16,.18,1),(L(glow,.5,.7,a=.25,r=1.0),.18,.28,1)],rt=2.8,wetk=.5,drive=1,fade=1)
make('tech',3.6,[(L(note,'felt','D3',-.2),0,.8,.6),(L(note,'felt','A3',.1),.14,.6,.7),(L(note,'felt','F#4',.25),.28,.6,.8),(L(note,'felt','A4',-.2),.42,.6,.9),(L(note,'glass','D5',.3,3000),.56,.2,1.2),(L(glow,.5,1.2,a=.6,r=1.4),.4,.34,1)],rt=3.2,wetk=.55,drive=1,fade=1.2)
make('discover',3.4,[(L(note,'felt','A3'),0,.6,.6),(L(note,'glass','A4',-.4,3000),.22,.3,1.1),(L(note,'glass','E5',.4,3000),.42,.26,1.1),(L(glow,.5,1.3,a=.8,r=1.3),.1,.4,1)],rt=4,wetk=.65,drive=1,fade=1.3)
make('memory',5.2,[*[(L(note,'felt',n,p),t,.6,.8) for n,t,p in(('F#4',0,-.2),('A4',.42,.2),('D5',.84,0),('C#5',1.5,.2),('A4',1.92,-.2),('B4',2.4,0))],(L(note,'felt','D3',-.3),0,.6,.7),(L(note,'felt','G3',.3),1.5,.5,.7)],rt=4,wetk=.62,drive=1,peak=.75,fade=1.8)
make('rainbow',4.6,[*[(L(note,'glass',n,-.7+.23*i,4000),i*.15,.26,1.1) for i,n in enumerate(['D4','F#4','A4','D5','F#5','A5'])],(L(glow,.5,2,a=.9,r=1.6),.2,.45,1),(L(glow,.25,2,a=.9,r=1.6),.2,.3,1)],rt=4.4,wetk=.65,drive=1)
make('upgrade',2.6,[(L(wood,.6),0,.6,.4),(L(wood,.5),.24,.8,.5),(L(drum,.62),.24,.6,.5),(L(note,'felt','D3'),.28,.6,.6),(L(note,'felt','A3'),.34,.45,.6),(L(note,'ewe','A3',0,2200),.28,.22,.9)],rt=2.4,wetk=.45,fade=1)
make('warn',2.2,[(L(drum,.62,1,-.2),0,.85,.5),(L(drum,.54),.28,1,.6),(L(horn,.086,.55),.06,.4,.8)],rt=2.2,wetk=.4,fade=.9)
make('dusk_bell',6.5,[(L(note,'bell','D3'),0,.9,.8),(L(note,'ewe','D3',0,1800),0,.35,.9),(L(note,'bell','D3',0,900),2.8,.45,1.2)],rt=4.6,wetk=.6,drive=1,fade=2.2)
make('dusk_clock',6.2,[(L(note,'bell',n,p,3000),t,.75,.9) for n,t,p in(('F#4',0,-.2),('D4',.62,.2),('E4',1.24,-.1),('A3',1.86,.1))],rt=3.6,wetk=.55,drive=1,fade=2)
# ---- 大きな節目 ----
hit=lambda H,g=1:[(L(blast),H,.8*g,.6),(L(earth),H,.45*g,.5),(L(drum,.45),H,1*g,.5),(L(note,'bell','D3'),H,.55*g,.9)]
roll=lambda H,n,s,v=.62:[(L(drum,v+.06*(i%2),.35+.5*i/n,(-1)**i*.4),H-(n-i)*s,.28+.4*i/n,.5) for i in range(n)]
swellup=lambda H,g=.5:[(L(rise,H),0,g,.6),(L(low,'D2',H,a=H*.8,r=.4),0,.4,.6)]
bed=lambda H,d,g=1:[(L(low,'D2',d,a=.2,r=2),H,.6*g,.7),(L(low,'A2',d,a=.3,r=2),H,.35*g,.8)]
far=lambda H,d,g=.4,ns=('D4','A4'):[(L(howl,n,d,a=.6,r=1.8,p=(-1)**i*.4),H,g/len(ns)**.5,1.2) for i,n in enumerate(ns)]
make('era_old',9.5,[*swellup(2.6),(L(horn,.086,1.0,-.3),.5,.35,1),*roll(2.6,6,.32),*hit(2.6),*bed(2.6,2.8),*far(2.7,2.4),(L(horn,.086,2.0,-.2),2.62,.5,.9),(L(horn,.129,2.0,.25),2.66,.38,.9),(L(drum,.45),3.9,.6,.6),(L(note,'bell','D3',0,900),5.3,.35,1.2)],rt=5,fade=2)
make('era_mid',9.5,[*swellup(2.6),*roll(2.6,8,.1625,.7),*hit(2.6),*bed(2.6,2.8),(L(horn,.172,1.8,-.2,2400),2.62,.4,.9),(L(horn,.344,1.8,.25,2600),2.66,.3,.9),*[(L(note,'anvil','D5',p,5000),t,.3,.8) for t,p in((0,-.4),(1.3,.4),(2.6,0),(3.25,.4),(3.9,-.4))],*far(2.7,2.4,.25)],rt=4.6,fade=2)
make('era_new',9.5,[*swellup(2.6,.6),*hit(2.6,.85),*bed(2.6,3.2),(L(glow,.5,3,a=.2,r=2.2),2.6,.6,1),(L(glow,.25,3,a=.2,r=2.2),2.6,.45,1),(L(glow,1,2.4,a=.5,r=2),2.8,.22,1.2),*[(L(note,'glass',n,(-1)**i*.6,5000),2.6+i*.17,.2,1.1) for i,n in enumerate(['D5','F#5','A5','D6','F#6'])],(L(one,'power-core-spool-up',.32,None,1800),.1,.18,.8)],rt=5,fade=2)
make('victory',12.5,[(L(rise,3.6),0,.5,.7),(L(low,'D2',3.6,a=3,r=.4),0,.4,.6),*roll(3.6,9,.2),*hit(3.6),*bed(3.6,4.6),(L(glow,.5,4.4,a=.3,r=2.5),3.6,.6,1),(L(glow,.25,4.4,a=.3,r=2.5),3.6,.45,1),*far(3.7,3.6,.35),(L(horn,.172,3,-.2,2400),3.62,.4,.9),(L(horn,.344,3,.25,2600),3.66,.3,.9),(L(drum,.45),5.4,.6,.6),*[(L(note,'bell',n,p),t,.5,1.1) for n,t,p in(('D3',5.4,0),('A3',6.4,-.3),('D4',7.4,.3))]],rt=5.6,fade=2.4)
make('build_wonder',7.0,[(L(earth),0,.8,.5),(L(wood,.5),0,.6,.5),(L(drum,.45),.12,.9,.6),(L(note,'bell','D3'),.45,.7,1),*bed(.4,3),(L(glow,.5,2.8,a=.8,r=2),.6,.5,1),(L(glow,.25,2.8,a=.8,r=2),.6,.4,1)],rt=5)
make('crisis_start',5.4,[(L(blast),0,.9,.6),(L(drum,.42),0,1,.6),(L(horn,.086,2.2,-.2,900),.05,.6,.8),(L(horn,.0911,2.2,.2,900),.08,.45,.8),(L(low,'D2',2.6,a=.2,r=1.6),0,.5,.6),(L(howl,'Eb3',2,a=1,r=1.4),.5,.35,1.2),(L(drum,.42),1.5,.55,.6),(L(drum,.42),1.85,.45,.6)],rt=4.4,drive=1.5)
make('crisis_ok',6.2,[(L(glow,.25,2.6,a=.6,r=2),0,.6,1),(L(glow,.5,2.4,a=.8,r=2),.6,.6,1),*bed(0,3,.5),(L(note,'bell','D4',0,2600),1.25,.5,1),(L(note,'felt','D4',-.2),1.25,.5,.8),(L(note,'felt','A4',.2),1.4,.4,.8),(L(drum,.55),1.25,.3,.6)],rt=4.6)
make('camp_spawn',4.4,[(L(drum,.42),0,1,.6),(L(drum,.42),.55,1,.6),(L(one,'distant-rolling-thunder',.75,3),0,.4,.6),(L(horn,.086,1.6,0,900),.55,.6,.8)],rt=4,drive=1.4)
make('camp_destroyed',5.4,[(L(blast),0,.9,.6),(L(earth),.08,.8,.5),(L(wood),.25,.7,.5),(L(wood,.45),.6,.5,.5),(L(drum,.45),0,.9,.6),(L(drum,.5),1.35,.8,.6),(L(horn,.172,1.6,-.2,2200),1.35,.45,.9),(L(horn,.344,1.6,.2,2200),1.38,.35,.9)],rt=4,drive=1.4)
# ---- 敵襲 ----
make('raid_start',6.2,[(L(earth),0,.5,.6),(L(drum,.5),0,1,.5),(L(drum,.5,.75,.2),.46,.7,.5),(L(drum,.5),.7,1,.5),(L(horn,.086,1.7,-.15),.75,.7,.8),(L(horn,.129,2.1,.2),2.35,.65,.9),(L(horn,.043,3.2,0,700),.8,.5,.5),(L(drum,.45),2.35,1,.6),(L(drum,.6,.6,-.4),2.8,.6,.5),(L(drum,.6,.7,.4),3.03,.65,.5),(L(drum,.45),3.26,1,.6),(L(one,'wolf-howl-behind-the-treeline',.8),3.3,.25,1.2)],rt=3.8,drive=1.5)
make('raid_horde',9.0,[(L(one,'distant-rolling-thunder',.75),0,.45,.6),*[(L(drum,.58+.05*(i%3),.35+.05*i,(-1)**i*.45),i*.13,.35+.04*i,.5) for i in range(12)],(L(blast),1.62,.9,.7),(L(earth),1.62,.7,.6),(L(drum,.42),1.62,1.2,.6),(L(horn,.086,2.6,-.3),1.7,.7,.9),(L(horn,.129,2.6,.3),1.75,.55,.9),(L(horn,.043,5,0,700),1.7,.6,.6),*[(L(drum,.45),t,1,.6) for t in(2.55,3.0,3.9,4.35,5.25)],(L(howl,'D4',2.4,a=.5,r=1.6),3.6,.35,1.2),(L(blast),5.25,.5,.7)],rt=4,drive=1.5,fade=1.8)
make('raid_win',5.6,[(L(drum,.5),0,1,.6),(L(drum,.5,.8),.3,.7,.5),(L(drum,.45),.6,1.1,.6),(L(horn,.172,.35,-.2,2200),0,.5,.8),(L(horn,.172,.35,.2,2200),.3,.5,.8),(L(horn,.344,2,0,2600),.6,.6,1),(L(horn,.172,2,-.3,2200),.6,.5,1),(L(blast),.6,.5,.6),(L(glow,.5,1.8,a=.3,r=1.6),.7,.4,1)],rt=3.8,drive=1.3)
# ---- 映画・はじまり ----
make('film_boom',4.2,[(L(blast,.55),0,.9,.7),(L(one,'single-blast-through-a-cave-mouth',.6),0,.6,.6),(L(drum,.38),0,.8,.6)],rt=4.4,drive=1.4,fade=1.8)
make('film_note',4.2,[(L(note,'felt','A4'),0,.8,.8)],rt=3.4,wetk=.6,drive=1,peak=.7,fade=1.6)
make('film_rise',7.0,[(L(rise,6.4,1400),0,.8,.6),(L(low,'D2',6.2,a=5,r=.4),0,.6,.5)],rt=3,wetk=.4,drive=1,fade=.6)
make('ignite',2.6,[(lambda:one('fire-in-a-sheltered-outdoor-brazier-flames-catching',1.6,2.4,3500),0,.7,.3),(L(blast,.9),0,.35,.4),(L(rise,.3,2500),0,.5,.4)],rt=1.8,wetk=.3,drive=1,fade=1.1)
make('game_start',10.5,[(L(note,'bell','D3'),0,1,.9),(L(note,'ewe','D3',0,1600),0,.35,1),(L(one,'heavy-metal-door-slam',.4),0,1,.7),(L(blast),0,.9,.7),(L(one,'single-blast-through-a-cave-mouth',.6),0,.6,.6),(L(one,'distant-rolling-thunder',.6),.4,.35,.6),*[(L(low,n,5,a=2,r=2.6,p=p),.5,g,.8) for n,g,p in(('D2',.6,0),('A2',.4,-.3),('D3',.25,.3))],*far(1.6,4.2,.55,('D3','A3','D4')),(L(note,'bell','D3',0,900),5.4,.5,1.3)],rt=6,wetk=.68,drive=1.2,fade=2.6)
# ---- 人と季節 ----
def clap(i):return one('wooden-chest-shut',rng.uniform(1.1,1.6),.1,3500,300,rng.uniform(-.6,.6))
make('cheer',1.9,[*[(L(clap,i),abs(rng.normal(0,.03))+(i//6)*.21,.22,.6) for i in range(36)],*[(L(one,'sheep-bell-jingle',rng.uniform(.8,1.1),None,6000,None,p),t,.16,.8) for t,p in((0,-.4),(.42,.4),(.84,0))],*[(L(drum,.7),t,.45,.5) for t in(0,.42,.84)]],rt=1.6,wetk=.4,fade=.7)
make('windchime',2.6,[(L(one,'crystal-pickup-tick',k,None,6000,None,p),t,.4,.9) for k,t,p in((.8,0,-.4),(1,.17,.3),(.89,.45,0),(1.2,.62,-.2),(1,1.05,.4))],rt=2.4,wetk=.5,drive=1,fade=.9)
make('cicada',2.2,[(L(one,'crickets-under-the-garden-gate',1.25,2.1),0,.8,.2)],rt=1,wetk=.2,drive=1,fade=.7)
make('hayashi_brass',1.6,[*[(L(drum,.6,v),t,v,.3) for t,v in((0,1),(.4,.6),(.8,.9),(1.2,.6))],*[(L(one,'sheep-bell-jingle',1.1,.2,7000),t,.2,.3) for t in(.2,.6,1.0,1.4)],*[(L(horn,k,d,p,3000),t,.4,.4) for k,t,d,p in((.5,0,.25,-.2),(.63,.4,.25,.2),(.75,.8,.5,0))]],rt=1,wetk=.25,fade=.12)
json.dump(J,open('L.json','w'),indent=1)
