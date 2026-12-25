// Town miniatures. As in war3.js, +Z is forward and a tile is 1000 model units.
import * as THREE from 'three';
import { HI as FULL, organic, crease, detail, roundRings, hue } from './detail.js';
import { bevelBox } from './fine.js';
import { groom } from './fauna.js';
import { horseBody, horseLeg } from './cavalry.js';
import { robot, plate } from './arms.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff, figWrap, shifted } from './figure.js';
import { garb, hat as fineHat, gear } from './garb.js';
import { orb } from './season.js';
import { rope } from './fine.js';
import { figLoose, digits, skirt, swayHem, flex } from './soft.js';
import { pick } from './spare.js';
import { pacer, tread, runPhase, soleDepth } from './pace.js';

/* スマホでも PC と同じ作りを使い、仕上げで小さな面を間引く（Part.finish） */
const HI=true, GRID=5;
const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, coal=0x383540, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, wine=0x892338, blue=0x2465cb, navy=0x233d6c, ice=0x97d8fb, cyan=0x52f6ff;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, bronze=0xbb7639;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87;
const pelt = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}),{scale:.001,type:25});
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const metal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map(), tints = new Map();

// Bake the cross sections into a single buffer for each independently moving piece.
// Caps can be omitted where a cuff, joint or another section covers the opening.
class Part {
  art = true;
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,a,b,d,e) {
    let rgb = tints.get(c); if (!rgb) tints.set(c,rgb=this.color.setHex(c).toArray());
    const [r,g,l]=rgb;
    this.positions.push(a[0],a[1],a[2],b[0],b[1],b[2],d[0],d[1],d[2]);
    this.colors.push(r,g,l,r,g,l,r,g,l);
    if (e) {
      this.positions.push(a[0],a[1],a[2],d[0],d[1],d[2],e[0],e[1],e[2]);
      this.colors.push(r,g,l,r,g,l,r,g,l);
    }
    // Eyes, hooves and beaks sit inside the pelt material but carry no fur.
    if (this.kind) (this.bare||=[]).push([this.positions.length/3-(e?6:3),this.positions.length/3,this.kind]);
  }

  loft(c,rings,caps=true) {
    if(!this.hard) [c,rings]=organic(c,rings,FULL?3:2,FULL?3:2,2,true);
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
    if(HI && z>0) z+=2.2;
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    if(HI && z>0) z+=2.4;
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  /** スマホ：升目（GRID）に入る同じ色の点を1つにまとめ、つぶれた面を捨てる */
  sparse(grid=this.grid||GRID) {
    const P=this.positions, C=this.colors, n=P.length/3, M=new Map(), id=new Int32Array(n), kind=new Uint8Array(n).fill(1);
    for(const [a,b,t] of this.bare||[]) kind.fill(t,a,b);
    const whole=new Uint8Array(n); for(const [a,b] of this.fine||[]) whole.fill(2,a,b); for(const [a,b] of this.whole||[]) whole.fill(1,a,b);
    for(let i=0;i<n;i++) {
      if(whole[i]===1) { id[i]=i; continue; }
      const g=whole[i]===2?1.3:kind[i]===1?grid:2.4;   /* 目・蹄・鼻は細かいまま */
      const k=(Math.round(P[3*i]/g)+2048)*16777216+(Math.round(P[3*i+1]/g)+2048)*4096+Math.round(P[3*i+2]/g)+2048+hue(C,3*i)*68719476736;
      let q=M.get(k); if(q===undefined) M.set(k,q=i); id[i]=q;
    }
    const p=[], c=[], bare=[];
    for(let i=0;i<n;i+=3) {
      if(id[i]===id[i+1]||id[i+1]===id[i+2]||id[i]===id[i+2]) continue;
      const at=p.length/3; if(this.bare&&kind[i]!==1) bare.push([at,at+3,kind[i]]);
      for(let j=i;j<i+3;j++) { const q=3*id[j]; p.push(P[q],P[q+1],P[q+2]); c.push(C[3*j],C[3*j+1],C[3*j+2]); }
    }
    this.positions=p; this.colors=c; if(this.bare) this.bare=bare; this.digits=null;
  }

  finish() {
    if(!this.positions.length) return null;
    if(!FULL) this.sparse();
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    crease(g,50);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=HI ? .56 : (p.getY(i)-min.y)/(max.y-min.y || 1);   // 部品ごとの濃淡は、関節に段差の輪を作る
      const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
      for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    if(this.bare) {
      const k=new Float32Array(p.count*4);
      for(let i=0;i<p.count;i++) k[4*i+3]=1;
      for(const [a,b,t] of this.bare) for(let i=a;i<b;i++) k[4*i+3]=t;
      g.setAttribute('dl',new THREE.BufferAttribute(k,4));
    }
    return g;
  }
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

// Cadences match life.js. Store compiled buffers, never live joints, in the cache.
const cadence = {
  caveman:9.36, hunter_p:12.48, villager_ancient:10.14, farmer:9.1,
  merchant:8.84, soldier:11.18, knight:9.62, monk:7.8, noble:8.32,
  worker:11.44, citizen:10.92, child:18, businessman:13, scientist:9.88,
  astronaut:8.06, robot:11.96,
};

function* steps(make,id,v) {
  const joints=[];
  function part(name,x=0,y=0,z=0,parent='root',material=cloth) {
    const shape=new Part();
    joints.push({name,x,y,z,parent,material,shape});
    return shape;
  }
  part.get=name=>joints.find(j=>j.name===name)?.shape;
  const bind=make(part,id,v);
  if(part.later) { yield; const rest=part.later(); if(rest?.next) yield* rest; }   // 毛並みや鎧など、重い飾りは次の区切りで
  const done=[];
  for(const {shape,...joint} of joints) {
    yield;
    shape.grid=id==='chicken' ? {back:6.4,head:3,tail:3.4}[joint.name]||1.7 : /^(leg|foot)/.test(joint.name) ? 4 : {sheep:10,mammoth:9}[id] || (joint.name==='head' ? 3.6 : GRID);
    const geo=shape.finish();
    if(geo) { digits(geo,shape); if(HI && shape.hem) skirt(geo,shape.hem); }
    done.push({...joint,geo});
  }
  return {bind,joints:done};
}
const build=(...a)=>{ const g=steps(...a); for(;;) { const r=g.next(); if(r.done) return r.value; } };

/** id の形を、色ちがいを1つずつ、部品ごとに区切って先に作っておく（盤面で初めて現れるときに止まらないように） */
export function* warm2(id,v) {
  const make=Object.hasOwn(cadence,id) ? person : Object.hasOwn(anatomy,id) ? animal : null, key=id+v;
  if(make && !cache.has(key)) { const r=yield* steps(make,id,v); if(!cache.has(key)) cache.set(key,r); }
}

function miniature(make,id,variants,scale=.001) {
  const v=pick(cache,id,variants), key=id+v;
  if(!cache.has(key)) cache.set(key,build(make,id,v));
  const {joints,bind}=cache.get(key);
  const group=new THREE.Group(), root=new THREE.Group(), rig={root};
  root.scale.setScalar(scale);
  group.add(root);
  for(const {name,x,y,z,parent,material,geo} of joints) {
    const node=new THREE.Mesh(geo,make===animal&&material===cloth?pelt:material);
    node.castShadow=material!==light;
    node.name=name;
    node.position.set(x,y,z);
    rig[parent].add(node);
    rig[name]=node;
  }
  bind(rig,group.userData);
  group.userData.animate(0,false);
  return group;
}

export function createActor2(id) {
  if(typeof id!=='string') return null;
  if(Object.hasOwn(cadence,id))
    return miniature(person,id,4,id==='child' ? .00072:.001);
  return Object.hasOwn(anatomy,id) ? miniature(animal,id,4) : null;
}

// WarView gives the walking figure a 1.15 scale and the other poses 1.05.
export function createHeroScene2() {
  return miniature(researcher,'hero',3,.001095);
}

export function createHeroKeepsake2(id) {
  if(id!=='hero_photo' && id!=='hero_sketch' && id!=='hero_wave') return null;
  return miniature(researcher,id,1,.001095);
}

const dye=[teal,0xb4483b,0x45669f,0xd78a35];
const fur=[0xad6339,0x72432c,0xcf9358,0x584042];
/** 種ごとの本来の毛色（共通の4色だと、どれも粘土のような赤茶になる） */
const PELT={ mammoth:[0x86603f,0x6e4d35,0x987048,0x5f4a3e], deer:[0xb18455,0x9a7049,0xbf9565,0x8a684b], boar:[0x857059,0x6d5c4c,0x967d60,0x615550], horse:[0x8d5936,0x633f2c,0xb98b5a,0x4c3b35], dog:[0xa87c4e,0x64493a,0xc9a06a,0x50463f] };
const skins=[skin,0x955335,0xc68154,0xf6c59b], hairs=[oak,ink,leather,0xae6b32];

// Hip at 78, knee at 42, ankle at 10. A slight stagger also reads at rest.
// The boot and the hand are baked into their respective lower limbs in crowds.
function legs(part,pants,boots,trim,stagger=7,long=false) {
  for(const s of sides) {
    const name=s<0?'left':'right';
    const kneeZ=2-s*stagger;
    const thigh=part(name,s*10,78);
    thigh.profile(pants,0,0,5,HI?[[-40,4.6,5.2,kneeZ,s],[-34,6.2,7,kneeZ,s],[-29,7.3,8.2,kneeZ*.8,s*.8],[-14,8.4,9,kneeZ*.3],[4,8.4,9.4]]:[[-40,7,8,kneeZ,s],[-14,8.4,9,kneeZ*.3],[4,8.4,9.4]],'start');
    const shin=part(name+'Knee',s,-36,kneeZ,name,boots===steel?metal:cloth);
    shin.profile([boots,boots,trim],0,0,5,
      [[-42,10,16,4],[-35,9,13,2],[-29,7,8,-2],[3,8,9]]);
    if(HI && boots===iron && !long) { orb(shin,pants,0,2.4,0,7.7,6.6,8.4,20,11); rope(shin,steel,Array.from({length:25},(_,i)=>{ const a=i*tau/24; return [8.3*sin(a),1.6,9.1*cos(a)]; }),1.9,8); }
    else if(HI && boots!==steel && !long) boots===oak ? orb(shin,pants,0,1,0,8.5,7,9.2,14,8) : orb(shin,pants,0,3,0,7.5,6,8.4,14,8);
    if(boots===oak) shifted(shin,0,-32,0,q=>figWrap(q,boots));
    else if(boots===iron && HI) for(const y of [-37,-27,-13]) rope(shin,y<-30?cyan:steel,Array.from({length:21},(_,i)=>{ const a=i*tau/20, r=y<-30?9.5:y<-20?7.5:7.8; return [r*sin(a),y,(y<-30?13.6:8.1)*cos(a)+(y<-30?2.4:y<-20?-1.6:-.8)]; }),.95,6);
    else if(boots!==steel) shifted(shin,0,-32,0,q=>figShoe(q,boots));
    if(HI && trim===boots && boots===leather) rope(shin,0x6b4a3c,Array.from({length:25},(_,i)=>{ const a=i*tau/24; return [8*sin(a),2.2,8.9*cos(a)]; }),1.2,7);   // 長靴の口の折り返し
  }
}

// Account for the heel or toe touching down first. Centre the staggered
// knees in motion, then fold just the returning leg clear of the ground.
function strideLeg(leg,knee,angle,lift,moving) {
  const swing=angle+(moving?Math.atan2(knee.position.z-2,36):0);
  leg.rotation.x=swing-.34*lift;
  knee.rotation.x=.82*lift;
  // 靴の形から、いちばん低い所がちょうど地面に着く高さを決める
  const u=leg.rotation.x;
  leg.position.y=leg.scale.y*(-knee.position.y*cos(u)+knee.position.z*sin(u)+soleDepth(knee.geometry,u+knee.rotation.x))+4*lift;
}

function gait(r,t,moving,rate,stride) {
  const g=r.pace, ph=g?g.step(t):t*rate, step=moving?sin(ph):0, S=moving?(g?g.S:stride):0, d=g?g.d:.5;
  // 速いときは小走り（両足が浮くあいだ、体ごと少し持ち上がる）。ふだんの速さでは d=.5 で、ただの歩き
  const pl=runPhase(ph,d), pr=runPhase(ph+PI,d), ll=moving?Math.max(0,cos(pl)):0, lr=moving?Math.max(0,cos(pr)):0, hop=9*Math.min(ll,lr);
  strideLeg(r.left,r.leftKnee,-S*tread(pl),ll,moving);
  strideLeg(r.right,r.rightKnee,-S*tread(pr),lr,moving);
  r.left.position.y+=hop; r.right.position.y+=hop;
  const dip=4*step*step-hop;
  r.body.position.y=78-dip+1.1*sin(3*t);
  r.body.rotation.set(moving ? .085:.018*sin(2*t),-.13*step,.026*step+.016*sin(1.9*t));
  r.head.rotation.set(.035*cos(2*t)-r.body.rotation.x,.11*step+(moving ? .08:.48)*sin(1.47*t)*cos(.58*t),0);
  return step;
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

function headwear(p,id,c,complexion,hair) {
  if(id==='knight') {
    if(HI && fineHat(p,id,c)) return;
    p.profile([iron,steel,ink,steel,silver],0,1,7,
      [[-2,14],[5,17,18],[11,18,20],[15,18,19],[23,16],[29,9]]);
    p.diamond(gold,0,10,20,5,24);
    for(const s of sides) for(let i=0;i<3;i++) p.patch(iron,s*(4+i*2),6,18-i,1,5);
    p.barrel(c,0,33,5,[[-30,0,0,-15],[-14,7,12],[5,5,9],[12,0]]);
    return;
  }
  if(id==='robot') {
    p.profile([iron,steel,silver],0,0,6,[[-5,15,14],[0,21,20],[19,22,20],[25,15,16]]);
    p.barrel(ink,0,10,6,[[14,20,10],[23,17,8]],'end');
    for(const s of sides) {
      p.patch(cyan,7*s,11,23.2,7,4);
      p.beam(c,[s*19,10,0],[s*24,10,0],8,7,5,'end');
    }
    p.beam(iron,[10,19,-6],[10,37,-11],2);
    p.diamond(cyan,10,37,-9,7,8);
    return;
  }
  if(id==='astronaut') {
    if(HI && fineHat(p,id,c)) return;
    p.profile([iron,white,white,white],0,0,8,[[-10,17],[-5,22],[9,25],[21,20],[26,11]]);
    p.barrel([iron,bronze,gold],0,7,8,[[8,24,18],[18,23,17],[27,18,13],[31,10,8]],'end');
    p.patch(white,-6,12,31.2,7,2);
    return;
  }
  const wild=id==='caveman'||id==='hunter_p';
  const bare=wild||['villager_ancient','businessman','merchant','citizen'].includes(id);
  face(p,complexion,hair,wild,!bare);
  if(HI && fineHat(p,id,c)) return;

  switch(id) {
    case 'farmer':
      p.profile([honey,bone,oak,honey],0,0,8,[[14,44],[17,45],[20,21],[26,19],[33,12]]);
      break;
    case 'worker':
      p.profile([orange,gold,gold],0,3,8,[[14,24,32],[18,25,33],[20,19,22,-3],[30,11,13,-4]]);
      p.beam(gold,[0,30,-11],[0,29,15],4);
      break;
    case 'noble':
      p.profile([c,c,gold,c],0,0,8,[[15,37,40],[19,38,41],[20,19],[25,20],[37,17]]);
      p.beam(white,[16,21,1],[27,54,-14],7,0,6);
      break;
    case 'soldier':
      p.profile([gold,bronze,bronze],0,0,7,[[14,20],[18,20],[26,14],[30,6]]);
      for(const s of sides) p.beam(bronze,[s*13,17,0],[s*12,1,4],6,4,4,false);
      break;
    case 'child':
      p.profile([navy,c,c],0,0,7,[[14,15],[17,16],[23,14],[26,6]]);
      p.barrel(c,0,15,5,[[8,14,2],[33,10,1]],'end');
      break;
    case 'monk':
      p.profile(c,0,-13,7,[[-8,22,20],[15,19,20],[29,10,13]]);
      break;
    case 'villager_ancient':
      p.profile(gold,0,-1,7,[[16,15,17],[19,15,17]],false);
      break;
  }
}

function clothes(p,id,c,shirt) {
  if(HI && garb(p,id,c,shirt)) return;
  switch(id) {
    case 'caveman': case 'hunter_p':
      p.profile([oak,honey],0,0,7,[[35,26,18],[46,30,20],[54,15,13]],false);
      for(let i=-2;i<=2;i++) p.beam(i%2?honey:oak,[i*8,39,16-Math.abs(i)*2],[i*9,28+i%2*5,17-Math.abs(i)*2],5,0,3,false);
      p.diamond(bone,0,41,19,7,13);
      break;
    case 'villager_ancient':
      p.face(bone,[-16,48,18],[-5,34,23],[4,39,24],[-7,52,19]);
      p.face(bone,[-5,34,23],[10,16,23],[18,21,20],[4,39,24]);
      p.diamond(gold,-10,46,19,9,10);
      break;
    case 'merchant':
      p.profile([oak,wood,oak],0,-33,6,[[1,23,20],[10,27,23],[47,26,23],[55,22,21]]);
      p.beam(bone,[-32,61,-38],[32,61,-38],10,10,6);
      for(const s of sides) p.beam(honey,[s*16,50,9],[s*13,13,12],3,3,4,false);
      break;
    case 'soldier':
      p.diamond(gold,0,35,16,11,18);
      break;
    case 'knight': {
      if(HI) {   // 背の外套：波うつひだと、金の縁、肩の留め金
        const N=28, M=12, at=(i,k)=>{ const u=i/N*2-1, t=k/M; return [u*(25+13*t),50-84*t-3*Math.abs(u)*(1-t),-15-26*t**.8-(2+3.4*t)*sin(u*11+t)+10*u*u*(1-.3*t)]; };
        for(let i=0;i<N;i++) for(let k=0;k<M;k++) { const q=[at(i,k),at(i,k+1),at(i+1,k+1),at(i+1,k)]; p.face(navy,...q); p.face(c,...q.reverse()); }
        rope(p,gold,Array.from({length:N+1},(_,i)=>at(i,M)),1.2,5); for(const s of sides) { rope(p,gold,Array.from({length:M+1},(_,k)=>at(s<0?0:N,k)),.8,5); orb(p,gold,s*18,49,11,3.6,3.6,2.2,14,7); }
        rope(p,gold,[[-18,49,12],[-8,45,18],[0,44,19],[8,45,18],[18,49,12]],.8,5); orb(p,gold,0,33,18.6,6,8,1.8,16,8); orb(p,c,0,33,19.8,4,6,1.4,14,7);
        for(const s of sides) for(let j=0;j<3;j++) rope(p,silver,Array.from({length:9},(_,i)=>{ const a=-1.2+i*.3; return [s*(24-j*1),48-j*4.6+0*a,13*sin(a)]; }),2.4,6); break;
      }
      const fold=(y,w,z)=>[[-w,y,z+9],[-w*.54,y,z-2],[0,y+3,z+3],[w*.54,y,z-2],[w,y,z+9]];
      const a=fold(49,26,-16), b=fold(-33,37,-45);
      for(let i=0;i<4;i++) {
        p.face(i%2?c:navy,a[i],a[i+1],b[i+1],b[i]);
        p.face(c,b[i],b[i+1],a[i+1],a[i]);
      }
      p.diamond(gold,0,36,16,13,19);
      break;
    }
    case 'monk':
      for(const s of sides) p.beam(bone,[s*9,50,12],[0,24,16],1.4,1.4,3,false);
      p.diamond(gold,0,22,17,10,13);
      break;
    case 'noble':
      p.profile([white,bone],0,0,8,[[47,13],[51,24,21],[56,14]]);
      p.diamond(gold,0,40,17,10,16);
      break;
    case 'worker': case 'farmer':
      for(const s of sides) p.beam(bone,[s*15,50,11],[s*9,23,14],3.3,3.3,4,false);
      p.patch(navy,0,22,15,24,18);
      p.patch(steel,0,25,15.4,14,2);
      break;
    case 'citizen': case 'child':
      p.profile(white,0,0,6,[[27,23,17],[33,24,18]],false);
      if(id==='citizen') p.profile(shirt,0,-12,6,[[35,14,9],[46,21,15],[54,17,11]]);
      break;
    case 'businessman':
      p.face(white,[-10,51,14],[0,24,16],[10,51,14]);
      p.diamond(c,0,35,17,7,33);
      p.face(iron,[-16,45,14],[0,24,16],[-10,51,14]);
      p.face(iron,[10,51,14],[0,24,16],[16,45,14]);
      break;
    case 'astronaut':
      p.box(steel,0,27,-25,39,52,22);
      p.box(c,0,33,17,27,16,6);
      p.patch(silver,-4,34,20.2,12,7);
      p.profile(c,0,0,7,[[48,21],[53,20]],false);
      break;
    case 'robot':
      p.barrel([iron,c],0,32,6,[[9,20,16],[20,17,13],[22,12,10]],'end');
      p.patch(cyan,0,33,22.3,16,4);
      p.box(iron,0,32,-23,30,28,18);
      for(const s of sides) {
        p.beam(iron,[s*25,46,0],[s*34,46,0],9,6,4,'end');
        p.beam(c,[s*34,46,0],[s*35,46,0],5,4,3,'end');
      }
      break;
  }
}

// Use an upright frame for long props so the cheap per-mesh bounds don't
// expand around a tilted spear. Bake the resting elbow bend into the sleeve.
function equipment(p,id,left,c,bend) {
  const rot=new THREE.Euler(-bend,0,0), point=new THREE.Vector3();
  const first=p.positions.length;
  for(let i=0;i<first;i+=3) point.fromArray(p.positions,i).applyEuler(rot).toArray(p.positions,i);
  if(HI && gear(p,id,left,c)) { /* 細かい版を描いた */ }
  else if(left) {
    if(id==='soldier') {
      p.barrel([gold,c,gold],0,0,7,[[6,27],[10,27],[13,22],[18,0]]);
    } else if(id==='monk') {
      p.box(oak,3,3,6,19,28,7);
      p.patch(gold,3,3,10,7,9);
    }
  } else switch(id) {
    case 'caveman':
      p.profile([oak,wood,honey,oak],0,0,5,[[-15,5],[31,6,6,1,4],[53,14,13,12,10],[60,15,14,17,14],[77,11,10,21,14]]);
      break;
    case 'hunter_p': case 'soldier':
      p.profile([oak,bone,steel,steel],0,0,4,[[-59,3.5,3.5,-7],[87,3.5,3.5,9],[95,5,5,10],[101,11,6,11],[122,0,0,14]]);
      break;
    case 'farmer':
      p.beam(wood,[0,-53,14],[0,61,-15],3.5);
      p.box(iron,0,-52,23,24,5,24,-.25);
      break;
    case 'businessman':
      p.box(leather,1,-8,0,6,15,16);
      p.box(oak,1,-27,0,19,29,46);
      p.box(gold,11,-22,0,2,6,9);
      break;
  }
  for(let i=first;i<p.positions.length;i+=3) {
    p.positions[i+1]-=29*cos(bend);
    p.positions[i+2]+=29*sin(bend);
  }
}

function person(part,id,v) {
  const wild=id==='caveman'||id==='hunter_p', child=id==='child', monk=id==='monk';
  const knight=id==='knight', bot=id==='robot', suit=id==='astronaut', guard=id==='soldier';
  const scientist=id==='scientist', biz=HI&&id==='businessman';
  const c=dye[v], faceColor=scientist?skin:skins[v], armor=knight||bot, long=monk||id==='villager_ancient';
  const shirt=({
    caveman:fur[v], hunter_p:fur[v], knight:steel, soldier:0x9b4233, robot:steel, astronaut:white, scientist:white,
    monk:[0x7e4532,0x9d613b,0x564042,0xad753d][v], businessman:[navy,iron,ink,0x3e5371][v],
    noble:[0x7d386c,wine,navy,0x31795e][v],
  })[id]??c;
  const pants=wild?faceColor:armor?iron:suit?white:long||scientist||biz?shirt:navy;
  const boots=armor?steel:wild?oak:suit?iron:leather;
  legs(part,pants,boots,bot?c:knight?iron:wild?faceColor:scientist?iron:biz?shirt:boots,child?10:guard?11:7,long);
  const p=part('body',0,78,0,'root',armor?metal:cloth);
  if(!armor && !suit) p.hem=long?-38:scientist?-30:-13;
  const head=part('head',0,child?51:56,2,'body',armor?metal:cloth);
  if(scientist) {
    const tie=[teal,wine,navy,0x976431][v];
    if(HI) {
      p.profile(white,0,0,6,[[-30,31,25],[1,25,18],[14,21,15],[39,25,17,1],[49,26,14],[54,12,10]]);
      p.profile(faceColor,0,1,5,[[51,8],[61,8]],false);
      garb(p,id,tie,white); face(head,faceColor,0x352838); fineHat(head,id,tie);
    } else { labCoat(p,tie,true,false); spectacles(head,true); }
  } else {
    const belt=monk?(HI?0xc9b07a:bone):armor?iron:biz?shirt:leather, hw=long?33:biz?24.5:27, hd=long?33:biz?20:26;
    p.profile([shirt,belt,guard?bronze:shirt,guard?bronze:shirt,shirt],0,0,6,
      [[long?-38:-13,hw,hd,long?4:0],[9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
    if(!biz) p.patch(armor?c:gold,0,12,14.4,9,5);
    p.profile(bot?iron:faceColor,0,1,5,[[51,8],[61,8]],false);
    headwear(head,id,id==='noble'||monk?shirt:c,faceColor,hairs[v]);
    clothes(p,id,c,shirt);
    if(!wild && !armor && !guard) figCoat(p,shirt,{hem:long?-38:-13,w:hw,d:hd,suit:biz,collar:id!=='noble',z:long?4:0,trim:belt,seed:v,open:!long && !suit && id!=='noble' && id!=='worker' && id!=='farmer'});
  }
  const carrying=wild||guard||id==='farmer'||id==='businessman';
  const bendL=monk||guard ? .36:0, bendR=carrying ? .27:0;
  for(const s of sides) {
    const left=s<0, name=left?'armL':'armR';
    const sleeve=wild?faceColor:shirt, hand=armor?iron:suit?ink:faceColor;
    const upper=part(name,25*s,46,0,'body',armor?metal:cloth);
    const cuff=knight||id==='noble'?gold:suit||bot?c:sleeve;
    upper.profile([sleeve,sleeve,cuff,cuff,cuff],0,0,5,
      [[-34,6.1],[-22,6.9],[-8,armor?12.5:8.4],...(HI&&!armor?[[-1,8.3,8.4],[3.6,6.6,7,0,-s*2.8],[6.4,3,3.4,0,-s*5.6]]:[[1,armor?11.5:8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]])],'end');
    const lower=part(left?'wristL':'wristR',0,-31,0,name,armor?metal:cloth);
    lower.profile([hand,hand,wild?oak:bot?c:sleeve,sleeve],0,0,4,
      [[-37,4,5],[-30,6,7.4],[-24,monk?10:5.2],[-15,7.2],[3,5.9]]);
    const bend=left?bendL:bendR;
    if(HI && !bot) shifted(lower,0,-36,0,q=>bend||armor||suit?figHand(q,hand,s,.95):figLoose(q,hand,s,.95));
    if(!wild && !armor && !monk && !suit) figCuff(lower,sleeve,-24,5.6);
    if(bend) equipment(lower,id,left,c,bend);
  }
  if(HI && bot) part.later=()=>robot(name=>part.get(name),c);
  if(HI && knight) part.later=()=>plate(name=>part.get(name),c);
  return (r,data)=>{
    if(child) {
      r.head.scale.setScalar(1.26);
      r.left.scale.setScalar(68/78); r.right.scale.setScalar(68/78);   // 脚は太さも一緒に小さく（縦だけ縮めると、足先が傾きに合わず地面にもぐる）
    }
    const base=child ? .62:bot ? .32:long ? .34:.44;
    data.pace=r.pace=pacer(base,cadence[id],{S:base*1.12,R:cadence[id]*1.5,L:child?.049:.078,D:.36});
    data.animate=(t,moving)=>{
      const step=gait(r,t,moving,cadence[id],child ? .62:bot ? .32:long ? .34:.44);
      const swing=moving?step*(child ? .69:.42):.045*sin(2.2*t);
      r.armL.rotation.set((monk||guard?-.21:.06)+(guard ? .12:1)*swing,0,-.1);
      r.armR.rotation.set(.06-(carrying ? .16:1)*swing,0,.1);
      r.wristL.rotation.x=bendL?bendL-.15:-.33-.13*swing;
      r.wristR.rotation.x=bendR-.33+(carrying?0:.13*swing);
      swayHem(r.body,r.left.rotation.x-r.body.rotation.x,r.right.rotation.x-r.body.rotation.x,t+v,step,moving,long?.8:.62);
      flex(r.wristL,t,v*1.7,moving?.42:.3); flex(r.wristR,t,v*1.7+2.4,moving?.42:.3);
      if(child) {
        r.body.position.y-=10;
      }
    };
  };
}

// The hand is a target in shoulder space. Solve two equal bones with an outward
// elbow pole, so both hands stay on their props as the shoulders move.
const downAxis=new THREE.Vector3(0,-1,0);
function armSolver(upper,lower,hand,pole) {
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
    bend.set(pole,-1,-.68);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    lower.position.copy(upper.position).addScaledVector(direction,d)
      .addScaledVector(bend,Math.sqrt(Math.max(0,1089-d*d)));
    bone(upper,upper.position,lower.position);
    bone(lower,lower.position,hand.position);
  };
}

function pulse(t, start,end, ramp) {
  const u = Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

// Print coordinates run right and up as seen by the person holding the photo.
function portrait(p) {
  p.box(0xfff3db,0,0,0,52,1.6,37);
  function patch(layer, color, points) {
    const v = points.map(([x,y]) => [-x,layer,y]);
    for (let i=2; i<v.length; i++) p.face(color,v[0],v[i-1],v[i]);
  }
  function dot(layer,color,x,y,r) {
    patch(layer,color,Array.from({length:8},(_,i) => [x+r*cos(i*PI/4),y+r*sin(i*PI/4)]));
  }
  patch(1,0x80c4d9,[[-23,-14],[23,-14],[23,16],[-23,16]]);
  dot(1.2,bone,16,10,3.5);
  // Misaki's long hair and blue dress, Hina leaning against her shoulder.
  patch(1.2,oak,[[-20,-8],[-2,-9],[0,5],[-4,12],[-12,14],[-18,10]]);
  patch(1.4,0x355b98,[[-22,-14],[3,-14],[-1,-4],[-10,0],[-18,-4]]);
  dot(1.4,0x352838,8,-1,8.5);
  dot(1.6,0xffc393,-10,4,7.5);
  patch(1.6,0xf86d87,[[-2,-14],[19,-14],[16,-9],[8,-6],[2,-8]]);
  patch(1.8,oak,[[-18,4],[-8,9],[-9,12],[-16,10]]);
  dot(1.8,0xffd19e,8,-2,6);
  for (const [x,y] of [[-10,4],[8,-2]]) {
    for (const s of sides) {
      const u = x+s*2.7;
      patch(2,ink,[[u-1,y-1],[u+1,y-1],[u+1,y+1],[u-1,y+1]]);
    }
    patch(2,0xb45347,[[x-2,y-3],[x,y-4.6],[x+2,y-3]]);
  }
  patch(2,red,[[9,4],[14,6],[9,9]]);
  patch(2,red,[[14,6],[18,3],[19,8]]);
}

function tablet(p) {
  const outline = [[-42,48],[-40,83],[-31,89],[33,88],[42,82],[41,43],[25,36],[-31,38]];
  const ring = (y,k) => outline.map(([x,z]) => [x*k,y,64+(z-64)*k]);
  p.loft(0xb5a593,[ring(0,.94),ring(13,1),ring(18,.9)],'end');

  // Uneven charcoal outlines on the top of the stone, facing the artist.
  function line(x,z,u,v,w=1.1) {
    const k = w/Math.hypot(u-x,v-z), a = (v-z)*k, b = (x-u)*k;
    p.face(ink,[x-a,18.3,z-b],[u-a,18.3,v-b],[u+a,18.3,v+b],[x+a,18.3,z+b]);
  }
  for (const [x,z,r] of [[-14,65,15],[16,62,11]]) {
    const point = (i,d) => [x+d*cos(i*PI/6),18.3,z+d*sin(i*PI/6)];
    for (let i=0; i<12; i++) {
      p.face(ink,point(i,r+1.3),point(i,r-1.3),point(i+1,r-1.3),point(i+1,r+1.3));
    }
    for (const s of sides) {
      const eye = x+s*r*.36;
      line(eye,z,eye,z+3);
      line(x,z-r*.5,eye,z-r*.3,.85);
    }
  }
  line(-28,68,-31,52,2);
  line(-1,70,1,52,2);
  line(-13,79,-26,71);
  line(-13,79,-2,73);
  p.face(ink,[18,18.3,76],[23,18.3,72],[18,18.3,70]);
  p.face(ink,[23,18.3,72],[28,18.3,74],[28,18.3,68]);
}

// Flared loops and notched ends, with the knot anchored in his hand.
function ribbon(p) {
  for (const s of sides) {
    const loop = (x,y,z) => [s*x,y,z];
    const a = loop(1,2,1), b = loop(16,10,2), c = loop(19,-3,1);
    const d = loop(2,-3,1), fold = loop(13,2,6), back = loop(13,3,-4);
    const rim = [a,b,c,d];
    if (s > 0) rim.reverse();
    for (let i=0; i<4; i++) {
      const u = rim[i], v = rim[(i+1)%4];
      p.face(u[1]+v[1]>6 ? 0xff6860 : red,u,v,fold);
      p.face(0xc3243a,v,u,back);
    }
    const knot = loop(0,0,0);
    const tail = [loop(8,-2,0),loop(13,-15,4),loop(9,-12,3),loop(5,-19,4)];
    if (s > 0) tail.reverse();
    for (let i=0; i<3; i++) {
      p.face(red,knot,tail[i],tail[i+1]);
      p.face(0xbc1a36,knot,tail[i+1],tail[i]);
    }
  }
  p.box(0xff5055,0,0,2,8,8,9);
}

// The same man in every pose. Only the field kit and waistcoat trim change.
// Shorten the hem over bent knees, and cinch the pack flat when travelling.
function labCoat(p,accent,walk,bent) {
  const hem=bent?-9:-30;
  p.profile(white,0,0,walk?6:8,
    [[hem,31,25],[1,25,18],[14,21,15],[39,25,17,1],[49,26,14],[54,12,10]]);
  p.profile(skin,0,1,5,[[51,8],[61,8]],false);
  p.face(navy,[-12,52,15],[0,21,17],[12,52,15]);
  p.diamond(accent,0,39,18,9,26);
  for(const s of sides) {
    const a=[s*15,47,15], b=[0,21,17.5], c=[s*7,54,15];
    p.face(0xc3dae4,a,b,c);
    p.face(0xc3dae4,c,b,a);
    if(walk) {
      p.patch(oak,15*s,36,13,4,31);
      continue;
    }
    p.beam(oak,[17*s,50,10],[15*s,18,12],3,2.5);
    p.patch(0xd7e2e4,s*13,4,16,12,11);
    p.beam(oak,[s*16,48,11],[s*16,47,-26],3);
  }
  for(let y=17;y>hem;y-=walk?16:10) p.diamond(iron,0,y,17-y*.15,3,3);
  p.patch(steel,11,30,16,12,9);
  p.patch(accent,11,32,16.3,10,3);
  if(walk) {
    p.profile([oak,accent],0,-20,5,[[4,18,10],[34,24,12],[46,20,10]]);
    p.beam(bone,[-25,50,-20],[25,50,-20],7);
    return;
  }
  const z=-29, d=18;
  p.profile([oak,wood,accent,oak],0,z,6,[[4,18,d],[12,22,d+1],[33,23,d+1],[42,24,d],[47,19,d]]);
  p.box(oak,0,25,z-d,8,36,3);
  p.box(gold,0,29,z-d-2,10,7,3);
  p.beam(bone,[-26,50,z],[26,50,z],9,9,6);
}

function spectacles(p,walk=false) {
  const hair=0x352838;
  face(p,skin,hair);
  for(const s of sides) {
    p.beam(hair,[s*2,24,6],[s*13,16,12],7,0,5,false);
    p.beam(0x938289,[s*12,16,6],[s*12,8,3],2.5,0,3,false);
    if(walk) {
      for(const [color,z,r] of [[ink,15,6.5],[ice,15.5,4.9]]) {
        const rim=bore(s*6,11,z,r,6);
        for(let i=2;i<rim.length;i++) p.face(color,rim[0],rim[i-1],rim[i]);
      }
    } else {
      p.beam(ink,[s*12,12,14],[s*13,11,0],1.4);
      p.barrel([ink,ice],s*6,11,7,[[12,6.4,5.8],[15,6.5,6],[15.5,4.8,4]],'end');
    }
    p.patch(ink,s*5,11,16,2.5,4);
    p.patch(white,s*6-2,13,16.2,2,1.5);
  }
  p.patch(ink,0,12,15.8,4,2);
  p.patch(leather,0,5,13,5,1);
}

function notebook(p,c) {
  p.box(c,0,0,0,48,6,40);
  p.box(white,0,4,0,44,3,37);
  p.box(oak,-21,5,0,4,4,39);
  for(let i=-2;i<=2;i++) p.face(steel,[-13,5.7,6*i],[13,5.7,6*i],[13,5.7,6*i-1],[-13,5.7,6*i-1]);
  p.box(red,11,4,-20,5,1,12);
}

function bentLegs(p,photo,hip,z) {
  for(const s of sides) {
    const raised=photo||s<0;
    const knee=photo?[s*24,49,29]:raised?[-21,43,23]:[18,10,1];
    const ankle=photo?[s*19,10,51]:raised?[-23,10,24]:[18,10,-32];
    p.beam(navy,[s*11,hip,z],knee,12,10,6);
    p.beam(iron,knee,ankle,10,8,6);
    p.barrel(leather,ankle[0],11,6,[[ankle[2]-8,7,10],[ankle[2]+3,9,11],[ankle[2]+16,8,7,-3]]);
  }
  if(photo) {
    // A low stump supports his weight, leaving the soles on the ground.
    p.profile([oak,wood,honey],0,-3,8,[[0,27,23],[6,24,21],[37,21,19],[40,22,20]]);
  }
}

function researcher(part,id,v) {
  const note=id==='hero', photo=id==='hero_photo', sketch=id==='hero_sketch';
  const hip=photo?47:sketch?60:78, z=sketch?-5:0;
  const accent=[teal,orange,blue][v];
  if(photo||sketch) bentLegs(part('legs'),photo,hip,z);
  else legs(part,navy,leather,iron);
  labCoat(part('body',0,hip,z),accent,false,photo||sketch);
  spectacles(part('head',0,56,2,'body'));
  for(const s of sides) {
    const side=s<0?'L':'R', name=s<0?'off':'grip';
    const upper=part('arm'+side,24*s,46,0,'body');
    upper.profile(white,0,0,5,[[-36,7],[-10,11],[6,7]],'end');
    const lower=part('wrist'+side,0,0,0,'body');
    lower.profile([silver,white,white],0,0,5,[[-29,7],[-23,8],[-11,9],[3,7]],'end');
    const hand=part(name,0,0,0,'body');
    const open=id==='hero_wave'&&s>0;
    if(open || !figHand(hand,skin,s)) hand.profile(skin,0,0,5,[[-7,5],[-1,7,6],[open?14:6,open?6:5,4]]);
    hand.beam(skin,[-s*3,2,3],[-s*7,6,5],3,2);
    if(open) for(let i=-1;i<=1;i++) hand.beam(skin,[3*i,10,0],[4*i,20-Math.abs(i)*2,0],2.1,1.6);
    if(note&&s>0) hand.beam(skin,[0,2,3],[0,3,14],2.8,2);
  }
  if(note) {
    notebook(part('book',0,0,0,'body'),accent);
    const pen=part('pencil',0,0,0,'body');
    pen.beam(ink,[0,0,0],[2,4,-1],.6,2);
    pen.beam(gold,[2,4,-1],[15,24,-5],2);
  } else if(photo) portrait(part('print',0,27,46,'body',light));
  else if(sketch) {
    tablet(part('stone'));
    part('charcoal').beam(ink,[0,0,0],[8,32,-26],2,3);
  } else ribbon(part('bow',0,-5,5,'off'));

  return (r,data)=>{
    const pole=photo||note ? .78 : 1.3;
    const left=armSolver(r.armL,r.wristL,r.off,-pole), right=armSolver(r.armR,r.wristR,r.grip,pole);
    data.animate=t=>{
      const breath=sin(2*t);
      if(note) {
        const w=pulse(t%10,2,5.9,.65), point=pulse(t%10,6.2,9.6,.72), rest=1-w-point;
        r.body.rotation.set(.02*breath,.28*point-.13*w,0);
        r.head.rotation.set(.61*w-.21*point,.74*sin(t*tau/5)*rest-.21*w+.4*point,.06*w);
        r.book.position.set(-13,24+breath,46);
        r.book.rotation.x=-.43;
        r.off.position.set(-31,17+breath,44);
        // Work in page space so the tip actually traces the tilted sheet.
        r.pencil.position.set(7*sin(9*t),5.9,7*sin(3*t)).applyQuaternion(r.book.quaternion).add(r.book.position);
        r.pencil.visible=w>.96;
        r.grip.position.set(32*rest+49*point,(-15+breath)*rest+63*point,11*rest+58*point)
          .addScaledVector(r.pencil.position,w);
        r.grip.position.x+=7*w;
        r.grip.position.y+=11*w;
        r.grip.position.z-=2*w;
      } else if(photo) {
        const up=pulse(t%14,6.2,12,1.9);
        r.body.rotation.x=.09+.015*breath-.17*up;
        r.head.rotation.set(.64-1.09*up+.025*sin(t),.08*sin(t*.84)-.13*up,-.065);
        r.print.rotation.x=-.58+.025*breath+.18*up;
        r.off.position.set(-27,26,46);
        r.grip.position.set(27,26,46);
      } else if(sketch) {
        const pause=pulse(t%10,5.6,9.7,1.15), stroke=(1-pause)*sin(t*4.2);
        const pitch=.37+.012*breath-.09*pause;
        r.body.rotation.x=pitch;
        r.head.rotation.set(.66-.27*pause,.16-.4*pause+.04*sin(t*1.6),-.09*pause);
        r.off.position.set(-31,-1,35);
        r.charcoal.position.set(23+4*stroke,18.4+8*pause,72+2*stroke*cos(t*2.1)-4*pause);
        // Transform the world-fixed charcoal grip into the leaning coat's space.
        const y=r.charcoal.position.y+21-hip, depth=r.charcoal.position.z-17-z;
        r.grip.position.set(r.charcoal.position.x+5,y*cos(pitch)+depth*sin(pitch),depth*cos(pitch)-y*sin(pitch));
      } else {
        const wave=pulse(t%12,3,9,1.6), sway=sin(3.1*t)*wave;
        r.body.rotation.x=.014*breath;
        r.head.rotation.set(-.16+.035*sin(.81*t),.29*sin(.58*t),-.05*wave);
        r.off.position.set(-34,-6,31);
        r.grip.position.set(12+24*wave+10*sway,77+2*wave,23);
        r.grip.rotation.z=1.47*(1-wave)-.4*sway;
        const breeze=sin(t*2.2)+.4*sin(t*3.7);
        r.bow.rotation.set(-.27+.17*breeze,-.35+.17*sin(t*1.9),.14+.19*breeze);
      }
      left();
      right();
    };
  };
}

// Withers pivot height, leg spread, half stance length, cannon radius, cadence,
// grazing angle. Body sections run from the rump to the brisket.
const anatomy={
  mammoth:[181,46,78,23,4.6,.16],
  deer:[98,13,32,4,10.9,1.14],
  boar:[55,17,32,6,9.4,.6],
  rabbit:[27,9,13,4,15,.72],
  wolf:[57,11,29,5,11.5,.8],
  dog:[38,8,18,4,12,.77],
  sheep:[61,17,27,6,8.3,.85],
  cow:[94,22,47,9,7.8,1.08],
  chicken:[35,7,0,2,17,1.16],
  horse:[94,17,45,7,11.6,1.17],
};

function animalLegs(part,id,coat,h,spread,base,r) {
  const contacts=[];
  const mammoth=id==='mammoth', rabbit=id==='rabbit', chicken=id==='chicken';
  const paw=rabbit||id==='wolf'||id==='dog';
  for(let i=0;i<(chicken?2:4);i++) {
    const front=i<2, s=i%2?1:-1, knee=h*(rabbit ? .37:.48), reach=front?0:r*1.2;
    const thigh=part('leg'+i,s*spread,h,front?base:-base);
    const foot=part('foot'+i,0,knee-h,0,'leg'+i);
    if(chicken) {
      contacts.push({knee,heel:3,toe:15});
      thigh.profile([gold,coat],0,0,4,[[knee-h-2,2.7],[-10,4,5,-3],[0,7]],false);
      foot.beam(gold,[0,1,0],[0,-knee+2,4],2,2,4,false);
      if(!HI) for(let j=-1;j<=1;j++) foot.beam(orange,[0,-knee+2,3],[j*5,-knee+.6,j?11:15],2,.6,3);
    } else if(mammoth) {
      contacts.push({knee,heel:-26,toe:34});
      thigh.profile(coat,0,0,5,[[knee-h-6,25,27],[13,36,41]],false);
      foot.profile([oak,coat],0,0,5,[[-knee,28,33,7],[-knee+15,26,29,4],[7,25,27]],'start');
    } else if(HI && id==='horse') {
      contacts.push({knee,heel:-.55*r,toe:2.254*r}); horseLeg(thigh,foot,coat,front,knee,r);
    } else {
      const leg=id==='sheep'?coal:coat, toe=paw?coat:ink;
      const width=rabbit&&!front?2.25:front?1.45:1.8;
      thigh.profile(leg,0,0,5,[[knee-h-2,r,r*1.2],[-h*.26,r*width,r*width*1.25,reach],
        [h*.09,r*width,r*width*1.2]],'start');
      const length=rabbit&&!front?2.7:paw?1.95:1.55;
      contacts.push({knee,heel:-.55*r,toe:(1.809*length-.55)*r});
      foot.profile([toe,leg,leg],0,0,5,
        [[-knee,1.3*r,length*r,(length-.55)*r],[-knee+r,1.1*r,1.3*r,r*.4],
          [-knee*.42,.75*r,r,front?0:-r],[2,r,r*1.2]],'start');
    }
  }
  return contacts;
}

// Place a dark bead on each cheek, with a small catchlight.
function animalEyes(p,x,y,z,r) {
  if(HI) return;
  for(const s of sides) {
    p.beam(ink,[s*(x-r),y,z-r],[s*x,y,z],r*1.35,r,6,'end');
    p.diamond(white,s*x,y+r*.3,z+r*.55,r*.62,r*.7);
  }
}

function mammoth(b,head,tail,c) {
  b.barrel(c,0,0,8,[[-133,35,52],[-88,81,86],[-14,91,99,6],[65,97,102,12],[112,67,77,10]]);
  // Ragged guard hairs along the belly and the high, double-domed shoulder.
  for(const s of sides) {
    for(let i=-2;i<=2;i++) {
      b.beam(i%2?oak:c,[s*(78-4*i*i),-14,43*i],[s*(58-4*i*i),-95-14*(i%2),43*i-12],21,0,4,false);
    }
    if(!HI) head.profile(oak,s*65,30,5,[[-28,8,14],[27,29,43],[76,19,34]],false);
    // Successive cross sections turn from down to forward to up.
    const path=[[34,1,90,15,-.55],[49,-36,127,13,-.27],[65,-45,177,11,.05],
      [73,-30,219,8,.49],[68,-4,245,5,1],[55,36,254,0,1.5]];
    if(HI) head.kind=17;
    head.loft(white,path.map(([x,y,z,r,a])=>r?bore(s*x,0,0,r,5)
      .map(([u,v])=>[u,y+v*cos(a),z-v*sin(a)]):[[s*x,y,z]]),false);
    head.kind=0;
  }
  head.profile(HI?[oak,c,c,c,c,c,c]:[oak,c,c,oak],0,63,7,HI?[[-19,32,38],[20,62,63],[62,67,63],[88,54,52],[107,37,37],[118,18,18],[122,0]]:[[-19,32,38],[20,62,63],[62,67,63],[88,50,48],[107,24,27]]);
  head.profile([oak,c,c,c],0,0,6,[[-132,16,16,162],[-116,21,33,155],
    [-96,25,29,132],[-26,30,34,116],[54,35,32,103]]);
  if(!HI) head.beam(c,[0,-120,164],[0,-95,191],19,13,6,'end');
  else { // The tip rounds over, with the upper finger reaching past the lower lip.
    head.beam(c,[0,-122,160],[0,-107,180],20,17.5,14,false);
    head.beam(c,[0,-107,180],[0,-98,189],17.5,13,14,'end');
    head.beam(c,[0,-90,181],[0,-83,198],8,3.4,10);
    head.beam(c,[0,-112,183],[0,-107,194],9,4,10);
  }
  if(!HI) for(let i=-2;i<=2;i++) head.beam(oak,[i*17,71,117-i*i*3],[i*18,52-i%2*6,125-i*i*3],11,0,4,false);
  animalEyes(head,39,40,109,6);
  tail.profile([oak,c],0,0,4,[[-118,0,0,-47],[-90,11,12,-39],[6,7]]);
}

function ungulate(b,head,tail,c,horse) {
  if(horse && HI) horseBody(b,head,tail,c);
  else if(horse) {
    b.barrel(c,0,0,8,[[-72,10,16,5],[-55,31,32,4],[-20,31,32],
      [12,32,36,-4],[45,32,34],[66,17,23,6]]);
    head.profile(c,0,0,7,[[-16,23,24],[18,25,27,7],[47,15,19,28]]);
    head.profile(ink,0,-20,5,[[9,11,13],[39,10,13,18],[55,8,14,42]]);
    head.barrel([c,c,c,leather,ink],0,40,7,[[14,12,13],[32,19,21],[48,16,18,-5],
      [66,11,13,-17],[77,13,12,-23],[86,8,8,-23]]);
    if(!HI) head.beam(white,[0,54,44],[0,31,74],4,2);
    tail.profile(ink,0,0,6,[[-81,0,0,-34],[-54,12,12,-28],[-23,14,16,-20],[4,8]]);
    animalEyes(head,15,43,47,3);
  } else {
    b.barrel(c,0,0,8,[[-52,9,13,4],[-34,23,26],[-7,19,21,1],[21,23,26,-2],[43,14,19,4]]);
    head.profile(c,0,0,6,[[-11,16,16],[19,13,16,7],[40,10,12,20]]);
    head.beam(bone,[0,0,15],[0,34,29],7,4);
    head.barrel([c,c,bone,HI?bone:ink],0,37,7,[[13,10,11],[30,15,16],[48,11,12,-3],[59,8,8,-7],[65,5,5,-6]]);
    tail.profile([white,c],0,0,5,[[-10,0,0,-15],[0,8,9,-6],[5,6]]);
    animalEyes(head,13,40,39,2.6);
    for(const s of sides) {
      if(!HI) head.beam(oak,[s*8,48,25],[s*23,72,12],4,3,4,false);
      if(!HI) head.beam(oak,[s*23,71,12],[s*34,95,4],3.5,0);
      if(!HI) head.beam(oak,[s*22,70,12],[s*16,94,22],3,0);
      if(!HI) head.beam(oak,[s*16,62,18],[s*18,78,35],3,0);
      if(!HI) for(let i=-1;i<=1;i++) b.beam(bone,[s*15,10,-27+9*i],[s*21,10,-27+9*i],3,2,3,'end');
    }
  }
  if(!HI) for(const s of sides) head.beam(c,[s*10,horse?53:44,29],[s*(horse?15:27),horse?74:60,16],7,0,5);
}

function canine(b,head,tail,c,wolf) {

  if(wolf) {
    b.barrel(c,0,0,8,[[-49,9,11,4],[-34,20,22],[-8,17,18,3],[22,22,25],[41,15,17,4]]);
    head.profile([0xc4b9a8,c,coal],0,0,6,[[-18,10,16],[0,23,23],[17,20,19,3],[26,13,16,8]]);
    if(!HI) for(const s of sides) for(let i=0;i<3;i++)
      head.beam(coal,[s*(13+i),19-i*6,5],[s*21,12-i*8,-14],8,0,5,false);
    head.barrel([c,c,0xc5b6a0,HI?0xc5b6a0:ink],0,17,7,[[-3,11,12],[11,17,17],[27,11,10,-4],[39,8,7,-6],[43,6,5,-5]]);
    tail.profile([bone,coal,c],0,0,6,[[-39,0,0,-49],[-31,11,12,-36],[-12,10,14,-17],[4,6]]);
    animalEyes(head,13,19,22,2.8);
  } else {
    b.barrel(c,0,0,7,[[-32,8,9],[-22,15,15],[-4,13,13],[15,16,17],[29,11,13]]);
    head.profile([bone,red,c],0,0,6,[[-11,10,13],[4,14,15],[10,14,15,2],[16,10,12,4]]);
    head.barrel([c,c,white,HI?white:ink],0,15,7,[[-3,9,9],[12,15,15],[23,12,11,-2],[32,8,7,-6],[36,6,5,-5]]);
    tail.profile([c,c,white],0,0,5,[[-5,5],[9,6,7,-20],[23,5,6,-30],[31,0,0,-24]]);
    animalEyes(head,11,17,21,2.5);
  }
  if(!HI) for(const s of sides) {
    if(wolf) {
      head.beam(coal,[s*10,26,10],[s*17,44,4],8,0,5);
      head.face(0xad7664,[s*11-4,28,16],[s*11+4,28,16],[s*16,40,8]);
    } else head.profile(oak,s*15,9,5,[[4,4,6,4,s*3],[16,6,10],[24,5,8,0,-s*3]]);
  }
}

function livestock(b,head,tail,c,id,v) {
  if(id==='cow') {
    const patch=[leather,oak,white,0x48302b][v];
    b.barrel((k,i)=>(k===1&&i>=4)||(k===3&&i<3)||(k===2&&i===1)?patch:c,0,0,8,
      [[-79,23,29,2],[-52,40,42,1],[-21,41,42,-3],[18,42,45,-4],[49,40,41],[71,23,29]]);
    b.profile(0xe59c89,0,-32,6,[[-46,10,16],[-31,18,24],[-17,16,18]]);
    head.profile(c,0,0,6,[[-19,22,21],[16,30,27,14],[26,18,21,30]]);
    head.barrel(HI?[patch,c,c,0xc08a7c,0xc08a7c,0xbd8778,0xb27c6e]:[patch,c,c,0xe59c89],0,16,7,HI?[[19,16,18],[40,26,28],[61,20,24,-4],[72,17.4,18,-11],[79,17.8,15.5,-13.4],[85.5,15.8,12.6,-14],[88.8,12.6,9.6,-14],[90,8.6,6,-14]]:[[19,16,18],[40,26,28],[61,20,24,-4],[77,18,17,-13],[89,15,11,-14]]);
    animalEyes(head,21,20,58,3.5);
    if(!HI) for(const s of sides) {
      head.beam(bone,[s*15,34,39],[s*47,62,33],9,0,6);
      head.beam(patch,[s*18,30,36],[s*41,23,27],10,3,5);
      head.diamond(oak,8*s,3,89.2,5,5);
    }
    tail.profile([ink,ink,c],0,0,5,[[-86,0,0,-26],[-74,9,9,-24],[-57,4,5,-19],[4,5]]);
  } else if(id==='sheep') {
    b.barrel(c,0,0,9,[[-49,13,18],[-36,31,31],[-14,35,35],[15,35,35],[36,31,30],[45,13,18]]);
    for(const s of sides) {
      b.profile(c,s*20,1,6,[[-24,8,20],[4,14,36],[23,8,25]]);
      if(!HI) head.beam(ink,[s*12,16,24],[s*28,5,20],8,4,5);
    }
    head.profile(coal,0,0,6,[[-14,13],[9,18,18,14],[18,14,17,24]]);
    head.barrel([coal,coal,ink],0,8,7,[[10,15],[31,19,20],[49,14,16,-6],[59,8,9,-11]]);
    head.profile(c,0,30,6,[[17,21,18],[27,18,15],[33,8,9]]);
    animalEyes(head,15,10,45,3.5);
    tail.beam(c,[0,0,0],[0,-16,-18],10,6,5);
  } else {
    const dark=new THREE.Color(c).multiplyScalar(.42).getHex();   /* 背のたてがみと鼻面：毛色の濃いところ */
    b.barrel(c,0,0,8,[[-53,12,17],[-33,30,31],[-5,31,30,1],[25,33,36,3],[48,23,26,2]]);
    b.barrel(dark,0,26,5,[[-37,0,0,-3],[11,9,15],[38,13,13],[54,0,0,-3]]);
    head.barrel(HI?[c,c,dark,dark,0x7d4c42,0x96604f,0x8a5548]:[c,c,dark,0xcf8875],0,0,8,HI?[[-6,20,22],[16,26,28],[39,21,20.5,-4],[54,14.5,13,-10.5],[62,12,10.6,-12.5],[67,13,11.4,-12.2],[69.6,11.6,10,-12],[70.4,9,7.6,-12]]:[[-6,20,22],[16,26,28],[39,22,21,-4],[61,13,11,-13],[70,12,10,-12]]);
    if(!HI) for(const s of sides) {
      head.beam(dark,[s*14,16,22],[s*24,38,20],10,0,5);
      head.beam(white,[s*12,-19,43],[s*23,0,59],6,0,5);
      head.diamond(leather,5*s,-11,70.2,4,6);
    }
    animalEyes(head,20,6,38,3);
    tail.beam(dark,[0,0,0],[0,9,-16],4,3);
    tail.beam(dark,[0,9,-16],[0,16,-10],3,2);
  }
}

function smallAnimal(b,head,tail,c,chicken) {
  if(chicken) {
    b.barrel(c,0,0,8,[[-25,8,10,7],[-14,17,17],[6,20,20],[21,13,17],[26,6,10,3]]);
    head.profile(c,0,0,7,[[-11,11,13],[9,12,14,6],[22,10,11,9],[31,9,10,12]]);
    head.barrel(c,0,24,7,[[2,6],[13,13,12],[23,8]]);
    if(!HI) head.barrel(gold,0,23,5,[[20,8,6],[36,0,0,-4]]);
    if(!HI) head.beam(red,[0,17,22],[0,6,19],5,3,5);
    if(!HI) for(let i=-1;i<=1;i++) {
      head.beam(red,[0,30,13+i*6],[0,43-i*i*3,11+i*6],5,3,5);
      tail.beam(i?0x285756:teal,[i*6,-2,0],[i*11,25-i*i*6,-19+i*3],8,1,5);
    }
    for(const s of sides)
      if(!HI) b.barrel([honey,bone,honey],s*15,1,6,[[-20,0,0,6],[-6,8,11],[11,7,12],[16,0]]);
    animalEyes(head,10,26,19,2.3);
  } else {
    b.barrel(c,0,0,8,[[-25,7,10],[-15,17,19,2],[-4,17,18],[13,13,15],[23,7,9,2]]);
    head.barrel([c,c,c,HI?c:0xd97e79],0,13,8,[[-6,8,10],[9,15,15],[22,13,12,-2],[30,7,5,-5],[33,3,3,-5]]);
    animalEyes(head,12,15,20,3);
    if(!HI) for(const s of sides) {
      head.profile(c,6*s,8,6,[[10,4,5],[29,6,6,-4,4*s],[46,5,5,-9,7*s],[55,0,0,-13,8*s]]);
      head.face(0xe59992,[s*9-3,22,12],[s*9+3,22,12],[s*13,43,4]);
    }
    tail.profile(white,0,HI?-12:-5,6,HI?[[-10,4],[-6,8.4],[1,10.4],[7,8],[10.5,3]]:[[-8,4],[1,9],[8,5]]);
  }
}

// うさぎの跳ね：前足で着地→後ろ足を前へ寄せて着地→蹴って宙へ。着いている間だけ、足は地面と同じ速さで後ろへ動く。
function bounder(L) {
  let last=null, u=null;
  return {
    S:.55, D:.36, R:13, ph:0,
    set(v,dt) {
      u=u===null||Math.abs(u-v)>3?v:u+(v-u)*Math.min(1,dt*6);
      this.R=Math.min(21,11+27*u);
      const reach=.87*u*tau/this.R/(2*L), full=.7;           // 1回の跳ねで進む距離（脚の長さ比）
      this.D=Math.min(.42,Math.max(.2,full/Math.max(.01,reach)));
      this.S=Math.asin(Math.min(full,Math.max(.12,reach*this.D)));
    },
    step(t) { if(last===null) this.ph=t*this.R; else this.ph+=Math.max(0,Math.min(.1,t-last))*this.R; last=t; return this.ph; },
    // 前後それぞれの脚：[振り（前が正）, 持ち上げ]
    fresh() { u=null; },
    leg(ph,front) {
      const w=ph/tau-(front?0:.44), k=w-Math.floor(w);
      if(k<this.D) return [Math.asin(sin(this.S)*(1-2*k/this.D)),0];
      const f=(k-this.D)/(1-this.D);
      // 着く時に、もう後ろへ動いているように折り返す（止まったまま着くと滑る）
      const m=Math.max(-3,-2*(1-this.D)/this.D);
      return [this.S*(((2*m-4)*f+6-3*m)*f*f+m*f-1),sin(PI*f)];
    },
    air(ph) { const w=ph/tau, k=w-Math.floor(w), a=.44+this.D; return k>a?sin(PI*(k-a)/(1-a)):0; },
  };
}

function animal(part,id,v) {
  const [h,spread,base,r,rate,dip]=anatomy[id];
  const rabbit=id==='rabbit', chicken=id==='chicken', dog=id==='dog', big=id==='mammoth';
  const coat=rabbit||chicken||id==='sheep'?[white,0xe6d6bd,0xfff0cc,0xb0a69d][v]
    :id==='wolf'?[0x5f5a55,0x948a82,0xbfbbb2,0x6e6257][v]:id==='cow'?[white,0xd39258,0xb27347,0xe0bc82][v]:(PELT[id]||fur)[v];
  const b=part('back',0,h), head=part('head',0,0,chicken?16:base,'back');
  const tail=part('tail',0,h*.15,chicken?-19:-base*1.41,'back');
  if(big) mammoth(b,head,tail,coat);
  else if(id==='deer'||id==='horse') ungulate(b,head,tail,coat,id==='horse');
  else if(dog||id==='wolf') canine(b,head,tail,coat,!dog);
  else if(rabbit||chicken) smallAnimal(b,head,tail,coat,chicken);
  else livestock(b,head,tail,coat,id,v);
  const contacts=animalLegs(part,id,coat,h,spread,base,r);
  if(HI) part.later=()=>groom(id,name=>part.get(name),coat,contacts.map(k=>k.knee),r,v);

  return (rig,data)=>{
    const legs=[rig.leg0,rig.leg1,rig.leg2,rig.leg3], feet=[rig.foot0,rig.foot1,rig.foot2,rig.foot3];
    const trot=dog||id==='wolf'||id==='horse'||id==='deer';
    const stride=big ? .18:rabbit ? .55:trot ? .42:.31;
    // 進む速さに合わせた歩幅と歩調（小さい動物ほど、足を細かく速く動かせる）
    const gait=data.pace=rabbit?bounder(h/1000):pacer(stride,rate,{L:h/1000,S:big?.26:rabbit?.75:chicken?.62:.62,R:big?7:h<45?24:17,D:chicken?.3:trot?.36:.5});
    data.animate=(t,moving)=>{
      const phase=gait.step(t), step=moving?sin(phase):0, hop=rabbit&&moving?gait.air(phase):0;
      const breath=sin(t*2.8), graze=.5-.5*cos((chicken?7:2.4)*t);
      const air=moving&&!rabbit&&gait.d<.5?Math.max(0,Math.min(cos(runPhase(phase,gait.d)),cos(runPhase(phase+PI,gait.d)))):0;
      rig.root.position.y=hop*.022+air*h*.00012;
      rig.back.position.y=h*(1+.011*breath-.04*step*step);
      rig.back.rotation.x=.026*step-.13*hop;
      rig.head.rotation.set(moving ? .075*cos(2*phase):dip*graze*graze,moving ? .04*step:.29*sin(t*2),.026*breath);
      rig.tail.rotation.set(.13*breath,(dog ? .84:.31)*sin(t*(dog?14:5)),.09*step);
      // Walk in four beats, trot in diagonal pairs, or tuck both hocks in a bound.
      for(let i=0;i<contacts.length;i++) {
        const front=i<2;
        const angle=runPhase(phase+(rabbit?0:(i%2)*PI)+(front?0:rabbit?2.4:trot?PI:PI/2),rabbit?.5:gait.d);
        const bound=rabbit&&moving?gait.leg(phase,front):null;
        const lift=bound?bound[1]:moving?Math.max(0,cos(angle)):0;
        const bend=lift*(big ? .32:front ? .82:-.8);
        const upper=(bound?-bound[0]:moving?-gait.S*tread(angle):0)-.44*bend, lower=upper+bend;
        legs[i].rotation.x=upper;
        feet[i].rotation.x=bend;
        // Keep the supporting hoof planted as it rolls from heel to toe.
        const knee=contacts[i].knee;
        legs[i].position.y=(h-knee)*cos(upper)+soleDepth(feet[i].geometry,lower)+h*(chicken?.22:trot?.13:.09)*lift;
      }
    };
  };
}
