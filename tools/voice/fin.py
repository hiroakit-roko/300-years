# /// script
# dependencies=["numpy","scipy"]
# ///
import numpy as np,warnings,subprocess; warnings.filterwarnings('ignore')
from scipy.io import wavfile
V='voice/'
for i,(f,a) in enumerate([('p0',0),('p1',0),('p2',0),('p3',0),('p4',0),('p5',0),('p6',0),('story_meet_7',7.80)]):
    sr,x=wavfile.read(f'tts/out/{f}.wav'); x=x[int(a*sr):].astype(float)/32768
    F=np.lib.stride_tricks.sliding_window_view(x,1024)[::240]; e=np.sqrt((F**2).mean(1)); r=np.sqrt((e[e>.03]**2).mean()); x*=.127/r
    m=np.abs(x).max(); x=np.tanh(x/.9)*.9 if m>.9 else x
    n=int(.03*sr); x[-n:]*=np.linspace(1,0,n); x[:120]*=np.linspace(0,1,120); x=np.r_[x,np.zeros(int(.15*sr))]
    wavfile.write(f'tts/fin{i}.wav',sr,(x*32767).astype(np.int16)); o=f'{V}story_meet_{i}.m4a'
    subprocess.run(['afconvert','-f','m4af','-d','aac','-b','64000',f'tts/fin{i}.wav',o],check=True); print(i,round(len(x)/sr,2),round(m,2))
