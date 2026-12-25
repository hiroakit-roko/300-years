// Ambient miniatures. +Z forward, 1000 units per tile. The caller owns the outer transform.
import * as THREE from 'three';
import { roll } from './pace.js';
import { curveSteps } from './curve.js';
import { HI as FULL, organic, creaseSteps, sole, detail, roundRings, roundSec } from './detail.js';
import { bevelBox, shade, rope } from './fine.js';
import { figHead, figHair, figHand, figShoe } from './figure.js';
import { kindAttr } from './refine.js';
import { bentLeg } from './herowear.js';
import { orb } from './season.js';
import { glassy, rider } from './pane.js';
import { createActor2, warm2 } from './life2.js';
import { pick } from './spare.js';
import { hide, cowSpots, wingBase, birdHead } from './kit.js';
import { dress, tyre, cartWheel, strakes, dense, glide, foil } from './livery.js';

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, coal=0x383540, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, bronze=0xbb7639;
const white=0xfff5dd, gold=0xf4b842, red=0xd53d34, navy=0x233d6c, leather=0x432e28;
const glass=0x244660, sky=0x5488a3, cyan=0x61eee7;
const paint=[0xd64435,0x277cca,0xf6ae32,0x188f81];
const fur=[0xad6339,0x72432c,0xcf9358,0x584042], skins=[0xefac79,0x955335,0xc68154,0xf6c59b];
// Thin sails, feathers, spokes and sheet metal share the joint they move with.
const HI=true, GRID=3;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）
const cloth = FULL ? glassy(detail(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84,metalness:.03}),{scale:.004,type:13})) : detail(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84,metalness:.03}),{scale:.004,type:13});
const sailcloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84,metalness:.03}),{scale:.004,type:23});
const metal=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.49,metalness:.32}); if(FULL) glassy(metal);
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
  }

  loft(c,rings,caps=true) {
    if(this.soft) [c,rings]=organic(c,rings,FULL?3:2,FULL?3:2,2,true); else { const R=roundRings(rings,3,true); if(R) { if(typeof c==='function') { const f=c; c=(k,i)=>f(k,Math.floor(i/3)); } rings=R; } }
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
    if(this.sleek && HI) { const [S,K]=dense(sections,4), q=c; n=36; sections=S; c=(k,i)=>Array.isArray(q)?q[Math.floor(k/K)]:q; }
    else
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections);
    this.loft(c,sections.map(([y,w,d=w,dz=0,dx=0])=>w===0 ? [[x+dx,y,z+dz]] :
      Array.from({length:n},(_,i)=>{
        const a=tau*(i+.5)/n;
        return [x+dx+w*sin(a),y,z+dz+d*cos(a)];
      })),caps);
  }

  // Z sections [depth, half width, half height, rise].
  barrel(c,x,y,n,sections,caps=true) {
    if(this.sleek && HI) {   // 断面は真円、前後もなめらかな曲線でつなぐ
      const [S,K]=dense(sections,5), M=4, N=n*M, q=c, col=(k,i)=>typeof q==='function'?q(k,i):Array.isArray(q)?q[k]:q;
      this.loft((k,i)=>col(Math.floor(k/K),Math.floor(i/M)),S.map(([z,w,h=w,dy=0])=>Array.from({length:N},(_,i)=>{ const a=tau*(i/M+.5)/n; return [x+w*cos(a),y+dy+h*sin(a),z]; })),caps); return;
    }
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

  /** スマホ：升目に入る同じ色の点を1つにまとめ、つぶれた面を捨てる */
  gather(grid) {
    const P=this.positions, C=this.colors, n=P.length/3, M=new Map(), id=new Int32Array(n), kind=new Uint8Array(n), grain=new Map();
    for(const [a,b,k] of this.kinds||[]) kind.fill(k,a,b);
    for(const [i,x,y] of this.grain||[]) grain.set(i,[x,y]);
    for(let i=0;i<n;i++) {
      const k=(Math.round(P[3*i]/grid)+2048)*16777216+(Math.round(P[3*i+1]/grid)+2048)*4096+Math.round(P[3*i+2]/grid)+2048+Math.round(C[3*i]*31+C[3*i+1]*577+C[3*i+2]*9001)%997*68719476736;
      let q=M.get(k); if(q===undefined) M.set(k,q=i); id[i]=q;
    }
    const p=[], c=[], kinds=[], g=[];
    for(let i=0;i<n;i+=3) {
      if(id[i]===id[i+1]||id[i+1]===id[i+2]||id[i]===id[i+2]) continue;
      const at=p.length/3, k=kind[i], last=kinds.at(-1);
      if(k) { if(last && last[1]===at && last[2]===k) last[1]=at+3; else kinds.push([at,at+3,k]); }
      for(let j=i;j<i+3;j++) { if(grain.has(j)) g.push([p.length/3,...grain.get(j)]); const q=3*id[j]; p.push(P[q],P[q+1],P[q+2]); c.push(C[3*j],C[3*j+1],C[3*j+2]); }
    }
    this.positions=p; this.colors=c; if(this.kinds) this.kinds=kinds; if(this.grain) this.grain=g;
  }

  /** 部品の仕上げ。重いので、途中で何度か手を離す */
  *finish() {
    if(!this.positions.length) return null;
    if(!FULL) { this.gather(this.lean ? 3.2 : this.grid || GRID); yield; if(!this.positions.length) return null; }
    sole(this); yield;
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    yield* creaseSteps(g,50); yield;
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
    yield; return FULL ? yield* curveSteps(g,46,.7) : g;
  }
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

function axle(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*i/n;
    return [x,y+r*cos(a),z+r*sin(a)];
  });
}

// Clipped corners, with independent widths, front and rear overhangs at each height.
function shell(p,c,rows,cut=7,caps=true) {
  if(HI) {   // 四隅は丸く曲げ、屋根の肩もプレスした鉄板のように丸める
    const last=rows.length-1, [y0,w0,a0,b0]=rows[last-1], [y1,w1,a1,b1]=rows[last], roof=y1>y0 && w1<w0 && caps!=='start';
    if(roof) {
      rows=[...rows.slice(0,last)]; const base=typeof c==='function' ? null : Array.isArray(c) ? c : Array(last).fill(c);
      for(let i=1;i<=5;i++) { const u=i/5*Math.PI/2, s=Math.sin(u), q=Math.cos(u); rows.push([y0+(y1-y0)*s,w1+(w0-w1)*q,a1+(a0-a1)*q,b1+(b0-b1)*q]); }
      if(base) c=[...base,...Array(4).fill(base[last-1])];
    }
    const N=6, bend=(u,v,k)=>Array.from({length:N+1},(_,i)=>{ const t=i/N, s=1-t; return u.map((e,j)=>s*s*e+2*s*t*k[j]+t*t*v[j]); });
    p.loft(c,rows.map(([y,w,a,b])=>[
      ...bend([w-cut,y,b],[w,y,b-cut],[w,y,b]), ...bend([w,y,a+cut],[w-cut,y,a],[w,y,a]),
      ...bend([cut-w,y,a],[-w,y,a+cut],[-w,y,a]), ...bend([-w,y,b-cut],[cut-w,y,b],[-w,y,b])
    ]),caps); return;
  }
  p.loft(c,rows.map(([y,w,a,b])=>[
    [w-cut,y,b],[w,y,b-cut],[w,y,a+cut],[w-cut,y,a],
    [cut-w,y,a],[-w,y,a+cut],[-w,y,b-cut],[cut-w,y,b]
  ]),caps);
}

const makers={
  oxcart:cart, horsecart:cart, carriage:cart, steamtruck:road, car:road, truck:road, bus:road, hovercar:hover,
  canoe:boat, fishingboat:boat, galley:boat, sailship:boat, steamship:boat, cargoship:boat, yacht:boat,
  bird:bird, eagle:bird, balloon:balloon, airship:airship, biplane:biplane, airliner:plane,
  helicopter:helicopter, drone:drone, shuttle:plane
};

function* steps(make,id,v) {
  const joints=[];
  function part(name,x=0,y=0,z=0,parent='root',material=cloth) {
    const shape=new Part();
    joints.push({name,x,y,z,parent,material,shape});
    return shape;
  }
  const animate=make(part,id,v);
  yield;
  if(HI) dress(id,name=>joints.find(j=>j.name===name).shape,id==='bird' ? [white,0x71a9cd,0xd88354,0x8293ac][v] : id==='eagle' ? fur[v] : paint[v]);
  const done=[], grid=id==='bird'||id==='eagle' ? 2 : makers[id]===cart ? 4 : GRID;
  for(const {shape,...joint} of joints) { yield; shape.grid=grid; done.push({...joint,geo:yield* shape.finish()}); }
  return {animate,joints:done};
}
const build=(...a)=>{ const g=steps(...a); for(;;) { const r=g.next(); if(r.done) return r.value; } };

/** 先に作っておく（life2.js の warm2 と同じ） */
export function* warm3(id,v) {
  const key=id+v; if(!Object.hasOwn(makers,id)) return;
  if(HI && makers[id]===cart) yield* warm2(id==='oxcart'?'cow':'horse',v);
  if(!cache.has(key)) { const r=yield* steps(makers[id],id,v); if(!cache.has(key)) cache.set(key,r); }
}

export function createActor3(id) {
  if(typeof id!=='string'||!Object.hasOwn(makers,id)) return null;
  const v=pick(cache,id,4), key=id+v;
  if(!cache.has(key)) cache.set(key,build(makers[id],id,v));
  const {joints,animate}=cache.get(key);
  const group=new THREE.Group(), root=new THREE.Group(), rig={root};
  root.scale.setScalar(id==='eagle' ? .002:.001);
  group.add(root);
  for(const {name,x,y,z,parent,material,geo} of joints) {
    const node=new THREE.Mesh(geo,material);
    node.castShadow=true;
    node.name=name;
    node.position.set(x,y,z);
    rig[parent].add(node);
    rig[name]=node;
  }
  if(HI && makers[id]===cart) {   // 引くのは、単独で歩く牛・馬と同じもの。馬具だけを上に着せる
    const beast=createActor2(id==='oxcart'?'cow':'horse');
    beast.scale.setScalar(1000);
    beast.position.z=94;
    root.add(beast);
    for(const name of ['back','head']) { const to=beast.getObjectByName(name), gear=rig[name]; gear.position.set(0,0,0); to.add(gear); }
    rig.beast=beast.userData;
    group.userData.pace={set(v,dt) { rig.beast.pace.set(v,dt); rig.v=v*1000; }};   // 馬の脚も車輪も、実際に進む速さで回す
  }
  group.userData.animate=(t,moving)=>animate(rig,t,moving);
  return group;
}

// Harness teams use the horse and cattle sections from life2. Hoof, hock and
// thigh share one pivot here to leave room for the running gear of the coach.
function harness(part,ox) {
  const b=part('back',0,0,0), h=part('head',0,0,0,'back');
  b.hard=h.hard=true;
  const loop=(p,c,z,y,w,d,r,lean=0,n=30)=>rope(p,c,Array.from({length:n+1},(_,i)=>{ const a=i/n*tau; return [w*sin(a),y+d*cos(a),z+lean*cos(a)]; }),r,8);
  const strap=0x4a2f24, dark=0x33211c;
  if(ox) {
    // 首にのせる木のくびきと、首の下を回る曲げ木
    rope(b,wood,[[-56.4,37,42],[-56,37,42],[-52,37,42],[-30,42.5,42],[0,39.5,42],[30,42.5,42],[52,37,42],[56,37,42],[56.4,37,42]],t=>t<.004||t>.996?.3:7.5,14);
    for(const s of sides) { rope(b,honey,Array.from({length:13},(_,i)=>{ const u=i/12*PI; return [s*(24+22*sin(u*.5)*cos(u*.5)*2-24*(1-cos(u))*.5),45-104*(1-cos(u))*.5,46+3*sin(u)]; }),2.6,8); rope(b,bone,[-3,-1,1,3].map(k=>[s*41+k*.6,47,42+k]),1.5,6); loop(b,bone,42,0,.1,.1,.1); }
    loop(h,strap,58,13,21.6,25.4,1.8);
    for(const s of sides) { rope(h,strap,[[s*21.4,16,58],[s*26,22,42],[s*23,34,26]],1.8,7); rope(h,bronze,Array.from({length:13},(_,i)=>[s*22.8,13+4*cos(i/12*tau),58+4*sin(i/12*tau)]),1,6); }
  } else {
    // 厚く詰めた首輪と木の枠、背帯・腹帯・引き革
    rope(b,(i,j)=>shade(strap,.9+.16*(j%2)),Array.from({length:33},(_,i)=>{ const a=i/32*tau; return [(31+2*cos(a))*sin(a),4+42*cos(a),46+13*cos(a)]; }),6.2,12);
    loop(b,gold,49.5,4,30,41,1.7,13,36);
    for(const s of sides) for(const k of [0,1]) { rope(b,gold,[[s*(9+k*3),45.5,61],[s*(10+k*3),51,63],[s*(11+k*3),54,64]],1.4,6); }
    loop(b,dark,-2,0,36,40,2.4); loop(b,strap,4,0,36.2,40.2,2.4);
    for(const s of sides) {
      rope(b,strap,[[s*34,4,50],[s*40,3,28],[s*40,1,0],[s*41,-2,-34],[s*42,-8,-62]],2.5,8);
      rope(b,strap,[[s*9,37,2],[s*13,36,-28],[s*20,28,-52],[s*24,10,-66]],1.9,7);
      for(const z of [28,0]) rope(b,bronze,Array.from({length:13},(_,i)=>[s*42.6,3+4*cos(i/12*tau),z+4*sin(i/12*tau)]),1.1,6);
      rope(h,strap,[[s*14.4,29,58],[s*18,38,45],[s*18.6,48,33]],1.6,7);
      box(h,dark,s*19.4,47,41,2,11,10);
      rope(h,bronze,Array.from({length:13},(_,i)=>[s*14.8,27+3.4*cos(i/12*tau),60+3.4*sin(i/12*tau)]),1,6);
      rope(h,strap,[[s*15,27,60],[s*26,26,34],[s*26,24,8],[s*20,30,-20]],1.1,6);
    }
    loop(h,strap,59,27.6,14.4,15.2,1.7,-3); loop(h,strap,33,40.5,19.3,21.4,1.6,-2);
  }
  b.hard=h.hard=false;
}
const box=(p,...a)=>{ p.box(...a); p.hard=true; };

function team(part0,ox,v) {
  if(HI) return harness(part0,ox);
  const part=(...a)=>{ const q=part0(...a); q.soft=true; return q; };
  const c=ox?[white,0xd39258,0xb27347,0xe0bc82][v]:fur[v];
  const patch=[leather,oak,white,0x48302b][v];
  const b=part('back',0,94,94), h=part('head',0,0,45,'back');
  const tail=part('tail',0,14,-65,'back');
  if(ox) {
    if(HI) hide(b,0,0,[[-79,23,29,2],[-52,40,42,1],[-21,41,42,-3],[18,42,45,-4],[49,40,41],[71,23,29]],cowSpots(c,patch));
    else b.barrel((k,i)=>(k===1&&i>=4)||(k===3&&i<3)||(k===2&&i===1)?patch:c,0,0,6,
      [[-79,23,29,2],[-52,40,42,1],[-21,41,42,-3],[18,42,45,-4],[49,40,41],[71,23,29]]);
    h.profile(c,0,0,6,[[-19,22,21],[16,30,27,14],[26,18,21,30]],false);
    h.barrel([patch,c,c,0xd89380],0,16,6,[[19,16,18],[40,26,28],[61,20,24,-4],[77,18,17,-13],[89,15,11,-14]],'end');
    for(const s of sides) {
      h.beam(bone,[s*15,34,39],[s*42,45,32],9,5,5,false);
      h.beam(bone,[s*42,45,32],[s*48,64,37],5,0,5,false);
      h.beam(patch,[s*18,30,36],[s*41,23,27],10,3,4);
      h.patch(oak,s*8,3,89.3,4,5);
    }
    tail.profile([ink,ink,c],0,0,4,[[-86,0,0,-24],[-74,9,9,-23],[-57,4,5,-19],[4,5]]);
    b.beam(wood,[-50,37,39],[50,37,39],9,9,5);
  } else {
    if(HI) hide(b,0,0,[[-66,20,25,5],[-55,31,32,4],[-20,31,32],[12,32,36,-4],[45,32,34],[66,17,23,6]],(a,z,i,k)=>shade(c,(.97+.04*Math.sin(i*1.3+.8*Math.sin(k*.7)))*(1+.08*Math.cos(a))));
    else b.barrel(c,0,0,6,[[-72,10,16,5],[-55,31,32,4],[-20,31,32],[12,32,36,-4],[45,32,34],[66,17,23,6]]);
    h.profile(c,0,0,6,[[-16,23,24],[18,25,27,7],[47,15,19,28]],false);
    h.profile(ink,0,-20,5,[[9,11,13],[39,10,13,18],[55,8,14,42]]);
    h.barrel([c,c,c,leather,ink],0,40,6,[[14,12,13],[32,19,21],[48,16,18,-5],
      [66,11,13,-17],[77,13,12,-23],[86,8,8,-23]],'end');
    h.beam(white,[0,54,44],[0,31,74],4,2,3,false);
    for(const s of sides) h.beam(c,[s*10,53,29],[s*15,74,16],7,0,5,false);
    tail.profile(ink,0,0,5,[[-81,0,0,-34],[-54,12,12,-28],[-23,14,16,-20],[4,8]]);
    b.barrel(leather,0,-2,8,[[6,35,39],[17,36,39]],false);
  }
  for(const s of sides) {
    const x=ox?21:15, y=ox?20:43, z=ox?58:47;
    h.beam(ink,[s*(x-5),y,z-3],[s*(x+2),y,z],5,0,5,false);
    h.beam(leather,[s*x,y+8,z-12],[s*(x-2),y-24,z+15],3,3,3,false);
    b.beam(leather,[s*43,2,34],[s*(ox?43:15),ox?38:34,ox?39:11],5,5,4,false);
    b.beam(bronze,[s*38,4,34],[s*49,4,34],7,6,4,'end');
  }
  for(let i=0;i<4;i++) {
    const front=i<2, r=ox?9:7, w=front?1.5*r:1.8*r;
    const leg=part('leg'+i,(i%2?1:-1)*(ox?22:17),94,94+(front?45:-45));
    leg.profile([ink,c,c,c],0,0,4,[[-94,r*1.55,1.8*r,6],[-85,r*1.3,r*1.4,3],
      [-47,r*1.2,r*1.4,front?1:-8],[-23,w,2*r,front?0:6],[9,w,2*r]],'start');
  }
}

function step(leg,phase,stride,moving) {
  const a=moving?-stride*sin(phase):0, lift=moving?Math.max(0,cos(phase)):0;
  leg.rotation.x=a;
  leg.position.y=94*cos(a)+(a>0?16:-4)*sin(a)+11*lift;
}

// 御者：腰が原点。牛車は麦わら帽、荷馬車は布の帽子、馬車は山高帽と長い上着
function driver(part,id,v,p) {
  const coach=id==='carriage', ox=id==='oxcart', Y=coach?93:117, Z=coach?74:67, coat=coach?0x2b2d3a:ox?0xb7a27a:[0x5f7d4e,0x7a4a3a,0x4e6580,0x8a6a3c][v], pants=coach?0x3a3634:0x4b4a55, skin=skins[(v+1)%4];
  if(!coach) { p.box(honey,0,109,64,104,5,24); for(const s of sides) p.box(oak,s*40,103,64,7,8,20); p.box(oak,0,70,82,84,4,22); }
  const b=part('driver',0,Y,Z,'wagon'), h=part('dhead',0,50,3,'driver'), k=.82; b.lean=h.lean=true;
  b.profile([pants,coat,coat,coat],0,0,7,[[-8,16,13],[4,16,13],[18,16,12.6,1],[42,22.5,14,2],[51,10,9,2]]);
  for(const s of sides) {
    const q=new Part(), n0=b.positions.length/3, at=(...a)=>a.map(e=>e/k); bentLeg(q,pants,at(s*8,-1,3),at(s*14.5,1,25),at(s*17,coach?-24:-33,23),false,0);
    b.positions.push(...q.positions.map(e=>e*k)); b.colors.push(...q.colors); (b.kinds||=[]).push(...q.kinds.map(([i,j,t])=>[i+n0,j+n0,t]));
  }
  const h0=b.hard; b.hard=h.hard=true;
  const ring=(P,c,y,w,d,r,z=0,m=33)=>rope(P,c,Array.from({length:m+1},(_,i)=>{ const a=i/m*tau; return [w*sin(a),y,z+d*cos(a)]; }),r,8);
  ring(b,leather,8,16.2,13,2,.4); rope(b,shade(coat,.7),[[0,10,14.2],[0,18,14],[0,30,15.4],[0,42,16.6]],.5,5); for(const y of [15,24,33,41]) orb(b,coach?gold:bone,0,y,14.4+(y-15)*.08,1.4,1.4,.8,10,5);
  ring(b,coach?white:shade(coat,.8),50.5,9.4,9.2,2.2,2);
  if(coach) for(const s of sides) rope(b,shade(coat,1.6),[[s*8,49,10],[s*7,38,15.6],[s*2,27,15.2]],t=>2.6-1.8*t,8);
  for(const s of sides) {   // 肩からひじ、手綱を持つ手まで
    const A=[s*17,42,2], E=[s*25,coach?22:19,9], G=[s*8,coach?35:17,33], mix=(a,c,t)=>a.map((e,i)=>e+(c[i]-e)*t), M=mix(A,E,.75), N=mix(E,G,.3);
    const P=[...[0,.2,.45,.75].map(t=>mix(A,E,t)),...[.25,.5,.75].map(t=>mix(mix(M,E,t),mix(E,N,t),t)),N,mix(E,G,.55),mix(E,G,.8)];
    orb(b,coat,...A,8.9,8.6,8.9,18,10); rope(b,coat,P,t=>8.8-2.8*t,16); rope(b,shade(coat,.75),[.79,.8,.86,.87].map(t=>mix(E,G,t)),6.5,16);
    const H=new Part(); H.hard=true; figHand(H,skin,s); b.positions.push(...H.positions.map((e,i)=>e+G[i%3])); b.colors.push(...H.colors);
    // 手綱：首輪（くびき）の環を通って、少したるむ
    const T=[s*11,(ox?136:148)-Y,(ox?221:243)-Z]; rope(b,0x3a2620,Array.from({length:15},(_,i)=>{ const t=i/14; return G.map((e,j)=>e+(T[j]-e)*t-(j===1?(coach?3:10)*t*(1-t):0)); }),.9,6); rope(b,0x3a2620,[[G[0],12,33],[G[0]-s*2,4,33],[0,-1,31]],.9,6);
  }
  figHead(h,skin,oak); figHair(h,[leather,oak,0x2a211d,0x8a5a36][v],{hat:true,seed:v});
  if(coach) {   // 山高帽
    h.profile(k=>k===2||k===3?0x7a2a35:0x1d1e27,0,0,32,[[17,18,20],[18.6,18.2,20.2],[19,13.6,14.8],[21.6,13.4,14.6],[23,13.3,14.5],[36,14,15.2],[37.4,13,14.2],[37.6,.1,.1]],'end'); ring(h,0x2f3140,18,18.2,20.2,1);
  } else if(ox) {
    h.profile(k=>shade(honey,.92+.1*(k%2)),0,.5,32,[[16.6,25,26],[17.6,26,27],[18.8,25,26],[19.4,16.4,17.2],[25,15.2,16],[30,12.6,13.4],[32.4,7,7.6],[33,.1,.1]],'end'); for(const [y,w,d] of [[18.4,25.8,26.8],[19,21,22],[21,16.4,17.2],[23,16,16.8],[27.6,14.2,15]]) ring(h,y===21||y===23?0x7a5a34:shade(honey,.8),y,w,d,y===21||y===23?1.2:.5,.5);
  } else {
    h.profile(shade(coat,.72),0,-.5,30,[[16,13.8,15.2],[18.6,15.4,17],[22,15.4,17],[26,11.4,12.6],[27.6,5,5.6],[28,.1,.1]],'end'); ring(h,shade(coat,.55),17,14.6,16,1.2,-.5); const V=e=>Array.from({length:13},(_,i)=>{ const a=-1+i/6; return [14.4*sin(a),17-2.4*e,-.5+cos(a)*(15.6+9*e)]; }), a=V(0), c=V(1); for(let i=0;i<12;i++) { const q=[c[i],c[i+1],a[i+1],a[i]]; h.face(shade(coat,.6),...q); } rope(h,shade(coat,.5),c,.8,6);
  }
  b.hard=h0; h.hard=false;
}

function wagonAxle(part,name,z,r) {
  const p=part(name,0,r,z);
  p.beam(oak,[-72,0,0],[72,0,0],6,6,4,false);
  for(const s of sides) {
    const rim=(x,f)=>axle(s*x,0,0,r*f,HI?36:10);
    p.loft([ink,honey],[rim(59,1),rim(71,1),rim(71,.82)],false);
    for(let i=0;i<6;i++) {
      const a=i*PI/3;
      const spoke=(d,w)=>[s*66,d*cos(a)-w*sin(a),d*sin(a)+w*cos(a)];
      p.face(wood,spoke(0,-3),spoke(r*.85,-2),spoke(r*.85,2),spoke(0,3));
    }
    p.beam(bronze,[s*60,0,0],[s*80,0,0],11,7,HI?16:4,'end');
  }
  if(HI) cartWheel(p,r);
}

function cart(part,id,v) {
  const ox=id==='oxcart', coach=id==='carriage', c=paint[v];
  team(part,ox,v);
  const p=part('wagon',0,0,-85);
  p.box(oak,0,57,0,109,15,146);
  for(const s of sides) p.beam(wood,[s*44,57,48],[s*44,99,218],8,5,3,false);
  if(coach) {
    const lacquer=[0x942c38,navy,0x25715c,0x71377c][v];
    shell(p,[lacquer,gold,glass,bronze,ink],[[61,41,-55,52],[104,53,-70,65],[110,53,-70,65],
      [154,50,-65,60],[161,58,-74,68],[181,39,-57,52]],10,'end');
    for(const s of sides) for(const z of [-50,-4,46])
      p.face(lacquer,[s*54,109,z-4],[s*54,109,z+4],[s*51,156,z*.93+4],[s*51,156,z*.93-4]);
    p.box(leather,0,79,78,74,12,35);
    for(const s of sides) {
      p.beam(iron,[s*34,32,56],[s*34,55,56],7,9,4,false);
      p.beam(bronze,[s*54,101,0],[s*57,101,0],4,4,5,'end');
    }
    wagonAxle(part,'front',-29,33);
  } else {
    for(const s of sides) {
      p.box(wood,s*50,82,0,7,41,141,0,0,-s*.14);
      p.box(honey,s*53,103,0,9,6,144);
      for(const z of [-57,54]) p.box(oak,s*55,84,z,6,54,10,0,0,-s*.14);
    }
    p.box(wood,0,80,-66,98,41,8);
    if(ox) {
      for(const z of [-31,25]) shell(p,[0xc98832,0xeab342,HI?0xe2b04c:bone],[[66,43,z-26,z+26],
        [106,47,z-27,z+27],[126,41,z-25,z+25],[132,31,z-20,z+20]],8,'end');
      for(const s of sides) p.box(oak,23*s,131,-3,5,5,100);
    } else {
      p.profile([c,c,bone],-19,19,7,[[63,23],[96,32],[130,24],[138,9]],'end');
      p.profile([wood,bronze,wood,bronze,wood],19,-23,7,[[63,23],[81,27],[87,28],[114,28],[120,27],[131,23]],'end');
    }
  }
  driver(part,id,v,p);
  wagonAxle(part,'wheels',coach?-119:-85,48);
  const speed=ox?500:coach?840:750;
  return (r,t,moving)=>{
    if(r.beast) r.beast.animate(r.v?t:t*(ox?1.41:.95),moving);
    else {
    const phase=t*11, swing=moving?sin(phase):0, rear=phase+(ox?PI/2:PI), stride=ox ? .31:.42;
    step(r.leg0,phase,stride,moving);
    step(r.leg1,phase+PI,stride,moving);
    step(r.leg2,rear,stride,moving);
    step(r.leg3,rear+PI,stride,moving);
    r.back.position.y=94+sin(2.8*t)-3*swing*swing;
    r.head.rotation.set(moving ? .08*cos(2*phase):.32*(1-cos(2*t)),moving ? .04*swing:.22*sin(t*2),0);
    r.tail.rotation.y=.32*sin(5*t);
    }
    r.wagon.rotation.x=moving ? .018*sin(14*t):0;
    if(r.driver) { r.driver.rotation.x=moving ? .02*sin(14*t+1.1):.012*sin(1.7*t); r.dhead.rotation.set(.03*sin(1.3*t),.42*sin(.61*t)*cos(.37*t),0); }
    roll(r.wheels,t,(r.v??speed)/48,moving); if(coach) roll(r.front,t,(r.v??speed)/33,moving);
  };
}

// The sill stops at each wheel well. A rolled lip follows the tyre with
// clearance for suspension travel, folding in towards the narrower chassis.
function runningGear(part,b,z,w,r,c,name) {
  const p=part(name,0,r,z,'root',metal);
  p.beam(iron,[-w,0,0],[w,0,0],6,6,4,false);
  for(const s of sides) {
    const ring=(x,k)=>axle(s*(w+x),0,0,r*k,HI?36:10);
    p.loft([ink,coal,steel],[ring(-15,1),ring(7,1),ring(11,.79),ring(11,.55)],'end');
    for(let i=0;i<5;i++) {
      const a=tau*i/5;
      const at=(d,f)=>[s*(w+11.5),r*d*cos(a+f),r*d*sin(a+f)];
      p.face(iron,at(.18,0),at(.52,-.37),at(.52,.15));
    }
    const M=HI?18:6, arch=(i,d,x)=>[s*x,r+d*sin(i*PI/M),z+d*cos(i*PI/M)];
    for(let i=0;i<M;i++) {
      const a=arch(i,r+5,w+5), d=arch(i+1,r+5,w+5);
      b.face(c,a,d,arch(i+1,r+10,w+3),arch(i,r+10,w+3));
      b.face(iron,a,d,arch(i+1,r+5,w-13),arch(i,r+5,w-13));
      if(HI) {   // 泥よけと車体の間の三角のすき間をふさぐ
        const e=arch(i,r+5,w), f=arch(i+1,r+5,w), Y=2*r+9; b.face(c,e,f,[s*w,Y,f[2]],[s*w,Y,e[2]]); b.face(c,e,f,d,a);
      }
    }
    if(HI) for(const f of sides) { const q=[[s*(w-.3),r-1,z+f*(r+4)],[s*(w-.3),r-1,z+f*(r+13)],[s*(w-.3),2*r+9,z+f*(r+13)],[s*(w-.3),2*r+9,z+f*(r+4)]]; b.face(c,...q); }
  }
  if(HI) tyre(p,w,r);
}

// 屋根の柱は面に沿った帯、ワイパーはフロントガラスの下端に寝かせる
function carCabin(b,c) {
  const h0=b.hard; b.hard=true;
  const slab=(k,q,n,w)=>{ const o=q.map(p=>p.map((v,i)=>v+n[i]*w)); b.face(k,...o); b.face(k,...o.slice().reverse()); for(let i=0;i<q.length;i++) { const j=(i+1)%q.length; b.face(shade(k,.8),q[i],q[j],o[j],o[i]); b.face(shade(k,.8),o[i],o[j],q[j],q[i]); } };
  const lerp3=(a,d,t)=>a.map((v,i)=>v+(d[i]-v)*t);
  for(const s of sides) {
    const lo=z=>[s*55,70,z], hi=z=>[s*47,108.5,z], n=[s*.98,.2,0];
    slab(c,[lo(72),lo(64),hi(17),hi(23)],n,1.2); slab(c,[lo(-96),lo(-84),hi(-48),hi(-56)],n,1.2); slab(c,[lo(-12),lo(-4),hi(-14),hi(-20)],n,1.2);
    slab(c,[lo(-96),lo(72),lerp3(lo(72),hi(23),.07),lerp3(lo(-96),hi(-56),.07)],n,1.1); slab(c,[hi(-56),hi(23),lerp3(hi(23),lo(72),.08),lerp3(hi(-56),lo(-96),.08)],n,1.1);
    // 前と後ろの角を丸く包む柱
    rope(b,c,[[s*50.5,69,77],[s*43,109,28.5]],3.4,10); rope(b,c,[[s*50.5,69,-101],[s*43,109,-61.5]],3.4,10);
    const g=(x,t)=>[x,70+38*t,80-49*t+.9]; // フロントガラスの面
    const arm=[g(s*30-9,-.01),g(s*30+2,.09),g(s*30+16,.13)]; rope(b,0x20242c,arm.map((q,i)=>[q[0],q[1]+1.2,q[2]+1.6-i*.3]),(u)=>1.3-.6*u,6);
    rope(b,0x0f1116,[g(s*30-10,.115),g(s*30+20,.145)].map(q=>[q[0],q[1]+.7,q[2]+.9]),.9,5); rope(b,0x2b303a,[[s*30-9,70,82],[s*30-9,73,81]],2.2,10);
  }
  for(const [y,z,w] of [[70.5,80.6,47],[107.5,32.4,40]]) rope(b,0x15181f,[[-w,y,z],[0,y,z+.4],[w,y,z]],1.1,6);
  // 窓の奥の人影
  for(const s of sides) {
    rider(b,(u,t,o)=>[s*22+u,71+t*.61,79.2-t*.79+.7+o],{r:6.6,y:23});
    for(const [z,h] of [[16,19],[-42,17]]) rider(b,(u,t,o)=>[s*(55.5-t*.21+o),71+t*.98,z-t*.2+u],{r:5.8,y:h,turn:1});
  }
  b.hard=h0;
}

function road(part,id,v) {
  const car=id==='car', steam=id==='steamtruck', bus=id==='bus', c=paint[v];
  const b=part('chassis',0,0,0,'root',metal);
  const r=car?27:34, w=car?57:66, l=car?130:bus?202:168, base=car?81:bus?139:111;
  runningGear(part,b,base,w,r,c,'front');
  runningGear(part,b,-base,w,r,c,'back');
  // Narrow frame between the tyres and flared bodywork above them.
  shell(b,[iron,c],[[r-9,w-19,5-l,l-6],[r+15,w-17,2-l,l-2],[2*r+3,w-16,3-l,l-3]],8,false);
  const sill=base-r-6;
  shell(b,[iron,c],[[r-8,w-6,-sill,sill],[r,w,-sill,sill],[2*r+8,w,-sill,sill]],5,false);
  for(const s of sides) {
    b.box(steam?iron:steel,0,r+5,s*(l-2),2*w-4,11,12);
    for(const f of sides) {
      const start=base+r+6;
      b.face(c,[f*w,r,s*start],[f*w,r,s*(l-3)],[f*w,2*r+5,s*(l-3)],[f*w,2*r+5,s*start]);
      if(HI) { const X=f*(car?35:bus?44:46), Y=car?59:bus?67:66, h0=b.hard, R=car?10:11; b.hard=true;   // 灯りのまわりの、丸いくぼみの枠
        rope(b,shade(c,.62),Array.from({length:29},(_,i)=>[X+R*cos(i/28*tau),Y+R*sin(i/28*tau),s*(l+(bus?1:0))]),2.6,8); b.hard=h0;
        if(steam) { const L=[[l-2,R-.6],[l+1.4,R*.8],[l+3.2,R*.46],[l+4,.6]].map(([z,q])=>[s*z,q]); b.barrel(s>0?bone:red,X,Y,20,s>0?L:L.reverse()); }
      } else b.box(s>0?bone:red,f*(w-22),r+(car?32:26),s*(l-1),24,12,7);
    }
  }
  b.patch(ink,0,r+23,l+1,40,15);
  for(const s of sides) b.patch(c,0,r+21,s*(l-2),2*w-1,29);
  if(car) {
    shell(b,c,[[56,58,-128,128],[66,61,-126,125],[73,56,-115,95]],12,'end');
    shell(b,[glass,c,c],[[70,55,-104,80],[108,47,-64,31],[114,45,-60,27],[118,35,-49,17]],8,'end');
    if(HI) carCabin(b,c);
    for(const s of sides) {
      for(const [a,d] of [[-95,-55],[-13,-12],[71,23]])
        if(!HI) b.beam(c,[s*55,70,a],[s*47,109,d],5,4,4,false);
      b.box(silver,s*58,77,45,16,8,15);
      b.box(steel,s*57,72,-29,4,3,13);
    }
  } else if(bus) {
    shell(b,[c,white,glass,c,white],[[71,66,-200,200],[82,68,-200,200],[103,67,-199,199],
      [154,66,-197,194],[168,68,-199,196],[174,53,-190,187]],10,'end');
    for(const s of sides) {
      for(let i=-3;i<=3;i++)
        b.face(white,[s*68,102,i*52-3],[s*68,102,i*52+3],[s*67,155,i*52+3],[s*67,155,i*52-3]);
      b.box(iron,s*67,117,130,3,84,5);
      b.box(iron,s*67,117,182,3,84,5);
    }
    if(HI) {
      for(const s of sides) for(let i=-3;i<3;i++) if((i*7+(s>0?3:0)+v*5)%4!==0) rider(b,(u,t,o)=>[s*(67.45-t*.02+o),103.5+t,i*52+26+(i%2?5:-4)+u],{r:6.6,y:17+3*((i+9+v)%3),turn:1});
      rider(b,(u,t,o)=>[-30+u,105.5+t,199.4-t*.1+o],{r:7,y:20});
    }
    b.box(ink,0,148,196,89,17,6);
    b.patch(gold,0,148,200,53,6);
    shell(b,steel,[[173,43,-117,5],[183,38,-108,-5]],8,'end');
    for(let i=0;i<5;i++) b.box(iron,0,183,-95+9*i,51,2,4);
  } else if(steam) {
    b.box(iron,0,72,54,130,9,212);
    b.barrel([iron,bronze,iron,bronze,coal,ink],0,102,9,
      [[-60,51],[-5,51],[4,51],[97,51],[106,51],[133,50],[142,40]],'end');
    b.profile(HI?[ink,iron,bronze,ink,iron,ink,ink,ink]:[ink,iron,bronze,ink],0,86,7,[[140,21],[159,15],[190,22],[199,24],[206,24],...(HI?[[206,20],[198,17],[170,12],[165,.1]]:[])],'end');
    b.profile(bronze,0,18,6,[[146,16],[167,16],[175,8]],'end');
    shell(b,[c,honey],[[70,65,-165,-49],[129,66,-165,-49],[136,68,-165,-49]],7,'end');
    for(const s of sides) {
      if(HI) {   // 挽き物の柱と、支えの付いた丸い手すり
        const h0=b.hard; b.hard=true;
        for(const z of [-153,-57]) { const S=[[131,8],[137,8],[139,5.4],[142,6.6],[145,4.4],[166,5.2],[186,4.2],[188,6],[191,4.6],[190,7],[193,7]]; rope(b,(i)=>i===2||i===3||i===7||i===8?bronze:oak,S.map(([y])=>[s*56,y,z]),t=>S[Math.round(t*(S.length-1))][1],18); }
        rope(b,bronze,[[s*44,108,-53],[s*52,108,-50],[s*55,108,-44],[s*55,108,30],[s*55,108,108],[s*52,108,114],[s*42,108,118]],2.6,12);
        for(const z of [-30,20,70,104]) { rope(b,gold,[[s*48,106,z],[s*55,108,z]],1.8,8); rope(b,gold,[[s*55,108,z-2.4],[s*55,108,z+2.4]],3.7,12); }
        b.hard=h0;
      } else {
      for(const z of [-153,-57]) b.beam(oak,[s*56,133,z],[s*56,195,z],7,7,4,false);
      b.beam(bronze,[s*51,108,-53],[s*51,108,117],4,4,4);
      }
    }
    if(HI) {   // 弓なりの屋根：板の継ぎ目・縁の金帯・通気口・鋲
      const h0=b.hard; b.hard=true; const N=18, y=u=>191+19*Math.cos(u*PI/2)**.8, X=u=>74*u, zs=[-169,-137,-104,-71,-37];
      for(let i=-N;i<N;i++) { const u=i/N, w=(i+1)/N; for(let k=0;k<4;k++) { b.face(shade(c,k%2?.95:1.03),[X(u),y(u),zs[k]],[X(u),y(u),zs[k+1]],[X(w),y(w),zs[k+1]],[X(w),y(w),zs[k]]); b.face(shade(c,.6),[X(w),y(w)-3,zs[k]],[X(w),y(w)-3,zs[k+1]],[X(u),y(u)-3,zs[k+1]],[X(u),y(u)-3,zs[k]]); }
        for(const [z,f] of [[-169,-1],[-37,1]]) { const q=[[X(u),190,z],[X(w),190,z],[X(w),y(w),z],[X(u),y(u),z]]; b.face(shade(c,.85),...(f>0?q:q.reverse())); } }
      const arc=z=>Array.from({length:25},(_,i)=>{ const u=-1+i/12; return [X(u),y(u)+.4,z]; });
      for(const z of zs) rope(b,z===-169||z===-37?gold:shade(c,.7),arc(z),z===-169||z===-37?2:.9,6);
      for(const s of sides) { rope(b,gold,[[s*74,191,-169],[s*74,191,-103],[s*74,191,-37]],2,6); for(let i=0;i<9;i++) b.box(bronze,s*74,187.4,-162+i*14.6,2.4,2.4,2.4); }
      b.hard=h0; b.box(shade(c,.8),0,213,-104,34,7,46); b.box(bronze,0,217.4,-104,38,2.6,50);
    } else shell(b,c,[[191,72,-167,-39],[206,56,-158,-48]],7);
  } else {
    shell(b,[c,glass,c],[[70,66,57,166],[112,66,58,165],[155,63,61,154],[167,60,63,151]],9,'end');
    if(HI) for(const s of sides) { if(s<0||v%2) rider(b,(u,t,o)=>[s*29+u,114+t*.97,165-t*.25+o],{r:7.4,y:20}); rider(b,(u,t,o)=>[s*(66.4-t*.07+o),114+t,121+u],{r:7,y:20,turn:1}); }
    for(const s of sides) {
      if(HI) { const h0=b.hard; b.hard=true; rope(b,c,[[s*61,111,162],[s*60,134,156.6],[s*58,157,150.6]],3.6,10); b.hard=h0; } else b.beam(c,[s*65,110,154],[s*63,157,143],6,5,4,false);
      b.box(iron,s*72,126,143,8,24,13);
      b.box(steel,s*32,124,-166,5,105,5);
    }
    shell(b,[silver,c,white,silver],[[69,67,-165,52],[94,70,-165,52],[116,70,-165,52],
      [174,70,-165,52],[182,64,-161,48]],5);
    for(let i=0;i<4;i++) b.box(iron,0,83+i*7,166,69,4,3);
  }
  const rate=(car?1150:bus?840:steam?650:900)/r;
  return (p,t,moving)=>{
    roll(p.front,t,rate,moving); roll(p.back,t,rate,moving);
    p.chassis.position.y=(moving?1.45:.45)*sin((moving?18:9)*t);
    p.chassis.rotation.z=moving ? .012*cos(8*t):0;
  };
}

function hover(part,id,v) {
  const p=part('chassis',0,0,0,'root',metal), c=paint[v];
  const S=[[-128,35,11],[-91,61,23],[-37,67,31],[64,55,24],[119,42,14],[132,22,6]], G=[[-91,33,5],[-49,46,32],[-23,46,38],[30,44,34],[88,29,7]];
  if(HI) {   // なめらかな胴と風防。二つが交わる線にゴムのふち
    const at=(L,z)=>glide(L,z).slice(1); p.sleek=true;
    const tube=(L,y,col,n)=>{ const Z=[]; for(let i=1;i<L.length;i++) for(let k=0;k<6;k++) Z.push(L[i-1][0]+(L[i][0]-L[i-1][0])*k/6); Z.push(L.at(-1)[0]);
      p.loft((k,i)=>col((Z[k]+Z[k+1])/2,(i+1)/n*tau),Z.map(z=>{ const [w,h]=at(L,z); return bore(0,y,z,1,n).map(([u,v])=>[u*w,y+(v-y)*h,z]); })); };
    tube(S,64,(z,a)=>Math.sin(a)<-.12?(z<-91?iron:ink):c,56); tube(G,75,(z)=>z<-62?iron:z<30?0x3c6f8c:glass,56);
    const h0=p.hard; p.hard=true; const edge=s=>{ const L=[]; for(let i=0;i<=44;i++) { const z=-88+i*3.9, [wg,hg]=at(G,z), [w,h]=at(S,z), f=a=>(wg*cos(a)/w)**2+((11+hg*sin(a))/h)**2-1; let lo=-.4, hi=PI/2; if(f(hi)<=0) { L.push([0,75+hg,z]); continue; } if(f(lo)>0) continue; for(let k=0;k<22;k++) { const m=(lo+hi)/2; if(f(m)>0) hi=m; else lo=m; } L.push([s*wg*cos(lo),75+hg*sin(lo)+.3,z]); } return L; };
    for(const s of sides) { const L=edge(s).filter(q=>q[0]===0||Math.abs(q[0])>10); if(L.length>3) { rope(p,0x171a21,L,2.1,8); rope(p,silver,L.map(q=>[q[0]+s*2.2,q[1]-.6,q[2]]),.8,6); } }
    p.hard=h0;
  } else {
  p.barrel((k,i)=>i>=5?(k===0?iron:ink):c,0,64,10,S);
  p.barrel([iron,glass,sky,glass],0,75,10,G);
  }
  for(const s of sides) {
    p.barrel((k,i)=>i===0||i===3?cyan:iron,s*55,53,8,
      [[-118,15,14,6],[-60,20,18],[76,14,12,-4],[112,0,0,4]]);
    p.barrel([cyan,iron,steel],s*48,62,8,[[-142,12],[-135,16],[-121,21],[-97,19]]);
    p.beam(silver,[s*45,82,-49],[s*45,85,31],3,2,4);
    if(HI) rope(p,white,[[s*8,66.6,131.6],[s*17,66.4,131.4],[s*25,66,128.4],[s*32,65.6,124.6],[s*38,65.2,120]],t=>2.6-1.2*t,10);
    else p.beam(white,[s*11,66,132],[s*38,68,121],4,4,5);
    p.beam(iron,[s*30,49,61],[s*54,50,64],9,9,5);
  }
  return (r,t,moving)=>{
    r.chassis.position.y=7*sin(3.5*t);
    r.chassis.rotation.set(moving ? .06:.02*sin(t),0,.04*cos(2*t));
  };
}

// Watercraft. Each station describes half a frame, from keel to inboard rail.
// The forefoot recedes below the stem and the sheer rises at both ends.
/** 船尾の仕上げ：横板の継ぎ目、縁どり、舵と金具、銘板 */
function stern(p,l,w,h,c,trim) {
  const top=h*1.19, S=[[-2,0,-.84],[7,.39,-.91],[h*.31+9,.546,-.96],[top-6,.6,-1],[top,.6,-1]];
  const edge=y=>{ let i=1; while(i<S.length-1&&y>S[i][0]) i++; const a=S[i-1], b=S[i], t=(y-a[0])/(b[0]-a[0]); return [w*(a[1]+(b[1]-a[1])*t),l*(a[2]+(b[2]-a[2])*t)]; };
  const mid=y=>-l*(.84+.16*(y+2)/(top+2)), k=h/60, dark=shade(c,.62);
  for(let y=9;y<top-9;y+=8.5) { const [x,z]=edge(y); rope(p,dark,[[-x,y,z-.4],[0,y,mid(y)-.4],[x,y,z-.4]],.7,5); }
  for(const s of sides) rope(p,trim,S.map(([y])=>{ const [x,z]=edge(y); return [s*x,y,z-.6]; }),1.7*k+.5,8);
  rope(p,trim,[[-.6*w,top-1,-l-1],[.6*w,top-1,-l-1]],1.7*k+.5,8);
  const f=[[-6,10],[4,21],[top*.4,19],[top*.72,10],[top*.9,6]], T=2.6*k+.8, wood=shade(oak,1.05);
  for(let i=1;i<f.length;i++) { const [y0,d0]=f[i-1], [y1,d1]=f[i], a=mid(y0)-2, b=mid(y1)-2, D0=a-d0*k-3, D1=b-d1*k-3;
    p.face(wood,[T,y0,a],[T,y1,b],[T*.6,y1,D1],[T*.6,y0,D0]); p.face(wood,[-T*.6,y0,D0],[-T*.6,y1,D1],[-T,y1,b],[-T,y0,a]); p.face(shade(wood,.8),[T*.6,y0,D0],[T*.6,y1,D1],[-T*.6,y1,D1],[-T*.6,y0,D0]); }
  { const [y,d]=f.at(-1), a=mid(y)-2, D=a-d*k-3; p.face(shade(wood,1.2),[T,y,a],[-T,y,a],[-T*.6,y,D],[T*.6,y,D]); }
  for(const y of [top*.14,top*.45,top*.74]) { const z=mid(y); rope(p,iron,[[-T-3,y,z-1],[-T-1,y,z-9*k-2],[T+1,y,z-9*k-2],[T+3,y,z-1]],1.5*k+.3,6); }
  for(const s of sides) { const y=top*.74, [x]=edge(y), a=.2*x+4, b=.82*x, n=top*.09, at=(u,v)=>[s*u,y+v,mid(y+v)+(edge(y+v)[1]-mid(y+v))*u/x-1]; rope(p,trim,[at(a,-n),at(b,-n),at(b,n),at(a,n),at(a,-n)],1.1*k+.3,6); }
}

function hull(p,l,w,h,c,deck,open=false) {
  const stations=[[-1,open ? .05:.60],[-.84,open ? .52:.85],[-.57,.97],[-.19,1],
    [.24,1],[.55,.89],[.78,.61],[.93,.26],[1,.035]];
  const colors=HI&&open ? [shade(oak,.9),c,c,c,honey,oak] : [oak,c,c,bone,honey,oak], frames=[];
  const list=HI ? Array.from({length:37},(_,i)=>{ const f=-1+i/18; let j=1; while(j<stations.length-1&&f>stations[j][0]) j++; const g=q=>stations[Math.max(0,Math.min(stations.length-1,q))], a=g(j-1), d=g(j), u=(f-a[0])/(d[0]-a[0]), m0=(d[1]-g(j-2)[1])/(d[0]-g(j-2)[0]||1)*(d[0]-a[0]), m1=(g(j+1)[1]-a[1])/(g(j+1)[0]-a[0]||1)*(d[0]-a[0]); return [f,Math.max(.03,a[1]*(2*u**3-3*u*u+1)+m0*(u**3-2*u*u+u)+d[1]*(3*u*u-2*u**3)+m1*(u**3-u*u))]; }) : stations;
  for(const s of sides) {
    let prev;
    for(const [f,k] of list) {
      const x=w*k*s, z=l*f, lift=f**4, y=h+lift*h*(open ? .60:.19);
      const frame=[[0,-10+lift*8,z*(1-.16*lift)],[x*.65,-4+lift*11,z*(1-.09*lift)],
        [x*.91,h*.31+lift*9,z*(1-.04*lift)],[x,y-6,z],[x,y,z],
        [x*.88,y,z*.988],[x*(open ? .68:.88),open?5:y-5,z*(open ? .93:.988)]];
      if(prev) {
        for(let i=0;i<6;i++) p.face(colors[i],prev[i],frame[i],frame[i+1],prev[i+1]);
        const a=prev[6], b=frame[6];
        p.face(deck,a,b,[0,b[1],b[2]],[0,a[1],a[2]]);
      }
      if(Math.abs(f)===1) {
        for(let i=1;i<4;i++) p.face(c,frame[0],frame[i],frame[i+1]);
        p.face(c,frame[0],frame[4],[0,y,z]);
        p.face(honey,frame[4],frame[5],[0,y,z*.988],[0,y,z]);
        p.face(oak,frame[5],frame[6],[0,frame[6][1],frame[6][2]],[0,y,z*.988]);
      }
      prev=frame; frames.push({s,p:frame});
    }
  }
  if(HI&&open) {   // 丸木舟：継ぎ目のない丸太に、手斧の削り跡と、赤土で描いた模様
    const h0=p.hard; p.hard=true;
    for(const s of sides) { const F=frames.filter(f=>f.s===s).map(f=>f.p), N=F.length-1, out=s*.5;
      const at=(u,v)=>{ const x=Math.max(0,Math.min(N-1e-6,u*N)), i=Math.floor(x), t=x-i, q=[1,2,3,4], y=Math.max(0,Math.min(2.999,v*3)), j=Math.floor(y), e=y-j, m=(a,b,k)=>a.map((g,n)=>g+(b[n]-g)*k), P=m(m(F[i][q[j]],F[i][q[j+1]],e),m(F[i+1][q[j]],F[i+1][q[j+1]],e),t); return [P[0]+out,P[1],P[2]]; };
      for(let i=0;i<150;i++) { const a=Math.abs(sin(i*12.9898+s)*43758.5)%1, b=Math.abs(sin(i*78.233+s)*24634.6)%1, u=.03+.93*a, v=.06+.58*b, L=.012+.014*(Math.abs(sin(i*3.7))); rope(p,shade(c,b>.3?.74:1.2),[at(u,v),at(u+L*.5,v+.012),at(u+L,v)],t=>.15+1.1*sin(PI*t),5); }
      const z=[]; for(let i=0;i<=44;i++) z.push(at(.1+.8*i/44,i%2?.94:.76)); rope(p,0xb8442a,z,1.15,6); rope(p,0xe6d3a8,Array.from({length:60},(_,i)=>at(.09+.82*i/59,.7)),.7,5); }
    p.hard=h0;
  } else if(HI) strakes(p,frames,l,w,c,deck,open);
}

// Sewn panels: cut the lower edge in a shallow arc, belly both across
// the breadths and down the luff. Narrow contrasting strips follow the seams.
function canvas(p,c,y,h,w,tri,coarse) {
  const point=(u,f)=>{
    const width=w*(.5-f*(tri ? .48:.12));
    return [width*u,y+h*f+5*(1-u*u)*(1-f),5+w*sin(PI*f)*(.19-.09*u*u)];
  };
  const n=HI?14:coarse?3:6, J=HI?10:4, seam=[[-.5,.5],[-.6,-.2,.2,.6]][HI?1:0];
  for(let i=0;i<n;i++) {
    const t=i/n, b=(i+1)/n;
    for(let j=0;j<J;j++) {
      const u=j*2/J-1, e=2/J, q=Math.floor((u+1)*2);
      const dye=t<.16?c:q%2?white:0xf0dfba;
      p.face(dye,point(u,t),point(u+e,t),point(u+e,b),point(u,b));
    }
    for(const u of seam) {
      const a=point(u,t), d=point(u,b);
      a[2]+=.8; d[2]+=.8;
      p.face(0xc99d67,a,[a[0]+1.6,a[1],a[2]], [d[0]+1.6,d[1],d[2]],d);
    }
  }
  const top=tri?y:y+h, span=w*(tri ? .53:.43);
  if(HI) {   // 両端へ細くなる丸い帆桁と、帆を結ぶ細い縄
    const h0=p.hard, R=t=>4.6-2.1*Math.abs(2*t-1)**2; p.hard=true;
    rope(p,(i,j)=>shade(wood,.9+.1*(j%3)),Array.from({length:13},(_,i)=>[span*(i/6-1),top,4]),R,14);
    for(const s of sides) { rope(p,bronze,[[s*(span-.4),top,4],[s*(span+2.6),top,4],[s*(span+3.4),top,4]],t=>t>.9?.3:3,12); }
    for(let i=0;i<9;i++) { const x=span*.88*(i/4-1), r=R((x/span+1)/2)+.5; rope(p,0xcbb083,Array.from({length:13},(_,k)=>[x+.5*sin(k/12*tau),top+r*cos(k/12*tau),4+r*sin(k/12*tau)]),.75,5); }
    p.hard=h0;
  } else p.beam(wood,[-span,top,4],[span,top,4],4,4,4);
}

function sailRig(part,p,id,c) {
  const tall=id==='sailship', yacht=id==='yacht', fishing=id==='fishingboat', tri=yacht||fishing;
  const masts=tall?[[-144,283,158],[0,373,198],[143,310,169]]
    :yacht?[[20,310,147]]:fishing?[[22,216,124]]:[[-9,240,172]];
  for(const [z,top,w] of masts) {
    const name=!tall||!z?'canvas':z<0?'aft':'fore';
    const sail=part(name,0,0,z,'root',HI?sailcloth:cloth);
    p.beam(oak,[0,tall?53:25,z],[0,top,z],7,3,5,'end');
    const y=tall?108:82, h=top-y-25;
    canvas(sail,c,y,tall ? .51*h:h,w,tri,tall);
    if(tall) canvas(sail,bone,y+.56*h,.44*h,w*.78,false,true);
    for(const s of sides) {
      p.beam(leather,[0,top-30,z],[s*(tall?59:40),tall?60:34,z-42],1.65,1.65,3,false);
    }
    const flag=part(name+'Flag',0,top-6,z,'root',HI?sailcloth:cloth);
    if(HI) { const h0=flag.hard; flag.hard=true; const at=(u,v)=>[(2+7*u)*sin(u*6+v),(10-19*v)*(1-.75*u)-3*u*u,-58*u];
      for(let i=0;i<14;i++) for(let j=0;j<3;j++) { const q=[at(i/14,j/3),at(i/14,(j+1)/3),at((i+1)/14,(j+1)/3),at((i+1)/14,j/3)], k=shade(j===1?bone:c,.9+.14*cos(i/14*6)); flag.face(k,...q); flag.face(k,...q.reverse()); }
      rope(flag,leather,[[0,12,0],[0,-11,0]],1.2,6); flag.hard=h0;
    } else {
    flag.face(c,[0,-9,0],[0,10,0],[6,9,-21],[6,-8,-21]);
    flag.face(c,[6,-8,-21],[6,9,-21],[-3,1,-54]);
    }
  }
  if(tall) {
    const line=[[-226,91],[-144,273],[0,363],[143,300],[321,131]];
    for(let i=1;i<line.length;i++) {
      const [z,y]=line[i-1], [a,b]=line[i];
      p.beam(leather,[0,y,z],[0,b,a],1.8,1.8,3,false);
    }
    p.face(bone,[0,280,155],[0,134,304],[10,110,188]);
    p.face(white,[0,280,155],[10,110,188],[0,111,155]);
  } else if(tri) {
    const [z,top]=masts[0], end=yacht?164:139;
    p.beam(oak,[0,top-13,z],[0,38,end],1.7,1.7,3,false);
    p.face(white,[0,top-36,z+5],[0,63,end-21],[13,62,76]);
    p.face(bone,[0,top-36,z+5],[13,62,76],[0,68,z+15]);
  }
}

// 丸木舟の漕ぎ手：毛皮の服に素腕と素足。原始・古代の川に出る
function paddler(part,b,c,v) {
  const hide=HI ? fur[v] : c, skin=skins[v];
  b.box(honey,0,24,-30,68,7,32);
  b.profile([HI?hide:navy,hide,hide,hide],0,-31,7,[[25,16,14],[38,17,14],[54,16,13,1],[72,23,14,6],[80,10,9,9]]);
  for(const s of sides) {
    if(HI) {   // 腰・ひざ・足首をつないだ脚と、底まで詰まった靴
      const h=new Part(), k=.82, at=(x,y,z)=>[x/k,(y-14)/k,(z-28)/k], n0=b.positions.length/3;
      bentLeg(h,skin,at(s*8,34,-33),at(s*14.5,37,4),at(s*13.5,16.5,24),false,skin);
      for(let i=0;i<h.positions.length;i+=3) { h.positions[i]*=k; h.positions[i+1]=h.positions[i+1]*k+14; h.positions[i+2]=h.positions[i+2]*k+28; }
      b.positions.push(...h.positions); b.colors.push(...h.colors); (b.kinds||=[]).push(...h.kinds.map(([i,j,t])=>[i+n0,j+n0,t]));
    }
    else {
    b.beam(navy,[s*10,32,-28],[s*14,33,9],11,9,5);
    b.beam(leather,[s*14,33,9],[s*13,10,27],8,6,5);
    }
  }
  if(HI) {
    // 町の人と同じ作りの顔・髪・えり・帯
    const h=new Part(); h.hard=true;
    figHead(h,skin,oak); figHair(h,[leather,0x2a211d,oak,0x8a5a36][v],{wild:true,seed:v});
    for(let i=0;i<h.positions.length;i+=3) { h.positions[i+1]+=75; h.positions[i+2]-=20; }
    b.positions.push(...h.positions); b.colors.push(...h.colors);
    const h0=b.hard; b.hard=true;
    // 腰と肩の、裂いた毛皮のふち。先は細くとがり、長さはふぞろい
    const fringe=(n,R,len,tone)=>{ for(let i=0;i<n;i++) { const a=i/n*tau, e=tau/n*.62, L=len*(.75+.5*Math.abs(sin(i*12.9898))), [w,y,z,d]=R(a), at=(t,r,h)=>[(w+r)*sin(a+t),y-h,z+(d+r)*cos(a+t)], k=shade(tone,.86+.26*Math.abs(sin(i*7.1)));
      b.face(k,at(-e,.4,0),at(0,2.6,L*.5),at(e,.4,0)); b.face(k,at(-e,.4,0),at(0,1.6,L),at(0,2.6,L*.5)); b.face(k,at(e,.4,0),at(0,2.6,L*.5),at(0,1.6,L)); b.face(shade(k,.7),at(-e,.4,0),at(e,.4,0),at(0,1.6,L)); } };
    fringe(26,a=>[16.4,39,-31,14.4],12,hide); fringe(30,a=>[17.6,75,-26,11.4],11,shade(hide,1.2)); fringe(26,a=>[14.4,78,-24.6,10.4],8,shade(hide,1.34));
    rope(b,0x4a3020,Array.from({length:35},(_,i)=>{ const a=PI+(i-.5)/33*tau; return [15.9*sin(a),41,-31+13.1*cos(a)]; }),2,10); for(const s of sides) rope(b,0x4a3020,[[0,41,-16],[s*2.4,37,-14.6],[s*3.4,30,-14.4]],t=>1.5-.6*t,7); orb(b,0x4a3020,0,41,-15.8,2.6,2.6,2,10,7);
    // 牙の首飾りと、髪の革ひも
    rope(b,0x3a2620,Array.from({length:21},(_,i)=>{ const a=-1.35+i/20*2.7; return [13.6*sin(a),80-10*cos(a)**2,-24+13.6*cos(a)]; }),.7,6);
    for(let i=0;i<7;i++) { const a=-.9+i*.3, x=13.8*sin(a), y=79.4-10*cos(a)**2, z=-24+14.2*cos(a); rope(b,bone,[[x,y,z],[x*1.02,y-3,z+.9],[x*1.02,y-6.4+Math.abs(i-3)*.6,z+.6]],t=>1.5*(1-t)+.12,8); }
    b.hard=h0;
  } else b.profile([skin,skin,skin,leather],0,-20,7,[[75,7],[83,8,9,3],[89,12,12,4],[102,13,13,3],[112,7,8]]);
  if(HI) {   // 積み荷：骨の先をつけた銛と、獲った魚、つるで編んだかご
    const h0=b.hard; b.hard=true;
    rope(b,0x8a5a34,[[-19,31,-96],[-20,30,-20],[-20,31,52]],t=>1.9-.3*t,10); rope(b,bone,[[-20,31,50],[-20,31.2,62],[-20,31.4,76]],t=>2.3*(1-t)+.15,9); for(const [z,s] of [[57,1],[62,-1],[67,1]]) rope(b,bone,[[-20,31.2,z+2],[-20+s*2.2,31.4,z-1],[-20+s*4.2,31.6,z-3.4]],t=>1.1*(1-t)+.12,6); for(let i=0;i<5;i++) rope(b,0xcbb083,Array.from({length:13},(_,j)=>{ const a=j/12*tau; return [-20+2.5*cos(a),31+2.5*sin(a),46+i*1.5]; }),.8,5);
    for(const [x,z,t,k] of [[6,-86,.5,1],[-5,-80,-.3,.86],[3,-73,1.2,.78]]) { const u=[cos(t),sin(t)], P=e=>[x+u[0]*e*k,14.5+1.2*k,z+u[1]*e*k], w=[[-15,.5],[-12,1.6],[-6,3.6],[0,4.6],[6,4.4],[11,3],[14,.8]]; rope(b,0x7f98a6,w.map(([e])=>P(e)),f=>w[Math.round(f*6)][1]*k,12); const T=P(-14), n=[-u[1],u[0]]; for(const s of sides) b.face(0x5f7886,T,[T[0]-u[0]*7*k+n[0]*s*4.4*k,T[1]+.6,T[2]-u[1]*7*k+n[1]*s*4.4*k],[T[0]-u[0]*3.4*k,T[1]+.8,T[2]-u[1]*3.4*k]); const E=P(11); orb(b,ink,E[0],E[1]+2.2*k,E[2],.8,.8,.8,8,5); }
    b.hard=h0;
  } else b.profile([oak,honey,oak],0,-18,9,[[99,19,20],[102,19,20],[110,15],[116,8]]);
  if(!HI) { for(const s of sides) b.patch(ink,s*5,94,-4,3,3); b.beam(skin,[0,94,-6],[0,91,-1],3,0,4); }
  // Pivot at shoulder height. Both hands and the shaft travel together.
  const a=part('paddle',0,69,-24);
  for(const s of sides) {
    const elbow=s<0?[-22,6,18]:[35,-17,12], grip=s<0?[3,9,35]:[47,-30,35];
    if(HI) {   // 肩から丸くつながる袖と、肘のところでなめらかに曲がる腕
      const h0=a.hard, S=[s*13,1,-1], mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t); a.hard=true;
      const bend=t=>mix(mix(mix(S,elbow,.55),elbow,t),mix(elbow,mix(elbow,grip,.45),t),t);
      rope(a,skin,[mix(S,elbow,.3),...Array.from({length:9},(_,i)=>bend(i/8)),mix(elbow,grip,.62),mix(elbow,grip,.8),mix(elbow,grip,.97)],t=>7.3-2.7*t*t,18);
      const L=[[-.16,.4],[-.13,4],[-.06,6.8],[.06,8.6],[.22,9],[.42,8.4],[.6,7.6],[.8,7]];
      rope(a,skin,L.map(([t])=>mix(S,elbow,t)),t=>L[Math.round(t*(L.length-1))][1],20);
      rope(a,0x4a3020,[.7,.74,.82,.86].map(t=>mix(elbow,grip,t)),t=>[4.6,5.6,5.6,4.6][Math.round(t*3)],16);
      a.hard=h0;
    } else {
    a.beam(c,[s*15,1,0],elbow,10,7,6);
    a.beam(skin,elbow,grip,7,5,5);
    }
    if(HI) {
      const h=new Part(); h.hard=true;
      figHand(h,skin,s);
      for(let i=0;i<h.positions.length;i+=3) { h.positions[i]+=grip[0]; h.positions[i+1]+=grip[1]; h.positions[i+2]+=35; }
      a.positions.push(...h.positions); a.colors.push(...h.colors);
    } else a.profile(skin,grip[0],35,5,[[grip[1]-6,4],[grip[1],7],[grip[1]+6,4]]);
  }
  if(HI) {   // 丸い柄と、薄く平たい水かき
    rope(a,wood,[[-9,19.3,35],[-3,14,35],[30,-15.2,35],[60,-41.8,35],[73,-53.3,35],[76,-56,35]],t=>t>.99?.3:3.4-.7*t,14); { const G=[[0,.3],[.12,2.6],[.4,4.2],[1,4.9],[1.6,4.6],[2,3.4]]; rope(a,oak,G.map(([d])=>[-12.4+2.6*d,22.2-2.3*d,35]),t=>G[Math.round(t*5)][1],16); }
    const h0=a.hard, D=[.748,-.663], U=[.663,.748], S=[[0,3,2.6],[8,6.4,2],[18,9.6,1.5],[30,10.8,1.2],[40,10,1.1],[46,7,.9],[48.5,2.4,.5]]; a.hard=true;
    a.loft(k=>shade(wood,k>=22?.72:1.12),dense(S,5)[0].map(([d,w,h])=>Array.from({length:24},(_,i)=>{ const e=i/24*tau, q=w*cos(e); return [60+D[0]*d+U[0]*q,-41.8+D[1]*d+U[1]*q,35+h*sin(e)]; })));
    a.hard=h0; return;
  }
  a.beam(wood,[-3,14,35],[67,-48,35],4,3,5);
  a.beam(bone,[60,-41,35],[86,-66,35],5,11,5);
  a.beam(honey,[86,-66,35],[93,-73,35],11,6,5);
}

function galley(part,b,c) {
  if(HI) {   // 青銅の衝角と、扇のように開いて前へ反る船尾の飾り
    const h0=b.hard; b.hard=true;
    rope(b,bronze,Array.from({length:12},(_,i)=>[0,21+6*i/11,178+70*i/11]),t=>1.2+15*(1-t)**.75,20);
    for(const z of [196,210]) { const t=(z-178)/70, r=2+15*(1-t)**.75; rope(b,gold,Array.from({length:25},(_,i)=>[r*cos(i/24*tau),21+6*t+r*sin(i/24*tau),z]),1.3,6); }
    const post=dense([[0,-190],[30,-203],[56,-211],[78,-212]],4)[0]; rope(b,(i,j)=>shade(wood,.86+.09*(j%3)),post.map(([y,z])=>[0,y,z]),t=>12-4.6*t,18);
    for(const y of [58,64,70]) rope(b,gold,Array.from({length:25},(_,i)=>[8.9*cos(i/24*tau),y,-211.4+8.9*sin(i/24*tau)]),1.2,6);
    for(let j=0;j<5;j++) {
      const P=[[70,-216+2*j],[104+15*j,-226+3*j],[92+17*j,-172+1*j]], at=t=>[0,1].map(k=>P[0][k]*(1-t)**2+2*P[1][k]*t*(1-t)+P[2][k]*t*t);
      for(const s of j%2?[0]:sides) rope(b,shade(j%2?gold:wood,.95+.04*j),Array.from({length:15},(_,i)=>{ const [y,z]=at(i/14); return [s*2.6*(1-.3*i/14),y,z]; }),t=>4-2.1*t,10);
      const [y,z]=at(1); for(let i=0;i<8;i++) for(let k=0;k<12;k++) { const q=(m,n)=>[4*sin(m/8*PI)*cos(n/12*tau),y+4*cos(m/8*PI),z+4*sin(m/8*PI)*sin(n/12*tau)], f=[q(i,k),q(i,k+1),q(i+1,k+1),q(i+1,k)]; if(i===0) b.face(gold,f[0],f[2],f[3]); else if(i===7) b.face(gold,f[0],f[1],f[2]); else b.face(gold,...f); }
    }
    b.hard=h0;
  } else {
  b.beam(bronze,[0,21,181],[0,27,247],16,2,5);
  b.profile([wood,oak,gold],0,-197,6,[[31,17],[75,13,16,-22],[110,11,12,-25],[122,6,8,-10]]);
  }
  for(const s of sides) {
    const o=part(s<0?'port':'starboard',50*s,36,0);
    for(let i=-3;i<=3;i++) {
      const z=i*39;
      if(HI) {   // 丸い柄と、葉の形の水かき
        const h0=o.hard, D=[.928*s,-.371], U=[.371*s,.928], at=(d,h,w)=>[-s*14+D[0]*d+U[0]*h,6+D[1]*d+U[1]*h,z+w]; o.hard=true;
        rope(o,honey,[0,.6,14,15,60,104].map(d=>at(d,0,0)),t=>t<.1?.2:t<.5?2.1:2.7-.6*t,10);
        rope(o,leather,[56,58,66,68].map(d=>at(d,0,0)),3.3,10);
        o.loft(wood,dense([[88,2,2.2],[96,4.6,1.7],[108,8,1.2],[118,8.6,.9],[125,6,.7],[128,1.4,.4]],3)[0].map(([d,w,h])=>Array.from({length:16},(_,k)=>at(d,h*sin(k/16*tau)*s,w*cos(k/16*tau)))));
        o.hard=h0;
      } else {
      o.beam(honey,[-s*14,6,z],[s*81,-32,z],4,3,3,false);
      o.face(wood,[s*70,-28,z-3],[s*70,-28,z+3],[s*102,-41,z+8],[s*102,-41,z-8]);
      }
      const rim=axle(s*56,44,z,17,7);
      b.loft([i%2?c:bronze,gold],[rim,axle(s*61,44,z,6,7),[[s*64,44,z]]],false);
    }
  }
}

// Set the two slopes of the oar shafts about the rowlocks. The inboard
// handles travel oppositely to the blades, with a raised recovery stroke.
function stroke(o,s,sweep,lift) {
  o.matrixAutoUpdate=false;
  const m=o.matrix.elements;
  m[12]=o.position.x; m[13]=o.position.y;
  m[1]=s*.115*lift; m[2]=s*.39*sweep;
  o.matrixWorldNeedsUpdate=true;
}

/** 船の前窓：帯のままのガラスに桟と縁を入れ、奥に船員を立たせる。w=平らな所の半分の幅、n=窓の数、who=立つ位置 */
function bridgeWindows(b,frame,y0,y1,z,w,n,who,r) {
  if(!HI) return; const h0=b.hard; b.hard=true;
  for(const x of who) rider(b,(u,t,o)=>[x+u,y0+t,z+.35+o],{r,y:(y1-y0)*.44});
  for(let i=0;i<=n;i++) b.box(frame,-w+2*w*i/n,(y0+y1)/2,z+.8,2.4,y1-y0,2.2);
  for(const y of [y0,y1]) b.box(shade(frame,.86),0,y,z+1,2*w+2.4,2,3);
  b.hard=h0;
}
function steamship(part,b,c) {
  shell(b,[white,glass,white,c],[[51,66,-199,149],[78,67,-198,149],[104,67,-198,149],
    [119,67,-198,149],[129,74,-206,160]],14);
  bridgeWindows(b,white,79,103,149,52,4,[-26,13],6);
  shell(b,[white,glass,white],[[129,48,20,120],[150,47,22,120],[168,47,22,120],[177,51,17,126]],8,'end');
  bridgeWindows(b,white,150.5,167.5,120,38,3,[2],4.6);
  for(const s of sides) {
    for(let i=-3;i<=3;i++) {
      const z=i*46-24;
      b.face(white,[s*68,77,z-4],[s*68,77,z+4],[s*68,105,z+4],[s*68,105,z-4]);
    }
    b.profile(HI?[ink,c,coal,ink,iron,ink,ink]:[ink,c,coal,ink],s*35,-76,8,[[127,20],[188,22,22,-9],[215,23,23,-13],
      [234,24,24,-16],...(HI?[[234.6,21,21,-16],[230,20,20,-16],[196,17,17,-12],[195,.1,.1,-12]]:[[234,16,16,-16]])],'end');
  }
  const wheel=part('wheel',0,58,-25);
  for(const s of sides) {
    wheel.loft(red,[axle(88*s,0,0,50,12),axle(96*s,0,0,50,12),axle(96*s,0,0,41,12)],false);
    wheel.beam(bronze,[s*76,0,0],[s*107,0,0],14,11,6);
    for(let i=0;i<10;i++) {
      const a=i*tau/10, at=(x,d,w)=>[s*x,d*cos(a)-w*sin(a),d*sin(a)+w*cos(a)];
      wheel.face(red,at(97,7,-5),at(97,50,-3),at(97,50,3),at(97,7,5));
      wheel.face(wood,at(80,44,0),at(118,44,0),at(118,63,0),at(80,63,0));
    }
  }
}

// 波板のコンテナ：四隅の柱、縁の梁、台形の波、扉のかんぬき
function corrugated(b,c,x,y,z) {
  const W=24.5, H=25, D=49.5, dk=shade(c,.72), lt=shade(c,1.12), n=30;
  for(const i of sides) for(const k of sides) b.box(dk,x+i*(W-2),y,z+k*(D-2),4,2*H,4);
  for(const j of sides) { for(const i of sides) b.box(dk,x+i*(W-1.5),y+j*(H-1.5),z,3,3,2*D-6); for(const k of sides) b.box(dk,x,y+j*(H-1.5),z+k*(D-1.5),2*W-6,3,3); }
  const wave=i=>[0,0,2,2][i%4];
  for(let i=0;i<n;i++) {
    const a=-D+4+i*(2*D-8)/n, d=a+(2*D-8)/n, p=wave(i), q=wave(i+1), t=p+q===2?dk:p?c:lt;
    for(const s of sides) { const A=[x+s*(W-.6-p),y-H+3,z+a], B=[x+s*(W-.6-q),y-H+3,z+d], C=[x+s*(W-.6-q),y+H-3,z+d], E=[x+s*(W-.6-p),y+H-3,z+a]; s>0?b.face(t,B,A,E,C):b.face(t,A,B,C,E); }
    b.face(t,[x-W+3,y+H-.6-p,z+a],[x-W+3,y+H-.6-q,z+d],[x+W-3,y+H-.6-q,z+d],[x+W-3,y+H-.6-p,z+a]);
  }
  for(const s of sides) { const Z=z+s*(D-1); s>0?b.face(c,[x-W+3,y-H+3,Z],[x+W-3,y-H+3,Z],[x+W-3,y+H-3,Z],[x-W+3,y+H-3,Z]):b.face(c,[x+W-3,y-H+3,Z],[x-W+3,y-H+3,Z],[x-W+3,y+H-3,Z],[x+W-3,y+H-3,Z]); }
  for(const u of [-15,-7,7,15]) { b.box(silver,x+u,y,z+D+.3,1.3,2*H-7,1.3); b.box(silver,x+u+2.4,y-6,z+D+.8,6,1.6,1.2); }
  b.box(dk,x,y,z+D-.4,1.2,2*H-6,1); b.box(white,x+11,y+12,z+D-.2,9,6,.8);
}

function cargo(b,c,v) {
  shell(b,[white,silver,glass,white],[[66,66,-293,-189],[146,66,-293,-189],
    [155,75,-293,-189],[179,75,-293,-189],[193,80,-296,-186]],7);
  bridgeWindows(b,white,155.5,178.5,-189,66,6,[-22,33],5.6);
  b.profile(HI?[c,ink,iron,ink,ink]:[c,ink],0,-248,8,[[193,36,23],[224,36,23],[236,36,23],...(HI?[[236,31,18.6],[212,30,18],[211,.1]]:[])],'end');
  for(let i=0;i<4;i++) for(let j=-1;j<=1;j++) {
    const z=-131+i*105, x=j*53;
    for(let k=0;k<((i+j)%3?2:1);k++) {
      const dye=k?[c,iron,red,bone][(i-j+5)%4]:paint[(i+j+v+4)%4], y=96+k*51;
      if(HI) { corrugated(b,dye,x,y,z); continue; }
      b.box(dye,x,y,z,49,50,99);
      if(j) for(const d of [-38,38]) {
        const u=x+j*25;
        b.face(iron,[u,y-23,z+d],[u,y+23,z+d],[u,y+23,z+d+4],[u,y-23,z+d+4]);
      }
    }
  }
  // Pair of kingposts, with the booms stowed diagonally over the hatches.
  for(const s of sides) {
    const z=s<0?-79:131, x=s*83;
    b.profile([gold,bronze,gold],x,z,5,[[64,11],[96,10],[109,8],[222,6]],'end');
    b.beam(gold,[x,169,z],[0,205,z+70],8,5,4);
    b.beam(ink,[x,220,z],[0,207,z+70],2,2,3,false);
    b.beam(ink,[0,206,z+70],[0,182,z+70],2,2,3,false);
  }
}

function boat(part,id,v) {
  const b=part('hull'), c=paint[v], tall=id==='sailship', gal=id==='galley';
  const fishing=id==='fishingboat', yacht=id==='yacht', canoe=id==='canoe', steam=id==='steamship';
  const sails=tall||gal||fishing||yacht;
  if(canoe) {
    hull(b,143,38,23,wood,oak,true);
    paddler(part,b,c,v);
  } else if(gal) {
    hull(b,216,53,38,oak,wood);
    galley(part,b,c);
  } else if(tall) {
    hull(b,255,77,62,oak,wood); if(HI) stern(b,255,77,62,oak,gold);
    shell(b,[wood,gold,glass,honey],[[58,52,-238,-125],[70,57,-238,-125],
      [76,57,-238,-125],[93,56,-238,-125],[100,61,-241,-121]],7);
    b.beam(oak,[0,54,165],[0,134,325],9,5);
    for(const s of sides) for(let i=-3;i<=3;i++) {
      const x=s*(i===3?67:75), z=i*43;
      b.face(ink,[x,29,z-10],[x,29,z+10],[x+s*2,44,z+10],[x+s*2,44,z-10]);
    }
  } else if(steam) {
    hull(b,259,84,56,navy,wood); if(HI) stern(b,259,84,56,navy,honey);
    steamship(part,b,c);
  } else if(fishing||yacht) {
    hull(b,yacht?176:150,yacht?54:52,36,yacht?white:c,honey); if(HI) stern(b,yacht?176:150,yacht?54:52,36,yacht?white:c,honey);
    const z=yacht?-47:-81, d=yacht?63:35;
    shell(b,[white,glass,yacht?c:oak],[[30,39,z-d,z+d],[50,41,z-d,z+d],
      [68,35,z-d+4,z+d-14],[76,44,z-d,z+d-9]],8,'end');
    for(const s of sides) {
      b.beam(white,[s*41,50,z],[s*35,69,z],4,3);
      b.beam(steel,[s*35,38,91],[s*12,51,yacht?163:139],2,2,4);
    }
    if(fishing) {
      if(HI) {   // 屋根に載せた浮き玉と、板と鉄輪の樽
        b.sleek=true; b.profile([red,white,white,red],0,-103,8,[[74,3],[79,13],[86,16],[93,13],[98,4]]); b.sleek=false;
        const h0=b.hard; b.hard=true; const N=14, R=y=>13+3.4*(1-((y-48.5)/17.5)**2);
        for(const s of sides) { const at=(a,y,d=0)=>[s*27+(R(y)+d)*sin(a),y,68+(R(y)+d)*cos(a)];
          for(let i=0;i<N;i++) for(let j=0;j<8;j++) { const y0=31+35*j/8, y1=31+35*(j+1)/8, c0=shade(bronze,.82+.36*((i*7%5)/4)); for(let q=0;q<3;q++) { const a=(i+q/3)/N*tau, d=(i+(q+1)/3-(q===2?.05:0))/N*tau; b.face(c0,at(a,y0),at(d,y0),at(d,y1),at(a,y1)); } }
          for(const y of [35,42.5,54.5,62]) rope(b,iron,Array.from({length:33},(_,i)=>at(i/32*tau,y,.2)),1.1,6);
          b.profile([oak,shade(bronze,.8)],s*27,68,24,[[31,12.6],[63,11.6],[63.6,11.5]],'start'); for(let i=-2;i<=2;i++) rope(b,shade(bronze,.5),[[s*27+i*4.4,63.9,68-Math.sqrt(11.4**2-(i*4.4)**2)],[s*27+i*4.4,63.9,68+Math.sqrt(11.4**2-(i*4.4)**2)]],.35,4);
          rope(b,shade(bronze,1.05),Array.from({length:33},(_,i)=>{ const a=i/32*tau; return [s*27+12.4*sin(a),65.8,68+12.4*cos(a)]; }),1.1,6); }
        for(const s of sides) for(let i=0;i<24;i++) b.face(shade(bronze,.95),...[[0,0],[11.6,i],[11.6,i+1]].map(([r,k])=>[s*27+r*sin(k/24*tau),63.7,68+r*cos(k/24*tau)]));
        b.hard=h0;
      } else {
      b.profile([oak,wood,honey],0,-103,8,[[75,12],[85,18],[95,17],[100,11]]);
      for(const s of sides) b.profile(bronze,s*27,68,7,[[31,13],[52,16],[66,13]]);
      }
    }
  } else {
    hull(b,349,95,72,navy,steel); if(HI) stern(b,349,95,72,navy,bone);
    cargo(b,c,v);
  }
  if(sails) sailRig(part,b,id,c);
  return (r,t,moving)=>{
    r.root.rotation.set(.019*sin(t*2),0,.042*sin(t*2.7));
    if(sails) {
      r.canvas.rotation.y=(yacht||fishing ? .33:.09)+.08*sin(3*t);
      r.canvasFlag.rotation.y=.32*sin(7*t);
      if(tall) {
        r.aft.rotation.y=.14+.08*sin(3*t-.6);
        r.fore.rotation.y=.05+.08*sin(3*t+.6);
        r.aftFlag.rotation.y=.36*sin(7*t-.8);
        r.foreFlag.rotation.y=.36*sin(7*t+.8);
      }
    }
    if(steam) roll(r.wheel,t,7,moving);
    if(gal||canoe) {
      const sweep=moving?sin(5*t):.12*sin(t*2), lift=moving?cos(5*t):.4;
      if(canoe) r.paddle.rotation.set(-sweep*.43,0,.06+.13*lift);
      else {
        stroke(r.port,-1,sweep,lift);
        stroke(r.starboard,1,sweep,lift);
      }
    }
  };
}

// Birds. Model the eagle at half scale so the two share shoulder and head
// landmarks. The flight feathers fan out beyond the wrist in separate fingers.
function bird(part0,id,v) {
  const part=(...a)=>{ const q=part0(...a); q.soft=true; return q; };
  const eagle=id==='eagle', c=eagle?fur[v]:[white,0x71a9cd,0xd88354,0x8293ac][v];
  const crown=eagle?white:c, dark=eagle?leather:navy;
  const b=part('bird');
  b.barrel((k,i)=>i>=3?(eagle?oak:bone):c,0,12,6,
    [[-24,3,3],[-10,9,7],[4,10,9],[15,6,6,2],[20,3,4,4]]);
  b.barrel(crown,0,17,6,[[10,5,5],[17,8,8],[24,7,7],[28,4,4,-1]]);
  if(HI) birdHead(b,eagle);
  else b.beam(gold,[0,16,25],[0,15,eagle?36:39],5,eagle?2.7:0,5,false);
  if(eagle && !HI) b.beam(gold,[0,15,35],[0,11,37],3,0,4,false);
  for(const s of sides) {
    if(!HI) b.beam(ink,[s*5,19,22],[s*8,19,23],2.5,0,5,false);
    const plume=eagle?white:dark;
    if(!HI) b.face(plume,[0,12,-14],[s*5,13,-13],[s*11,13,-32],[0,11,-29]);
    if(!HI) b.face(plume,[s*5,13,-13],[s*7,12,-12],[s*13,12,-30],[s*11,13,-32]);
    const p=part(s<0?'wingL':'wingR',s*6,15,0);
    if(HI) wingBase(p,s,c,dark,eagle);
    const rows=[[0,0,-11,9],[15,2,-14,13],[30,4,-9,15],[42,1,-7,10],[eagle?48:54,0,-6,eagle?7:-4]];
    if(!HI) for(let j=1;j<rows.length;j++) {
      const rib=([x,y,a,d])=>[[s*x,y-2,a],[s*x,y+1,.37*a+.63*d],[s*x,y,d]];
      const a=rib(rows[j-1]), d=rib(rows[j]);
      p.face(j>2?dark:c,a[0],d[0],d[1],a[1]);
      p.face(j===4?dark:c,a[1],d[1],d[2],a[2]);
      p.face(j>2?ink:dark,a[0],d[0],[s*(rows[j][0]-6),rows[j][1]-3,rows[j][2]-4]);
    }
    if(eagle && !HI) for(let i=0;i<6;i++) {
      const z=3*i-8, x=62-.83*(i-3)**2;
      p.face(i%2?ink:coal,[s*39,0,z-3],[s*x,2,z*2-5],[s*x,2,z*2-.5],[s*43,1,z+3]);
      p.face(ink,[s*x,2,z*2-5],[s*(x+1),2,z*2-3],[s*x,2,z*2-.5]);
    }
  }
  return (r,t,moving)=>{
    const flap=eagle?Math.max(0,sin(1.6*t))**3*sin(8*t):sin(19*t);
    const angle=moving ? .14+flap*(eagle ? .49:.77):.16+.07*sin(2*t);
    r.wingL.rotation.z=-angle;
    r.wingR.rotation.z=angle;
    r.wingL.rotation.x=r.wingR.rotation.x=.08*flap;
    r.root.rotation.z=.15*sin(1.8*t);
    r.root.position.y=-.004*flap;
  };
}

function balloon(part,id,v) {
  const p=part('gondola'), c=paint[v];
  shell(p,[oak,wood,honey,oak],[[1,34,-34,34],[12,37,-37,37],[47,42,-42,42],
    [56,47,-47,47],[64,46,-46,46]],8,'start');
  shell(p,leather,[[44,37,-37,37],[64,40,-40,40]],8,'start');
  for(const s of sides) for(const f of sides) {
    p.beam(oak,[s*37,54,f*37],[s*64,181,f*64],3,3,4,false);
    p.beam(leather,[s*30,4,f*30],[s*40,59,f*40],5,5,4,false);
  }
  p.profile([bronze,gold,0xff7724],0,0,7,[[66,10],[82,15],[102,7],[137,21]]);
  // Alternating seam and crown vertices give each gore a softly scalloped edge.
  const rows=[[117,52],[140,57],[201,108],[245,139],[267,150],[313,165],
    [364,164],[419,146],[464,108],[495,63],[504,26]];
  if(HI) {   // 12枚の布が、縫い目の間でふくらむ
    const N=rows.length-1, R=y=>{ let i=1; while(i<N&&y>rows[i][0]) i++; const g=q=>rows[Math.max(0,Math.min(N,q))], a=g(i-1), d=g(i), u=(y-a[0])/(d[0]-a[0]), h=d[0]-a[0], m0=(d[1]-g(i-2)[1])/(d[0]-g(i-2)[0]||1)*h, m1=(g(i+1)[1]-a[1])/(g(i+1)[0]-a[0]||1)*h; return a[1]*(2*u**3-3*u*u+1)+m0*(u**3-2*u*u+u)+d[1]*(3*u*u-2*u**3)+m1*(u**3-u*u); };
    const M=34, G=96, h0=p.hard, at=(k,i)=>{ const y=117+387*k/M, a=i/G*tau, d=R(y)*(.955+.05*Math.abs(sin(a*6))**.7); return [d*sin(a),y,d*cos(a)]; };
    p.hard=true;
    for(let k=0;k<M;k++) for(let i=0;i<G;i++) p.face(k<1?oak:k===13?gold:(i>>3)%2?c:white,at(k,i),at(k,i+1),at(k+1,i+1),at(k+1,i));
    p.hard=h0;
  } else p.loft((k,i)=>k===0?oak:k===3?gold:(i>>1)%2?c:white,
    rows.map(([y,r])=>Array.from({length:24},(_,i)=>{
      const a=i*tau/24, d=i%2?r:r*.945;
      return [d*sin(a),y,d*cos(a)];
    })));
  p.profile(c,0,0,10,[[503,33],[511,22]],'end');
  return (r,t)=>{
    r.root.rotation.set(.037*sin(1.3*t),0,.068*sin(1.7*t));
    r.root.position.y=.009*sin(2*t);
  };
}

// 胴の丸みに沿って貼る窓。Q は [前後, 角度] の四隅
function pane(p,c,S,dy,Q,up=.7,n=8) {
  const at=(u,v)=>{ const m=(k)=>(Q[0][k]*(1-u)+Q[1][k]*u)*(1-v)+(Q[3][k]*(1-u)+Q[2][k]*u)*v, z=m(0), a=m(1), [,w,h,d]=glide(S,z); return [(w+up)*cos(a),dy+(d||0)+(h+up)*sin(a),z]; };
  for(let i=0;i<n;i++) for(let j=0;j<n;j++) p.face(c,at(i/n,j/n),at((i+1)/n,j/n),at((i+1)/n,(j+1)/n),at(i/n,(j+1)/n));
}

// Tail surfaces in the YZ plane, with a thin folded leading edge.
function fin(p,c,w,outline) {
  if(HI) {   // 角を丸めた輪郭と、薄くなっていく縁
    let L=outline, area=0; L.forEach(([a,b],i)=>{ const [d,e]=L[(i+1)%L.length]; area+=a*e-b*d; }); if(area>0) L=[...L].reverse();
    for(let q=0;q<3;q++) L=L.flatMap((a,i)=>{ const b=L[(i+1)%L.length], k=q?.25:.14; return [[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],[b[0]+(a[0]-b[0])*k,b[1]+(a[1]-b[1])*k]]; });
    const m=[0,1].map(k=>L.reduce((t,q)=>t+q[k],0)/L.length), J=8;
    p.loft(c,Array.from({length:J+1},(_,j)=>{ const x=-cos(j/J*PI), d=9*(1-Math.sqrt(1-x*x)); return L.map(([y,z])=>{ const l=Math.hypot(y-m[0],z-m[1])||1, u=1-d/l; return [x*w,m[0]+(y-m[0])*u,m[1]+(z-m[1])*u]; }); })); return;
  }
  p.loft(c,sides.map(s=>outline.map(([y,z])=>[s*w,y,z])));
}

// Cambered wings. Stations are [span, rise, trailing edge, leading edge, thickness].
function wing(p,s,c,rows) {
  if(HI) {   // 翼型の断面と、丸い翼端
    const M=14, F=Array.from({length:M+1},(_,i)=>(1-cos(i/M*PI))/2), n=rows.length-1, e=rows[n], T=[...rows];
    for(const q of [.35,.65,.87,1]) { const v=Math.sqrt(1-q*q*.985), d=(e[3]-e[2])/2, m=(e[3]+e[2])/2; T.push([e[0]+q*Math.min(e[4]*.6,d*.16),e[1],m-d*(.86+.14*v),m+d*(.86+.14*v),e[4]*v]); }
    const N=2*M, at=typeof c==='function'?c:(k)=>Array.isArray(c)?c[k]:c;
    p.loft((k,i)=>{ const f=s<0?(i===N-1?N-1:N-2-i):i; return at(Math.min(k,n-1),f<M?0:3); },T.map(([x,y,a,b,h])=>{
      const R=[...F.map(f=>[f,.62]),...F.slice(1,-1).reverse().map(f=>[f,-.4])].map(([f,g])=>[s*x,y+g*h*foil(f),a+(b-a)*f]);
      return s<0?R.reverse():R; })); return;
  }
  // The port rib runs the other way round, so mirror its face colours too.
  if(s<0 && typeof c==='function') { const f=c; c=(k,i)=>f(k,i>3?i:3-i); }
  p.loft(c,rows.map(([x,y,a,b,h])=>{
    const rib=[[y,a],[y+h*.62,a+(b-a)*.62],[y+h*.25,b],[y-h*.4,b-4],[y-h*.4,a+4]]
      .map(([v,z])=>[s*x,v,z]);
    return s<0?rib.reverse():rib;
  }));
}

// Twisted blades, with the chord widening outboard of the spinner.
// 細い羽根。S は [根元からの距離, 弦の半分, 前後のずれ, ねじれ]、at(距離, 弦方向, 厚み方向) で場所を決める
function blade(p,S,thick,color,at) {
  const [L,K]=dense(S,4), M=8; p.loft((k)=>color(L[k][0]),L.map(([d,w,o,tw],j)=>Array.from({length:M*2},(_,i)=>{
    const a=i/M*PI, u=w*cos(a), v=thick*(1-.55*j/L.length)*sin(a)*(.75+.25*cos(a)); return at(d,o+u*cos(tw)-v*sin(tw),u*sin(tw)+v*cos(tw)); })),'end');
}

function propeller(p,r,c,tip) {
  if(HI) {
    p.sleek=true;
    for(const s of sides) blade(p,[[3,4,0,.95],[.25*r,7,1,.75],[.6*r,11,3,.5],[.84*r,9.4,1,.36],[.95*r,6.4,-1,.3],[r,1.6,-3,.28]],3.2,d=>d>=.835*r?tip:c,(d,u,v)=>[s*u,s*d,v-2]);
    p.barrel([iron,bronze,bronze],0,0,8,[[-16,15],[4,15],[13,9.5],[19,1.5]]); return;
  }
  for(const s of sides) {
    const blade=(y,w,x)=>[[s*(x-w),s*y,-3],[s*(x+w),s*y,3],[s*(x+w),s*y,0],[s*(x-w),s*y,-6]];
    p.loft([c,c,tip],[blade(3,4,0),blade(.6*r,11,3),blade(.84*r,9,1),blade(r,4,-3)],'end');
  }
  p.barrel([iron,bronze],0,0,8,[[-16,15],[7,15],[18,4]]);
}

function airship(part,id,v) {
  const b=part('gondola'), c=paint[v];
  b.sleek=true;
  b.barrel((k,i)=>k===0||k>=7?c:i%3?white:0xbccacd,0,145,14,
    [[-296,12],[-240,54],[-169,89],[-90,105],[36,111],[128,105],[205,84],[254,55],[279,20]]);
  if(HI) b.barrel(c,0,145,14,[[279,20],[281.6,14],[283,3]]);
  shell(b,[iron,c,glass,c],[[3,20,-54,57],[13,32,-68,73],[23,36,-72,82],
    [45,37,-74,81],[62,35,-71,74]],9);
  for(const s of sides) {
    for(const z of [-40,0,40]) b.beam(bone,[s*36,21,z],[s*37,47,z],4,4,4,false);
    wing(b,s,[silver,c],[[0,145,-288,-145,14],[79,145,-292,-208,11],[111,145,-298,-248,7]]);
    fin(b,c,6,[[145,-283],[145,-137],[145+109*s,-231],[145+118*s,-298]]);
    b.beam(iron,[s*22,30,-53],[s*87,36,-69],6,5,5);
    b.barrel(c,s*87,36,6,[[-79,8],[-60,14],[-46,10],[-36,2]]);
    propeller(part(s<0?'propL':'propR',s*87,36,-89,'root',metal),34,oak,gold);
  }
  return (r,t,moving)=>{
    r.root.rotation.set(.037*sin(1.3*t),0,.045*sin(1.7*t));
    r.root.position.y=.009*sin(2*t);
    if(moving) {
      r.propL.rotation.z=27*t;
      r.propR.rotation.z=-27*t;
    }
  };
}

function bank(r,t,moving) {
  r.root.rotation.set(.014*sin(2*t),0,(moving ? .085:.03)*sin(1.4*t));
}

function biplane(part,id,v) {
  const b=part('plane'), c=paint[v]; b.sleek=true;
  b.barrel([c,c,c,iron,coal],0,90,9,[[-218,10,13,4],[-145,21,23],[-29,39,39],
    [115,49,48],[163,45,44],[172,39,39]]);
  fin(b,c,6,[[91,-212],[91,-125],[148,-168],[161,-197],[142,-215]]);
  // Leather cockpit coaming, pilot's cap, goggles and windscreen.
  b.profile([oak,leather],0,0,8,[[120,25,39],[134,26,36],[135,19,27]],'end');
  b.profile([skins[v],skins[v],leather,oak],0,-4,7,[[131,9],[138,11,13,3],[151,13,14],[161,14,15],[166,7,8]]);
  b.beam(leather,[-13,149,8],[13,149,8],4,4,4);
  for(const s of sides) {
    b.patch(sky,s*6,149,13,8,5);
    wing(b,s,bone,[[0,95,-211,-136,10],[79,95,-206,-151,9],[99,95,-192,-169,6]]);
    for(const y of [68,185]) {
      const z=y===68?-9:6;
      if(HI) wing(b,s,(k)=>k===1?bone:c,[[0,y,-13+z,94+z,15],[215,y,-13+z,94+z,14],[242,y,-13+z,94+z,14],...Array.from({length:9},(_,i)=>{ const a=(i+1)/9*1.36; return [242+41*sin(a),y,40.5+z-53.5*cos(a),40.5+z+53.5*cos(a),14*(.35+.65*cos(a))]; })]);
      else wing(b,s,[c,bone,c,c],[[0,y,-13+z,94+z,15],[215,y,-13+z,94+z,14],
        [242,y,-13+z,94+z,14],[265,y,-8+z,88+z,12],[282,y,13+z,67+z,7]]);
    }
    for(const z of [0,72]) {
      b.beam(oak,[s*206,70,z-7],[s*218,185,z+9],5,4.4,8,false);
      b.beam(iron,[s*33,100,z],[s*71,183,z+5],4.4,4.4,8,false);
      b.beam(steel,[s*206,70,z-7],[s*71,183,z+5],1.6,1.6,3,false);
    }
    for(const z of [7,104]) b.beam(iron,[s*23,67,z],[s*53,27,67],5,4.4,8,false);
    b.beam(ink,[s*46,26,67],[s*62,26,67],25,25,10);
    b.beam(steel,[s*62,26,67],[s*66,26,67],14,10,6,'end');
  }
  b.beam(iron,[-53,27,67],[53,27,67],5);
  propeller(part('prop',0,90,188,'root',metal),86,oak,bone);
  return (r,t,moving)=>{
    bank(r,t,moving);
    if(moving) r.prop.rotation.z=34*t;
  };
}

function plane(part,id,v) {
  const jet=id==='airliner', b=part('plane',0,0,0,'root',metal), c=paint[v]; b.sleek=true;
  const J=[[-307,10,11,28],[-248,25,24,16],[-174,42,40,3],[-111,45,45,0],[177,45,45,0],[230,42,40,0],[269,30,29,-3],[298,14,15,-8],[303,4,6,-8]];
  const U=[[-194,25,25,4],[-150,40,38,4],[-68,45,41,0],[80,44,40,0],[129,42,44,3],[165,37,36,0],[199,23,20,-9],[218,9,10,-11]];
  if(jet) {
    b.barrel((k,i)=>k===0?c:i>=6&&i<11?steel:(i===5||i===11)&&k<5?c:white,0,66,12,
      [[-307,10,11,28],[-248,25,24,16],[-174,42,40,3],[-111,45,45],
        [177,45,45],[230,42,40],[269,30,29,-3],[298,14,15,-8],[303,4,6,-8]]);
    fin(b,c,6,[[89,-290],[89,-172],[205,-267],[216,-309],[179,-305]]);
  } else {
    b.barrel((k,i)=>k===6||i>=5?ink:white,0,67,10,
      [[-194,25,25,4],[-150,40,38,4],[-68,45,41],[80,44,40],[129,42,44,3],
        [165,37,36],[199,23,20,-9],[218,9,10,-11]]);
    fin(b,c,7,[[84,-205],[85,-93],[154,-183],[159,-220]]);
    b.barrel([ink,iron,coal],0,79,8,[[-220,17],[-210,23],[-173,16],[-146,21]]);
    for(const z of [-102,-19,64]) b.beam(steel,[-19,104,z],[19,104,z],2,2,4);
  }
  for(const s of sides) {
    if(jet) {
      if(HI) { const q=(z,a)=>[z,s>0?a:PI-a];
        for(const Q of [[q(231,.24),q(255,.18),q(254,.62),q(236,.66)],[q(257,.18),q(272,.42),q(268,.85),q(256,.64)],[q(273.5,.5),q(278,1.46),q(268,1.5),q(269,.9)]]) pane(b,glass,J,66,Q); }
      else {
      // Follow the facets of the nose from the side windows up to the centre post.
      b.face(glass,[s*40,77,230],[s*33,74,256],[s*24,90,256],[s*31,95,230]);
      b.face(glass,[s*24,90,256],[s*22,84,269],[s*9,92,269],[s*10,98,256]);
      b.face(glass,[s*10,98,256],[s*9,92,269],[s*2,92,269],[s*2,98,256]);
      b.face(glass,[s*24,90,256],[s*10,98,256],[s*26,91,249]);
      }
      for(let i=-5;i<=6;i++) {
        const z=i*26;
        b.face(glass,[s*44,74,z-6],[s*44,74,z+6],[s*41,85,z+6],[s*41,85,z-6]);
      }
      wing(b,s,[silver,silver,steel],[[27,54,-64,94,20],[111,55,-87,43,16],
        [259,65,-119,-52,11],[305,71,-128,-84,8]]);
      wing(b,s,c,[[2,90,-248,-163,14],[119,101,-284,-247,9],[128,104,-282,-261,5]]);
      if(HI) b.loft(c,[-1.6,-1,1,1.6].map((o,j)=>{ const i=j%3?0:2.2; return [[304,67,-127+i],[304,67,-85-i],[306.5,82,-96-i],[310,107,-118-i],[310.5,111-i*.5,-126],[310.5,110,-134+i],[307,88,-131+i]].map(([x,y,z])=>[s*(x+o),y,z]); }));
      else b.face(c,[s*304,69,-127],[s*304,69,-85],[s*310,108,-119],[s*310,110,-134]);
      b.beam(iron,[s*129,58,-29],[s*133,36,5],12,10,5);
      // Rolled intake lip around a dark fan and a projecting centre cone.
      if(HI) { b.barrel([iron,c,c,c],s*133,35,10,[[-37,18],[-18,23],[13,31],[38,33.4],[55,33]],'start');
        b.barrel(silver,s*133,35,10,[[55,33],[60,32.2],[63,30],[63.4,28.6],[62,26.6],[56,25.4]],false); b.barrel(ink,s*133,35,10,[[56,25.4],[50,24.6],[49.5,3]],false);
        b.barrel(iron,s*133,35,8,[[-37,12],[-46,9],[-56,2]]); }
      else b.barrel([iron,c,c,silver,ink],s*133,35,10,
        [[-37,18],[-18,23],[13,31],[55,33],[63,29],[56,24]]);
      b.barrel(steel,s*133,35,6,[[56,8],[66,0]],false);
    } else {
      if(HI) { const q=(z,a)=>[z,s>0?a:PI-a]; for(const Q of [[q(132,.42),q(160,.34),q(164,.8),q(136,.98)],[q(163,.34),q(177,.55),q(178,.98),q(166.5,.8)],[q(178.5,1.04),q(182,1.5),q(169,1.52),q(167.5,.88)]]) pane(b,ink,U,67,Q); }
      else {
      b.face(ink,[s*41,83,129],[s*36,79,165],[s*23,97,165],[s*26,107,129]);
      b.face(ink,[s*23,97,165],[s*17,88,181],[s*2,94,181],[s*2,105,165]);
      }
      wing(b,s,(k,i)=>i===0||i===1?white:ink,[[22,46,-169,140,29],[77,46,-170,33,24],
        [166,46,-172,-73,19],[205,46,-169,-116,12]]);
      b.barrel([cyan,ink,steel,iron,coal],s*38,66,9,
        [[-213,22],[-220,30],[-212,36],[-185,26],[-151,24],[-121,20]]);
    }
  }
  return bank;
}

// Blades are built in the plane of rotation. Use the same blade sections
// for main rotors, the small anti-torque rotor and counter-rotating drone pairs.
function rotor(p,r,count,w,tip,tail=false) {
  for(let i=0;i<count;i++) {
    const a=tau*i/count;
    if(HI) {
      blade(p,[[0,3.4,0,.16],[.12*r,3.6,0,.16],[.24*r,w*.9,0,.15],[.4*r,w,0,.13],[.9*r,w*.8,3,.07],[.975*r,w*.62,5,.05],[r,w*.25,6,.05]],Math.max(1.6,w*.24),d=>d<.2*r?iron:d>=.895*r?tip:ink,
        (d,u,v)=>{ const x=d*cos(a)-u*sin(a), z=d*sin(a)+u*cos(a), y=v-r*.012*(d/r)**2; return tail?[y,x,z]:[x,y,z]; });
      continue;
    }
    const rib=(d,chord,sweep)=>{
      const point=(u,y)=>{
        const x=d*cos(a)-u*sin(a), z=d*sin(a)+u*cos(a);
        return tail?[y,x,z]:[x,y,z];
      };
      return [point(sweep-chord,2),point(sweep+chord,0),point(sweep+chord,-2),point(sweep-chord,0)];
    };
    p.loft([iron,ink,tip],[rib(0,3,0),rib(.33*r,w,0),rib(.9*r,w*.79,4),rib(r,w*.5,6)],'end');
  }
}

function helicopter(part,id,v) {
  const b=part('cabin',0,0,0,'root',metal), c=paint[v]; b.sleek=true;
  const H=[[-94,19,22,7],[-58,49,46,0],[-19,70,61,0],[27,74,65,0],[79,67,55,0],[117,48,39,-4],[138,19,17,-9]];
  b.barrel((k,i)=>i>=6?iron:k>=3&&i<5?glass:c,0,95,10,
    [[-94,19,22,7],[-58,49,46],[-19,70,61],[27,74,65],[79,67,55],
      [117,48,39,-4],[138,19,17,-9]]);
  if(HI) b.barrel((k,i)=>i>=6?iron:glass,0,95,10,[[138,19,17,-9],[143,11,10,-10],[145,2,2,-10]]);
  b.barrel([iron,c,steel],0,148,8,[[-83,17,15],[-49,36,27],[24,37,25],[47,23,10]]);
  b.barrel([c,white,c],0,102,8,[[-252,10,12,35],[-198,16,17,27],[-177,18,18,23],[-58,32,34]]);
  fin(b,c,6,[[119,-249],[125,-196],[205,-238],[213,-267]]);
  for(const s of sides) {
    wing(b,s,white,[[0,139,-217,-173,9],[63,139,-223,-198,6]]);
    b.beam(iron,[s*56,7,-71],[s*56,7,97],7,7,5,'start');
    b.beam(iron,[s*56,7,96],[s*56,21,120],7,5,5,'end');
    for(const z of [-36,66]) b.beam(iron,[s*56,8,z],[s*34,57,z],6,6,5,false);
    if(HI) { const q=(z,a)=>[z,s>0?a:PI-a]; pane(b,glass,H,95,[q(-11,.04),q(23,.04),q(23,.7),q(-11,.66)]); }
    else b.face(glass,[s*68,98,-15],[s*73,98,25],[s*57,135,25],[s*54,133,-15]);
    if(HI) for(const [col,z] of [[silver,27],[c,79]]) rope(b,col,Array.from({length:17},(_,i)=>{ const a=i/16*PI/2, [,w,h,d]=glide(H,z); return [s*(w+1)*cos(a),95+d+(h+1)*sin(a),z]; }),2.6,8);
    else {
    b.beam(silver,[s*72,96,27],[s*72,116,27],4,4,4);
    b.beam(silver,[s*72,116,27],[s*44,148,27],4,4,4);
    b.beam(c,[s*65,96,79],[s*65,112,79],5,5,4);
    b.beam(c,[s*65,112,79],[s*39,140,79],5,4,4,false);
    b.beam(c,[s*39,140,79],[0,150,79],4,4,4,false);
    }
    b.beam(ink,[s*25,154,-32],[s*25,161,-83],11,13,6,'end');
  }
  b.beam(iron,[0,153,0],[0,198,0],10,8,6);
  if(HI) rope(b,c,Array.from({length:19},(_,i)=>{ const z=27+i*6, [,,h,d]=glide(H,z); return [0,96+d+h,z]; }),2.6,8);
  else {
  b.beam(c,[0,160,27],[0,150,79],4,4,4,false);
  b.beam(c,[0,150,79],[0,130,117],4,4,4,false);
  }
  b.beam(steel,[0,154,-227],[21,154,-227],8,8,5);
  const main=part('main',0,196,0,'root',metal), tail=part('tailRotor',21,154,-227,'root',metal); main.sleek=true;
  rotor(main,238,4,11,bone);
  main.profile([iron,c],0,0,8,[[-7,13],[4,18],[11,10]]);
  rotor(tail,48,4,5,red,true);
  tail.beam(gold,[-4,0,0],[7,0,0],9,6,5);
  return (r,t,moving)=>{
    r.root.rotation.x=moving ? .095:.017*sin(3*t);
    r.root.position.y=.006*sin(4*t);
    if(moving) {
      r.main.rotation.y=t*29;
      r.tailRotor.rotation.x=t*48;
    }
  };
}

function drone(part,id,v) {
  const b=part('cabin',0,0,0,'root',metal), c=paint[v]; b.sleek=true;
  b.profile([ink,iron,c,silver],0,0,9,[[11,18,27],[19,30,38],[31,34,41],[41,26,32],[46,15,21]]);
  b.barrel([iron,ink,steel,glass,cyan],0,14,8,[[4,10],[15,17,15],[32,16,14],[39,12],[45,10],[48,7]]);
  for(let i=0;i<4;i++) {
    const x=i%2?64:-64, z=i<2?64:-64, lamp=z>0?cyan:red;
    b.beam(iron,[x*.28,27,z*.28],[x,38,z],10,7,6,false);
    b.profile([ink,lamp,iron],x,z,7,[[24,8],[31,12],[37,12],[47,10]]);
    const p=part('rotor'+i,x,51,z,'root',metal); p.sleek=true;
    rotor(p,52,2,6,lamp);
    p.profile(steel,0,0,6,[[-5,8],[4,7],[7,4]]);
  }
  return (r,t,moving)=>{
    r.root.rotation.set(moving ? .16:0,0,.085*sin(4*t));
    r.root.position.y=.006*sin(5*t);
    if(moving) {
      r.rotor0.rotation.y=r.rotor3.rotation.y=43*t;
      r.rotor1.rotation.y=r.rotor2.rotation.y=-43*t;
    }
  };
}
