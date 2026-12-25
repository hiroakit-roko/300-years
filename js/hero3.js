// The scientist, in life2's local coordinates. +Z forward, 1000 units per tile.
import * as THREE from 'three';
import { pacer, tread, runPhase, soleDepth } from './pace.js';
import { HI as FULL, gather, organic, crease, detail, roundRings, roundSec } from './detail.js';
import { figCoat, figShoe, figCuff, shifted } from './figure.js';
import { bevelBox } from './fine.js';
import { headTriangles } from './cast.js';
import { kindAttr } from './refine.js';
import { carved } from './relics.js';
import { coat as wearCoat, sling, mantle, cape, scarf, sleeve as wearSleeve, restHand, fist, waveHand, sandal, crook, watch, girdle, glow, satchel, brace, spine, bentLeg, stump, bow, as } from './herowear.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

export const HERO_STAGES = 8;

export function createHeroWalk3(era) {
  return miniature('walk',era);
}

export function createHeroScene3(era) {
  return miniature('hero',era);
}

export function createHeroKeepsake3(id,era) {
  if(id!=='hero_photo' && id!=='hero_sketch' && id!=='hero_wave') return null;
  return miniature(id,era);
}

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, wine=0x892338, navy=0x233d6c, ice=0x97d8fb, teal=0x168f87;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, leather=0x432e28;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
// Steady light, shared by every brace. Only the piping uses this material.
const trim = new THREE.MeshStandardMaterial({vertexColors:true,emissive:0x46eafa,emissiveIntensity:.38});
const cache = new Map();

const stages = [
  // hair, beard length, coat, accent, lean at rest, stride and angular speed
  {hair:0x352838, beard:0,  coat:white,    accent:teal,     lean:0,    stride:.44, rate:9.88},
  {hair:0x392c36, beard:5,  coat:0xf2e3c7, accent:honey,    lean:0,    stride:.42, rate:9.5},
  {hair:0x514552, beard:9,  coat:0xe9dec8, accent:0x277773, lean:.01,  stride:.39, rate:9.1},
  {hair:0x93949e, beard:15, coat:0xf8eedb, accent:0x526589, lean:.075, stride:.34, rate:8.4},
  {hair:0xd6d5cf, beard:13, coat:white,    accent:wine,     lean:.13,  stride:.31, rate:7.8},
  {hair:0xefeee9, beard:7,  coat:0xf5fbff, accent:teal,     lean:.22,  stride:.27, rate:7.1},
  {hair:0xfff9ea, beard:24, coat:0xeae6db, accent:0xab3942, lean:.34,  stride:.20, rate:5.9},
  {hair:0xfff9ea, beard:26, coat:0xf3faff, accent:0x247887, lean:.01,  stride:.18, rate:5.6},
];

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

  // Bake props into their owner's mesh, preserving the hand as the pivot.
  place(first,x,y,z,tilt=0) {
    const a=this.positions;
    for(let i=first;i<a.length;i+=3) {
      const u=a[i+1], v=a[i+2];
      a[i]+=x;
      a[i+1]=y+u*cos(tilt)-v*sin(tilt);
      a[i+2]=z+u*sin(tilt)+v*cos(tilt);
    }
  }

  finish() {
    if(!this.positions.length) return null;
    if(!FULL) { const cut=this.trimStart!==undefined; if(cut) this.joints=[{start:0},{start:this.trimStart}]; gather(this,this.grid||1.8); if(cut) this.trimStart=this.joints[1].start; }
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    if(this.trimStart!==undefined) {
      g.addGroup(0,this.trimStart,0);
      g.addGroup(this.trimStart,p.count-this.trimStart,1);
    }
    crease(g,50);
    kindAttr(this,g);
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

import { rest } from './replay.js';
const wips=new Map();
function build(make,id,era) {
  const key=id+era; let w=wips.get(key);
  if(!w) { const joints=[];
  function part(name,x=0,y=0,z=0,parent='root',material=cloth) {
    const shape=new Part();
    joints.push({name,x,y,z,parent,material,shape});
    return shape;
  }
  w={joints,bind:make(part,id,era)}; wips.set(key,w); }
  for(const j of w.joints) if(j.geo===undefined) { rest(); j.geo=j.shape.finish(); }
  wips.delete(key);
  return {bind:w.bind,joints:w.joints.map(({shape,material,geo,...joint})=>({
    ...joint,geo,material:shape.trimStart===undefined?material:[material,trim],
  }))};
}

function miniature(id,era) {
  era = Math.max(0,Math.min(HERO_STAGES-1,Math.trunc(era)||0));
  const walk=id==='walk', key=id+era;
  if(!cache.has(key)) cache.set(key,build(walk?walker:researcher,id,era));
  const {joints,bind}=cache.get(key);
  const group=new THREE.Group(), root=new THREE.Group(), rig={root};
  root.scale.setScalar(walk ? .001 : .001095);
  group.add(root);
  for(const {name,x,y,z,parent,material,geo} of joints) {
    const node=new THREE.Mesh(geo,material);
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

// The hand is a target in shoulder space. Solve two equal bones with an outward
// elbow pole, so both hands stay on their props as the shoulders move.
const downAxis=new THREE.Vector3(0,-1,0), xAxis=new THREE.Vector3(1,0,0);
function armSolver(upper,lower,hand,pole) {
  const direction=new THREE.Vector3(), bend=new THREE.Vector3(), axis=new THREE.Vector3();
  function bone(node,from,to) {
    axis.subVectors(to,from);
    node.scale.y=axis.length()/33;
    node.quaternion.setFromUnitVectors(downAxis,axis.normalize());
  }
  return function solve() {
    direction.subVectors(hand,upper.position);
    const d=direction.length()*.5;
    direction.normalize();
    bend.set(pole,-1,-.68);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    lower.position.copy(upper.position).addScaledVector(direction,d)
      .addScaledVector(bend,Math.sqrt(Math.max(0,1089-d*d)));
    bone(upper,upper.position,lower.position);
    bone(lower,lower.position,hand);
  };
}

function pulse(t, start,end, ramp) {
  const u = Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

// 顔・髪・眼鏡・ひげは、物語の場面と同じ造形（js/cast.js）を軽くしたもの。
function spectacles(p,era) {
  const {pos,col,ends}=headTriangles(era,FULL ? .55:.3,FULL ? 1:.3), k=33.5, at0=p.positions.length/3;
  if(HI) p.kinds=[[0,ends[0],15],[ends[0],ends[1],16],[ends[1],ends[3],17]];
  for(let i=0;i<pos.length;i+=3) {
    p.positions.push(pos[i]*k,pos[i+1]*k-1.5,pos[i+2]*k+2);
    p.colors.push(col[i],col[i+1],col[i+2]);
  }
  if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);
}

function fieldKit(p,era,bent) {
  const {accent}=stages[era];
  if(era===0) {
    // Cross-body strap and flap with a brass latch.
    if(HI) sling(p,p.wear,oak);
    else {
    p.beam(oak,[-16,50,12],[-5,36,19],3,3,4,false);
    p.beam(oak,[-5,36,19],[17,5,18],3,3,4,false);
    p.beam(oak,[17,5,18],[24,8,1],3,3,4,false);
    p.beam(oak,[24,8,1],[18,12,-18],3,3,4,false);
    p.beam(oak,[-16,50,12],[-16,49,-14],3,3,4,false);
    p.beam(oak,[-16,49,-14],[13,22,-24],3,3,4,false);
    }
    if(HI) { satchel(p,8,16,-24); return; }
    p.profile([oak,wood,leather],8,-22,6,[[0,19,12],[17,22,13],[27,22,14],[32,19,11]]);
    p.box(oak,8,18,-34,6,19,4);
    p.box(gold,8,14,-37,8,6,2);
  } else if(era===1 && HI) {
    mantle(p,0x7c4c2a,true); p.grid=3.2;   // スマホ：毛束の数はそのままに、1本を軽く
    p.patch(wood,-14,-4,20,10,9);
    for(let i=-1;i<=1;i++) p.patch(bone,-14+3*i,0,20.6,1.1,3);
  } else if(era===2 && HI) {
    cape(p,accent,bent?-8:-35);
    const at0=p.positions.length/3;
    mantle(p,accent,false);
    if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);   // 薄い布が白衣の中へ沈まないように
    p.patch(oak,13,-8,21,8,8);
  } else if(era===1) {
    p.profile(HI ? [oak,0xa66b39,0xb67943]:[oak,0xb67943],0,0,7,HI ? [[35,38,22],[44,40.5,24.5],[52.5,33,20.5],[57.5,14,13]]:[[36,31,20],[47,35,23],[55,15,14]],false);
    if(HI) for(let j=0;j<3;j++) for(let i=0;i<38;i++) {   // 毛皮の毛束。肩から裾へ三段
      const a=tau*(i+j*.5)/38, h=.5+.5*sin(i*12.9+j*7), W=[37.5,39.5,33.5][j], D=[22,24.3,21][j], y=[36.5,45,52.6][j];
      p.beam([oak,0x9a6233,0xc48a50,0xa9703c][(i*3+j)%4],[W*sin(a),y,D*cos(a)],[(W+2.2+h)*sin(a+.05),y-7-3*h,(D+2.2+h)*cos(a+.05)],2.1,0,3,false);
    }
    for(let i=-2;i<=2;i++) {
      p.beam(i%2?honey:wood,[i*10,44,17-2*Math.abs(i)],[i*12,30+4*(i%2),19-3*Math.abs(i)],7,0,4,false);
    }
    p.patch(wood,-12,1,20,14,14);
    for(let i=-1;i<=1;i++) p.patch(bone,-12+4*i,7,20.3,1.5,4);
  } else if(era===2) {
    // Folded travel cloak. Raise the train to clear the seat and the ground.
    const fold=(y,w,z)=>[[-w,y,z+10],[-w*.54,y,z-3],[0,y+3,z+3],[w*.54,y,z-3],[w,y,z+10]];
    const a=fold(49,30,-17), b=fold(bent?-8:-35,37,-34);
    for(let i=0;i<4;i++) {
      p.face(i%2?accent:0x215257,a[i],a[i+1],b[i+1],b[i]);
      p.face(accent,b[i],b[i+1],a[i+1],a[i]);
    }
    p.profile(accent,0,0,7,HI ? [[33,38.5,23],[43,39.5,24.5],[52,33,20.5],[57.5,14,13]]:[[35,34,21],[47,32,22],[55,14,13]],false);
    if(HI) for(let i=0;i<26;i++) { const a=tau*i/26, w=1+.03*sin(i*2.6); p.beam(i%2 ? 0x1d5c60:0x3fa39a,[39.6*w*sin(a),42,24.6*w*cos(a)],[33.4*sin(a),52,20.8*cos(a)],1.1,.5,4,false); }   // ひだ
    p.diamond(gold,-9,42,HI ? 26:20,10,14);
    p.patch(oak,12,-3,21,10,10);
  } else if(era===3 && HI) {
    girdle(p,p.wear,accent,bent?-7:-34);
  } else if(era===4 && HI) {
    watch(p,p.wear);
  } else if(era===3) {
    p.profile(accent,0,0,6,[[9,24,18],[16,23,17]],false);
    p.patch(gold,0,12,16,8,5);
    p.beam(accent,[-12,14,14],[-16,bent?-7:-34,bent?22:34],5,3,4,false);
  } else if(era===4) {
    if(!HI) p.face(wine,[-13,16,17],[13,16,17],[12,48,17],[-12,48,17]);
    if(!HI) p.face(ink,[-10,49,18],[0,34,19],[10,49,18]);
    for(let y=20;y<36;y+=6) p.diamond(gold,0,y,19,2.5,2.5);
    // Loop the watch chain from the buttonhole to the waistcoat pocket.
    const point=t=>[-3*t,26-9*sin(t*PI/5),20];
    for(let i=0;i<5;i++) {
      p.beam(gold,point(i),point(i+1),1.2,1.2,3,false);
    }
    p.barrel(gold,-15,25,7,[[18,4],[21,4]],'end');
    p.diamond(bone,-15,25,21.3,5,6);
  } else if(era===5) {
    const x=HI ? -15:-12, y=HI ? 29:31;
    p.patch(teal,x,y,17,HI ? 8:10,HI ? 6:7);
    p.patch(white,x,y,HI ? 18:17.3,HI ? 5.6:7,2);
    if(!HI) p.patch(ink,14,36,16.5,2,10);
  } else if(era===6 && HI) {
    scarf(p,accent);
  } else if(era===6) {
    p.profile([wine,accent],0,0,7,[[42,23,20],[50,25,19],[57,16,15]],'end');
    p.profile([accent,bone,accent],-17,-18,4,
      [[bent?-5:-24,10,4,-10],[bent?0:-19,10,4,-10],[bent?3:-16,10,4,-10],[49,11,6,2,5]]);
    p.beam(accent,[-11,48,16],[-21,13,14],8,6,4);
  } else {
    // Powered spine, two shoulder yokes and a luminous circuit down the back.
    if(HI) {
      brace(p,p.wear);
      p.trimStart=p.positions.length/3;
      spine(p,ice);
      glow(p,p.wear,ice);
      return;
    }
    p.profile(iron,0,-16,5,[[3,10,6],[39,13,8],[51,8,6]]);
    for(const s of sides) {
      p.beam(steel,[0,37,-19],[s*24,48,-6],5,6,4,false);
      p.beam(iron,[s*24,48,-6],[s*17,40,13],7,4,5);
      p.beam(steel,[s*8,7,-17],[s*21,13,1],4,4,4,false);
    }
    p.trimStart=p.positions.length/3;
    p.beam(ice,[0,8,-22],[0,42,-24],3,3,4);
    for(const s of sides) p.beam(ice,[s*17,43,14],[s*7,17,16],2,1.6,4);
  }
}

function labCoat(p,era,bent) {
  const {coat,accent,lean}=stages[era], robe=era===3;
  const hem=bent?-9:robe?-45:-30;
  // Make the skirt fall vertically even as the shoulders pitch forward.
  const skirt=(y,w,d,z)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8;
    return [w*sin(a),y,z+d*cos(a)];
  });
  const depth=bent?25:robe?33:30;
  if(HI) {
    const S=p.wear=wearCoat(p,{c:coat,accent,hem,W:robe?33:30,D:depth+(bent?0:3),Z:-hem*lean+2,torn:era<3,vest:era===4?wine:0,seed:era});
    as(p,15,()=>p.profile(skin,0,1,5,[[51,8],[61,8]],false));
    // Later patches follow the cloth instead of standing off as flat cards.
    p.patch=(c,x,y,z,w,h)=>{
      const o=.9+Math.max(0,z-16)*.22, at=(i,j)=>S.on(x+(i/5-.5)*w,y+(j/5-.5)*h,o);
      for(let i=0;i<5;i++) for(let j=0;j<5;j++) p.face(c,at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1));
    };
    fieldKit(p,era,bent);
    return;
  }
  const edge=skirt(hem,robe?34:31,depth,-hem*lean+2);
  const waist=skirt(1,26,20,0);
  for(let i=0;i<8;i++) {
    const j=(i+1)%8;
    if(era<3 && i===7) {
      // A notch torn out of the front panel.
      const [x,y,z]=edge[i], rip=[x+7,y+7,z];
      p.face(coat,edge[i],rip,waist[i]);
      p.face(coat,rip,[x+10,y-1,z],waist[j],waist[i]);
      p.face(coat,[x+10,y-1,z],edge[j],waist[j]);
    } else p.face(coat,edge[i],edge[j],waist[j],waist[i]);
  }
  p.profile(coat,0,0,8,[[1,26,20],[14,21,15],[39,25,17,1],[49,26,14],[54,12,10]],'end');
  p.profile(skin,0,1,5,[[51,8],[61,8]],false);
  p.face(navy,[-12,52,15],[0,21,17],[12,52,15]);
  p.diamond(accent,0,39,18,9,26);
  for(const s of sides) {
    const a=[s*15,47,15], b=[0,21,17.5], c=[s*7,54,15];
    p.face(0xc3dae4,...(s>0?[c,b,a]:[a,b,c]));
    p.patch(0xc2d1d5,s*13,4,18.6,12,11);
    p.patch(silver,s*13,8,18.9,13,3);
  }
  for(let y=17;y>hem;y-=12) {
    const z=y>1?19-.23*y:19+(1-y)*((depth-20)*cos(PI/8)+2-hem*lean)/(1-hem);
    p.diamond(iron,0,y,z,3,3);
  }
  // The corner of the family print peeks out of his breast pocket.
  p.patch(bone,11,35,16.6,9,9);
  p.patch(0x80c4d9,11,36,16.8,7,5);
  p.patch(steel,11,30,17,12,9);
  p.patch(accent,11,32,17.3,10,3);
  fieldKit(p,era,bent);
}

// Hip at 78, knee at 42, soles at zero. Bake the stagger into a single
// standing mesh when the legs don't need independent joints.
function legs(part,era,standing) {
  const sandals=era===1, pants=era<3?navy:iron;
  for(const s of sides) {
    const name=s<0?'left':'right', kneeZ=standing?2-s*7:2;
    const thigh=standing || part(name,s*10,78);
    const shin=standing || part(name+'Knee',s,-36,kneeZ,name);
    const x=standing?s*11:0, y=standing?42:0, z=standing?kneeZ:0;
    const hip=standing?78:0;
    thigh.profile(pants,standing?s*10:0,0,5,
      [[hip-40,7,8,kneeZ,s],[hip-14,10,10,kneeZ*.3],[hip+4,9,10]],'start');
    if(sandals && HI) {
      shin.profile([skin,pants,pants],x,z,5,[[y-29,6,6.6,-1],[y-22,7.4,8,-.6],[y-10,8,8.4],[y+3,8,9]]);
      shifted(shin,x,y-32,z,q=>sandal(q,skin,leather));
    } else if(sandals) {
      shin.profile([leather,skin,oak,skin,pants],x,z,5,
        [[y-42,10,16,4],[y-39,10,16,4],[y-34,9,12,2],[y-31,9,12,2],[y-23,7,8],[y+3,8,9]]);
    } else {
      shin.profile([leather,leather,pants],x,z,5,
        [[y-42,10,16,4],[y-35,9,13,2],[y-29,7,8,-2],[y+3,8,9]]);
      shifted(shin,x,y-32,z,q=>figShoe(q,leather));
    }
  }
}

function strideLeg(leg,knee,swing,lift,moving) {
  leg.position.z=moving?0:-leg.position.x*.7;
  const upper=swing-.24*lift, lower=upper+.68*lift;
  leg.rotation.x=upper;
  knee.rotation.x=.68*lift;
  // The front and back of the pentagonal sole have unequal reaches.
  leg.position.y=36*cos(upper)+knee.position.z*sin(upper)+soleDepth(knee.geometry,lower)+7*lift;
}

function support(p,era) {
  if(era<4) {
    p.profile([oak,wood,oak,wood],0,0,5,
      [[0,3],[63,4,4,-3],[87,4],[109,4],[146,5,5,4,3]]);
    p.profile([honey,teal,honey],3,4,5,[[128,5],[131,6],[138,6],[141,5]]);
  } else {
    p.profile([ink,era===4?oak:iron,gold],0,0,5,[[0,4],[7,3],[76,4],[81,5]]);
    if(HI) crook(p,era===4?wood:leather);
    else p.barrel(era===4?wood:leather,0,81,6,[[-11,4],[8,5],[13,3,-4]]);
  }
}

function walker(part,id,era) {
  const {coat,lean,stride:stride0,rate}=stages[era];
  const aided=era>=2 && era<=6, gripHeight=era<4?98:81;
  const radius=era<4?3:4;
  legs(part,era);
  labCoat(part('body',0,78),era,false);
  spectacles(part('head',0,56,2,'body'),era);
  for(const s of sides) {
    const sleeve=part(s<0?'armL':'armR',s*25,46,0,'body');
    if(s>0 && aided) {
      // Aim a pre-bent sleeve at the grip. The fist travels with the stick.
      if(HI) wearSleeve(sleeve,coat,[[-52,7.4,-2,1.4],[-31,8.4,-10,6],[-10,9.9,-5,3],[-1,8.8]]);
      else sleeve.profile([silver,coat,coat,coat],0,0,5,
        [[-56,7],[-50,9,9,-3,2],[-31,8,8,-12,7],[-10,10,10,-5,3],[6,8]],'end');
      const stick=part('stick');
      support(stick,era);
      const h=gripHeight;
      if(HI) shifted(stick,0,h,0,q=>fist(q,skin,1,1.05));
      else {
        stick.profile(skin,0,0,5,[[h-7,6],[h,9],[h+7,6]]);
        stick.beam(skin,[-4,h,4],[-6,h+6,5],3,2);
      }
    } else {
      if(HI) {
        wearSleeve(sleeve,coat,[[-50,7,8],[-42,8,4.6],[-31,8.6,1.2],[-10,9.8],[-1,8.8,0,-s*1.8]]);
        restHand(sleeve,skin,-s,-52,8.6);
      } else sleeve.profile([skin,skin,silver,coat,coat,coat],0,0,5,
        [[-66,4,5,12],[-60,7,9,10],[-54,6,6,8],[-47,10,10,5],[-31,8],[-9,10],[6,8,8,0,-s*3]]);
    }
  }
  return (r,data)=>{
    const axis=new THREE.Vector3(), inverse=new THREE.Quaternion();
    const gait=data.pace=pacer(stride0,rate,{S:[.52,.5,.46,.36,.4,.34,.27,.4][era],R:19,D:[.43,.41,.38,.3,.32,.3,.26,.32][era]});   // 進む速さに合わせた歩幅と歩調
    data.animate=(t,moving)=>{
      const phase=gait.step(t), stride=gait.S, step=moving?sin(phase):0, lift=moving?cos(phase):0;
      const pace=stride/.44;
      const raise=Math.min(pace,[1,.9,.85,.5,.6,.5,.35,.62][era]);   // 長い上着のすそから、ひざが突き出ない高さまで
      // 歩きでは追いつかない速さのときは、小走り：両足が宙に浮くあいだ、体ごと少し持ち上がる
      const pl=runPhase(phase,gait.d), pr=runPhase(phase+Math.PI,gait.d), ll=moving?Math.max(0,cos(pl)):0, lr=moving?Math.max(0,cos(pr)):0;
      const hop=11*Math.min(ll,lr);
      strideLeg(r.left,r.leftKnee,moving?-stride*tread(pl):0,ll*raise,moving);
      strideLeg(r.right,r.rightKnee,moving?-stride*tread(pr):0,lr*raise,moving);
      r.left.position.y+=hop; r.right.position.y+=hop;
      const load=aided && moving ? Math.max(0,-lift):0;
      r.body.position.y=78-4*pace*step*step+1.1*sin(3*t)-5*lean*load+hop;
      r.body.rotation.set(lean+(moving ? .085*pace:.018*sin(2*t))+.09*lean*load,
        -.13*pace*step,.026*step+.016*sin(1.9*t)-lean*(.19+.18*load));
      r.head.rotation.set(.035*cos(2*t)-r.body.rotation.x+.35*lean,
        .11*step+(moving ? .08:.48)*sin(1.47*t)*cos(.58*t),0);
      const swing=moving?step*.42*pace:.045*sin(2.2*t);
      r.armL.rotation.set(.06+swing-lean,0,-.1);
      if(!aided) {
        r.armR.rotation.set(.06-swing,0,.1);
        return;
      }
      // Plant with the opposite foot. Lift on the recovery half-cycle only.
      const stick=r.stick;
      stick.rotation.x=-step*.15*pace;
      const tilt=sin(stick.rotation.x);
      const contact=radius*tilt*(tilt>0?cos(PI/5):-1);
      stick.position.set(38,contact+Math.max(0,lift)*10*pace,32+lean*54+step*24*pace);
      inverse.copy(r.body.quaternion).invert();
      axis.set(0,gripHeight,0).applyQuaternion(stick.quaternion).add(stick.position)
        .sub(r.body.position).applyQuaternion(inverse).sub(r.armR.position);
      r.armR.scale.y=axis.length()/60;
      r.armR.quaternion.setFromUnitVectors(downAxis,axis.normalize());
    };
  };
}

// Print coordinates run right and up as seen by the person holding the photo.
function portrait(p,era) {
  const age=era/7;
  const paper=new THREE.Color(0xfff3db).lerp(new THREE.Color(0xd9b080),age);
  const dye=new THREE.Color();
  // Blunted corners, yellowing paper and bleached dyes.
  const cut=age*5;
  const border=[[-26,-18.5],[-26,18.5-cut],[-26+cut,18.5],[26,18.5],
    [26,-18.5+cut],[26-cut,-18.5]];
  if(!era) p.box(0xfff3db,0,0,0,52,1.6,37);
  else p.loft(paper.getHex(),sides.map(s=>border.map(([x,z])=>[x,s*.8,z])));
  function patch(layer, color, points) {
    color=dye.setHex(color).lerp(paper,.38*age).getHex();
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
  if(era>=2) patch(2.1,bone,[[-25,8],[-23,8],[-13,18]]);
  if(era>=4) patch(2.1,white,[[15,-17],[16,-17],[24,-9]]);
  if(era>=6) patch(2.1,bone,[[-8,-17],[-7,-17],[-4,15]]);

}

function tablet(p) {
  if(HI) { p.hard=true; as(p,14,()=>carved({hard:true,face:(c,q)=>{ for(let i=2;i<q.length;i++) p.face(c,q[0],q[i-1],q[i]); }},ink,0xb5a593)); p.hard=false; return; }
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
  if(HI) { bow(p); return; }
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

function bentLegs(p,photo,hip,z,era) {
  for(const s of sides) {
    const raised=photo||s<0;
    const knee=photo?[s*24,49,29]:raised?[-21,43,23]:[18,10,1];
    const ankle=photo?[s*19,10,51]:raised?[-23,10,24]:[18,10,-32];
    if(HI) {
      const kneel=!photo && !raised;
      bentLeg(p,era<3?navy:iron,[s*11,hip-2,z],knee,kneel?[18,17,-31]:ankle,kneel,era===1?skin:0);
      continue;
    }
    p.beam(navy,[s*11,hip,z],knee,12,10,5,false);
    p.beam(iron,knee,ankle,10,8,5,false);
    if(era===1) {
      p.profile([leather,skin,oak],ankle[0],ankle[2],5,[[0,10,16,4],[3,10,16,4],[9,9,12,2],[13,9,12,2]]);
    } else p.barrel(leather,ankle[0],11,6,[[ankle[2]-8,7,10],[ankle[2]+3,9,11],[ankle[2]+16,8,7,-3]]);
  }
}

// A low stump supports his weight. It is a part of its own, so that it can
// rise from the ground before he sits instead of stretching with his legs.
function stool(p) {
  if(HI) stump(p,-3,37);
  else p.profile([oak,wood,honey],0,-3,6,[[0,27,23],[6,24,21],[37,21,19],[40,22,20]]);
}

// Each writing surface sits at y=5.5 in page coordinates, from split bark
// through clay, rolled parchment, bound codex and notebook to touch screen.
function writingSurface(p,era) {
  const {accent}=stages[era];
  let marks=steel;
  if(era===0) {
    const bark=[[-24,-18],[-21,19],[-3,17],[20,21],[24,-16],[7,-20]];
    p.loft([oak,honey],[-1,4,5.5].map(y=>bark.map(([x,z])=>[x,y,z])));
    marks=leather;
  } else if(era===1) {
    p.profile([wood,0xd18d5c],0,0,8,[[-3,24,21],[2,27,23],[5.5,24,20]]);
    for(let i=-2;i<=2;i++) for(let j=-1;j<=1;j++) {
      const x=i*6, z=j*8;
      p.face(oak,[x-2,5.7,z+2],[x+2,5.7,z+2],[x,5.7,z-3]);
    }
    return;
  } else if(era===2) {
    p.box(bone,0,4.5,0,47,2,40);
    for(const s of sides) p.beam(white,[-25,5,s*19],[25,5,s*19],5,5,6);
    marks=oak;
  } else if(era<=5) {
    const bound=era<5;
    p.box(bound?leather:accent,0,bound?-3:0,0,48,bound?10:6,40);
    p.box(bound?bone:white,0,3,0,44,5,37);
    p.box(bound?oak:iron,-21,3,0,4,6,39);
    p.box(red,11,4,-20,5,1,12);
    marks=bound?oak:steel;
  } else {
    p.box(iron,0,2,0,48,6,38);
    p.face(navy,[-21,5.5,16],[21,5.5,16],[21,5.5,-16],[-21,5.5,-16]);
    marks=era===6?ice:0x53f6eb;
  }
  for(let i=-2;i<=2;i++) {
    const x=12+(i%2)*3, z=6*i;
    p.face(marks,[-13,5.7,z],[x,5.7,z],[x,5.7,z-1.4],[-13,5.7,z-1.4]);
  }
}

function writingTool(p,era) {
  // The origin is the tip. The same grip works for a reed, quill or stylus.
  if(!era) p.beam(ink,[0,0,0],[12,19,-4],2,3);
  else {
    p.beam(era<4?oak:ink,[0,0,0],[3,5,-1],.5,2);
    p.beam([ink,honey,wood,oak,wine,gold,silver,ice][era],[3,5,-1],[15,24,-5],2);
    if(era===2 || era===3) {
      p.profile(era===2?bone:silver,15,-5,4,[[20,0],[32,6,2,0,5],[46,0,0,0,15]],false);
    }
    if(era===4) p.beam(gold,[13,21,-4],[16,26,-5],2.3);
  }
}

function palm(p,s,open) {
  if(HI) { if(open) waveHand(p,skin,s); else fist(p,skin,s,.95); return; }
  p.profile(skin,0,0,5,[[-7,5],[-1,7,6],[open?14:6,open?6:5,4]]);
  p.beam(skin,[-s*3,2,3],[-s*7,6,5],3,2,3);
  if(open) for(let i=-1;i<=1;i++) p.beam(skin,[3*i,10,0],[4*i,20-Math.abs(i)*2,0],2.1,1.6);
}

function researcher(part,id,era) {
  const note=id==='hero', photo=id==='hero_photo', sketch=id==='hero_sketch';
  const {coat,lean}=stages[era];
  const hip=photo?47:sketch?60:78, z=sketch?-5:0;
  const base=part('legs');
  if(photo||sketch) bentLegs(base,photo,hip,z,era);
  if(photo) stool(part('seat'));
  else legs(part,era,base);
  if(sketch) tablet(base);
  if(!photo && !sketch && era>=2 && era<=6) {
    // Rest the staff against his shoulder or hook the cane at his belt
    // while both hands are occupied. Keep the ferrule on the ground.
    const first=base.positions.length;
    support(base,era);
    const staff=era<4, tilt=staff ? .17:.25;
    base.place(first,staff?24:17,(staff?3:4)*cos(PI/5)*sin(tilt),staff?-33:-36,tilt);
  }
  const body=part('body',0,hip,z);
  // Both palms stay fixed around the print while it tilts between them.
  if(photo) {
    for(const s of sides) {
      const first=body.positions.length;
      palm(body,s,false);
      body.place(first,s*27,26,46);
    }
    portrait(part('print',0,27,46,'body',light),era);
  }
  labCoat(body,era,photo||sketch);
  spectacles(part('head',0,56,2,'body'),era);
  for(const s of sides) {
    const side=s<0?'L':'R', name=s<0?'off':'grip';
    const upper=part('arm'+side,24*s,46,0,'body');
    if(HI) wearSleeve(upper,coat,era===0||era===2?[[-33,8.5],[-22,9],[-10,8.6,0,-s],[-2,6.6,0,-s*2.4]]:[[-33,8.5],[-22,9.2],[-10,9.8],[-1,8.8]],0);   // 肩掛けのある時代は、布の下に収まる細めの肩
    else upper.profile(coat,0,0,5,[[-36,7],[-10,11],[6,7]],'end');
    const lower=part('wrist'+side,0,0,0,'body');
    if(HI) wearSleeve(lower,coat,[[-27,7.2],[-12,8.4],[1,8.2]]);
    else lower.profile([silver,coat,coat],0,0,5,[[-29,7],[-23,8],[-11,9],[3,7]],'end');
    if(photo) continue;
    const hand=part(name,0,0,0,'body');
    palm(hand,s,id==='hero_wave'&&s>0);
    const first=hand.positions.length;
    if(note && s<0) {
      writingSurface(hand,era);
      hand.place(first,18,7,2,-.43);
    } else if(note) {
      writingTool(hand,era);
      hand.place(first,-7,-11,2);
    } else if(sketch && s>0) {
      hand.beam(ink,[-5,-21,17],[3,11,-9],1.4,3,HI ? 9:4);
    } else if(id==='hero_wave' && s<0) {
      ribbon(hand);
      hand.place(first,0,-5,5);
    }
  }

  return (r,data)=>{
    const pole=photo||note ? .78 : 1.3;
    const off=photo?new THREE.Vector3(-27,26,46):r.off.position;
    const grip=photo?new THREE.Vector3(27,26,46):r.grip.position;
    const left=armSolver(r.armL,r.wristL,off,-pole), right=armSolver(r.armR,r.wristR,grip,pole);
    const tip=new THREE.Vector3();
    data.animate=t=>{
      const breath=sin(2*t);
      if(note) {
        const w=pulse(t%10,2,5.9,.65), point=pulse(t%10,6.2,9.6,.72), rest=1-w-point;
        r.body.rotation.set(lean+.02*breath,.28*point-.13*w,0);
        r.head.rotation.set(.61*w-.21*point-.65*lean,.74*sin(t*tau/5)*rest-.21*w+.4*point,.06*w);
        off.set(-31,17+breath,44);
        // Follow the page tilt exactly, even while the shoulders turn.
        tip.set(7*sin(9*t),5.9,7*sin(3*t)).applyAxisAngle(xAxis,-.43);
        tip.add(off);
        tip.x+=18+7;
        tip.y+=7+11;
        grip.set(32*rest+49*point,(-15+breath)*rest+63*point,11*rest+58*point)
          .addScaledVector(tip,w);
        r.grip.rotation.x=1.25*point;
      } else if(photo) {
        const up=pulse(t%14,6.2,12,1.9);
        r.body.rotation.x=.09+.015*breath-.17*up+.32*lean;
        r.head.rotation.set(.64-1.09*up+.025*sin(t)-.26*lean,.08*sin(t*.84)-.13*up,-.065);
        r.print.rotation.x=-.58+.025*breath+.18*up;
      } else if(sketch) {
        const pause=pulse(t%10,5.6,9.7,1.15), stroke=(1-pause)*sin(t*4.2);
        const pitch=.37+.012*breath-.09*pause+.23*lean;
        r.body.rotation.x=pitch;
        r.head.rotation.set(.66-.27*pause-.2*lean,.16-.4*pause+.04*sin(t*1.6),-.09*pause);
        off.set(-31,-1,35);
        // Counter-rotate the charcoal so its tip stays on the fixed slab.
        const y=18.4+8*pause+21-hip, depth=72+2*stroke*cos(t*2.1)-4*pause-17-z;
        grip.set(28+4*stroke,y*cos(pitch)+depth*sin(pitch),depth*cos(pitch)-y*sin(pitch));
        r.grip.rotation.x=-pitch;
      } else {
        const wave=pulse(t%12,3,9,1.6), sway=sin(3.1*t)*wave;
        r.body.rotation.x=lean+.014*breath;
        r.head.rotation.set(-.16+.035*sin(.81*t)-lean,.29*sin(.58*t),-.05*wave);
        off.set(-34,-6,31);
        grip.set(16+20*wave+10*sway,86-7*wave,24);
        r.grip.rotation.z=1.47*(1-wave)-.4*sway;
        const breeze=sin(t*2.2)+.4*sin(t*3.7);
        r.off.rotation.set(-.27+.17*breeze,-.35+.17*sin(t*1.9),.14+.19*breeze);
      }
      left();
      right();
    };
  };
}
