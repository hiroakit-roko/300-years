// Hostile strongholds. Build in thousandths of a tile, with +Z forward.
import * as THREE from 'three';
import { trim } from './models.js';
import { HI as FULL, organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { bevelBox, skull, rope, shade } from './fine.js';
import { dress, kindAttr } from './refine.js';
import { sheet, hem, log } from './flag.js';
import { flagMorph, waveFlag } from './soft.js';
import { flagWave, hiveBody, hiveCrown, hiveRing, outpostMast, outpostShed, outpostLamp, outpostTruck, beaconCage } from './fine.js';
import { createWar3 } from './war3.js';
import { boulder } from './relics.js';
import { smokeBall, softMaterial } from './storm.js';
import { flameify, createFlame } from './detail.js';
const haze = softMaterial(false,1.2);
/* 砦は盤面に4つだけなので、スマホでも細かい作りを使う。スマホでは、小さすぎて見えない面を組み立てのときに間引く（thin） */
const HI = true, GRID = 12;
function thin(g) {
  const at = g.attributes, P = at.position.array, n = at.position.count, M = new Map(), id = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = (Math.round(P[i*3]/GRID)+2048)*16777216+(Math.round(P[i*3+1]/GRID)+2048)*4096+Math.round(P[i*3+2]/GRID)+2048; let q = M.get(k); if (q === undefined) M.set(k,q = i); id[i] = q; }
  const keep = []; for (let i = 0; i < n; i += 3) if (id[i]!==id[i+1] && id[i+1]!==id[i+2] && id[i]!==id[i+2]) keep.push(i,i+1,i+2);
  for (const [name,a] of Object.entries(at)) { const z = a.itemSize, o = new a.array.constructor(keep.length*z); keep.forEach((i,k) => { const f = name==='position' ? id[i] : i; for (let q=0; q<z; q++) o[k*z+q] = a.array[f*z+q]; }); g.setAttribute(name,new THREE.BufferAttribute(o,z,a.normalized)); }
}

export const CAMPS = {
  den:     {name:'狼の巣', tier:0},
  warcamp: {name:'蛮族の野営地', tier:1},
  fort:    {name:'山賊の砦', tier:2},
  outpost: {name:'反乱軍の前哨基地', tier:3},
  hive:    {name:'ドローンの巣', tier:4},
};

const {sin, cos, PI} = Math, tau = 2*PI, sides = [-1,1];
const ink = 0x1b1927, coal = 0x34303d, soot = 0x504656, wine = 0x811e32, red = 0xf12732;
const iron = 0x495971, steel = 0x96b0c9, silver = 0xd4e6ed, rock = 0x827581;
const oak = 0x633929, wood = 0xaa6032, honey = 0xe3a453, bone = 0xffe1ae;
const gold = 0xffbc36, orange = 0xff6921, ember = 0xff3021, black = 0x0e0b16;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}));
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

// One non-indexed flat-shaded buffer per rigid joint. Empty joints are pivots.
class Part {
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

  // Outward winding viewed from the far end. A single final vertex makes a point.
  loft(c,rings) {
    { const m=FULL ? 4 : 2, R=roundRings(rings,m,true); if(R) { rings=R; if(typeof c==='function') { const f=c; c=(k,i)=>f(k,Math.floor(i/m)); } } }
    const first = rings[0], last = rings.at(-1), n = first.length;
    const tint = (k,i) => typeof c === 'function' ? c(k,i) : c;
    for (let k=0; k<rings.length-1; k++) {
      const a = rings[k], b = rings[k+1];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        if (b.length === 1) this.face(tint(k,i),a[i],a[j],b[0]);
        else this.face(tint(k,i),a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<n; i++) {
      this.face(tint(0,0),first[0],first[i],first[i-1]);
      if (last.length > 1) this.face(tint(rings.length-2,0),last[0],last[i-1],last[i]);
    }
  }

  // [height, radius X, radius Z, offset Z] from bottom to top.
  profile(c,x,z,n,sections) {
    this.loft(c,sections.map(([y,w,d=w,dz=0]) => w === 0 ? [[x,y,z+dz]] :
      Array.from({length:n},(_,i) => {
        const a = tau*(i+.5)/n;
        return [x+w*sin(a),y,z+dz+d*cos(a)];
      })));
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(FULL && bevelBox(this,c,x,y,z,w,h,d,rx,ry,rz)) return;
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
  }

  beam(c,a,b,r,end=r,n=4) {
    const v = new THREE.Vector3(), dir = new THREE.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const ring = ([x,y,z],radius) => Array.from({length:n},(_,i) => {
      const angle = (i+.5)*tau/n;
      v.set(radius*sin(angle),0,radius*cos(angle)).applyQuaternion(q);
      return [x+v.x,y+v.y,z+v.z];
    });
    this.loft(c,[ring(a,r),end ? ring(b,end) : [b]]);
  }

  // Small painted details on a forward-facing surface.
  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if (!this.positions.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,geo);
    if (!FULL && !this.flag && !this.keep) thin(geo);
    crease(geo,48);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

// Share a short ramp of unlit materials even across independently alerted camps.
const pulses = Array.from({length:24},(_,i) => {
  const m = light.clone();
  m.color.setScalar(.42+i*.09);
  return m;
});
const shaft = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.24, depthWrite:false,
  blending:THREE.AdditiveBlending});

function build(id,tier) {
  const joints = [];
  function part(name,x=0,y=0,z=0,parent='root',glow=false) {
    const shape = new Part(); shape.keep = glow;
    joints.push({name,x,y,z,parent,glow,shape});
    return shape;
  }
  const base = part('base'), ruin = id==='ruin';
  const ground = tier<3 ? [oak,0x814e40,0x945f44] : [ink,iron,soot];
  const radius = ruin ? 350 : 488;
  base.profile((k,i) => k ? ground[1+(FULL ? i : i>>1)%2] : ground[0],0,0,FULL ? 8 : 16,
    [[0,radius],[10,radius],[20,radius-24]]);
  let height;
  if (ruin) {
    wreckage(base,tier);
    burn(part,0,96,0);
    if (HI) dress(base,tier<3 ? 14 : 9);
  } else {
    // A pair of red chevrons marks the exit, even from directly overhead.
    const glow = part('glow',0,0,0,'root',true);
    for (const s of sides) for (const z of [352,397])
      glow.box(red,34*s,22,z,83,4,21,0,s*.46);
    height = ({den,warcamp,fort,outpost,hive})[id](part,base,glow);
    burn(part,[-130,-98,-178,-151,-99][tier],21,[263,220,352,230,223][tier]);
    // 洞窟とたき火の石は自然の岩、詰所と巣は鉄板。石積みの目地は砦だけに残す。
    if (tier!==2) for (const j of joints) if (!j.glow) dress(j.shape,tier<2 ? 14 : 9);
  }
  return {height,joints:joints.map(({shape,...joint}) => {
    const geo = shape.finish(); if (geo && shape.flag) flagMorph(geo,...shape.flag);
    return {...joint,geo};
  })};
}

function assemble(id,tier) {
  const key = id==='ruin' ? 'ruin'+tier : id;
  if (!cache.has(key)) cache.set(key,build(id,tier));
  const {height,joints} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = {root};
  root.scale.setScalar(.001);
  group.add(root);
  for (const {name,x,y,z,parent,geo,glow} of joints) {
    const material = name==='shaft' ? shaft : glow ? light : HI && name.startsWith('puff') ? haze : matte;
    const node = geo ? new THREE.Mesh(geo,material) : new THREE.Group();
    node.name = name;
    node.position.set(x,y,z);
    if (geo) node.castShadow = !glow && parent!=='burn';
    rig[parent].add(node);
    rig[name] = node;
  }
  for (const n of ['flames','fire']) if (rig[n]?.isMesh) {
    if (n==='fire' && id==='fort') { // 門の左右のたいまつ
      const f = rig.fire; f.material = f.material.clone(); f.material.visible = false;
      for (const s of sides) { const q = createFlame(95,190,HI?4:2,.5); q.position.set(s*203,-6,0); f.add(q); }
    } else flameify(rig[n],n==='fire'?1.5:1.35);
  }
  if (HI && rig.drone) { const d = createWar3('drone'); d.scale.setScalar(620); d.position.y = -170; rig.drone.add(d); rig.guard = d; }
  const data = group.userData;
  if (id==='ruin') {
    data.animate = t => smoke(rig,t,1);
    data.animate(0);
    trim('camp_ruin_'+tier,group);
  } else {
    data.height = height*.001;
    bind(rig,data,id);
    trim('camp_'+id,group);
  }
  return group;
}

export function createCamp(id) {
  const key = Object.hasOwn(CAMPS,id) ? id : 'den';
  return assemble(key,CAMPS[key].tier);
}

export function createCampRuin(tier) {
  return assemble('ruin',Math.max(0,Math.min(4,tier|0)));
}

function bind(r,data,id) {
  let alert = false, damage = 0;
  const hoist = r.cloth?.position.y;
  // The wide tent collapses mostly in place. The narrow masts can lean farther.
  const tilt = id==='warcamp' ? .06 : .33;
  if (r.cloth) r.cloth.rotation.x = -.21;
  if (r.lamp) r.lamp.rotation.order = 'YXZ';
  data.setAlert = on => {
    alert = !!on;
    if (r.cloth) r.cloth.position.y = hoist+(alert ? 54 : 0);
  };
  data.setDamage = k => {
    damage = Math.min(1,Math.max(0,k));
    const lean = Math.max(0,damage-.18);
    r.crown.rotation.z = -tilt*lean;
    // Sink the pivot's upper structure as it tips so the high side of the
    // antenna ring stays below the intact height.
    r.crown.scale.y = 1-tilt*lean-.35*lean*lean;
    r.crown.visible = damage<.91;
    r.burn.visible = damage>.16;
    r.burn.scale.setScalar(.48+.83*damage);
    r.flames.visible = damage>.48;
  };
  data.animate = t => {
    const wave = .5+.5*sin(t*(alert ? 10 : 3));
    const m = pulses[Math.round(alert ? 10+13*wave : 7*wave)];
    r.glow.material = m;
    if (r.cloth) {
      const a = t*(alert ? 10 : 6);
      if (HI) { waveFlag(r.cloth,a/7); r.cloth.rotation.y = .09*sin(a*.21)+.05*sin(a*.47); }
      else {
        r.cloth.rotation.y = .32*sin(a);
        r.tail.rotation.y = .63*sin(a-1.3);
        r.tail.rotation.z = .09*cos(a);
      }
      if (r.pennant) {
        r.pennant.rotation.y = -.4*sin(a+.7);
        r.pennant.position.y = alert ? 39 : 0;
      }
    }
    if (r.fire) {
      r.fire.scale.y = 1+.16*sin(18*t)+.13*cos(11*t);
      r.fire.rotation.z = .11*sin(13*t);
    }
    if (r.lamp) {
      r.beacon.material = m;
      r.lamp.rotation.y = .9*sin(t*1.21);
      r.lamp.rotation.x = .64+.05*cos(t*2.42);
    }
    if (r.ring) {
      r.ring.rotation.y = t*1.06;
      r.signal.material = m; if (r.eye.isMesh) r.eye.material = m;
      r.guard?.userData.animate?.(t,true);
      r.drone.position.y = 647+26*sin(3*t);
      r.drone.rotation.set(.1*cos(3*t),.32*sin(1.6*t),.11*sin(2.3*t));
      r.drone.visible = damage<.7;
    }
    if (r.burn.visible) smoke(r,t,damage);
  };
  data.setDamage(0);
  data.animate(0);
}

// A fixed burn site with three staggered puffs. Scale to zero at the loop seam.
function burn(part,x,y,z) {
  const char = part('burn',x,y,z);
  char.profile(black,0,0,7,[[0,123,103],[6,101,88]]);
  for (let i=0; i<6; i++) {
    const a = i*tau/6;
    char.box(i%2 ? coal : ink,69*sin(a),21,65*cos(a),52,34,43,.2,a,.3);
  }
  const flames = part('flames',0,7,0,'burn',true);
  flames.profile(orange,0,0,5,[[0,56],[62,39],[149,0,0,-21]]);
  for (const s of sides) flames.beam(gold,[s*27,6,24],[s*54,93,34],34,0,5);
  for (let i=0; i<3; i++) {
    const puff = part('puff'+i,0,0,0,'burn');
    if(HI) smokeBall(puff,0x8a8286,0x2c272c,58,i*5);
    else puff.profile(i===0 ? soot : coal,0,0,5,[[-37,29],[2,61],[45,35,38,11]]);
  }
}

function drift(p,t,damage) {
  const u = t-Math.floor(t);
  p.position.set(65*u*u+13*sin(7*u),43+u*(220+215*damage),21*cos(5*u));
  p.scale.setScalar((.61+.97*u)*Math.sqrt(sin(PI*u)));
  p.rotation.y = 3*u;
}

function smoke(r,t,damage) {
  r.flames.scale.y = .9+.24*sin(17*t)+.14*cos(9*t);
  drift(r.puff0,t*.67,damage);
  drift(r.puff1,t*.67+1/3,damage);
  drift(r.puff2,t*.67+2/3,damage);
}

function wreckage(p,tier) {
  const salvage = [rock,wood,iron,steel,wine][tier];
  if (HI) {
    // 灰の山に、砕けた岩・折れた丸太・曲がった板が、その拠点の素材で積もる
    const q = {face:(c,v) => p.face(c,...v)}, h1 = i => { const v = Math.sin(i*91.7+tier*17.3)*4375.85; return v-Math.floor(v); };
    const M = 10, N = 40, ash = (k,j) => { const g = j/N*tau, r = 300*k/M*(1+.09*sin(g*3+tier)+.05*sin(g*7)); return [r*sin(g),20+74*(1-k/M)**1.4+(k<M ? 7*sin(g*5+k*1.7) : 0),r*cos(g)]; };
    for (let k=0; k<M; k++) for (let j=0; j<N; j++) p.face(shade([ink,soot,coal][(j*7+k*3)%3],.8+.4*h1(j+k*41)),ash(k,j),ash(k+1,j),ash(k+1,j+1),ash(k,j+1));
    for (let i=0; i<(tier<3 ? 46 : 24); i++) {
      const a = 2.4*i+tier, r = 44*Math.sqrt(i), w = (tier===1 ? 24 : 34)+26*h1(i);
      boulder(q,[soot,salvage,coal,rock][i%4]===wood ? soot : [soot,tier===4 ? coal : salvage,coal,rock][i%4],r*sin(a),30+70*(1-r/300),r*cos(a),w,w*(.6+.4*h1(i+9)),0x837684,i*1.9+50);
    }
    // 折れて焦げた柱。片側の端はささくれる
    const post = (x,y,z,u,v,w,r,c) => {
      const n = 14, at = (t,j) => { const g = j/n*tau, o = r*(1+.1*sin(g*4+x)); return [x+u*t+o*Math.cos(g),y+v*t+(t===1 ? 26*h1(j+x) : 0)+o*sin(g)*.35,z+w*t+o*sin(g)]; };
      for (let k=0; k<5; k++) for (let j=0; j<n; j++) p.face(shade(k>2 ? ink : c,.8+.4*h1(j+k)),at(k/5,j+1),at(k/5,j),at((k+1)/5,j),at((k+1)/5,j+1));
      for (let j=0; j<n; j++) p.face(shade(honey,.7),at(1,j+1),at(1,j),[x+u*.97,y+v*.97,z+w*.97]);
    };
    for (const [x,z,u,v,w] of [[142,-47,46,200,-34],[-142,-60,-60,132,-30],[40,-170,20,150,-70],[-60,130,-90,110,60]]) post(x,30,z,u,v,w,19,oak);
    for (const [x,y,z,l,r,g] of [[-94,84,30,165,21,.95],[104,80,-20,170,20,-.8],[-20,104,-90,130,17,1.7],[60,66,150,120,16,.4]]) {
      const S = sin(g), C = Math.cos(g);
      log({face:(c,...v) => p.face(c,...v.map(([a,b,e]) => [x+a*C+e*S,y+b+e*.14,z-a*S+e*C]))},0,0,-l,l,r,tier<3 ? shade(oak,.8) : coal,tier<3 ? honey : iron,x);
    }
    // 焼け残った幕と、材料ごとの板
    const drape = (x,y,z,g,c,w,d,b) => { const S = sin(g), C = Math.cos(g), Z = (a,e) => b*Math.cos(a*.045)*Math.cos(e*.04)+4*sin(a*.13+e*.09); sheet((k,v) => p.face(k,...v.map(([a,e,o]) => [x+a*C+e*S,y+o-e*.22,z-a*S+e*C])),c,[[-w,-d],[w*.86,-d*1.1],[w,d*.8],[-w*.8,d]],14,12,Z,1.4); };
    drape(-126,76,140,.4,wine,84,66,20); drape(150,64,118,-.5,shade(red,.62),58,46,16);
    if (tier>2) for (let i=0; i<9; i++) { const a = i*2.4+1, r = 110+i*17; drape(r*sin(a),58+30*h1(i),r*Math.cos(a),a*1.7,[steel,iron,tier===4 ? wine : 0x596573][i%3],58+18*h1(i),42,12+14*h1(i+3)); }
    return;
  }
  for (let i=0; i<21; i++) {
    const a = 2.4*i, r = 57*Math.sqrt(i), h = 120-r*.3;
    p.box([soot,salvage,coal,ink][i%4],r*sin(a),19+h/2,r*cos(a),85,h,99,.12,a,.18);
  }
  for (const s of sides) {
    p.beam(ink,[s*142,26,-47],[s*198,164+41*s,-89],38,21);
    p.box(tier<3 ? oak : iron,s*94,89,22,42,32,332,.21,s*.95);
  }
  p.box(wine,-116,68,133,121,12,102,.32,.38);
}

// Both sides of the split fly are visible as the wind swings it past the pole.
function banner(part,p,x,y,z,h,ragged=false) {
  p.beam(oak,[x,y,z],[x,y+h-45,z],18,13,6);
  p.beam(ragged ? bone : iron,[x,y+h-77,z],[x,y+h,z],32,0,5);
  const cloth = part('cloth',x,y+h-210,z,'crown');
  const tail = part('tail',158,0,0,'cloth');
  if (HI) {
    // 一枚の布として波打たせ、紋章も同じうねりに乗せる
    const W = 280, H = 228, Z = (x,y) => flagWave(x,y,W,H), f = q => (c,v) => q.face(c,...v), far = q => (c,v) => q.face(c,...v.map(([x,y,z]) => [x+158,y,z])), T = (x,y) => Z(x+158,y);   /* 端の布もさお側と同じ1枚に入れる */
    cloth.flag = [W,H];
    sheet(f(cloth),red,[[0,-101],[160,-101],[160,101],[0,101]],16,10,Z,1);
    for (const s of sides) sheet(f(cloth),ink,[[0,s*93-9],[160,s*93-9],[160,s*93+9],[0,s*93+9]],16,1,Z,1.8);
    sheet(f(cloth),ink,[[23,0],[81,-67],[138,0],[81,67]],8,8,Z,2.4);
    sheet(f(cloth),bone,[[66,0],[81,-42],[96,0],[81,42]],4,8,Z,3.2);
    hem(f(cloth),gold,[[81,-74],[145,0],[81,74],[16,0],[81,-74]],Z,1.7);
    for (const s of sides) {
      const e = ragged ? 87 : 119, P = [[0,0],[43,0],[e,s*114],[0,s*101]];
      sheet(far(cloth),red,P,10,8,T,1);
      sheet(far(cloth),ink,[[0,s*84],[43+(e-43)*.85,s*97],[e,s*114],[0,s*102]],8,1,T,1.8);
      if (ragged) for (let i=0; i<4; i++) { const u = .2+i*.22, x = 43+(e-43)*u, y = s*114*u; sheet(far(cloth),i%2 ? wine : red,[[x-6,y-9*s],[x+7,y+11*s],[x+34-i*5,y+3*s],[x+26-i*5,y-3*s]],4,2,T,.9); }
      hem(far(cloth),wine,[[0,s*101],[e,s*114],[43,0]],T,1.7);
      for (const y0 of [1,.33]) rope(p,bone,Array.from({length:15},(_,i) => [x+19*Math.cos(i*tau/14),y+h-210+s*92*y0+3*Math.sin(i),z+19*Math.sin(i*tau/14)]),3,6);
    }
    return;
  }
  cloth.box(red,79,0,0,158,202,6);
  for (const s of sides) {
    cloth.box(ink,79,s*93,0,158,16,8);
    const mark = [[23,0,5*s],[81,-67,5*s],[148,0,5*s],[81,67,5*s]];
    cloth.face(ink,...(s<0 ? mark.reverse() : mark));
    const slit = [[68,0,6*s],[81,-42,6*s],[94,0,6*s],[81,42,6*s]];
    cloth.face(bone,...(s<0 ? slit.reverse() : slit));
    const a = [0,s*101,0], b = [ragged ? 87 : 119,s*114,0], c = [43,0,0], d = [0,0,0];
    tail.face(red,a,b,c,d);
    tail.face(red,d,c,b,a);
    if (ragged) {
      const tip = [s===1 ? 122 : 76,s*24,0];
      tail.face(wine,b,tip,c);
      tail.face(wine,c,tip,b);
    }
  }
}

function firePit(part,p,x,z,low) {
  p.profile(ink,x,z,8,[[20,108],[38,100]]);
  for (let i=0; i<9; i++) {
    const a = tau*i/9;
    p.box(i%2 ? rock : soot,x+96*sin(a),42,z+96*cos(a),57,44,43,0,a);
  }
  for (const s of sides) p.box(oak,x,58,z,36,27,175,0,s*.94);
  const fire = part('fire',x,60,z,'root',true);
  fire.profile(ember,0,0,6,[[0,68],[22,57],[low ? 70 : 173,0,0,-24]]);
  for (const s of sides) fire.beam(orange,[32*s,0,27],[51*s,low ? 41 : 104,28],34,0,5);
  fire.beam(gold,[0,0,46],[0,low ? 50 : 96,61],31,0,5);
}

function totem(p,x,z,y) {
  if(HI) {
    const k=1.36, real=p.face.bind(p), q={hard:false,face:(c,...v)=>real(c,...v.map(a=>[x+(a[0]+100)*k,Math.max(10,y+4+(a[1]-326)*k),z+a[2]*k]))};
    q.beam=(c,a,b,ra,rb,n=10)=>rope(q,c,[a,b],t=>ra+(rb-ra)*t,n);
    q.barrel=(c,bx,by,n,rows)=>{ const L=rows.map(([h,w,d=w,o=0])=>Array.from({length:20},(_,i)=>{const t=i/20*tau;return [bx+w*sin(t),by-(o||0)+d*cos(t),h];})); for(let i=1;i<L.length;i++) for(let j=0;j<20;j++) q.face([].concat(c)[(i-1)%[].concat(c).length],L[i-1][j],L[i-1][(j+1)%20],L[i][(j+1)%20],L[i][j]); };
    q.box=(...a)=>bevelBox(q,...a);
    skull(q);
    for(const s of sides) p.beam(bone,[x+s*46,y+20,z],[x+s*96,y+74,z+4],20,0);
    p.beam(oak,[x,20,z],[x,y-40,z],20,16);
    return;
  }
  p.beam(oak,[x,20,z],[x,y,z],23,17);
  p.beam(red,[x,y-130,z],[x,y-83,z],27);
  for (const s of sides) {
    p.beam(bone,[x+s*73,y-131,z+16],[x-s*73,y-66,z+16],12);
    p.beam(bone,[x+s*46,y+6,z],[x+s*91,y+57,z+4],22,0);
  }
  p.profile(bone,x,z,8,[[y-54,38,36],[y-25,70,54],[y+33,62,53],[y+55,33]]);
  for (const s of sides) p.box(black,x+23*s,y+5,z+48,27,26,7,0,0,s*.25);
  p.diamond(ink,x,y-20,z+51,16,20);
  for (let i=-1; i<=1; i++) p.box(bone,x+17*i,y-48,z+34,12,32,16);
}

/** 大きな平面のままの岩を細かく割り、位置で決まるゆらぎで押し引きして、崖のような肌にする */
// 岩の色は、面ごとではなく場所ごとのまだらで決める（大きな面の継ぎ目を見せない）
const strataC = [0x3d3848,0x695863,0x827581,0x988680].map(c => new THREE.Color(c).toArray());
function strata([x,y,z]) {
  const u=Math.min(2.999,Math.max(0,1.5+1.15*sin(x*.023+1.9*sin(z*.019+y*.013))+.75*sin(y*.045+z*.021+x*.011)+.4*sin(x*.11-y*.09+z*.1))), i=Math.floor(u), f=u-i;
  return strataC[i].map((c,k) => c+(strataC[i+1][k]-c)*f);
}
function crag(p,from,cx,cy,cz,amp=20,cave=false) {
  if (!HI) return; const P=p.positions.splice(from*3), C=p.colors.splice(from*3);
  const push = v => { const [x,y,z]=v, n=sin(x*.021+1.7*sin(z*.017+y*.011))*sin(y*.026+z*.019)+.55*sin(x*.057+y*.043+2*sin(z*.05))+.4*Math.abs(sin(x*.09-z*.075+y*.06)), d=[x-cx,(y-cy)*.6,z-cz], l=Math.hypot(...d)||1, k=amp*(n-.35)*Math.min(1,Math.max(0,(y-18)/50)); const o=[x+d[0]/l*k,Math.max(8,y+d[1]/l*k),z+d[2]/l*k]; if (cave && o[2]>-60) { const m=Math.max(0,1-(o[0]/185)**4)*Math.max(0,Math.min(1,(300-o[1])/40)); o[2]=o[2]*(1-m)-60*m; } return o; };
  for (let i=0; i<P.length; i+=9) {
    const [a,b,c]=[0,3,6].map(o => [P[i+o],P[i+o+1],P[i+o+2]]), e=Math.max(...[[a,b],[b,c],[c,a]].map(([u,v]) => Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])));
    // 隣の面と点が合うよう、分け方は一定にする
    const N=e>70 ? (FULL ? 12 : 6) : (FULL ? 4 : 2), at=(u,v) => push(a.map((q,j) => q+(b[j]-q)*u/N+(c[j]-q)*v/N));
    const tri=(...t) => { const m=t[0].map((_,j) => (t[0][j]+t[1][j]+t[2][j])/3), s=.8+.24*Math.abs(sin(m[1]*.05+1.4*sin(m[0]*.013+m[2]*.017)))+.1*sin(m[0]*.12+m[2]*.09); const T = cave ? strata(m) : [C[i],C[i+1],C[i+2]]; for (const v of t) { p.positions.push(...v); p.colors.push(T[0]*s,T[1]*s,T[2]*s); } };
    for (let u=0; u<N; u++) for (let v=0; v<N-u; v++) { tri(at(u,v),at(u+1,v),at(u,v+1)); if (u+v<N-1) tri(at(u+1,v),at(u+1,v+1),at(u,v+1)); }
  }
}

function den(part,p,g) {
  const stone = [soot,rock,0x695863,0x988680]; let at0 = p.positions.length/3;
  p.profile((k,i) => stone[(k+i)%4],0,-166,8,
    [[20,353,302],[235,323,260],[353,190,173,-21],[401,94,87,-38]]);
  crag(p,at0,0,60,-166,34,true);
  for (const s of sides) {
    at0 = p.positions.length/3;
    p.profile((k,i) => stone[(i+k+1)%4],s*278,-30,6,
      [[20,174,226],[163,151,189,-21],[286+39*s,81,119,-63]]);
    crag(p,at0,s*278,40,-30,26,true);
    for (let i=0; i<3; i++) {
      const x = s*(385-i*34), z = -198+i*84;
      p.beam(bone,[x,45,z],[x+51*s,238+i*47,z-37],39,0,5);
    }
    totem(p,314*s,163,301+29*s);
  }

  if (HI) {
    // 大きな面のままだった岩山に、割れた岩を積み重ねる
    const q = {face:(c,v) => p.face(c,...v)};
    for (const [x,y,z,r,h] of [[-300,70,60,128,104],[300,70,70,118,100],[-205,96,150,92,96],[222,92,152,88,92],[-352,60,-120,104,92],[360,64,-110,112,104],[-282,196,-70,112,100],[290,216,-80,104,112],[-170,268,-40,96,84],[150,300,-60,92,84],[-60,330,-110,104,78],[60,372,-170,92,66],[-228,60,-330,112,92],[0,80,-400,140,108],[230,70,-320,118,100],[-130,230,-300,120,104],[140,232,-290,124,108],[-352,34,190,52,42],[372,30,176,48,40]])
      boulder(q,stone[Math.abs(Math.round(x+z))%4],x,y,z,r,h,0x988680,x*.013+z*.007+40);
  }
  // The deep black opening slopes back, keeping the eyes visible from above.
  const arch = [[-162,21,194],[-141,171,142],[-76,247,101],
    [71,258,99],[151,169,143],[168,21,194]];
  const rim = [[-263,20,215],[-232,212,165],[-114,333,91],
    [135,321,102],[239,203,178],[274,20,208]];
  if (HI) for (let i=0; i<5; i++) {   // 奥へ暗くなる洞の内壁
    const a = arch[i], b = arch[i+1], n = 6, k = (v,t) => [v[0]*(1-.5*t),21+(v[1]-21)*(1-.35*t),v[2]-14-t*110];
    for (let j=0; j<n; j++) for (let m=0; m<4; m++) { const A=j/n, B=(j+1)/n, q=(u,t) => { const v=a.map((c,o) => c+(b[o]-c)*u), w=k(v,t), e=t<1 ? 5*sin(v[0]*.09+v[1]*.07+t*9) : 0; return m||t ? [w[0]+e,Math.max(21,w[1]+e),w[2]] : v; }; p.face(shade(0x5a4c56,.62*(1-m/4)**1.6),q(A,(m+1)/4),q(B,(m+1)/4),q(B,m/4),q(A,m/4)); }
    p.face(0x030204,[0,21,70],k(b,1),k(a,1));
  }
  at0 = p.positions.length/3;
  for (let i=0; i<5; i++) {
    const a = arch[i], b = arch[i+1], c = rim[i], d = rim[i+1];
    if (!HI) p.face(black,[0,21,194],b,a);
    p.face(stone[(i+1)%4],a,b,d,c);
    p.face(coal,c,d,[d[0],d[1],d[2]-114],[c[0],c[1],c[2]-114]);
  }
  crag(p,at0,0,100,60,30,true);
  for (const s of sides) {
    p.beam(bone,[s*101,249,119],[s*96,154,178],24,0,HI ? 16 : 5);
    if (HI) {   // 吊り上がった、縦の瞳の目
      const lid = (u,k,z) => { const x=u*33, y=s*u<0 ? -8*u*s*-1 : 0, h=k*13*Math.sqrt(Math.max(0,1-u*u))*(k>0 ? .72 : 1), c=Math.cos(s*.3), n=sin(s*.3); return [s*47+x*c-h*n,121+x*n+h*c,z]; };
      const N=16; for (let i=0; i<N; i++) { const a=i/N*2-1, b=(i+1)/N*2-1; g.face(Math.abs(a+b)/2>.62 ? 0xb01c18 : ember,lid(a,-1,150),lid(b,-1,150),lid(b,1,148),lid(a,1,148)); g.face(gold,...[[a,-1],[b,-1],[b,1],[a,1]].map(([u,k]) => { const v=lid(u*.42,k,151.5), m=lid(0,0,151.5); return [m[0]+(v[0]-m[0]),m[1]+(v[1]-m[1])*.82,151.5]; })); g.face(0x120405,...[[a,-1],[b,-1],[b,1],[a,1]].map(([u,k]) => { const m=lid(0,0,153), q=Math.sqrt(Math.max(0,1-u*u)); return [m[0]+u*3.4,m[1]+k*10*q,153]; })); }
    } else {
      g.box(ember,s*47,123,162,59,24,9,-.36,0,s*.26);
      g.patch(gold,s*47,125,171,8,17);
    }
  }
  const crown = part('crown',-212,179,-65);
  crown.profile((k,i) => stone[(i+2)%4],167,-115,6,[[50,219,185],[222,148,146],[276,78,66]]);
  crag(crown,0,0,60,-115,24);
  banner(part,crown,0,0,0,519,true);
  firePit(part,p,123,287,true);
  return 698;
}

function tent(p,x,z,h) {
  const hide = [0xcd8450,0xb7623b,0xe4a664,0xc57b49];
  p.profile((k,i) => k===1 ? wine : k===3 ? red : hide[i%4],x,z,8,
    [[20,185],[67,174],[100,164],[h-132,95],[h-65,58],[h,11]]);
  for (const s of sides) {
    p.beam(oak,[x-s*38,h-78,z],[x+s*45,h+53,z],11);
    p.beam(oak,[x+81*s,23,z+187],[x,h-99,z+99],10);
  }
  p.face(ink,[x-80,21,z+187],[x+80,21,z+187],[x,h-99,z+99]);
  for (const s of sides) {
    p.beam(bone,[x+s*91,24,z+163],[x+s*23,172,z+129],6);
    p.beam(red,[x+s*122,33,z+119],[x+s*56,h-95,z+54],9);
  }
}

function warcamp(part,p,g) {
  // Leave the front three stakes out for the path between the gateposts.
  for (let i=2; i<35; i++) {
    const a = tau*i/36, x = 414*sin(a), z = 414*cos(a);
    const gate = i===2 || i===34, h = gate ? 260 : 127+39*cos(a+PI)+i%3*13;
    p.profile(k => k ? gate ? red : honey : i%2 ? oak : 0x955334,x,z,5,
      [[17,46],[h,44],[h+67,0]]);
    if (gate) p.profile(ink,x,z,5,[[h-48,48],[h-16,48]]);
    if (i%3===2 && i<34) {
      const b = a+PI/6;
      p.beam(ink,[x,91,z],[414*sin(b),91,414*cos(b)],21);
    }
  }
  tent(p,-164,-132,357);
  const crown = part('crown',164,0,-92);
  tent(crown,0,0,413);
  banner(part,crown,-225,20,97,720);
  for (const s of sides) {
    const x = s*244, z = 95;
    for (const j of sides) p.box(oak,x+j*69,90,z,22,153,31);
    p.box(wood,x,130,z,181,22,29);
    for (let i=-1; i<=1; i++) {
      const a = x+51*i, b = a+17*s, y = 234+19*i;
      p.beam(oak,[a,22,z+42],[b,y,z+8],9);
      p.beam(steel,[b,y-8,z+8],[b+4*s,y+62,z],23,0);
      p.beam(red,[b,y-31,z+9],[b,y-6,z+9],13);
    }
  }
  p.profile(k => [ink,red,ink,bone][k],-213,233,8,
    [[23,79],[49,79],[153,91],[172,95],[181,87]]);
  for (let i=0; i<8; i++) {
    const a = i*PI/4, b = a+PI/8;
    p.beam(honey,[-213+77*sin(a),44,233+77*cos(a)],[-213+87*sin(b),157,233+87*cos(b)],7);
  }
  for (const s of sides) p.box(oak,-213+25*s,190,233,11,11,136,0,s*.36);
  firePit(part,p,60,180,false);
  return 740;
}

function fort(part,p,g) {
  const stone = 0x807987;
  p.box(soot,-46,134,-170,592,231,389);
  p.box(stone,-46,157,-170,565,174,394);
  p.box(oak,-46,308,-170,582,139,378);
  for (let i=-2; i<=2; i++) {
    const x = -46+108*i;
    p.box(wood,x,312,24,98,124,18);
    p.patch(ink,x,321,34,27,63);
    p.box(rock,x,117,32,98,48,17);
  }
  p.box(ink,-46,245,-170,614,36,414);
  p.box(wood,-46,382,-170,632,34,430);
  p.box(ink,-46,286,-369,178,211,14);
  p.box(red,-46,291,-379,92,92,9,0,0,PI/4);
  p.box(ink,-46,291,-385,19,73,6);
  for (let i=-2; i<=2; i++) p.box(oak,-46+i*93,398,-152,6,4,370);
  for (const s of sides) {
    p.box(oak,-46+297*s,307,-170,26,160,401);
    p.box(ink,-46+311*s,307,-170,6,113,126);
    p.box(red,-46+315*s,308,-170,5,74,74,PI/4);
    for (let i=-1; i<=1; i++) p.box(soot,-46+279*s,427,-170+165*i,68,71,89);
    for (let i=0; i<3; i++) {
      const x = (150+i*91)*s;
      p.box(i%2 ? rock : soot,x,105,274,90,172,99);
      p.box(stone,x,210,274,87,65,102);
      p.beam(ink,[x,235,274],[x,315,303],34,0);
    }
    p.box(oak,137*s,151,289,56,268,76);
    p.box(ink,137*s,92,289,62,33,83);
    p.beam(oak,[203*s,165,322],[203*s,243,371],14);
    p.beam(ink,[203*s,217,355],[203*s,249,374],21,32,6);
    g.box(red,137*s,167,330,29,93,8);
  }
  p.box(ink,0,271,295,349,55,83);
  p.box(wine,0,276,338,325,36,9);
  for (let i=-2; i<=2; i++) p.beam(iron,[i*44,246,283],[i*44,176,288],24,0);
  p.box(ink,0,281,346,68,68,12,0,0,PI/4);
  g.diamond(red,0,281,354,39,68);
  const fire = part('fire',0,244,371,'root',true);
  for (const s of sides) {
    fire.profile(orange,s*203,0,5,[[0,28],[33,39],[112,0,0,12]]);
    fire.beam(gold,[203*s,0,22],[203*s,70,37],24,0);
  }

  const crown = part('crown',-164,398,-142);
  for (const s of sides) {
    for (const j of sides) crown.box(oak,s*121,95,j*114,36,192,36);
    crown.beam(wood,[-121,9,s*114],[121,131,s*114],21);
    crown.box(ink,0,216,s*138,327,31,25);
    crown.box(oak,156*s,216,0,22,29,288);
    for (const j of sides) crown.box(wood,150*s,186,136*j,26,93,24);
  }
  crown.box(wood,0,141,0,347,36,305);
  crown.box(wine,0,119,0,324,22,290);
  crown.box(ink,0,173,151,99,120,12);
  crown.diamond(red,0,176,158,66,88);
  banner(part,crown,-68,147,-36,315);
  crown.beam(ink,[339,0,18],[339,311,18],14);
  const flag = part('pennant',339,0,18,'crown');
  if (HI) { const Z=(x,y)=>8*Math.sin(x*.05+y*.006)*Math.min(1,x/50), f=(c,v)=>flag.face(c,...v); sheet(f,ink,[[0,120],[180,120],[180,258],[0,258]],16,8,Z,1); sheet(f,red,[[0,195],[180,195],[180,231],[0,231]],16,2,Z,1.9); sheet(f,red,[[52,167],[81,132],[110,167],[81,202]],5,5,Z,2.6); hem(f,wine,[[0,120],[180,120],[180,258],[0,258]],Z,1.6); } else {
  flag.box(ink,90,189,0,180,137,6);
  flag.box(red,91,213,0,182,36,9);
  flag.diamond(red,81,167,4,59,69); }

  // An unfinished ram on its wheeled chassis, with the front yoke still open.
  p.box(oak,340,74,7,154,29,319);
  for (const s of sides) {
    for (const z of [-96,106]) {
      p.beam(ink,[340+s*71,62,z],[340+s*99,62,z],46,46,8);
      p.beam(honey,[340+s*99,62,z],[340+s*104,62,z],25,25,6);
      p.box(wood,340+63*s,132,z,23,123,27);
    }
  }
  p.box(oak,340,200,-96,167,23,31);
  p.beam(wood,[340,138,-159],[340,138,170],49,49,8);
  for (const z of [-117,107]) p.beam(iron,[340,138,z],[340,138,z+21],54,54,8);
  p.beam(ink,[340,138,151],[340,138,206],55,35,8);
  p.diamond(red,340,138,207,28,45);
  return 860;
}

function truck(p,g) {
  const x = 226;
  p.box(ink,x,84,178,164,61,314);
  p.profile(k => k ? iron : coal,x,175,4,[[80,163,240],[147,144,232],[176,128,198]]);
  if (HI) outpostTruck(p,x); else {
    p.box(coal,x,188,157,177,72,127);
    p.box(ink,x,216,164,183,51,137);
  }
  p.box(iron,x,246,158,193,23,163);
  p.box(red,x,259,158,51,6,159);
  p.box(wine,x,180,283,51,10,93);
  p.box(ink,x,128,341,193,65,18);
  p.box(steel,x,88,351,215,22,25);
  for (const s of sides) {
    for (const z of [76,272]) {
      p.beam(black,[x+77*s,70,z],[x+122*s,70,z],53,53,8);
      p.beam(iron,[x+122*s,70,z],[x+127*s,70,z],29,29,6);
    }
    if (!HI) {
      p.box(ink,x+98*s,149,169,33,22,297);
      p.box(red,x+93*s,196,156,8,21,72);
    }
    g.patch(ember,x+63*s,137,351,47,23);
  }
  for (let i=-1; i<=1; i++) p.patch(iron,x+21*i,124,351,11,41);
}

function outpost(part,p,g) {
  function sandbag(x,y,z,w,d,i) {
    if (HI) {
      // 中身の重みでつぶれ、口を縛った袋
      const c = i%2 ? 0xb3976a : 0xd3b988, n = 24, m = 9, long = w>d, at = (k,j) => { const v = -Math.PI/2+Math.PI*k/m, a = tau*j/n, C = Math.cos(a), S = Math.sin(a), e = q => Math.sign(q)*Math.abs(q)**.62, r = Math.max(.02,Math.cos(v))**.5; return [x+w*.7*e(C)*r,Math.max(y,y+27+31*Math.sin(v)+2*Math.sin(a*2+i)*Math.cos(v)),z+d*.7*e(S)*r]; };
      for (let k=0; k<m; k++) for (let j=0; j<n; j++) p.face(shade(c,.95+.07*Math.sin(tau*j/n*2+k*.6+i)),at(k,j),at(k+1,j),at(k+1,j+1),at(k,j+1));
      for (const s of sides) { const q = long ? [x+s*w*.68,y+30,z] : [x,y+30,z+s*d*.68]; rope(p,shade(c,.7),[-1,-.4,.4,1].map(u => long ? [q[0]+s*(3-2*u*u),q[1]+4*u,z+u*d*.3] : [x+u*w*.3,q[1]+4*u,q[2]+s*(3-2*u*u)]),2.2,5); }
      return;
    }
    p.profile(i%2 ? 0xb3976a : 0xd3b988,x,z,4,
      [[y,w-14,d-14],[y+12,w,d],[y+43,w,d],[y+55,w-18,d-18]]);
  }
  for (const s of sides) {
    for (let j=0; j<2; j++) {
      for (let i=0; i<4; i++)
        sandbag((391+j*4)*s,20+j*53,-228+i*129+j*34,62,90,i+j);
      if (s<0) for (let i=0; i<2; i++)
        sandbag(-295+i*128+j*26,20+j*53,318,89,61,j);
    }
  }

  // Corrugated shell with a recessed firing slit and red roof stripe.
  p.box(soot,61,59,-184,581,78,373);
  p.box(iron,61,167,-184,548,189,345);
  p.box(ink,61,179,-5,502,62,29);
  g.patch(red,61,174,11,456,15);
  for (const x of [-107,118,259]) p.box(coal,x,174,14,19,73,11);
  p.box(ink,61,263,-184,598,39,386);
  p.box(iron,61,286,-184,582,14,376);
  for (let i=-7; i<=7; i++) {
    const x = 61+i*39;
    p.box(0x8590a0,x,296,-184,17,15,375);
    p.box(steel,x,116,-9,13,59,15);
  }
  p.box(red,158,305,-184,103,8,381);
  p.box(ink,158,311,-188,97,8,97,0,PI/4);
  p.box(red,158,317,-188,29,6,71);
  p.box(red,158,277,10,103,61,9);

  if (HI) outpostShed(p);
  const crown = part('crown',-292,24,-135);
  if (HI) { outpostMast(crown); beaconCage(crown); } else {
  for (const s of sides) {
    crown.beam(steel,[s*68,0,0],[s*16,613,0],15,9);
    crown.beam(iron,[s*63,0,-84],[s*16,613,0],14,9);
  }
  for (let i=0; i<6; i++) {
    const a = (68-i*9)*(i%2 ? 1 : -1);
    crown.beam(i%2 ? red : silver,[a,i*102,0],[-a,102+i*102,0],10);
    if (i>2) crown.box(i%2 ? red : steel,0,i*102+38,0,181-i*11,13,19);
  }
  crown.box(ink,0,639,0,26,159,26);
  crown.box(red,0,692,0,105,19,19);
  }
  crown.profile(ink,0,0,6,[[708,42],[732,42]]);
  part('beacon',0,731,0,'crown',true).profile(HI ? k => k%2 ? 0xff5a42 : 0xc91a16 : ember,0,0,HI?32:6,HI?[...Array.from({length:9},(_,k) => [k*4,k%2?36.6:35.4]),[40,34],[46,32],[54,25],[59,15],[61,4]]:[[0,36],[45,36],[59,22]]);

  p.profile(ink,-58,-75,8,[[295,68],[323,64],[342,33],[392,32]]);
  const lamp = part('lamp',-58,401,-75);
  lamp.beam(coal,[0,0,-74],[0,0,42],57,76,8);
  lamp.beam(red,[0,0,21],[0,0,47],79,79,8);
  if (HI) outpostLamp(lamp);
  const lens = part('lens',0,0,0,'lamp',true);
  lens.beam(0xfff3ad,[0,0,47],[0,0,52],66,65,8);
  const beam = part('shaft',0,0,0,'lamp',true);
  if (HI) for (let k=0; k<5; k++) {   // 幾重もの円すいを重ね、縁と先を闇へ溶かす
    const w=1-k*.17, n=40, m=16, c=[1,.9,.6], q=(i,j) => { const t=j/m, r=w*(58+52*t), a=i/n*tau; return [[r*sin(a),r*cos(a),52+470*t],(1-t)**1.6*.42]; };
    for (let i=0; i<n; i++) for (let j=0; j<m; j++) for (const [u,v] of [[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]]) { const [v3,l]=q(u,v); beam.positions.push(...v3); beam.colors.push(...c.map(e => e*l)); }
  } else {
  beam.beam(0xffe692,[0,0,52],[0,0,490],58,99,8);
  beam.beam(0xfff8c9,[0,0,54],[0,0,478],39,60,6);
  }

  for (const [x,z] of [[-284,56],[-159,70],[-234,157]]) {
    p.profile(k => [wine,ink,red,ink,wine][k],x,z,6,
      [[20,54],[49,54],[63,57],[132,55],[147,57],[175,54]]);
    p.profile(iron,x,z,6,[[175,54],[183,54]]);
    p.diamond(bone,x,98,z+53,42,49);
    p.box(ink,x+22,186,z,17,7,17);
  }
  truck(p,g);
  return 814;
}

// Segmented hollow rings. The gaps and paired aerials make rotation legible.
function arc(p,c,x,y,z,r,w,h,start,count,n) {
  const v = (i,d,b) => [x+sin(i*tau/n)*d,y+b,z+cos(i*tau/n)*d];
  for (let i=start; i<start+count; i++) {
    const a = v(i,r,0), b = v(i+1,r,0), d = v(i+1,r-w,0), e = v(i,r-w,0);
    const f = v(i,r,h), j = v(i+1,r,h), k = v(i+1,r-w,h), l = v(i,r-w,h);
    p.face(c,a,b,j,f);
    p.face(c,d,e,l,k);
    p.face(c,f,j,k,l);
    p.face(c,e,d,b,a);
    if (i===start) p.face(c,e,a,f,l);
    if (i===start+count-1) p.face(c,b,d,k,j);
  }
}

function hive(part,p,g) {
  const z = -108;
  p.profile(k => [ink,iron,coal,ink,coal,iron,ink][k],0,z,8,
    [[20,331],[74,319],[112,231],[274,220],[323,287],[446,284],[524,168],[591,121]]);
  for (const y of HI ? [133,244] : [133,244,396]) {
    const r = y===396 ? 290 : 234;
    g.profile(ember,0,z,8,[[y,r],[y+20,r]]);
  }
  if (HI) hiveBody(p,g,z);
  for (let i=0; i<8; i++) {
    const a = i*PI/4, x = sin(a), d = cos(a);
    if (!HI) p.beam(ink,[303*x,29,z+303*d],[245*x,357,z+245*d],55,33);
    p.box(soot,270*x,381,z+270*d,89,163,54,0,a);
    g.box(red,273*x,472,z+273*d,55,20,40,0,a);
    if (i%2) {
      p.beam(ink,[266*x,351,z+266*d],[314*x,575,z+314*d],49,0);
      g.beam(ember,[305*x,390,z+305*d],[322*x,495,z+322*d],16,8);
    }
  }
  p.box(black,0,375,179,173,139,43,0,0,PI/4);
  g.diamond(ember,0,374,203,121,127);
  g.diamond(bone,0,374,205,19,88);

  const crown = part('crown',0,551,z);
  crown.profile(k => [ink,wine,coal][k],0,0,8,[[0,95],[85,86],[112,66],[195,26]]);
  const ring = part('ring',0,95,0,'crown');
  const signal = part('signal',0,0,0,'ring',true);
  if (HI) { hiveCrown(crown); hiveRing(ring,signal); }
  for (const s of sides) {
    const start = s<0 ? 1 : 13;
    arc(ring,ink,0,-13,0,260,52,35,start,10,24);
    arc(signal,ember,0,22,0,252,26,9,start,10,24);
    ring.box(iron,s*125,0,0,233,23,32);
    ring.beam(ink,[s*234,0,0],[s*234,119,0],34,14);
    signal.beam(red,[s*234,108,0],[s*234,148,0],19,0);
    const x = s*238;
    p.profile(k => k ? iron : ink,x,238,8,[[20,166],[57,162],[71,142]]);
    p.profile(coal,x,238,8,[[71,126],[78,126]]);
    for (let i=0; i<4; i++) arc(g,red,x,76,238,132,19,7,i*4,3,16);
    for (const j of sides) p.box(steel,x+38*j,80,238,17,5,108);
    p.box(steel,x,80,238,65,5,17);
  }
  const drone = part('drone',292,647,205);
  const eye = part('eye',0,0,0,'drone',true);
  if (HI) return 794;   // 見張りのドローンは、戦いに出る敵のドローンと同じ形（assemble で載せる）
  drone.profile(k => [ink,red,coal][k],0,0,6,[[-43,36,55],[-7,72,83],[9,72,83],[38,41,46]]);
  drone.box(ink,0,-19,68,67,41,47);
  eye.patch(ember,0,-18,93,53,18);
  for (const s of sides) for (const j of sides) {
    const x = 91*s, d = 73*j;
    drone.beam(ink,[0,0,0],[x,12,d],19,13);
    drone.profile(iron,x,d,6,[[-16,25],[19,41],[31,41]]);
    eye.profile(red,x,d,6,[[31,30],[37,30]]);
    eye.beam(ember,[x,-14,d],[x,-59,d],21,0);
  }
  return 794;
}
