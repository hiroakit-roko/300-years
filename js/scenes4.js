// Street life in the academic, market and industrial districts.
// As in scenes2.js, +Z faces the action and 1000 model units span a tile.
import * as THREE from 'three';
import { HI as FULL, gather, organic, organicBands, creaseSteps, sole, crafted, detail, roundRings, flameify, roundSec } from './detail.js';
import { bevelBox, rope, shade } from './fine.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff } from './figure.js';
import { bun } from './kit.js';
import { orb } from './season.js';
import { figLoose, digits, flex, aimPalm, Hems } from './soft.js';
import { muffler } from './garb.js';
import { rest, variant } from './replay.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

const span=(eraMin,eraMax,radius,district)=>({eraMin,eraMax,radius,district});
export const DISTRICT_SCENES = {
  open_air_lesson: span(1,3,.24,'know'),
  seminar:         span(4,7,.26,'know'),
  haggling:        span(1,3,.26,'gold'),
  street_cafe:     span(4,7,.28,'gold'),
  smithy:          span(1,3,.27,'craft'),
  factory_shift:   span(4,7,.30,'craft'),
};
const scenes={open_air_lesson:lesson, seminar, haggling, street_cafe:cafe, smithy, factory_shift:factory};

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, blue=0x2465cb, navy=0x233d6c, ice=0x97d8fb;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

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

const dyes=[teal,red,blue,gold,0x944692];
const skins=[skin,0x955335,0xc68154,0xf6c59b,0x894831];
const hairs=[oak,ink,leather,0xae6b32,0x33202a];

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
  lights=[];

  glow(name,draw) {
    const material=light.clone();
    this.lights.push(material);
    return this.prop(name,draw,this.root,material);
  }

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
      this.buffers[name]=p.finish(); rest();
    }
    const mesh=new THREE.Mesh(this.buffers[name],material);
    mesh.name=name;
    mesh.castShadow=material===cloth;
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
    // Enclose the full sweep of limbs and tools, in model space.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,100,0),350);
    this.root.add(mesh);
    const group=new THREE.Group(), {origin,motions,hems}=this;
    group.add(this.root);
    group.addEventListener('removed',()=>{
      skeleton.dispose();
      for(const material of this.lights) material.dispose();
    });
    group.userData.animate=t=>{
      for(let i=0;i<motions.length;i++) motions[i](t);
      hems.move();
      flex(mesh,t,0,.34);
      origin.updateMatrixWorld(true);
      mesh.boundingBox=null; // Box3 can request precise current bounds on demand.
    };
    group.userData.animate(0);
    return group;
  }
}

export function createDistrictScene(id) {
  if(typeof id!=='string'||!Object.hasOwn(scenes,id)) return null;
  const v=variant(3,v=>{ const b=cache.get(id+v); return !b?'':b.whole?'done':'wip'; }), key=id+v;
  if(!cache.has(key)) cache.set(key,Object.create(null));
  const cast=new Cast(cache.get(key));
  scenes[id](cast,v);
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
  }
}

// The crowd uses the same tapered sections, face and landmarks as life2.
// Hand targets are relative to the waist. Feet are relative to the ground.
function person(r,name,x,z,yaw,i,options={}) {
  const {child=false,sit=false,style='',shirt=dyes[i%5],hair=hairs[i%5],
    y=0,parent=r.origin,trim=leather,skin=skins[i%5],gloves=skin,elbow=.78,free=''}=options;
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
    const covered=style==='helmet'||style==='straw';
    face(p,skin,hair,covered);
    if(covered) hat(p,style,trim);
    if(style==='bun') HI ? bun(p,hair,trim===leather?0xb4483b:trim) : p.profile(hair,0,-14,5,[[12,0],[19,9],[26,4]]);
  });
  if(sit) r.dress(base,p=>p.profile(navy,0,HI?2:0,6,HI?[[0,15,11],[6,19,15],[14,17,13]]:[[0,17,13],[7,22,18],[15,20,16]],'start'));
  const solve=[], hands=[], feet=[], thighs=[], open=[], turn=FULL && free ? r.loose++:0;
  for(const s of sides) {
    const thigh=r.joint(base,'hip',s*10,hip), shin=r.joint(base,'knee');
    const foot=r.joint(base,'boot',s*(sit?24:13),10,sit?(child?50:54)-s*5:-s*7);
    const length=child?29:34;
    r.dress(thigh,p=>p.profile(navy,0,0,5,[[-length-4,7,8],[4,10,10]],false));
    r.dress(shin,p=>{ p.profile(navy,0,0,5,[[-length-2,7,8],[3,8,9]],'end'); if(HI) orb(p,navy,0,.4,0,8.5,8.8,9.4,18,12); figCuff(p,navy,-length-1,6.3,1.1); });
    r.dress(foot,p=>{ p.profile(leather,0,0,5,HI?[[-10,10,16,4],[-3,9,13,2],[2.4,7.4,9,-1.2],[3.6,6,7,-1]]:[[-10,10,16,4],[-3,9,13,2],[4,7,8,-2]],HI||'start'); figShoe(p,leather); });
    solve.push(limb(thigh,shin,foot,length,s*.16,sit?1:.18,1));
    thighs.push(thigh);
    feet.push(foot);

    const upper=r.joint(body,'shoulder',25*s,46), lower=r.joint(body,'elbow');
    const hand=r.joint(body,'hand',s*31,-10,12);
    r.dress(upper,p=>p.profile(shirt,0,0,5,[[HI?-33.4:-36,6.2],[-24,7],[-8,8.4],[1,8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]],'end'));
    r.dress(lower,p=>{ p.profile(shirt,0,0,4,
      [[-31,5],[-20,7],[3,5.9]],'end'); figCuff(p,shirt,-31,5.4);  if(HI) orb(p,shirt,0,.2,0,6.5,6.5,6.5,18,11);   /* ひじの丸み */ });
    const limp=FULL && free.includes(s<0?'L':'R');
    if(limp) open.push([hand,lower,s]);
    r.dress(hand,p=>limp?figLoose(p,gloves,s,1,turn+(s>0?2:0)):figHand(p,gloves,s) || p.profile(gloves,0,0,5,[[-8,0],[-1,8,9],[8,0]]));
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

// Academic quarter. The teachers stand side-on to the easel. Aim a fixed
// length pointer in their local frame, solving backwards from the chalk mark.
function pointer(r,a,hand,c,length) {
  const stick=r.joint(a.base,'pointer');
  r.dress(stick,p=>{
    p.beam(c,[0,0,-11],[0,0,length],3.4,2,5);
    p.gem(red,0,0,length,5);
  });
  const forward=new THREE.Vector3(0,0,1), dir=new THREE.Vector3();
  return (x,y,z,dx,dy)=>{
    dir.set(dx,dy,Math.sqrt(length*length-dx*dx-dy*dy));
    stick.position.set(x,y,z).sub(dir);
    stick.quaternion.setFromUnitVectors(forward,dir.normalize());
    a.grip(hand,stick.position.x,stick.position.y,stick.position.z);
  };
}

function easel(p,modern) {
  const frame=modern?steel:wood, edge=modern?iron:oak;
  for(const s of sides) {
    p.box(edge,s*68,95,-9,11,190,13);
    p.beam(frame,[s*68,112,-12],[s*76,3,-72],7);
    p.box(frame,0,132+57*s,0,190,10,14);
    p.box(frame,90*s,132,0,10,106,14);
  }
  p.box(modern?white:0x203d3e,0,132,0,171,105,10);
  p.box(edge,0,73,10,186,6,23);
  for(let i=0;i<3;i++) p.box([white,modern?blue:ice,modern?red:gold][i],-49+i*28,79,13,20,5,6);
}

function lesson(r,v) {
  const board=r.prop('geometry lesson',p=>{
    easel(p,false);
    const a=[-67,100,6], b=[-67,164,6], c=[9,100,6];
    p.beam(white,a,b,3);
    p.beam(white,b,c,3);
    p.beam(white,a,c,3);
    p.patch(gold,-55,106,6,3,14);
    p.patch(gold,-61,112,6,13,3);
    for(let i=0;i<3;i++) {
      p.patch(i===1?gold:bone,46,157-i*24,6,43-7*i,4);
      for(let j=0;j<=i;j++) p.diamond(ice,29+12*j,147-i*24,6,6,6);
    }
  });
  board.position.set(-35,0,-115);
  const teacher=person(r,'teacher',104,-53,-PI/2,v,{shirt:[navy,teal,0x844175][v],hair:silver,trim:gold,free:'R'});
  scarf(r,teacher,bone);
  r.dress(teacher.head,p=>p.profile(white,0,9,6,[[-13,0,0,6],[0,10,8],[7,10,6]]));
  const point=pointer(r,teacher,teacher.left,honey,90);
  teacher.act(t=>{
    const u=t%6, ask=gesture(u,2.5,3.3,5,5.9), trace=gesture(u,.1,1.9,2.5,4);
    teacher.body.rotation.set(.12+.17*trace,.63*ask,.04*cos(3*t),'YXZ');
    teacher.head.rotation.set(.06+.32*ask-.18*trace,-.36+1.1*ask,.08*sin(t*3));
    point(-54+16*ask,100+25*trace+22*ask,130+29*trace-21*ask,-22,22*trace-11+13*ask);
    teacher.right.position.set(41+27*ask,7+39*ask+7*sin(5*t),20+22*ask);
  });
  for(let i=0;i<3;i++) {
    const angle=(i-1)*.68;
    const a=person(r,'pupil',195*sin(angle),192*cos(angle)-64,PI+angle,i+v+1,
      {child:true,sit:true,style:i===1?'bun':'',free:i?'LR':'L'});
    if(i===0) r.dress(a.base,p=>{
      p.box(honey,0,34,35,52,5,38,-.38);
      p.box(iron,0,36,34,46,3,33,-.38);
    });
    if(i===0) r.dress(a.right,p=>p.beam(white,[0,-6,3],[7,8,-4],3));
    a.act(t=>{
      const u=t%6, wave=gesture(u,1.46,2.13,4.1,5.1), nod=sin(4*t+i);
      const write=i===0?1-gesture(u,2.2,2.8,4.6,5.5):0;
      a.body.rotation.set(.05+.19*write+.06*nod,-.13*i,.05*sin(t*2+i));
      a.head.rotation.set(-.46+.85*write+.1*nod,-.32+.49*wave*(i-1),.08*nod);
      a.left.position.set(-24,16,34);
      if(i===1) {
        a.right.position.set(24+wave*(21+13*sin(t*9)),13+88*wave,30-18*wave);
        a.right.rotation.z=-wave*.68*sin(9*t);
      } else if(i===0) {
        a.grip(a.right,7+11*sin(6*t),43+2*nod,30+4*nod);
      } else {
        a.right.position.set(22-17*wave,17+37*wave,30-9*wave);
      }
    });
  }
}

// Inclined orbits with matching coloured planets on the tabletop model.
function seminar(r,v) {
  const board=r.prop('orbital diagram',p=>{
    easel(p,true);
    for(const s of sides) {
      const point=(a,w)=>[w*cos(a),132+(w/67)*(21*sin(a)+s*27*cos(a)),s>0?6:6.5];
      for(let i=0,K=HI?72:20;i<K;i++) {
        const a=i*tau/K, b=(i+1)*tau/K;
        p.face(s>0?blue:red,point(a,72),point(b,72),point(b,62),point(a,62));
      }
      if(HI) { const q=point(s>0?.5:2.6,67); orb(p,s>0?blue:red,q[0],q[1],7,7,7,2.4,20,8); } else p.diamond(s>0?blue:red,s*67,159,7,16,16);
    }
    p.barrel(gold,0,132,10,[[6,13],[8,13]],'end');
  });
  board.position.z=-106;
  const prof=person(r,'professor',-146,-46,PI/2,v,{shirt:navy,trim:iron,hair:silver,free:'L'});
  r.dress(prof.body,p=>{
    p.face(white,[-11,51,14],[0,25,16],[11,51,14]);
    for(const s of sides) p.sheet(red,[0,45,17],[9*s,50,17],[9*s,40,17]);
  });
  const point=pointer(r,prof,prof.right,iron,63);
  prof.act(t=>{
    const u=t%5, rebut=gesture(u,.1,.8,2.2,3), trace=gesture(u,.6,1.7,2.3,3.6);
    prof.body.rotation.set(.1+.22*trace,-.25*(1-rebut),0,'YXZ');
    prof.head.rotation.set(-.18*rebut+.12*sin(6*t),.61*rebut-.21,0);
    point(50-13*(1-rebut),128+31*rebut-26*trace,88+49*trace,21,20*rebut-10*trace);
    prof.left.position.set(-34-25*rebut,13+36*rebut+12*sin(6*t),31);
  });
  const student=person(r,'debater',128,-36,-PI/2,v+1,{style:'bun',shirt:[red,teal,blue][v],free:'R'});
  scarf(r,student,gold);
  r.dress(student.left,p=>p.beam(blue,[0,0,-5],[0,0,23],4,3));
  student.act(t=>{
    const insist=gesture(t%5,2.1,2.75,4.36,4.95), beat=sin(8*t);
    student.body.rotation.set(.06+.27*insist,-.36*insist,.05*beat,'YXZ');
    student.head.rotation.set(-.25*insist+.08*beat,-.28+.5*insist,.14*(1-insist));
    student.grip(student.left,-27-25*insist,85+(49+6*beat)*insist,29+18*insist);
    student.left.quaternion.copy(student.body.quaternion).invert();
    student.left.rotateY(-.49);
    student.left.rotateX(.64-1.37*insist);
    student.right.position.set(38+20*insist,44+18*beat,37);
  });

  const model=r.joint(r.origin,'orrery',-145,0,88);
  r.dress(model,p=>{
    p.profile([oak,honey,oak,wood,honey],0,0,8,[[0,39],[9,39],[16,14],[65,10],[69,54],[77,54]]);
    p.beam(gold,[0,77,0],[0,114,0],5);
    if(HI) { const h0=p.hard; p.hard=true; orb(p,(i,k)=>k%3?gold:0xf8c860,0,110,0,17,17,17,28,18);
      for(let i=0;i<16;i++) { const a=i/16*tau; rope(p,0xe29a30,[[16*sin(a),110,16*cos(a)],[(i%2?26:22)*sin(a),110,(i%2?26:22)*cos(a)]],u=>1.8*(1-u)+.2,6); }
      for(const [q,w] of [[36,.9],[47,.9]]) rope(p,0xb07a28,Array.from({length:49},(_,i)=>[q*sin(i/48*tau),78.3,q*cos(i/48*tau)]),w,5);
      rope(p,0xb07a28,Array.from({length:41},(_,i)=>[54*sin(i/40*tau),77,54*cos(i/40*tau)]),1.6,6); p.hard=h0;
    } else p.profile(gold,0,0,8,[[92,0],[100,15],[113,17],[126,0]]);
  });
  for(const s of sides) {
    const arm=r.joint(model,'planet',0,s>0?86:79);
    r.dress(arm,p=>{
      const d=s>0?36:61;
      p.beam(iron,[0,0,0],[d,0,0],3);
      p.beam(gold,[d,-2,0],[d,21,0],3);
      if(HI) { const h0=p.hard; p.hard=true; const y=28;
        if(s>0) { orb(p,(i,k)=>sin(i*.9+k*1.7)+sin(i*.4-k)>.55?0x5a9a4c:0x2f78c8,d,y,0,11,11,11,26,16); orb(p,0xd9d6cc,d+17,y+4,0,3.4,3.4,3.4,12,8); rope(p,gold,[[d+3,y+6,0],[d+12,y+10,0],[d+17,y+6,0]],.7,5); }
        else { orb(p,(i,k)=>[0xc9824e,0xe0b080,0xb8643a,0xeac79a][k%4],d,y,0,12,11.4,12,26,16); for(const [q,k] of [[17,0xd9b98a],[19.4,0xb08a5c],[21.6,0xe6cfa4]]) rope(p,k,Array.from({length:49},(_,i)=>{ const a=i/48*tau; return [d+q*sin(a),y+q*.28*sin(a),q*cos(a)]; }),1,4); }
        orb(p,gold,0,0,0,5,4,5,14,8); p.hard=h0;
      } else p.profile(s>0?blue:red,d,0,6,[[15,0],[24,11],[33,0]]);
    });
    r.motions.push(t=>{arm.rotation.y=s>0?2.1*t:1.2*t+2;});
  }
  const a=person(r,'book carrier',0,0,0,v+2,{shirt:[teal,gold,0x924380][v]});
  const stack=r.joint(a.base,'textbooks',0,91,41);
  let book=stack;
  for(let i=0;i<5;i++) {
    const b=r.joint(book,'volume',i%2?3:-2,i?13:0);
    r.dress(b,p=>{
      const cover=[navy,red,teal,oak,blue][i];
      p.box(cover,0,6,0,48,13,33);
      p.box(bone,2,6,0,46,8,34);
      p.patch(gold,-18,6,17.5,5,6);
    });
    r.motions.push(t=>{b.rotation.set(.019*cos(7*t-i),.14*sin(3*t-i),.045*sin(7*t-.47*i));});
    book=b;
  }
  a.act(t=>{
    const u=t*1.22, stride=7*u, sway=sin(stride);
    a.base.position.set(47+93*sin(u),0,110+45*cos(u));
    a.base.rotation.y=Math.atan2(93*cos(u),-45*sin(u));
    step(a,stride,18,12);
    a.body.position.y=72+3*cos(2*stride);
    a.body.rotation.set(-.11,.11*sway,.08*sway);
    a.head.rotation.set(.12,-.51+.25*cos(u),-.13*sway);
    stack.position.y=91+4*cos(2*stride-.6);
    stack.rotation.z=.075*sway;
    for(let j=0;j<2;j++) {
      const x=j?21:-21;
      a.grip(j?a.right:a.left,x,stack.position.y-3+x*sin(stack.rotation.z),41);
    }
  });
}
// Market street
function crate(p,x,y,z,c) {
  p.box(c,x,y+24,z,61,47,53);
  for(const s of sides) {
    p.box(oak,x+s*24,y+24,z,7,48,56);
    p.box(honey,x,y+24,z+27*s,56,7,3,0,0,s*.65);
  }
}

function haggling(r,v) {
  const accent=[teal,red,0x944692][v];
  if(!HI) r.prop('spice sacks',p=>{
    for(const [x,z,c] of [[-154,-37,red],[-147,41,gold],[-89,88,0x8aa34c]]) {
      p.profile([honey,bone,bone,oak,bone],x,z,7,
        [[0,27],[12,39],[42,42],[58,31],[63,32],[71,37]],false);
      p.profile(c,x,z,7,[[65,34],[73,30],[88,0,0,3,6]],false);
      for(let i=0;i<4;i++) p.gem(i%2?c:honey,x+15*sin(4*i),79,z+16*cos(4*i),5);
    }
  });
  if(HI) r.prop('open sacks',p=>{   // 口を折り返した麻袋に、粉・豆・葉の山
    p.hard=true;
    const h=(x,y=0)=>{ const s=sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); };
    [[-154,-37,0xb8401f],[-147,41,0xd9971f],[-89,88,0x7f9440]].forEach(([x,z,c],q)=>{
      const N=44, sec=[[0,30],[4,37],[16,41.5],[34,42],[50,37],[60,33],[67,33.5],[72,37],[70,40],[62,39.5],[57,38.5],[56,36]];
      const at=(k,i)=>{ const a=i/N*tau, [y,w]=sec[k], f=1+.03*sin(a*5+q)+.022*sin(a*13+k*.4)*(k>3?1.6:.6); return [x+w*f*sin(a),y+(k&&k<6?1.8*sin(a*3+k+q):0)+(k>5?1.4*sin(a*7+q):0),z+w*f*cos(a)]; };
      for(let k=0;k<sec.length-1;k++) for(let i=0;i<N;i++) p.face(shade(k>6?0xe2cfa2:0xcbb27e,.88+.16*h(i>>1,k+q*9)),at(k,i),at(k,i+1),at(k+1,i+1),at(k+1,i));
      rope(p,0x8a6236,Array.from({length:N+1},(_,i)=>{ const v=at(5,i), a=i/N*tau; return [v[0]-1.2*sin(a),v[1]-4,v[2]-1.2*cos(a)]; }),2,6);
      const top=(a,r)=>66+15*(1-r*r)**.8+1.3*sin(a*3+q)*(1-r);
      for(let k=0;k<9;k++) for(let i=0;i<N;i++) { const f=(i,k)=>{ const a=i/N*tau, r=1-k/9; return [x+32.5*r*sin(a),top(a,r),z+32.5*r*cos(a)]; }; p.face(shade(c,.86+.26*h(i,k+q)),f(i,k),f(i+1,k),f(i+1,k+1),f(i,k+1)); }
      for(let i=0;i<150;i++) { const a=i*2.4, r=.96*Math.sqrt(h(i,q)), y=top(a,r), X=x+32.5*r*sin(a), Z=z+32.5*r*cos(a), k=shade(c,.75+.6*h(i,3));
        if(q===0) rope(p,k,[[X,y,Z],[X+4*sin(i),y+2.4,Z+4*cos(i)],[X+8*sin(i+.4),y+.6,Z+8*cos(i+.4)]],u=>1.9*sin(Math.PI*Math.min(1,u*.8+.2))+.2,5);
        else if(q===1) orb(p,k,X,y+.6,Z,2,1.5,2.4,7,5);
        else { const d=[sin(i),.35,cos(i)], w=[cos(i)*1.7,0,-sin(i)*1.7], A=[X,y,Z], T=A.map((v,j)=>v+d[j]*7), M=A.map((v,j)=>v+d[j]*3.5); for(const g of [[A,M.map((v,j)=>v+w[j]),T,M.map((v,j)=>v-w[j])]]) { p.face(k,...g); p.face(shade(k,.8),...g.slice().reverse()); } } }
      // 木のすくい
      rope(p,honey,[[x+6,83,z+4],[x+16,92,z+12],[x+24,100,z+18]],2.2,8); orb(p,wood,x+2,81,z+1,7,4,8,14,8);
    });
    p.hard=false;
  });
  const seller=person(r,'merchant',-73,-29,PI/2,v,{shirt:accent,trim:gold});
  r.dress(seller.head,p=>p.profile([white,bone,accent],0,0,8,[[15,16],[22,22],[28,20],[34,10]]));
  const balance=r.joint(seller.base,'balance');
  r.dress(balance,p=>{
    p.beam(oak,[-42,0,0],[42,0,0],4);
    p.gem(gold,0,0,0,8,12,8);
    p.beam(gold,[0,0,0],[0,17,0],3);
  });
  const pans=[];
  for(const s of sides) {
    const pan=r.joint(balance,'pan',s*40);
    r.dress(pan,p=>{
      for(let i=0;i<3;i++) {
        const u=i*tau/3;
        p.beam(bone,[0,0,0],[22*sin(u),-42,22*cos(u)],1.8,1.8,3,false);
      }
      p.profile([honey,gold],0,0,7,[[-52,9],[-42,24],[-39,23]]);
      if(s>0) p.profile([iron,steel],0,0,6,[[-39,13],[-25,9],[-20,5]]);
      else if(HI) { p.hard=true; orb(p,0xc8621f,0,-39,0,17,13,17,24,12); for(let i=0;i<50;i++) { const a=i*2.4, q=Math.sqrt(i/50)*.95; orb(p,shade(0xd97a28,.8+.4*((i*7)%5)/5),17*q*sin(a),-39+13*Math.sqrt(1-q*q),17*q*cos(a),1.7,1.4,1.7,6,4); } p.hard=false; }
      else p.profile(orange,0,0,7,[[-39,17],[-24,0]]);
    });
    pans.push(pan);
  }
  const receive=u=>gesture(u,1.72,2.54,3.66,4.68);
  const pay=u=>gesture(u,1.44,2.62,3.07,4.13);
  seller.act(t=>{
    const u=t%5.4, reach=receive(u), lift=gesture(u,.05,.79,1.63,2.55);
    const tilt=.21*sin(t*5)*(.4+lift);
    balance.rotation.z=tilt;
    balance.position.set(65,108+23*lift,34);
    pans[0].rotation.z=pans[1].rotation.z=-tilt;
    seller.body.rotation.set(.26*reach,.39*lift-.19*reach,.04*cos(t*3),'YXZ');
    seller.head.rotation.set(.14+.42*reach,.47*lift-.26*reach,0);
    seller.grip(seller.right,65-14*sin(tilt),balance.position.y+14*cos(tilt),34);
    seller.grip(seller.left,-25,85+20*reach,26+42*reach);
  });
  const buyer=person(r,'buyer',73,-29,-PI/2,v+1,{style:'straw',shirt:[red,blue,teal][v],free:'L'});
  const coins=r.joint(r.origin,'payment');
  r.dress(coins,p=>{
    for(let i=0;i<3;i++) p.profile(i===1?honey:gold,i%2?2:0,0,8,[[4*i,10],[4*i+4,10]]);
  });
  buyer.act(t=>{
    const u=t%5.4, reach=pay(u), argue=gesture(u,.06,.38,1.48,2.32);
    buyer.body.rotation.set(.13*argue+.27*reach,.23*reach-.28*argue,0,'YXZ');
    buyer.head.rotation.set(.2+.23*reach,-.33*argue+.17*sin(8*t)*argue,.13*argue);
    buyer.left.position.set(-36-16*argue,13+argue*(45+21*sin(9*t)),21+23*argue);
    buyer.grip(buyer.right,25,88+20*reach,25+43*reach);
    // Both palms pause ten units apart. Settle the stack onto the lower one.
    const transfer=smooth((u-2.66)/.37), take=receive(u);
    coins.position.set((48-43*reach)*(1-transfer)+(-47+42*take)*transfer,
      (94+20*reach)*(1-transfer)+(91+20*take)*transfer,-4);
    coins.scale.setScalar(.001+gesture(u,.79,1.46,4.39,4.99));
  });

  const porter=person(r,'porter',133,117,-PI/2,v+2,{shirt:bone,trim:accent});
  r.dress(porter.head,p=>p.profile(accent,0,0,7,[[16,17],[22,17]],false));
  const load=r.joint(porter.base,'delivery');
  r.dress(load,p=>crate(p,0,0,0,wood));
  porter.act(t=>{
    const u=t%6, place=gesture(u,.71,2.24,4.36,5.91), free=gesture(u,2.31,3,3.61,4.3);
    const bend=place-.78*free;
    porter.body.position.set(0,72-34*bend,-13*bend);
    porter.body.rotation.x=.15+.93*bend;
    porter.head.rotation.set(.33-.57*bend,.64*free,0);
    load.position.set(0,60*(1-place),49+17*place);
    const x=34+13*free, y=load.position.y+22+46*free, z=load.position.z-42*free;
    porter.grip(porter.left,-x,y,z);
    porter.grip(porter.right,x,y,z);
  });
}

// Sit on a stool or crate with both soles on the ground.
function seated(r,name,x,z,yaw,i,height,options) {
  const a=person(r,name,x,z,yaw,i,{...options,sit:true,y:height});
  for(let j=0;j<2;j++) a.feet[j].position.set(j?15:-15,10-height,38+7*j);
  return a;
}

function coffee(p,x,y,z) {
  if(HI) {   // 受け皿、薄い縁のカップ、持ち手、泡の輪、さじ
    const h=p.hard; p.hard=true; const L=(c,q)=>p.profile(c,x,z,30,q,false);
    L([0xe9e2d2,white,0xf4ecdc,white],[[y,6],[y+.6,8],[y+2.2,13.4],[y+2.8,13.3],[y+1.6,.1]]);
    L([0xe9e2d2,white,white,white,white,0xcdbfa8],[[y+1.6,5],[y+3,6.4],[y+8,9.6],[y+14,10.8],[y+14.6,10.4],[y+14,9.9],[y+12.4,9.6]]);
    L([0x8a5a34,0x5a3119,0x6b3d20],[[y+12.3,9.7],[y+12.6,8.4],[y+12.4,4],[y+12.4,.1]]);
    rope(p,white,[[x+9.6,y+12,z],[x+14.6,y+12.4,z],[x+15,y+8,z],[x+8.6,y+5.4,z]],1.1,8);
    rope(p,silver,[[x-6,y+3,z+10.6],[x+3,y+3,z+11.2]],.55,6); orb(p,silver,x+4.6,y+3.1,z+11.3,2.1,.6,1.4,10,6); p.hard=h; return;
  }
  p.profile([white,white,oak],x,z,6,[[y,7],[y+14,11],[y+14,8],[y+12,8]],'end');
}

function cafe(r,v) {
  const accent=[red,teal,blue][v];
  r.prop('bistro table',p=>{
    p.profile([ink,iron,oak,white],-47,-31,8,[[0,32],[9,10],[66,8],[69,62],[75,62]]);
    coffee(p,-44,75,-60);
    coffee(p,-51,75,-2);
    for(const s of sides) p.profile([iron,iron,accent],-47+s*99,-31,6,
      [[0,25],[6,9],[34,8],[40,31]],'end');
  });
  for(const s of sides) {
    const a=seated(r,'trader',-47+s*99,-31,-s*PI/2,v+(s+1)/2,40,
      {shirt:s>0?navy:0x7e4359,style:s<0?'bun':''});
    const paper=r.joint(a.base,'financial pages');
    r.dress(paper,p=>{
      for(const d of sides) {
        const page=(x,y,z=0)=>[x*d,y,z-x*.27];
        p.sheet(white,page(0,-17),page(38,-17),page(38,29),page(0,29));
        for(let i=0;i<6;i++) {
          const y=20-6*i, w=i===5?23:34;
          for(const side of sides) {
            const z=.6*side, h=side*d*2;
            p.face(i===0?accent:iron,page(5,y,z),page(w,y,z),page(w,y+h,z),page(5,y+h,z));
          }
        }
      }
    });
    a.act(t=>{
      const look=gesture((t+s+6)%6,1,1.9,3.3,4.1);
      a.body.rotation.set(.11-.22*look,.12*sin(t*2),0);
      a.head.rotation.set(.41-.46*look,-.13*sin(t*4)+s*.63*look,.08*look);
      paper.position.set(0,60-17*look+2*cos(5*t+s),51+6*look);
      paper.rotation.x=.38+.76*look;
      const y=paper.position.y+9*sin(paper.rotation.x), z=paper.position.z-9*cos(paper.rotation.x);
      a.grip(a.left,-34,y,z);
      a.grip(a.right,34,y,z);
    });
  }
  const waiter=person(r,'waiter',-43,-170,0,v+2,{shirt:white,trim:ink,free:'R'});
  r.dress(waiter.body,p=>{
    p.face(ink,[-19,-14,19],[19,-14,19],[15,13,16],[-15,13,16]);
    for(const s of sides) p.sheet(accent,[0,47,16],[s*9,51,16],[s*9,42,16]);
  });
  const tray=r.joint(waiter.base,'tray');
  r.dress(tray,p=>{
    p.profile(steel,0,0,8,[[0,34],[5,37]]);
    for(const s of sides) coffee(p,15*s,5,0);
  });
  waiter.act(t=>{
    const serve=gesture(t%6,1,2.5,3.6,5.2);
    waiter.base.position.z=-170+44*serve;
    step(waiter,serve*PI*2,12,11,Math.min(1,serve*6,(1-serve)*6));
    waiter.body.position.y=74-6*serve;
    waiter.body.rotation.set(.07+.27*serve,.27*serve,0,'YXZ');
    waiter.head.rotation.set(.15,-.68*cos(t*1.7),0);
    tray.position.set(-44+22*serve,126-33*serve,32+32*serve);
    waiter.grip(waiter.left,tray.position.x,tray.position.y-4,tray.position.z);
    waiter.right.position.set(33+27*serve,12+32*serve,23+16*serve);
  });

  const a=person(r,'busker',156,72,-.71,v+3,{shirt:accent});
  const guitar=r.joint(a.body,'guitar',10,24,28);
  guitar.rotation.z=-.32;
  r.dress(guitar,p=>{
    for(const x of [-11,16]) p.barrel(honey,x,0,8,[[-9,23,20],[8,23,20]]);
    p.barrel(oak,0,0,6,[[8,9],[10,9]],'end');
    p.box(wood,-55,0,0,73,10,9);
    p.box(bone,-87,0,0,17,15,10);
    p.patch(white,-26,0,11,105,2);
  });
  a.act(t=>{
    const beat=sin(11*t);
    a.body.position.y=73+3*cos(11*t);
    a.body.rotation.set(.11,.16*sin(2*t),.09*sin(5.5*t));
    a.head.rotation.set(.17+.2*beat,-.28+.21*cos(2*t),0);
    a.left.position.set(-44+9*sin(3*t),42-3*sin(3*t),29);
    a.right.position.set(19+5*beat,23+16*beat,41);
  });
  for(let i=0;i<2;i++) {
    const bird=r.joint(r.origin,'pigeon',-71+81*i,14,122+38*i);
    const head=r.joint(bird,'peck',0,3,7);
    r.dress(bird,p=>{
      p.gem(steel,0,0,0,15,10,21);
      p.beam(iron,[0,0,-7],[0,6,-25],6,4,3);
      for(const s of sides) p.beam(orange,[4*s,-13,3],[4*s,-4,2],2,2,3,false);
    });
    r.dress(head,p=>{
      p.gem(teal,0,6,3,8,11,8);
      p.gem(iron,0,13,6,10,8,11);
      p.beam(gold,[0,12,10],[0,11,20],4,0,3);
    });
    r.motions.push(t=>{
      bird.rotation.y=1.4-3*i+.41*sin(2*t+i);
      head.rotation.x=.12+1.21*smooth(.43+.75*sin(t*6+i*2));
    });
  }
}
// Industrial quarter
function smithy(r,v) {
  r.prop('hearth and anvil',p=>{
    const brick=0x9d4937;
    if(HI) {   // 一つずつ積んだ煉瓦と、目地
      const shades=[0xb14c35,0xa8452f,0x9f4230,0xbd5a3e,0x8d3a2b], wall=(cx,cz,w,d,y0,y1,bw=31)=>{
        p.box(0xb9a58c,cx,(y0+y1)/2,cz,w-5,y1-y0,d-5);
        const rows=Math.round((y1-y0)/11), h=(y1-y0)/rows;
        for(let j=0;j<rows;j++) for(const [ax,len,off] of [[0,w,d/2],[1,d,w/2]]) for(const s of sides) { const n=Math.max(1,Math.round(len/bw)), L=len/n, o=(j%2)*L/2;
          for(let i=0;i<=n;i++) { const a=Math.max(-len/2,-len/2+i*L-o), b=Math.min(len/2,-len/2+(i+1)*L-o); if(b-a<4) continue; const m=(a+b)/2, k=shades[Math.floor(Math.abs(sin(i*7.3+j*3.1+s+ax*5+cx))*4.99)];
            p.box(k,ax?cx+s*(off-3):cx+m,y0+h*(j+.5),ax?cz+m:cz+s*(off-3),ax?7:b-a-1.8,h-1.8,ax?b-a-1.8:7); } }
      };
      wall(-120,-55,124,128,0,64); for(const s of sides) wall(-120+54*s,-55,19,126,66,92); wall(-120,-113,128,22,66,150);
    } else {
    p.box(brick,-120,32,-55,124,64,128);
    for(const y of [12,39,64]) p.box(0x633b36,-120,y,-55,128,7,131);
    }
    p.box(ink,-120,68,-55,116,8,118);
    if(!HI) { for(const s of sides) p.box(brick,-120+54*s,79,-55,18,25,125);
    p.box(brick,-120,108,-113,127,87,21); }
    p.box(iron,-120,154,-113,134,9,26);
    for(let i=0;i<7;i++) p.gem(ink,-120+37*sin(i*2.4),77,-52+39*cos(i*2.4),18,14,20);
    p.profile((k,i)=>k===1?iron:i%2?wood:oak,42,127,9,
      [[0,40],[26,37],[34,37],[45,36]],'end');
    if(HI) {   // 鍛えた金床：くびれた胴、先の丸い角、鋲の穴
      const h0=p.hard; p.hard=true; const N=40, se=(a,e)=>Math.sign(a)*Math.abs(a)**e;
      const sec=[[45,.1,.1],[45,38,27],[49,38,27],[52,33,23],[56,20,16],[61,18.5,15],[65,24,16.5],[68,36,17.5],[70,41,18],[77,41,18],[78,40,17],[78,.1,.1]];
      const at=(k,i)=>{ const a=i/N*tau, [y,w,d]=sec[k]; return [42+w*se(sin(a),.45),y,127+d*se(cos(a),.45)]; };
      for(let k=0;k<sec.length-1;k++) for(let i=0;i<N;i++) p.face(k>8?0xa9b8c2:k>6?0x74838f:shade(iron,.9+.16*((i*7+k)%5)/5),at(k,i),at(k,i+1),at(k+1,i+1),at(k+1,i));
      const M=14, H=(k,i)=>{ const u=k/M, r=Math.sqrt(1-u*u*.985), a=i/24*tau; return [80+50*u,73+3.4*u-(1-r)*1+ (cos(a)>0?5:10)*r*cos(a),127+14*r*sin(a)]; };
      for(let k=0;k<M;k++) for(let i=0;i<24;i++) p.face(cos((i+.5)/24*tau)>.5?0x9dadb8:0x5f6e7a,H(k,i),H(k,i+1),H(k+1,i+1),H(k+1,i));
      for(const [x,w] of [[8,3.6],[17,2]]) p.box(ink,x,78.1,127,w,.6,w);
      p.hard=h0;
    } else {
    p.profile(iron,42,127,4,[[45,52,31],[54,48,30],[59,21,20],[70,29,22]],false);
    p.box(steel,42,72,127,83,11,36);
    p.beam(iron,[82,68,127],[127,76,127],16,0,7);
    }
    p.box(ink,19,79,114,12,6,34);
  });
  const wheel=r.prop('cartwheel',p=>{
    const hoop=[bore(0,0,-7,56,14),bore(0,0,7,56,14),bore(0,0,7,46,14),
      bore(0,0,-7,46,14)];
    p.loft([iron,honey,oak,wood],[...hoop,hoop[0]],false);
    p.barrel(wood,0,0,8,[[-14,13],[14,13]]);
    p.barrel(steel,0,0,6,[[14,8],[19,8]],'end');
    for(let j=0;j<8;j++) {
      const a=j*tau/8;
      p.beam(honey,[0,0,0],[49*sin(a),49*cos(a),0],5,4,4,false);
    }
  });
  wheel.rotation.x=-.31;
  wheel.position.set(-144,55.5,34);

  const fire=r.glow('coals',p=>{
    p.profile(orange,0,0,8,[[0,42],[12,39],[17,24]]);
    for(let j=0;j<6;j++) {
      const x=21*sin(j*2.4), z=22*cos(j*2.4);
      p.profile(j%2?gold:0xff5314,x,z,5,[[8,15],[23,16],[50+j*5,0,0,4,-8]],false);
    }
    p.profile(0xffec82,0,24,5,[[8,14],[19,15],[47,0,0,-8]],false);
  });
  fire.position.set(-120,73,-55);
  flameify(fire,1.1);
  const pump=t=>.5+.5*cos(4*t);
  const apprentice=person(r,'apprentice',139,-91,-PI/2,v+2,{shirt:[teal,gold,red][v],style:'bun'});
  const bellows=r.prop('bellows',p=>{
    // The folds widen towards the handles; the nose stays at the tuyere.
    const fold=(y,w)=>[[-46,y*.13,10],[48,y,w],[59,y,w*.7],[59,y,-w*.7],[48,y,-w],[-46,y*.13,-10]];
    p.loft([oak,leather,wood,leather,oak],[fold(0,29),fold(5,31),fold(14,37),
      fold(21,28),fold(31,36),fold(40,29)]);
  });
  bellows.position.set(7,68,-91);
  r.prop('tuyere and trestle',p=>{
    p.beam(iron,[-89,75,-91],[-25,70,-91],7,11,6);
    p.box(wood,23,64,-91,91,9,65);
    for(const x of [-11,54]) p.box(oak,x,31,-91,12,62,57);
  });
  const handle=r.joint(apprentice.base,'crossbar');
  r.dress(handle,p=>{
    p.box(honey,0,0,0,83,9,10);
    p.box(wood,0,-3,13,21,9,21);
  });
  apprentice.act(t=>{
    const air=pump(t), y=88+39*air;
    bellows.scale.y=(y-70)/40;
    handle.position.set(0,y,58);
    apprentice.body.position.y=63+12*air;
    apprentice.body.rotation.x=.5-.39*air;
    apprentice.head.rotation.set(.19,.44+.32*sin(t*2),0);
    apprentice.grip(apprentice.left,-29,y,58);
    apprentice.grip(apprentice.right,29,y,58);
    fire.scale.y=.63+.48*(1-pump(t-.18))+.14*sin(19*t);
    fire.rotation.z=.11*cos(t*9);
    fire.material.color.setRGB(1,.67+.28*(1-air),.74);
  });

  const smith=person(r,'smith',22,30,0,v,{shirt:0x89382a,gloves:honey});
  r.dress(smith.body,p=>{
    p.face(leather,[-21,-24,21],[21,-24,21],[15,43,16],[-15,43,16]);
    for(const s of sides) p.beam(oak,[s*13,37,16],[s*14,52,9],4,4,4,false);
  });
  r.dress(smith.head,p=>p.profile(bone,0,0,7,[[16,16],[22,16]],false));
  const hammer=r.joint(smith.base,'sledge');
  r.dress(hammer,p=>{
    p.beam(wood,[0,0,-15],[0,0,49],5,4,6);
    p.box(iron,0,0,43,21,29,21);
    for(const s of sides) p.box(steel,0,s*15,43,23,6,22);
  });
  r.dress(smith.base,p=>{
    for(const s of sides) p.beam(iron,[-25+s*6,88,53],[-3-s*5,81,79],3);
  });
  const work=r.glow('hot billet',p=>{
    p.box(orange,30,81,126,44,6,14);
    p.box(0xffd44c,49,81,126,21,7,15);
  });
  smith.act(t=>{
    const u=t%1.25, lift=gesture(u,.09,.86,.95,1.25), recoil=gesture(u,0,.045,.05,.16);
    smith.body.position.y=66+10*lift;
    smith.body.rotation.set(.39-.35*lift,-.16*lift,-.08*lift);
    smith.head.rotation.set(.18+.32*lift,.2,.06*recoil);
    hammer.position.set(24+8*lift,102+59*lift+7*recoil,54-35*lift);
    hammer.rotation.x=-1.62*lift-.15*recoil;
    smith.grip(smith.right,hammer.position.x,hammer.position.y,hammer.position.z);
    smith.grip(smith.left,-25,88,53);
    work.material.color.setRGB(1,.5+.5*Math.exp(-4*u),.59);
  });
  for(let i=0;i<9;i++) {
    const spark=r.glow('spark',p=>p.gem(0xffdf62,0,0,0,6,16,6));
    const a=i*2.4, reach=56+11*(i%5), rise=122+41*(i%4);
    r.motions.push(t=>{
      const u=Math.min(1,(t%1.25)/(.4+.05*(i%3)));
      spark.visible=u<1;
      spark.position.set(46+reach*u*sin(a),85+u*(rise*(1-u)-69),127+reach*u*cos(a));
      spark.rotation.set(Math.atan2(reach,rise*(1-2*u)-69),a,0,'YXZ');
      spark.scale.setScalar(1-.98*u*u);
      spark.material.color.setRGB(1,1-.79*u,1-u);
    });
  }
}

// 空気圧縮機：点検扉・よろい窓・配管・はずみ車・圧力計・警告灯のかご
function compressor(p,paint) {
  const h0=p.hard; p.hard=true; const bolt=(x,y,z,r=1.8,c=silver)=>orb(p,c,x,y,z,r,r,r,10,6), dk=shade(paint,.72), lt=shade(paint,1.12), L=(c,x,z,q,n=36)=>p.profile(c,x,z,n,q,false);
  p.box(iron,-97,9,-141,172,10,104); for(const s of sides) for(const e of sides) { p.box(ink,-97+s*74,3,-141+e*42,20,6,16); bolt(-97+s*80,15,-141+e*47,2.6); }
  p.box(paint,-97,64,-144,148,101,78); p.box(dk,-97,18,-144,151,8,81); p.box(dk,-97,108,-144,151,6,81);
  p.box(steel,-97,115,-144,156,7,85); p.box(shade(steel,1.12),-97,119,-144,146,2,75);
  for(let i=0;i<10;i++) for(const e of sides) bolt(-160+i*14,115,-144+e*42.8,1.5); for(let i=0;i<6;i++) for(const e of sides) bolt(-97+e*78.2,115,-176+i*13,1.5);
  for(const s of sides) {   // 裏の点検扉
    const X=-97+s*36; p.box(dk,X,63,-183,66,84,2); p.box(lt,X,63,-184.4,60,78,2);
    for(let i=0;i<8;i++) { p.box(ink,X,68+i*4.4,-185.4,44,2.6,1.4); p.box(shade(paint,.9),X,69.7+i*4.4,-186.4,45,1,2.4,-.5); }
    for(const y of [34,92]) { p.box(iron,X+s*30,y,-185.6,5,12,2.4); bolt(X+s*30,y+3.4,-187,1.1); bolt(X+s*30,y-3.4,-187,1.1); }
    rope(p,silver,[[X-s*22,44,-185],[X-s*22,44,-190],[X-s*22,56,-190],[X-s*22,56,-185]],1.6,8); p.box(gold,X+s*4,42,-185.8,18,9,1); p.box(ink,X+s*4,42,-186.4,12,1.4,.6); p.box(ink,X+s*4,39.6,-186.4,12,1.4,.6);
  }
  for(const s of sides) {   // 側面の吸い込み口
    const X=-97+s*74.4; p.box(dk,X,64,-144,2.4,72,58); for(let i=0;i<11;i++) p.box(i%2?shade(paint,.55):lt,X+s*1.2,35+i*5.8,-144,2.6,3.2,50,0,0,s*.45);
    for(const e of sides) for(const y of [31,97]) bolt(X+s*1.8,y,-144+e*26,1.8);
  }
  for(let i=0;i<5;i++) p.box(ink,-151,48+i*12,-104,26,6,3); p.box(lt,-151,72,-105.4,34,68,1);  for(let i=0;i<5;i++) p.box(ink,-151,48+i*12,-104.6,26,6,2.4);
  {   // はずみ車：縁の溝、六本の腕、ボルト
    const f=z=>-101+(z+116)*.43, at=(z,r)=>bore(-93,96,f(z),r,56); p.loft([iron,shade(iron,1.2),ink,ink,shade(iron,1.2),steel,iron,iron],[at(-116,28),at(-116,35),at(-109,35),at(-106.5,32.4),at(-104,35),at(-97,35),at(-95,33),at(-95,28),at(-112,27.4)].reverse(),false);
    for(let i=0;i<6;i++) { const a=i*tau/6+.5; p.beam(steel,[-93+8*cos(a),96+8*sin(a),-96],[-93+30*cos(a),96+30*sin(a),-96],3,2.4,12,false); bolt(-93+27*sin(i*tau/6),96+27*cos(i*tau/6),-93.4,2); }
    p.barrel([iron,steel,silver,iron],-93,96,30,[[-112,11],[-94,11],[-90,9],[-87,9],[-73,8]]); p.barrel([steel,silver],-93,96,6,[[-87,12],[-76,12],[-73,10.4]]);
  }
  L([ink,ink,iron,iron,steel,steel,ink],-151,-142,[[118,15],[122,15],[123,9.4],[166,7.4],[168,14],[172,17],[178,17],[180,14]]); for(const y of [134,150]) L(steel,-151,-142,[[y,9],[y+1,10.2],[y+3,10.2],[y+4,8.6]]);
  for(let i=0;i<6;i++) { const a=i*tau/6, q=(r,y)=>[-151+r*sin(a),y,-142+r*cos(a)]; rope(p,silver,[q(16.4,179),q(17,194),q(14.6,204),q(8,210),q(1,212)],.9,6); }
  for(const y of [188,199]) rope(p,silver,Array.from({length:33},(_,i)=>{ const a=i*tau/32, r=y<190?16.8:16; return [-151+r*sin(a),y,-142+r*cos(a)]; }),.8,6);
  {   // 圧力計
    p.barrel([shade(iron,.8),iron,gold,shade(gold,1.2),gold,white],-51,142,44,[[-152,14],[-150,21],[-146,23.4],[-138,24],[-135.6,23.4],[-136,20.6],[-137,20.4]],true); L([gold,steel,steel],-51,-144,[[117,9],[121,9],[122,5],[126,5]],24);
    for(let i=0;i<11;i++) { const a=-2.2+i*.44, q=r=>[-51+r*sin(a),142+r*cos(a),-136.4]; p.beam(i>8?red:ink,q(14.6),q(18.6),.7,.7,6); } p.beam(red,[-51,142,-135.8],[-39,151,-135.8],1.3,.5,8); bolt(-51,142,-135.6,2.4,ink);
  }
  rope(p,steel,[[-20,96,-150],[-9,96,-150],[-1,92,-150],[-1,60,-150],[-1,8,-150]],6,16); rope(p,0xc27a3e,[[-22,64,-122],[-9,64,-122],[-1,60,-122],[-1,40,-122],[-1,6,-122]],6,16);
  for(const [y,z] of [[80,-150],[24,-150],[46,-122],[20,-122]]) L([gold,shade(gold,1.15),gold],-1,z,[[y,6],[y+.6,8.4],[y+6,8.4],[y+6.6,6]],28);
  rope(p,red,Array.from({length:25},(_,i)=>{ const a=i*tau/24; return [9,46+9*sin(a),-122+9*cos(a)]; }),1.5,7); p.beam(silver,[-1,46,-122],[9,46,-122],1.8,1.8,10); for(const a of [0,PI/2]) p.beam(red,[9,46-9*sin(a),-122-9*cos(a)],[9,46+9*sin(a),-122+9*cos(a)],1,1,6);
  p.hard=h0;
}
function factory(r,v) {
  const paint=[teal,blue,0xb94428][v];
  r.prop('compressor',p=>{
    if(HI) return compressor(p,paint);
    p.box(iron,-97,7,-141,172,14,104);
    p.box(paint,-97,64,-144,151,104,81);
    p.box(steel,-97,118,-144,156,9,85);
    for(let i=0;i<5;i++) p.box(ink,-151,48+i*12,-102,26,6,5);
    p.barrel([iron,steel,iron],-93,96,10,[[-116,35],[-96,35],[-91,30],[-87,24]]);
    for(let i=0;i<6;i++) {
      const a=i*tau/6;
      p.gem(silver,-93+27*sin(a),96+27*cos(a),-91,5,5,6);
    }
    p.barrel(steel,-93,96,6,[[-87,12],[-73,12]]);
    p.profile([ink,iron],-151,-142,7,[[122,9],[172,7],[178,17]]);
    p.barrel([ink,white],-51,140,9,[[-157,24],[-138,24],[-136,20]]);
    p.beam(red,[-51,140,-135],[-39,149,-135],3,2);
    p.beam(iron,[-42,64,-122],[-1,64,-122],12,12,6);
    p.beam(iron,[-1,74,-122],[-1,0,-122],12,12,6);
  });
  const beacon=r.glow('warning lamp',p=>{
    if(HI) { const h=p.hard; p.hard=true; p.profile([0xd8330c,0xff4617,0xff4617,0xff5a26,0xff6a34],0,0,32,[[2,13],[6,13.6],[17,13],[23,10.4],[27,6],[28.6,.1]],false); orb(p,0xffd9b0,0,13,0,4,7,4,14,9); p.hard=h; return; }
    p.profile(0xff4617,0,0,7,[[0,14],[18,14],[25,7]]);
    p.diamond(white,-4,12,13,6,11);
  });
  beacon.position.set(-151,178,-142);
  const mechanic=person(r,'mechanic',-71,-9,PI,v,{shirt:navy,style:'helmet',trim:gold,gloves:bone});
  const wrench=r.joint(mechanic.base,'ratchet',22,96,71);
  r.dress(wrench,p=>{
    p.barrel(silver,0,0,8,[[-6,16],[4,16]]);
    p.barrel(iron,0,0,6,[[-9,10],[-6,10]]);
    p.box(steel,0,31,-3,10,53,8);
    p.box(red,0,50,-4,13,26,11);
  });
  mechanic.act(t=>{
    const u=t%1.5, pull=gesture(u,.08,.72,.9,1.43), angle=.54-1.47*pull;
    mechanic.body.position.y=76-9*pull;
    mechanic.body.rotation.set(.34,.12-.45*pull,-.24*pull,'YXZ');
    mechanic.head.rotation.set(.16,.22+.34*pull,.1*pull);
    wrench.rotation.z=angle;
    mechanic.grip(mechanic.right,22-49*sin(angle),96+49*cos(angle),67);
    mechanic.grip(mechanic.left,-19,121,68);
    beacon.material.color.setScalar(.23+.94*gesture(u,.43,.59,.83,1.13));
  });

  const cart=person(r,'loader',0,122,PI/2,v+1,{shirt:orange,gloves:leather,trim:gold});
  r.dress(cart.body,p=>{
    for(const s of sides) p.beam(bone,[s*13,49,-11],[s*10,17,-15],4,4,4,false);
  });
  const truck=r.joint(cart.base,'hand truck',0,17,92);
  r.dress(truck,p=>{
    p.box(iron,0,-10,29,78,8,72);
    for(const s of sides) {
      p.box(red,s*28,55,0,7,126,8);
      p.box(ink,s*28,116,-11,9,9,32);
    }
    p.box(red,0,94,0,60,7,7);
    crate(p,0,-6,32,honey);
    crate(p,0,44,32,wood);
  });
  for(const s of sides) {
    const wheel=r.joint(cart.base,'tyre',s*39,17,92);
    r.dress(wheel,p=>{
      p.beam(ink,[-7,0,0],[7,0,0],17,17,8);
      p.beam(steel,[s*7,0,0],[s*9,0,0],9,9,6);
      p.box(iron,s*10,0,0,2,4,15);
    });
    r.motions.push(t=>{wheel.rotation.x=116*sin(t*.96)/17;});
  }
  cart.act(t=>{
    const travel=sin(.96*t), drive=cos(.96*t), tilt=-.25-.11*drive;
    cart.base.position.x=-67+116*travel;
    step(cart,travel*8,21,14,Math.min(1,Math.abs(drive)*4));
    cart.body.position.y=71+3*cos(16*travel);
    cart.body.rotation.x=.16+.23*drive;
    cart.head.rotation.set(.06-.15*drive,.55*(1-drive),0);
    truck.rotation.x=tilt;
    const y=17+116*cos(tilt)+17*sin(tilt), z=92+116*sin(tilt)-17*cos(tilt);
    cart.grip(cart.left,-28,y,z);
    cart.grip(cart.right,28,y,z);
  });

  const a=seated(r,'on break',144,-85,-.83,v+2,48,{shirt:paint,trim:orange,style:'helmet'});
  r.dress(a.base,p=>crate(p,0,-48,0,wood));
  const flask=r.joint(a.body,'flask');
  r.dress(flask,p=>{
    p.profile([steel,iron,steel,silver],0,0,7,[[-16,10],[-10,12],[11,12],[16,6],[23,6]]);
  });
  a.act(t=>{
    const u=t%7, lift=gesture(u,.53,1.74,4.01,4.95), sip=gesture(u,1.59,2.35,3.46,4.14);
    a.body.rotation.set(.18-.2*lift-.12*sip,0,.05*lift);
    a.head.rotation.set(.02-.35*sip,.53*(1-lift)*cos(1.7*t),0);
    a.left.position.set(-23,9,34);
    const tilt=-.16-1.04*lift-.54*sip;
    flask.rotation.x=tilt;
    // Pivot the neck at the lips while tipping the flask.
    const y=33+27*lift+5*sip-23*cos(tilt), z=26-10*lift-23*sin(tilt);
    flask.position.set(22-22*lift,y,z);
    a.right.position.set(flask.position.x+11,y,z);
  });
}
