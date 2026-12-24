// Dimensions in thousandths of a tile. The open side faces +Z.
import * as THREE from 'three';
import { glassy } from './pane.js';
import { trim } from './models.js';
import { split, ripple } from './soft.js';
import { HI } from './detail.js';
import { fineLoft, kindAttr, dress } from './refine.js';
import { kindly } from './rear.js';
import { crafted, flameify, roundRings, crease } from './detail.js';

export const OUTPOSTS = {
  outpost_stake:   {name:'開拓の標柱'},
  outpost_tower:   {name:'開拓の見張り塔'},
  outpost_station: {name:'開拓測量所'},
  outpost_beacon:  {name:'開拓ビーコン'},
};

const builders = { outpost_stake: stake, outpost_tower: tower, outpost_station: station, outpost_beacon: beacon };
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const teal = 0x247983, jade = 0x54c6be, slate = 0x385673, glass = 0x69c7df;
const brass = 0xcc8023, gold = 0xffb51e, honey = 0xffd35c, cream = 0xfff4ca, white = 0xf7fbff;
const stone = [0x998e80,0xb6aa95,0x837e79,0xd2c5aa,0xa69d8f];
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85})); if (HI) glassy(matte, [0x69c7df], 1.5, 1);
const glow = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});
const cloth = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
const hologram = cloth.clone();
hologram.transparent = true;
hologram.opacity = .82;
hologram.depthWrite = false;

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

// Circular section perpendicular to X.
function axle(x,y,z,r,n) {
  return ring(0,0,0,r,n).map(([u,,v]) => [x,y+v,z+u]);
}

class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(color, points) {
    const rgb = this.color.setHex(color).toArray();
    for (let i=2; i<points.length; i++) {
      this.positions.push(...points[0], ...points[i-1], ...points[i]);
      this.colors.push(...rgb, ...rgb, ...rgb);
    }
  }

  // Wind each section counterclockwise as seen from the last section.
  loft(color, rings, cap=null, base=null) {
    if (fineLoft(this,color,rings,cap,base)) return;
    { const R_ = roundRings(rings); if (R_) { rings = R_; if (typeof color === 'function') { const f_ = color; color = (k,i) => f_(k,Math.floor(i/4)); } } }
    if (base != null) this.face(base,rings[0].slice().reverse());
    for (let i=1; i<rings.length; i++) {
      const a = rings[i-1], b = rings[i];
      const c = Array.isArray(color) ? color[i-1] : color;
      for (let j=0; j<a.length; j++) {
        const k = (j+1)%a.length;
        this.face(c,[a[j],a[k],b[k],b[j]]);
      }
    }
    if (cap != null) this.face(cap,rings.at(-1));
  }

  box(color,x,y,z,w,h,d) {
    this.loft(color,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],color,color);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    crease(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// The compass star and the hems are sewn into the same surface as the field.
// Each column runs from the lower edge to the upper edge of the flag.
function flag(x,y,z,w,h,style) {
  const p = new Part();
  const hide = style==='hide', holo = style==='holo';
  const columns = [0,.065,.14,.285,.36,.435,.58,.67,.74,1];
  const star = [0,0,0,.085,.34,.085,0,0,0,0];
  // 細かい旗は、まず平らな型紙（u=長さ, v=幅）で割り、それから布の曲面へ載せる
  const shape = ([u,v]) => {
    const taper = hide ? 1-.97*u : holo ? 1-.68*u : 1;
    const notch = style==='fork' ? .23*(1-2*Math.abs(v))*Math.max(0,u-.74)/.26 : 0, a = u-notch;
    return [x+w*a,y+h*(taper*v-.09*sin(PI*a)),z+38*a-48*taper*v*Math.min(1,6*a)];
  };
  let prev;
  columns.forEach((u,i) => {
    const taper = hide ? 1-.97*u : holo ? 1-.68*u : 1;
    const row = v => {
      if (HI) return [u,v*.6,0];
      const notch = style==='fork' && u===1 ? .23*(1-2*Math.abs(v)) : 0;
      const a = u-notch;
      return [x+w*a,y+h*(taper*v-.09*sin(PI*a)),z+38*a-48*taper*v*Math.min(1,6*a)];
    };
    const edge = star[i]*(hide ? .75 : 1);
    const col = [-.5,-.44,-.4,-edge,edge,.4,.44,.5].map(row);
    if (prev) {
      const field = i===1 ? cream : [gold,0xffc031,0xf5a31b,0xffb21b][i%4];
      const colors = [honey,brass,field,cream,field,brass,honey];
      for (let j=0; j<7; j++) {
        if (holo && (j===1 || j===5)) continue;
        const a = prev[j], b = col[j], c = col[j+1], d = prev[j+1];
        if (b[1]!==c[1]) p.face(colors[j],[a,b,c]);
        if (a[1]!==d[1]) p.face(colors[j],[a,c,d]);
      }
    }
    prev = col;
  });

  // Two quadrature waves make a travelling ripple. Only the weights change
  // at runtime, so flags can share buffers even at different animation times.
  if (HI) {
    const [P,C] = split(p.positions,p.colors,.05);
    p.colors = C;
    p.positions = [];
    for (let i=0; i<P.length; i+=3) p.positions.push(...shape([P[i],P[i+1]/.6]));
    const {position,color} = ripple(p.positions,C,(px,py) => {
      const u = (px-x)/w;
      return [u,7.6*u+(py-y)/h*.8,50*u,14*u];
    });
    const g = p.geometry();
    g.morphTargetsRelative = true;
    g.morphAttributes.position = position.map(a => new THREE.BufferAttribute(a,3));
    if (!holo) g.morphAttributes.color = color.map(a => new THREE.BufferAttribute(a,3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
  const g = p.geometry(), pos = g.attributes.position;
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [0,PI/2].map(phase => {
    const wave = new Float32Array(pos.count*3);
    for (let i=0; i<pos.count; i++) {
      const u = (pos.getX(i)-x)/w, a = phase-7*u;
      wave[i*3+1] = 16*u*cos(a);
      wave[i*3+2] = 54*u*sin(a);
    }
    return new THREE.BufferAttribute(wave,3);
  });
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function createOutpost(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'outpost_stake';
  if (!cache.has(key)) {
    const body = new Part(), light = new Part();
    const {banner,at} = builders[key](body,light);
    if (key==='outpost_stake') dress(body,14);
    if (key==='outpost_beacon') { dress(body,9,30); if (HI) body.kinds = [[0,body.positions.length/3,9]]; }
    cache.set(key,{body:body.geometry(),banner,light:light.geometry(),at});
  }
  const {body,banner,light,at} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  function add(g,material) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = material===matte;
    root.add(mesh);
    return mesh;
  }
  add(body,matte);
  const orbit = key==='outpost_beacon', lamp = key==='outpost_station';
  const sail = add(banner,orbit ? hologram : cloth);
  const lit = add(light,lamp ? glow.clone() : glow);
  lit.position.set(...at); if (!orbit && !lamp) flameify(lit);
  group.userData.height = body.boundingBox.max.y*.001;
  group.userData.animate = t => {
    const a = t*3.6;
    sail.morphTargetInfluences[0] = sin(a);
    sail.morphTargetInfluences[1] = cos(a);
    if (orbit) lit.rotation.y = t*1.8;
    else if (lamp) lit.material.color.setScalar(.92+.32*sin(t*3));
    else {
      const f = .97+.11*sin(13*t)+.06*sin(23*t);
      lit.scale.set(1.42-.42*f,f,1+.08*sin(17*t));
      lit.rotation.y = .32*sin(7*t);
    }
  };
  group.userData.animate(0);
  return trim(key,group);
}

// A low clearing keeps the small props legible against the terrain.
function clearing(p,r,side,top) {
  p.loft(side,[ring(0,0,0,r,12),ring(0,16,0,r-14,12)],top);
}

function fire(p) {
  for (const [x,z,h,r] of [[-40,3,101,37],[34,-9,128,35],[0,7,166,47],[6,42,91,30]]) {
    p.loft([z>10 ? honey : 0xff9020,z>10 ? cream : 0xffd237],
      [ring(x,0,z,r*.8,5),ring(x,34,z,r,5),ring(x+21,h,z,3,5)],cream);
  }
}

function stake(p,light) {
  clearing(p,408,0x97714c,0xc39761);
  for (let i=0; i<14; i++) {
    const a = i*PI/7, x = 363*sin(a), z = 363*cos(a), h = 85+28*cos(5*a);
    p.loft(stone[i%5],[ring(x,0,z,54,5),ring(x,43,z,51,5),
      ring(x+9,h,z,32,5)],stone[(i+1)%5]);
  }

  // Carved bird with stepped wings, a hooked beak and painted eyes.
  const x = -126, z = -48;
  const shaft = [[16,112],[95,99],[130,86],[345,69],[381,83],[420,78],
    [537,74],[571,65],[753,53],[782,55],[1068,39],[1100,43],[1160,7]];
  p.loft([bark,rope,timber,teal,rope,bark,pine,timber,rope,bark,rope,pine],
    shaft.map(([y,r]) => ring(x,y,z,r,8)),cream);
  p.box(bark,x,626,z,230,57,47);
  for (const s of signs) {
    for (let i=0; i<3; i++) {
      const u = x+s*(113+i*54);
      p.loft([teal,cream,bark],[rect(u,470+i*36,z,40,38),rect(u,592+i*24,z,55,52),
        rect(u,616+i*24,z,55,52),rect(u,661+i*24,z,56,57)],pine,teal);
    }
    p.box(oak,x+s*43,651,z+62,72,73,39);
    p.box(cream,x+s*43,647,z+84,50,46,12);
    p.box(teal,x+s*40,647,z+92,24,28,9);
    p.box(pine,x+s*43,694,z+63,85,22,64);
  }
  p.loft(gold,[rect(x,544,z+129,8,12),rect(x,631,z+91,61,109)],honey);
  p.face(cream,[[x,153,z+78],[x+42,247,z+75],[x,329,z+69],[x-42,247,z+75]]);

  // Hide shelter. The rafters extend above the ridge.
  p.box(bark,158,27,-78,246,22,248);
  p.box(rope,158,40,-51,215,6,154);
  for (const u of [32,284]) {
    p.box(oak,u,144,-38,23,258,22);
    p.loft(timber,[rect(u,16,-224,25,33),rect(u,295,-10,22,32)],pine);
  }
  p.box(bark,158,249,-38,344,25,27);
  for (let i=0; i<5; i++) {
    const u = 38+i*60;
    p.loft(i%2 ? 0xeab573 : 0xf5ca89,[rect(u,24,-224,60,34),
      rect(u,262,-38,60,36)],rope,bark);
    p.loft([i%2 ? teal : rope,i%2 ? pine : rope],[rect(u,171+i%2*10,72,53,15),
      rect(u,196,68,60,24),rect(u,262,-38,60,36)],rope);
  }
  for (const s of signs) {
    p.loft(bark,[-109,109].map(u => axle(42+u,51,208+s*.47*u,22,6)),pine,pine);
  }
  fire(light);
  return {banner:flag(x+33,920,z,503,305,'hide'),at:[42,59,208]};
}

function crate(p,x,y,z) {
  p.box(timber,x,y,z,123,111,116);
  for (const s of signs) {
    p.box(pine,x+51*s,y,z,19,119,124);
    p.box(bark,x,y+47*s,z+59,90,16,9);
  }
  p.loft(rope,[rect(x-39,y-44,z+64,22,9),rect(x+39,y+44,z+64,22,9)]);
}

function tower(p,light) {
  clearing(p,416,0x8f6942,0xc6a06a);
  const x = -113, z = -105;
  // Sloping courses of ashlar, with joints staggered on alternate rows.
  for (let i=0; i<4; i++) {
    const y = 75*i, w = 416-22*i;
    const a = rect(x,y,z,w,w), b = rect(x,y+75,z,w-22,w-22);
    for (let j=0; j<4; j++) {
      const k = (j+1)%4;
      const point = (row,t) => row[j].map((v,n) => v+(row[k][n]-v)*t);
      const joints = i%2 ? [0,.17,.5,.83,1] : [0,.33,.67,1];
      for (let m=1; m<joints.length; m++) {
        const l = joints[m-1], r = joints[m];
        p.face(stone[(i+2*m+j)%5],[point(a,l),point(a,r),point(b,r),point(b,l)]);
      }
    }
  }
  p.box(stone[3],x,316,z,364,39,364);
  p.box(oak,x,132,95,165,216,37);
  for (let i=-1; i<=1; i++) p.box(timber,x+42*i,125,115,38,184,11);
  for (const y of [70,177]) p.box(iron,x,y,125,132,17,9);
  p.box(rope,x,244,90,202,32,61);
  for (let i=0; i<3; i++) p.box(stone[1+i],x,27,160+i*82,194-i*18,24,67);

  // Battered timber frame, lookout deck and open rails.
  p.box(oak,x,681,z,444,51,444);
  p.box(pine,x,711,z,465,20,465);
  for (const s of signs) {
    for (const t of signs) {
      p.loft(bark,[rect(x+s*130,330,z+t*130,57,57),rect(x+s*155,672,z+t*155,58,58)]);
      p.box(timber,x+s*202,785,z+t*202,39,146,39);
      p.loft(timber,[rect(x+t*130,337,z+s*130,44,26),rect(x-t*151,662,z+s*151,44,26)]);
      p.loft(timber,[rect(x+s*130,337,z+t*130,26,44),rect(x+s*151,662,z-t*151,26,44)]);
    }
    p.box(pine,x,832,z+s*202,418,28,27);
    p.box(pine,x+s*202,832,z,27,28,418);
  }
  // A small shield hangs from the forward rail.
  p.loft([brass,teal,gold],[rect(x,606,136,10,13),rect(x,663,131,139,15),
    rect(x,804,116,139,21),rect(x,842,116,149,23)],honey);
  p.face(cream,[[x,658,141],[x+39,730,134],[x,784,130],[x-39,730,134]]);
  const bx = -218;
  p.loft([iron,brass,iron,gold],[[718,75],[761,42],[795,46],[888,114],[912,118]]
    .map(([y,r]) => ring(bx,y,z,r,8)),brass);
  fire(light);
  p.box(bark,-62,967,8,36,507,36);
  p.loft([brass,gold],[ring(-62,1202,8,29,6),ring(-62,1235,8,38,6),
    ring(-62,1290,8,4,6)],honey);

  for (const s of signs) {
    const u = s*364;
    for (const v of [-305,-35,235]) p.box(bark,u,92,v,41,184,41);
    for (const y of [67,145]) p.box(timber,u,y,-35,23,29,550);
  }
  p.box(timber,0,144,-305,730,30,24);
  crate(p,132,76,211);
  crate(p,267,76,216);
  crate(p,202,195,211);
  return {banner:flag(-46,1060,8,462,272,'fork'),at:[bx,913,z]};
}

function hut(p) {
  const x = 162, z = -144, brick = 0xb96c43;
  p.box(stone[0],x,38,z,397,67,365);
  kindly(p,3,() => p.box(brick,x,190,z,374,252,336));
  for (let i=0; i<5; i++) {
    const y = 89+i*49;
    for (const s of signs) {
      const w = (i%2 ? 45 : 80);
      if (!HI) p.box(i%2 ? 0xde9962 : 0xd8854f,x+s*(190-w/2),y,11,w,42,31);
      if (!HI) p.box(0xd8854f,x+s*187,y,-160+i%3*61,7,41,72);
    }
  }
  p.box(cream,81,173,32,115,218,21);
  p.box(teal,81,163,45,90,198,10);
  p.box(gold,110,157,52,14,14,11);
  p.box(steel,81,38,78,144,52,85);
  p.box(slate,245,195,31,135,122,20);
  for (const s of signs) p.box(glass,245+30*s,195,42,49,96,5);
  p.box(cream,245,129,41,156,18,38);
  p.box(slate,352,190,-131,12,116,160);
  p.box(glass,359,190,-131,4,91,137);
  // Gable ends and raised seams on the metal roof.
  const gable = u => [[u,308,24],[u,308,-312],[u,425,z]];
  kindly(p,3,() => p.loft(brick,[-25,349].map(gable),brick,brick));
  for (const s of signs) {
    const roof = (u,w,h) => [rect(u,303+h,z+s*191,w,44),rect(u,434+h,z,w,44)];
    p.loft(teal,roof(x,433,0),teal,slate);
    for (let i=-2; i<=2; i++) p.loft(0x48969a,roof(x+i*94,11,7),jade);
  }
  p.box(jade,x,438,z,450,23,43);
  kindly(p,3,() => p.box(brick,288,398,-215,63,136,56));
  p.box(stone[1],288,466,-215,85,24,77);
  if (!HI) return;
  // 横の窓：桟、石のまぐさと窓台。
  for (const v of [-162,-100]) p.box(slate,363,190,v,5,92,6);
  p.box(slate,363,190,-131,5,5,138);
  p.box(stone[1],357,259,-131,17,19,186); p.box(stone[1],360,124,-131,24,14,190);
  // 裏の壁：開いた鎧戸の窓、雨水の樽、軒下に積んだ薪。
  const w=212, b=-312;
  p.box(slate,w,196,b-3,98,108,10); p.box(glass,w,196,b-8,82,92,4);
  p.box(slate,w,196,b-11,6,92,5); p.box(slate,w,196,b-11,82,6,5);
  p.box(stone[1],w,258,b-6,122,18,18); p.box(stone[1],w,136,b-9,126,14,26);
  for (const s of signs) {
    kindly(p,1,() => { p.box(teal,w+s*76,196,b-8,46,108,9); for (let i=0; i<6; i++) p.box(0x48969a,w+s*76,155+i*16.5,b-14,34,5,5); });
  }
  const br=[[4,31],[22,36],[45,39],[70,36],[90,31]];
  kindly(p,1,() => p.loft(timber,br.map(([y,r]) => ring(30,y,b-46,r,16)),bark));
  for (const y of [22,70]) p.loft(iron,[ring(30,y-4,b-46,38,16),ring(30,y+4,b-46,38,16)]);
  p.loft(0x3f7fa0,[ring(30,91,b-46,27,16),ring(30,92,b-46,26,16)],0x3f7fa0);
  kindly(p,1,() => { for (let r=0; r<4; r++) for (let i=0; i<6-r%2; i++) {
    const X=136+i*26+(r%2)*13, Y=16+r*22, R=11.5+((i*5+r*3)%4)*.5, cut=z => ring(0,0,0,R,9).map(([u,,v]) => [X+u,Y+v,z]);
    const A=cut(b-10), B=cut(b-62-((i*7+r)%3)*4), c=(i+r)%3 ? bark : oak;
    for (let k=0; k<9; k++) { const n=(k+1)%9; p.face(c,[A[n],B[n],B[k],A[k]]); }
    p.face(pine,B);
  } });
}

function station(p,light) {
  clearing(p,415,stone[0],0xcbb594);
  hut(p);
  const x = -143, z = -25;
  p.loft([steel,slate,brass,silver,gold,honey],[[16,80],[68,80],[124,42],
    [158,38],[1173,18],[1214,39],[1250,9]].map(([y,r]) => ring(x,y,z,r,8)),cream);

  // Two sagging telegraph lines to the insulators on the hut.
  p.box(bark,-286,319,-268,45,638,45);
  p.box(timber,-286,583,-268,37,36,247);
  p.box(bark,53,440,-228,28,176,30);
  p.box(timber,53,496,-228,32,27,235);
  for (const s of signs) {
    const v = -268+s*93;
    p.box(jade,-286,627,v,31,54,32);
    p.box(jade,53,530,v+40,31,54,32);
    const cable = [];
    const N = HI ? 14 : 6;
    for (let i=0; i<=N; i++) {
      const u = i/N;
      cable.push(axle(-286+339*u,643-95*u-85*sin(PI*u),v+40*u,HI?4.5:7,HI?10:4));
    }
    p.loft(iron,cable);
  }

  // Brass surveying telescope on splayed wooden legs.
  for (let i=0; i<3; i++) {
    const a = i*2*PI/3+.3;
    p.loft(timber,[rect(191+118*sin(a),0,236+118*cos(a),25,26),
      rect(191+20*sin(a),221,236+20*cos(a),19,21)]);
  }
  p.loft([slate,brass],[ring(191,205,236,47,6),ring(191,231,236,49,6),
    ring(191,276,236,22,6)],brass);
  p.loft([iron,gold,brass,slate],[[97,20],[135,22],[226,33],[255,43],[278,43]]
    .map(([u,r]) => axle(u,280+(u-191)*.17,236,r,8)),glass,iron);

  const lx = -307, lz = 182;
  p.box(slate,lx,184,lz,29,368,29);
  p.box(brass,lx,355,lz,87,20,87);
  p.loft(slate,[rect(lx,450,lz,115,115),rect(lx,499,lz,26,26)],brass,slate);
  for (const s of signs) for (const t of signs) p.box(slate,lx+s*35,407,lz+t*35,10,90,10);
  light.box(honey,0,0,0,68,91,68);
  return {banner:flag(x+16,1031,z,514,301,'square'),at:[lx,407,lz]};
}

function pod(p) {
  // Chamfered prefab with a continuous tinted window band.
  const shell = (y,w,d) => ring(0,y,0,1,8).map(([x,,z]) => [180+x*w,y,-149+z*d]);
  p.loft([slate,white,gold,slate,glass,white,silver],
    [shell(23,159,156),shell(70,207,189),shell(142,207,189),
      shell(164,207,189),shell(182,205,188),shell(266,205,188),
      shell(305,207,189),shell(363,148,133)],white);
  p.box(slate,114,165,22,134,267,37);
  p.box(silver,114,158,45,103,235,14);
  p.box(teal,114,213,55,76,44,7);
  p.box(gold,114,296,42,146,20,39);
  p.box(steel,114,50,85,147,31,76);
  p.box(steel,202,369,-141,132,14,125);
  for (let i=-1; i<=1; i++) p.box(slate,202,377,-141+i*33,99,6,15);

  // Tilted solar array with silver rails between the cells.
  p.box(steel,218,97,222,38,126,32);
  p.loft(white,[rect(218,96,326,297,34),rect(218,235,146,297,34)],silver,steel);
  for (let i=-2; i<=2; i++) {
    for (let j=0; j<3; j++) {
      const u = 218+i*56, v = 338-56*j, y = 101+43*j;
      p.loft((i+j)%2 ? 0x3668a0 : 0x28497f,[rect(u,y,v,51,17),rect(u,y+39,v-51,51,17)],glass);
    }
  }
}

function beacon(p,light) {
  p.loft([slate,silver],[ring(0,0,0,437,8),ring(0,24,0,437,8),
    ring(0,41,0,416,8)],0x90a6ba);
  pod(p);
  const x = -151, z = 4;
  const mast = [[41,154],[76,154],[103,126],[148,116],[201,82],[592,57],
    [654,90],[693,97],[725,55],[824,55],[853,72],[880,61],[1176,25],[1223,31],[1290,6]];
  p.loft([slate,white,gold,silver,white,silver,gold,slate,honey,slate,gold,white,gold,cream],
    mast.map(([y,r]) => ring(x,y,z,r,8)),cream);
  for (const s of signs) {
    for (const t of signs) {
      p.loft([gold,white],[rect(x+s*124,41,z+t*124,63,65),
        rect(x+s*121,96,z+t*121,56,59),rect(x+s*43,387,z+t*43,36,34)],silver);
    }
    p.box(white,x+s*91,43,288,14,5,145);
    p.box(gold,x+s*91,44,350,15,6,31);
  }
  p.box(teal,x,403,z+65,29,310,22);
  p.box(jade,x,413,z+78,14,254,6);
  // Offset lights make the rotation readable even from overhead.
  for (let i=0; i<3; i++) {
    const arc = [];
    for (let j=0; j<=7; j++) {
      const a = (i+j/8)*2*PI/3;
      arc.push([[143,14],[175,14],[175,-14],[143,-14]].map(([r,y]) => [r*sin(a),y,r*cos(a)]));
    }
    light.loft(i ? gold : cream,arc,honey,honey);
    const [u,,v] = arc[0][0];
    light.box(i ? cream : gold,u,0,v,42,46,42);
  }
  return {banner:flag(x+66,1043,z,505,263,'holo'),at:[x,775,z]};
}
