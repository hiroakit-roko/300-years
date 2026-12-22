# /// script
# requires-python = "==3.11.*"
# dependencies=["librosa","numpy<2","av","soundfile"]
# ///
import sys,av,numpy as np,librosa,soundfile as sf
src,out=sys.argv[1:3];c=av.open(src);R=av.AudioResampler('fltp','stereo',44100);X=np.concatenate([f.to_ndarray() for p in c.decode(audio=0) for f in R.resample(p)],1);sr=44100
m=librosa.resample(X.mean(0),orig_sr=sr,target_sr=22050);t,b=librosa.beat.beat_track(y=m,sr=22050,units='time');r=librosa.feature.rms(y=m,frame_length=22050*2,hop_length=22050*2)[0]
print(round(X.shape[1]/sr,1),'s bpm',np.round(t,1),'2秒ごと',' '.join(f'{20*np.log10(v+1e-6):.0f}' for v in r))
C=librosa.feature.chroma_cqt(y=m,sr=22050,hop_length=512);O=librosa.feature.mfcc(y=m,sr=22050,hop_length=512,n_mfcc=20);O=(O-O.mean(1,keepdims=True))/O.std(1,keepdims=True)
V=np.r_[C*2,O*.5];fr=lambda s:int(s*22050/512);W=fr(4);med=np.median(20*np.log10(r+1e-6));best=(9,)
S=[s for s in b if s<22];E=[e for e in b if e>X.shape[1]/sr*.6 and e+4.2<X.shape[1]/sr]
for s in S:
    for e in E:
        k=int(e/2)
        if 20*np.log10(r[min(k,len(r)-1)]+1e-6)<med-5: continue
        d=np.sqrt(((V[:,fr(s):fr(s)+W]-V[:,fr(e):fr(e)+W])**2).mean())
        if d<best[0]: best=(d,s,e)
d,s,e=best;print('輪のつなぎ',np.round(best,2))
# 冒頭から e まで。最後の 0.35 秒で s の手前へ溶かし、再生側は e で s へ戻る
n=int(.03*sr);Y=X[:,:int((e+.0)*sr)].copy();g=10**((-17-20*np.log10(np.sqrt((Y**2).mean())))/20);Y*=g;Y=np.tanh(Y/.95)*.95 if np.abs(Y).max()>.95 else Y
k=int(.25*sr);a=int(s*sr);fade=np.linspace(0,1,k)
if a>k: Y[:,-k:]=Y[:,-k:]*np.sqrt(1-fade)+g*X[:,a-k:a]*np.sqrt(fade)
sf.write(out,Y.T,sr);print('loop',round(float(s),3),round(float(e),3))
