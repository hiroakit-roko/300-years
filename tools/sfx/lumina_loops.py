# /// script
# dependencies=["numpy","scipy"]
# ///
"""ループする地の音（映画のうなり・熾火）を Lumina SFX の録音から作る。使い方は lumina.py と同じ"""
import numpy as np,json
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,resample
import glob
sr=48000
def rd(n):
    r,x=wavfile.read(sorted(glob.glob(f'**/st-{n}*.wav',recursive=True))[0]);x=x.astype(float)/(np.iinfo(x.dtype).max if x.dtype.kind=='i' else 1);x=x if x.ndim==2 else np.c_[x,x];return resample(x,int(len(x)*sr/r)) if r!=sr else x
def out(name,x,sec,xf=1.0):   # つなぎ目を等パワーで重ねて輪にする
    N=int(sec*sr);k=int(xf*sr);x=x[:N+k];t=np.linspace(0,np.pi/2,k)[:,None];y=x[:N].copy();y[:k]=x[:k]*np.sin(t)+x[N:N+k]*np.cos(t);y*=10**(-22/20)/np.sqrt((y**2).mean());y=np.tanh(y/.5)*.5
    y=np.r_[y[-int(.3*sr):],y,y[:int(.3*sr)]]   # 前後に0.3秒の余白（圧縮の頭と尻の欠けをよける）。輪は 0.3〜sec+0.3
    wavfile.write(f'L_{name}.wav',sr,(y*32767).astype(np.int16));print(name,len(y)/sr,'波高率 %.1fdB'%(20*np.log10(np.abs(y).max()/np.sqrt((y**2).mean()))))
F=lambda x,f,k:sosfilt(butter(2,f,k,fs=sr,output='sos'),x,axis=0)
def sp(x,k):q=np.arange(0,len(x)-1,k);return np.stack([np.interp(q,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
x=rd('commuter-turboprop-cabin-bulkhead-drone-loop');x=np.tile(x,(5,1));out('film_drone',F(sp(x,.5),900,'low')[sr:],8)
x=rd('ember-bed-under-damp-kindling-low-simmer-loop');x=np.tile(x,(3,1));out('film_fire',F(F(x,3200,'low'),50,'high')[sr:],10)
