# /// script
# requires-python = "==3.11.*"
# dependencies=["numpy<2","scipy","faster-whisper"]
# ///
"""導入の声を、台詞ごとのファイル（voice/story_in_*.m4a）と字幕の時刻（js/lines.js）にする。リポジトリの一番上で動かす。
  uv run tools/voice/intro.py
航の声は、全部の台詞を1回の生成で通しで録った1本（tools/voice/intro_take.m4a、gemini-3.8-flash-tts の Charon）から切り出す。「囲まれた」だけは、「くっ」が息の音だけになっていたので、同じ原稿を通しで録った別の1本から取り、終わり（84秒から先）に足してある。1本なので声の質と調子がそろう。録り直すときは、台詞も必ず通しで1本に録り、L の秒数を直す"""
import numpy as np,subprocess,sys,json,re,os,tempfile,warnings;warnings.filterwarnings('ignore')
from scipy.io import wavfile
from scipy.signal import resample_poly,firwin2,fftconvolve
SR=24000;T=tempfile.mkdtemp()
# 名前, 字幕（読点ごとに切り替える）, 通しの録音の中の位置（始まり, 終わり。秒）
L=[('who',['2031年、研究所の事故――。','私は物理学者の朝比奈 航（わたる）。'],(0.1,7.1)),('wake',['……ここは、どこだ。'],(8.9,10.95)),
('plain',['マンモスの群れ。','どうやら、一万年前の世界に来てしまったらしい。'],(11.7,17.1)),('walk',['誰か、いないのか……。','煙ひとつ、見えない。'],(17.45,20.4)),
('ash',['焚き火の跡だ。','だが、灰は冷えきっている。'],(20.9,24.15)),('around',['くっ……、囲まれた！'],(84.0,85.7)),('plea',['待ってくれ！　敵じゃない。'],(26.85,28.75)),
('think',['……だめだ。言葉が、通じない。','どうする……。'],(29.05,32.3)),('idea',['……そうだ。まずは、名前だ。'],(32.65,34.8)),('wataru',['「ワ、タ、ル」'],(35.0,37.2)),
('ember',['……そうか。火が、消えてしまったのか。','自分たちでは、おこせないらしい。'],(37.45,42.9)),('lens',['ポケットに、虫眼鏡があった。','太陽の光を、一点に集める。'],(43.15,47.6)),('fire',['……火が、ついた。'],(47.8,49.8)),
('awe',['彼らには、不思議な力に見えたらしい。'],(50.05,53.0)),('join',['その日から、','私は、彼らの輪に加わった。'],(53.15,56.3)),
('nail',['ひと月たっても、','爪が、ほとんど伸びていない。'],(56.7,60.2)),('clock',['時空の裂け目を抜けた影響で、','細胞の時計が遅れている。'],(60.5,64.85)),('calc',['計算では、','あと300年は生きられる。'],(65.0,67.95)),
('far',['……それでも、','二人のいる時代には、届かない。'],(68.1,71.45)),('ship',['帰るには、','時を越える船が要る。'],(71.85,75.1)),
('know',['私の知識を使って、','文明を加速することができれば、','あるいは……。'],(75.35,80.15)),('wait',['待っていてくれ。','必ず、帰る。'],(80.4,83.0))]
CUT={}   # 字幕の切り替えを、自動では当てられない台詞だけ手で決める（秒）
CHILD=('child',['「……ワ、タ、ル？」'],('meet_3',0,None))
def rd(n):
    f=f'{T}/{n}.wav'
    if not os.path.exists(f): subprocess.run(['afconvert','-f','WAVE','-d',f'LEI16@{SR}','tools/voice/intro_take.m4a' if n=='take' else f'voice/story_{n}.m4a',f],check=True)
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
X=[rd('take')[int(a*SR):int(b*SR)] for _,_,(a,b) in L]
from faster_whisper import WhisperModel
W=WhisperModel('small',compute_type='int8');out={};alpha=re.compile(r'[、。…「」？\s―（）]')
for (n,sub,s),x in [*zip(L,X),(CHILD,rd(CHILD[2][0]))]:
    r=runs(x);x=x[max(0,int((r[0][0]-.05)*SR)):int((r[-1][1]+.22)*SR)];e=rms(x);x=x*.118/np.sqrt((e[e>.03]**2).mean());p=np.abs(x).max();x=np.tanh(x/.9)*.9 if p>.9 else x
    k=int(.04*SR);x[:k//3]*=np.linspace(0,1,k//3);x[-k:]*=np.linspace(1,0,k);r=runs(x);D=len(x)/SR
    # 字幕の切り替え：文字数で見当をつけ、いちばん近い息つぎの切れ目へ
    ln=[len(alpha.sub('',q))+3 for q in sub];cut=[]
    for i in range(1,len(sub)):
        z=r[0][0]+(r[-1][1]-r[0][0])*sum(ln[:i])/sum(ln);G=[(b[0]-a[1],b[0]) for a,b in zip(r,r[1:]) if not cut or b[0]>cut[-1]+.3];cut.append(round(min(G,key=lambda q:abs(q[1]-z)-1.1*min(q[0],.9))[1] if G else z,2))
    cut=CUT.get(n,cut);f=f'{T}/o.wav';wavfile.write(f,SR,(np.r_[x,np.zeros(int(.12*SR))]*32767).astype(np.int16));subprocess.run(['afconvert','-f','m4af','-d','aac','-b','64000',f,f'voice/story_in_{n}.m4a'],check=True)
    out[n]=[round(D,2),[[t,q] for t,q in zip([0]+cut,sub)]];w=''.join(q.text for q in W.transcribe(resample_poly(x,2,3).astype(np.float32),language='ja')[0]);print(f'{n:7s}{D:5.2f}s',cut,' '.join(f'{a:.2f}-{b:.2f}' for a,b in r),'|',w,flush=True)
open('js/lines.js','w').write('// 導入の声と字幕（tools/voice/intro.py が書き出す。手で直さない）。名前: [長さ（秒）, [[字幕の出る時刻, 文], …]]\nexport const LINES = '+json.dumps(out,ensure_ascii=False).replace('], "','],\n  "').replace('{"','{\n  "')+';\n')
m=json.load(open('voice/manifest.json'));m['files']=sorted(set(q for q in m['files'] if not re.match('story_(intro|meet|in)_',q))|{'story_in_'+n for n in out});open('voice/manifest.json','w').write(json.dumps(m,ensure_ascii=False,separators=(',',':')))
