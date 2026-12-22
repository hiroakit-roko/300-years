import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
JN=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','kneeL','footL','thighR','kneeR','footR']
def joint_of(n):
    s=n[-1] if n[-2:] in('.L','.R') else ''; k=n.split('.')[0]
    if k.startswith('upperarm'):return 'arm'+s
    if k.startswith('lowerarm'):return 'fore'+s
    if k.startswith(('wrist','metacarpal','finger')):return 'hand'+s
    if k.startswith('upperleg'):return 'thigh'+s
    if k.startswith('lowerleg'):return 'knee'+s
    if k.startswith(('foot','toe')):return 'foot'+s
    if k in('root','spine05','spine04') or k.startswith('pelvis'):return 'hips'
    if k=='spine03':return 'spine'
    if k in('spine02','spine01') or k.startswith(('clavicle','shoulder','breast')):return 'chest'
    if k.startswith('neck'):return 'neck'
    return 'head'
class Rig:
    """骨の回転を自前で重ねる（頂点＝重みつき平均）"""
    def __init__(R,b,r):
        R.b=b; B=r.data.bones; R.rest={x.name:np.array(x.head_local) for x in B}; R.tail={x.name:np.array(x.tail_local) for x in B}; R.par={x.name:(x.parent.name if x.parent else None) for x in B}; R.names=[x.name for x in B]; R.kids={n:[] for n in R.names}
        for n,p in R.par.items():
            if p: R.kids[p].append(n)
        R.D={n:np.eye(4) for n in R.names}; me=b.data; n=len(me.vertices); co=np.empty(n*3,'f')
        if me.shape_keys: 
            k=b.shape_key_add(name='MIX',from_mix=True); k.data.foreach_get('co',co)
        else: me.vertices.foreach_get('co',co)
        R.co=co.reshape(-1,3).astype(float); g=[x.name for x in b.vertex_groups]; ix={n:i for i,n in enumerate(R.names)}; R.W=np.zeros((n,len(R.names)))
        for v in me.vertices:
            for q in v.groups:
                i=ix.get(g[q.group]); 
                if i is not None: R.W[v.index,i]+=q.weight
        t=R.W.sum(1,keepdims=True); R.W/=np.where(t>0,t,1)
    def head(R,n): return Vector((R.D[n]@np.append(R.rest[n],1))[:3])
    def tl(R,n): return Vector((R.D[n]@np.append(R.tail[n],1))[:3])
    def down(R,n):
        o=[n]
        for k in o: o+=R.kids[k]
        return o
    def rot(R,n,axis,ang):
        h=R.head(n); X=np.array(Matrix.Translation(h)@Matrix.Rotation(ang,4,Vector(axis))@Matrix.Translation(-h))
        for k in R.down(n): R.D[k]=X@R.D[k]
    def save(R): R.S={k:v.copy() for k,v in R.D.items()}
    def load(R): R.D={k:v.copy() for k,v in R.S.items()}
    def mesh(R):
        M=np.stack([R.D[n] for n in R.names]); A=np.einsum('vb,bij->vij',R.W,M); return np.einsum('vij,vj->vi',A,np.c_[R.co,np.ones(len(R.co))])[:,:3]
def rot(r,n,axis,ang): r.rot(n,axis,ang)
def align(r,bn,frm,to,target):
    d=(r.head(to)-r.head(frm)).normalized(); q=d.rotation_difference(Vector(target)); 
    if q.angle>1e-5: rot(r,bn,q.axis,q.angle)
def setup(r):
    for s,k in(('.L',1),('.R',-1)):
        align(r,'upperarm01'+s,'upperarm01'+s,'lowerarm01'+s,(0,0,-1)); align(r,'lowerarm01'+s,'lowerarm01'+s,'wrist'+s,(0,0,-1)); align(r,'wrist'+s,'wrist'+s,'finger3-1'+s,(0,0,-1))
        # 親指側を前(-Y)へ：ひねりは前腕と手首に分ける
        for bn,f in(('lowerarm02'+s,.6),('wrist'+s,1)):
            w=r.head('finger2-1'+s)-r.head('finger5-1'+s); w.z=0; a=math.atan2(-1,0)-math.atan2(w.y,w.x); a=(a+math.pi)%(2*math.pi)-math.pi; rot(r,bn,Vector((0,0,1)),a*f)
        align(r,'upperleg01'+s,'upperleg01'+s,'lowerleg01'+s,(k*.0,0,-1)); align(r,'lowerleg01'+s,'lowerleg01'+s,'foot'+s,(0,0,-1))
        w=r.head('toe2-1'+s)-r.head('foot'+s); a=math.atan2(-1,k*.12)-math.atan2(w.y,w.x); a=(a+math.pi)%(2*math.pi)-math.pi; rot(r,'foot'+s,Vector((0,0,1)),a)
POSE={'relax':dict(c=[(.18,.28,.18),(.26,.36,.22),(.32,.42,.26),(.38,.46,.28)],sp=.0,th=(.1,.0,.15,.12)),
'open':dict(c=[(-.04,.03,.02),(.0,.05,.03),(.03,.07,.04),(.06,.1,.05)],sp=.07,th=(-.25,-.1,-.05,.0)),
'fist':dict(c=[(1.25,1.5,.95),(1.32,1.55,.95),(1.36,1.55,.95),(1.4,1.5,.95)],sp=-.03,th=(.55,.55,.6,.75)),
'grip':dict(c=[(.85,1.2,.75),(.9,1.25,.75),(.95,1.25,.75),(1.0,1.2,.75)],sp=.0,th=(.5,.35,.35,.5)),
'pinch':dict(c=[(.72,.75,.35),(.85,.8,.4),(.95,.85,.4),(1.05,.85,.4)],sp=.0,th=(.45,.35,.25,.25)),
'point':dict(c=[(.02,.06,.03),(1.25,1.5,.9),(1.32,1.5,.9),(1.36,1.45,.9)],sp=.0,th=(.55,.5,.5,.6))}
def fingers(r,name):
    p=POSE[name]
    for s,k in(('.L',1),('.R',-1)):
        for i in range(4):
            f=i+2; r.rot(f'finger{f}-1{s}',(1,0,0),(1.2-i*.8)*p['sp']*-1)
            for j in range(3): r.rot(f'finger{f}-{j+1}{s}',(0,k,0),p['c'][i][j])
        a,bb,c,e=p['th']; r.rot('finger1-1'+s,(0,0,1),k*-a); r.rot('finger1-1'+s,(0,k,0),bb*.7)
        for j,v in((2,c),(3,e)):
            n=f'finger1-{j}{s}'; d=(r.tl(n)-r.head(n)).normalized(); r.rot(n,d.cross(Vector((-k*.8,.55,-.15))).normalized(),v)
def weights(b):
    names=[g.name for g in b.vertex_groups]; bones=set(b.parent.data.bones.keys()) if b.parent else set(); W=np.zeros((len(b.data.vertices),len(JN)),'f')
    for v in b.data.vertices:
        for g in v.groups:
            n=names[g.group]
            if n in bones: W[v.index,JN.index(joint_of(n))]+=g.weight
    s=W.sum(1,keepdims=True); W/=np.where(s>0,s,1); return W
def group(b,name):
    g=b.vertex_groups[name].index; return np.array([any(q.group==g and q.weight>.5 for q in v.groups) for v in b.data.vertices])
def newmesh(name,co,faces,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,c)) for c in co],[],faces); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if smooth: shade(o)
    return o
def sub(co,faces,keep):
    idx=-np.ones(len(co),int); F=[f for f in faces if all(keep[i] for i in f)]; used=sorted({i for f in F for i in f}); idx[used]=range(len(used)); return np.array(used),[[int(idx[i]) for i in f] for f in F]
