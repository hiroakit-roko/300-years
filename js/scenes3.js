// Seasonal work and play, fire crews, spectators and memorial visits.
// As in scenes2.js, +Z faces the action and 1000 model units span a tile.
import * as THREE from 'three';
import { curve } from './curve.js';
import { HI as FULL, gather, organic, organicBands, creaseSteps, sole, crafted, detail, roundRings, flameify, roundSec } from './detail.js';
import { bevelBox } from './fine.js';
import { pool } from './refine.js';
import * as Sea from './season.js';
import { figFace, figSmile, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff } from './figure.js';
import { bun, awning, fanRibs, wildflowers, cowlick, pumpTrim } from './kit.js';
import { figLoose, digits, flex, aimPalm, Hems } from './soft.js';
import { muffler, stream, drape } from './garb.js';
import { leap } from './leap.js';
import { shade, rope } from './fine.js';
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
// 飛び散る水。布の凹凸をのせず、透けて照り返す
const dew = FULL ? new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.04,transparent:true,opacity:.68,emissive:0x2a7fa8,emissiveIntensity:.18}) : cloth;
const cache = new Map();
const plum=0x944692, snow=0xf7fdff, straw=0xe9b359;
const water=0x19ace5, sky=0x65deff, foam=0xeaffff;

function ring(x,y,z,w,d,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*tau/n;
    return [x+w*sin(a), y, z+d*cos(a)];
  });
}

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
      ring(x+dx,y,z+dz,w,d,n)),caps);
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

  sheet(c,a,b,d,e) {
    this.face(c,a,b,d,e);
    this.face(c,d,b,a);
    if(e) this.face(c,e,d,a);
  }

  ball(c,x,y,z,w,h=w,d=w,n=6) {
    if(HI) return Sea.orb(this,c,x,y,z,w,h,d,Math.round(Math.max(14,Math.min(48,w*.8))),Math.round(Math.max(9,Math.min(28,w*.45))));
    this.profile(c,x,z,n,[[y-h,0],[y-.62*h,.8*w,.8*d],[y,w,d],
      [y+.62*h,.8*w,.8*d],[y+h,0]]);
  }

  gem(c,x,y,z,w,h=w,d=w) {
    this.profile(c,x,z,4,[[y-h,0],[y,w,d],[y+h,0]]);
  }

  finish() {
    if(!this.positions.length) return null;
    if(!FULL) gather(this,3);
    if(!this.positions.length) return null;
    sole(this);
    let g=this.geo;
    if(!g) { g=this.geo=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3)); }
    const p=g.attributes.position;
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

function smooth(u) {
  u = Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}

// Rise, hold and settle. All poses are functions of absolute time.
function gesture(t,a,b,c,d) {
  return smooth((t-a)/(b-a))-smooth((t-c)/(d-c));
}

const pink=0xe96383, green=0x82b645;
const dyes=[teal,red,blue,gold,0x944692];
const skins=[skin,0x955335,0xc68154,0xf6c59b,0x894831];
const hairs=[oak,ink,leather,0xae6b32,0x33202a];
const scenes={
  hanami, kite, splash, melon, harvest, leafpile, snowman, snowfight, warmfire,
  brigade, pump, gawk,
  cheer_pair:cheerPair, cheer_family:cheerFamily, cheer_kids:cheerKids,
  visit_child:visitChild, visit_elder:visitElder, visit_pair:visitPair,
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

  dress(joint,draw) {
    if(!this.shape || this.at++<this.wip.done) return;
    draw(this.shape);
    const index=this.bones.indexOf(joint);
    while(this.indices.length/4<this.shape.positions.length/3)
      this.indices.push(index,0,0,0);
    this.wip.done++; rest();
  }

  prop(name,draw,parent=this.root,material=cloth) {
    if(!this.buffers[name]) {
      const p=new Part();
      draw(p);
      const g=p.finish(); this.buffers[name]=FULL && g ? curve(g,46) : g; rest();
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
    // Enclose the full sweep of limbs and tools, including the water thrown towards +Z.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,120,0),620);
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

const OPEN=new Set(['gawk','cheer_pair','cheer_family','cheer_kids','warmfire','splash','leafpile']);   // 手を振る・かざす場面は、指を伸ばす
export function createScene3(id) {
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
    p.profile([c,gold,c],0,3,8,[[14,24,32],[18,25,33],[20,19,22,-3],[30,11,13,-4]]);
    p.beam(gold,[0,30,-11],[0,29,15],4);
    p.diamond(gold,0,23,18,9,12);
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
    y=0,parent=r.origin,trim=leather,skin=skins[i%5],gloves=skin,crowd=false,elbow=.78,free=''}=options;
  const hip=sit?13:child?68:78;
  const base=r.joint(parent,name,x,y,z);
  base.rotation.y=yaw;
  if(child) base.scale.setScalar(.72);
  const body=r.joint(base,'body',0,hip);
  const head=r.joint(body,'head',0,child?51:56,2);
  if(child) head.scale.setScalar(1.26);
  r.dress(body,p=>{
    p.profile([shirt,trim,shirt,shirt,shirt],0,0,6,
      [[sit?-9:-13,sit?25:27,sit?21:26],
        [9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
    p.patch(gold,0,12,14.4,9,5);
    p.profile(skin,0,1,5,[[51,8],[61,8]],false);
    figCoat(p,shirt,{sit,trim,seed:i,hem:sit?-9:-13,w:sit?25:27,d:sit?21:26});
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
    const foot=r.joint(base,'boot',s*(sit?24:13),10,sit?(child?50:54)-s*5:-s*7);
    const length=child?29:34;
    // In the bucket line the hem covers the extra thigh section.
    r.dress(thigh,p=>p.profile(navy,0,0,5,crowd?
      [[-length-4,7,8],[4,10,10]]:[[-length-4,7,8],[-14,8.4,9],[4,8.4,9.4]],false));
    r.dress(shin,p=>{ p.profile(navy,0,0,5,[[-length-2,7,8],[3,8,9]],'end'); if(HI) Sea.orb(p,navy,0,.4,0,8.5,8.8,9.4,18,12); figCuff(p,navy,-length-1,6.3,1.1); });
    r.dress(foot,p=>{ p.profile(leather,0,0,5,HI?[[-10,10,16,4],[-3,9,13,2],[2.4,7.4,9,-1.2],[3.6,6,7,-1]]:[[-10,10,16,4],[-3,9,13,2],[4,7,8,-2]],HI||'start'); figShoe(p,leather); });
    solve.push(limb(thigh,shin,foot,length,s*.16,sit?1:.18,1));
    thighs.push(thigh);
    feet.push(foot);

    const upper=r.joint(body,'shoulder',25*s,46), lower=r.joint(body,'elbow');
    const hand=r.joint(body,'hand',s*31,-10,12);
    r.dress(upper,p=>p.profile(shirt,0,0,5,[[HI?-33.4:-36,6.2],[-24,7],[-8,8.4],[1,8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]],'end'));
    r.dress(lower,p=>{ p.profile(shirt,0,0,4,
      [[-31,5],[-20,7],[3,5.9]],'end'); figCuff(p,shirt,-31,5.4);  if(HI) Sea.orb(p,shirt,0,.2,0,6.5,6.5,6.5,18,11);   /* ひじの丸み */ });
    const limp=FULL && free.includes(s<0?'L':'R');
    if(limp) open.push([hand,lower,s]);
    r.dress(hand,p=>limp?figLoose(p,gloves,s,1,turn+(s>0?2:0)):figHand(p,gloves,s) || p.profile(gloves,0,0,crowd?5:4,crowd?
      [[-8,0],[-1,8,9],[8,0]]:[[-7,5],[-1,8,9],[6,6,6]]));
    solve.push(limb(upper,lower,hand,33,s*elbow,-1,-.68));
    hands.push(hand);
  }
  if(!sit) r.hems.add(r,body,thighs,-13);
  const inverse=new THREE.Quaternion();
  function grip(hand,x,y,z) {
    inverse.copy(body.quaternion).invert();
    hand.position.set(x,y,z).sub(body.position).applyQuaternion(inverse);
  }
  function act(move) {
    r.motions.push(t=>{
      move(t);
      thighs[0].position.copy(body.position).x-=10;
      thighs[1].position.copy(body.position).x+=10;
      for(let j=0;j<solve.length;j++) solve[j]();
      for(const [hand,lower,s] of open) aimPalm(hand,lower,s);
    });
  }
  return {base,body,head,left:hands[0],right:hands[1],feet,act,grip,skin};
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

function scarf(r,a,c) {
  r.dress(a.body,p=>{
    if(HI) return muffler(p,c,true,true);
    p.profile(c,0,0,6,[[45,21,17],[52,23,18],[56,13,12]],false);
    p.beam(c,[10,49,-13],[17,19,-22],8,5,4,'end');
    p.face(c,[-12,49,16],[0,35,18],[12,49,16]);
  });
}

function winter(r,name,x,z,yaw,i,child=true) {
  const trim=[gold,teal,red,blue,pink][i%5];
  const a=person(r,name,x,z,yaw,i,{child,style:'wool',trim:dyes[i%5],gloves:trim,free:name==='thrower'?'L':'LR'});
  scarf(r,a,trim);
  return a;
}

// Real-time jump: countermovement, push-off, ballistic flight, absorbed landing.
// 83 scene units make a metre at this figure's height; arms arc about the shoulders.
function hop(a,t,seed,h=.19) {
  const J=leap(t,{h,d:.15,seed,rest:.45}), y=83*J.y, dip=Math.max(0,-J.y)/.15;
  const heel=Math.max(0,Math.min(J.y,.06))/.06, off=Math.max(0,y-5);
  a.body.position.y=69+y;
  a.body.position.z=-7*dip;
  a.body.rotation.x=.36*dip-.07*J.air;
  for(let j=0;j<2;j++) {
    a.feet[j].position.set(13*(2*j-1),10+5*heel+off+J.air*(4+4*j),(1-2*j)*2-6*J.air);
    a.feet[j].rotation.x=.42*heel;
  }
  return J;
}
function swingArm(a,j,J) {
  const s=2*j-1, hand=j?a.right:a.left, r=63-14*J.bend, up=Math.max(0,Math.min(1,-J.arm/2.6));
  hand.position.set(s*(28+9*up+4*J.bend),46-r*cos(J.arm)*(1-.06*up),-r*sin(J.arm)+13*J.bend*(1-up));
}

// Folded two-sided petals and leaves catch the light as they tumble.
function leaf(p,color,x,y,z,r,a) {
  if(HI) return Sea.fallen(p,color,x,y,z,r,a,Math.round(x+z));
  const dx = r*cos(a), dz = r*sin(a);
  const base = [x-dx,y,z-dz], tip = [x+dx,y+3,z+dz];
  for (const s of sides) p.sheet(color,base,[x-s*dz*.64,y+r*.38,z+s*dx*.64],tip);
}

// Spring
function hanami(r,v) {
  const blooms=[0xf5769f,0xffadc6,0xffd4df];
  r.prop('cherry and picnic rug',p=>{
    const border = [red,teal,plum][v];
    p.box(bone,0,2,62,304,4,210);
    for (const s of sides) {
      p.box(border,s*139,4.5,62,12,1,210);
      p.box(border,0,5.5,62+s*93,304,1,10);
    }
    p.beam(oak,[-123,5,-99],[-103,139,-94],33,22,6);
    for (const end of [[-171,202,-80],[-30,239,-118],[80,195,-71]]) {
      p.beam(oak,[-105,125,-95],end,19,9,5);
    }
    p.beam(oak,[3,165,-80],[51,228,-26],12,6);
    const clumps=[[-152,212,-86,76,1],[-72,220,-111,93,0],
      [34,234,-115,94,1],[102,206,-71,70,0],[-40,263,-92,96,2],
      [-96,236,-32,68,1],[24,235,-33,76,2]];
    Sea.cherry(p,clumps,blooms);
    for (let i=0; i<11; i++) leaf(p,blooms[i%3],124*sin(4*i),6,64+82*cos(i*2),8,i);
  });
  for(const s of sides) {
    const a=person(r,'toast',s*92,13,-s*.85,v+(s+1)/2,{sit:true,y:5,style:s>0?'bun':''});
    const cup=r.joint(a.base,'sake cup');
    r.dress(cup,p=>p.profile([white,red,white,white,0xd59845],0,0,7,
      [[0,7],[9,12],[13,14],[16,14],[16,12],[14,11]],'end'));
    a.act(t=>{
      const u=t%4.4, raise=gesture(u,.12,.99,1.52,2.42), sip=gesture(u,2,2.75,3.3,4.35);
      a.body.rotation.set(.43*raise-.11*sip,-s*.26*raise,0,'YXZ');
      a.head.rotation.set(-.32-.23*raise+.29*sip,-s*.39+.32*sin(2*t),0);
      const x=-s*(26+8*raise-23*sip), y=25+47*raise+31*sip, z=38+37*raise-17*sip;
      cup.position.set(x,y,z);
      cup.rotation.x=-.66*sip;
      a.grip(s<0?a.right:a.left,x,y,z);
      a.grip(s<0?a.left:a.right,s*34,10,15);
    });
  }
  const kid=person(r,'clapping',0,83,.08,v+2,{sit:true,child:true,y:5,style:'bob',free:'LR'});
  kid.act(t=>{
    const spread=5+32*smooth(.36+.62*sin(9*t));
    kid.body.rotation.x=.11*cos(9*t);
    kid.head.rotation.set(-.57+.13*cos(3*t),.77*sin(1.9*t),.11);
    kid.left.position.set(-spread,43,41);
    kid.right.position.set(spread,43,41);
  });
  for(let i=0;i<4;i++) {
    const petals=r.prop('falling petals'+i,p=>{
      leaf(p,blooms[i%3],0,0,0,12,i);
      leaf(p,blooms[(i+1)%3],24,6,16,9,-i);
    });
    r.motions.push(t=>{
      const u=(t*.32+i*.25)%1;
      petals.position.set(-138+i*75+31*sin(10*u+i),213-201*u,12+112*u+32*cos(12*u+i));
      petals.rotation.set(5*u,9*u+i,1.4*sin(13*u+i));
      petals.scale.setScalar(Math.min(1,(1-u)*6,u*9));
    });
  }
}

function kite(r,v) {
  const accent=[red,teal,plum][v];
  const a=person(r,'runner',-57,50,-.86,v+2,{child:true,style:'bun',free:'L'});
  const scarfEnd=r.joint(a.body,'streaming scarf',0,49,-12);
  r.dress(a.body,p=>HI ? muffler(p,accent,false):p.profile(accent,0,0,6,[[45,21,17],[52,23,18],[56,13,12]],false));
  r.dress(scarfEnd,p=>{
    for(const s of sides) HI ? stream(p,shade(accent,s>0 ? 1:.88),66-s*9,s*11,6) : p.beam(accent,[s*5,0,0],[s*11,4,-67+s*9],7,4);
  });
  r.dress(a.right,p=>p.beam(wood,[-16,0,0],[16,0,0],5));
  const string=r.joint(a.base,'string'), length=494;
  r.dress(string,p=>p.beam(bone,[0,0,0],[0,length,0],1.9,1.5,3));
  const sail=r.joint(string,'diamond',0,length);
  r.dress(sail,p=>{
    const tips = [[0,98,0],[-91,14,0],[0,-126,0],[91,14,0]];
    for (let i=0; i<4; i++) {
      p.sheet([accent,gold,accent,white][i],[0,9,12],tips[i],tips[(i+1)%4]);
      p.beam(oak,tips[i],tips[(i+1)%4],3);
      p.beam(bone,tips[i],[0,9,12],3);
    }
    p.ball(blue,0,9,12,17,17,8);
  });
  let tail=sail;
  for(let i=0;i<4;i++) {
    const knot=r.joint(tail,'ribbon',0,i?-49:-126);
    r.dress(knot,p=>{
      p.beam(bone,[0,0,0],[0,-50,0],3);
      if(HI) {   // ふくらんだ蝶結び
        const c=i%2?accent:gold; for(const s of sides) { const at=(u,v)=>[s*24*u,-34+v*12*sin(PI*Math.min(1,.12+.78*u))**.8,4.5*sin(PI*u)*(1-v*v)+1.5*v*u*s]; for(let a=0;a<8;a++) for(let b=0;b<5;b++) p.sheet(shade(c,.9+.05*b),at(a/8,b/2.5-1),at((a+1)/8,b/2.5-1),at((a+1)/8,(b+1)/2.5-1),at(a/8,(b+1)/2.5-1)); }
        Sea.orb(p,shade(c,.8),0,-34,0,3.4,4,3.4,12,8);
      } else for(const s of sides) p.sheet(i%2?accent:gold,[0,-34,0],[23*s,-21,0],[23*s,-47,0]);
    });
    r.motions.push(t=>knot.rotation.set(.21*sin(5*t-i),0,.47*sin(6*t-i*1.24)));
    tail=knot;
  }
  r.prop('spring flowers',p=>{
    for (let i=0; i<7; i++) {
      const x = sin(i*4)*124, z = 92*cos(i*2);
      if(HI) {   // しなった茎、筋のある葉、五弁の花
        for(let k=0;k<3;k++) { const a=i*1.3+k*2.1, X=x+9*sin(a), Z=z+9*cos(a), H=17+5*k, tip=[X+4*sin(a),H,Z+4*cos(a)], c=k===1?gold:i%2?pink:white;
          rope(p,green,[[x,0,z],[x+(X-x)*.6,H*.5,z+(Z-z)*.6],[tip[0],H-1,tip[2]]],t=>1.3-.4*t,6); Sea.blossom(p,c,tip,[.3*sin(a),.9,.3*cos(a)],9.5-k,k===1?0xc8641e:gold); }
        for(let k=0;k<4;k++) { const a=i+k*tau/4, m=(t,e)=>[x+sin(a)*16*t+e*2.6*sin(PI*t)*cos(a),9*sin(PI*t*.75),z+cos(a)*16*t-e*2.6*sin(PI*t)*sin(a)]; for(let j=0;j<6;j++) for(const e of sides) p.sheet(shade(green,e>0?1.1:.9),m(j/6,0),m((j+1)/6,0),m((j+1)/6,e),m(j/6,e)); }
        continue;
      }
      p.beam(green,[x,1,z],[x+4,20,z],3);
      leaf(p,green,x,5,z,12,i);
      for (let j=0; j<5; j++) {
        const a = j*tau/5;
        p.gem(i%2 ? pink : white,x+4+8*sin(a),20,z+8*cos(a),8,6,8);
      }
      p.gem(gold,x+4,22,z,7);
    }
  });
  a.act(t=>{
    const u=t*11, beat=sin(u), tug=sin(4*t);
    step(a,u,32,25);
    a.base.position.y=6*beat*beat;
    a.body.position.y=65-7*beat*beat;
    a.body.rotation.set(.1+.06*tug,.35-.13*beat,-.09);
    a.head.rotation.set(-.68+.09*tug,1.14+.28*sin(1.8*t),-.21,'YXZ');
    scarfEnd.rotation.x=.24*cos(u);
    a.left.position.set(-30,12-9*beat,9-37*beat);
    // The string starts in the fist, independent of the shoulder's counter-swing.
    string.position.set(62,136-19*tug,20+17*tug);
    a.grip(a.right,string.position.x,string.position.y,string.position.z);
    string.rotation.set(-.35+.09*cos(2.6*t),.86,-.15-.32*sin(1.8*t),'YXZ');
    sail.rotation.set(-.18,.41*sin(2.3*t),.34*cos(t*2.5));
  });
}

// Summer
function splash(r,v) {
  r.prop('cedar tub',p=>{
    // Tapered staves, two hoops, and an inset blue surface.
    const bottom = ring(0,0,0,72,72,14), rim = ring(0,50,0,86,86,14);
    const inside = ring(0,50,0,76,76,14);
    for (let i=0; i<rim.length; i++) {
      const j = (i+1)%rim.length;
      p.face(i%2 ? straw : wood,bottom[i],bottom[j],rim[j],rim[i]);
      p.face(bone,rim[i],rim[j],inside[j],inside[i]);
    }
    for (const y of [9,37]) p.profile(oak,0,0,14,[[y,74+y*.28],[y+6,76+y*.28]],false);
    wet(p,0,46.5,0,77.5,{deep:0x1787bd,light:0x5cc7e8,amp:1.6});
    for(let i=0;i<3;i++) {   /* こぼれた水たまり。大小が重なり、縁が薄く光る */
      const a=i*tau/3+.8, X=117*sin(a), Z=117*cos(a);
      for(const [dx,dz,r] of [[0,0,25],[22,7,13],[-20,-6,11],[31,-9,5]]) wet(p,X+dx,.8+r*.02,Z+dz*.8,r,{deep:0x4f9fbe,light:0x86cfe4,n:20,amp:.5});
    }
  });
  for(let i=0;i<3;i++) {
    const yaw=i*tau/3, x=sin(yaw), z=cos(yaw);
    const a=person(r,'bather',-104*x,-104*z,yaw,v+i,{child:true,style:['bun','bob',''][i],free:'LR'});
    r.dress(a.head,p=>p.profile(white,0,-1,7,[[15,16,17],[20,16,17]],false));
    const spray=r.prop('spray'+i,p=>{
      for(let j=0;j<8;j++) {
        const c=[sky,water,white][j%3], x=28*sin(4*j), y=j*6-20, z=26*cos(5*j);
        if(HI) { Sea.drop(p,c,x,y,z,9+j%4); for(let k=0;k<3;k++) Sea.drop(p,c,x+22*sin(j*3+k*2),y+14*cos(j+k*2),z+22*cos(j*2+k*3),3.5+k); }
        else p.gem(c,x,y,z,7+j%4,12,8);
      }
    },r.root,dew);
    a.act(t=>{
      const u=(t*.59+i/3)%1, fling=gesture(u,.03,.27,.34,.81);
      const flinch=gesture(u,.4,.48,.55,.68);
      a.body.position.y=52+14*fling;
      a.body.rotation.set(.5-.68*fling-.28*flinch,.31*fling,.13*flinch);
      a.head.rotation.set(-.24+.18*fling,.39-.8*flinch,-.21*flinch);
      const y=67+87*fling, depth=62+4*sin(PI*fling)-27*fling;
      a.grip(a.left,-12+10*fling,y,depth);
      a.grip(a.right,12+27*fling,y,depth-7*fling);
      const f=Math.min(1,((u+.89)%1)/.65), d=112*f-53, side=86*f+5;
      spray.position.set(x*d+side*z,65+403*f*(1-f)+12*f,z*d-side*x);
      spray.rotation.y=yaw+3*f;
      spray.scale.setScalar(Math.min(1,.1+3*f,6*(1-f)));
      spray.visible=f<1;
    });
  }
}

function wedge(p,x,y,z) {
  p.profile([0x22824b,bone,0xff4248],x,z,4,
    [[y-3,20,9],[y+1,29,10],[y+4,28,10],[y+24,1,8]]);
  for(const s of sides) for(const k of sides)
    p.gem(ink,x+s*6,y+10,z+k*6.8,1.6,2.5,1.3);
}

function melon(r,v) {
  r.prop('melon stall',p=>{
    const stripe = [teal,blue,red][v];
    for (const s of sides) {
      p.box(wood,151*s,96,-77,13,192,13);
      p.box(oak,151*s,191,-67,11,10,144,.19);
    }
    p.box(oak,0,190,-76,322,11,12);
    if(HI) awning(p,-168,168,7,i=>i%2 ? white:stripe,[213,-139],[186,10],3);
    else for (let i=-3; i<=3; i++) {
      const color = i%2 ? stripe : white, x = i*48;
      p.box(color,x,198,-65,48,7,151,.19);
      p.profile(color,x,9,4,[[160,18,5],[168,34,5],[185,34,5]]);
    }
    p.box(0xe9bc71,0,2,12,270,4,166);
    p.box(wood,0,10,58,150,11,71);
    p.box(bone,0,16,58,150,4,71);
    // A striped half melon, cut side up, with seeds on the exposed flesh.
    const base = ring(-20,18,57,20,20,12), mid = ring(-20,32,57,35,35,12);
    const rim = ring(-20,54,57,40,40,12);
    for (let i=0; i<12; i++) {
      const color = i%2 ? green : 0x147645, j = (i+1)%12;
      p.face(color,base[i],base[j],mid[j],mid[i]);
      p.face(color,mid[i],mid[j],rim[j],rim[i]);
    }
    p.profile(bone,-20,57,12,[[52,40],[55,40]]);
    p.profile(red,-20,57,12,[[55,36],[56,36]]);
    for (let i=0; i<8; i++) {
      const a = i*PI/4, x = -20+22*sin(a), z = 57+22*cos(a);
      p.face(ink,[x-2,57,z-3],[x-2,57,z+3],[x+2,57,z+3],[x+2,57,z-3]);
    }
    wedge(p,44,22,64);
  });
  for(const s of sides) {
    const a=person(r,'picnicker',s*74,-15,-s*.49,v+(s+1)/2,{sit:true,y:4,style:s>0?'bun':''});
    const bite=s<0?a.left:a.right;
    r.dress(bite,p=>wedge(p,0,5,2));
    if(s>0) {
      r.dress(a.left,p=>{
        p.beam(wood,[0,-9,0],[0,35,0],3);
        p.barrel(white,0,49,10,[[-2,30,32],[2,30,32]]);
        p.barrel(red,0,54,8,[[2,13],[3,13]],'end');
        if(HI) fanRibs(p,49,31);
        else for(let j=-2;j<=2;j++) p.face(straw,[0,18,2.5],[2+j*11,41,2.5],[-2+j*11,41,2.5]);
      });
    } else {
      r.dress(a.right,p=>{
        p.beam(oak,[0,0,-12],[0,0,16],5);
        p.barrel([iron,silver],0,-5,4,[[13,3,10],[52,3,10],[62,0,0,6]]);
      });
    }
    a.act(t=>{
      const eat=smooth(.3+.82*sin(2.3*t+s));
      a.body.rotation.x=.09+.11*eat;
      a.head.rotation.set(.35-.22*eat,-s*.33*(1-eat),.08*eat);
      bite.position.set(s*(32-27*eat),12+23*eat,38-15*eat);
      bite.rotation.x=-.22*eat;
      if(s>0) {
        a.left.position.set(-41,22+4*cos(8*t),39);
        a.left.rotation.set(.18+.49*sin(8*t),-.36,.12);
      } else {
        const lift=Math.max(0,sin(4.6*t));
        a.grip(a.right,21,52+13*lift,38);
        a.right.rotation.set(-.14-.48*lift,-.19,0,'YXZ');
      }
    });
  }
}

// Autumn
// A tied sheaf with a flared base and individual ears of grain.
function sheaf(p) {
  if(HI) return Sea.sheaf(p);
  p.profile(straw,0,0,5,[[0,31],[36,18],[80,29]]);
  p.profile(oak,0,0,4,[[31,25],[42,25]],false);
  for (let i=0; i<5; i++) {
    const a = i*tau/5, x = sin(a), z = cos(a);
    p.beam(i%2 ? gold : bone,[18*x,66,18*z],[32*x,105+i%3*7,32*z],14,0,3);
  }
}

function harvest(r,v) {
  const stack=r.joint(r.origin,'stack',-99,0,-100);
  stack.rotation.y=.83;
  for(let i=0;i<5;i++) {
    const bundle=r.joint(stack,'grain',i<3?60*(i-1):60*(i-3.5),i<3?34:83,-52);
    bundle.rotation.x=PI/2;
    r.dress(bundle,sheaf);
  }
  r.prop('basket and pumpkins',p=>{
    if(HI) {
      Sea.basket(p,-153,19,29,41,44);
      p.profile(oak,-153,19,7,[[30,34],[36,36]]);
      for(let i=0;i<9;i++) Sea.orb(p,[0xc8402c,0xd8a83a,0x7a9a3c][i%3],-153+22*sin(i*2.4)*Math.sqrt(i/9),42+i%2*5,19+22*cos(i*2.4)*Math.sqrt(i/9),10,9.4,10);
      for(const [x,z,q] of [[-125,99,36],[-63,111,29],[-79,59,23]]) Sea.pumpkin(p,x,z,q,x);
      return;
    }
    p.profile(wood,-153,19,7,[[0,29],[44,41]]);
    p.profile(straw,-153,19,7,[[36,41],[46,43]]);
    p.profile(oak,-153,19,7,[[46,36],[47,36]]);
    for (const s of sides) p.beam(wood,[-153+s*36,41,19],[-153+s*21,81,19],5);
    p.beam(wood,[-174,81,19],[-132,81,19],5);
    for (const [x,z,r] of [[-125,99,36],[-63,111,29],[-79,59,23]]) {
      const base = ring(x,1,z,r*.62,r*.62,8), belly = ring(x,r*.72,z,r,r,8);
      const top = ring(x,r*1.42,z,r*.62,r*.62,8);
      for (let i=0; i<8; i++) {
        const color = i%2 ? orange : 0xff9220, j = (i+1)%8;
        p.face(color,base[i],base[j],belly[j],belly[i]);
        p.face(color,belly[i],belly[j],top[j],top[i]);
        p.face(color,top[i],top[j],[x,r*1.29,z]);
      }
      p.beam(0x597232,[x,1.28*r,z],[x-4,1.42*r+11,z],6,4,5);
      leaf(p,green,x+11,r*1.46,z,16,.4);
    }
  });
  const a=person(r,'reaper',118,30,-.53,v,{style:'straw',free:'R'});
  const blade=r.joint(a.base,'sickle');
  r.dress(blade,p=>{
    p.beam(oak,[0,0,-14],[0,0,43],5,4,5);
    // Silver crescent in the plane of the sweep.
    for (let i=0; i<7; i++) {
      const a = i*.43, b = a+.43;
      const point = (u,r) => [30-r*cos(u),0,40+r*sin(u)];
      p.sheet(silver,point(a,36),point(a,22+i*1.7),point(b,23.7+i*1.7),point(b,36));
    }
  });
  a.act(t=>{
    const u=3.7*t, sweep=sin(u), cut=.5+.5*cos(u);
    a.body.position.y=74-16*cut;
    a.body.rotation.set(.26+.52*cut,.46*sweep,-.12,'YXZ');
    a.head.rotation.set(.27-.13*cut,.22*sweep,.06);
    blade.position.set(-24+34*sweep,82-36*cut,45+14*cut);
    blade.rotation.set(.1+.1*cut,.57*sweep,0,'YXZ');
    a.grip(a.left,blade.position.x,blade.position.y,blade.position.z);
    a.right.position.set(32,8+13*cut,26+25*cut);
  });
  for(let i=0;i<6;i++) {
    const stalk=r.joint(r.origin,'wheat',5+20*i,0,132+12*sin(5*i));
    r.dress(stalk,p=>{
      if(HI) return Sea.wheat(p,i);
      p.beam(straw,[0,0,0],[-6,53,0],4,3,3);
      p.beam(gold,[-6,49,0],[-11,82+i%3*6,0],10,0,3);
    });
    r.motions.push(t=>{
      const fall=gesture((3.7*t+tau+1.28-.39*i)%tau,.12,.52,2.43,4.39);
      stalk.rotation.set(.05*sin(4*t+i),0,-1.12*fall);
      stalk.position.y=.6+3.4*fall;
    });
  }
  const b=person(r,'carrier',69,-111,-.46,v+1,{style:'bun'});
  const load=r.joint(b.body,'sheaf',-51,31,42);
  load.rotation.set(PI/2,PI/2,0,'YXZ');
  r.dress(load,sheaf);
  b.left.position.set(-31,10,49);
  b.right.position.set(31,10,49);
  b.act(t=>{
    step(b,7*t,24,14);
    b.body.position.y=74-4*sin(7*t)**2;
    b.body.rotation.set(-.11,.1*sin(7*t),.08*cos(7*t));
    b.head.rotation.set(.2,-.4+.25*sin(2*t),0);
  });
}

function leafpile(r,v) {
  const autumn = [gold,orange,0xd33c21,0xff9d1b,0xb84b22];
  r.prop('fallen leaves',p=>{
    if(HI) return Sea.leafheap(p,autumn);
    const edge = ring(0,0,37,120,96,12), ridge = ring(6,48,37,67,48,12);
    for (let i=0; i<12; i++) {
      const j = (i+1)%12;
      p.face(autumn[i%5],edge[i],edge[j],ridge[i]);
      p.face(autumn[(i+3)%5],edge[j],ridge[j],ridge[i]);
      p.face(autumn[(i+1)%5],ridge[i],ridge[j],[0,72,37]);
    }
    for (let i=0; i<75; i++) {
      const a = i*2.4, r = Math.sqrt(i/75);
      const y = Math.max(2,73-51*r-77*Math.max(0,r-.42));
      leaf(p,autumn[i%5],150*r*sin(a),y,37+115*r*cos(a),15+i%9,a+.9);
    }
  });
  const a=person(r,'sweeper',-40,-119,.26,v,{style:'bun',elbow:2.6});
  const broom=r.joint(a.base,'broom',0,95,0);
  r.dress(broom,p=>{
    p.beam(oak,[0,38,6],[0,-70,87],5);
    for(let i=-2;i<=2;i++) p.beam(i%2?straw:gold,[i*4,-63,81],[i*13,-91,104],7,9);
    p.box(red,0,-68,86,32,8,15,-.75);
  });
  a.act(t=>{
    const sweep=.81*sin(3.6*t), lift=Math.max(0,-cos(3.6*t));
    a.body.position.y=70+5*lift;
    a.body.rotation.set(.31-.12*lift,.63*sweep,.06,'YXZ');
    a.head.rotation.set(.33,.4*sweep,0);
    broom.rotation.y=sweep;
    broom.position.y=98+13*lift;
    a.grip(a.right,22*sin(sweep),broom.position.y+17,22*cos(sweep));
    a.grip(a.left,49*sin(sweep),broom.position.y-19,49*cos(sweep));
  });
  for(const s of sides) {
    const kid=person(r,'diver',s*159,27+s*34,-s*1.4,v+(s>0?1:2),{child:true,style:s>0?'bob':'',free:'LR'});
    const phase=t=>(t*.38+(s>0?.5:0))%1;
    kid.act(t=>{
      const u=phase(t), flight=Math.min(1,u/.34), air=4*flight*(1-flight);
      const dive=smooth(flight)-smooth((u-.56)/.35);
      const bend=gesture(u,.85,.92,.94,1);
      kid.base.position.set(s*(159-71*dive),36*dive+93*air,27+s*34);
      kid.base.rotation.x=1.38*dive;
      kid.body.position.y=67-18*bend-9*air;
      kid.body.rotation.x=.32*bend;
      kid.head.rotation.set(-.42*dive+.21*bend,-s*.14,0);
      kid.left.position.set(-48,14+77*dive,32);
      kid.right.position.set(48,14+77*dive,32);
      kid.feet[0].position.set(-13,10+23*air,7-24*air);
      kid.feet[1].position.set(13,10+13*air,-7-16*air);
    });
    for(let j=0;j<2;j++) {
      const burst=r.prop('flying leaves'+s+j,p=>{
        for(let i=0;i<9;i++) leaf(p,autumn[(i+j)%5],56*sin(i*2.4),i*6-20,50*cos(i*2.4),14,i);
      });
      r.motions.push(t=>{
        const u=Math.min(1,((phase(t)+.69-j*.052)%1)/.43);
        burst.position.set(s*(20+65*u),54+4*u*(1-u)*(126-41*j),37+s*30);
        burst.rotation.set(2*u,5*u*s,j+3*u);
        burst.scale.setScalar(Math.min(1,.25+4*u,4*(1-u)));
        burst.visible=u<1;
      });
    }
  }
}

// Winter
function snowman(r,v) {
  r.prop('snowman',p=>{
    if(HI) {   // 踏み固めた雪の土手：ふちは不ぞろいに薄く、かげは青く
      const h=p.hard, n=72, at=(k,y)=>Array.from({length:n},(_,i)=>{ const a=tau*i/n, w=k*(1+.07*sin(a*3+1)+.045*sin(a*7+k*3)+.02*sin(a*13)); return [105*w*sin(a),y*(1+.25*sin(a*5+k*6)),-20+86*w*cos(a)]; });
      p.hard=true; p.loft([shade(ice,1.02),0xcfe6f2,0xe4f1f7,snow,snow,snow],[at(1.02,0),at(1,1.6),at(.95,4),at(.86,6.4),at(.72,8),at(.56,11),at(.4,16)],false); p.hard=h;
    } else p.ball(ice,0,5,-20,105,5,86,10);
    p.ball(snow,0,54,-25,65,54,60,10);
    p.ball(snow,0,139,-25,48,46,46,10);
    if(HI) {   // 首に二重に巻いた毛糸のえり巻き
      const h0=p.hard; p.hard=true;
      for(let k=0;k<3;k++) rope(p,(i,j)=>shade(red,.86+.14*((i+j)%2)),Array.from({length:51},(_,i)=>{ const a=(i-1)/48*tau; return [47*sin(a),94+k*5+sin(a*3+k),-25+47*cos(a)]; }),5,9);
      for(const s of sides) drape(p,shade(red,s>0?1:.9),t=>{ const y=93-(44+s*6)*t, x=20+s*6+(8+s*5)*t; return [x,y,-21+60*Math.sqrt(Math.max(.05,1-((y-54)/54)**2-(x/65)**2))]; },[7,10],1,16);
      p.hard=h0;
    } else {
    p.profile(red,0,-25,10,[[92,46],[107,47]]);
    p.box(red,25,80,19,20,56,11,.35,0,.31);
    p.box(white,32,59,26,21,6,12,.35,0,.31);
    }
    for (const s of sides) {
      p.ball(ink,s*16,147,16,6,6,5,5);
      p.beam(oak,[s*45,69,-25],[s*103,113,-25],5,4);
      p.beam(oak,[s*86,100,-25],[s*88,122,-25],4,3);
    }
    p.beam(orange,[0,133,15],[8,131,59],10,0,7);
    for (let i=-2; i<=2; i++) p.gem(ink,i*7,117+i*i,13,3.5);
    for (const y of [42,69]) p.ball(ink,0,y,31,6,6,5,5);
    p.profile([[blue,teal,plum][v],iron,[blue,teal,plum][v],white,[blue,teal,plum][v]],
      0,-25,9,[[171,38],[177,38],[178,32],[203,28],[208,27],[213,25]]);
  });
  const cheer=winter(r,'hooray',118,36,-1.15,v);
  cheer.act(t=>{
    const J=hop(cheer,t,v+1);
    cheer.head.rotation.set(-.3-.12*J.air-cheer.body.rotation.x*.7,.14*sin(1.7*t),.05);
    swingArm(cheer,0,J); swingArm(cheer,1,J);
  });
  const frame=r.joint(r.origin,'rolling',-128,0,67);
  frame.rotation.y=1.25;
  const a=person(r,'pusher',0,0,0,v+1,{parent:frame,child:true,style:'wool',trim:dyes[v+1]});
  scarf(r,a,[teal,red,blue][v]);
  const ball=r.joint(frame,'snowball',0,33.5,65);
  r.dress(ball,p=>{
    p.ball(snow,0,0,0,33,33,33,9);
    if(HI) { Sea.orb(p,(i,k)=>(i*7+k*3)%5?snow:0xeaf2fa,0,0,0,34.5,34.5,34.5,44,26,(a,v)=>.965+.02*sin(3*a+4*v)+.016*sin(7*a-5*v+1)*cos(v)+.012*sin(13*a+9*v)*cos(v)); return; }
    for(let i=0;i<5;i++) p.gem(ice,11*sin(i*4),27*sin(i*1.26),27*cos(i*1.26),6);
  });
  a.act(t=>{
    const roll=33*sin(2.1*t);
    frame.position.set(-128+sin(1.25)*roll,0,67+cos(1.25)*roll);
    ball.rotation.x=roll/33;
    step(a,roll/12,16,10,Math.abs(cos(2.1*t)));
    a.body.position.y=61+3*cos(roll/6);
    a.body.rotation.x=.53+.09*cos(2.1*t);
    a.head.rotation.set(.25,.1*sin(3*t),0);
    a.grip(a.left,-19,62,55);
    a.grip(a.right,19,62,55);
  });
}

function snowfight(r,v) {
  r.prop('snow forts',p=>{
    if(HI) { for(const s of sides) Sea.snowWall(p,s); return; }
    for(const s of sides) for(let i=-1;i<=1;i++) {
      p.box(ice,94*s,17,i*54,39,34,53);
      p.box(snow,94*s,37,i*54,42,12,54);
      p.gem(snow,95*s,43,i*54,31,10+i*3,38);
    }
  });
  for(let i=0;i<3;i++) {
    const s=i===1?1:-1, z=(i-1)*68;
    const a=winter(r,'thrower',153*s,z,-s*PI/2,v+i);
    const ready=r.joint(a.right,'packed snow');
    r.dress(ready,p=>p.ball(snow,0,0,0,16,16,16,5));
    a.act(t=>{
      const u=(t*.42+i/3)%1, back=gesture(u,0,.19,.21,.32);
      const release=gesture(u,.22,.32,.33,.5), duck=gesture(u,.51,.67,.8,.99);
      a.body.position.set(0,66-31*duck-8*back,-10*duck);
      a.body.rotation.set(.13-.37*back+.28*release+.79*duck,.52*back-.31*release,0,'YXZ');
      a.head.rotation.set(-.24+.32*back+.14*duck,-.45*back+.28*release,0);
      a.left.position.set(-29-14*back,18+22*back,28+21*back);
      a.grip(a.right,28+21*back,90+47*release+48*back-73*duck,29-56*back+26*release-8*duck);
      ready.scale.setScalar(u<.32?1:Math.max(.001,smooth((u-.76)/.06)));
    });
  }
  // Lanes launch a third of a cycle apart. Start at the actual release
  // coordinates in the scaled, quarter-turned child's frame.
  const shot=r.prop('lob',p=>p.ball(snow,0,0,0,12));
  const puff=r.prop('impact',p=>{
    for(let j=0;j<6;j++) p.gem(snow,21*sin(4*j),j*7,24*cos(j),7);
  });
  r.motions.push(t=>{
    const k=((t*.42+.68)%1)*3, i=(3-Math.floor(k))%3, s=i===1?1:-1;
    const u=k%1, launch=(i-1)*68+s*28*.72, target=i===1?-60:0;
    shot.position.set(s*(113.4-193.4*u),98.64-52.64*u+400*u*(1-u),launch+(target-launch)*u);
    const f=Math.min(1,u*1.75), right=(i+1)%3===1;
    puff.visible=f<1;
    puff.position.set(right?-80:80,44+151*f*(1-f),right?-60:0);
    puff.scale.setScalar(Math.min(.3+3*f,3*(1-f)));
  });
}

function warmfire(r,v) {
  r.prop('hearth',p=>{
    if(HI) return Sea.hearth(p);
    for (let i=0; i<9; i++) {
      const a = i*tau/9;
      p.gem(i%2 ? 0x776878 : 0x958884,54*sin(a),10,54*cos(a),24,10,22);
    }
    for (const s of sides) {
      p.beam(oak,[-38,13,s*28],[38,13,-s*28],13,13,6);
      p.beam(wood,[s*26,13,33],[0,44,-19],12,11,6);
    }
  });
  for(let i=0;i<2;i++) {
    const fire=r.prop('flames'+i,p=>{
      for (let j=0; j<5; j++) {
        const a = j*tau/5+i*.6, x = (16+9*i)*sin(a), z = (16+9*i)*cos(a);
        p.loft(i ? 0xffbb1a : 0xff5013,[ring(x,0,z,12,12,5),ring(x,21,z,19,19,5),
          [[x*.52+9,99-36*i+17*cos(j*4),z*.61]]]);
      }
      for (let j=0; j<4; j++) {
        p.gem(i ? bone : gold,23*sin(4*j+i),83+14*j,24*cos(j+i),4,7,4);
      }
    },r.root,light);
    fire.position.y=19;
    if(i===0) flameify(fire); else fire.visible=false;
    r.motions.push(t=>{
      fire.scale.y=.84+.2*sin(10*t+i*PI)+.11*sin(17*t+i);
      fire.rotation.z=.13*sin(6*t+i);
    });
  }
  for(let i=0;i<3;i++) {
    const yaw=(i-1)*1.82;
    const a=winter(r,'warming',-105*sin(yaw),-105*cos(yaw),yaw,v+i,false);
    a.act(t=>{
      const stamp=Math.max(0,sin(6*t+i*2)), rub=smooth(.5+.8*cos(2.7*t+i*2));
      a.body.position.y=71+4*stamp;
      a.body.rotation.set(.32-.22*rub,.09*sin(4*t+i),.06*stamp);
      a.head.rotation.set(.25+.11*cos(t*3),.34*sin(1.7*t+i),0);
      a.feet[1].position.set(13,10+16*stamp,-7+11*stamp);
      const x=23-18*rub, y=17+28*rub, z=49-18*rub, slide=9*rub*sin(13*t+i);
      a.left.position.set(-x,y+slide,z+slide*.38);
      a.right.position.set(x,y-slide,z-slide*.38);
    });
  }
}

const wet=(p,x,y,z,r,o)=>pool((c,q)=>p.face(c,...q),x,y,z,r,o);
// Fire crews. The water reaches beyond the stand of the actors towards +Z.
function brigade(r,v) {
  r.prop('reservoir',p=>{
    p.profile((k,i)=>k===1||k===3?(i%2?straw:wood):[oak,0,oak,0,bone,water][k],20,-309,10,
      [[0,71],[9,73],[36,81],[44,83],[54,86],[54,77],[51,76]],'end');
    wet(p,20,52.5,-309,75);
  });
  const first=-190, pitch=122, x=-42, reach=70;
  const angle=Math.acos(pitch/(2*reach));
  // Alternating pairs meet at the midpoint of each gap. The empty hands
  // retrace the stroke while the bucket advances to the next pair.
  function turn(i,u) {
    return PI-angle-(i===3?PI-angle:PI-2*angle)*gesture(u,0,i===3?.58:1,1,2);
  }
  function dip(i,u) {
    return i===0?1-gesture(u,0,.39,1.61,2):0;
  }
  function cast(u) {
    return gesture(u,.31,.72,.86,1.39);
  }
  function radius(i,u) {
    return reach+9*dip(i,u)+(i===3?6*cast(u):0)-12*sin(PI*u)**2;
  }
  function level(i,u) {
    return 105-54*dip(i,u)+(i===3?28*cast(u):0)+9*sin(PI*u);
  }
  const tip=u=>2.08*smooth((u-.48)/.34);
  for(let i=0;i<4;i++) {
    const stance=i===3?1.05:PI/2;
    const a=person(r,'carrier',x,first+i*pitch,stance,v+i,{crowd:true,trim:bone});
    a.act(t=>{
      const u=(1.6*t+i)%2, crouch=dip(i,u), lift=i===3?cast(u):0;
      const yaw=turn(i,u), lean=.22+.61*crouch+.08*lift;
      const hip=71-22*crouch+5*lift-4*sin(PI*u)**2;
      a.body.position.y=hip;
      a.body.rotation.set(lean,yaw-stance,0,'YXZ');
      a.head.rotation.set(.03-.47*lift,-.32*sin(PI*u),0);
      // Transform the level bucket rim back through the carrier's lean.
      const h=level(i,u)-hip, d=radius(i,u);
      const y=h*cos(lean)+d*sin(lean), z=d*cos(lean)-h*sin(lean);
      a.left.position.set(-26,y,z);
      a.right.position.set(26,y,z);
    });
  }
  for(let j=0;j<2;j++) {
    const bucket=r.prop('bucket',p=>{
      p.profile((k,i)=>k===1?(i%2?straw:wood):[oak,0,oak,bone,water][k],0,0,6,
        [[-27,22],[-21,23],[4,28],[10,29],[12,25],[10,24]]);
      wet(p,0,10.8,0,23.4,{n:18});
    });
    r.motions.push(t=>{
      const k=(1.6*t+2*j)%4, i=Math.floor(k), u=k-i;
      const yaw=turn(i,u), d=radius(i,u);
      bucket.position.set(x+d*sin(yaw),level(i,u),first+i*pitch+d*cos(yaw));
      bucket.rotation.x=i===3?tip(u):0;
      bucket.scale.setScalar(smooth(k/.14)*smooth((4-k)/.17));
    });
  }
  for(let j=0;j<3;j++) {
    const release=.64+.085*j, tilt=tip(release);
    const y=level(3,release)+12*cos(tilt), z=first+3*pitch+radius(3,release)+12*sin(tilt);
    const arc=530-49*j, rise=155-y, run=545-z;
    const burst=r.prop('splash'+j,p=>{
      if(HI) { for(let i=0;i<26;i++) { const k=(i*.618+j*.3)%1, r=2.2+9*(1-k)**2; Sea.drop(p,[sky,water,foam][(i+j)%3],46*sin(i*2.4+j)*k,30*cos(i*1.7+j)*k,34*cos(i*2.4+j)*k,r); } return; }
      for(let i=0;i<4;i++) p.gem([sky,water,foam][(i+j)%3],26*(i-1.5),17*cos(i*4+j),20*sin(3*i+j),14-i,21-i);
      if(j===1) p.gem(sky,0,4,0,22,32);
    },r.root,dew);
    r.motions.push(t=>{
      const u=Math.min(1,((t*1.6+1-release)%2)/1.04);
      burst.position.set(x+25*u*sin(j*4),y+u*(rise+arc*(1-u)),z+run*u);
      burst.rotation.x=Math.atan2(run,rise+arc*(1-2*u));
      burst.scale.setScalar((.48+.95*u)*smooth((1-u)/.18));
      burst.visible=u<1;
    });
  }
  const kid=person(r,'calling',137,35,-.64,v+4,{child:true,crowd:true,free:'LR'});
  kid.act(t=>{
    const wave=sin(10*t);
    kid.body.position.y=62+5*wave;
    kid.body.rotation.z=.14*cos(10*t);
    kid.head.rotation.set(-.41,.34*sin(2*t),0);
    kid.left.position.set(-50,56+41*wave,29);
    kid.right.position.set(50,56+41*wave,29);
  });
}

function pump(r,v) {
  const brass=0xd29238, base=-105, z=base+14, length=176, stance=225;
  const cart=r.prop('pump cart',p=>{
    p.box(red,0,62,0,128,64,178);
    p.box(gold,0,87,0,132,8,182);
    p.box(ink,0,32,0,140,12,187);
    for (const s of sides) {
      for (const z of [-59,59]) {
        p.beam(ink,[s*64,36,z],[s*82,36,z],38,38,8);
        p.beam(brass,[s*82,36,z],[s*87,36,z],24,13,4);
      }
    }
    // Brass pressure chamber and the pivot for the transverse rocker.
    p.profile([brass,gold,brass,bone],0,-49,8,[[94,30],[106,30],[151,24],[161,26],[176,9]]);
    if(HI) pumpTrim(p);
    p.box(brass,0,105,14,33,35,30);
  });
  cart.position.z=base;
  const rocker=r.prop('rocker',p=>{
    p.box(red,0,0,0,length*2,14,16);
    for(const s of sides) p.beam(oak,[s*length,0,-44],[s*length,0,44],8,8,6);
    p.beam(brass,[0,0,-15],[0,0,15],12,12,6);
  });
  rocker.position.set(0,100,z);
  r.motions.push(t=>{ rocker.rotation.z=.245*sin(5.7*t); });
  const helmet=[red,navy,red][v];
  for(const s of sides) {
    const a=person(r,'operator',s*stance,z,-s*PI/2,v+(s+1)/2,
      {style:'helmet',shirt:helmet===red?navy:red,trim:helmet});
    a.act(t=>{
      const tilt=rocker.rotation.z, low=.5-.5*s*sin(5.7*t);
      a.body.position.y=77-22*low;
      a.body.rotation.x=.08+.48*low;
      a.head.rotation.x=.31-.17*low;
      const y=100+s*length*sin(tilt), d=stance-length*cos(tilt);
      a.grip(a.left,-26,y,d);
      a.grip(a.right,26,y,d);
    });
  }
  const a=person(r,'hose crew',0,117,0,v+2,{style:'helmet',shirt:navy,trim:red});
  a.feet[0].position.z=16;
  a.feet[1].position.z=-15;
  a.act(t=>{
    a.body.position.y=67+3*cos(11.4*t);
    a.body.rotation.set(.2+.06*sin(11.4*t),-.13,.05);
    a.head.rotation.set(-.44,.12+.11*sin(3*t),0);
    a.grip(a.left,-13,107,66);
    a.grip(a.right,12,86,36);
  });
  const height=u=>123+u*(33+362*(1-u));
  r.prop('hose and brass nozzle',p=>{
    const hose=[[0,66,-16],[66,14,17],[85,13,98],[45,34,148],[5,85,151]];
    if(HI) {   // 重みでたわむ布ホース：なめらかな曲線、織りの筋、両端の真鍮の継ぎ手
      const path=new THREE.CatmullRomCurve3([[0,66,-16],[34,46,-8],[64,16,14],[88,11,58],[84,11,104],[52,22,142],[20,58,152],[5,85,151]].map(q=>new THREE.Vector3(...q)));
      const at=(u)=>path.getPointAt(u).toArray(), h0=p.hard; p.hard=true;
      rope(p,k=>shade(0x3a3230,k%2?1:.86),Array.from({length:49},(_,i)=>at(i/48)),9.5,16);
      for(const u of [0,.93]) rope(p,brass,[at(u),at(u+.035),at(u+.07)],12,16);
      for(const u of [.012,.055,.945,.985]) rope(p,gold,[at(Math.max(0,u-.006)),at(u+.008)],13.6,16);
      p.hard=h0;
    } else for(let i=1;i<hose.length;i++) p.beam(ink,hose[i-1],hose[i],13,13,6);
    p.beam(brass,[4,85,151],[-8,117,198],17,10,6);
    p.beam(gold,[-8,117,198],[-8,123,207],13,13,5);
    p.beam(sky,[-8,123,207],[-8,height(.18),270],10,7);
  });
  for(let j=0;j<6;j++) {
    const jet=r.prop('jet'+j%2,p=>{
      if(HI) { Sea.drop(p,j%2?sky:water,0,0,0,17); for(let k=0;k<9;k++) Sea.drop(p,[foam,sky,water][k%3],13*sin(k*2.4),24*cos(k*1.7),12*cos(k*2.4),3+k%4); return; }
      p.gem(j%2?sky:water,0,0,0,11,26);
      p.gem(foam,9,18,-6,6,11);
      p.gem(sky,-12,-17,7,6,9);
    },r.root,dew);
    r.motions.push(t=>{
      const u=(t*1.68+j/6)%1;
      jet.position.set(-8+14*u*sin(9*t+j),height(u),207+350*u);
      jet.rotation.x=Math.atan2(350,395-724*u);
      jet.scale.setScalar(smooth(u/.12)*smooth((1-u)/.12));
    });
  }
}

function gawk(r,v) {
  for(const s of sides) {
    const i=s<0?v:v+2;
    const a=person(r,'watcher',s*86,s*16,-s*.29,i,{style:s>0?'bun':'',free:s<0?'L':'LR'});
    scarf(r,a,[gold,teal,red,bone,blue][i]);
    r.dress(a.head,p=>figSmile(p,0.62,1.25) || p.diamond(ink,0,5,13,6,6));
    if(s<0) r.dress(a.right,p=>p.beam(a.skin,[0,3,1],[0,4,18],3,2,5));
    a.act(t=>{
      a.body.position.y=74+3*cos(3*t+s);
      a.body.rotation.set(-.13+.07*cos(3*t+s),.12*sin(2*t+s),0);
      a.head.rotation.set(-.36+.12*sin(3*t+s),.22*cos(2*t+s),0);
      if(s<0) {
        const point=.52-.22*cos(4*t)-.08*sin(8*t);
        a.right.position.set(16+13*sin(2*t),46+61*sin(point),61*cos(point));
        a.right.rotation.set(-point,-.15+.21*sin(2*t),0);
        a.left.position.set(-26,8,19);
      } else {
        const gasp=smooth(.5+.8*cos(3.8*t));
        const y=36+31*gasp+1.5*sin(15*t), z=35-16*gasp;
        a.left.position.set(-8,y,z);
        a.right.position.set(8,y,z);
      }
    });
  }
  const kid=person(r,'hop',0,83,.05,v+1,{child:true,shirt:[plum,gold,teal][v],free:'LR'});
  scarf(r,kid,red);
  kid.act(t=>{
    const J=hop(kid,t,v+5,.22);
    kid.head.rotation.set(-.4-kid.body.rotation.x*.7,.2*sin(1.9*t),0);
    swingArm(kid,0,J); swingArm(kid,1,J);
  });
}

// Roadside spectators
function spectator(r,name,x,z,yaw,i,options) {
  const a=person(r,name,x,z,yaw,i,{shirt:[teal,red,blue,plum,gold][i],...options});
  scarf(r,a,[gold,bone,red,gold,teal][i]);
  r.dress(a.head,p=>{
    if(!figSmile(p)) { p.face(ink,[-4,7,13],[0,3,12],[4,7,13]); p.diamond(pink,0,5,13.2,4,2); }
  });
  return a;
}

function wave(a,t) {
  const w=sin(8*t);
  a.right.position.set(48+19*w,92+5*cos(8*t),18);
  a.right.rotation.z=-.91*w;
}

function cheerPair(r,v) {
  const a=spectator(r,'clapper',-49,-22,.13,v,{free:'LR'});
  a.act(t=>{
    const beat=cos(13*t), spread=5+36*smooth(.42-.58*beat);
    a.body.position.y=73+4*beat;
    a.body.rotation.set(-.09,.1*sin(4*t),.05*sin(6.5*t));
    a.head.rotation.set(-.24+.09*beat,.31*sin(1.7*t),0);
    a.left.position.set(-spread,87+5*beat,36);
    a.right.position.set(spread,87+5*beat,36);
  });
  const b=spectator(r,'waver',47,22,-.14,v+2,{style:'bun',free:'LR'});
  b.act(t=>{
    b.body.position.y=73+4*sin(9*t);
    b.body.rotation.set(-.05,.12*cos(4*t),-.12*sin(8*t));
    b.head.rotation.set(-.31,.33*sin(1.7*t+.41),.09);
    b.left.position.set(-18,30,29);
    wave(b,t);
  });
}

// Fold the pennant along its stripe. Wind both sides for views across the road.
function flag(p,s,color) {
  p.beam(wood,[0,-12,0],[0,43,0],4);
  p.box(gold,0,44,0,8,8,8);
  if(HI) {   // 風をはらんで先細りになる小旗
    const main = color===red ? gold : red, h0=p.hard, at=(i,j) => { const u=i/16, e=j/6-.5; return [s*(1+45*u),26+30*e*(1-.93*u)-2.5*sin(u*2.6),4.6*u*sin(u*7+e*1.4)]; };
    p.hard=true;
    for(let i=0;i<16;i++) for(let j=0;j<6;j++) {
      const q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)], k=shade(i<4 ? main:color,1+.13*cos(i/16*7));
      p.face(k,...q); p.face(k,...q.reverse());
    }
    p.hard=h0;
    return;
  }
  const a = [0,42,0], b = [0,10,0], c = [s*10,14,6], d = [s*10,38,6];
  const tip = [s*44,26,-3], stripe = color===red ? gold : red;
  p.face(stripe,a,b,c,d);
  p.face(stripe,d,c,b,a);
  p.face(color,d,c,tip);
  p.face(color,tip,c,d);
}

function cheerFamily(r,v) {
  const a=spectator(r,'parent',0,0,0,v,{free:'LR'});
  a.head.position.z=9;
  // Mount the rider in the shoulder frame. The parent's supporting palm
  // and the child's left boot then share every sway and turn.
  const b=spectator(r,'rider',0,-17,0,v+2,{child:true,parent:a.body,y:47,sit:true,free:'R'});
  b.feet[0].position.set(-39,-21,34);
  b.feet[1].position.set(39,-21,34);
  a.left.position.set(-33,30,11);
  a.act(t=>{
    a.body.position.y=73+2*sin(8*t);
    a.body.rotation.set(.07,.17*sin(4*t),.035*sin(7*t));
    a.head.rotation.set(-.18,.3*sin(1.6*t),0);
    wave(a,t);
  });
  r.dress(b.left,p=>flag(p,-1,v===1?gold:red));
  b.act(t=>{
    const w=sin(7*t+.6);
    b.body.rotation.set(.13+.06*cos(8*t),.08*w,.09*sin(7*t));
    b.head.rotation.set(-.35,.33*sin(1.6*t+.2),-.14*w);
    b.right.position.set(34,14,39);
    b.left.position.set(-74,56+24*w,21);
    b.left.rotation.set(-.19,.26*cos(7*t),.22+.33*w);
  });
}

function cheerKids(r,v) {
  for(const s of sides) {
    const a=spectator(r,'jumper',s*46,s*15,-s*.1,s<0?v:v+2,{child:true,style:s>0?'bun':'',free:s<0?'R':'L'});
    const hand=s<0?a.left:a.right, free=s<0?a.right:a.left;
    if(s<0) {
      r.dress(hand,p=>p.beam(wood,[0,-12,0],[0,41,0],4));
      const spinner=r.joint(hand,'spinner',0,41,6);
      r.dress(spinner,wheel=>{
        for (let i=0; i<4; i++) {
          const a = i*PI/2;
          const point = (x,y,z) => [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z];
          const hub = [0,0,0], fold = point(-8,21,7), edge = point(16,28,0);
          const corner = point(15,10,-4), color = [red,gold,teal,blue][i];
          wheel.face(color,hub,corner,edge);
          wheel.face(color,edge,corner,hub);
          wheel.face(bone,hub,edge,fold);
          wheel.face(bone,fold,edge,hub);
        }
        wheel.ball(gold,0,0,4,7,7,6);
      });
      r.motions.push(t=>{ spinner.rotation.z=12*t+sin(4*t); });
    } else r.dress(hand,p=>flag(p,s,v===2?gold:red));
    a.act(t=>{
      const J=hop(a,t,v*3+(s<0?0:7),.17);
      a.body.rotation.y=.09*sin(6*t);
      a.head.rotation.set(-.28-a.body.rotation.x,.3*sin(1.4*t),.08*s);
      swingArm(a,s<0?1:0,J);
      const angle=.62+.3*sin(3.1*t+s)-.3*Math.max(0,-J.y)/.15;
      hand.position.set(s*(39+35*cos(angle)),39+43*sin(angle),28);
      hand.rotation.set(-.24+.18*cos(8*t),0,s<0?.18+.31*sin(10*t):.49*sin(10*t+s));
    });
  }
}

// Visits to the memorial
const visitors=[
  {skin:0xffc28c,hair:0x693226,shirt:0x218d89,trim:0xffb339},
  {skin:0xba6948,hair:0x302132,shirt:0xc55548,trim:0xffdb83},
  {skin:0xe89763,hair:0x432536,shirt:0x506eaa,trim:0xff9462},
];

function visitor(r,name,x,z,v,options) {
  const a=person(r,name,x,z,0,v,{...visitors[v],...options});
  scarf(r,a,options.trim??visitors[v].trim);
  if(options.child) r.dress(a.head,p=>{
    const hair=visitors[v].hair;
    if(HI) return cowlick(p,hair);
    p.beam(hair,[2,24,0],[-6,32,-5],5,1);
    p.beam(hair,[2,24,0],[8,30,-2],4,1);
  });
  return a;
}

// Cupped daisies face up even after the stems have been laid down.
function daisies(p) {
  if (HI) return wildflowers(p,[[-15,-5,38,11,white],[13,-7,42,10,0xffda42],[-3,-4,55,12,0xfffdf1],[3,-5,30,7.5,0xf29ab8],[-21,-6,24,6.5,0xb8a2f0]]);
  for (const [x,y,z,r,color] of [[-15,-5,38,11,white],[13,-7,42,10,0xffda42],[-3,-4,55,12,0xfffdf1]]) {
    p.beam(0x559245,[-x*.2,-9.9,-11],[x,y,z],2.3,1.7,3);
    const point = (a,k,h) => [x+r*k*cos(a),y+.36*r*k*sin(a)+h,z-.93*r*k*sin(a)+.39*h];
    for (let i=0; i<5; i++) {
      const a = 2*PI*i/5+x;
      const b = point(a-.36,1,2), d = point(a+.36,1,2);
      p.face(color,[x,y,z],point(a-PI/5,.45,0),b,d);
      p.face(color,[x,y,z],d,point(a+PI/5,.45,0));
      p.face(color,[x,y,z],d,b);
      p.face(0xf29224,point(0,0,4),point(a-PI/5,.35,1),point(a+PI/5,.35,1));
    }
  }
  for (const s of sides) {
    const leaf = [[0,-8,6],[14*s,-8,11],[23*s,-4,25],[9*s,-6,21]];
    if (s>0) leaf.reverse();
    p.face(0x79b53f,...leaf);
    p.face(0x50893e,...leaf.reverse());
  }
}

function visitChild(r,v) {
  const a=visitor(r,'offering',-12,44,v,{child:true});
  a.base.scale.setScalar(.74);
  a.feet[0].position.set(-16,10,6);
  a.feet[1].position.set(16,10,2);
  const blooms=r.joint(a.base,'wildflowers');
  r.dress(blooms,daisies);
  a.act(t=>{
    const u=t%11, place=gesture(u,.4,2.8,9.3,11), rest=gesture(u,3.3,5,7.8,9.1);
    const tilt=gesture(u,4.4,5.9,7.3,8.6), reach=place-.91*rest;
    a.body.position.set(0,40-10*reach,-12);
    a.body.rotation.set(.39+.57*reach,.07*reach,0,'YXZ');
    a.head.rotation.set(.22-.2*tilt+.04*sin(2*t),.18-.2*tilt,-.32*tilt+.045*cos(1.7*t));
    a.grip(a.left,-19,41,16+5*reach);
    // Release only once the stems have settled. Return the empty hand to
    // the same point before lifting the bouquet for the next loop.
    blooms.position.set(27,55-43*place,42+28*place);
    blooms.rotation.x=-.55*(1-place);
    a.grip(a.right,27-8*rest,blooms.position.y+29*rest,blooms.position.z-55*rest);
  });
}

function visitElder(r,v) {
  const a=visitor(r,'elder',0,0,v,{hair:0xd8d2c4});
  r.dress(a.head,p=>{
    p.profile([silver,white],0,9,6,[[-14,0,0,4],[0,10,8],[7,10,6]]);
    for(const s of sides) {
      p.patch(white,s*5,14,13.4,8,2);
      p.beam(white,[0,7,14],[s*8,4,13],2.8,1);
    }
  });
  r.prop('walking stick',p=>{
    p.profile([ink,oak,gold,oak],42,47,6,
      [[0,5],[9,5],[71,4,4,-4,-3],[76,5,5,-4,-3],[84,5,5,-5,-3]]);
    p.beam(oak,[39,84,29],[39,84,51],6,6,6);
    p.beam(oak,[39,84,49],[39,77,55],6,5,6);
  });
  a.act(t=>{
    const u=t%10, bow=gesture(u,.9,3.9,6.1,9), heart=gesture(u,0,2.1,7.4,9.9);
    a.body.position.y=73-7*bow;
    a.body.rotation.x=.15+.44*bow+.018*sin(1.8*t);
    a.head.rotation.set(.23+.28*bow+.045*sin(1.8*t)-.15*gesture(u,7.6,8.7,9,10),
      -.085*sin(.9*t),.035*cos(1.2*t));
    a.left.position.set(-33+27*heart,-6+43*heart,15+9*heart);
    a.left.rotation.z=-1.08*heart;
    a.grip(a.right,39,88,42);
  });
}

function visitPair(r,v) {
  const a=visitor(r,'parent',-43,-8,v,{style:'bun'});
  const b=visitor(r,'child',42,9,(v+1)%3,{child:true,trim:visitors[v].trim,skin:a.skin});
  b.base.scale.setScalar(.7);
  r.dress(a.left,p=>{
    p.beam(bone,[0,0,-10],[0,0,-5],7,7,5);
    p.beam(a.skin,[1,3,0],[2,4,19],3,2,5);
  });
  // The joining hands stay in the gap while both people turn to talk.
  a.act(t=>{
    const u=t%9, point=gesture(u,.35,2.3,5.4,7.7), turn=gesture(u,4,5.6,7.2,8.9);
    a.body.position.y=74-4*turn;
    a.body.rotation.set(.12+.12*turn,.29*turn,.02*sin(1.4*t));
    a.head.rotation.set(.27+.066*sin(4.2*t)*turn+.035*sin(1.4*t),
      .19+.87*turn,-.075*turn,'YXZ');
    const angle=1.26-.87*point+.045*sin(2.4*t);
    a.left.position.set(-28+18*point,46-60*sin(angle),60*cos(angle));
    a.left.rotation.set(angle,.08+.25*point+.055*sin(1.8*t),0,'YXZ');
    a.grip(a.right,47,72,25);
  });
  b.act(t=>{
    const look=gesture(t%9,4.7,6,7.6,8.95);
    b.body.position.y=65+2*sin(2.7*t);
    b.body.rotation.set(.09-.19*look,-.31*look,0);
    b.head.rotation.set(.21-.68*look+.05*sin(2.7*t),-.18-1.26*look,.11*sin(1.5*t),'YXZ');
    b.grip(b.left,-46,101,12);
    b.right.position.set(28,6,24);
  });
}
