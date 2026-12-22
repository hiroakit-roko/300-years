# /// script
# dependencies=["numpy","scipy","faster-whisper"]
# ///
import numpy as np,subprocess,warnings; warnings.filterwarnings('ignore')
from scipy.io import wavfile
from faster_whisper import WhisperModel
m=WhisperModel('small',compute_type='int8')
for f,o in (('life','story_meet_8'),('fire','story_meet_7')):
    sr,x=wavfile.read(f'v2/{f}.wav'); x=x.astype(float)/32768
    F=np.lib.stride_tricks.sliding_window_view(x,1024)[::240]; e=np.sqrt((F**2).mean(1)); on=np.where(e>.012)[0]; a=max(0,on[0]*240-1200); b=min(len(x),on[-1]*240+4000); x=x[a:b]; r=np.sqrt((e[e>.03]**2).mean()); x*=.127/r
    p=np.abs(x).max(); x=np.tanh(x/.9)*.9 if p>.9 else x; n=int(.03*sr); x[-n:]*=np.linspace(1,0,n); x[:120]*=np.linspace(0,1,120); x=np.r_[x,np.zeros(int(.15*sr))]
    wavfile.write(f'v2/{f}_f.wav',sr,(x*32767).astype(np.int16)); subprocess.run(['afconvert','-f','m4af','-d','aac','-b','64000',f'v2/{f}_f.wav',f'v2/{o}.m4a'],check=True)
    from scipy.signal import resample_poly; s,_=m.transcribe(resample_poly(x,2,3).astype(np.float32),language='ja',word_timestamps=True); print(o,round(len(x)/sr,2))
    for q in s: print(' ',round(q.start,2),round(q.end,2),q.text,' '.join(f'{w.word}@{w.start:.2f}' for w in q.words))
