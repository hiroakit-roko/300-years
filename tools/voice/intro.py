# /// script
# requires-python = "==3.11.*"
# dependencies=["numpy<2","scipy","faster-whisper"]
# ///
"""導入の声を、台詞ごとのファイル（voice/story_in_*.m4a）と字幕の時刻（js/lines.js）にする。リポジトリの一番上で動かす。
  uv run tools/voice/intro.py            いまある録音から（響きと音量を基準へ合わせる）
  uv run tools/voice/intro.py take.wav   通しで録った1本から（intro.mjs で作る。こちらなら声がすべて同じ）"""
import numpy as np,subprocess,sys,json,re,os,tempfile,warnings;warnings.filterwarnings('ignore')
from scipy.io import wavfile
from scipy.signal import resample_poly,firwin2,fftconvolve
SR=24000;T=tempfile.mkdtemp()
# 名前, 字幕（読点ごとに切り替える）, いまの録音の出どころ（ファイル, 始まり, 終わり。秒）
L=[('wake',['……ここは、どこだ。'],('intro_0',0,3.6)),('who',['2031年、研究所の事故――。','私は物理学者の朝比奈 航（わたる）。'],('intro_0',3.72,11.2)),('plain',['気がつくと、','一万年前の草原に立っていた。'],('intro_0',11.68,None)),
('nail',['時空の裂け目を抜けた影響で、','細胞の時計が遅れている。','爪の伸びから見て、','老化は、通常の八分の一だ。'],('meet_8',0,None)),('calc',['計算したところ、','いまの老化の速さなら、','あと300年は生きられる。'],('intro_1',0,5.95)),('300',['……300年、か。'],('intro_1',6.35,None)),
('names',['美咲……。','陽菜……。'],('intro_2',1.7,4.75)),('ship',['二人のいる時代へ帰るには、','時を越える船が要る。'],('intro_2',4.95,None)),
('around',['朝。気がつくと、囲まれていた。','……言葉は、通じない。'],('meet_0',0,None)),('hand',['胸に手を当てて、','名乗ってみる。'],('meet_1',0,None)),('wataru',['「ワ、タ、ル」'],('meet_2',0,None)),
('lens',['ポケットに、虫眼鏡があった。','太陽の光を、一点に集める。'],('meet_4',0,None)),('fire',['……火が、ついた。'],('meet_5',0,None)),('awe',['彼らには、不思議な力に見えたらしい。'],('meet_6',0,None)),
('heat',['凸レンズで日射を収束させ、','セルロースを発火点まで加熱した。','単純な、熱力学だ。'],('meet_7',0,None)),('know',['私の知識を使って、','文明を加速することができれば、','あるいは……。'],('intro_3',0,5.1)),('wait',['待っていてくれ。','必ず、帰る。'],('intro_3',5.5,None))]
CHILD=('child',['「……ワ、タ、ル？」'],('meet_3',0,None))
def rd(n):
    f=f'{T}/{n}.wav'
    if not os.path.exists(f): subprocess.run(['afconvert','-f','WAVE','-d',f'LEI16@{SR}',f'voice/story_{n}.m4a',f],check=True)
    x=wavfile.read(f)[1].astype(float)/32768
    if not n.startswith('meet'): return x
    # meet_* は末尾の約0.3秒前に、声より大きい雑音（ザッ）が焼き込まれている。そこから後ろを捨てる
    k=int(.01*SR);m=len(x)//k;F=x[:m*k].reshape(m,k);r=np.sqrt((F**2).mean(1));h=np.sqrt((np.diff(F,2,axis=1)**2).mean(1))/(r+1e-6);o=[i for i in range(max(0,m-55),m) if r[i]>.12 and h[i]>1.2]
    if o: x=x[:max(0,(o[0]-1)*k)].copy();q=int(.03*SR);x[-q:]*=np.linspace(1,0,q)
    return x
def rms(x,h=240,w=720): F=np.lib.stride_tricks.sliding_window_view(np.r_[x,np.zeros(w)],w)[::h]; return np.sqrt((F**2).mean(1))
def runs(x,th=.012,gap=.16):
    on=np.where(rms(x)>th)[0]*.01;o=[]
    for t in on:
        if o and t-o[-1][1]<gap:o[-1][1]=t
        else:o.append([t,t])
    return [r for r in o if r[1]-r[0]>.05]
def spec(x):
    F=np.lib.stride_tricks.sliding_window_view(x,1024)[::256]*np.hanning(1024);e=(F**2).sum(1);P=(np.abs(np.fft.rfft(F[e>np.percentile(e,45)]))**2).mean(0);d=10*np.log10(P/P.sum()+1e-12);f=np.fft.rfftfreq(1024,1/SR);g=np.geomspace(90,11500,40);return g,np.array([d[(f>q/1.22)&(f<q*1.22)].mean() if ((f>q/1.22)&(f<q*1.22)).any() else d[np.argmin(abs(f-q))] for q in g])
if len(sys.argv)>1:   # 通しの1本：長い間で切る
    sr,x=wavfile.read(sys.argv[1]);x=x.astype(float)/32768;R=runs(x,gap=1.05)
    if len(R)!=len(L): sys.exit(f'切り分けが合わない：{len(R)} / {len(L)} '+str([(round(a,1),round(b,1)) for a,b in R]))
    X=[x[max(0,int((a-.08)*SR)):int((b+.25)*SR)] for a,b in R];eq=False
else: X=[rd(s[0])[int(s[1]*SR):int(s[2]*SR) if s[2] else None] for _,_,s in L];eq=True
ref=spec(np.r_[tuple(rd(f'intro_{i}') for i in range(4))])[1]
from faster_whisper import WhisperModel
W=WhisperModel('small',compute_type='int8');out={};alpha=re.compile(r'[、。…「」？\s―（）]')
for (n,sub,s),x in [*zip(L,X),(CHILD,rd(CHILD[2][0]))]:
    if eq and n!='child':
        g,d=spec(x);c=np.clip(np.convolve(np.pad((ref-d),2,'edge'),np.ones(5)/5,'valid')*.8,-7,7);x=fftconvolve(x,firwin2(511,np.r_[0,g,SR/2],10**(np.r_[c[0],c,c[-1]]/20),fs=SR),'same')
    r=runs(x);x=x[max(0,int((r[0][0]-.05)*SR)):int((r[-1][1]+.22)*SR)];e=rms(x);x=x*.118/np.sqrt((e[e>.03]**2).mean());p=np.abs(x).max();x=np.tanh(x/.9)*.9 if p>.9 else x
    k=int(.04*SR);x[:k//3]*=np.linspace(0,1,k//3);x[-k:]*=np.linspace(1,0,k);r=runs(x);D=len(x)/SR
    # 字幕の切り替え：文字数で見当をつけ、いちばん近い息つぎの切れ目へ
    ln=[len(alpha.sub('',q))+3 for q in sub];cut=[]
    for i in range(1,len(sub)):
        z=r[0][0]+(r[-1][1]-r[0][0])*sum(ln[:i])/sum(ln);G=[(b[0]-a[1],b[0]) for a,b in zip(r,r[1:]) if not cut or b[0]>cut[-1]+.3];cut.append(round(min(G,key=lambda q:abs(q[1]-z)-1.1*min(q[0],.9))[1] if G else z,2))
    f=f'{T}/o.wav';wavfile.write(f,SR,(np.r_[x,np.zeros(int(.12*SR))]*32767).astype(np.int16));subprocess.run(['afconvert','-f','m4af','-d','aac','-b','64000',f,f'voice/story_in_{n}.m4a'],check=True)
    out[n]=[round(D,2),[[t,q] for t,q in zip([0]+cut,sub)]];w=''.join(q.text for q in W.transcribe(resample_poly(x,2,3).astype(np.float32),language='ja')[0]);print(f'{n:7s}{D:5.2f}s',cut,' '.join(f'{a:.2f}-{b:.2f}' for a,b in r),'|',w,flush=True)
open('js/lines.js','w').write('// 導入の声と字幕（tools/voice/intro.py が書き出す。手で直さない）。名前: [長さ（秒）, [[字幕の出る時刻, 文], …]]\nexport const LINES = '+json.dumps(out,ensure_ascii=False).replace('], "','],\n  "').replace('{"','{\n  "')+';\n')
m=json.load(open('voice/manifest.json'));m['files']=sorted(set(q for q in m['files'] if not re.match('story_(intro|meet|in)_',q))|{'story_in_'+n for n in out});open('voice/manifest.json','w').write(json.dumps(m,ensure_ascii=False,separators=(',',':')))
