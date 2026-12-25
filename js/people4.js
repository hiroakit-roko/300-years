// Travelling work crews and festival processions. +Z forward, 1000 units per tile.
import * as THREE from 'three';
import { HI as FULL, gather, organic, creaseSteps, sole, detail, roundRings, roundSec } from './detail.js';
import { bevelBox, rope, shade } from './fine.js';
import { orb } from './season.js';
import { floatBody, pennant, shako, hornwork, lacing, torso, sash } from './revel.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff, figStrip, bz } from './figure.js';
import { helmet } from './garb.js';
import { figLoose, digits, flex, aimPalm, Hems } from './soft.js';
import { rest, variant } from './replay.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

const {sin,cos,PI,min,max} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, blue=0x2465cb, navy=0x233d6c;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const cache = new Map(), wips = new Map();

const pink=0xe96383, lemon=0xffe878, jade=0x00ae89, mint=0x61fff2;
const skins=[skin,0x955335,0xf6c59b], hairs=[oak,ink,leather];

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
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections,16);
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

  finish() {
    if(!this.positions.length) return null;
    if(!FULL) gather(this,3);
    if(!this.positions.length) return null;
    sole(this);
    let g=this.geo;
    if(!g) { g=this.geo=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3)); }
    const p=g.attributes.position;
    this.soft||=creaseSteps(g,50);
    while(!this.soft.next().done) if(this.keep) rest();   // 人の形は大きいので、陰影の計算も区切る
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=HI ? .56 : (p.getY(i)-min.y)/(max.y-min.y || 1);   // 部品ごとの濃淡は、関節に段差の輪を作る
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
function face(p,complexion,hair,wild=false,hat=false) {
  if(figFace(p,complexion,hair,wild,hat)) return;
  p.profile((k,i)=>hat && k && i>=1 && i<=3 ? hair : complexion,0,1,6,[[0,6,7,3],[6,10.5,11,2],[19,12,12]],'start');
  for(const s of sides) {
    p.diamond(ink,5*s,11,13,4,4);
    p.face(hair,[5*s-3,14,13],[5*s+3,14,13],[8*s,15.5,11]);
  }
  p.beam(complexion,[0,11,11],[0,8,16],2.8,0,4,false);
  if(hat) return;
  const ring=(y,w,d)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8;
    return [w*sin(a),y??(cos(a)>.5?17:cos(a)>0?10:wild?-4:4),d*cos(a)-1];
  });
  p.loft(hair,[ring(null,13,15),ring(20,14,16),ring(26,8,9)],'end');
  if(wild) p.profile(hair,0,7,5,[[-6,0,0,4],[3,10,8],[7,10,7]],false);
}

function smooth(u) {
  u = Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}

// Rise, hold and settle. All poses are functions of absolute time.
function gesture(t,a,b,c,d) {
  return smooth((t-a)/(b-a))-smooth((t-c)/(d-c));
}

// Rigid skinning batches the whole cast in one draw. Vertices are authored in
// joint space, so inverse binds are identity. Keep this skeleton in model space
// so the game can turn and rescale the group independently.
class Cast {
  root=new THREE.Group();
  origin=new THREE.Bone();
  bones=[];
  motions=[];
  hems=new Hems();
  loose=0;
  constructor(key) {
    this.key=key;
    if(!cache.has(key)) {
      if(!wips.has(key)) wips.set(key,{shape:new Part(),indices:[],done:0});   // 作りかけ（replay.js）
      const w=this.wip=wips.get(key);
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

  finish(builder) {
    if(this.shape) {
      if(!this.wip.firm) { FULL||gather(this.shape,4,this.indices); sole(this.shape,this.indices); this.wip.firm=this.shape.keep=true; rest(); }
      const geo=digits(this.shape.finish(),this.shape);
      const weights=this.hems.weigh(this.shape.positions,this.indices);
      geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.indices,4));
      geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
      cache.set(this.key,geo); wips.delete(this.key);
    }
    const mesh=new THREE.SkinnedMesh(cache.get(this.key),cloth);
    const skeleton=new THREE.Skeleton(this.bones,this.bones.map(()=>new THREE.Matrix4()));
    mesh.bindMode=THREE.DetachedBindMode;
    mesh.bind(skeleton,new THREE.Matrix4());
    mesh.castShadow=true;
    mesh.receiveShadow=builder;
    mesh.boundingSphere=builder ? new THREE.Sphere(new THREE.Vector3(0,80,0),150)
      : new THREE.Sphere(new THREE.Vector3(0,150,0),350);
    this.root.add(mesh);
    const group=new THREE.Group(), {origin,motions,hems}=this;
    group.add(this.root);
    group.addEventListener('removed',()=>skeleton.dispose());
    group.userData.animate=(t,moving)=>{
      for(let i=0;i<motions.length;i++) motions[i](t,moving);
      hems.move();
      flex(mesh,t,0,.34);
      origin.updateMatrixWorld(true);
      mesh.boundingBox=null; // Box3 can request precise current bounds on demand.
    };
    group.userData.animate(0,false);
    return group;
  }
}

const parades={mikoshi,dancers,lanterns,band,float:festivalFloat};
const builders=['builder_primitive','builder_classical','builder_medieval',
  'builder_industrial','builder_modern','builder_future'];

export function createParade2(id) {
  if(typeof id!=='string'||!Object.hasOwn(parades,id)) return null;
  const v=variant(3,v=>wips.has(id+v)?'wip':cache.has(id+v)?'done':''), r=new Cast(id+v);
  parades[id](r,v);
  return r.finish(false);
}

export function createBuilder2(id) {
  const era=builders.indexOf(id);
  if(era<0) return null;
  const r=new Cast(id);
  builder(r,era);
  return r.finish(true);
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

// Landmarks, boot sections and sleeve taper from the scenes3 crowd.
// Work in pelvis space for hand-held props, in ground space for shared loads.
// Rubber gaiter over a robot's joint, three ribs high.
function bellows(p,y,w,d) {
  if(HI) { orb(p,ink,0,0,0,w+.6,w+.6,d+.6,16,10); for(const s of sides) orb(p,steel,s*(w+.2),0,0,1.8,4,4,12,7); return; }
  for(let i=0;i<3;i++) p.profile(i%2 ? iron:ink,0,0,8,[[y-5+i*3.4,w+.4,d+.4],[y-3.3+i*3.4,w+1.9,d+1.9],[y-1.6+i*3.4,w+.4,d+.4]],false);
}
function person(r,name,x,z,shirt,skin,hair,options={}) {
  const {child=false,scale=child ? .74:.95,covered=false,wild=false,robot=false,
    trim=gold,pants=navy,boots=leather,sleeve=shirt,cuff=sleeve,gloves=skin,hem=-13,free=''}=options;
  const hip=child?68:78, length=child?29:34;
  const base=r.joint(r.origin,name,x,0,z);
  base.scale.setScalar(scale);
  const body=r.joint(base,'body',0,hip);
  const head=r.joint(body,'head',0,child?51:56,2);
  if(child) head.scale.setScalar(1.26);
  const from=r.shape?.positions.length ?? 0;
  r.dress(body,p=>{
    p.profile([shirt,trim,shirt,shirt,shirt],0,0,6,
      [[hem,27,26],[9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
    p.patch(robot?mint:gold,0,12,14.4,9,5);
    p.profile(skin,0,1,5,[[51,8],[61,8]],false);
    if(!robot) figCoat(p,shirt,{trim,hem,seed:child?1:2});
  });
  const bust=[from,r.shape?.positions.length ?? 0];
  if(!robot) r.dress(head,p=>face(p,skin,hair,wild,covered));

  const solve=[], hands=[], feet=[], thighs=[], open=[], turn=FULL && free ? r.loose++:0;
  for(const s of sides) {
    const thigh=r.joint(base,'hip',s*10,hip), shin=r.joint(base,'knee');
    const foot=r.joint(base,'boot',s*13,10,-s*7);
    r.dress(thigh,p=>p.profile(pants,0,0,5,[[-length-4,7,8],[4,10,10]],false));
    r.dress(shin,p=>{ p.profile(pants,0,0,5,[[-length-2,7,8],[3,8,9]],'end'); if(HI && !robot) orb(p,pants,0,.4,0,8.5,8.8,9.4,18,12); if(robot) { if(HI) bellows(p,2,7.6,8.4); } else if(!wild) figCuff(p,pants,-length-1,6.3,1.1); });
    r.dress(foot,p=>{ p.profile(boots,0,0,5,HI?[[-10,10,16,4],[-3,9,13,2],[2.4,7.4,9,-1.2],[3.6,6,7,-1]]:[[-10,10,16,4],[-3,9,13,2],[4,7,8,-2]],HI||'start'); if(!robot) figShoe(p,boots); else if(HI) { p.box(ink,0,-9,3.6,16,2.6,26); p.box(teal,0,-5,15,9,3.4,4); } });
    solve.push(limb(thigh,shin,foot,length,s*.16,.18,1));
    thighs.push(thigh);
    feet.push(foot);

    const upper=r.joint(body,'shoulder',25*s,46), lower=r.joint(body,'elbow');
    const hand=r.joint(body,'hand',s*31,-10,12);
    r.dress(upper,p=>p.profile(sleeve,0,0,5,HI ? [[-33.4,6.2],[-24,7],[-8,8.4],[1,8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]]:[[-36,7],[-10,10],[6,8,8,0,-s*3]],'end'));
    r.dress(lower,p=>{ p.profile([cuff,sleeve],0,0,4,[[-31,5],[-20,7],[3,5.9]],'end'); if(robot) { if(HI) bellows(p,2,7,7); } else if(!wild) { if(HI) orb(p,sleeve,0,.2,0,6.5,6.5,6.5,18,11); figCuff(p,cuff,-31,5.2,1,1,3,[cuff,sleeve,sleeve]); } });
    const limp=FULL && free.includes(s<0?'L':'R');
    if(limp) open.push([hand,lower,s]);
    r.dress(hand,p=>limp?figLoose(p,gloves,s,1,turn+(s>0?2:0)):figHand(p,gloves,s) || p.profile(gloves,0,0,4,[[-7,5],[-1,8,9],[6,6,6]]));
    solve.push(limb(upper,lower,hand,33,s*.78,-1,-.68));
    hands.push(hand);
  }
  if(!robot) r.hems.add(r,body,thighs,hem);
  const inverse=new THREE.Quaternion();
  function grip(hand,x,y,z) {
    inverse.copy(body.quaternion).invert();
    hand.position.set(x,y,z).sub(body.position).applyQuaternion(inverse);
  }
  function act(move) {
    r.motions.push((t,moving)=>{
      move(t,moving);
      thighs[0].position.copy(body.position).x-=10;
      thighs[1].position.copy(body.position).x+=10;
      for(let j=0;j<solve.length;j++) solve[j]();
      for(const [hand,lower,s] of open) aimPalm(hand,lower,s);
    });
  }
  return {base,body,head,left:hands[0],right:hands[1],feet,act,grip,hip,bust};
}

// Pass the trailing boot under the hip, keeping the other sole on the road.
function step(a,phase,moving,stride,lift) {
  const swing=moving?sin(phase):0, rise=moving?cos(phase):0;
  for(let j=0;j<2;j++) {
    const s=2*j-1, foot=a.feet[j], up=Math.max(0,s*rise);
    foot.position.set(s*13,10+lift*up,s*(moving?stride*swing:-7));
    foot.rotation.x=.55*up;
  }
  a.body.position.set(-3*rise,a.hip-2-(moving?stride*.21*swing*swing:sin(phase)),0);
  a.body.rotation.set(.04,.115*swing,.034*rise);
  a.head.rotation.set(-.06+.036*cos(phase),-.08*swing+.13*sin(.53*phase),0);
  return swing;
}

const dyes=[0x1476c7,0xd83055,teal];
function festivalCoat(r,name,x,z,k,color,style,child=false,free='') {
  const band=style==='band', wrap=style==='wrap';
  const a=person(r,name,x,z,color,skins[k],hairs[k],{
    trim:band||name==='bearer'?white:gold,child,covered:band||wrap,
    gloves:band?white:skins[k],cuff:band?gold:white,hem:band?-11:-21,free
  });
  if(HI) r.dress(a.body,p=>{   // えり・背の紋・肩章・飾り紐を、体の表面に沿わせる
    const S=torso(p,a.bust);
    if(band) {
      for(let i=0;i<4;i++) sash(p,S,gold,[[-12+i*.8,20+i*8],[0,18.5+i*8],[12-i*.8,20+i*8]],1.1,{lift:1});
      const h=p.hard; p.hard=true;
      for(const s of sides) {
        for(let i=0;i<4;i++) orb(p,gold,s*(12.4-i*.8),20+i*8,(S.cast([s*(12.4-i*.8),20+i*8,80],[0,0,-1])?.p[2] ?? 15)+1,1.9,1.9,1.5,8,5);
        orb(p,gold,s*23,50.5,1,10,2.6,8,16,8);
        for(let i=0;i<13;i++) { const u=i/12*PI, x=s*(23+10*sin(u)), z=1+8*cos(u); rope(p,shade(gold,i%2?.8:1),[[x,50.5,z],[x+s*1.6*sin(u),46,z*1.08],[x+s*1.4*sin(u),42,z*1.08]],1.1,5); }
      }
      p.hard=h;
    } else {
      for(const s of sides) figStrip(p,white,[[s*13,48],[s*8.6,31],[s*5.5,16]],5,3.4);   // 上着の合わせやポケットの上を通る肩ひも
      sash(p,S,white,[[-9.5,33],[0,33],[9.5,33]],9.5,{back:true,edge:gold}); sash(p,S,color,[[-5,33],[0,33],[5,33]],5,{back:true,lift:1.1});
    }
  });
  else r.dress(a.body,p=>{
    for(const s of sides) {
      if(band) {
        p.beam(gold,[s*13,50,3],[s*28,49,2],5,6,5);
        for(let i=0;i<3;i++) p.diamond(gold,s*9,22+i*9,16.8,4,4);
      } else {
        p.face(white,[s*6-3,15,14],[s*6+3,15,14],[s*15+3,49,14],[s*15-3,49,14]);
        p.face(navy,[s*12-2,-19,19],[s*12+2,-19,19],[s*8+2,8,15],[s*8-2,8,15]);
      }
    }
    if(band) for(let i=0;i<3;i++) p.patch(white,0,22+i*9,16,21,2);
    else {
      p.face(white,[0,21,-16],[-10,33,-16],[0,45,-16],[10,33,-16]);
      p.face(color,[0,26,-17],[-6,33,-17],[0,40,-17],[6,33,-17]);
    }
  });
  if(wrap) r.dress(a.head,p=>{
    p.profile([white,hairs[k],hairs[k]],0,0,7,[[15,15,17],[20,15,17],[25,13,14],[28,6,8]]);
    p.diamond(red,0,17,15.8,5,5);
    for(const s of sides) p.sheet(white,[0,20,-14],[0,14,-15],[s*13,5,-28]);
    if(name!=='bearer') p.profile([gold,color],0,-7,6,[[24,7],[30,10],[40,6]]);
  });
  return a;
}

const rect=(x,y,z,w,d)=>[[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],
  [x-w/2,y,z-d/2],[x-w/2,y,z+d/2]];

// 神輿の飾り：屋根の筋と鋲、巴紋、軒の垂木、隅の蕨手と房、鈴、欄干、鳥居、担ぎ棒の綱
function shrineTrim(b) {
  const h0=b.hard; b.hard=true;
  const L=(c,p,r,n=6)=>rope(b,c,p,r,n), O=(c,x,y,z,r,q=r,w=r)=>orb(b,c,x,y,z,r,q,w,12,8);
  const top=(u,v,t)=>{ const r=95+(29-95)*t, e=Math.max(Math.abs(u),Math.abs(v)), k=Math.min(Math.abs(u),Math.abs(v))/(e||1); return [u*r,214+43*t+15*k+1.6,v*r]; };
  for(const [a,d] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
    L(gold,Array.from({length:7},(_,i)=>top(a,d,i/6)),3.4,8);
    L(gold,Array.from({length:14},(_,j)=>{ if(j<2) return [a*(88+j*8),225,d*(88+j*8)]; const i=j-2, t=i/11, q=t*4.2, r=11*(1-.7*t); return [a*(95+8+r*sin(q)*.7),228+10-r*cos(q),d*(95+8+r*sin(q)*.7)]; }),t=>3*(1-.6*t),7);
    const x=a*93, z=d*93;
    L(red,[[x,212,z],[x,196,z]],1.6); O(gold,x,192,z,5); L(red,[[x,188,z],[x,166,z]],t=>4+3*t,9); L(gold,[[x,184,z],[x,181,z]],5.4,9);
  }
  for(let f=0;f<4;f++) {
    const T=([u,y,w])=>[[u,y,w],[w,y,-u],[-u,y,-w],[-w,y,u]][f];
    for(let i=-4;i<=4;i++) { const u=i/5; L(0x34353f,Array.from({length:5},(_,j)=>T(top(u,1,j/4))),1.1,5); O(gold,...T([u*93,212+15*Math.abs(u),94.5]),2.6); L(red,[T([u*78,203,50]),T([u*88,205+12*Math.abs(u),90])],2.2,5); }
    // 三つ巴の代わりの、丸に花の紋
    const m=T(top(0,1,.45)), n=T([0,.84,.55]); for(let i=0;i<5;i++) { const a=i*tau/5, w=T([9*sin(a),7*cos(a)*.55,-7*cos(a)*.84]); O(gold,m[0]+w[0]+n[0],m[1]+w[1]+n[1],m[2]+w[2]+n[2],3.6); }
    // 欄干と鳥居
    for(let i=-4;i<=4;i++) L(red,[T([i*15.5,146,65]),T([i*15.5,163,65])],1.7,6); L(red,[T([-68,163,65]),T([68,163,65])],2.4,7); L(gold,[T([-66,155,65]),T([66,155,65])],1.2,5); O(gold,...T([66,167,65]),4.2,5.4);
    for(const s of sides) L(red,[T([s*19,146,60]),T([s*17,184,60])],2.6,8); L(red,[T([-26,186,60]),T([0,184,60]),T([26,186,60])],3,8); L(red,[T([-21,176,60]),T([21,176,60])],1.8,6);
    // 注連縄と紙垂、鈴
    L(bone,Array.from({length:13},(_,i)=>{ const t=i/12*2-1; return T([t*46,202-9*(1-t*t),56]); }),t=>2.2+1.6*sin(PI*t),8);
    for(const u of [-24,0,24]) { let q=[u,195-7*(1-(u/46)**2),59]; for(let i=0;i<4;i++) { const e=[u+(i%2?-3:3),q[1]-6,59+i*.4]; b.face(white,T([q[0]-2.6,q[1],q[2]]),T([e[0]-2.6,e[1],e[2]]),T([e[0]+2.6,e[1],e[2]]),T([q[0]+2.6,q[1],q[2]])); q=e; } }
    O(gold,...T([-46,192,58]),5.5); O(gold,...T([46,192,58]),5.5);
  }
  for(const s of sides) for(const d of sides) { L([red,white][s>0?0:1],Array.from({length:40},(_,i)=>{ const a=i*.95; return [s*43+11.5*sin(a),104+11.5*cos(a),d*(96+i*1.25)]; }),1.9,6); for(let i=0;i<3;i++) L(gold,Array.from({length:17},(_,j)=>[s*43+10*sin(j*PI/8),104+10*cos(j*PI/8),d*(196+i*5)]),1.1,5); }
  // 鳳凰：胴と首、とさか、三段の風切り羽、尾
  O(gold,0,291,0,10,9,15); L(gold,[[0,295,9],[0,309,18],[0,321,15],[0,325,21]],t=>5.5-3*t,9); O(gold,0,326,20,4.6,4.4,5.4); L(orange,[[0,326,24],[0,324,32]],t=>2*(1-t)+.3,6);
  for(let i=0;i<3;i++) L(red,[[0,329,19-i*3],[0,336-i,17-i*5]],t=>1.6*(1-t)+.4,5);
  for(const s of sides) for(let i=0;i<9;i++) { const t=i/8, q=[s*(14+44*Math.min(1,t*1.4)),302+20*t,3-6*t]; L(i%2?gold:lemon,[[s*7,294,2],q,[q[0]+s*(6+20*t),q[1]+13-26*(1-t),-14-10*t]],u=>2.7*(1-.6*u),6); }
  for(let i=-3;i<=3;i++) L(i%2?lemon:gold,[[i*1.5,292,-12],[i*6,308,-30],[i*10,330-Math.abs(i)*4,-37],[i*12,338-Math.abs(i)*6,-30]],u=>3*(1-.55*u),6);
  b.hard=h0;
}

function shrine(b) {
  for (const s of sides) {
    b.box(wood,s*43,104,0,16,16,434);
    for (const d of sides) b.box(gold,s*43,104,d*218,17,17,18);
  }
  b.loft([ink,gold,red],[rect(0,112,0,140,148),rect(0,124,0,140,148),
    rect(0,133,0,151,159),rect(0,146,0,132,140)]);
  b.box(red,0,180,0,96,75,100);
  for (const s of sides) for (const d of sides) b.box(gold,s*48,180,d*50,14,76,14);
  for (const s of sides) {
    const z = s*51;
    b.face(navy,[-28*s,146,z],[28*s,146,z],[28*s,205,z],[-28*s,205,z]);
    b.face(gold,[-3*s,146,z+s],[3*s,146,z+s],[3*s,205,z+s],[-3*s,205,z+s]);
    const x = s*49;
    b.face(gold,[x,153,0],[x,176,-s*24],[x,199,0],[x,176,s*24]);
  }
  // Swept corners and a double gold lip around the lacquered roof.
  function eaves(y,r) {
    return [[r,y+15,r],[r,y,0],[r,y+15,-r],[0,y,-r],
      [-r,y+15,-r],[-r,y,0],[-r,y+15,r],[0,y,r]];
  }
  b.loft([gold,ink,gold],[eaves(203,93),eaves(214,95),eaves(257,29),eaves(265,30)]);
  b.profile([gold,lemon],0,0,6,[[265,11],[289,23],[309,5]]);
  if(!HI) for (const s of sides) {
    b.beam(gold,[0,285,0],[s*46,313,-12],9);
    b.beam(lemon,[0,284,0],[s*32,313,-22],6);
  }
  if(!HI) b.beam(gold,[0,297,3],[0,309,24],9);
  if(HI) shrineTrim(b);
}

function mikoshi(r,v) {
  const palanquin=r.joint(r.origin,'mikoshi');
  r.dress(palanquin,shrine);
  // The new shoulders sit higher. Shorten the shrine above its bearers.
  palanquin.scale.y=.95;
  const coat=[0x1550ba,0x8b38bf,0x00878a][v];
  for(let i=0;i<4;i++) {
    const s=i%2?1:-1, z=i<2?144:-144;
    const a=festivalCoat(r,'bearer',s*74,z,(v+i)%3,coat,'wrap');
    const inside=s<0?a.right:a.left, outside=s<0?a.left:a.right;
    a.act((t,moving)=>{
      const phase=t*(moving?8.6:2.3);
      const swing=step(a,phase,moving,26,19);
      const hip=a.body.position;
      hip.y-=moving?5*swing*swing:0;
      a.body.rotation.set(.04,0,0);
      a.grip(inside,-s*33,hip.y+58,37);
      outside.position.set(s*43,6+8*swing*swing,13-s*29*swing);
      a.head.rotation.y+=.22*s;
      if(!i) palanquin.position.set(.95*hip.x,.95*(hip.y+58)-104*palanquin.scale.y,0);
    });
  }
}

// The snare travels with the belt. At the bottom of each alternating stroke
// the stick tip meets the skin at y=24 in that same frame.
function snare(r,a,color) {
  r.dress(a.body,p=>{
    for(const s of sides) p.sheet(white,[s*15-3,48,11],[s*15+3,48,11],
      [s*17+3,19,35],[s*17-3,19,35]);
    p.profile([gold,color,gold,white],0,53,10,[[-11,30],[-7,30],[18,30],[22,31],[24,29]]);
    if(HI) lacing(p,'y',30,18.5,-7.5,9,bone,silver);
    else for(let i=0;i<10;i++) {
      const u=tau*i/10;
      p.beam(bone,[30*sin(u),-7,53+30*cos(u)],[30*sin(u),19,53+30*cos(u)],1.6,1.6,3,false);
    }
  });
  for(const s of sides) {
    const hand=s<0?a.left:a.right;
    r.dress(hand,p=>p.beam(honey,[s*5,0,-8],[-s*22,0,32],2.8,1.9,5));
  }
  return (phase,moving)=>{
    const beat=sin(2*phase)*(moving?1:.07);
    for(let j=0;j<2;j++) {
      const s=2*j-1, hand=j?a.right:a.left, up=.5+.5*s*beat;
      hand.position.set(s*33,33+13*up,32-5*up);
      hand.rotation.x=.266-1.04*up;
    }
  };
}

// Each streamer has a gold fold and a free tail that trails the wrist.
function streamer(r,hand,s,c) {
  const fold=r.joint(hand,'fold',s*9,41,-17);
  const tail=r.joint(fold,'tail',s*5,6,-34);
  if(HI) {
    // なめらかにねじれるリボン。先は燕尾に割る
    const strip=(p,C,E,w0,w1,twist,end,T0,T1)=>{ const n=14, at=(i,k)=>{ const t=i/n, u=t*t, q=E.map((e,j)=>(u*t-2*u+t)*T0[j]+(3*u-2*u*t)*e+(u*t-u)*T1[j]), b=sin(PI*t)**2, W=(w0+(w1-w0)*t)*k, a=twist*b; return [q[0]+W*cos(a),q[1]-W*sin(a)*.4,q[2]+W*sin(a)*.7]; };
      for(let i=0;i<n;i++) for(let j=0;j<4;j++) { const k=-1+j/2, C1=shade(j===0||j===3?lemon:C,.92+.1*sin(i*.7+j)); let a=at(i,k), b=at(i,k+.5), d=at(i+1,k+.5), e=at(i+1,k); if(end&&i>n-5) { const cut=(q,u)=>{ const f=(1-Math.abs(u))*(i>n-2?1:.0); return [q[0]-E[0]/n*f*3,q[1]-E[1]/n*f*3,q[2]-E[2]/n*f*3]; }; if(i===n-1) { d=cut(d,k+.5); e=cut(e,k); } } p.sheet(C1,a,b,d,e); } };
    r.dress(hand,p=>strip(p,c,[s*9,41,-17],5,11,.7*s,false,[s*4,46,4],[s*7,24,-26])); r.dress(fold,p=>strip(p,c,[s*5,6,-34],11,12,-.8*s,false,[s*7,24,-26],[s*6,-13,-39])); r.dress(tail,p=>strip(p,c,[s*7,-32,-43],12,9,.9*s,true,[s*6,-13,-39],[s*8,-44,-34]));
  } else {
  r.dress(hand,p=>{
    p.sheet(c,[-4,0,-3],[4,0,3],[s*6+10,26,6],[s*6-10,26,-6]);
    p.sheet(c,[s*6-10,26,-6],[s*6+10,26,6],[s*9+11,38,-17],[s*9-11,44,-17]);
  });
  r.dress(fold,p=>p.sheet(lemon,[-11,3,0],[11,-3,0],[s*5+12,2,-34],[s*5-12,10,-34]));
  r.dress(tail,p=>{
    p.sheet(c,[-12,4,0],[12,-4,0],[11,-10,-25],[-14,-6,-25]);
    p.sheet(c,[-14,-6,-25],[11,-10,-25],[s*7,-32,-43]);
  });
  }
  return (u,w)=>{
    fold.rotation.x=.54*w*sin(u-.6);
    tail.rotation.x=.72*w*sin(u-1.3);
  };
}

function dancers(r,v) {
  const leader=festivalCoat(r,'drummer',0,142,v,dyes[v],'wrap');
  const beat=snare(r,leader,red);
  leader.act((t,moving)=>{
    const phase=t*(moving?7.8:2);
    step(leader,phase,moving,26,18);
    beat(phase,moving);
  });
  const ribbons=[pink,0x00c4db,orange];
  for(let i=1;i<=2;i++) {
    const k=(v+i)%3, a=festivalCoat(r,'dancer',0,142-i*147,k,dyes[k],'wrap');
    const left=streamer(r,a.left,-1,ribbons[k]), right=streamer(r,a.right,1,ribbons[(k+1)%3]);
    a.act((t,moving)=>{
      const phase=t*(moving?7.8:2), w=moving?1:.09, u=phase+i*PI;
      const swing=step(a,phase,moving,29,26);
      a.body.position.y-=6*swing*swing;
      a.body.rotation.set(.06,.24*w*cos(u),.13*w*sin(u));
      a.head.rotation.set(-.19,-.26*w*cos(u),-.12*w*sin(u));
      for(let j=0;j<2;j++) {
        const s=2*j-1, hand=j?a.right:a.left, angle=.27+s*.92*w*sin(u);
        hand.position.set(s*(25+50*cos(angle)),46+54*sin(angle),14+10*s*w*cos(u));
        hand.rotation.set(-.14,.27*w*cos(u),-.17*s+.5*w*sin(u));
      }
      left(u,w);
      right(u+PI,w);
    });
  }
}

function lanterns(r,v) {
  for(let i=0;i<3;i++) {
    const k=(i+v)%3, s=i?1:-1, z=i===0?0:i===1?149:-149;
    const a=festivalCoat(r,'carrier',0,z,k,dyes[k],'lantern',i>0,i?'L':'R');
    r.dress(a.head,p=>p.profile(red,0,-1,8,[[16,15,17],[21,15,17]],false));
    const hand=i?a.right:a.left, free=i?a.left:a.right;
    r.dress(hand,p=>{
      if(HI) {   // 丸い竹竿。節があり、先で横木を縄で縛る
        rope(p,wood,[[0,-26,0],[0,20,0],[0,70,0],[0,121,0]],t=>3.7-.7*t,12); rope(p,wood,[[-s*9,114,0],[s*20,115.4,0],[s*51,114,0]],t=>3-.6*t,12);
        for(const y of [-16,14,42,70,96]) rope(p,oak,[[0,y,0],[0,y+1.6,0]],4,12);
        for(let i=-2;i<=2;i++) rope(p,bone,Array.from({length:13},(_,j)=>{ const a=j/12*tau; return [4.2*cos(a),114+i*1.7,4.6*sin(a)]; }),.9,5);
        return;
      }
      p.beam(wood,[0,-24,0],[0,116,0],3.8);
      p.beam(wood,[0,114,0],[s*51,114,0],3.8);
    });
    const lamp=r.joint(hand,'lamp',s*48,114);
    r.dress(lamp,p=>{
      p.beam(ink,[0,-19,0],[0,0,0],2);
      p.profile([ink,red,orange,0xffb439,lemon,0xffa021,red,ink],0,0,10,
        [[-91,13],[-84,14],[-76,25],[-65,32],[-54,35],[-43,33],[-32,28],[-24,15],[-17,14]]);
      p.profile([red,gold],0,0,6,[[-114,7],[-96,3],[-90,5]]);
      if(HI) {   // 竹ひごの輪。紙がひごの間で少しへこむ
        const S=[[-84,14],[-76,25],[-65,32],[-54,35],[-43,33],[-32,28],[-24,15]], R=y=>{ let i=1; while(i<6&&y>S[i][0]) i++; const [a,u]=S[i-1],[b,v]=S[i]; return u+(v-u)*(y-a)/(b-a); };
        for(let j=0;j<11;j++) { const y=-79+j*4.9; rope(p,0xb8431f,Array.from({length:37},(_,i)=>{ const a=i/36*tau; return [R(y)*.995*sin(a),y,R(y)*.995*cos(a)]; }),.75,5); }
      } else for(const d of sides) {
        p.profile(0xc33f22,0,0,10,[[-55+d*11,33.6],[-53+d*11,33.6]],false);
      }
    });
    a.act((t,moving)=>{
      const phase=t*(moving?7.2:1.9)*(i?1.28:1), u=phase+1.8*i;
      const swing=step(a,phase,moving,i?29:26,i?19:15);
      hand.position.set(s*39,21+2*cos(phase),30);
      hand.quaternion.copy(a.body.quaternion).invert();
      free.position.set(-s*36,-9+7*swing*swing,12+s*27*swing);
      lamp.rotation.set(sin(u)*(moving ? .51:.055),0,cos(u)*(moving ? .13:.025));
    });
  }
}

function bassDrum(r,a,trim) {
  r.dress(a.body,p=>{
    for(const s of sides) p.sheet(white,[s*14-4,48,11],[s*14+4,48,11],
      [s*22+4,24,32],[s*22-4,24,32]);
    p.barrel([gold,navy,trim,white],0,3,12,[[30,43],[36,44],[77,44],[83,44],[84,41]]);
    for(let i=0;i<5;i++) {
      const u=i*tau/5;
      const star=(angle,r)=>[r*sin(angle),3+r*cos(angle),85];
      p.face(red,star(u,0),star(u+.63,11),star(u,28),star(u-.63,11));
    }
    if(HI) lacing(p,'z',44,77,36,10,bone);
    else for(let i=0;i<12;i++) {
      const u=i*tau/12;
      p.beam(gold,[44*sin(u),3+44*cos(u),36],[44*sin(u),3+44*cos(u),77],2,2,3,false);
    }
  });
  r.dress(a.left,p=>{
    if(HI) rope(p,honey,[[0,0,-9],[2,0,8],[5,0,28],[10,0,37],[20,0,39],[32,0,39]],2.5,12);
    else {
    p.beam(honey,[0,0,-8],[6,0,39],3.6);
    p.beam(gold,[6,0,39],[32,0,39],3.6);
    }
    p.profile(trim,32,39,7,[[-10,0],[-5,9.5],[5,9.5],[10,0]]);
  });
  a.right.position.set(44,6,41);
  return (u,moving)=>{
    const up=.5+.5*cos(u)*(moving?1:.08);
    a.left.position.set(-49,18+15*up,54-3*up);
    a.left.rotation.set(-.29*up,-.48*up,0,'YXZ');
  };
}

function horn(r,a) {
  const brass=r.joint(a.head,'brass',0,5,13);
  r.dress(brass,p=>{
    // Turn the lip back into the bell, with a dark throat.
    if(HI) hornwork(p);
    p.barrel(HI?[0xe2a838,0xe2a838,0xe2a838,0xeab84c,0xf0c860,0xa8742a,0x4a3014]:[gold,honey,gold,lemon,gold,wood,ink],0,0,HI?24:10,
      [[0,4],[9,3],[48,5],[83,13],[107,27],[108,23],[83,10],[68,0]]);
    if(!HI) p.barrel(gold,0,-15,6,[[16,3],[52,4]]);
    if(!HI) for(const z of [17,51]) p.beam(gold,[0,-15,z],[0,0,z],4);
    for(let j=0;j<3;j++) {
      p.profile([honey,silver],0,26+j*8,5,[[-12,4],[7,4],[10,4]]);
    }
  });
  return (u,moving)=>{
    a.head.rotation.set(-.07,0,0);
    const angle=-.12+(moving ? .18:.02)*sin(u);
    brass.rotation.x=angle;
    for(let j=0;j<2;j++) {
      const hand=j?a.right:a.left;
      hand.position.set(j?7:-7,j?5:-12,j?29:21).applyQuaternion(brass.quaternion)
        .add(brass.position).applyQuaternion(a.head.quaternion).add(a.head.position);
    }
  };
}

function band(r,v) {
  const trim=[gold,white,0x63eafa][v];
  for(let i=0;i<4;i++) {
    const a=festivalCoat(r,'band',i%2?53:-53,i<2?98:-98,(i+v)%3,red,'band');
    r.dress(a.head,p=>{
      p.profile([ink,navy,red,gold],0,0,8,[[15,18,20],[19,19,20],[22,17,18],[43,21,21],[47,21,21]]);
      if(HI) p.profile(ink,0,0,8,[[46.6,19],[47.6,18.6]],'end');
      p.barrel(ink,0,16,6,[[10,18,3],[30,13,1,-2]],'end');
      p.diamond(gold,0,32,20,12,18);
      if(HI) shako(p,trim);
      else p.profile([gold,trim,trim],0,0,6,[[39,3,3,8],[53,8,7,5],[68,7,9,-4],[80,0,0,-17]]);
    });
    const play=i===0?bassDrum(r,a,trim):i===3?snare(r,a,navy):horn(r,a);
    a.act((t,moving)=>{
      const phase=t*(moving?9:2.1);
      step(a,phase,moving,32,23);
      a.body.rotation.y*=.43;
      play(phase,moving);
    });
  }
}

// Five folded petals and a raised centre, facing out from the car or upwards.
function flower(b,x,y,z,side,r,c) {
  const point = (a,radius,h) => {
    const u = sin(a)*radius, v = cos(a)*radius;
    if (side === 'up') return [x+u,y+h,z-v];
    return side ? [x+side*h,y+v,z-side*u] : [x+u,y+v,z+h];
  };
  for (let i=0; i<5; i++) {
    const a = i*2*PI/5;
    b.face(c,point(a,0,-1),point(a+.63,r*.49,2),point(a+.28,r,9),point(a-.28,r,9));
    b.face(c,point(a,0,-1),point(a-.28,r,9),point(a-.63,r*.49,2));
    b.face(gold,point(a,0,13),point(a+.63,r*.38,7),point(a-.63,r*.38,7));
  }
}

function festivalFloat(r,v) {
  const c=[pink,0x9751ef,0x008edd][v];
  const car=r.joint(r.origin,'float');
  r.dress(car,b=>{
    for(const s of sides) for(const d of sides) {
      const x=107*d, z=126*s;
      b.loft(ink,[-11,11].map(dx=>Array.from({length:12},(_,i)=>
        [x+dx,38+38*cos(tau*i/12),z+38*sin(tau*i/12)])));
    }
    if(HI) return floatBody(b,c,[white,pink,lemon,0xff6229,0xf7a8c4]);
    b.loft([navy,gold,c,gold],[rect(0,51,0,180,360),rect(0,75,0,198,378),
      rect(0,86,0,222,407),rect(0,112,0,222,407),rect(0,119,0,227,410)]);
    b.loft([jade,white,gold],[rect(0,119,0,174,305),rect(0,135,0,174,305),
      rect(0,155,0,174,305),rect(0,161,0,182,312)]);
    b.loft([c,gold],[rect(0,161,0,120,140),rect(0,184,0,120,140),rect(0,191,0,134,155)]);
    const petals = [white,pink,lemon,0xff6229,white];
    for (const s of sides) {
      if(!HI) for (const d of sides) flower(b,s*43,161,d*114,'up',36,s*d>0 ? pink : white);
      for (let i=-2; i<=2; i++) flower(b,s*113,107,i*74,s,35,petals[(i+2+v)%5]);
      for (let i=-1; i<=1; i++) {
        const z = i*87;
        b.face(c,[s*88,154,z-s*36],[s*88,154,z+s*36],[s*88,122,z]);
      }
      b.box(wood,s*82,218,-131,7,203,7);
      b.box(gold,s*82,320,-131,13,13,13);
    }
    flower(b,0,107,205,0,44,white);
  });
  for(const s of sides) {
    const axle=r.joint(car,'axle',0,38,126*s);
    r.dress(axle,p=>{
      for(const d of sides) {
        const x=107*d;
        p.beam(navy,[x+d*11,0,0],[x+d*12,0,0],30,30,10,'end');
        for(let i=0;i<3;i++) p.box(gold,x+d*13,0,0,2,54,6,i*PI/3);
        p.beam(red,[x+d*14,0,0],[x+d*17,0,0],10,8,8,'end');
      }
    });
    const flag=r.joint(car,'flag',s*82,309,-131);
    r.dress(flag,p=>{
      if(HI) pennant(p,s>0?red:c,lemon,s);
      else for(let i=0;i<3;i++) {
        const edge=(j,h)=>[s*13*sin(j*1.9),h*(1-j*.25),-j*32];
        p.sheet(i===1?lemon:s>0?red:c,edge(i,0),edge(i,-65),edge(i+1,-65),edge(i+1,0));
      }
    });
    r.motions.push((t,moving)=>{
      if(moving) axle.rotation.x=t*4.2;
      flag.rotation.y=s*(.49+sin(t*(moving?10.4:3.2)+s)*(moving ? .36:.06));
    });
  }
  const a=festivalCoat(r,'rider',0,0,v,c,'rider',false,'LR');
  a.base.position.y=191;
  a.base.scale.setScalar(.88);
  r.dress(a.head,p=>{
    p.profile(gold,0,0,8,[[16,18,19],[22,19,19]],false);
    for(let i=0;i<8;i++) {
      const tip=(j,h)=>[19*sin(tau*j/8),h,19*cos(tau*j/8)];
      p.sheet(gold,tip(i-.5,22),tip(i+.5,22),tip(i,i%2?30:36));
    }
    flower(p,-11,21,17,0,12,pink);
  });
  if(!HI) r.dress(a.right,p=>{
    for(let i=-1;i<=1;i++) p.beam(skins[v],[3*i,4,0],[4*i,15-Math.abs(i)*2,0],2.3,1.6,4);
    p.beam(skins[v],[-4,0,0],[-10,8,1],3,2);
  });
  a.act((t,moving)=>{
    const phase=t*(moving?6.5:2), wave=sin(phase)*(moving?1:.13);
    a.body.position.y=75+1.5*cos(phase);
    a.body.rotation.set(-.06,.28*sin(.5*phase),-.07*wave);
    a.head.rotation.set(-.14,.45*sin(.5*phase),.07);
    a.left.position.set(-58,13,21);
    a.right.position.set(50+19*wave,90+4*cos(phase),17);
    a.right.rotation.z=-.91*wave;
  });
}

// Travelling crew. As in construct.js, each trade has a fixed outfit and load.
/** 前掛け。胴とすそのひだの丸みに沿わせ、上着が突き抜けないようにする */
function workApron(p,c,strap,hem,belt) {
  const surf=(x,y,o)=>{ if(y>=9) return bz(x,y)+o; const t=min(1,(9-y)/(9-hem)), w=20+7*t, d=16+10*t; return d*Math.sqrt(max(.05,1-(x/w)**2))+o; };
  const at0=p.positions.length/3, M=FULL?16:8, N=FULL?12:6, Y=k=>37-60*k/M, half=y=>y>14?11.5+(37-y)*.12:15.5+(14-y)*.13;
  const at=(k,i,o=2.8)=>{ const y=Y(k), u=i/N*2-1, x=u*half(y); return [x,y,surf(x,y,o)+(y<9?.5*sin(i*1.9+.4)*(9-y)/30:0)]; }, h=p.hard; p.hard=true;
  for(let k=0;k<M;k++) for(let i=0;i<N;i++) { const q=[at(k+1,i),at(k+1,i+1),at(k,i+1),at(k,i)]; p.face(shade(c,.96+.05*sin(i*1.9)),...q); if(FULL||k>M*.6) p.face(shade(c,.55),...q.map(([x,y,z])=>[x,y,z-.7]).reverse()); }
  const edge=[]; for(let k=0;k<=M;k++) edge.push(at(k,0,3)); for(let i=1;i<=N;i++) edge.push(at(M,i,3)); for(let k=M-1;k>=0;k--) edge.push(at(k,N,3)); for(let i=N-1;i>=0;i--) edge.push(at(0,i,3)); rope(p,shade(c,.7),edge,.75,FULL?5:3);
  for(const s of sides) { figStrip(p,strap,[[s*15,51.5],[s*12.5,44],[s*10,35]],3.8,3.2); const z=surf(s*9.8,35,4); rope(p,gold,Array.from({length:11},(_,i)=>{ const a=tau*i/10; return [s*9.8+1.5*sin(a),35+1.5*cos(a),z]; }),.5,4); }
  rope(p,belt,Array.from({length:13},(_,i)=>{ const x=(i/6-1)*17.4; return [x,11-.4*Math.abs(x)*.1,surf(x,11,3.6)]; }),1.5,FULL?7:4);   // 腰ひも。後ろは上着の革帯に続く
  const pocket=(x0,x1,y0,y1)=>{ const q=(x,y)=>[x,y,surf(x,y,3.7)], n=6; for(let i=0;i<n;i++) { const a=x0+(x1-x0)*i/n, b=x0+(x1-x0)*(i+1)/n; p.face(shade(c,1.14),q(a,y0),q(b,y0),q(b,y1),q(a,y1)); } rope(p,shade(c,.66),[q(x0,y1),q(x0,y0),q((x0+x1)/2,y0-.6),q(x1,y0),q(x1,y1),q((x0+x1)/2,y1),q(x0,y1)],.5,FULL?4:3); };
  pocket(-7,7,19,29); pocket(-14,-2,-10,1); pocket(2,14,-10,1);
  rope(p,honey,[[4,25,surf(4,25,4.6)],[4.4,33.4,surf(4,33,4.6)]],1,6); rope(p,ink,[[4.4,33.4,surf(4,33,4.6)],[4.5,35,surf(4,35,4.4)]],t=>1-.8*t,6);   // 胸の鉛筆
  if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);   // 薄い布は間引くと破れる
  p.hard=h;
}

function builder(r,era) {
  const shirt=[0xb37038,0xffedbd,teal,0x367ba5,orange,white][era];
  const skin=[0xd78456,0x995033,0xffba81,0xd78456,0x995033,iron][era];
  const robot=era===5, wild=era===0;
  const a=person(r,builders[era],0,0,shirt,skin,wild?oak:ink,{
    scale:.86,covered:era>=2,wild,robot,trim:robot?teal:leather,
    pants:wild?skin:robot?white:navy,boots:wild?oak:robot?iron:leather,
    sleeve:wild?skin:shirt,cuff:robot?teal:era===4?navy:skin,
    gloves:era===4?leather:skin,hem:era<2?-23:-13
  });
  r.dress(a.body,p=>{
    if(wild) {
      p.profile([oak,honey],0,0,7,[[35,26,18],[46,30,20],[54,15,13]],false);
      for(let i=-2;i<=2;i++) p.beam(i%2?honey:oak,[i*8,39,16-Math.abs(i)*2],
        [i*9,28+i%2*5,17-Math.abs(i)*2],5,0,3,false);
      p.diamond(bone,0,41,19,7,13);
    } else if(era<=3) {
      const apron=era===1?0x955335:era===2?wood:navy;
      if(HI) { workApron(p,apron,era===1?red:shade(apron,.8),era<2?-23:-13,era===3?iron:oak); return; }
      for(const s of sides) p.beam(era===1?red:apron,[s*15,50,11],[s*9,27,17],3.3,3.3,4,false);
      p.face(apron,[-19,-21,21],[19,-21,21],[12,36,17],[-12,36,17]);
      p.patch(era===3?iron:oak,0,10,20,32,6);
      p.patch(gold,0,10,20.4,8,5);
      p.patch(era===3?blue:honey,-4,24,19,12,3);
    } else if(era===4) {
      const lime=0xeaff80;
      if(HI) {   // 反射材つきの安全ベスト
        for(const s of sides) { figStrip(p,lime,[[s*14.5,51],[s*12,39],[s*11.6,16]],[9,12.4],2.6); figStrip(p,silver,[[s*13.2,45],[s*12,38],[s*11.6,18]],2.6,3.2); p.beam(lime,[s*13,50,-13],[s*12,14,-16.4],6,2.4,8,false); }
        const loop=(y,r,c)=>rope(p,c,Array.from({length:41},(_,i)=>{ const a=tau*i/40; return [21.2*sin(a),y,17.4*cos(a)]; }),r,6);
        p.hard=true; for(let i=0;i<4;i++) loop(15.6+i*2.5,1.7,i===1||i===2?silver:lime); p.hard=false; return;
      }
      p.profile(lime,0,0,6,[[16,21,17],[23,22,18]],false);
      for(const s of sides) {
        p.beam(lime,[s*14,49,12],[s*9,13,15],4,4,4,false);
        p.beam(lime,[s*14,49,-12],[-s*10,13,-15],4,4,4,false);
      }
      p.patch(navy,0,33,16,9,25);
      p.patch(silver,0,21,16.2,29,2);
    } else {
      p.barrel([iron,teal],0,32,6,[[9,20,16],[20,17,13],[22,12,10]],'end');
      p.patch(mint,0,33,22.3,16,4);
      p.box(iron,0,27,-19,27,35,13);
      if(HI) {
        for(let i=0;i<5;i++) p.box(ink,0,16+i*5,-26,19,2,2);          // 背中の放熱口
        for(const s of sides) { p.box(silver,s*10,46,-20,5,5,9); p.beam(ink,[s*11,18,-20],[s*17,9,-9],1.7,1.7,8); }
        for(let i=0;i<8;i++) { const a=(i+.5)*tau/8; p.box(silver,15.6*sin(a),32+12.6*cos(a),20.4,2.2,2.2,1.6); }   // 胸の丸ふたの留めねじ
        for(const s of sides) p.box(s<0?gold:mint,s*17,13,14,5,3,2);
        for(let i=0;i<3;i++) p.box(ink,-6+i*6,2,17.6,3.4,5,1.6);
      }
    }
  });
  r.dress(a.head,p=>{
    if(era===1) p.profile(gold,0,-1,7,[[16,15,17],[20,15,17]],false);
    if(era===2) p.profile([oak,red,red],0,0,7,[[15,17,19],[19,18,19],[27,17,17,-4],[31,7,9,-9]]);
    if(era===3) {
      p.profile([navy,iron,iron],0,0,7,[[15,15,17],[19,17,19],[25,20,22,2],[30,10,13,-5]]);
      p.barrel(ink,0,16,5,[[9,15,2],[29,11,1,-2]],'end');
    }
    if(era===4 && HI) helmet(p,gold);
    else if(era===4) {
      p.profile([orange,gold,gold],0,3,8,[[14,24,32],[18,25,33],[20,19,22,-3],[30,11,13,-4]]);
      p.beam(gold,[0,30,-11],[0,29,15],4);
    }
    if(robot) {
      p.profile([iron,white,silver],0,0,6,[[-5,15,14],[0,21,20],[19,22,20],[25,15,16]]);
      p.barrel(teal,0,10,6,[[14,20,10],[23,17,8]],'end');
      p.patch(ink,0,10,23.2,26,9);
      p.patch(mint,-3,11,23.5,15,4);
      for(const s of sides) p.beam(teal,[s*19,10,0],[s*24,10,0],8,7,HI?14:5,'end');
      if(HI) {
        for(const s of sides) { p.beam(ink,[s*24,10,0],[s*25,10,0],4.6,4.6,12); p.box(silver,s*8,1,19.5,2.4,2.4,1.6); }
        p.beam(iron,[13,22,-6],[15,37,-8],1.3,.9,8); p.box(red,15.2,38.5,-8.2,3.6,3.6,3.6);
        p.box(silver,0,25.6,-1,3,1.6,27); for(let i=0;i<4;i++) p.box(ink,-6+i*4,-1.5,16.4,2,3.4,1.6);   // 頭の継ぎ目と声の口
      }
    }
  });

  const job=[woodwork,masonry,woodwork,ironwork,excavate,technician][era](r,a,era);
  a.act((t,walking)=>{
    const swing=step(a,10*t,walking,28,16);
    if(walking) {
      a.body.rotation.set(.085,.085*swing,.025*cos(10*t));
      a.head.rotation.x=-.06+.03*cos(10*t);
    } else {
      a.feet[0].position.set(-15,10,12);
      a.feet[1].position.set(16,10,-14);
    }
    job(t,walking,swing);
  });
}

// The shoulder load becomes the workpiece. Keep the sawing line fixed
// across the plank, and time the hammer's wrist turn to land on the top log.
function woodwork(r,a,era) {
  const saw=era===2, load=r.joint(a.base,'cargo');
  const tool=r.joint(a.base,saw?'saw':'stone hammer');
  r.dress(load,p=>{
    if(saw) {
      p.box(honey,0,0,0,27,15,189);
      p.box(wood,0,0,88,27.4,15.4,5);
    } else {
      for(const [x,y,c] of [[-10,-6,oak],[10,-6,wood],[0,10,0x865031]]) {
        if(HI) {   // 樹皮のうね、年輪の見える切り口
          const at0=p.positions.length/3; p.hard=true; const n=FULL?22:10, at=(z,r)=>bore(x,y,z,r,n).map(([u,v,w],i)=>{ const q=1+(r>10?.035*sin(i*2.4+z*.05)+.03*(i%2):0); return [x+(u-x)*q,y+(v-y)*q,w]; });
          p.loft((k,i)=>[c,0x6b3a24,c,0x7d4a2e,c,0x74422a,0x5f3422][(i*3)%7],(FULL?[-81,-50,-18,14,48,81]:[-81,81]).map(z=>at(z,11)),false);
          const end=z=>(FULL?[[11,0],[10,.6],[7.4,.6],[6.8,.6],[4.4,.6],[3.8,.6],[.02,.6]]:[[11,0],[10,.6],[6,.6],[.02,.6]]).map(([r,o])=>at(z+Math.sign(z)*o,r));
          const tone=[oak,honey,0xb5783f,0xe0ab68,0xb5783f,honey]; p.loft(tone,end(81),false); p.loft(k=>tone[(FULL?5:2)-k],end(-81).reverse(),false);
          if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);
          p.hard=false; continue;
        }
        const ring=z=>bore(x,y,z,11,5);
        p.loft(c,[ring(-81),ring(81)],false);
        for(const s of sides) {
          const end=ring(81*s);
          if(s<0) end.reverse();
          for(let i=2;i<5;i++) p.face(honey,end[0],end[i-1],end[i]);
        }
      }
      if(HI) {   // 三本を締める縄。二巻きして、上で結ぶ
        const C=[[-10,-6],[10,-6],[0,10]], hull=(z,r)=>Array.from({length:49},(_,i)=>{ const a=i*tau/48, q=C.reduce((m,v)=>v[0]*cos(a)+v[1]*sin(a)>m[0]*cos(a)+m[1]*sin(a)+1e-6?v:m); return [q[0]+r*cos(a),q[1]+r*sin(a),z+.8*sin(a*2)]; });
        p.hard=true;
        for(const z of [-31,33]) { for(const o of [-2.4,.1,2.6]) rope(p,o===.1?0xe3c48a:0xc9a56a,hull(z+o,12.2),1.35,6); orb(p,0xc9a56a,0,22.6,z,3.4,2.6,3.6,10,7); for(const s of sides) rope(p,0xd8b87c,[[0,23,z],[s*5,25,z+s*3],[s*9,20,z+s*6]],1.1,5); }
        p.hard=false;
      } else for(const z of [-34,30]) p.barrel(bone,0,0,6,[[z,24],[z+6,24]],false);
    }
  });
  r.dress(tool,p=>{
    if(saw) {
      p.box(oak,0,0,0,10,21,14);
      p.sheet(steel,[0,8,6],[0,1,72],[0,-14,72],[0,-14,6]);
      for(let i=0;i<10;i++) {
        const z=7+i*6.4;
        p.sheet(silver,[0,-14,z],[0,-17,z+5],[0,-14,z+7]);
      }
    } else {
      p.beam(wood,[0,0,-13],[0,0,43],5,4,5);
      p.profile([iron,steel,iron],0,39,5,[[-12,7,6],[-5,11,9],[7,10,8],[14,5,6]]);
    }
  });
  if(saw) r.dress(a.body,p=>{
    p.beam(oak,[23,-17,-9],[23,17,-9],4);
    p.box(wood,23,14,-9,14,12,22);
  });
  return (t,walking,swing)=>{
    if(walking) {
      load.position.set(a.body.position.x-(saw?36:44),a.body.position.y+(saw?58:66),2);
      load.rotation.x=.036*cos(10*t);
      a.grip(a.left,load.position.x,load.position.y-(saw?8:16),37);
      tool.position.set(41,63+6*swing*swing,5-13*swing);
      tool.rotation.set(saw ? .53:-.25+.22*swing,0,0);
    } else {
      load.rotation.x=0;
      if(saw) {
        const push=sin(5*t);
        load.position.set(-38,72,0);
        a.body.position.y=68-4*push;
        a.body.rotation.set(.28+.12*push,-.43-.22*push,0,'YXZ');
        tool.rotation.set(0,-1.15,0);
        tool.position.set(15-18*push,96+1.5*cos(5*t),31+8*push);
      } else {
        const up=gesture((t*.81)%1,.04,.58,.67,.95);
        load.position.set(-46,76,0);
        a.body.position.y=63+7*up;
        a.body.rotation.set(.36-.4*up,-.58+.74*up,-.08*up,'YXZ');
        tool.position.set(-11+47*up,109+17*up,36+17*sin(PI*up)-11*up);
        tool.rotation.set(-1.26*up,-1.1+.91*up,0,'YXZ');
      }
      a.head.rotation.set(.39,-.19,0);
      a.grip(a.left,load.position.x,load.position.y-(saw?8:17),-9);
    }
    a.grip(a.right,tool.position.x,tool.position.y,tool.position.z);
  };
}

function masonry(r,a) {
  const tray=r.joint(a.base,'cargo'), trowel=r.joint(a.base,'trowel');
  r.dress(tray,p=>{
    p.hard=HI; p.loft([wood,bone],[rect(0,0,0,53,33),rect(0,18,0,74,46),rect(0,24,0,75,47)]); p.hard=false;
    if(HI) {   // 船板の継ぎ目と鋲、二段に積んだれんが、目地用の泥
      for(const s of sides) for(let i=0;i<3;i++) { p.box(i%2?0x8c4d2a:0xa9633a,0,5+i*5.4,s*(18.6+i*2.7),52+i*7,4.6,2.2); for(const e of sides) p.box(ink,e*(22+i*3.4),5+i*5.4,s*(20+i*2.7),1.8,1.8,1.4); }
      const c=[0xb9472f,0xa63c28,0xc85a3a,0x9a3a2a,0xc04f34], brick=(x,y,z,t,i)=>{ p.box(c[i%5],x,y,z,20,8,11,0,t,0); };
      let n=0; for(let i=0;i<3;i++) for(let j=0;j<3;j++) brick(-22+i*21.4,28.4,-13.4+j*12.6,(((i*5+j*3)%7)-3)*.018,n++);
      for(let i=0;i<4;i++) brick(-11+(i%2)*21.6,36.8,-6.5+(i>>1)*12.8,(i-1.5)*.05,n+=2);
      brick(1,45.2,1,.5,1);
    } else for(const s of sides) p.box(s<0?red:0xb44828,s*16,30,0,29,13,35);
  });
  r.dress(trowel,p=>{
    p.beam(wood,[-8,0,0],[10,0,0],4);
    p.beam(iron,[-8,0,0],[-11,-11,0],2.8);
    p.sheet(steel,[-5,-11,10],[-35,-11,0],[-5,-11,-10]);
  });
  return (t,walking,swing)=>{
    const spread=walking?0:sin(t*5), lift=walking?0:Math.max(0,cos(5*t));
    if(!walking) {
      a.body.position.y=72+2*spread;
      a.body.rotation.set(.12,.19*spread-.11,0);
      a.head.rotation.set(.42,.19*spread,0);
    }
    const y=a.body.position.y-4+3*lift;
    tray.position.set(-4,y,48);
    a.grip(a.left,-24,y+2,40);
    if(walking) {
      trowel.position.set(46,70+7*swing*swing,5-18*swing);
      trowel.rotation.set(0,1.4,0);
    } else {
      trowel.position.set(20+15*spread,y+48+12*lift,48+7*spread);
      trowel.rotation.set(.38*lift,.23*spread,-.32*lift);
    }
    a.grip(a.right,trowel.position.x,trowel.position.y,trowel.position.z);
  };
}

// Leave the kit beside the rear boot while both hands are occupied.
function toolbox(r,a) {
  const kit=r.joint(a.base,'toolbox');
  r.dress(kit,p=>{
    if(HI) {   // 折り曲げた鉄の箱：ふた、合わせ目、留め金、ちょうつがい、丸い取っ手
      p.box(red,0,-28,0,29,24,54); p.box(0xb92a26,0,-15.4,0,31,3,56); p.box(red,0,-10.5,0,26,7,50); p.box(0xc92f2a,0,-6.6,0,17,3,42);
      for(const e of sides) { p.box(iron,0,-1,e*13,5,11,3.4); p.box(silver,15.2,-16,e*16,2,9,6); p.box(ink,16.2,-18.5,e*16,1.4,2,3); p.box(silver,-15.2,-15.4,e*17,2,4,9); }
      p.beam(ink,[0,3.4,-15],[0,3.4,15],2.9,2.9,12); p.beam(leather,[0,3.4,-9],[0,3.4,9],3.7,3.7,12);
      for(const a of sides) for(const e of sides) { p.box(silver,a*13,-37.6,e*25.4,5,5,5); }
      for(const a of sides) p.box(0xcf322c,a*14.8,-29,0,1.4,13,38);
      p.box(silver,0,-26,27.4,13,8,1.4); p.box(ink,0,-26,28.2,9,1.4,.8);
      return;
    }
    p.box(iron,0,-6,0,7,15,26);
    p.loft([red,ink,red],[rect(0,-40,0,28,54),rect(0,-19,0,28,54),
      rect(0,-14,0,30,56),rect(0,-9,0,25,49)]);
    p.patch(silver,0,-18,28.5,9,9);
  });
  return (walking,swing)=>{
    if(walking) {
      kit.position.set(46,63+4*swing*swing,4-16*swing);
      a.grip(a.right,46,kit.position.y,kit.position.z);
    } else kit.position.set(46,40,-13);
  };
}

function ironwork(r,a) {
  const girder=r.joint(a.base,'cargo'), kit=toolbox(r,a);
  r.dress(girder,p=>{
    p.box(steel,0,0,0,8,24,148);
    for(const s of sides) p.box(iron,0,s*12,0,28,6,151);
  });
  return (t,walking,swing)=>{
    kit(walking,swing);
    if(walking) {
      girder.position.set(a.body.position.x-38,a.body.position.y+64,0);
      girder.rotation.x=.04*cos(t*10);
      a.grip(a.left,girder.position.x,girder.position.y-14,40);
    } else {
      // Straighten the knees before rolling the flange onto the shoulder.
      const u=(t*.53)%1, lift=gesture(u,.08,.5,.64,.99), bend=1-gesture(u,0,.4,.7,1);
      const y=62+66*lift;
      a.body.position.y=74-23*bend;
      a.body.rotation.set(.09+.42*bend,-.72+.21*bend,.06,'YXZ');
      a.head.rotation.set(.41*bend,.16,0);
      girder.position.set(-41,y,7);
      girder.rotation.x=0;
      a.grip(a.left,-42,y-15,-13);
      a.grip(a.right,-28,y-8,38);
    }
  };
}

function excavate(r,a) {
  const shovel=r.joint(a.base,'shovel'), kit=toolbox(r,a);
  r.dress(shovel,p=>{
    p.beam(honey,[0,18,0],[0,113,0],4);
    p.beam(iron,[-11,113,0],[11,113,0],4);
    p.sheet(steel,[-14,27,0],[14,27,0],[12,6,3],[-12,6,3]);
    p.sheet(silver,[-12,6,3],[12,6,3],[0,0,0]);
    for(const s of sides) p.sheet(iron,[14*s,27,0],[12*s,6,3],[16*s,21,6]);
  });
  const point=new THREE.Vector3();
  function hold(hand,h) {
    point.set(0,h,0).applyQuaternion(shovel.quaternion).add(shovel.position);
    a.grip(hand,point.x,point.y,point.z);
  }
  return (t,walking,swing)=>{
    kit(walking,swing);
    if(walking) {
      shovel.position.set(-38,13,7+14*swing);
      shovel.rotation.set(.12-.05*swing,0,0,'YXZ');
      hold(a.left,62);
    } else {
      const u=(t*.69)%1, dig=gesture(u,0,.27,.42,.84), toss=gesture(u,.39,.71,.76,1);
      a.body.position.y=73-19*dig;
      a.body.position.z=-7*dig;
      a.body.rotation.set(.16+.28*dig,.41*toss-.18*dig,0,'YXZ');
      a.head.rotation.set(.32-.08*dig,.24*toss,0);
      shovel.position.set(8+24*toss,15*(1-dig)+49*toss,43+3*dig+6*toss);
      shovel.rotation.set(-.34-.11*dig-.38*toss,.28*toss,.36,'YXZ');
      hold(a.left,113);
      hold(a.right,61);
    }
  };
}

function technician(r,a) {
  const scout=r.joint(a.base,'scout');
  r.dress(scout,p=>{
    p.profile([teal,white],0,0,6,[[-8,11,13],[4,17,16],[9,10]]);
    for(const s of sides) p.profile([iron,white],s*18,0,6,[[-3,8,13],[3,10,16],[8,8,13]]);
    if(HI) {   // 左右の囲い付き回転翼、目のレンズ、足、空中線
      for(const s of sides) {
        const X=s*18, ringAt=(y,r)=>Array.from({length:28},(_,i)=>{ const a=tau*i/28; return [X+s*3+r*sin(a),y,r*cos(a)]; });
        p.hard=true; p.loft([teal,iron,teal,ink],[ringAt(8.6,12.4),ringAt(11.4,12.8),ringAt(11.4,11.4),ringAt(8.6,11),ringAt(8.6,12.4)],false); p.hard=false;
        for(let i=0;i<3;i++) p.box(ink,X+s*3+5*sin(i*tau/3+.4),10.4,5*cos(i*tau/3+.4),2.4,.8,10,0,i*tau/3+.4,.14);
        p.profile([silver,iron],X+s*3,0,10,[[8,2.4],[12,2.2],[13.4,.8]]);
        p.beam(iron,[s*7,-7,2],[s*10,-13,4],1.1,1.1,8); p.box(ink,s*10,-13.4,3,2.2,1.6,13);
      }
      p.beam(ink,[0,0,14],[0,0,18],5.4,4.8,18); p.beam(mint,[0,0,18],[0,0,18.6],3.4,2.8,18);
      p.beam(silver,[4,9,-5],[6,20,-7],.8,.5,8); p.box(red,6.1,20.8,-7,2.2,2.2,2.2);
      return;
    }
    p.patch(mint,0,0,14.5,16,5);
  });
  r.dress(a.left,p=>{
    p.box(iron,0,3,0,23,6,25);
    p.box(teal,0,7,0,19,3,21);
    p.box(mint,0,9,0,14,1,6);
  });
  return (t,walking,swing)=>{
    const scan=sin(3*t);
    scout.position.set(-65,154+9*sin(4*t),-6+(walking?0:14*scan));
    scout.rotation.set(.09*cos(4*t),.5*cos(t*2),.09*scan);
    if(walking) {
      a.left.position.set(-31,7,36);
      a.right.position.set(34,-10+6*swing*swing,9-26*swing);
    } else {
      const tap=Math.max(0,cos(6*t));
      a.body.position.y=74+2*scan;
      a.body.rotation.set(.09,-.19,0);
      a.head.rotation.set(.37+.23*scan,-.42+.37*scan,0);
      a.left.position.set(-15,13,44);
      a.right.position.set(-9+10*tap,28+16*tap,44);
    }
  };
}
