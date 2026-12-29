// 300 years • defence miniatures. +Z faces the target. One tile = 1000 model units.
import { curve } from './curve.js';
import * as Arms from './arms.js';
import { dart, missile, tracer } from './relics.js';
import * as THREE from 'three';
import {swing,hop,load,pulse,kickOf} from './swing.js';
import { rest } from './replay.js';
import { HI as FULL, gather, organic, crease, sole, detail, crafted, flameify, roundRings, roundSec } from './detail.js';
import { bevelBox } from './fine.js';
import * as Fine from './fine.js';
import { pacer, tread, runPhase, soleDepth, roll } from './pace.js';
import { flagMorph, waveFlag, skirt, swayHem, capeMorph, swayCape, digits, flex } from './soft.js';
import { shieldBack, pelt, hat } from './garb.js';
import { orb } from './season.js';
import { brimmed, steelHat, pack, endGrain, powerCell } from './kit.js';
import { direWolf, skin as surface } from './fauna.js';
import { cavalry } from './cavalry.js';
import { plane } from './plane.js';
import { sheet, hem, closed } from './flag.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figLimb, figShoe } from './figure.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

export const WAR3 = {
  hero:{name:'航'}, warrior:{name:'戦士'}, spearman:{name:'槍兵'}, knight:{name:'騎士'},
  musketeer:{name:'銃兵'}, rifleman:{name:'小銃兵'}, tank:{name:'戦車'}, mech:{name:'機動兵'},
  archer:{name:'弓兵'}, swordsman:{name:'剣士'}, crossbow:{name:'弩兵'}, cannon:{name:'野戦砲'},
  medic:{name:'衛生兵'}, artillery:{name:'榴弾砲'}, skydrone:{name:'戦闘ドローン'}, fighter:{name:'戦闘機'}, missile:{name:'ミサイル発射車'},
  wolf:{name:'狼'}, raider:{name:'蛮族'}, raider_spear:{name:'襲撃兵'}, horseman:{name:'騎馬賊'},
  ram:{name:'破城槌'}, brigand:{name:'山賊'}, rebel:{name:'武装兵'}, armored:{name:'装甲車'},
  drone:{name:'ドローン'}, warmech:{name:'機動兵器'},
  watchtower:{name:'見張り台'}, stonetower:{name:'石の塔'}, cannontower:{name:'砲台'},
  turret:{name:'機銃塔'}, lasertower:{name:'レーザー塔'}, palisade:{name:'柵'}, stonewall:{name:'城壁'},
  arrow:{name:'矢'}, bolt:{name:'弩矢'}, ball:{name:'砲弾'}, bullet:{name:'銃弾'},
  laser:{name:'レーザー'}, rocket:{name:'ロケット弾'}, rubble:{name:'瓦礫'},
  banner:{name:'旗'}, warn:{name:'予告の旗'}, camp:{name:'野営地'},
};

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, coal=0x383540, soot=0x605661, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, wine=0x892338, blue=0x2465cb, navy=0x233d6c, ice=0x97d8fb, cyan=0x52f6ff;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, bronze=0xbb7639;
const white=0xfff5dd, gold=0xf4b842, tan=0xc68252, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87, green=0x0ca366, khaki=0x687357;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const metal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const rough = crafted(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}),.001,14);
const hide = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),{scale:.001,type:7,bump:.4});
const wild = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}),{scale:.001,type:25});
const ROUGH = new Set(['watchtower','stonetower','cannontower','palisade','stonewall','rubble','camp']);
const cache = new Map();
// Vehicles, guns and towers are few and large, so their round parts are cut
// finely enough that no straight edge shows in the outline.
let dense=false;
const facets=r=>r<5?10:r<10?16:r<22?24:r<45?32:r<120?44:56;
const girth=rings=>Math.max(...rings.map(r=>{ const m=[0,1,2].map(k=>r.reduce((a,q)=>a+q[k],0)/r.length); return Math.max(...r.map(q=>Math.hypot(q[0]-m[0],q[1]-m[1],q[2]-m[2]))); }));

// Bake the cross sections into a single buffer for each independently moving piece.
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
    // Eyes, teeth and claws sit inside the pelt material but carry no fur.
    if (this.kind) (this.bare||=[]).push([this.positions.length/3-(e?6:3),this.positions.length/3,this.kind]);
  }

  loft(c,rings,caps=true) {
    if(!this.hard) {
      const n=Math.max(...rings.map(r=>r.length)), mu=dense ? Math.max(2,Math.ceil(facets(girth(rings))/n)) : 2;
      [c,rings]=organic(c,rings,mu,2,mu,true);
    }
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
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections,12,true);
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

  // A clipped-corner plan with a sloping shoulder.
  plate(c,x,y,z,w,h,d,b=0.2) {
    this.loft(c,[[-.5,.94],[.22,1],[.5,.84]].map(([v,k])=>
      [[b-1,1],[1-b,1],[1,1-b],[1,b-1],[1-b,-1],[b-1,-1],[-1,b-1],[-1,1-b]]
        .map(([i,j])=>[x+i*w*.5*k,y+v*h,z+j*d*.5*k])));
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
    if(dense && this.hard && n>5) n=Math.max(n,facets(Math.max(r,end)));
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
    if(!FULL) { this.kinds=this.bare; gather(this,this.flag ? .5 : this.grid||3); this.bare=this.kinds; this.kinds=null; if(!this.positions.length) return null; }
    sole(this);
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    crease(g,50);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=(p.getY(i)-min.y)/(max.y-min.y || 1);
      const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
      for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    if(this.bare) {
      const k=new Float32Array(p.count*4);
      for(const [a,b,t] of this.bare) for(let i=a;i<b;i++) k[4*i+3]=t;
      g.setAttribute('dl',new THREE.BufferAttribute(k,4));
    }
    if(this.minor) {   // 小さな飾りに印を付ける（curve で点が増えても、印は引き継がれる）
      const k=new Float32Array(p.count); for(const [a,b] of this.minor) k.fill(1,a,b);
      g.setAttribute('mn',new THREE.BufferAttribute(k,1));
    }
    return FULL ? curve(g,50) : g;
  }
}

// Rings normal to the axle (+X) and bore (+Z), respectively.
function axle(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*i/n;
    return [x,y+r*cos(a),z+r*sin(a)];
  });
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

const fighter=part=>plane(part,{metal,light});
const builders = {
  fighter, wolf:beast,horseman:beast,ram,tank:vehicle,armored:vehicle,missile:vehicle,
  mech:walker,warmech:walker,drone,skydrone:drone,cannon:fieldGun,artillery:fieldGun,
  watchtower:tower,stonetower:tower,cannontower:tower,turret:tower,lasertower:tower,
  palisade:wall,stonewall:wall,arrow:shot,bolt:shot,ball:shot,bullet:shot,laser:shot,rocket:shot,
  banner:prop,warn:prop,camp:prop,rubble:prop
};

// 離れて見るとき用に、細かな飾りの範囲を除いた形を添えておく（lod.js が使う）
function minus(geo) {
  const mn=geo.attributes.mn; geo.deleteAttribute('mn'); if(!mn || geo.index) return;
  const n=mn.count, keep=Uint8Array.from(mn.array,v=>v>.5?0:1);
  const k=keep.reduce((s,v)=>s+v,0), g=new THREE.BufferGeometry();
  for(const name in geo.attributes) {
    const {array,itemSize,normalized}=geo.attributes[name], out=new array.constructor(k*itemSize);
    for(let i=0,j=0;i<n;i++) if(keep[i]) { for(let e=0;e<itemSize;e++) out[j*itemSize+e]=array[i*itemSize+e]; j++; }
    g.setAttribute(name,new THREE.BufferAttribute(out,itemSize,normalized));
  }
  geo.computeBoundingSphere();
  g.boundingSphere=geo.boundingSphere.clone(); g.userData.lodOf=geo; geo.userData.plain=g;
}

const FINER={rhead:1.8,rider:3.6,swordArm:3.4,sabre:2.8,edge:2,back:6.5,tail:5};   // 獣と騎手の、こまかい部品
const GRID={vehicle:6,fieldGun:6,drone:5.5,fighter:5.5,tower:9,ram:8,walker:5.5,wall:8,prop:7,beast:5.5,infantry:3.5,shot:2.5};   // スマホの升目
const wips=new Map();   // 作りかけ：部品の形まで出来ていて、仕上げの途中のもの（コマをまたいで進める）
function build(id) {
  let w=wips.get(id); if(!w) { wips.set(id,w=model(id)); rest(); }
  while(w.todo.length) { w.done.push(w.todo[0]()); w.todo.shift(); if(w.todo.length) rest(); }
  wips.delete(id); return {bind:w.bind,shadow:w.shadow,joints:w.done};
}
/** 出番の前に、合間を見て少しずつ作っておく（replay.js の later へ渡す） */
export const readyWar3=id => { if(Object.hasOwn(WAR3,id) && !cache.has(id)) cache.set(id,build(id)); return true; };
function model(id) {
  const joints=[];
  function part(name,x=0,y=0,z=0,parent='root',material=cloth) {
    const shape=new Part(); shape.grid=name==='head' && make===infantry ? 1.7 : material===light ? 1.5 : FINER[name]&&make===beast ? FINER[name] : GRID[make.name];
    joints.push({name,x,y,z,parent,material,shape});
    return shape;
  }
  const make=builders[id] || infantry;
  dense=HI && [vehicle,fieldGun,drone,fighter,tower,ram,walker].includes(make);
  const bind=make(part,id);
  const get=name=>joints.find(j=>j.name===name)?.shape;
  if(HI && id==='wolf') direWolf(get); else if(HI) Fine.refine(id,get);
  dense=false;
  if(ROUGH.has(id)) for(const j of joints) if(j.material===cloth && !j.name.startsWith('cloth') && j.name!=='tail') j.material=rough;
  if(make===beast) for(const j of joints) if(j.material===cloth && !['rider','swordArm','sabre','rhead'].includes(j.name)) j.material=HI&&id==='wolf'?wild:hide;
  return {bind,shadow:make!==shot,done:[],todo:joints.map(({shape,...joint})=>()=>{
    const geo=shape.finish();
    if(geo && shape.minor) minus(geo);
    if(geo && FULL) digits(geo,shape);
    if(geo && shape.skirt) skirt(geo,shape.skirt);
    if(geo && shape.flag) flagMorph(geo,...shape.flag);
    if(geo && shape.cape) capeMorph(geo,shape.cape,49,shape.cape[2]);
    return {...joint,geo};
  })};
}

export function createWar3(id) {
  if(typeof id!=='string' || !Object.hasOwn(WAR3,id)) return null;
  if(!cache.has(id)) cache.set(id,build(id));
  const {joints,bind,shadow}=cache.get(id);
  const group=new THREE.Group(), root=new THREE.Group(), rig={root};
  root.scale.setScalar(.001);
  group.add(root);
  for(const {name,x,y,z,material,geo} of joints) {
    const node=geo ? new THREE.Mesh(geo,material) : new THREE.Group();
    node.name=name;
    node.position.set(x,y,z);
    node.castShadow=!!geo && shadow && material!==light;
    rig[name]=node;
  }
  for(const {name,parent} of joints) rig[parent].add(rig[name]);
  if(rig.fire?.isMesh) flameify(rig.fire);
  if(HI && rig.flash?.isMesh) blaze(rig.flash);
  bind?.(rig,group.userData);
  return group;
}

// 発射炎：角ばった多面体の代わりに、にじむ炎の絵を十字に重ねる（大きさと出る時機は元の部品に従う）
let blazeTex, blazeMat;
function blazeMats() {
  if(blazeMat) return blazeMat;
  const draw=(w,h,f) => { const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.globalCompositeOperation='lighter'; f(g); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; };
  const blob=(g,x,y,rx,ry,c,a) => { g.save(); g.translate(x,y); g.scale(rx,ry); const q=g.createRadialGradient(0,0,0,0,0,1); q.addColorStop(0,`rgba(${c},${a})`); q.addColorStop(.45,`rgba(${c},${a*.45})`); q.addColorStop(1,`rgba(${c},0)`); g.fillStyle=q; g.fillRect(-1,-1,2,2); g.restore(); };
  const h=(i,k) => { const v=sin(i*127.1+k*311.7)*43758.5; return v-Math.floor(v); };
  blazeTex=[draw(128,256,g => { for(let i=0;i<26;i++) { const u=i/26, s=1-u*.75; blob(g,64+(h(i,1)-.5)*46*u,248-u*205,(30*s+8)*(.7+.6*h(i,2)),(34*s+12)*(.8+.5*h(i,3)),u<.35?'255,196,92':'255,112,28',.34*(1-u*.7)); } blob(g,64,214,30,64,'255,232,170',.95); blob(g,64,232,20,38,'255,255,245',1); }),
    draw(128,128,g => { blob(g,64,64,62,62,'255,120,36',.55); for(let i=0;i<13;i++) { const a=i/13*tau+h(i,4)*.4, l=30+26*h(i,5); g.save(); g.translate(64,64); g.rotate(a); blob(g,l*.55,0,l*.6,5+4*h(i,6),'255,170,70',.55); g.restore(); } blob(g,64,64,30,30,'255,240,200',1); })];
  return blazeMat=blazeTex.map(map => new THREE.MeshBasicMaterial({map,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
}
const blazePlane=new THREE.PlaneGeometry(1,1).translate(0,.5,0).rotateX(PI/2), blazeDisc=new THREE.PlaneGeometry(1,1);
function blaze(mesh) {
  const g=mesh.geometry, c=g.attributes.color; g.computeBoundingBox(); const {min,max}=g.boundingBox;
  if(!c || c.getZ(c.count-1)>c.getX(c.count-1) || min.z<-20) return;   // 光線と弓の弦は元の形のまま
  const h=max.y-min.y, w=max.x-min.x, L=max.z*1.3, twin=w>h*1.6, mats=blazeMats();
  mesh.material=mesh.material.clone(); mesh.material.visible=false;
  for(const s of twin ? sides : [0]) {
    const x=(min.x+max.x)/2+s*(w-h)/2, y=(min.y+max.y)/2;
    for(let i=0;i<3;i++) { const m=new THREE.Mesh(blazePlane,mats[0]); m.position.set(x,y,0); m.rotation.z=i*PI/3; m.scale.set(Math.max(h*.8,L*.45),1,L); m.renderOrder=5; mesh.add(m); }
    for(const [z,k] of [[L*.1,1.25],[L*.34,.7]]) { const d=new THREE.Mesh(blazeDisc,mats[1]); d.position.set(x,y,z); d.scale.setScalar(Math.max(h,L*.5)*k); d.renderOrder=5; mesh.add(d); }
  }
}

// A short delivery and a longer recovery over a 0.6 second cycle.
function strike(t) {
  const u=(t/.6)%1;
  return .5-.5*cos(tau*(u<.32 ? u/.64 : .5+(u-.32)/1.36));
}

// The feet stand on y=0. Hip, knee, ankle and shoulder heights are 78, 42, 10 and 126.
function legs(part,pants,boots,trim,slim=false) {
  for(const s of sides) {
    const name=s<0?'left':'right';
    const thigh=part(name,s*12,78,-s*4);
    thigh.profile(pants,0,0,6,HI?slim?[[-40,7,7.4,1],[-24,8,8.4,0],[-12,7.6,7.6,0],[3,5.6,5.6,0]]:[[-40,7,8,2],[-14,11,12,1],[-5,10,10,1],[3,7,7,1]]:[[-40,7,8,2],[-14,11,12,1],[4,11,11]],'start');
    const shin=part(name+'Knee',0,-36,2,name,boots===steel?metal:cloth);
    shin.profile([boots,boots,trim,boots],0,0,5,
      [[-35,7,7,-2],[-17,9,10,-3],[-10,10,10,-2],[-6,10,11,-1],[3,8,9]],'end');
    shin.profile(HI?boots:[ink,boots],0,0,5,HI?[[-41.6,9.4,14,3],[-38,9.6,14.4,3],[-31,8,10,0]]:[[-42,10,15,3],[-38,10,15,3],[-31,8,10,0]]);
  }
}

function gait(r,t,walk,rate=12) {
  const g=r.pace, S=g?g.S:.46, ph=g?g.step(t):t*rate, step=walk?sin(ph):0, d=g?g.d:.5;
  const pl=runPhase(ph,d), pr=runPhase(ph+PI,d), l=walk?Math.max(0,cos(pl)):0, h=walk?Math.max(0,cos(pr)):0, hop=9*Math.min(l,h);   // 速いときは小走り
  r.left.rotation.x=-(walk?S*tread(pl):0)-.32*l;
  r.right.rotation.x=-(walk?S*tread(pr):0)-.32*h;
  r.leftKnee.rotation.x=.73*l;
  r.rightKnee.rotation.x=.73*h;
  // 開いた足が宙に浮かず、つま先とかかとが地面にもぐらないように、脚の付け根の高さを決める
  if(g&&walk) for(const [leg,knee,up] of [[r.left,r.leftKnee,l],[r.right,r.rightKnee,h]]) { const u=leg.rotation.x, k=u+knee.rotation.x; leg.userData.y=36*cos(u)+2*sin(u)+soleDepth(knee.geometry,k)+5*up+hop; }
  return step;
}

function cape(p,c,length,depth) {
  // Fold the hem back along the shoulders, with a central ridge and a gold clasp.
  const fold=(y,w,z)=>[[-w,y,z+9],[-w*.54,y,z-2],[0,y+3,z+3],[w*.54,y,z-2],[w,y,z+9]];
  const a=fold(49,25,-16), b=fold(49-length,35,-depth);
  if(HI) {
    // 肩で寄せた布が、すそへ向かって深いひだになる
    const from=p.positions.length/3;
    const N=FULL?40:26, M=FULL?14:8, dark=c===coal?ink:navy, at=(i,j,o)=>{ const u=i/N*2-1, v=j/M, g=.35+.65*v; return [u*(25+11*v)*(1-.05*v*cos(u*9)),49-length*v+2*sin(u*8)*v*v,-19+(19-depth)*v*(.8+.2*v)+9*u*u*(1-.4*v)-o+g*(2.6*cos(u*13+v*1.1)+1.1*cos(u*23))]; };
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const u=(i+.5)/N*2-1, k=Fine.shade(j>=M-1?gold:c,1-.17*sin(u*13+j/M*1.1)), q=[at(i,j,0),at(i+1,j,0),at(i+1,j+1,0),at(i,j+1,0)];
      p.face(Fine.shade(dark,1-.1*sin(u*13)),q[3],q[2],q[1],q[0]);
      p.face(k,q[0],q[1],q[2],q[3]);
    }
    p.cape=[from,p.positions.length/3,length]; if(!FULL) (p.whole||=[]).push([from,p.positions.length/3]);   // 薄い布は間引くと破れる
    {   // 胸に沿って渡る鎖と、左右の丸い留め金
      const h0=p.hard, d=c===coal?15.8:18, Z=x=>d*Math.sqrt(1-(x/25)**2); p.hard=true;
      const L=t=>{ const x=-15+30*t; return [x,46-3*sin(t*Math.PI),Z(x)+1.1]; };
      for(let i=0;i<15;i++) { const m=L((i+.5)/15); orb(p,i%2?gold:Fine.shade(gold,.72),...m,1.35,i%2?1.1:.7,i%2?.6:1,8,5); }
      for(const s of sides) { orb(p,gold,s*16.4,46.4,Z(16.4)-.2,4.2,4.2,2.2,20,10); orb(p,blue,s*16.8,46.4,Z(16.4)+1.5,2,2,1,12,6); }
      p.hard=h0;
    }
    return;
  }
  for(let i=0;i<4;i++) {
    p.face(i%2?c:c===coal?ink:navy,a[i],a[i+1],b[i+1],b[i]);
    p.face(c,b[i],b[i+1],a[i+1],a[i]);
  }
  p.diamond(gold,-16,45,11,9,12);
}

const unitv=a=>{ const l=Math.hypot(...a); return a.map(v=>v/l); };
function strap(p,c,s=1) {
  if(HI) {   // 肩から腰へ、体の表面をなぞって一周する革ひも
    const S=surface(p), k=s, N=44, C=[0,28,0], h0=p.hard, L=[], n0=unitv([k*.72,.69,0]), u=unitv([-n0[1]*k*k,n0[0],0]);
    for(let i=0;i<=N;i++) { const a=i/N*tau, d=[u[0]*cos(a),u[1]*cos(a),sin(a)], hit=w=>S.cast(C.map((v,j)=>v+300*d[j]+n0[j]*w*3),d.map(v=>-v)), e=hit(0); if(!e) continue; const rad=q=>q?q.p.reduce((m,v,j)=>m+(v-C[j])*d[j],0):-1e3, r0=rad(e), lift=[-1,1].map(w=>{ const e1=hit(w); return e1?Math.max(-3.4,Math.min(1.2,rad(e1)-r0)):0; }); L.push([e.p,d,lift]); }   // 両の縁も体の丸みに沿わせる
    for(let k=0;k<3;k++) { const M=L.map(q=>q[2]), n=M.length; L.forEach((q,i)=>{ q[2]=q[2].map((v,j)=>(M[(i+n-1)%n][j]+2*v+M[(i+1)%n][j])/4); }); }
    p.hard=true;
    const W=3, at=([q,d,lift],e,r)=>q.map((v,j)=>v+n0[j]*e*W+d[j]*(r+Math.abs(e)*lift[e<0?0:1]));
    for(let i=0;i<L.length-1;i++) { const a=L[i], b=L[i+1]; for(const [e0,r0,e1,r1,t] of [[-1,1.5,1,1.5,1],[1,1.5,1.05,-1,.7],[-1.05,-1,-1,1.5,.7],[-1,1.7,-.8,1.7,.75],[.8,1.7,1,1.7,.75]]) { const q=[at(a,e0,r0),at(a,e1,r1),at(b,e1,r1),at(b,e0,r0)]; p.face(Fine.shade(c,t),...q); p.face(Fine.shade(c,t),...q.reverse()); } }
    p.hard=h0; return;
  }
  const path=[[-17,51,10],[-9,41,16],[10,19,14],[15,11,10]];
  for(let i=0;i<3;i++) {
    const [a,b,d]=path[i], [e,f,g]=path[i+1];
    p.face(c,aPoint(a,b,d,-4),aPoint(e,f,g,-4),aPoint(e,f,g,4),aPoint(a,b,d,4));
  }
  function aPoint(x,y,z,offset) {return [s*x+offset,y,z];}
}

function figHead2(p,face,hair,wild,hero) {
  if(!HI) return false;
  p.hard=true; figHead(p,face,hair,{stern:!hero}); figHair(p,hair,{hat:!(hero||wild),wild,seed:2}); if(wild) figBeard(p,hair,1.1); p.hard=false;
  return true;
}

function headwear(p,id,face,mark) {
  const hero=id==='hero', wild=id==='warrior'||id==='archer', knight=id==='knight';
  const bandit=id==='brigand', foe=id.startsWith('raider');
  const hair=hero?0x392b31:wild?leather:ink;
  const fine=!knight&&figHead2(p,face,hair,wild,hero);
  if(!fine) p.profile(knight?iron:face,0,1,7,[[0,7,8,3],[6,11,11,2],[16,12,12],[23,9,9,-1]]);
  if(!knight&&!fine) {
    for(const s of sides) {
      p.face(ink,[s*5-3,13,13],[s*5,10.5,13],[s*5+3,13,13]);
      p.face(oak,[s*5-4,14,13],[s*5+4,14,13],[s*5+s*4,16,12]);
    }
    p.beam(face,[0,10,11],[0,8,16],3,0);
  }
  if(hero||wild) {
    if(!fine) { p.profile([hair,wild?blue:hair,hair],0,-1,7,[[14,14,14],[18,15,16],[22,14,15],[27,7,9,-3]]);
    p.profile(hair,0,-8,5,[[hero?6:-2,10,7],[19,14,9]],'start'); }
    else if(wild) p.profile(blue,0,-.5,8,[[16.5,13.6,14.8],[20.5,13.2,14.4]],false);
    if(hero) {
      for(const s of sides) {
        p.barrel([ink,ice],s*6,11,7,[[12,6.4,5.8],[15,6.5,6],[15.5,4.8,4]],'end');
        p.patch(ink,s*5,11,16,2,4);
        if(!fine) p.beam(hair,[s*2,25,6],[s*13,16,12],7,1);
      }
    } else {
      if(!fine) p.profile(leather,0,7,5,[[-6,0,0,3],[2,9,8],[7,10,7]],false);
      if(id==='archer') { if(HI) for(const [k,c] of [[0,white],[1,0xd95a3a]]) Arms.quill(p,[[-12-k,17,-3-4*k],[-17-3*k,27,-7-4*k],[-22-5*k,37-3*k,-14-5*k],[-25-6*k,42-6*k,-22-5*k]],4.2,c,[1,0,0],ink); else p.beam(white,[-11,18,-4],[-24,41,-19],6,0); }
    }
  } else if(id==='musketeer') {
    tricorn(p,0,15,0);
    if(HI) for(let k=0;k<2;k++) Arms.quill(p,[[17,19,4-5*k],[23,31,0-6*k],[26,41-4*k,-11-7*k],[25,41-6*k,-25-7*k],[22,33-6*k,-34-6*k]],6.4,k?0xe9dfc8:white,[1,0,0]);
    else p.beam(white,[17,20,-2],[30,42,-15],6,1);
    if(HI) {   // 山の正面に縫い付けた、ひだ飾りと金ボタン
      const h0=p.hard; p.hard=true;
      for(let i=0;i<14;i++) { const u=i/14*tau, v=(i+.5)/14*tau; orb(p,i%2?white:blue,3.7*cos(u),25+3.7*sin(u),14.9,1.25,1.25,1,8,5); orb(p,red,2.1*cos(v),25+2.1*sin(v),15.5,.8,.8,.7,7,4); }
      orb(p,gold,0,25,15.7,1.7,1.7,1.1,14,7); p.hard=h0;
    } else p.diamond(gold,0,21,34,9,11);
  } else if(id==='medic'||bandit) {
    const c=bandit?ink:navy;
    if(HI) brimmed(p,c,bandit?wine:blue,bandit?31:22,bandit?1.6:.6);
    else p.profile([c,c,bandit?wine:blue,c],0,1,8,[[15,bandit?31:20,bandit?30:24],
      [18,bandit?31:20,bandit?30:24],[19,17],[23,17],[29,14]]);
    if(!bandit) p.diamond(gold,0,23,17,7,8);
    else if(HI) {   // 鼻まで引き上げた布。横に波うつひだを寄せ、首の後ろで結ぶ
      const h0=p.hard, N=44, M=16; p.hard=true;
      const at=(k,i)=>{ const t=k/M, a=i/N*tau, f=.5+.5*cos(a), q=t*4.3*PI+1.1*sin(a*2+.6)+.8*f*t, e=sin(PI*Math.min(1,Math.max(0,t)));
        const r=14.9-1.9*t+(.95*sin(q)+.3*sin(a*9+t*7))*Math.sqrt(e)+.9*(1-t)*f;
        return [r*sin(a),-5.5+13.2*t-2.6*f*(1-t)+(f>.5?1.4*(f-.5):0)*t,2.6+r*1.02*cos(a)]; };
      for(let k=0;k<M;k++) for(let i=0;i<N;i++) { const t=(k+.5)/M, a=(i+.5)/N*tau, f=.5+.5*cos(a), c2=Fine.shade(red,.86+.2*sin(t*4.3*PI+1.1*sin(a*2+.6)+.8*f*t)); p.face(c2,at(k,i),at(k,i+1),at(k+1,i+1),at(k+1,i)); }
      Fine.rope(p,Fine.shade(red,.8),Array.from({length:N+1},(_,i)=>at(M,i%N)),.75,7); Fine.rope(p,Fine.shade(red,.8),Array.from({length:N+1},(_,i)=>at(0,i%N)),.7,7);
      orb(p,Fine.shade(red,.9),0,2,-13.6,3.6,3,2.6,14,9);
      for(const s of sides) Fine.rope(p,Fine.shade(red,s<0?.82:.95),[[s*1,1.6,-14.4],[s*4,-1.5,-17],[s*6.5,-8,-18.4],[s*7.4,-15,-18]],t=>1.2+2*t-1.6*t*t*t,8);
      p.hard=h0;
    } else p.profile(red,0,3,7,[[-4,14,14],[7,13,13]],false);
  } else if(knight&&HI) {
    hat(p,'knight',blue);
  } else if(knight) {
    p.profile([iron,steel,ink,steel,silver],0,1,8,
      [[-2,14],[4,17,18],[11,17,20],[14,17,19],[23,16],[29,9]],true);
    if(HI) {   // 面の中央の補強と、のぞき穴のふち、息の穴
      const h0=p.hard; p.hard=true;
      Fine.rope(p,gold,[[0,-1,16],[0,4,19.6],[0,8,20.8],[0,11,21.4],[0,14,20.6],[0,19,19],[0,24,16.6],[0,28,11.6]],t=>1.5-.5*t,10);
      for(const [y,w,d] of [[10.8,17.3,20.4],[14.4,17.2,19.6]]) Fine.rope(p,gold,Array.from({length:21},(_,i)=>{ const a=(i/20-.5)*2.5; return [w*sin(a),y,1+(d-1)*cos(a)+.6]; }),.75,7);
      for(const s of sides) for(let j=0;j<3;j++) for(let i=0;i<3;i++) { const a=s*(.24+i*.15), y=2.6+j*2.6, k=.94+.022*j; orb(p,0x12151c,17.6*k*sin(a),y,1+19*k*cos(a),.75,.75,.6,8,5); }
      p.hard=h0;
    } else {
    p.diamond(gold,0,10,20,5,24);
    for(const s of sides) for(let i=0;i<3;i++) p.patch(iron,s*(4+i*2),6,18-i,1,5);
    }
  } else {
    const ancient=id==='spearman', modern=id==='rebel'||id==='rifleman';
    const c=foe||id==='rebel'?coal:ancient?bronze:modern?khaki:steel;
    const rim=id==='crossbow'?25:18;
    if(HI && modern) steelHat(p,c,mark);
    else p.profile([foe?wine:ancient?gold:iron,c,c,c],0,0,7,[[14,rim],[18,rim],[19,16],[26,13],[30,5]]);
    for(const s of sides) p.beam(modern?mark:c,[s*13,17,0],[s*12,modern?9:1,4],6,4);
    if(foe) {
      for(const s of sides) HI ? Arms.horn(p,s) : p.beam(bone,[s*12,21,-3],[s*26,37,-9],7,0);
    } else if(!modern && id!=='crossbow') {
      if(HI) { const h0=p.hard; p.hard=true; Fine.rope(p,gold,[[0,22,16.4],[0,18,18.8],[0,14,19],[0,9,18.6],[0,5.5,18.2]],t=>1.15+.55*t,10); p.hard=h0; }   // 鼻を守る細い板
      else p.diamond(gold,0,12,16,5,19);
    }
  }
  if((knight&&!HI)||id==='spearman'||id==='swordsman') {
    if(HI) Arms.crest(p,blue);
    else p.barrel(blue,0,31,5,[[-32,0,0,-14],[-16,6,10],[4,6,10,2],[15,3,6,-2]]);
  }
}

function tricorn(p,x,y,z) {
  if(HI) { const h=p.hard; p.hard=true; p.profile([gold,navy,navy,navy,navy],x,z,32,[[y,17.2],[y+3,17],[y+8,16.2],[y+12.4,13.4],[y+14.8,8],[y+15.6,.1]],false); p.hard=h; }
  else p.profile(navy,x,z,7,[[y,17],[y+14,14]],'end');
  const tri=[[0,1],[.89,.25],[1,-.65],[0,-.67],[-1,-.65],[-.89,.25]];
  const ring=(h,r)=>(HI?closed(tri,6):tri).map(([a,b])=>[x+r*a,y+h+(HI&&r>30?15*(1-Math.hypot(a,b)):0),z+r*b]);
  p.loft([navy,gold,navy],[ring(0,20),ring(8,34),ring(10,34),ring(8,19)]);
}

function shield(p,wild,foe,kite) {
  const kind=p.kind; if(HI) p.kind=wild?28:17;
  const rim=wild?oak:foe?iron:gold, field=wild?honey:foe?coal:blue;
  const corner=[[0,-56],[35,-8],[36,31],[0,44],[-36,31],[-35,-8]], points=kite?HI?closed(corner,7):corner:null;
  const ring=(z,r)=>kite?points.map(([x,y])=>[x*r,y*r,z]):bore(0,0,z,39*r,HI?44:10);
  p.loft([rim,rim,field],[ring(4,.94),ring(11,1),ring(14,.89),ring(18,.38)]);
  if(!HI) p.barrel([rim,silver],0,0,7,[[17,13],[21,10],[25,4]],'end');
  else {   // 盾の中央の、丸くふくらんだ金具
    const h0=p.hard; p.hard=true; orb(p,silver,0,0,18,11.4,11.4,7.4,32,14); for(const [r,w] of [[12.6,1.5],[10,.6]]) Fine.rope(p,rim,Array.from({length:41},(_,i)=>[r*cos(i/40*tau),r*sin(i/40*tau),r>11?18.4:21.6]),w,8); p.hard=h0;
  }
  if(HI) {
    Fine.shieldTrim(p,wild,foe,kite);
    shieldBack(p,(kite?points:Array.from({length:44},(_,i)=>[39*cos(i/44*tau),39*sin(i/44*tau)])).map(([x,y])=>[x*.92,y*.92]),3.8);
    // 紋章は盾の面の丸みに沿わせる
    const edge=(x,y)=>{ if(!kite) return Math.hypot(x,y)/39; let m=0; const l=Math.hypot(x,y)||1; for(const [a,b] of points) if((a*x+b*y)/l/Math.hypot(a,b)>.985) m=Math.max(m,Math.hypot(a,b)); return l/(m||45); };
    const Z=(x,y)=>14+4*Math.min(1,Math.max(0,(.89-edge(x,y))/.51)), f=(k,q)=>p.face(k,...q);
    {   // 稜線の立った四つ星。左右の面で明るさが変わる
      const h0=p.hard, L=Fine.shade; p.hard=true;
      for(const [dx,dy,r0,r1] of kite?[[0,1,10,31],[0,-1,10,43],[1,0,10,28],[-1,0,10,28]]:[[0,1,12,33],[0,-1,12,33],...(wild?[]:[[1,0,12,33],[-1,0,12,33]])]) for(const s of sides) for(let j=0;j<8;j++) {
        const at=(t,e)=>{ const r=r0+(r1-r0)*t, w=e*8.6*(1-t)**1.15*s, x=dx*r-dy*w, y=dy*r+dx*w; return [x,y,Z(x,y)+(e?1.3:1.3+2.4*(1-t))]; };
        const a=j/8, b=(j+1)/8, q=[at(a,0),at(b,0),at(b,1),at(a,1)], side=(dx-dy)*s;
        if(s<0) q.reverse(); f(L(foe&&!wild?0xb8302c:foe?0xb03028:wild?0x2a58b4:0xf1ead8,side>0?1.05:.8),q);
      }
      p.hard=h0;
    }
    if(kite) hem(f,gold,[...points,points[0]].map(([x,y])=>[x*.76,y*.76]),()=>15.6,.8);
    p.kind=kind; return;
  }
  for(const s of sides) {
    const c=foe?red:wild?blue:white;
    p.face(c,[-8,s*12,19],[8,s*12,19],[0,s*34,16]);
    p.face(c,[0,s*34,16],[8,s*12,19],[-8,s*12,19]);
  }
}

function sword(p,length) {
  const kind=p.kind; if(HI) p.kind=17;
  p.profile([gold,leather],0,0,5,[[-19,6],[-13,5],[13,4]]);
  if(HI) { const h0=p.hard; p.hard=true; Fine.rope(p,gold,[-20,-14,-7,0,7,14,20].map(x=>[x,10+x*x*.004,0]),t=>3.3-.8*Math.abs(2*t-1)**2,16); p.hard=h0; }
  else p.beam(gold,[-20,10,0],[20,10,0],5,5);
  const edge=(y,w)=>[[w,y,0],[0,y,-4],[-w,y,0],[0,y,4]];
  p.loft((k,i)=>i%2?white:steel,[edge(12,9),edge(length-21,6),[[0,length,0]]],false);
  if(HI) Arms.hilt(p,length,blue);
  p.kind=kind;
}

function quiver(p) {
  if(HI) return Arms.quiver(p,blue);
  p.beam(oak,[-16,-4,-21],[21,56,-33],11,15,6);
  p.beam(honey,[18,51,-32],[23,58,-34],16,16,6,false);
  for(let i=-1;i<=1;i++) {
    const x=45+i*7,y=81-i*5;
    p.beam(wood,[21+i*6,53,-33],[x,y,-43],2,2,3,false);
    p.beam(i?white:blue,[x-4,y-6,-41],[x+4,y+6,-45],4,3,3);
  }
}

function bows(part,p,hunter) {
  const string=part('string',0,0,hunter?-24:26,'grip');
  if(HI) {
    if(hunter) Arms.selfBow(p,string);
    else Arms.crossbow(part('stock',0,0,0,'grip',metal),string);
    Arms.nocked(part('nock',0,4,0,'grip'),hunter?144:107,!hunter,blue);
    return;
  }
  for(const s of sides) {
    const mid=hunter?[44*s,35*s,-6]:[53*s,0,47];
    const end=hunter?[71*s,57*s,-24]:[82*s,0,26];
    p.beam(hunter?oak:iron,[0,0,hunter?0:50],mid,6,5,5,false);
    p.beam(hunter?honey:steel,mid,end,5,2,5,'end');
    string.beam(bone,[end[0],end[1],0],[0,0,-40],1.1,1,3,false);
  }
  if(!hunter) {
    p.barrel([oak,wood,iron],0,-6,5,[[-69,9,11,-5],[-55,8,8],[-14,7,7],[61,6,5]]);
    p.beam(gold,[0,-18,-37],[0,1,-37],5);
  }
  const arrow=part('nock',0,4,0,'grip');
  const length=hunter?144:107;
  arrow.beam(honey,[0,0,0],[0,0,length-15],2.3,2.3,4,false);
  arrow.beam(silver,[0,0,length-15],[0,0,length],6,0);
}

function firearm(part,p,id) {
  const rocket=id==='rebel', long=id==='musketeer'||id==='brigand', length=rocket?98:long?135:97;
  if(HI) {
    const gun=part('gun',0,0,0,'grip',metal);
    if(rocket) Arms.launcher(gun,red,part('warhead',0,0,0,'grip',metal)); else if(long) Arms.musket(gun,length); else Arms.rifle(gun,length,blue);
  } else if(rocket) {
    p.beam(oak,[0,-10,1],[0,10,4],5);
    p.barrel([red,iron,khaki,ink,red,wine,red],0,17,7,
      [[-81,17],[-68,14],[-36,14],[59,13],[63,14],[70,13],[80,17],[98,0]]);
    p.beam(iron,[-5,14,38],[-5,-4,38],5);
  } else {
    p.beam(oak,[0,-10,1],[0,10,4],5);
    p.barrel(long?wood:ink,0,6,5,[[-38,7,11,-5],[-12,5,6],[4,7,8],[long?88:55,5,6]]);
    p.barrel([iron,steel,ink,long?gold:iron,ink],0,12,6,
      [[-8,5],[32,5],[length-14,4],[length-10,5],[length,5],[length,3]]);
    if(long) {
      p.beam(gold,[5,8,6],[9,17,2],3);
      p.beam(silver,[0,5,82],[0,14,82],6);
    } else {
      p.beam(coal,[0,5,19],[0,-17,24],8,6);
      p.barrel(iron,0,20,5,[[1,4],[24,4]]);
      p.beam(ink,[0,9,13],[0,20,13],4);
    }
  }
  const flash=part('flash',0,rocket?17:12,rocket&&HI?50:length,'grip',light);
  flash.barrel([white,gold],0,0,5,[[0,4],[7,14],[34,0]]);
}

function cross(p,x,y,z,w) {
  p.patch(green,x,y,z,w,w/3);
  p.patch(green,x,y,z,w/3,w);
}

function kit(p,bag) {
  p.beam(wood,[0,-50,0],[0,130,0],3.5);
  p.beam(gold,[0,128,0],[0,140,0],5,0);
  if(HI) {   // 風でゆるく波うつ救護の旗と、持ち手・留め金の付いた箱
    const f=(k,q)=>p.face(k,...q), h0=p.hard, Z=(x,y)=>-x/68*(4.4*sin(x*.115+y*.02)+1.2*sin(x*.25)), area=(c,x0,x1,y0,y1,o)=>sheet(f,c,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],20,8,Z,o);
    p.hard=true;
    area(white,0,-68,79,127,.4); area(green,-15,-53,97,109,1); area(green,-28,-40,84,122,1);
    hem(f,bone,[[0,79],[-68,79],[-68,127],[0,127]],Z,.8);
    p.hard=h0; bag.hard=true;
    Fine.rope(bag,oak,Array.from({length:11},(_,i)=>{ const t=i/10*Math.PI; return [9*cos(t),-9+8*sin(t),0]; }),1.5,8);
    for(const s of sides) { bag.box(gold,s*15,-15,14,4,6,2); bag.hard=true; for(const z of sides) { bag.box(oak,s*22.6,-35,z*12.4,5,12,5); bag.hard=true; } }
    bag.hard=false;
  } else {
  p.box(white,-34,103,0,68,48,4);
  cross(p,-34,103,2.2,38);
  p.box(green,-34,103,-2,38,12,2);
  p.box(green,-34,103,-2,12,38,2);
  }
  bag.beam(oak,[0,0,0],[0,-12,0],6);
  bag.plate([wood,honey],0,-25,0,48,33,27);
  bag.patch(white,0,-26,14,26,23);
  cross(bag,0,-26,14.2,20);
}

// The hand is a target in shoulder space. Solve two equal bones with an outward
// elbow pole, so even a moving secondary grip stays registered to the stock.
const downAxis=new THREE.Vector3(0,-1,0);
function armSolver(upper,lower,hand,s) {
  const direction=new THREE.Vector3(), bend=new THREE.Vector3(), axis=new THREE.Vector3();
  function bone(node,from,to) {
    axis.subVectors(to,from);
    node.scale.y=axis.length()/33;
    node.quaternion.setFromUnitVectors(downAxis,axis.normalize());
  }
  return function solve() {
    direction.subVectors(hand.position,upper.position);
    const d=direction.length()*.5;
    direction.normalize();
    bend.set(1.65*s,-1,-.68);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    lower.position.copy(upper.position).addScaledVector(direction,d)
      .addScaledVector(bend,Math.sqrt(Math.max(0,1089-d*d)));
    bone(upper,upper.position,lower.position);
    bone(lower,lower.position,hand.position);
  };
}

function infantry(part,id) {
  const hero=id==='hero', wild=id==='warrior'||id==='raider', foe=['raider','raider_spear','brigand','rebel'].includes(id);
  const knight=id==='knight', blade=id==='swordsman'||knight, spear=id.endsWith('spear')||id==='spearman';
  const hunter=id==='archer', bowman=id==='crossbow'||hunter, medic=id==='medic';
  const modern=id==='rifleman'||id==='rebel', melee=wild||blade||spear;
  const mark=foe?red:blue, face=foe||wild||hunter?tan:skin;
  const coat=hero||medic?white:knight?steel:wild||hunter?wood:foe?coal:modern?khaki:blue;
  const trim=foe?wine:hero?teal:medic?blue:gold;
  const sleeve=wild||hunter?face:blade?steel:coat;
  legs(part,wild||hunter?face:foe?coal:modern?khaki:navy,knight?steel:leather,knight?iron:oak,hero||medic);
  let keepsakes;
  const p=part('body',0,78,0,'root',knight?metal:cloth);
  p.profile([coat,coat,leather,coat,coat,coat],0,0,7,
    [[hero||medic?-31:-12,hero||medic?31:26,hero||medic?25:20],[3,24,19],[9,19,15],[16,18,14],[40,24,16,1],[49,25,14],[54,12,10]]);
  if(HI && !knight) p.skirt=hero||medic?-31:-12;
  p.patch(trim,0,12,14.6,10,6);
  p.profile(face,0,1,5,[[51,8],[61,8]],false);
  headwear(part('head',0,56,2,'body',knight?metal:cloth),id,face,mark);
  if(wild||hunter) {
    p.profile([oak,honey],0,0,7,[[35,26,18],[46,29,19],[53,15,13]],false);
    for(let i=-2;i<=2;i++) p.beam(i%2?honey:oak,[i*8,39,16-Math.abs(i)*2],[i*9,27+i%2*5,17-Math.abs(i)*2],5,0,4,false);
    p.profile(mark,0,0,6,[[8,20,16],[15,20,16]],false);
    if(hunter) quiver(p);
    else {
      p.beam(bone,[-21,45,9],[17,23,12],4);
      if(HI) pelt(p,foe?0x5a4438:0x8a5c36); else p.beam(oak,[0,43,-15],[0,1,-33],15,0,5);
    }
  } else if(blade||spear) {
    const armor=knight?steel:foe?iron:spear?bronze:iron;
    p.profile([armor,trim,armor],0,0,7,[[19,19,16],[25,21,17],[28,21,17],[46,25,18]],false);
    if(HI) {   // 胸の丸みに沿った、浮き彫りのひし形
      const h0=p.hard; p.hard=true;
      const at=(u,v)=>{ const x=7*u, y=36.5+10.5*v, t=Math.min(1,Math.max(0,(y-28)/18)), w=21+4*t, d=17+t; return [x,y,d*Math.sqrt(1-(x/w)**2)+1.1+1.9*(1-Math.abs(u)-Math.abs(v))]; };
      for(const i of sides) for(const j of sides) for(let k=0;k<6;k++) { const a=k/6, b=(k+1)/6, q=[at(0,0),at(i*(1-a),j*a),at(i*(1-b),j*b)]; if(i*j<0) q.reverse(); p.face(Fine.shade(foe?0xb03028:0xf1ead8,(i>0?1:.86)*(j>0?1.05:.88)),...q); }
      Fine.rope(p,trim,[[0,1.12],[1.12,0],[0,-1.12],[-1.12,0],[0,1.12]].flatMap(([u,v],n,A)=>n<4?[0,.25,.5,.75].map(e=>[u+(A[n+1][0]-u)*e,v+(A[n+1][1]-v)*e]):[[u,v]]).map(([u,v])=>at(u,v)),.75,6);
      p.hard=h0;
    } else p.diamond(white,0,36,17,13,18);
    if(blade && HI) {
      if(!knight) for(const s of sides) for(let j=2;j>=0;j--) {   // 腰に沿って重なる草摺
        const h0=p.hard, N=10, y=5-j*5.4, g=1+j*.055; p.hard=true;
        const arc=(yy,k)=>[...Array.from({length:N+1},(_,i)=>[i,1]),...Array.from({length:N+1},(_,i)=>[N-i,0])].map(([i,o])=>{ const a=s*.62+(i/N-.5)*.86, r=k+o*.075; return [25.5*r*sin(a),yy-1.6*(1-(2*i/N-1)**2)*(yy<y?1:0),20.5*r*cos(a)]; });
        p.loft(j%2?steel:0x7d909e,[arc(y-7,g+.05),arc(y,g)]);
        for(const e of sides) { const a=s*.62+e*.34, r=g+.1; orb(p,gold,25.5*r*sin(a),y-2.6,20.5*r*cos(a),1.1,1.1,1.1,8,5); }
        p.hard=h0;
      }
    } else if(blade) {
      for(const s of sides) p.beam(armor,[s*10,19,11],[s*19,0,14],8,11,4,'end');
    }
    if(knight) cape(p,blue,80,40);
    else if(id==='swordsman') cape(p,blue,61,36);
  } else if(hero) {
    keepsakes=scientistGear(part,p);
  } else {
    strap(p,id==='musketeer'?white:oak);
    p.profile(mark,0,0,6,[[49,16,14],[56,13,12]],false);
    if(id==='brigand') cape(p,coal,73,44);
    if(id==='musketeer') {
      strap(p,white,-1);
      if(HI) {   // 斜めにしょった革の筒と、丸めた毛布
        const h0=p.hard, A=[-13,-6,-33], B=[8,46,-22], at=t=>A.map((v,k)=>v+(B[k]-v)*t);
        p.hard=true;
        Fine.rope(p,(i)=>Fine.shade(0x6b3c26,1+.05*(i%2)),[0,.001,.03,.5,.97,1].map(at),t=>t<.1?6.5:8.6,20);
        orb(p,0x4a2818,...at(.995),8.8,3.4,8.8,20,8); orb(p,0x4a2818,...at(.004),7,3,7,20,8);
        for(const t of [.12,.5,.88]) Fine.rope(p,gold,[at(t-.012),at(t+.012)],9.2,20);
        Fine.rope(p,(i,j)=>Fine.shade(0xe6dcc6,.88+.12*(j%2)),[[-18,51,-21],[-17,51,-21],[0,52,-22],[17,51,-21],[18,51,-21]],5.6,14);
        for(const s of sides) { orb(p,0xc8bba0,s*18,51,-21,1.6,5.4,5.4,14,8); Fine.rope(p,leather,[[s*10,51.5,-21.6],[s*12,51.5,-21.5]],6.2,14); }
        p.hard=h0;
      } else {
      p.beam(white,[-9,50,-12],[10,50,-12],7);
      p.beam(oak,[-12,-5,-40],[6,43,-18],11,14,5);
      }
    }
    if(medic) {
      p.profile(oak,0,-23,6,[[5,18,11],[29,20,13],[34,18,12]]);
      if(HI) {   // 救護かばんのふた、留め金、白い札
        const box=(...a)=>{ p.box(...a); p.hard=true; }, h0=p.hard;
        p.hard=true;
        box(0x7a4a32,0,30,-25,42,9,28); box(0x7a4a32,0,22,-36.4,41,15,3); box(white,0,20,-38.4,15,15,1.2);
        for(const [w,h] of [[10,3.4],[3.4,10]]) box(green,0,20,-39,w,h,1.2);
        for(const s of sides) { box(leather,s*14,16,-38,3,20,1.6); box(gold,s*14,14,-39,4.6,4,1.4); }
        p.hard=h0;
      }
      if(!HI) { p.patch(white,11,34,16,14,13); cross(p,11,34,16.4,10); }
    }
    if(modern) {
      if(HI) {   // 背のうの上に、巻いた寝袋
        const h0=p.hard; p.hard=true;
        Fine.rope(p,(i,j)=>Fine.shade(foe?0x6a4a3a:0x7d8560,.86+.14*(j%2)),[[-22,54,-24],[-21,54,-24],[0,55,-25],[21,54,-24],[22,54,-24]],6.4,16);
        for(const s of sides) { orb(p,0x4c5238,s*22,54,-24,1.6,6.2,6.2,16,8); Fine.rope(p,mark,[[s*11,54.4,-24.5],[s*14,54.4,-24.4]],7,16); }
        p.hard=h0;
      } else p.beam(mark,[-17,45,-23],[-41,45,-23],8,7,5,'end');
      if(HI) pack(p,foe?0x6b4632:0x4e5a3c); else p.profile(foe?oak:navy,0,-22,6,[[10,21,12],[48,21,12]]);
      p.profile([iron,mark],0,0,6,[[20,22,18],[36,25,20],[42,25,19]],false);
      for(const s of sides) p.box(foe?leather:khaki,9*s,25,17,14,14,8);
    }
    if(id==='crossbow') {
      p.profile([gold,blue,gold],0,-32,6,[[-47,31,14],[-37,41,19],[48,41,19],[55,32,15]]);
      if(HI) Arms.pavise(p); else p.beam(gold,[0,-38,-49],[0,51,-49],4);
    }
  }
  for(const s of sides) {
    const left=s<0, name=left?'L':'R';
    const upper=part('arm'+name,24*s,46,0,'body',blade?metal:cloth);
    if(blade||id==='musketeer') {
      upper.profile(HI&&!blade?[sleeve,sleeve,trim,sleeve,sleeve]:[sleeve,blade?iron:sleeve,trim,blade?silver:blue],0,0,5,
        HI&&!blade?[[-36,6.4],[-19,8.8],[-16.4,10.6],[-12.6,10.9],[-6,10.6],[6,8.6]]:[[-36,7],[-14,11],[-11,15],[-7,15],[6,9]],'end');
      if(HI) { const h0=upper.hard; upper.hard=true; orb(upper,blade?silver:blue,0,5.4,0,9.2,5.6,9.2,22,10); upper.hard=h0; }
    } else {
      upper.profile(sleeve,0,0,5,[[-36,5.8],[-24,7],[-10,8.8],[1,8.8],[6.5,6.8],[9.6,3.2]],'end');
    }
    const lower=part('wrist'+name,0,0,0,'body',blade?metal:cloth);
    lower.profile([trim,blade?steel:wild||hunter?oak:sleeve,sleeve],0,0,5,
      [[-29,5.2],[-24,6],[-11,7.6],[3,6.2]],'end');
    if(HI) { const h0=lower.hard; lower.hard=true; orb(lower,sleeve,0,1,0,6.5,6.8,6.5,18,10); lower.hard=h0; }   // ひじの丸み
    const hand=part(left?'off':'grip',0,0,0,'body',melee&&!left&&!wild?metal:cloth);
    figHand(hand,blade?iron:modern?leather:face,s) || hand.profile(blade?iron:modern?leather:face,0,0,4,[[-8,5],[-2,8,8],[7,6,6]]);
    if(left) {
      if(melee) shield(hand,wild,foe,blade);
      if(medic) kit(hand,part('bag',0,0,0,'grip'));
    } else if(wild) {
      hand.profile([oak,wood,mark,foe?iron:oak],0,0,6,
        [[-18,5],[25,6],[44,15,13,0,4],[52,16,14,0,5],[67,11,11,0,7]]);
      if(foe) for(const j of sides) hand.beam(steel,[6+j*10,58,0],[7+j*26,63,0],6,0);
      if(HI) { Arms.club(hand,foe,mark); const h0=hand.hard; hand.hard=true; orb(hand,foe?iron:0x7a4428,7,66,0,11.4,4.6,11.4,22,8); hand.hard=h0; }
    } else if(spear) {
      if(HI) {   // 木の柄に、しのぎの立った穂先と、巻いた革
        const h0=hand.hard, S=Fine.shade, B=[[124,3],[130,8.4],[137,9.6],[148,6.4],[158,2.8],[166,0]];
        hand.hard=true;
        Fine.rope(hand,(i,j)=>S(wood,.86+.12*(j%3)),Array.from({length:10},(_,i)=>[.35*sin(i*1.7),0,-76+i*22]),3.5,12);
        Fine.rope(hand,(i)=>S(leather,i%2?1.35:1),Array.from({length:19},(_,i)=>[0,0,-10+i*1.2]),t=>4.1+.3*Math.abs(sin(t*28)),12);
        Fine.rope(hand,iron,[[0,0,-76],[0,0,-80],[0,0,-86]],t=>4.2*(1-t)+.2,10);
        Fine.rope(hand,trim,[[0,0,112],[0,0,114],[0,0,120],[0,0,125],[0,0,128]],t=>5-1.6*t,12);
        for(const s of sides) Fine.rope(hand,foe?0x7a2430:0x2a56b0,[[0,s*3,113],[s*4,s*6,105],[s*2,s*7,96]],t=>2.2*sin(PI*(.2+.8*t))+.1,6);
        for(let k=0;k<B.length-1;k++) for(const s of sides) for(const f of sides) {
          const q=(m,e)=>[e?0:0+f*(1.9-1.7*m/5)*1,s*B[m][1]*e,B[m][0]], a=[q(k,0),q(k,1),q(k+1,1),q(k+1,0)];
          if(s*f<0) a.reverse();
          hand.face(S(foe?0x9aa3ab:0xd2dde2,s>0?1.06:.84),...a);
        }
        hand.hard=h0;
      } else
      hand.barrel([oak,leather,wood,trim,silver,silver],0,0,5,
        [[-79,4],[-10,4],[11,4],[121,4],[131,6],[140,10,5],[157,0]]);
    } else if(blade) sword(hand,knight?94:109);
    else if(bowman) bows(part,hand,hunter);
    else if(hero) {
      keepsakes.bare=hand.finish();
      hand.beam(ink,[-3,-10,4],[4,12,-4],1.5,2,4);
    } else if(!medic) firearm(part,hand,id);
  }
  return (r,data)=>{
    const left=armSolver(r.armL,r.wristL,r.off,-1), right=armSolver(r.armR,r.wristR,r.grip,1);
    const hand=r.grip, off=r.off;
    if(!hero) data.pace=r.pace=pacer(.46,12,{R:id==='knight'?18:14,D:.38});   // 騎士は歩兵でいちばん足が速い
    if(hero) heroPoses(r,data);
    const gear=hero ? {...keepsakes,pen:hand.geometry,notes:r.book.geometry} : null;
    const fight=blade?'blade':spear?'spear':wild?'club':null;
    const pose=(t,state,a)=>{
      const walk=gait(r,t,state==='walk'), breath=sin(3.8*t), attack=state==='attack';
      if(attack && a && fight) {
        // One committed blow: the pose table owns the arms, torso and stance.
        const q=swing(fight,a), air=hop(fight,a), lunge=q[10];
        r.left.rotation.x=-lunge*1.05; r.leftKnee.rotation.x=Math.max(0,lunge*.95);
        r.right.rotation.x=lunge*.72; r.rightKnee.rotation.x=.16+Math.abs(lunge)*.3;
        const sink=q[9]*.55;
        r.left.position.y=r.right.position.y=78-sink+air;
        r.left.position.z=q[8]*.55+4; r.right.position.z=q[8]*.35-4;
        r.body.position.set(0,78-sink+air+breath*.6,q[8]*.6);
        r.body.rotation.set(q[7],q[6],0);
        r.head.rotation.set(-q[7]*.6,-q[6]*.7,0);
        hand.position.set(q[0],q[1]+breath*.5,q[2]);
        hand.rotation.set(q[3],q[4],q[5]);
        off.position.set(-42+q[11],20+q[12]+breath,26+q[13]);
        off.rotation.set(-.07,.08,-.05);
        left(); right();
        return;
      }
      if(fight||data.pace) { const w=state==='walk', z=fight?4:0; r.left.position.set(r.left.position.x,w&&r.left.userData.y||78,z); r.right.position.set(r.right.position.x,w&&r.right.userData.y||78,-z); }
      const hit=attack?(a?pulse(a):strike(t)):0, kick=a&&attack?kickOf(a):hit**5;
      r.body.position.set(0,78+1.35*breath-(data.pace&&state==='walk'?.85*(78-Math.min(78,r.left.userData.y,r.right.userData.y)):3*walk*walk),spear?12*hit:0);
      r.body.rotation.set(.028*breath+(melee ? .16*hit:-.09*kick),-.12*walk-(blade ? .31*hit:0),.025*walk);
      r.head.rotation.set(-.018*breath,.1*walk+.08*sin(2*t),0);
      if(hero) scientistPose(r,t,state,walk,breath,gear);
      else if(melee) {
        off.position.set(-42,18+2*breath,24-9*walk+4*hit);
        off.rotation.set(-.07,.08+.14*hit,-.08*walk);
        hand.position.set(spear?43:46,19+5*hit+breath,31+11*walk+(spear?29:15)*hit);
        hand.rotation.set((spear?-.63+.57*hit:-.12+1.51*hit)+.09*walk+.03*breath,0,
          spear?-.04:(knight?-.19:-.31)+.51*hit);
      } else if(medic) {
        off.position.set(-48,-5+breath,30-8*walk);
        off.rotation.z=.04*walk;
        hand.position.set(53,-8+41*hit,14+29*hit+17*walk);
        hand.rotation.x=.16*walk;
      } else if(bowman) {
        const draw=hunter && attack?(a?load(a):1-strike(t+.192)):0;
        hand.position.set(hunter?1:7,attack?46:36,58-10*kick+4*walk);
        hand.rotation.x=attack?-.05-.08*kick:.11+.06*walk;
        r.string.scale.z=hunter ? .2+.8*draw:1-.88*kick;
        r.nock.position.z=r.string.position.z-40*r.string.scale.z;
        r.nock.visible=hunter?(!attack||draw>.06&&!(a&&a.p>=0)):a&&attack?(a.p<0||a.p>.75):kick<.65;
        off.position.set(hunter?-5:0,hunter?1:-12,hunter?r.nock.position.z:-37)
          .applyQuaternion(hand.quaternion).add(hand.position);
        r.body.rotation.y-=.18*draw;
        if(a&&attack) { r.body.rotation.x-=.1*draw-.06*kick; r.head.rotation.x+=.05*draw; }
      } else {
        hand.position.set(id==='rebel'?28:16,attack?38:29,17-9*kick+3*walk);
        hand.rotation.x=(attack?-.04-.22*kick:.4+.07*walk)+.025*breath;
        off.position.set(-6,0,!HI?36:id==='rebel'?26:id==='rifleman'?33:29).applyQuaternion(hand.quaternion).add(hand.position);
          if(a&&attack) {
          // Every third soldier drops to one knee; the shoulder takes the recoil.
          const kneel=a.kneel?1:0, rock=kick*.16;
          r.body.rotation.x+=.1-rock; r.body.position.z-=9*kick; r.body.position.y-=30*kneel;
          r.head.rotation.z=-.1; r.head.rotation.x=.04;
          r.left.position.y=r.right.position.y=78-30*kneel;
          r.left.rotation.x=kneel?-1.25:-.24; r.leftKnee.rotation.x=kneel?1.3:.1;
          r.right.rotation.x=kneel?.28:.26; r.rightKnee.rotation.x=kneel?1.2:.12;
        } else if(state!=='walk') r.left.position.y=r.right.position.y=78;
        r.flash.visible=a?attack&&a.p>=0&&a.p<.14:kick>.5;
        if(r.warhead) r.warhead.visible=!attack||(a?a.p<0||a.p>.6:kick<.12);   // 撃つと弾頭が飛び、しばらくして次を込める
        r.flash.scale.setScalar(a?.7:1);
      }
      left();
      right();
    };
    data.animate=(t,state,a)=>{
      pose(t,state,a);
      const lean=r.body.rotation.x, walk=state==='walk';
      if(!hero) { const g=state==='attack'?.02:.34; flex(hand,t,.7,g); flex(off,t,3.1,g); }   // 打ち込む間は、しっかり握る
      if(!knight) swayHem(r.body,r.left.rotation.x-lean,r.right.rotation.x-lean,t,sin(6*t),walk,hero||medic?1:.7);
      if(walk && (hero||medic) && r.body.morphTargetInfluences) r.body.morphTargetInfluences[2]+=.1;   // 長い上着は、足の出るぶん大きくひらく
      swayCape(r.body,knight?0:3,t,walk?1:state==='attack'?.7:0);
    };
    data.animate(0,'idle');
  };
}

// The scientist stays the same through the eight eras. WarView supplies the
// three era-specific escorts and owns the down rotation, selection and health.
function scientistGear(part,p) {
  p.profile([oak,teal,oak],0,-29,6,[[5,21,17],[32,23,18],[42,24,18],[47,20,15]]);
  p.beam(bone,[-26,50,-36],[26,50,-36],9,9,6);
  for(const s of sides) {
    p.beam(oak,[17*s,49,10],[15*s,18,9],3);
    p.face(ice,[13*s,50,12],[0,26,16],[3*s,52,15]);
    p.face(ice,[3*s,52,15],[0,26,16],[13*s,50,12]);
  }
  p.diamond(teal,0,41,17,9,26);
  // The pose swaps just the item and writing hand. All variations are cached.
  const book=part('book',0,0,0,'off');
  book.box(teal,0,0,0,41,6,33);
  book.box(white,0,3,0,37,2,30);
  for(let i=-1;i<=1;i++) book.face(steel,[-12,4.2,6*i],[12,4.2,6*i],[12,4.2,6*i-1.5],[-12,4.2,6*i-1.5]);
  const photo=new Part(), ribbon=new Part(), tablet=new Part();
  photo.box(white,0,0,0,44,2,32);
  photo.box(ice,0,1,0,40,1,28);
  tablet.plate(steel,0,0,0,84,12,45);
  for(const s of sides) {
    const x=13*s;
    tablet.profile(ink,x,0,7,[[6,11],[6.6,9]],false);
    for(const j of sides) tablet.face(ink,[x+4*j-1,7,1],[x+4*j+1,7,1],[x+4*j,7,-3]);
    ribbon.beam(red,[0,0,0],[13*s,4,0],2,7,4);
    ribbon.beam(wine,[0,0,0],[8*s,-17,2],4,2,4);
  }
  for(const s of sides) {
    const a=s*8;
    photo.face(s<0?blue:red,[a-7,2,-12],[a-5,2,1],[a+5,2,1],[a+7,2,-12]);
    photo.profile([leather,skin],s*8,4,5,[[1.5,8],[2.8,7],[3.1,5]],'end');
    for(const j of sides) photo.face(ink,[s*8+2*j-1,3.5,5],[s*8+2*j+1,3.5,5],[s*8+2*j,3.5,3]);
  }
  const mark=part('mark',0,.3,0,'root',light);
  mark.profile(gold,0,0,4,[[-.035,0],[0,.035],[.035,0]]);
  return {photo:photo.finish(),ribbon:ribbon.finish(),tablet:tablet.finish()};
}

function heroPoses(r,data) {
  // Pose handles keep the old animate(t,true) interface while driving the same
  // skeleton. Only the selected handle is called by WarView each frame.
  function pose(name) {
    const handle=new THREE.Group();
    handle.name=name;
    handle.visible=name==='idle';
    handle.userData.animate=t=>data.animate(t,name);
    return handle;
  }
  r.root.scale.setScalar(.00114);
  r.root.parent.add(r.mark); r.mark.userData.roll=true;   /* 頭上の印は時刻だけで回る。姿勢のつなぎに混ぜない */
  Object.assign(data,{walk:pose('walk'),pose:pose('idle'),mark:r.mark,
    keep:{photo:pose('photo'),sketch:pose('sketch'),wave:pose('wave')},
    still:0,dayPose:null,esc:[],escType:null});
}

function scientistPose(r,t,state,walk,breath,gear) {
  const moving=state==='walk', wave=state==='wave', photo=state==='photo';
  const point=state==='attack', sketch=state==='sketch';
  const hip=photo?35:sketch?46:78;
  r.body.scale.set(moving ? .97 : 1, sketch ? 1.12 : photo ? 1.09 : 1, moving ? .86 : 1);
  r.left.position.y=r.right.position.y=hip;
  r.mark.position.y=.3+.02*sin(t*3);
  r.mark.rotation.y=2*t;
  r.grip.geometry=moving||wave||point||photo ? gear.bare : gear.pen;
  r.book.visible=!moving&&!point;
  r.book.geometry=wave?gear.ribbon:photo?gear.photo:sketch?gear.tablet:gear.notes;
  r.book.position.set(18,6,8);
  r.book.rotation.set(-.28,0,0);
  r.off.position.set(-26,-16,4-24*walk);
  if(moving) r.grip.position.set(27,-16,4+24*walk);
  else if(wave) {
    r.grip.position.set(10,68,23);
    r.off.position.set(-34,-5,32);
    r.head.rotation.set(-.18,.37*sin(1.7*t),0);
    r.book.position.set(0,-5,6);
    r.book.rotation.set(-.23+.1*breath,-.35,.2*sin(t*2.2));
  } else if(point) {
    r.grip.position.set(29,42+9*strike(t),62);
  } else if(photo) {
    const look=Math.max(0,-sin(t*tau/14));
    r.body.position.y=hip;
    r.body.rotation.x=.04-.1*look+.015*breath;
    r.left.rotation.x=r.right.rotation.x=-1.29;
    r.leftKnee.rotation.x=r.rightKnee.rotation.x=.04;
    r.head.rotation.set(.4-.92*look,.08*sin(t),-.06);
    r.off.position.set(-20,29,46);
    r.grip.position.set(20,29,46);
    r.book.position.set(20,3,0);
    r.book.rotation.x=-.94+.04*breath;
  } else if(sketch) {
    const pause=Math.max(0,-sin(t*tau/10)), pitch=.32-.07*pause;
    r.body.position.y=hip;
    r.body.rotation.x=pitch;
    r.left.rotation.x=-1.46;
    r.leftKnee.rotation.x=1.46;
    r.right.rotation.x=-.1;
    r.rightKnee.rotation.x=1.79;
    r.head.rotation.set(.36-.21*pause,.14-.35*pause,0);
    r.off.position.set(-28,-5,27);
    // Keep the stone on the ground as the coat leans forward.
    const y=7-hip, z=60;
    r.book.position.set(32,(y*cos(pitch)+z*sin(pitch))/r.body.scale.y+5,z*cos(pitch)-y*sin(pitch)-27);
    r.book.rotation.x=-pitch;
    r.grip.position.set(14+8*sin(6*t),-4+9*pause,62+4*cos(7*t));
  } else {
    r.head.rotation.x=.43+.05*breath;
    r.off.position.set(-26,17,41);
    r.grip.position.set(2+9*sin(9*t),36+2*sin(3*t),45+7*sin(3*t));
  }
}

function beast(part,id) {
  const horse=id==='horseman', h=horse?97:51, coat=horse?0x88472b:0x656678;
  const back=part('back',0,h), tail=part('tail',0,horse?32:22,horse?-70:-49,'back');
  const head=part('head',0,horse?84:35,horse?91:48,'back');
  const fine=horse && HI;
  if(fine) {
    back.metal=metal;
    cavalry(part,back,head,tail);
    headwear(part('rhead',0,56,2,'rider'),'raider_spear',tan,red);
  } else if(horse) {
    back.barrel(coat,0,16,8,[[-83,13,18,5],[-65,37,36,4],[-38,39,34],[2,40,38,-4],
      [42,42,40,-1],[66,32,36,4],[79,13,21,11]]);
    back.profile(coat,0,45,7,[[9,38,34],[47,29,32,19],[79,21,27,37],[100,17,17,51]]);
    back.profile(ink,0,27,5,[[40,12,16],[75,13,16,29],[100,9,15,55]],'end');
    tail.profile(ink,0,0,6,[[-90,0,0,-46],[-52,14,14,-32],[-20,16,18,-18],[3,9,10]]);
    head.barrel([coat,coat,coat,leather,ink],0,0,7,[[-14,13,16,5],[8,22,25,6],
      [32,20,22,2],[55,14,15,-12],[70,16,14,-17],[82,10,9,-18]]);
    head.barrel(red,0,0,7,[[41,19,21,-3],[49,17,18,-9]],false);
    head.beam(bone,[0,17,25],[0,-3,61],5,2);
    for(const s of sides) {
      head.beam(coat,[13*s,24,5],[18*s,51,-4],9,0);
      head.beam(ink,[17*s,12,26],[22*s,12,28],5);
      back.beam(leather,[s*31,87,36],[s*16,71,140],3,3,3);
    }
    rider(part,back);
  } else {
    back.barrel([soot,coat,coat,coat,coal,coal],0,13,8,[[-60,11,14,2],
      [-42,25,24,3],[-15,22,17,5],[6,26,23],[29,33,32],[47,27,27,4],[55,13,17,7]]);
    back.profile([0xaca89f,coat,coal],0,30,7,[[-8,22,24],[16,37,34],[41,29,29,5],[54,18,18,7]]);
    if(!HI) for(const s of sides) {
      for(let i=0;i<3;i++) back.beam(coal,[s*(22+i*3),36-i*7,27],[s*(36+i*3),24-i*8,4],11,0,5);
      head.beam(ink,[14*s,21,5],[20*s,50,0],12,0,5);
      head.face(0xb97868,[s*14-7,24,12],[s*14+7,24,12],[s*19,42,6]);
      head.beam(bone,[s*10,0,45],[s*10,-12,46],3,0);
      head.beam(red,[s*12,14,29],[s*14,14,34],4);
      head.beam(ink,[s*7,16,31],[s*22,22,21],4,3);
    }
    tail.profile([coal,coat,0xc7c1ad],0,0,7,[[-6,9],[12,15,15,-21],[22,13,16,-37],[26,0,0,-57]]);
    head.barrel([coat,coat,coat,0xbdb5aa,0xbdb5aa,HI?0xbdb5aa:ink],0,9,8,
      [[-13,16,14], [7,28,24],[22,25,20],[32,16,14,-2],[42,13,10,-4],[52,11,8,-4],[61,8,5,-2]]);
    const jaw=part('jaw',0,-5,19,'head');
    jaw.barrel([coal,0xbdb5aa],0,0,6,[[0,16,10],[15,13,6,-4],[36,9,4,-3]]);
    jaw.beam(wine,[0,2,5],[0,1,33],7,5);
    if(!HI) back.profile(wine,0,31,7,[[28,35,33],[34,34,33]],false);
  }
  // A stifle ahead of the hind hock, and a straighter front cannon bone.
  const knee=horse?47:25, spread=horse?26:17, length=horse?55:37;
  if(!fine) for(let i=0;i<4;i++) {
    const s=i%2?1:-1, front=i<2, z=front?length:-length;
    const upper=part('leg'+i,s*spread,0,z,'back'), lower=part('foot'+i,0,knee-h,0,'leg'+i);
    const r=horse?10:7;
    upper.profile(coat,0,0,5,[[knee-h-4,r,r+1],[horse?-18:-9,1.44*r,2*r,front?1:1.23*r],[17,r*1.6,r*1.8]]);
    lower.profile(HI&&!horse?[coat,coat,coat,coat]:[ink,leather,coat,coat],0,0,5,[[-knee,r*1.25,r*1.7,6],[-knee+9,r,r*1.23,4],
      [-knee+13,.75*r,r],[-7,r*.73,r,front?0:-5],[4,r,r]],'start');
  }
  return (r,data)=>{
    const legs=[r.leg0,r.leg1,r.leg2,r.leg3], feet=[r.foot0,r.foot1,r.foot2,r.foot3];
    const G=data.pace=pacer(.44,horse?12:15,{S:.6,R:17,D:.36,L:h/1000});
    data.animate=(t,state,a)=>{
      const moving=state==='walk', attack=state==='attack', hit=attack?(a?pulse(a):strike(t)):0;
      const wind=attack&&a?load(a):0, style=a?(a.v%3+3)%3:0;
      const phase=G.step(t), step=moving?sin(phase):0, breath=sin(4*t);
      const pa=runPhase(phase,G.d), pb=runPhase(phase+PI,G.d), air=moving?Math.max(0,Math.min(cos(pa),cos(pb))):0;   // 速足：対角の脚がそろって浮くあいだ、背も持ち上がる
      r.back.position.set(0,h+1.1*breath-5*step*step+10*air,horse?0:hit*16);
      r.back.rotation.x=.026*step+.05*hit;
      r.tail.rotation.set(.1*breath,.24*sin(6*t)+.25*step,.1*step);
      for(let i=0;i<4;i++) {
        const sign=i===0||i===3?1:-1;
        const p=sign>0?pa:pb, lift=moving?Math.max(0,cos(p)):0;
        legs[i].rotation.x=-(moving?G.S*tread(p):0)-.35*lift;
        feet[i].rotation.x=.84*lift;
        // ひづめ・足先を地面の高さに保つ（背の上下に引きずられず、もぐりもしない）
        const u=legs[i].rotation.x, k=u+feet[i].rotation.x;
        legs[i].position.y=attack?0:(h-knee)*cos(u)+soleDepth(feet[i].geometry,k)+h*(horse?.07:.13)*lift+10*air-r.back.position.y+legs[i].position.z*sin(r.back.rotation.x);
      }
      r.head.rotation.set(.05*breath+.08*step+(attack?(horse ? .17*hit:.83*hit-.42):0),.055*sin(3*t),0);
      if(attack&&a) {
        if(horse) {
          // Rear up, then drop with the blow; other passes shoulder through.
          const rear=style===0?wind*.42:wind*.1;
          r.back.rotation.x+=-rear+.1*hit; r.back.position.y+=rear*62; r.back.position.z+=26*hit-10*wind;
          for(const i of [0,1]) { legs[i].rotation.x=-rear*(1.6+i*.5); feet[i].rotation.x=rear*2.6; }
          for(const i of [2,3]) legs[i].rotation.x=rear*.9;
        } else {
          // Crouch on the haunches, spring, and shut the jaws on contact.
          const fly=style===2?.35:1, spring=a.p>-.3&&a.p<.25?sin((a.p+.3)/.55*PI):0;
          r.back.position.y+=-13*wind+30*spring*fly; r.back.position.z+=-16*wind+52*hit*fly;
          r.back.rotation.x+=.16*wind-.42*spring*fly+.12*hit;
          for(const i of [0,1]) { legs[i].rotation.x=-.9*spring*fly+.35*wind; feet[i].rotation.x=.5*spring; }
          for(const i of [2,3]) { legs[i].rotation.x=.75*spring*fly-.4*wind; feet[i].rotation.x=.55*wind; }
          r.head.rotation.set(-.35*wind+.35*hit,style===2&&a.p>0?.6*sin(a.p*26)*(1-a.p):0,style===1?.35*hit:0);
        }
      }
      if(horse) {
        r.rider.rotation.set(.065*step+.17*hit,-.25*hit,0);
        if(a&&attack) { r.rider.rotation.y=(style===1?-1:1)*(.4*wind-.45*hit); r.swordArm.rotation.x=-.21-1.5*wind+1.25*hit; } else r.swordArm.rotation.x=-.21+.95*hit;
        r.sabre.rotation.x=-.14+.87*hit+.09*step;
      } else r.jaw.rotation.x=attack&&a ? .12+.8*wind*(a.p<-.04?1:0):attack ? .72*(1-hit):.12+.07*breath;
    };
    data.animate(0,'idle');
  };
}

function rider(part,back) {
  back.profile([wine,leather],0,-9,7,[[27,47,49],[40,45,42],[52,31,33]]);
  const p=part('rider',0,49,-13,'back');
  p.profile([coal,red,coal,iron],0,0,6,[[-5,23,16],[12,20,15],[20,21,16],[49,27,17],[58,12,10]]);
  p.profile([tan,tan,wine,coal,iron],0,4,6,[[55,8],[64,13,14],[76,14,14],[81,18],[91,15],[97,5]]);
  for(const s of sides) {
    p.patch(ink,s*6,71,17,5,3);
    p.beam(bone,[s*12,86,3],[s*26,105,-12],7,0);
    p.beam(coal,[s*16,5,0],[s*44,-21,17],13,11,5);
    p.beam(leather,[s*44,-18,17],[s*45,-48,4],10,8,5);
    p.beam(ink,[s*45,-47,1],[s*45,-47,25],10,8);
  }
  p.beam(coal,[-24,48,0],[-36,27,19],11,8);
  p.beam(wine,[-36,27,19],[-30,39,50],9,6);
  const upper=part('swordArm',25,48,0,'rider');
  upper.beam(coal,[0,0,0],[19,-26,10],12,9,5);
  const blade=part('sabre',19,-26,10,'swordArm',metal);
  blade.beam(wine,[0,0,0],[8,6,34],10,7,5);
  blade.beam(gold,[-11,13,34],[27,13,34],5);
  blade.beam(silver,[8,12,34],[14,68,35],8,10);
  blade.beam(white,[14,68,35],[27,102,15],10,0);
}

// Smaller crew figures share a simplified uniform and joint layout. The ram
// crew step in unison, so both left legs can share a single moving buffer.
function crewTorso(p,x,enemy,heavy) {
  const coat=enemy?coal:blue;
  if(HI) {
    const q=new Part(); q.hard=true;
    const S=[[-13,27,23],[9,20,16],[15,19,15],[39,24,17],[48,24,14.5],[54,11,10]], at=(k,i)=>{ const a=tau*i/32; return [S[k][1]*sin(a),S[k][0],S[k][2]*cos(a)]; };
    q.loft([coat,leather,coat,coat,coat],S.map((_,k)=>Array.from({length:32},(_,i)=>at(k,i))));
    figCoat(q,coat,{hem:-13,w:27,d:23,open:true,seed:enemy?1:0});
    const h=new Part(); h.hard=true;
    figHead(h,skin,ink,{stern:true}); figHair(h,ink,{hat:true});
    if(!enemy&&!heavy) tricorn(h,0,15,0); else headwear(h,enemy?'raider_spear':'rifleman',skin,enemy?red:blue);
    for(let i=0;i<h.positions.length;i+=3) h.positions[i+1]+=56,h.positions[i+2]+=2;
    q.positions.push(...h.positions); q.colors.push(...h.colors);
    for(let i=0;i<q.positions.length;i+=3) q.positions[i]+=x;
    p.positions.push(...q.positions); p.colors.push(...q.colors);
    return;
  }
  p.profile([coat,enemy?red:white,coat,coat],x,0,6,
    [[-10,22,16],[8,18,14],[15,19,14],[42,24,16],[50,11,10]]);
  p.profile([skin,skin,skin],x,2,6,[[48,8],[56,9,10],[62,13,13,1],[74,12]]);
  for(const s of sides) p.patch(ink,x+5*s,65,15,4,3);
  if(!enemy&&!heavy) tricorn(p,x,69,2);
  else p.profile([enemy?wine:blue,iron,iron],x,1,6,[[68,17],[73,18],[82,12],[85,6]]);
}

function crewLegs(part,ram) {
  for(const s of sides) {
    const name=s<0?'left':'right', x=ram?0:149, z=ram?-194:-83;
    const thigh=part(name,x,74,z), lower=part(name+'Knee',0,-36,0,name);
    for(const center of ram?[-130,130]:[0]) {
      const a=center+11*s;
      if(HI) {
        figLimb(thigh,ram?coal:navy,[a,2,0],[a,-37,0],[[0,11.5],[.4,10.6],[1,8.4]],16);
        const q=new Part();
        q.profile([ink,leather,leather,leather,Fine.shade(leather,1.4)],0,0,8,[[-42,10,15,3],[-38,10,15,3],[-31,8,10,0],[-17,9,10,-3],[-7,9.6,10.6,-1],[3,8.4,9.4]]);
        figShoe(q,leather);
        for(let i=0;i<q.positions.length;i+=3) lower.positions.push(q.positions[i]+a,q.positions[i+1]+5,q.positions[i+2]);
        lower.colors.push(...q.colors);
        continue;
      }
      thigh.profile(ram?coal:navy,a,0,5,[[-40,8],[3,12]]);
      lower.profile([ink,leather],a,0,5,[[-38,10,16,4],[-27,9,10],[3,8]]);
    }
  }
}

function ram(part) {
  const cart=part('cart');
  cart.box(oak,0,74,-6,209,31,335);
  for(const s of sides) {
    const wheel=part(s<0?'rear':'front',0,56,s*112);
    for(const j of sides) {
      cart.beam(wood,[84*j,72,112*s],[79*j,228,112*s],18,15,5);
      const x=j*108;
      wheel.loft([iron,wood,honey,iron],[[-19,50],[-13,56],[14,56],[18,39],[26,15]]
        .map(([u,r])=>axle(x+j*u,0,0,r,7)).map(ring=>j<0?ring.reverse():ring));
    }
    cart.box(wine,61*s,236,0,154,23,370,0,0,-s*.53);
    for(const z of [-145,0,145]) cart.box(iron,63*s,247,z,158,11,19,0,0,-s*.53);
    cart.beam(leather,[0,244,91*s],[0,145,91*s],9);
  }
  cart.beam(red,[0,275,-192],[0,275,192],15,15,6);
  const crew=part('crew',0,74,-194);
  for(const s of sides) {
    const x=s*130;
    crewTorso(crew,x,true,false);
    for(const j of sides) {
      if(HI) {
        const el=[x+j*25,18,15], w=[s*99+j*8,23,45];
        figLimb(crew,coal,[x+j*23,44,0],el,[[0,8.6],[.4,8.2],[1,6.6]]);
        figLimb(crew,t=>t<.72?coal:t<.8?wine:skin,el,w,[[0,6.6],[.5,6.2],[.72,5.6],[.8,6],[.81,4.8],[1,4.4]]);
        const q=new Part(); q.hard=true; figHand(q,skin,j,.95);
        for(let i=0;i<q.positions.length;i+=3) crew.positions.push(q.positions[i]+w[0],-q.positions[i+2]+w[1],q.positions[i+1]+w[2]+4);
        crew.colors.push(...q.colors);
        continue;
      }
      crew.beam(coal,[x+j*21,42,0],[x+j*22,16,17],10,7);
      crew.beam(leather,[x+j*22,16,17],[s*99+j*8,23,45],8,6,4,false);
    }
  }
  crewLegs(part,true);
  const log=part('log',0,138,0,'root',metal);
  log.barrel([wood,iron,wood,iron,wood,iron,ink,iron],0,0,8,
    [[-193,41],[-146,44],[-120,44],[133,41],[161,44],[190,42],[215,46],[239,33],[247,21]]);
  log.diamond(red,0,0,248,29,32);
  if(HI) { endGrain(log,0,0,-194,40.5); for(const f of sides) endGrain(cart,0,275,f*193,14.4,f,0xb8564a); }
  return (r,data)=>{
    data.animate=(t,state,a)=>{
      const move=gait(r,t,state==='walk',10);
      r.log.position.z=state==='attack'?(a?132*pulse(a)-104*load(a)-10:121*strike(t)-36):move*6+4*sin(3*t);
      r.cart.rotation.x=move*.018;
      roll(r.front,t,6,state==='walk'); roll(r.rear,t,6,state==='walk');
      r.crew.rotation.x=.29+.04*move;
      r.crew.position.y=74+sin(4*t)-2*move*move;
    };
    data.animate(0,'idle');
  };
}

function fieldGun(part,id) {
  const heavy = id==='artillery', radius = heavy ? 57 : 65;
  const cart = part('cart'), wheels = part('wheels',0,radius,0); part('stash');   // stash: 地面に下ろした弾の山・水おけ・弾薬箱
  cart.box(heavy ? navy : oak,0,65,-13,147,36,95);
  cart.plate(blue,0,88,-9,110,31,77);
  for (const s of sides) {
    const x=s*89;
    if (heavy) {
      wheels.loft(ink,[x-19,x+19].map(u => axle(u,0,0,radius,10)));
      wheels.beam(steel,[x+s*18,0,0],[x+s*24,0,0],38,34,8);
      wheels.box(navy,x+s*24,0,0,9,45,13);
      cart.beam(iron,[s*41,65,-22],[s*114,14,-195],24,15);
      cart.box(steel,s*114,15,-191,54,30,29);
      // Sloped shield cheeks leave a central slot for the sliding barrel.
      cart.box(steel,s*75,136,35,88,90,12,-.2,-s*.22);
      cart.box(blue,s*75,173,27,89,17,15,-.2,-s*.22);
      cart.patch(white,s*74,132,47,16,29);
    } else {
      const rim = [[-11,50],[11,50],[11,radius],[-11,radius],[-11,50]];
      wheels.loft(k => k===1 ? iron : wood,rim.map(([d,r]) => axle(x+d,0,0,r,8)).reverse(),false);
      for (let i=0; i<3; i++) wheels.box(honey,x,0,0,11,109,10,i*PI/3);
      wheels.beam(gold,[x-15,0,0],[x+15,0,0],17,17,6);
      cart.box(wood,s*43,84,0,24,63,137);
      cart.box(blue,s*43,92,0,26,19,139);
    }
  }
  if (!heavy) {
    cart.beam(wood,[0,67,-29],[0,16,-171],34,20);
    cart.box(iron,0,14,-165,44,28,37);
  }
  const y = heavy ? 132 : 111, pitch = heavy ? .27 : .09;
  const gun=part('gun',0,y,0,'root',metal);
  const barrel = heavy
    ? [[-71,24],[-12,24],[11,18],[164,15],[166,23],[202,23],[202,13],[189,13]]
    : [[-84,20],[-73,34],[-57,34],[5,29],[11,33],[21,33],[24,28],
       [133,22],[143,30],[159,30],[159,17],[142,17]];
  const colors = heavy ? [iron,steel,iron,silver,navy,steel,ink]
    : [bronze,gold,bronze,honey,gold,honey,bronze,honey,bronze,gold,ink];
  gun.loft(k => colors[k],barrel.map(([z,r]) => bore(0,0,z,r,8)));
  if (heavy) {
    gun.box(navy,0,-21,49,33,23,120);
    gun.box(steel,0,-21,117,22,17,32);
  }
  const flash=part('flash',0,0,heavy ? 202 : 159,'gun',light);
  flash.beam(gold,[0,0,0],[0,0,64],24,0,6);
  flash.beam(white,[-32,0,6],[32,0,6],9);

  const crew=part('crew',149,74,-83);
  crewTorso(crew,0,false,heavy);
  crewLegs(part,false);
  for(const s of sides) {
    const name=s<0?'port':'starboard';
    const upper=part(name,s*22,42,0,'crew');
    if(HI) figLimb(upper,blue,[0,1,0],[s*7,-29,7],[[0,8.8],[.4,8.4],[1,6.8]]); else upper.beam(blue,[0,0,0],[s*7,-29,7],10,8,5);
    const arm=part(name+'Hand',s*7,-29,7,name);
    if(HI) {
      figLimb(arm,t=>t<.74?blue:t<.9?white:skin,[0,0,0],[s*6,-3,30],[[0,6.8],[.5,6.2],[.73,5.8],[.75,6.6],[.89,6.4],[.9,4.7],[1,4.5]]);
      const q=new Part(); q.hard=true; figHand(q,skin,s,.95);
      for(let i=0;i<q.positions.length;i+=3) arm.positions.push(q.positions[i]+s*6,-q.positions[i+2]-3,q.positions[i+1]+35);
      arm.colors.push(...q.colors);
    } else {
      arm.beam(blue,[0,0,0],[s*6,-3,26],9,6,5);
      arm.beam(skin,[s*6,-3,24],[s*6,-3,34],7,6,5);
    }
    if(!heavy&&s<0) arm.beam(oak,[-6,-53,-21],[-6,56,85],4);
  }
  return (r,data)=>{
    r.gun.rotation.x=-pitch;
    data.animate=(t,state,a)=>{
      const move=gait(r,t,state==='walk',10);
      const kick=state==='attack'?(a?kickOf(a):strike(t)**(heavy?3:6)):0;
      const slide=(heavy?73:37)*kick;
      roll(r.wheels,t,8,state==='walk');
      // 移動中は片付け、停まると下ろす
      const down=data.down=state==='walk'?Math.max(0,(data.down??1)-.12):Math.min(1,(data.down??1)+.06); r.stash.visible=down>.02; r.stash.scale.setScalar(Math.max(.02,down*(2-down)));
      r.crew.position.y=74+sin(t*4)-3*move*move;
      r.crew.rotation.set(-.21*kick,-.42-.1*move,0);
      r.port.rotation.x=.21*move;
      r.starboard.rotation.x=-.38*move;
      r.portHand.rotation.x=-.4*kick-.12*move;
      r.starboardHand.rotation.x=.13*move-.25*kick;
      r.gun.position.set(0,y-slide*sin(pitch),-slide*cos(pitch));
      r.flash.visible=kick>.53;
      r.flash.scale.setScalar(kick*(a?1.7:1));
    };
    data.animate(0,'idle');
  };
}

// The axle points outwards on either side. The inner faces of road wheels
// are buried in the track, leaving room for the dished hubs and tread pads.
function wheel(p,s,x,y,z,n,colors,sections,caps=true) {
  p.loft(colors,sections.map(([u,r])=>{
    const ring=axle(s*(x+u),y,z,r,n);
    return s<0?ring.reverse():ring;
  }),caps);
}

function chassis(part,tracked,paint,trim) {
  const hull=part('hull',0,0,0,'root',metal);
  hull.plate([iron,paint],0,85,0,218,95,tracked?344:358,.34);
  const tread=tracked?part('tread',0,0,0,'root',metal):null;
  for(const s of sides) {
    hull.box(paint,s*101,104,0,51,19,317);
    hull.box(trim,s*78,109,161,27,14,12);
    if(tracked) {
      const loop=x=>[[-165,26],[-140,0],[134,0],[168,31],[168,68],[147,92],[-146,92],[-165,71]]
        .map(([z,y])=>[x,y,z]).reverse();
      hull.loft(ink,[loop(75*s),loop(125*s)].map(a=>s>0?a:a.reverse()));
      for(let i=-2;i<=2;i++)
        wheel(hull,s,124,44,62*i,7,[iron,steel],[[-1,32],[5,30],[9,13]],'end');
      for(let i=-4;i<=4;i++) {
        const z=29*i;
        tread.face(iron,[134*s,0,z+7*s],[134*s,0,z-7*s],[134*s,12,z-7*s],[134*s,12,z+7*s]);
        tread.face(iron,[134*s,76,z+7*s],[134*s,76,z-7*s],[134*s,90,z-7*s],[134*s,90,z+7*s]);
      }
    } else {
      hull.box(red,115*s,117,8,23,22,110);
    }
  }
  if(!tracked) for(let i=0;i<3;i++) {
    const pair=part('pair'+i,0,52,128*(i-1),'root');
    for(const s of sides) {
      wheel(pair,s,105,0,0,10,[ink,ink,coal,iron,wine],
        [[-26,43],[-19,52],[19,52],[27,42],[26,28],[37,15]],'end');
      pair.beam(steel,[s*142,-7,0],[s*142,7,0],4);
    }
  }
  return hull;
}

function vehicle(part,id) {
  const missile=id==='missile', tank=id==='tank', tracked=id!=='armored';
  const paint=tracked?blue:coal, trim=tracked?white:red;
  const hull=chassis(part,tracked,paint,trim);
  if(missile) {
    hull.plate(white,0,134,112,144,44,96);
    hull.box(navy,0,140,159,129,26,12);
    hull.patch(ice,0,141,166,111,13);
    for(const s of sides) {
      hull.beam(iron,[s*72,117,-96],[s*72,215,-96],26,19,5);
      hull.beam(gold,[s*86,215,-96],[s*96,215,-96],22,20,6);
    }
    part('pivot',0,215,-96);
    const rack=part('rack',0,0,0,'pivot',metal);
    rack.box(navy,0,0,68,14,124,194);
    rack.box(blue,0,0,68,133,13,194);
    for(const x of [-36,36]) for(const y of [-35,35]) {
      rack.barrel([blue,white,blue,ice,navy],x,y,7,
        [[-46,34],[-22,34],[180,34],[207,35],[207,25],[194,25]]);
      part('nose'+(x>0?1:0)+(y>0?1:0),x,y,195,'rack',metal).beam(gold,[0,0,0],[0,0,23],17,0,HI?20:6);
    }
  } else {
    const top=part('top',0,130,tank?-19:-34,'root',metal);
    top.profile([ink,iron,paint,paint],0,0,8,[[0,79],[16,85],[27,113,118],[73,96,100,-8],[88,72,75,-13]]);
    top.box(trim,0,88,-9,30,5,135);
    top.profile([iron,paint],-36,-26,8,[[86,34],[93,36],[101,29]]);
    top.box(tank?ice:red,0,57,90,93,12,12);
    top.beam(iron,[52,65,-35],[55,142,-48],4,2);
    const gun=part('gun',0,47,68,'top',metal);
    const z=tank?233:189, r=tank?18:12;
    gun.barrel([paint,iron],0,0,8,[[0,41],[35,38],[54,24]]);
    gun.barrel([steel,iron,trim,ink,steel,ink],0,0,8,
      [[44,r+4],[69,r+3],[z-47,r],[z-38,r+4],[z,r+5],[z,r-4],[z-19,r-4]]);
    const flash=part('flash',0,0,z,'gun',light);
    flash.barrel([white,gold],0,0,6,[[0,8],[15,33],[70,0]]);
  }
  return (r,data)=>{
    data.animate=(t,state,a)=>{
      const hit=state==='attack'?(a?Math.max(load(a),pulse(a)):strike(t)):0, kick=state==='attack'&&a?kickOf(a):hit**6, moving=state==='walk';
      /* 履帯も車輪も、止まった所から続けて回す（止まるたびに巻き戻さない） */
      if(tracked) { const u=(r.tread.userData.roll ||= {t,k:.5}), d=Math.max(0,Math.min(.1,t-u.t)); u.t=t; if(moving) u.k=(u.k+9*d)%1; r.tread.position.z=29*(u.k-.5); }
      else for(const w of [r.pair0,r.pair1,r.pair2]) roll(w,t,6,moving);
      r.hull.rotation.x=moving ? .015*sin(16*t):-(a?.05:.016)*kick;
      if(missile) {
        const back=a?kick:hit**8;
        r.pivot.rotation.x=-.24-.58*hit+.08*back;
        r.rack.position.z=-24*back;
        // 4本を順に撃つ。撃った筒は空になり、しばらくして次が込められる
        const gone=state==='attack'&&(a?a.p>=0&&a.p<.6:back>.3); if(gone&&!data.gone) data.shot=((data.shot??-1)+1)%4; data.gone=gone;
        [r.nose01,r.nose11,r.nose00,r.nose10].forEach((n,i)=>{ n.visible=!(gone&&i===data.shot); });
      } else {
        r.top.rotation.y=state==='idle' ? .19*sin(2*t):0;
        r.top.rotation.x=moving ? .025*sin(17*t):-.09*kick;
        r.gun.position.z=68-37*kick;
        r.flash.visible=kick>.45;
        r.flash.scale.setScalar(kick);
      }
    };
    data.animate(0,'idle');
  };
}

function drone(part,id) {
  const ally=id==='skydrone', paint=ally?blue:coal, trim=ally?white:wine, lens=ally?cyan:red;
  const h=ally?350:300;
  const body=part('body',0,h,0,'root',metal);
  body.profile([ink,paint,trim,paint],0,0,9,
    [[-24,29,41],[-5,52,67],[10,52,65],[23,40,54],[30,21,31]]);
  const eyes=part('lights',0,0,0,'body',light);
  // 灯は、黒い縁の中に丸くふくらむガラス。暗いふちから明るい芯へ
  const L=Fine.shade, glow=[L(lens,.24),L(lens,.5),L(lens,.8),lens,L(lens,1.25),ally?0xf2ffff:0xffd9a0], dome=[[0,1],[.45,.96],[.75,.82],[.92,.6],[.98,.4],[1,.12]];
  const bezel=P=>{ const h0=body.hard; body.hard=true; Fine.rope(body,steel,[...P,P[0]],1.5,8); body.hard=h0; }, loop=f=>Array.from({length:36},(_,i)=>f(i/36*tau));
  const glass=(x,y,z,w,h,deep)=>{ eyes.barrel(glow,x,y,28,dome.map(([d,r])=>[z+d*deep,w*r,h*r])); bezel(loop(a=>[x+w*1.03*cos(a),y+h*1.05*sin(a),z+.6])); };
  if(HI) glass(0,1,60,20,8,7);
  else eyes.barrel(lens,0,1,7,[[58,21,8],[67,14,6]]);
  if(ally) {
    body.plate(iron,0,-31,23,38,28,44);
    body.barrel([navy,gold,ink],0,-34,7,[[40,11],[87,8],[98,10],[98,5]]);
  } else {
    body.barrel(ink,0,-14,7,[[28,26,16],[56,20,14]]);
    if(HI) { glass(0,-14,56,10,10,7); eyes.profile(glow,0,0,28,dome.map(([d,r])=>[30+d*6,13*r,13*r])); bezel(loop(a=>[13.4*cos(a),30.6,13.4*sin(a)])); }
    else { eyes.barrel(red,0,-14,6,[[53,11],[64,6]]); eyes.profile(red,0,0,6,[[30,15],[34,11]]); }
  }
  for(let i=0;i<4;i++) {
    const s=i%2?1:-1, j=i<2?1:-1, x=s*(ally?88:81), z=j*(ally?84:77);
    body.beam(ally?navy:ink,[s*24,0,j*24],[x,8,z],14,9,6);
    body.profile([iron,paint,trim],x,z,7,[[-12,12],[-4,19],[11,19],[ally?20:15,14]]);
    const rotor=part('rotor'+i,x,ally?25:19,z,'body',metal);
    const span=ally?63:44;
    if(HI) for(const sign of sides) {   // ねじれた薄い羽根
      const N=14, M=7, h0=rotor.hard; rotor.hard=true;
      const rib=k=>{ const t=k/N, c=k===N?1.2:(4+3.6*Math.sin(Math.min(1,t*1.7)*PI/2)-3*t*t), w=.5-.36*t, d=span*t; return Array.from({length:M*2},(_,i)=>{ const a=i/M*PI, u=c*cos(a)+3*t*t, v=(1.7-.9*t)*sin(a); return [sign*d,u*Math.sin(w)+v*cos(w),sign*(u*cos(w)-v*Math.sin(w))]; }); };
      rotor.loft(k=>k>=N*.8?(ally?ice:red):iron,Array.from({length:N+1},(_,k)=>rib(k))); rotor.hard=h0;
    }
    else for(const sign of sides) {
      rotor.beam(iron,[0,0,0],[sign*span*.79,0,sign*5],4,7,4,false);
      rotor.beam(ally?ice:red,[sign*span*.78,0,sign*5],[sign*span,0,sign*4],7,3,4);
    }
    rotor.profile(paint,0,0,6,[[-6,9],[5,9],[10,4]]);
  }
  return (r,data)=>{
    data.animate=(t,state,a)=>{
      const kick=state==='attack'?(a?kickOf(a):strike(t)**4):0;
      r.body.position.set(0,h+11*sin(5*t)+(ally?0:15*kick),-(ally?9:28)*kick);
      r.body.rotation.set(state==='walk' ? .23:.04+.36*kick,0,.06*sin(t*4));
      r.lights.scale.x=1+kick*.7;
      r.rotor0.rotation.y=r.rotor3.rotation.y=42*t;
      r.rotor1.rotation.y=r.rotor2.rotation.y=PI/2-42*t;
    };
    data.animate(0,'idle');
  };
}

function walker(part,id) {
  const enemy=id==='warmech', paint=enemy?coal:blue, trim=enemy?wine:white, signal=enemy?red:cyan;
  const chest=part('chest',0,177,0,'root',metal);
  chest.profile([iron,paint,trim,paint],0,0,8,
    [[-26,76,65],[33,90,68],[99,123,93],[118,117,88],[143,78,60]]);
  chest.profile([trim,ink,paint,paint],0,0,8,
    [[134,54,44],[157,62,54],[193,66,61],[211,58,51],[223,35,39]]);
  const lights=part('lights',0,0,0,'chest',light);
  // 目と胸の灯：暗いふちから明るい芯へ
  const L=Fine.shade, core=enemy?0xffd9a0:0xf2ffff, glow=[L(signal,.22),L(signal,.5),L(signal,.78),signal,L(signal,1.25),core];
  const lamp=(x,y,z,w,h,R=0)=>{ const from=lights.positions.length, drop=u=>R?61*(1-Math.sqrt(Math.max(0,1-(u/R)**2))):0; lights.hard=true; lights.barrel(glow,x,y,36,[[z-9,w,h],[z-1,w*.97,h*.97],[z+2,w*.84,h*.8],[z+3,w*.66,h*.6],[z+3.6,w*.46,h*.4],[z+4,w*.24,h*.2],[z+4.2,w*.1,h*.08]]); lights.hard=false;
    for(let i=from;i<lights.positions.length;i+=3) lights.positions[i+2]-=drop(lights.positions[i]);
    const h0=chest.hard; chest.hard=true; Fine.rope(chest,steel,Array.from({length:37},(_,i)=>[x+w*1.04*cos(i/36*tau),y+h*1.06*sin(i/36*tau),z-1-drop(w*1.04*cos(i/36*tau))]),Math.min(3,h*.2),8); chest.hard=h0; };
  if(HI) lamp(0,177,enemy?60:63,enemy?25:51,enemy?25:11,enemy?0:67);
  else lights.barrel(signal,0,177,8,[[47,enemy?26:54,enemy?26:12],[64,enemy?18:45,enemy?18:8]]);
  for(const s of sides) {
    const name=s<0?'left':'right';
    const thigh=part(name,54*s,175,0,'root',metal);
    thigh.profile([iron,steel,iron],0,0,6,[[-98,29,30,-9],[-65,31,31,-7],[-52,34,33,-6],[2,41,39]]);
    const lower=part(name+'Knee',0,-86,-9,name,metal);
    lower.profile([iron,paint,trim],0,0,6,[[-65,29,32,9],[-44,40,43,9],[-10,42,46,9],[10,35,37,7]]);
    lower.plate([ink,paint],0,-68,22,83,42,118);
    wheel(lower,s,32,0,3,6,[iron,steel],[[0,23],[11,23],[16,14]]);
    chest.beam(iron,[s*61,21,-80],[s*61,147,-70],29,32,6);
    if(HI) powerCell(chest,s,paint,signal);
    chest.profile([paint,trim,paint],s*136,0,7,[[65,41,51],[111,55,71],[134,51,69],[155,33,45]]);
    if(enemy) { if(HI) Fine.shoulderHorn(chest,s); else chest.beam(iron,[s*139,137,0],[s*183,216,-28],29,0,6); }
    if(HI) lamp(s*43,92,83,20,8.5); else lights.barrel(signal,s*43,92,5,[[72,21,9],[86,18,6]]);
    const arm=s<0?'port':'starboard';
    part(arm,s*141,86,0,'chest',metal).beam(iron,[0,0,0],[0,-85,-9],37,30,6);
    const gun=part(arm+'Gun',0,-85,-9,arm,metal);
    gun.barrel([iron,paint,trim,ink,steel,signal],0,0,8,
      [[-51,36],[-26,56],[72,54],[96,56],[122,40],[126,28],[121,20]]);
  }
  return (r,data)=>{
    if(enemy) r.root.scale.setScalar(.00125);
    data.animate=(t,state,w)=>{
      const move=gait(r,t,state==='walk',9), attack=state==='attack', arm=w?w.v%2:0;
      const a=attack?(w?(arm?0:kickOf(w)):strike(t)**5):0, b=attack?(w?(arm?kickOf(w):0):strike(t+.3)**5):0;
      r.chest.position.y=177+4*sin(t*4)-7*move*move;
      r.chest.rotation.y=.15*move+.09*(a-b);
      r.port.rotation.x=.23*move+.31*a;
      r.starboard.rotation.x=-.23*move+.31*b;
      r.portGun.rotation.x=attack?-.58*a:.32-.46*move;
      r.starboardGun.rotation.x=attack?-.58*b:.32+.46*move;
      r.portGun.position.z=-9-18*a;
      r.starboardGun.position.z=-9-18*b;
      r.lights.scale.y=1+.025*(a+b);
    };
    data.animate(0,'idle');
  };
}

// The tower, wall and prop layouts retain the tile seams and launch offsets
// of war.js. The guard and emplacements use the same materials as the units.
// The bow bends back towards the string at both tips.
function bow(p,x,y,z,size,vertical) {
  if(HI && vertical) {   // 一本の木をなめらかに反らせ、先へ細くする
    const L=[[0,0],[.2,.015],[.42,-.03],[.62,-.12],[.8,-.25],[.93,-.36],[1,-.38]];
    for(const s of sides) {
      const at=([u,v])=>[x,y+s*u*size,z+v*size];
      Fine.rope(p,wood,L.map(at),t=>size*(.05-.03*t),12); Fine.rope(p,bone,[at([.94,-.365]),at([1.03,-.37])],t=>size*(.026-.012*t),8);
      Fine.rope(p,bone,[at([.97,-.38]),[x,y,z-size*.84]],size*.009,5);
    }
    Fine.rope(p,leather,[[x,y-size*.1,z],[x,y+size*.1,z]],size*.064,12);
    Fine.rope(p,honey,[[x,y,z-size*.86],[x,y,z+size*.34]],size*.015,8);
    p.beam(silver,[x,y,z+size*.33],[x,y,z+size*.37],size*.012,size*.036,8); p.beam(silver,[x,y,z+size*.37],[x,y,z+size*.52],size*.036,0,8);
    for(let i=0;i<3;i++) { const a=i*tau/3+.5, q=(r,d)=>[x+r*cos(a),y+r*sin(a),z+d*size], v=[q(0,-.82),q(size*.05,-.84),q(size*.05,-.68),q(0,-.6)]; p.face(white,...v); p.face(white,...v.reverse()); }
    return;
  }
  for (const s of sides) {
    const point = (u,v) => vertical ? [x,y+s*u*size,z+v*size] : [x+s*u*size,y,z+v*size];
    p.beam(oak,point(0,0),point(.59,-.09),size*.095,size*.08);
    p.beam(wood,point(.59,-.09),point(1,-.42),size*.085,size*.045);
    p.beam(bone,point(1,-.42),point(0,-.84),size*.014);
  }
  p.beam(honey,[x,y,z-size*.84],[x,y,z+size*.32],size*.039);
  p.beam(silver,[x,y,z+size*.3],[x,y,z+size*.52],size*.087,0);
}

function lookout(base,seat,weapon) {
  for (const s of sides) {
    for (const j of sides) {
      base.beam(oak,[s*177,3,j*177],[s*148,453,j*148],36,30);
      base.box(iron,s*174,41,j*174,60,40,60);
      base.beam(wood,[s*162,70,j*162],[-s*144,359,j*151],21);
      base.beam(wood,[s*165,70,j*161],[s*151,359,-j*144],21);
    }
    base.box(honey,0,438,s*172,370,19,22);
    base.box(honey,s*172,438,0,22,19,370);
    base.box(oak,0,340,s*168,414,38,30);
    base.box(oak,s*168,340,0,30,38,414);
  }
  base.box(wood,0,374,0,417,38,417);
  base.box(blue,0,326,187,84,103,8);
  base.diamond(gold,0,326,192,51,72);
  for(const s of sides) {
    seat.profile([leather,navy],s*12,0,6,[[0,10,14,4],[32,9,9],[82,12,12]]);
  }
  const guard=new Part();
  crewTorso(guard,0,false,true);
  for(let i=1;i<guard.positions.length;i+=3) guard.positions[i]+=78;
  seat.positions.push(...guard.positions);
  seat.colors.push(...guard.colors);
  seat.beam(white,[0,160,0],[-8,179,-9],6,0);
  if(HI) {
    const arm=(P)=>{ Fine.rope(seat,blue,P.slice(0,4),t=>10-2.2*t,14); Fine.rope(seat,leather,P.slice(3,5),t=>7.9-1.2*t,14); };
    arm([[-20,122,0],[-28,120,14],[-34,117,28],[-26,118,30],[-6,122,22]]); arm([[20,122,0],[22,121,26],[23,119,48],[19,120,66],[11,123,90]]);
    orb(seat,skin,0,123.5,19,6.4,6,7,14,10); orb(seat,skin,8,124,98,6.6,8,6.4,14,10);
  } else {
  seat.beam(blue,[-21,122,0],[-35,116,32],10,8);
  seat.beam(wood,[-35,116,32],[5,124,16],8,6);
  seat.beam(blue,[21,122,0],[23,118,48],10,8);
  seat.beam(wood,[23,118,48],[9,124,98],8,6);
  weapon.beam(skin,[8,-6,0],[8,7,0],8);
  }
  bow(weapon,8,0,0,103,true);
}

function masonry(base,brick) {
  if(HI) return Fine.masonry(base,brick);
  const stone = [0x8d99ad,0xb2bac9,0x99a7ba], clay = [0xb35439,0xcd6d45,0x974536];
  const colors = brick ? clay : stone, h = brick ? 291 : 481;
  const n = brick ? 10 : 8, radius = brick ? 334 : 271;
  base.profile(iron,0,0,n,[[0,radius+39],[50,radius+39],[77,radius]]);
  // Slightly recessed seams give the courses a readable silhouette.
  const layers = [[74,radius]];
  for (let i=1; i<=5; i++) {
    const y = 74+(h-74)*i/5, r = radius-8*i;
    layers.push([y-5,r],[y,r-5]);
  }
  base.profile((k,i) => k%2 ? (brick ? oak : iron) : colors[(i+k)%3],0,0,n,layers);
  base.profile(k => [iron,blue,gold,steel][k],0,0,n,
    [[h-4,radius-45],[h+31,radius+14],[h+55,radius+14],[h+63,radius+16],[h+80,radius+16]]);
  for (let i=0; i<8; i++) {
    const a = i*PI/4;
    if (!brick) {
      base.box(steel,sin(a)*237,h+114,cos(a)*237,106,78,79,0,a);
      base.box(ink,sin(a)*223,332,cos(a)*223,26,101,26,0,a);
    } else {
      base.box(iron,sin(a)*305,h+90,cos(a)*305,133,29,72,0,a);
    }
  }
  base.box(oak,0,100,radius-6,122,186,33);
  base.patch(ink,0,99,radius+12,89,165);
  base.diamond(gold,0,111,radius+13,38,56);
}

function tower(part,id) {
  const watch = id==='watchtower', stone = id==='stonetower', cannon = id==='cannontower';
  const laser = id==='lasertower';
  const base = part('base'), seat = part('seat');
  // The four flat sides of the footing meet wall ends at the tile boundary.
  const edge = 500/cos(PI/8);
  const paving = watch ? [0xa06c4a,0xa06c4a] : [0x7a879a,0x8894a5], arc = FULL ? 1 : 4;   // PC は後の curve が丸める
  base.hard=HI;
  base.profile((k,i) => k===0 ? (watch ? oak : iron) : paving[Math.floor(i/arc)%2],
    0,0,8*arc,[[0,edge],[21,edge],[30,watch ? 218 : 286]]);
  base.hard=false;
  if(HI) Fine.paving(base,watch,watch?200:286);
  // Locations in the rotating seat's frame. The origin of the moving part
  // follows the recoil, so the launch point stays attached to it.
  const [deck,pivot,offset,tip] = ({
    watchtower:[393,124,101,54], stonetower:[561,142,0,302],
    cannontower:[371,117,0,348], turret:[342,118,0,359], lasertower:[581,186,0,245],
  })[id];
  const gun = part('weapon',0,pivot,offset,'seat',watch ? cloth : metal);
  if (watch) {
    lookout(base,seat,gun);
    if(HI) Fine.lookout(base);
  } else if (stone || cannon) {
    masonry(base,cannon);
    seat.profile(iron,0,0,8,[[0,149],[21,146],[38,101]]);
    if (stone) {
      seat.box(oak,0,81,0,99,112,118);
      for (const s of sides) seat.beam(wood,[s*89,32,0],[s*28,133,0],23);
      gun.box(wood,0,-17,25,71,52,397);
      gun.box(gold,0,-15,-116,79,61,26);
      bow(gun,0,12,167,259,false);
    } else {
      for (const s of sides) {
        seat.box(wood,s*102,72,0,45,100,245);
        seat.beam(iron,[s*70,102,0],[s*147,102,0],70,70,8);
        seat.beam(gold,[s*147,102,0],[s*154,102,0],29,24,8);
      }
      gun.beam(ink,[0,0,-156],[0,0,tip],99,63,10);
      for (const z of [-99,68,294]) {
        const r = z<0 ? 107 : z<100 ? 93 : 80;
        gun.beam(z===294 ? gold : iron,[0,0,z],[0,0,z+33],r,r,10);
      }
      gun.beam(0x0b0a10,[0,0,tip],[0,0,tip+2],50,50,8);
    }
  } else {
    const h = deck-120;
    base.profile(k => [iron,navy,steel,white,blue,iron][k],0,0,10,
      [[0,342],[46,342],[84,287],[h,laser ? 138 : 247],[h+46,245],[h+86,245],[deck,193]]);
    for (let i=0; i<6; i++) {
      const a = i*PI/3;
      const k=HI&&i===0 ? .27 : 0;   // 正面は扉なので、支柱は扉の上から
      if(laser||!k) base.beam(blue,[sin(a)*(284-113*k),49+(h-20)*k,cos(a)*(284-113*k)],[sin(a)*171,h+29,cos(a)*171],50-19*k,31);
      base.box(laser ? cyan : gold,233*sin(a),h+66,233*cos(a),51,20,28,0,a);
    }
    seat.profile(navy,0,0,8,[[0,184],[41,183],[77,147]]);
    seat.plate(blue,0,104,-38,296,125,221);
    seat.plate(white,0,169,-52,263,27,175);
    for (const s of sides) {
      seat.box(steel,s*152,101,0,55,124,184);
      seat.box(gold,s*181,108,0,10,30,126);
    }
    if (HI) {   // 機械の背面：点検扉・放熱の羽板・つまみ・太い電線・踏み段
      const z=-150;
      seat.box(steel,-58,108,z,128,92,14);
      seat.box(white,-58,108,z-7,112,76,8);
      for (const u of sides) for (const w of sides) seat.beam(iron,[-58+u*48,108+w*30,z-9],[-58+u*48,108+w*30,z-15],4.5,3.5,10);
      for (const w of sides) seat.box(iron,-116,108+w*26,z-8,14,20,12);
      seat.beam(iron,[-14,92,z-20],[-14,124,z-20],3.6,3.6,8); for (const y of [92,124]) seat.beam(iron,[-14,y,z-9],[-14,y,z-21],3.6,3.6,8);
      seat.box(gold,-66,132,z-12,56,8,2);
      seat.box(ink,70,112,z,98,84,12);
      for (let i=0;i<7;i++) seat.box(steel,70,78+i*11.5,z-8,90,3.4,14,.55);
      for (const u of sides) seat.box(steel,70+u*50,112,z-6,7,92,14); for (const u of sides) seat.box(steel,70,112+u*46,z-6,107,7,14);
      for (const [x,c] of [[28,laser?cyan:gold],[112,ink]]) { Fine.rope(seat,c,[[x,72,z+6],[x,58,z-18],[x*.9,40,z-26],[x*.8,20,z-12],[x*.7,2,z+18]],7.5,12); seat.beam(steel,[x,74,z+4],[x,64,z-10],11,11,12); }
    }
    if (laser) {
      gun.beam(navy,[0,0,26],[0,0,201],106,87,10);
      gun.beam(white,[0,0,155],[0,0,203],113,114,10);
      const lens = part('lens',0,0,203,'weapon',light);
      if(HI) Fine.lens(lens); else {
        lens.beam(cyan,[0,0,0],[0,0,34],88,55,10);
        lens.beam(white,[0,0,34],[0,0,42],45,23,8);
      }
    } else {
      for (const s of sides) {
        const x = s*84;
        gun.beam(iron,[x,0,42],[x,0,tip],42,30,8);
        for (const z of [108,162,291]) gun.beam(ink,[x,0,z],[x,0,z+36],48,48,8);
        gun.beam(gold,[x,0,321],[x,0,341],44,44,8);
      }
    }
  }
  const flash = part('flash',0,0,tip,'weapon',light);
  if (laser) flash.beam(cyan,[0,0,0],[0,0,117],51,0,8);
  else if (watch || stone) flash.beam(gold,[watch?8:0,watch?0:9,-40],[watch?8:0,watch?0:9,53],HI?3.4:11,0,HI?10:4);
  else for (const s of cannon ? [0] : sides) {
    const x = 84*s;
    if (!HI) { flash.beam(gold,[x,0,0],[x,0,109],53,0,6); flash.beam(white,[x,-64,11],[x,64,11],16); continue; }
    // A white core inside a yellow teardrop, with uneven tongues of flame
    // breaking outward around the muzzle.
    const q = cannon ? 1.25 : .62;
    flash.beam(white,[x,0,0],[x,0,205*q],30*q,0,12);
    flash.beam(0xffe27a,[x,0,0],[x,0,48*q],20*q,45*q,12);
    flash.beam(0xffc23c,[x,0,48*q],[x,0,170*q],45*q,0,12);
    for (let i=0; i<9; i++) {
      const a = i*tau/9+.2, k = i%2 ? .72 : 1, o = [.1,-.08,.05][i%3];
      flash.beam(i%2 ? 0xffa22c : 0xff7a1a,[x+sin(a)*14*q,cos(a)*14*q,6*q],
        [x+sin(a+o)*112*k*q,cos(a+o)*112*k*q,(74+22*(i%3))*q],19*q,0,7);
    }
  }
  return (r,data) => {
    r.seat.position.y = deck;
    const muzzle = data.muzzle = new THREE.Vector3();
    let firedAt;
    function locate() {
      r.weapon.updateMatrix();
      r.seat.updateMatrix();
      muzzle.set(watch ? 8 : 0,stone ? 12 : 0,tip)
        .applyMatrix4(r.weapon.matrix).applyMatrix4(r.seat.matrix).multiplyScalar(.001);
    }
    data.aim = angle => {
      r.seat.rotation.y = angle;
      locate();
    };
    data.animate = (t,firing) => {
      // Begin the recoil on the first firing frame, even for brief bursts.
      if (!firing) firedAt = undefined;
      else firedAt ??= t;
      const pulse = firing ? (.5+.5*cos((t-firedAt)*tau/.6))**4 : 0;
      r.weapon.position.z = offset-pulse*(watch ? 12 : 44);
      r.weapon.rotation.x = -(cannon ? .08 : 0)-pulse*.085;
      r.flash.visible = pulse>.23;
      r.flash.scale.setScalar(pulse);
      if (laser) r.lens.scale.setScalar(1+.12*pulse);
      locate();
    };
    data.animate(0,false);
  };
}

function wall(part,id) {
  const woodWall = id==='palisade';
  const post = part('post'), dirs = ['north','east','south','west'];
  if(HI) post.hard=true;
  if (woodWall) {
    if(HI) Fine.palisadePost(post); else post.profile(k => [wood,iron,honey][k],0,0,5,
      [[0,89],[185,89],[224,89],[300,0]]);
  } else {
    post.profile(k => [iron,steel,iron,silver,steel][k],0,0,4,
      [[0,212],[53,212],[284,212],[306,212],[324,212],[400,212]]);
    post.patch(blue,0,222,151,81,103);
    if(HI) Fine.wallPost(post);
    post.patch(blue,0,222,167,81,103);
    post.diamond(gold,0,223,168,45,73);
  }
  for (const dir of dirs) {
    const arm = part(dir);
    if(HI) arm.hard=true;
    if(HI && woodWall) { Fine.palisadeArm(arm); continue; }
    if (woodWall) {
      arm.box(oak,0,134,275,120,48,450);
      for (let i=0; i<4; i++) arm.profile(k => k ? honey : i%2 ? wood : 0x92502a,
        0,115+110*i,4,[[0,77,78],[213,77,78],[i%2 ? 266 : 288,0]]);
    } else {
      arm.profile(k => [iron,0x9bafc4,0x8c9fb5,steel][k],0,325,4,
        [[0,212,248],[53,212,248],[169,212,248],[284,212,248],[317,212,248]]);
      for (const z of [240,449]) arm.box(silver,0,357,z,300,81,102);
      if(HI) Fine.wallArm(arm);
    }
  }
  return (r,data) => {
    dirs.forEach((dir,i) => { r[dir].rotation.y = PI-i*PI/2; });
    data.link = (n,e,s,w) => {
      r.north.visible = !!n;
      r.east.visible = !!e;
      r.south.visible = !!s;
      r.west.visible = !!w;
    };
    data.link(false,false,false,false);
  };
}

function shot(part,id) {
  // Center the beam so scaling it along Z spans both sides of the midpoint.
  const p = part('projectile',0,0,id==='laser' ? -250 : 0,'root',id==='bullet' || id==='laser' ? light : metal);
  if (HI && id!=='ball') {
    if (id==='arrow' || id==='bolt') dart(p,id==='bolt',blue);
    else if (id==='rocket') missile(p,iron,red,orange);
    else tracer(p,id==='laser' ? cyan : 0xffef51,id==='laser' ? 500 : 80,id==='laser' ? 9 : 6);
  } else if (id==='ball') {
    if(HI) Fine.cannonBall(p,ink); else p.profile(ink,0,0,7,[[0,14],[25,26],[50,14]]);
  } else if (id==='laser' || id==='bullet') {
    const laser = id==='laser', length = laser ? 500 : 80, r = laser ? 9 : 6;
    p.beam(laser ? cyan : 0xffef51,[0,r,0],[0,r,length],r*.65,r,6);
    p.beam(white,[0,r,length*.83],[0,r,length],r*1.04,0,6);
  } else if (id==='rocket') {
    p.beam(iron,[0,13,13],[0,13,74],13,13,5);
    p.beam(red,[0,13,74],[0,13,100],16,0,5);
    p.beam(orange,[0,13,0],[0,13,16],3,10);
    for (const s of sides) {
      const a = [s*9,13,13], b = [s*23,13,8], c = [s*9,13,46];
      p.face(red,a,b,c);
      p.face(red,c,b,a);
    }
  } else {
    const bolt = id==='bolt', len = bolt ? 160 : 120, r = bolt ? 6 : 3;
    p.beam(bolt ? oak : honey,[0,11,0],[0,11,len-23],r);
    p.beam(steel,[0,11,len-24],[0,11,len],r*2.55,0);
    p.box(blue,0,11,15,4,21,27);
    for (const s of sides) {
      const a = [0,11,0], b = [s*14,11,0], c = [0,11,32];
      p.face(white,a,b,c);
      p.face(white,c,b,a);
    }
  }
}

function flag(part,base,x,z,height,enemy) {
  const w = height*.22, h = height*.3, y = height*.79;
  base.beam(oak,[x,0,z],[x,height-12,z],10,8,6);
  if(HI) { const m=enemy?iron:gold; base.hard=true; base.profile([Fine.shade(m,.8),m,m,Fine.shade(m,.85),m,Fine.shade(m,1.1),m,m,m],x,z,28,[[height-36,6],[height-34,9.6],[height-31,9.6],[height-29,5.4],[height-25,5],[height-20,9],[height-14,10],[height-6,6],[height+8,2],[height+18,.1]],false); base.hard=false; }
  else base.beam(enemy ? iron : gold,[x,height-33,z],[x,height,z],19,0,6);
  const cloth = part('cloth',x,y,z), tail = part('tail',w,0,0,'cloth');
  const color = enemy ? red : blue;
  if(HI) {
    Fine.flagCloth(cloth,color,enemy?wine:gold,w,h,enemy?ink:white); cloth.flag=[w*2.05,h];
    for(const s of sides) Fine.rope(base,bone,[[x,height-34+s*4,z],[x+8,y+s*h*.46,z],[x+2,y+s*h*.42,z]],2.4,5);
    base.profile(gold,x,z,10,[[height*.79-h*.5-14,0],[height*.79-h*.5-6,9],[height*.79-h*.5,0]]);
    return;
  }
  cloth.box(color,w/2,0,0,w+2,h,5);
  for (const s of sides) cloth.box(enemy ? wine : gold,w/2,s*h*.46,0,w+2,h*.08,7);
  for (const s of sides) {
    const points = [[w*.5,-h*.32,4*s],[w*.85,0,4*s],[w*.5,h*.32,4*s],[w*.15,0,4*s]];
    cloth.face(enemy ? ink : white,...(s<0 ? points.reverse() : points));
    const a = [0,s*h/2,0], b = [w*1.14,s*h*.44,0], c = [w*.54,0,0], d = [0,0,0];
    tail.face(color,a,b,c,d);
    tail.face(color,d,c,b,a);
  }
}

function prop(part,id) {
  const base = part('base');
  if (id==='rubble' && HI) return Fine.rubble(base);
  if (id==='rubble') {
    const stones = [iron,soot,0x898087,0xbfa891];
    for (let i=0; i<27; i++) {
      const a = 2.4*i, d = 62*Math.sqrt(i), h = 124-d*.29;
      base.profile(stones[i%4],sin(a)*d,cos(a)*d,5,[[0,50,50],[h*.68,55+(i%5)*7,62],[h+5,33,41]]);
    }
    for (let i=0; i<5; i++) {
      const a = i*2.1;
      base.box(i%2 ? ink : 0x46312d,149*sin(a),100,151*cos(a),44,39,416,.14,a+.67);
    }
    return;
  }
  if (id==='camp') {
    for (const s of sides) {
      const x = s*218, z = s*51-156;
      for (const j of sides) {
        base.box(j<0 ? ink : coal,x+j*96,135,z,340,17,382,0,0,-j*.97);
        base.beam(oak,[x+j*202,6,z+197],[x,288,z+197],11);
        base.beam(wine,[x+j*191,12,z+206],[x,271,z+206],13);
      }
      base.face(coal,[x,271,z+190],[x+72,4,z+190],[x+190,4,z+190]);
      base.face(coal,[x,271,z+190],[x-190,4,z+190],[x-72,4,z+190]);
      base.face(0x100e18,[x-184,3,z+165],[x+184,3,z+165],[x,258,z+165]);
      base.face(ink,[x,271,z-186],[x+185,0,z-186],[x-185,0,z-186]);
      base.beam(wood,[x,277,z-211],[x,277,z+222],13);
    }
    flag(part,base,298,218,430,true);
    for (let i=0; i<9; i++) {
      const a = tau*i/9;
      base.box(i%2 ? iron : soot,113*sin(a),23,260+113*cos(a),64,46,54,0,a);
    }
    for (const s of sides) base.box(oak,0,38,260,47,51,196,0,s*.88);
    const fire = part('fire',0,46,260,'root',light);
    fire.profile(orange,0,0,6,[[0,53],[62,67],[153,0,0,21]]);
    for (const s of sides) fire.beam(gold,[34*s,0,42],[48*s,96,41],41,0,5);
    fire.beam(bone,[0,0,55],[0,71,69],28,0,5);
  } else {
    const enemy = id==='warn';
    flag(part,base,0,0,enemy ? 500 : 350,enemy);
    if(HI) Fine.cairn(base,enemy); else base.profile(enemy ? coal : steel,0,0,6,[[0,46],[19,47],[38,19]]);
    if (enemy && HI) Fine.skull(base);
    else if (enemy) {
      base.beam(oak,[-80,0,0],[-100,338,0],13,10);
      base.profile(bone,-100,0,8,[[259,35,31],[283,59,46],[337,56,45],[355,35,32]]);
      for (const s of sides) {
        base.box(ink,-100+s*21,308,42,23,25,7,0,0,s*.18);
        base.beam(bone,[-100+s*61,195,7],[-100-s*61,253,7],10);
      }
      base.diamond(ink,-100,286,44,14,16);
      for (let i=-1; i<=1; i++) base.box(bone,-100+16*i,262,29,13,27,19);
    }
  }
  return (r,data) => {
    data.animate = t => {
      if(HI) { waveFlag(r.cloth,t); r.cloth.rotation.y=.1*sin(1.3*t)+.05*sin(3.1*t); } else {
      r.cloth.rotation.y = .31*sin(7*t);
      r.tail.rotation.y = .59*sin(7*t-1.35);
      r.tail.rotation.z = .075*sin(5*t);
      }
      if (r.fire) {
        r.fire.scale.y = 1+.14*sin(18*t)+.12*cos(11*t);
        r.fire.rotation.z = .14*sin(13*t);
      }
    };
    data.animate(0);
  };
}
