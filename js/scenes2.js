// Stationary vignettes. Same model space as life2.js: a tile is 1000 units, +Z forward.
import { kindAttr } from './refine.js';
import * as THREE from 'three';
import { HI as FULL, gather, organic, organicBands, creaseSteps, sole, crafted, detail, roundRings, roundSec } from './detail.js';
import { bevelBox } from './fine.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff } from './figure.js';
import { bun, awning, lantern, lanternCap, pennant, creel, hamper } from './kit.js';
import { figLoose, digits, flex, aimPalm, Hems } from './soft.js';
import { muffler, stream } from './garb.js';
import { shade } from './fine.js';
import { figStrip } from './figure.js';
import { quill } from './arms.js';
import { orb } from './season.js';
import { rope as cord } from './fine.js';
import { rest, variant } from './replay.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, blue=0x2465cb, navy=0x233d6c, ice=0x97d8fb;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

// Caps can be omitted where a cuff, joint or another section covers the opening.
class Part {
  art = true;
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,a,b,d,e) {
    const rgb = this.color.setHex(c).toArray();
    this.positions.push(...a,...b,...d);
    this.colors.push(...rgb,...rgb,...rgb);
    if (e) {
      this.positions.push(...a,...d,...e);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  loft(c,rings,caps=true) {
    if(!this.hard) [c,rings]=organic(c,rings,2,2,2,true);
    const first=rings[0], last=rings.at(-1);
    const tint=(k,i)=>typeof c==='function' ? c(k,i) : Array.isArray(c) ? c[k] : c;
    for(let k=0;k<rings.length-1;k++) {
      const a=rings[k], b=rings[k+1], n=Math.max(a.length,b.length);
      for(let i=0;i<n;i++) {
        const j=(i+1)%n, color=tint(k,i);
        if(a.length===1) this.face(color,a[0],b[j],b[i]);
        else if(b.length===1) this.face(color,a[i],a[j],b[0]);
        else this.face(color,a[i],a[j],b[j],b[i]);
      }
    }
    if(caps && caps!=='end')
      for(let i=2;i<first.length;i++) this.face(tint(0,0),first[0],first[i],first[i-1]);
    if(caps && caps!=='start')
      for(let i=2;i<last.length;i++) this.face(tint(rings.length-2,0),last[0],last[i-1],last[i]);
  }

  // Y sections [height, half width, half depth, forward shift, lateral shift].
  profile(c,x,z,n,sections,caps=true) {
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections);
    this.loft(c,sections.map(([y,w,d=w,dz=0,dx=0])=>w===0 ? [[x+dx,y,z+dz]] :
      Array.from({length:n},(_,i)=>{
        const a=tau*(i+.5)/n;
        return [x+dx+w*sin(a),y,z+dz+d*cos(a)];
      })),caps);
  }

  // Z sections [depth, half width, half height, rise].
  barrel(c,x,y,n,sections,caps=true) {
    this.loft(c,sections.map(([z,w,h=w,dy=0])=>w===0 ? [[x,y+dy,z]] :
      bore(x,y+dy,z,1,n).map(([u,v])=>[x+(u-x)*w,y+dy+(v-y-dy)*h,z])),caps);
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(HI && bevelBox(this,c,x,y,z,w,h,d,rx,ry,rz)) return;
    this.hard=true;
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
    this.hard=false;
  }

  beam(c,a,b,r,end=r,n=4,caps=true) {
    const v = new THREE.Vector3(), dir = new THREE.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const ring = ([x,y,z],radius) => Array.from({length:n},(_,i) => {
      const angle = (i+.5)*tau/n;
      v.set(radius*sin(angle),0,radius*cos(angle)).applyQuaternion(q);
      return [x+v.x,y+v.y,z+v.z];
    });
    this.loft(c,[ring(a,r),end ? ring(b,end) : [b]],caps);
  }

  // Small painted details on a forward-facing surface.
  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if(!this.positions.length) return null;
    if(!FULL) gather(this,3);
    if(!this.positions.length) return null;
    sole(this);
    let g=this.geo;
    if(!g) { g=this.geo=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3)); }
    const p=g.attributes.position;
    kindAttr(this,g);
    this.soft||=creaseSteps(g,48);
    while(!this.soft.next().done) if(this.keep) rest();   // 人の形は大きいので、陰影の計算も区切る
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=(p.getY(i)-min.y)/(max.y-min.y || 1);
      const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
      for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    return g;
  }
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

// A cut hairline: high at the brow, low at the nape, with locks over the ears.
function face(p,complexion,hair,hat) {
  if(figFace(p,complexion,hair,false,hat)) return;
  p.profile((k,i)=>hat && k && i>=1 && i<=3 ? hair : complexion,0,1,6,[[0,6,7,3],[6,10.5,11,2],[19,12,12]],'start');
  for(const s of sides) {
    p.diamond(ink,5*s,11,13,4,4);
    p.face(hair,[5*s-3,14,13],[5*s+3,14,13],[8*s,15.5,11]);
  }
  p.beam(complexion,[0,11,11],[0,8,16],2.8,0,4,false);
  if(hat) return;
  const ring=(y,w,d)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8;
    return [w*sin(a),y??(cos(a)>.5?17:cos(a)>0?10:4),d*cos(a)-1];
  });
  p.loft(hair,[ring(null,13,15),ring(20,14,16),ring(26,8,9)],'end');
}

function pulse(t, start,end, ramp) {
  const u = Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

const pink=0xe96383, green=0x82b645;
const dyes=[teal,red,blue,gold,0x944692];
const skins=[skin,0x955335,0xc68154,0xf6c59b,0x894831];
const hairs=[oak,ink,leather,0xae6b32,0x33202a];
const scenes={
  builders_wood:buildersWood, builders_modern:buildersModern, dance_fire:danceFire,
  festival, parade, market_stall:marketStall, children_play:childrenPlay,
  storyteller, fishing, picnic, stargazer,
};

// Rigid skinning batches the whole cast in one draw. Vertices are authored in
// joint space, so inverse binds are identity. Keep this skeleton in model space
// (detached) so Stage can place and scale the group independently.
class Cast {
  root=new THREE.Group();
  origin=new THREE.Bone();
  bones=[];
  motions=[];
  hems=new Hems();
  loose=0;
  constructor(buffers) {
    this.buffers=buffers;
    if(!buffers.cast) {
      const w=this.wip=buffers.wip||={shape:new Part(),indices:[],done:0};   // 作りかけ（replay.js）
      this.shape=w.shape;
      this.indices=w.indices;
      this.at=0;
    }
    this.root.scale.setScalar(.001);
  }

  joint(parent,name,x=0,y=0,z=0) {
    const joint=new THREE.Bone();
    joint.position.set(x,y,z);
    joint.name=name;
    parent.add(joint);
    this.bones.push(joint);
    return joint;
  }

  dress(joint,draw,kind=0) {   // kind：この部品だけの質感（9＝金属、17＝無地の塗装）
    if(!this.shape || this.at++<this.wip.done) return;
    const from=this.shape.positions.length/3;
    draw(this.shape);
    if(HI && kind) (this.shape.kinds ||= []).push([from,this.shape.positions.length/3,kind]);
    const index=this.bones.indexOf(joint);
    while(this.indices.length/4<this.shape.positions.length/3)
      this.indices.push(index,0,0,0);
    this.wip.done++; rest();
  }

  prop(name,draw,parent=this.root,material=cloth) {
    if(!this.buffers[name]) {
      const p=new Part();
      draw(p);
      this.buffers[name]=p.finish(); rest();
    }
    const mesh=new THREE.Mesh(this.buffers[name],material);
    mesh.name=name;
    mesh.castShadow=material!==light;
    parent.add(mesh);
    return mesh;
  }

  finish() {
    if(this.shape) {
      if(!this.wip.firm) { FULL||gather(this.shape,4,this.indices); sole(this.shape,this.indices); this.wip.firm=this.shape.keep=true; rest(); }
      const geo=digits(this.shape.finish(),this.shape);
      const weights=this.hems.weigh(this.shape.positions,this.indices);
      geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.indices,4));
      geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
      this.buffers.cast=geo; this.buffers.wip=null;
    }
    const mesh=new THREE.SkinnedMesh(this.buffers.cast,cloth);
    const skeleton=new THREE.Skeleton(this.bones,this.bones.map(()=>new THREE.Matrix4()));
    mesh.bindMode=THREE.DetachedBindMode;
    mesh.bind(skeleton,new THREE.Matrix4());
    mesh.castShadow=true;
    // Enclose the full sweep of limbs and tools, including the construction strips.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,120,0),585);
    this.root.add(mesh);
    const group=new THREE.Group(), {origin,motions,hems}=this;
    group.add(this.root);
    group.addEventListener('removed',()=>skeleton.dispose());
    group.userData.animate=t=>{
      for(let i=0;i<motions.length;i++) motions[i](t);
      hems.move();
      flex(mesh,t,0,this.open?-.24:.34);
      origin.updateMatrixWorld(true);
      mesh.boundingBox=null; // Box3 can request precise current bounds on demand.
    };
    group.userData.animate(0);
    return group;
  }
}

const OPEN=new Set(['storyteller','picnic','stargazer']);   // 身ぶりの大きい場面は、指を伸ばす
export function createScene2(id) {
  if(typeof id!=='string'||!Object.hasOwn(scenes,id)) return null;
  const v=variant(3,v=>{ const b=cache.get(id+v); return !b?'':b.whole?'done':'wip'; }), key=id+v;
  if(!cache.has(key)) cache.set(key,Object.create(null));
  const cast=new Cast(cache.get(key));
  cast.open=OPEN.has(id); scenes[id](cast,v);
  const made=cast.finish(); cache.get(key).whole=true; return made;
}

// Equal-length two-bone solve, as for the hero's arms in life2. The pole
// selects an outward elbow or a forward knee. Ankles and grips stay planted.
const down=new THREE.Vector3(0,-1,0);
function limb(upper,lower,end,length,px,py,pz) {
  const axis=new THREE.Vector3(), bend=new THREE.Vector3();
  function aim(node,to) {
    axis.subVectors(to,node.position);
    node.scale.y=axis.length()/length;
    node.quaternion.setFromUnitVectors(down,axis.normalize());
  }
  return ()=>{
    axis.subVectors(end.position,upper.position);
    const half=axis.length()/2;
    axis.normalize();
    bend.set(px,py,pz);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    lower.position.copy(upper.position).addScaledVector(axis,half)
      .addScaledVector(bend,Math.sqrt(Math.max(0,length*length-half*half)));
    aim(upper,lower.position);
    aim(lower,end.position);
  };
}

function hat(p,style,c) {
  if(style==='helmet') {
    p.profile([orange,gold,gold],0,3,8,[[14,24,32],[18,25,33],[20,19,22,-3],[30,11,13,-4]]);
    p.beam(gold,[0,30,-11],[0,29,15],4);
  } else if(style==='straw') {
    p.profile([honey,bone,oak,honey],0,0,8,[[14,40],[17,41],[20,21],[26,19],[33,12]]);
  } else if(style==='wool') {
    p.profile([white,c,c],0,0,8,[[14,16],[19,17],[28,14],[34,5]]);
    p.profile(white,0,0,6,[[31,4],[37,8],[43,4]]);
  }
}

// The crowd uses the same tapered sections, face and landmarks as life2.
// Hand targets are relative to the waist. Feet are relative to the ground.
function person(r,name,x,z,yaw,i,options={}) {
  const {child=false,sit=false,style='',shirt=dyes[i%5],hair=hairs[i%5],
    y=0,parent=r.origin,trim=leather,skirt=false,bare=false,crowd=false,elbow=.78,free=''}=options;
  const skin=skins[i%5], hip=sit?13:child?68:78;
  const base=r.joint(parent,name,x,y,z);
  base.rotation.y=yaw;
  if(child) base.scale.setScalar(.72);
  const body=r.joint(base,'body',0,hip);
  const head=r.joint(body,'head',0,child?51:56,2);
  if(child) head.scale.setScalar(1.26);
  r.dress(body,p=>{
    p.profile([shirt,trim,shirt,shirt,shirt],0,0,6,
      [[sit?-9:skirt?-25:-13,sit?25:skirt?34:27,sit?21:skirt?32:26,skirt&&!sit?5:0],
        [9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
    p.patch(gold,0,12,14.4,9,5);
    p.profile(skin,0,1,5,[[51,8],[61,8]],false);
    figCoat(p,shirt,{sit,trim,seed:i,hem:sit?-9:skirt?-25:-13,w:sit?25:skirt?34:27,d:sit?21:skirt?32:26,z:skirt&&!sit?5:0});
  });
  r.dress(head,p=>{
    const covered=style==='helmet'||style==='straw'||style==='wool';
    face(p,skin,hair,covered);
    if(covered) hat(p,style,trim);
    if(style==='bun') HI ? bun(p,hair,trim===leather?0xb4483b:trim) : p.profile(hair,0,-14,5,[[12,0],[19,9],[26,4]]);
    if(style==='bob') for(const s of sides)
      p.profile(hair,s*11,-2,5,[[-3,5,9],[10,6,12],[19,3,9]]);
  });
  if(sit) r.dress(base,p=>p.profile(navy,0,HI?2:0,6,HI?[[0,15,11],[6,19,15],[14,17,13]]:[[0,17,13],[7,22,18],[15,20,16]],'start'));
  const solve=[], hands=[], feet=[], thighs=[], open=[], turn=FULL && free ? r.loose++:0;
  for(const s of sides) {
    const thigh=r.joint(base,'hip',s*10,hip), shin=r.joint(base,'knee');
    const foot=r.joint(base,'boot',s*(sit?24:13),10,sit?54-s*5:-s*7);
    const pants=bare?skin:navy;
    const length=child?29:34;
    // In the five-person dances the hem covers the extra thigh section.
    r.dress(thigh,p=>p.profile(pants,0,0,5,crowd?
      [[-length-4,7,8],[4,10,10]]:[[-length-4,7,8],[-14,8.4,9],[4,8.4,9.4]],false));
    r.dress(shin,p=>{ p.profile(pants,0,0,5,[[-length-2,7,8],[3,8,9]],'end'); if(HI) orb(p,pants,0,.4,0,8.5,8.8,9.4,18,12); if(!bare) figCuff(p,pants,-length-1,HI?6.3:8,1.1); });
    r.dress(foot,p=>{ p.profile(bare?oak:leather,0,0,5,HI?[[-10,10,16,4],[-3,9,13,2],[2.4,7.4,9,-1.2],[3.6,6,7,-1]]:[[-10,10,16,4],[-3,9,13,2],[4,7,8,-2]],HI||'start'); figShoe(p,bare?oak:leather); });
    solve.push(limb(thigh,shin,foot,length,s*.16,sit?1:.18,1));
    thighs.push(thigh);
    feet.push(foot);

    const upper=r.joint(body,'shoulder',25*s,46), lower=r.joint(body,'elbow');
    const hand=r.joint(body,'hand',s*31,-10,12);
    const sleeve=bare?skin:shirt;
    r.dress(upper,p=>p.profile(sleeve,0,0,5,[[HI?-33.4:-36,6.2],[-24,7],[-8,8.4],[1,8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]],'end'));
    r.dress(lower,p=>{ p.profile([bare?oak:sleeve,sleeve],0,0,4,
      [[-31,5],[-20,7],[3,5.9]],'end'); figCuff(p,bare?oak:sleeve,-31,5.4,1,1,bare?0:3);  if(HI) orb(p,sleeve,0,.2,0,6.5,6.5,6.5,18,11);   /* ひじの丸み */ });
    const limp=FULL && free.includes(s<0?'L':'R');
    if(limp) open.push([hand,lower,s]);
    r.dress(hand,p=>limp?figLoose(p,skin,s,1,turn+(s>0?2:0)):figHand(p,skin,s) || p.profile(skin,0,0,crowd?5:4,crowd?
      [[-8,0],[-1,8,9],[8,0]]:[[-7,5],[-1,8,9],[6,6,6]]));
    solve.push(limb(upper,lower,hand,33,s*elbow,-1,-.68));
    hands.push(hand);
  }
  if(!sit) r.hems.add(r,body,thighs,skirt?-25:-13);
  const inverse=new THREE.Quaternion();
  function grip(hand,x,y,z) {
    inverse.copy(body.quaternion).invert();
    hand.position.set(x,y,z).sub(body.position).applyQuaternion(inverse);
  }
  function act(move) {
    r.motions.push(t=>{
      move(t);
      thighs[0].position.y=thighs[1].position.y=body.position.y;
      for(let j=0;j<solve.length;j++) solve[j]();
      for(const [hand,lower,s] of open) aimPalm(hand,lower,s);
    });
  }
  return {base,body,head,left:hands[0],right:hands[1],feet,act,grip,skin};
}

// Keep all work, including the swept crane load, in strips outside ±300.
function scaffold(p, modern) {
  const post = modern ? iron : oak, rail = modern ? steel : wood;
  for (const x of [-280,0,280]) {
    // Inset the middle upright under the rail so the porter clears it.
    for (const z of [-37,37]) p.box(post,x,114,modern&&x===0&&z<0?-24:z,16,228,16);
    p.box(rail,x,124,0,19,15,111);
  }
  for (const s of sides) {
    p.beam(rail,[0,12,-39],[s*278,115,-39],9);
    p.beam(rail,[0,115,-39],[s*278,12,-39],9);
    p.box(rail,0,138,s*24,600,12,45);
    p.box(post,0,212,s*38,580,10,10);
  }
  for (const x of [-220,-164]) p.box(rail,x,79,61,9,157,10,-.16);
  for (let i=0; i<5; i++) p.box(rail,-192,20+27*i,70-4.4*i,57,7,8);
}

function buildersWood(r,v) {
  const frame=r.prop('scaffold',p=>scaffold(p,false));
  frame.position.x=392;
  frame.rotation.y=-PI/2;
  r.prop('trestles',p=>{
    p.box(honey,0,48,389,267,24,72);
    for(const s of sides) {
      p.box(oak,s*96,18,389,18,36,84);
      p.box(oak,-382,24,-24-s*72,45,48,21);
      p.box(steel,s*81,60,389+s*25,5,3,5);
    }
    p.box(wood,-382,55,-24,26,24,226);
  });
  for(const s of sides) {
    const a=person(r,'carpenter',s*184,389,-s*PI/2,v+(s+1)/2,{free:'L'});
    r.dress(a.head,p=>p.profile(bone,0,-1,7,[[15,16,17],[20,16,17]],false));
    const hammer=r.joint(a.base,'mallet');
    r.dress(hammer,p=>{
      p.beam(oak,[0,3,-10],[0,-12,42],4);
      p.box(iron,0,-12,42,17,24,16);
      p.box(steel,0,-25,42,18,4,17);
    });
    a.act(t=>{
      const lift=Math.abs(sin(3.6*t+.7*s));
      a.body.position.y=66+10*lift;
      a.body.rotation.x=.43-.33*lift;
      a.head.rotation.set(.27+.18*lift,.22,0);
      hammer.position.set(25,87+58*lift,61-18*lift);
      hammer.rotation.x=-1.03*lift;
      a.grip(a.right,25,hammer.position.y,hammer.position.z);
      a.left.position.set(-35,-5,25);
    });
  }
  const a=person(r,'sawyer',-457,-24,PI/2,v+2,{style:'straw'});
  const saw=r.joint(a.base,'saw');
  r.dress(saw,p=>{
    p.box(oak,0,0,0,10,25,10,.3);
    p.box(silver,0,-4,45,3,14,83,.06);
    for(let i=0;i<10;i++) {
      const z=6+8*i, y=-10-.06*z;
      for(const s of sides) p.face(iron,[2*s,y,z+4*s],[2*s,y,z-4*s],[s,y-6,z+1]);
    }
  });
  a.act(t=>{
    const push=sin(t*6);
    a.body.position.y=67-2*push;
    a.body.rotation.x=.51+.13*push;
    a.head.rotation.set(.22,.25,0);
    saw.position.set(26,79,40+17*push);
    a.grip(a.right,26,79,saw.position.z);
    a.grip(a.left,-25,73,69);
  });
}

// Walk along a local +Z path. The trailing foot recovers while the other
// travels backwards relative to the pelvis, planting the sole at ground level.
function step(a,phase,stride,lift,weight=1) {
  for(let j=0;j<2;j++) {
    const side=2*j-1, foot=a.feet[j];
    const up=Math.max(0,side*cos(phase))*weight;
    foot.position.set(side*12,10+lift*up,side*stride*sin(phase)*weight);
    foot.rotation.x=.62*up;
  }
}

function buildersModern(r,v) {
  const frame=r.prop('scaffold',p=>scaffold(p,true));
  frame.position.z=380;
  frame.rotation.y=PI;
  const shirt=[orange,0xf5be22,0xe85434][v];
  for(const s of sides) {
    const a=person(r,s>0?'rigger':'porter',s*116,s>0?380:442,.35,v+(s+1)/2,
      {y:s>0?144:0,style:'helmet',shirt,trim:navy,elbow:s>0?.78:.16});
    r.dress(a.body,p=>{
      p.patch(navy,0,23,16,22,16);
      for(const d of sides) p.beam(bone,[15*d,51,9],[9*d,24,15],3,3,4,false);
    });
    if(s>0) {
      r.dress(a.right,p=>p.profile(white,0,0,5,[[-6,9],[6,9],[16,5]]));
      a.act(t=>{
        const wave=sin(4*t);
        a.body.rotation.set(.05,.31*sin(2*t),-.08*wave);
        a.head.rotation.set(-.21,.33*sin(t),0);
        a.right.position.set(50+20*wave,90+11*cos(t*4),16);
        a.right.rotation.z=-.82*wave;
        a.left.position.set(-31,11,30);
      });
    } else {
      // Carry the plank along the outer rail, turning at each end.
      r.dress(a.body,p=>p.box(honey,27,56,0,18,10,93));
      a.right.position.set(29,50,36);
      a.act(t=>{
        const travel=sin(1.04*t), speed=cos(1.04*t), phase=travel*9.4;
        // Give the shoulder and plank clearance past the centre post.
        a.base.position.x=201*travel;
        a.base.position.z=440+(speed>0?21:17)*speed**4;
        a.base.rotation.y=Math.atan2(speed,.16);
        a.body.position.y=73+2*cos(phase*2);
        a.body.rotation.x=.06;
        a.head.rotation.y=-.22*sin(2.08*t);
        a.left.position.z=10+22*sin(phase)*speed;
        step(a,phase*Math.sign(speed),23,13,Math.min(1,Math.abs(speed)*5));
      });
    }
  }
  const mast=r.prop('crane',mast=>{
    mast.box(iron,0,16,0,117,32,102);
    for(const x of [-26,26]) {
      for(const z of [-26,26]) mast.box(gold,x,182,z,12,319,12);
    }
    for(let k=0;k<5;k++) {
      const x=k%2?26:-26;
      for(const z of [-26,26]) mast.beam(orange,[x,28+k*62,z],[-x,90+k*62,z],6);
    }
    mast.profile(iron,0,0,8,[[335,52],[352,52]]);
  });
  mast.position.set(-134,0,-401);
  const jib=r.prop('jib',jib=>{
    jib.box(gold,102,10,0,456,20,42);
    jib.box(iron,-102,-4,0,59,57,68);
    jib.box(gold,0,55,0,18,95,18);
    jib.beam(iron,[0,102,0],[315,16,0],4);
    jib.beam(iron,[0,102,0],[-110,16,0],4);
    jib.box(blue,45,-8,0,53,55,54);
    jib.box(ice,45,-5,1,55,32,56);
    jib.box(gold,45,14,0,62,9,62);
    jib.box(iron,290,1,0,24,38,49);
  },mast);
  jib.position.y=352;
  const cable=r.prop('hoist',p=>p.box(ink,0,-.5,0,4,1,4),jib);
  cable.position.set(290,-16,0);
  const load=r.prop('cargo',p=>{
    p.box(orange,0,1,0,17,20,16);
    for(let i=-2;i<=2;i++) p.box(i%2?wood:honey,22*i,-62,0,21,47,54);
    for(const s of sides) {
      p.beam(iron,[0,0,0],[s*44,-40,0],3);
      p.box(oak,s*42,-62,0,9,50,58);
      p.box(bone,s*42,-62,0,5,51,59);
      p.box(oak,0,-62,28*s,84,6,3,0,0,.42);
    }
  },jib);
  load.position.x=290;
  r.motions.push(t=>{
    jib.rotation.y=.2*sin(t*1.1);
    cable.scale.y=133+99*cos(t*2.2);
    load.position.y=-16-cable.scale.y;
    load.rotation.z=.055*sin(t*2.2);
  });
}

function dancer(r,parent,i,x,z,yaw,primitive) {
  const trim=primitive?dyes[i%5]:bone;
  const a=person(r,'dancer',x,z,yaw,i,{parent,trim,skirt:true,bare:primitive,crowd:true,
    shirt:primitive?[wood,honey,oak][i%3]:dyes[i%5],style:i%2?'bun':'',free:'LR'});
  r.dress(a.head,p=>{
    p.profile(trim,0,-1,7,[[15,16,17],[20,16,17]],false);
    if(primitive) HI ? quill(p,[[-15,14,2],[-18,25,0],[-21,36,-5],[-25,46,-13]],4.6,0xf0e4cc,[0,0,1],0x4a3428) : p.beam(bone,[-12,17,0],[-23,43,-10],5,0,4,false);
  });
  r.dress(a.body,p=>{
    if(HI) {   // 胸に沿うたすきと、肩の留め具
      figStrip(p,trim,[[-16,50],[-4,33],[11,17]],8,3.3);
      const h0=p.hard; p.hard=true; orb(p,gold,-10,42,20.4,4.2,4.2,1.9,16,8); orb(p,shade(gold,.72),-10,42,22,2,2,1,10,6); p.hard=h0; return;
    }
    p.face(trim,[-16,48,13],[-5,34,17],[4,39,17],[-7,52,14]);
    p.face(trim,[-5,34,17],[10,16,15],[18,21,14],[4,39,17]);
    p.diamond(gold,-10,46,16,9,10);
  });
  const phase=i*1.28;
  a.act(t=>{
    const u=3*t+phase, sway=sin(u), beat=sin(6*t+phase);
    const hop=Math.max(0,beat)*15;
    a.body.position.y=72+hop+5*beat;
    a.body.rotation.set(.09*cos(u),.33*cos(u),.13*sway);
    a.head.rotation.set(-.15-.12*beat,.34*sway,.06*cos(u));
    for(let j=0;j<2;j++) {
      const s=j*2-1, arm=j?a.right:a.left;
      const rise=sin(u+s*.31);
      arm.position.set(s*(59+14*cos(u)),61+39*rise,23-9*rise);
      arm.rotation.z=-s*(.81-.61*rise);
      const foot=a.feet[j], lift=Math.max(0,s*sway);
      foot.position.set(s*16+13*sway,10+hop+11*lift,10*s*cos(u));
    }
  });
}

function danceFire(r,v) {
  // Stage places this ring on the existing campfire building, including its spit.
  const ring=r.joint(r.origin,'circle');
  for(let i=0;i<5;i++) {
    const a=i*tau/5;
    dancer(r,ring,i+v,216*sin(a),216*cos(a),a+PI,true);
  }
  r.motions.push(t=>{ ring.rotation.y=t*.67; });
}

function festival(r,v) {
  for(let i=-1;i<=1;i++) dancer(r,r.origin,i+1+v,164*i,158-78*Math.abs(i),-i*.41,false);
  r.prop('bunting',p=>{
    p.box(oak,0,153,-190,19,306,19);
    p.box(wood,0,267,-190,440,11,13);
    p.profile(gold,0,-190,4,[[292,15],[310,15],[330,0]]);
    for(const x of [-190,-94,94,190]) HI ? lanternCap(p,x,223,-190,264) : p.beam(gold,[x,180,-190],[x,267,-190],5,5,3);
    if(HI) for(let k=-1;k<=1;k+=2) cord(p,bone,Array.from({length:13},(_,i)=>[k*(20+178*i/12),263-3*sin(PI*i/12),-180]),.9,5);
    for(const x of [-143,-46,46,143]) {
      const c=Math.abs(x)>100?teal:red;
      if(HI) { pennant(p,c,x,263,-180,42,52,x>0?1:-1); continue; }
      const a=[x-21,265,-190], b=[x+21,265,-190], tip=[x,213,-181];
      p.face(c,a,b,tip);
      p.face(c,b,a,tip);
    }
  });
  r.prop('paper lanterns',p=>{
    for(const x of [-190,-94,94,190])
      HI ? lantern(p,Math.abs(x)>100?0xff5341:0xffc755,x,223,-190) : p.profile(Math.abs(x)>100?0xff5341:0xffc755,x,-190,6,[[196,17],[223,29],[250,17]]);
  },r.root,light);
  const drum=person(r,'drummer',-108,-90,.24,v,{shirt:navy,crowd:true});
  r.dress(drum.base,p=>{
    p.profile([bone,red,bone],0,54,7,[[39,36],[46,36],[91,36],[98,36]]);
    for(const s of sides) p.beam(oak,[16*s,124,9],[31*s,87,41],3,3,3,false);
  });
  const sticks=[];
  for(const s of sides) {
    const stick=r.joint(drum.base,'drumstick',s*26,109,33);
    r.dress(stick,p=>p.beam(honey,[3*s,0,-9],[-11*s,0,36],3,2,4));
    sticks.push(stick);
  }
  drum.act(t=>{
    drum.body.rotation.x=.07+.045*cos(t*18);
    drum.head.rotation.x=.21+.11*cos(t*9);
    for(let j=0;j<2;j++) {
      const s=j*2-1, raise=.5+.5*s*sin(t*9), stick=sticks[j];
      stick.rotation.x=.24-1.1*raise;
      stick.position.y=109+22*raise;
      drum.grip(j?drum.right:drum.left,s*26,stick.position.y,33);
    }
  });
  const flute=person(r,'flutist',118,-88,-.31,v+1,{shirt:teal,skirt:true,style:'bun',crowd:true});
  r.dress(flute.body,p=>{
    p.beam(honey,[-17,61,19],[79,61,19],4);
    for(const x of [14,24,34,55]) p.diamond(ink,x,61,22,3,3);
  });
  flute.left.position.set(5,60,20);
  flute.right.position.set(45,60,20);
  flute.act(t=>{
    flute.body.rotation.set(.04*sin(4*t),.31*sin(t*3),.06*cos(t*3));
    flute.head.rotation.y=.11;
  });
}

function parade(r,v) {
  for(const s of sides) {
    const a=person(r,'spectator',s*202,-54,-s*.45,v+(s+1)/2,{style:s>0?'bob':'',skirt:s>0,free:'LR'});
    a.act(t=>{
      const beat=sin(6*t+s);
      a.body.rotation.set(.06,.23*sin(t*2),.07*beat);
      a.head.rotation.set(-.24,.32*cos(t*2+s),0);
      if(s>0) {
        // The palms meet twice per cycle, with the elbows still spread.
        const spread=5.5+33*Math.abs(beat);
        a.left.position.set(-spread,52,40);
        a.right.position.set(spread,52,40);
      } else {
        a.left.position.set(-46+22*beat,93+6*cos(6*t),12);
        a.left.rotation.z=-.85*beat;
      }
    });
  }
  const child=person(r,'child',82,94,-.5,v+3,{child:true,shirt:pink,style:'bun',skirt:true,free:'L'});
  child.right.position.set(49,38,24);
  const balloons=r.joint(child.right,'balloons');
  r.dress(balloons,p=>{
    for(const [x,y,z,c] of [[36,191,-39,teal],[-32,212,5,red],[74,234,27,gold],[13,278,0,blue]]) {
      p.beam(bone,[0,0,0],[x,y-46,z],1.6,1.6,3);
      p.profile(c,x,z,7,[[y-51,4],[y-19,37],[y+16,43],[y+42,24],[y+48,11]]);
      p.diamond(white,x-13,y+15,z+39,8,16);
    }
  });
  child.act(t=>{
    child.head.rotation.set(-.55,.45+.36*sin(t*2),-.1);
    child.body.position.y=65+3*cos(4*t);
    balloons.rotation.set(.15*sin(t*2),.32*sin(t*1.6),.19*cos(t*2.3));
    balloons.scale.y=1+.056*cos(t*3);
  });
  const a=person(r,'thrower',-72,49,.28,v+2,{shirt:navy,free:'LR'});
  r.dress(a.head,p=>p.profile(gold,0,-1,7,[[15,16,17],[20,16,17]],false));
  a.act(t=>{
    const up=pulse(t%2.4,.05,1.54,.46);
    a.body.position.y=64+14*up;
    a.body.rotation.x=.31-.48*up;
    a.head.rotation.x=.15-.56*up;
    const x=9+32*up, y=7+91*up;
    a.left.position.set(-x,y,30);
    a.right.position.set(x,y,30);
  });
  for(let i=0;i<3;i++) {
    const shower=r.prop('confetti'+i,p=>{
      for(let j=0;j<9;j++) {
        const a=j*2.4+i, radius=72+34*(j%3);
        const c=[pink,blue,gold,teal,white][(j+i)%5];
        const x=radius*sin(a), y=j*12, z=radius*cos(a);
        const paper=[[x-7,y-6,z],[x+4,y-10,z+6],[x+7,y+6,z],[x-4,y+10,z-6]];
        p.face(c,...paper);
        p.face(c,...paper.reverse());
      }
    });
    r.motions.push(t=>{
      const u=Math.min(1,((t+2.4-.39-i*.095)%2.4)/1.76);
      shower.visible=u<1;
      shower.position.set(-67,151+515*u-650*u*u,67);
      shower.scale.setScalar(Math.min(1,.15+2*u,Math.max(.01,6*(1-u))));
      shower.rotation.y=i+2*u;
    });
  }
}

function fruit(p,x,y,z,c) {
  if(HI) {   // へたのまわりがくぼんだ丸い実と、軸、葉
    const h0=p.hard; p.hard=true;
    orb(p,i=>shade(c,1+.1*sin(i*1.9)),x,y,z,13,12.4,13,24,14,(a,v)=>1-.3*Math.max(0,v-1)**1.2-.16*Math.max(0,-v-1.1)+.02*cos(a*5)*Math.abs(sin(v)));
    cord(p,oak,[[x,y+7,z],[x+.6,y+12,z],[x+2,y+16,z+.6]],.9,6);
    for(let i=0;i<5;i++) for(const s of sides) {
      const q=(t,e)=>[x+1+11*t,y+12+5*sin(t*2.4)-1.2*e,z+s*e*3.6*sin(PI*Math.min(1,t*.92+.06))], a=[q(i/5,0),q(i/5,1),q(i/5+.2,1),q(i/5+.2,0)];
      p.face(shade(green,s>0?1.1:.88),...a); p.face(shade(green,.8),...a.reverse());
    }
    p.hard=h0;
    return;
  }
  p.profile(c,x,z,6,[[y-10,6],[y+2,13],[y+11,8]]);
  p.beam(green,[x,y+10,z],[x+10,y+16,z+2],4,0,3);
}

function marketStall(r,v) {
  const stripe=[red,teal,blue][v];
  r.prop('fruit stall',p=>{
    for(const s of sides) {
      p.box(oak,150*s,100,-84,14,200,18);
      p.box(wood,150*s,196,-87,14,11,171,.19);
    }
    p.box(oak,0,208,-148,322,12,12);
    // Each stripe has a high seam, a soft trough and a scalloped drop.
    if(HI) {   // 日よけ：骨のあいだでたわむ布と、半円を連ねた垂れ
      const N=70, M=12, h0=p.hard, col=i => Math.floor(i/10)%2 ? stripe:white;
      const top=(i,j) => { const x=-175+350*i/N, v=j/M, sag=Math.abs(sin(PI*i/10)); return [x,233-35*v-6*sin(PI*v)*(.3+.7*sag)-5*sag*v,-181+188*v]; };
      const drop=(i,j) => { const [x,y,z]=top(i,M), e=Math.abs(sin(PI*i/10)); return [x,y-j/4*(11+16*e**.7),z+1.4*sin(j*1.1)+1.2*e*j/4]; };
      p.hard=true;
      const cloth=(f,n,m) => { for(let i=0;i<n;i++) for(let j=0;j<m;j++) { const q=[f(i,j),f(i,j+1),f(i+1,j+1),f(i+1,j)], k=shade(col(i),.97+.05*sin(PI*(i%10+.5)/10)); p.face(k,...q); p.face(shade(k,.74),...q.reverse()); } };
      cloth(top,N,M); cloth(drop,N,4);
      p.hard=h0;
    } else for(let i=-3;i<=3;i++) {
      const x=50*i, c=i%2?stripe:white;
      const fold=(dx,h)=>[[x+dx,228+h,-181],[x+dx,192+h,7],[x+dx,175+h,8]];
      const l=fold(-25,0), m=fold(0,-6), b=fold(25,0);
      for(const [u,w] of [[l,m],[m,b]]) {
        for(let j=0;j<2;j++) {
          p.face(c,u[j],u[j+1],w[j+1],w[j]);
          p.face(c,u[j],w[j],w[j+1],u[j+1]);
        }
      }
      const edge=[[x-14,161,8],[x+14,161,8]];
      p.face(c,l[2],edge[0],edge[1],b[2]);
      p.face(c,b[2],edge[1],edge[0],l[2]);
    }
    for(let j=-4;j<=4;j++) p.box(j%2?wood:honey,33*j,29,5,32,58,60);
    p.box(honey,0,61,5,320,9,80);
    for(const y of [10,48]) p.box(oak,0,y,36,300,6,6);
    for(const [x,c] of [[-108,orange],[-39,red],[109,green]]) {
      p.profile([oak,honey],x,8,6,[[65,26],[81,34],[87,35]],'end');
      for(const s of sides) fruit(p,x+13*s,94,15,c);
      fruit(p,x,103,-2,c);
    }
  });
  const seller=person(r,'seller',8,-51,0,v,{shirt:stripe,style:'bun',free:'L'});
  const buyer=person(r,'buyer',58,88,PI,v+2,{style:'straw',skirt:true,free:'L'});
  const kid=person(r,'customer',-89,94,PI-.36,v+1,{child:true,free:'LR'});
  r.dress(seller.body,p=>{
    if(HI) { figStrip(p,bone,[[0,38],[0,-9]],[22,32],4); figStrip(p,wood,[[0,8],[0,-2]],16,5); for(const s of sides) figStrip(p,bone,[[s*14,52],[s*9,37]],3.4,3.2); return; }
    p.face(bone,[-17,-9,19],[17,-9,19],[12,38,17],[-12,38,17]);
    p.patch(wood,0,12,19,21,10);
  });
  r.dress(buyer.base,p=>{
    p.profile([wood,honey,oak],34,18,7,[[34,14,10],[66,20,15],[71,21,16],[68,16,12]]);
    for(const s of sides) p.beam(leather,[34,69,18+s*13],[33,92,18],2);
  });
  const apple=r.joint(r.origin,'apple');
  r.dress(apple,p=>fruit(p,0,0,0,red));
  // Pass palm to palm. The apple disappears into the bag before the next sale.
  const offer=t=>pulse(t%5,.1,3.2,.96);
  const reach=t=>pulse(t%5,.9,3.95,1.18);
  seller.act(t=>{
    const u=offer(t);
    seller.body.rotation.x=.25*u;
    seller.head.rotation.set(.22,-.53*(1-u),0);
    seller.grip(seller.right,25,97+17*u,33+31*u);
  });
  buyer.act(t=>{
    const pass=t%5, u=reach(t), drop=pulse(pass,3.74,4.85,.46);
    buyer.body.rotation.x=.28*u;
    buyer.head.rotation.x=.23+.17*cos(3*t);
    buyer.grip(buyer.right,34-9*u,92+22*u,18+44*u);
    // The hands are 13 units apart during the exchange. Offset the fruit
    // by half that span so the two paths meet at the same point.
    if(pass<2.15) {
      const give=offer(t);
      apple.position.set(33,115+17*give,-11.5+31*give);
    } else {
      apple.position.set(24+9*u,110+22*u-42*drop,63.5-44*u);
    }
    apple.scale.setScalar(Math.max(.001,pulse(pass,0,4.43,.33)));
  });
  kid.act(t=>{
    const up=pulse(t%5,2,4.9,.51);
    kid.head.rotation.set(-.42,.5*sin(2*t),0);
    kid.left.position.set(-27,10+69*up,19+27*up);
  });
}

function childrenPlay(r,v) {
  const ring=r.joint(r.origin,'chase');
  r.motions.push(t=>{ ring.rotation.y=1.85*t; });
  for(let i=0;i<3;i++) {
    const angle=i*1.67, radius=i===1?164:144;
    const a=person(r,'runner',0,0,angle+PI/2,i+v,{parent:ring,child:true,style:i===1?'bun':'',free:'LR'});
    r.dress(a.body,p=>HI ? muffler(p,bone,false):p.profile(bone,0,0,6,[[46,21,17],[53,22,18],[56,13,12]],false));
    const scarf=r.joint(a.body,'scarf',0,49,-13);
    r.dress(scarf,p=>{
      for(const s of sides) HI ? stream(p,shade(bone,s>0 ? 1:.88),38-s*6,s*8,4.4) : p.beam(bone,[s*5,0,0],[s*9,4,-32+s*6],5,3);
    });
    a.act(t=>{
      const u=12*t+i*2, swing=sin(u), turn=2.8*t+i, d=radius+14*sin(turn);
      a.base.position.set(d*sin(angle),0,d*cos(angle));
      a.base.rotation.y=angle+PI/2-.15*cos(turn);
      a.body.position.y=65-5*swing*swing;
      a.body.rotation.set(.21,-.17*swing,.17);
      a.head.rotation.set(-.17,.22*sin(turn)+.61*pulse(t%5,2,4,.63),-.09);
      scarf.rotation.x=.28*sin(u+.8);
      step(a,u,32,26);
      a.left.position.set(-29,19-11*swing,15-35*swing);
      a.right.position.set(29,19+11*swing,15+35*swing);
    });
  }
  const angle=5.15, c=[honey,wood,oak][v];
  const dog=r.joint(ring,'dog',144*sin(angle),38,144*cos(angle));
  const head=r.joint(dog,'muzzle',0,8,19), tail=r.joint(dog,'tail',0,3,-27);
  r.dress(dog,p=>p.barrel(c,0,0,7,[[-32,8,9],[-22,15,15],[-4,13,13],[15,16,17],[29,11,13]]));
  r.dress(head,p=>{
    p.profile([bone,red,c],0,0,6,[[-11,10,13],[4,14,15],[10,14,15,2],[16,10,12,4]]);
    p.barrel([c,c,white,ink],0,15,7,[[-3,9,9],[12,15,15],[23,12,11,-2],[32,8,7,-6],[36,6,5,-5]]);
    p.beam(pink,[0,5,25],[0,-4,30],4,3,5);
    for(const s of sides) {
      p.profile(oak,s*15,9,5,[[4,4,6,4,s*3],[16,6,10],[24,5,8,0,-s*3]]);
      p.beam(ink,[s*9,17,19],[s*11,17,21],3.4,2.5,6,'end');
      p.diamond(white,s*11,18,22.4,1.6,1.8);
    }
  });
  r.dress(tail,p=>p.profile([c,c,white],0,0,5,[[-5,5],[9,6,7,-20],[23,5,6,-30],[31,0,0,-24]]));
  r.motions.push(t=>{
    dog.position.y=41.5+7*sin(12*t)**2;
    dog.rotation.set(.085*cos(12*t),angle+PI/2,0,'YXZ');
    head.rotation.y=.27*sin(4*t);
    tail.rotation.y=.65*sin(16*t);
  });
  for(const s of sides) for(const front of sides) {
    const leg=r.joint(dog,'haunch',s*8,0,front*18), paw=r.joint(leg,'paw',0,-20);
    r.dress(leg,p=>p.profile(c,0,0,5,[[-22,4,5],[-10,6,8,front>0?0:5],[3,6,7]],'start'));
    r.dress(paw,p=>p.profile([bone,c,c],0,0,5,[[-18,5,8,5],[-14,4,5,2],[-8,3,4],[2,4,5]],'start'));
    r.motions.push(t=>{
      const u=12*t+s*.42;
      leg.rotation.x=front*.83*sin(u);
      paw.rotation.x=-front*.78*Math.max(0,cos(u));
    });
  }
}

function storyteller(r,v) {
  const sage=person(r,'elder',0,-101,0,v,{shirt:[0x89478d,teal,red][v],
    hair:steel,style:'bun',trim:bone,skirt:true,free:'LR'});
  r.dress(sage.head,p=>{
    if(!HI) p.profile(white,0,9,6,[[-19,0,0,5],[-1,10,8],[7,10,6]]);
    for(const s of sides) p.patch(white,s*5,14,13.4,8,2);
  });
  sage.act(t=>{
    const big=pulse(t%6,1,4,.73), wave=sin(3*t);
    sage.body.position.y=74+3*wave;
    sage.body.rotation.set(.19-.27*big,.58*sin(1.5*t),.08*wave);
    sage.head.rotation.set(.26-.41*big,.32*sin(1.5*t+.46),0);
    sage.left.position.set(-34-27*big,22+43*big+19*wave,36);
    sage.right.position.set(31+19*big,31+46*big-21*wave,38-14*big);
  });
  for(const i of [-1.5,-.5,.5,1.5]) {
    const angle=i*.73;
    const a=person(r,'listener',163*sin(angle),163*cos(angle)-48,PI+angle,i+1.5+v,
      {child:true,sit:true,style:i>0?'bun':'',free:'LR'});
    a.act(t=>{
      const gasp=pulse(t%6,1.5+.16*i,4.4,.55);
      a.body.rotation.x=.14-.24*gasp+.06*sin(4*t+i);
      a.head.rotation.set(-.42+.1*sin(4*t+i),-.19*i,.11*gasp*i);
      a.left.position.set(-21+9*gasp,16+41*gasp,29-10*gasp);
      a.right.position.set(21-9*gasp,16+41*gasp,29-10*gasp);
    });
  }
}

function basket(p,x,y,z) {
  p.profile([wood,honey,wood,honey,oak],x,z,8,[[y,32,25],[y+8,34,27],[y+13,35,28],
    [y+35,38,31],[y+42,39,32],[y+39,34,27]],'end');
  for(const s of sides) p.beam(oak,[x+s*33,y+40,z],[x+s*21,y+73,z],4);
  p.beam(oak,[x-21,y+73,z],[x+21,y+73,z],4);
}

function fishing(r,v) {
  const a=person(r,'fisher',-25,-67,0,v,{sit:true,style:'straw'});
  r.prop('catch',p=>{
    if(HI) return creel(p,76,-61);
    basket(p,76,0,-61);
    p.profile([steel,ice,steel],66,-61,7,[[32,7],[45,13,7],[55,10,6,1,-4],[62,4,3,1,-6]]);
    p.profile(blue,60,-60,5,[[60,3],[72,12,4,0,-3]]);
  });
  const rod=r.joint(a.base,'rod',29,62,40);
  r.dress(rod,p=>{
    p.barrel([leather,honey,ink,honey,ink,honey,ink],0,0,6,
      [[-17,5],[28,5],[31,5],[34,5],[106,3],[109,3],[182,1.8],[186,2]]);
    p.beam(iron,[-8,-9,14],[8,-9,14],10,10,8);
    p.beam(gold,[-8,-9,14],[-13,-9,14],5,5,6);
    p.beam(oak,[-13,-9,14],[-23,-9,14],3);
  });
  const line=r.joint(a.base,'line'), bobber=r.joint(a.base,'float');
  r.dress(line,p=>p.box(bone,0,-.5,0,1.6,1,1.6));
  r.dress(bobber,p=>HI ? (orb(p,(i,k)=>k<4?white:k===4?ink:red,0,10,0,7.6,9.4,7.6,20,10),orb(p,red,0,20,0,2,5,2,10,8)):p.profile([red,white,red],0,0,7,[[0,3],[9,8],[17,6],[24,2]]));
  const delta=new THREE.Vector3();
  a.act(t=>{
    const u=t%6, back=pulse(u,1.4,3.28,.68), cast=pulse(u,2.82,4.5,.42);
    const angle=.3+.045*sin(t*3)+1.38*back-.17*cast;
    a.body.rotation.x=.12-.34*back+.12*cast;
    a.head.rotation.x=.07+.13*back;
    rod.position.set(29,63+22*back,40-9*back+7*cast);
    rod.rotation.x=-angle;
    a.grip(a.right,29,rod.position.y,rod.position.z);
    // Let go of the reel before drawing the rod back beside the brim.
    const free=pulse(u,1.04,4.22,.58), c=cos(angle), s=sin(angle);
    a.grip(a.left,6-28*free,
      (rod.position.y-9*c+14*s)*(1-free)+37*free,
      (rod.position.z+9*s+14*c)*(1-free)+29*free);
    // The float lags the rod on the backswing, then flies ahead and settles.
    const flight=pulse(u,1.78,3.96,.86);
    const depth=218-116*flight+10*cast+2*sin(t*3);
    bobber.position.set(29,3+2*sin(7*t)+101*flight,depth);
    line.position.set(29,rod.position.y+186*s,rod.position.z+186*c);
    delta.subVectors(bobber.position,line.position);
    delta.y+=22;
    line.scale.y=delta.length();
    line.quaternion.setFromUnitVectors(down,delta.normalize());
  });
}

function picnic(r,v) {
  const border=[red,teal,blue][v];
  r.prop('blanket',p=>{
    p.box(bone,0,2,0,305,4,239);
    for(const s of sides) {
      for(const d of [0,15]) {
        p.box(border,s*(143-d),4.5,0,8,1,239);
        p.box(border,0,5.5,s*(110-d),305,1,8);
      }
      for(let i=-6;i<=6;i++) p.beam(white,[s*151,3,i*17],[s*159,2,i*17+2],2.5,1,3);
    }
    if(HI) hamper(p,-97,50); else basket(p,-97,5,50);
    p.profile(white,2,37,10,[[4,29],[9,32],[10,29],[7,26]]);
    for(const s of sides) fruit(p,2+13*s,19,38,s>0?red:orange);
    p.barrel(honey,-35,16,7,[[15,5],[24,12],[55,12],[62,6]]);
    for(let i=0;i<3;i++) p.beam(bone,[-42,25,23+i*11],[-28,25,28+i*11],2);
  });
  const dad=person(r,'father',-81,-65,.8,v,{sit:true,y:5,shirt:blue});
  r.dress(dad.body,p=>p.profile(white,0,0,6,[[27,23,17],[33,24,18]],false));
  r.dress(dad.right,p=>fruit(p,0,9,3,red));
  dad.act(t=>{
    const bite=pulse(t%7,.65,3.24,.9);
    dad.body.rotation.x=-.14+.22*bite;
    dad.head.rotation.set(.2*bite,.51*cos(1.5*t)*(1-bite),0);
    dad.grip(dad.left,-34,8,-13);
    dad.right.position.set(22-19*bite,11+39*bite,36-14*bite);
  });
  const mom=person(r,'mother',56,-72,-.67,v+1,{sit:true,y:5,shirt:pink,style:'bun'});
  const cup=r.joint(mom.body,'cup');
  r.dress(cup,p=>{
    p.profile([white,white,oak],0,0,8,[[-10,10],[10,13],[10,10],[7,10]]);
    p.beam(white,[9,6,0],[19,3,0],3);
    p.beam(white,[19,3,0],[11,-6,0],3);
  });
  mom.act(t=>{
    const sip=pulse(t%8,3,6.35,1.16);
    mom.body.rotation.y=.1*sin(t*1.7);
    mom.head.rotation.x=.14-.28*sip;
    cup.position.set(0,31+25*sip,33-5*sip);
    cup.rotation.x=-.62*sip;
    mom.left.position.set(-12,cup.position.y-3,cup.position.z);
    mom.right.position.set(17,cup.position.y,cup.position.z);
  });
  const girl=person(r,'daughter',97,46,-.82,v+2,{sit:true,child:true,y:5,shirt:gold,style:'bob',free:'LR'});
  r.dress(girl.head,p=>{
    for(const s of sides) p.profile([hairs[(v+2)%5],red],s*15,-4,5,[[1,6,8,-4,s*4],[14,6],[18,4]]);
  });
  girl.act(t=>{
    const wave=sin(8*t);
    girl.body.rotation.z=.12*wave;
    girl.head.rotation.set(-.24,-.45+.22*sin(2*t),0);
    girl.left.position.set(-22,13,29);
    girl.right.position.set(45+16*wave,87+5*cos(8*t),15);
    girl.right.rotation.z=-.73*wave;
  });
}

function stargazer(r,v) {
  const a=person(r,'observer',-66,-46,1.02,v,{shirt:navy,style:'wool',trim:[red,blue,teal][v]});
  r.dress(a.body,p=>{
    if(HI) return muffler(p,teal,true,true);
    p.profile(teal,0,0,7,[[44,20,17],[50,24,18],[56,14,12]]);
    p.beam(teal,[-8,51,-12],[-16,13,-22],8,5);
  });
  const stand=r.joint(a.base,'tripod',5,0,77);
  r.dress(stand,p=>{
    if(HI) {   // 伸び縮みする三段の脚・締めつけ輪・開き止め・石突き、上に架台
      p.profile([iron,iron,gold,iron,iron],0,0,28,[[108,9],[113,15],[124,18],[128,18.5],[134,17],[139,10]]);
      p.profile([steel,steel],0,0,20,[[62,4],[108,4],[139,6],[156,6]]);
      p.profile([iron,iron],0,0,20,[[60,6],[62,8],[70,8],[72,6]]);
      p.beam(iron,[-27,143,0],[27,143,0],6,6,16);
      for(const s of sides) {
        p.beam(iron,[25*s,141,0],[25*s,178,0],5.5,6.5,14);
        p.beam(gold,[s*20,173,0],[s*32,173,0],8,8,24);
        p.beam(ink,[s*32,173,0],[s*38,173,0],5.5,4.5,18);
      }
      for(let i=0;i<3;i++) {
        const a=i*tau/3, at=(r,y) => [r*sin(a),y,r*cos(a)], L=k => at(9+58*k,118-114*k);
        p.beam(iron,at(3,119),at(15,113),6,5.5,14);
        p.beam(iron,L(0),L(.48),4.6,4.4,16); p.beam(steel,L(.44),L(.8),3.5,3.4,16); p.beam(silver,L(.76),L(.97),2.5,2.4,14);
        for(const [k,R] of [[.45,5.8],[.77,4.7]]) { p.beam(ink,L(k),L(k+.05),R,R,18); p.beam(gold,L(k+.025).map((v,j) => v+(j===1?0:v*.1)),L(k+.025).map((v,j) => v+(j===1?3:v*.24)),1.8,1.4,8); }
        p.beam(ink,L(.95),L(1.02),3.8,2.2,16);
        p.beam(steel,at(6,66),L(.42),1.5,1.5,8);
      }
      return;
    }
    p.profile([iron,gold,iron],0,0,8,[[115,17],[125,19],[133,18],[161,9]]);
    for(const s of sides) {
      p.box(iron,25*s,155,0,7,46,16);
      p.beam(gold,[s*22,173,0],[s*32,173,0],8,8,8);
    }
    for(let i=0;i<3;i++) {
      const angle=i*tau/3, x=65*sin(angle), z=65*cos(angle);
      p.beam(iron,[0,120,0],[x,4,z],7,4,6);
      p.beam(steel,[x*.5,62,z*.5],[x,4,z],5,4,6);
      p.beam(iron,[0,70,0],[x*.66,43,z*.66],3);
      p.profile(ink,x,z,6,[[0,7],[7,6]]);
    }
  },17);
  const scope=r.joint(stand,'telescope',0,173);
  r.dress(scope,p=>{
    p.barrel([ink,gold,white,navy,white,gold,white,navy,ice,blue],0,0,HI?36:10,
      [[-64,8],[-42,9],[-29,16],[-22,22],[-13,23],[59,22],[67,24],[76,24],[94,27],[95,22],[96,15]]);
    p.barrel([iron,navy,ice],10,24,HI?20:7,[[-15,5],[21,6],[28,7],[29,5]]);
    if(HI) {   // ふくらんだ対物レンズと、弧の映りこみ
      orb(p,0x1d4f9c,0,0,93,21.6,21.6,6,40,14);
      cord(p,0xd4efff,Array.from({length:15},(_,i)=>{ const a=1.9+i*.075; return [15*cos(a),15*sin(a),93+6*Math.sqrt(1-(15/21.6)**2)+.3]; }),t=>1.2*sin(PI*t)+.1,6);
      for(let i=0;i<24;i++) { const a=i*tau/24; orb(p,gold,26.6*cos(a),26.6*sin(a),88,.9,.9,.9,7,4); }
    } else p.diamond(white,-8,9,97,6,10);
    for(const z of [-9,17]) p.beam(iron,[10,15,z],[10,25,z],3);
  },17);
  a.act(t=>{
    // Fixed trunnion: move the eye with the eyepiece as the tube tilts.
    const angle=.48+.075*sin(1.6*t), c=cos(angle), s=sin(angle);
    scope.rotation.x=-angle;
    const pitch=Math.asin((77-67*c-13*c+11*s-2)/56);
    a.body.position.y=173-80*s-11*c-56*cos(pitch)+2*sin(pitch);
    a.body.rotation.x=pitch;
    a.head.rotation.x=-angle-pitch;
    a.grip(a.left,-16,146,53);
    a.grip(a.right,29,151,57);
  });
  const kid=person(r,'skywatcher',64,97,1.02,v+2,{child:true,shirt:orange,style:'bun',free:'L'});
  r.dress(kid.body,p=>p.profile(white,0,0,6,[[27,23,17],[33,24,18]],false));
  r.dress(kid.right,p=>p.beam(kid.skin,[0,3,2],[0,4,18],2.8,2,5));
  kid.act(t=>{
    const up=pulse(t%5,.1,4.6,.8);
    kid.body.rotation.x=-.13*up;
    kid.head.rotation.set(-.25-.44*up,.4*(1-up),.09*sin(t*3));
    kid.right.position.set(29,1+82*up,22+26*up);
    kid.right.rotation.x=1-1.71*up+.09*sin(t*7);
  });
}
