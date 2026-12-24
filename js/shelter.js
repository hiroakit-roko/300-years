// Dimensions in thousandths of a tile. The entrance faces +Z.
import { sweep, heights } from './curve.js';
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr, dress, tint } from './refine.js';
import { kindly } from './rear.js';
import { HI, crafted, flameify, roundRings, crease } from './detail.js';
import { boulder as rock } from './relics.js';
import { orb } from './season.js';
import { rope as cord, shade as tone } from './fine.js';
import { sheet, hem } from './flag.js';
const fine = p => ({hard:true,face:(c,...v) => p.face(c,v)});

export const SHELTERS = {
  shelter_cave:   {name:'洞窟の避難所'},
  shelter_cellar: {name:'石造りの地下避難所'},
  shelter_bunker: {name:'防災シェルター'},
};

const builders = { shelter_cave: cave, shelter_cellar: cellar, shelter_bunker: bunker };
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const earth = 0x967047, turf = 0x80ac4a, moss = 0x598544, grass = 0xaacd56;
const green = 0x08c765, cream = 0xfff8d6, gold = 0xffc548, shade = 0x312c40;
const rocky = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.9}),.001,14);
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const cloth = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
const glow = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.5, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

// Circular section perpendicular to the beam or horn.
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

export function createShelter(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'shelter_cave';
  if (!cache.has(key)) {
    const body = new Part(), door = new Part(), light = new Part();
    const flag = new Part(), bell = new Part();
    builders[key](body,door,light,flag,bell);
    if (key==='shelter_bunker') dress(body,11);
    tint(body,[[10,earth,0xb28b55]]);   // 土の斜面に木目を出さない
    cache.set(key,{
      body: body.geometry(), door: door.geometry(), light: light.geometry(),
      flag: flag.positions.length ? flag.geometry() : null,
      bell: bell.positions.length ? bell.geometry() : null,
    });
  }
  const {body,door,light,flag,bell} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  const skin = key==='shelter_cave' ? rocky : matte;
  function add(g,material=skin) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = material===skin;
    root.add(mesh);
    return mesh;
  }
  add(body);
  const left = add(door), lamp = add(light,glow.clone());
  const fabric = flag && add(flag,cloth);
  group.userData.height = .001*body.boundingBox.max.y;
  if (key==='shelter_cave') {
    fabric.position.set(-143,793,-70);
    left.position.set(-142,0,280);
    lamp.position.set(-300,172,335);
    flameify(lamp);
    group.userData.animate = (t,alarm=0) => {
      wave(fabric,t);
      left.scale.x = 1-.89*alarm;
      const flicker = .09*sin(15*t)+.07*sin(23*t);
      lamp.scale.set(1+.25*alarm, .68+.93*alarm+flicker, 1+.25*alarm);
      lamp.rotation.z = .09*sin(9*t);
      lamp.material.emissiveIntensity = .32+.88*alarm+flicker;
    };
  } else if (key==='shelter_cellar') {
    fabric.position.set(-160,781,-135);
    const chime = add(bell), right = add(door);
    chime.position.set(0,577,-135);
    // The hinges run down the slope. Each leaf pivots about its local Z axis.
    left.position.set(-156,256,125);
    right.position.set(156,256,125);
    right.scale.x = -1;
    left.rotation.x = right.rotation.x = Math.atan2(234,260);
    lamp.material.emissive.setHex(0xffac28);
    group.userData.animate = (t,alarm=0) => {
      wave(fabric,t);
      left.rotation.z = 1.36*alarm;
      right.rotation.z = -left.rotation.z;
      chime.rotation.z = .44*alarm*sin(7*t);
      lamp.material.emissiveIntensity = .68+.16*sin(11*t)+.09*sin(17*t);
    };
  } else {
    const right = add(door);
    right.scale.x = -1;
    lamp.position.set(0,701,-65);
    lamp.material.emissive.setHex(0x40ff61);
    // Integrate the speed so a gradual alarm ramp never jumps in phase.
    let last = 0;
    group.userData.animate = (t,alarm=0) => {
      left.position.x = -151*alarm;
      right.position.x = -left.position.x;
      lamp.rotation.y = alarm ? lamp.rotation.y+6*(t-last)*alarm : 0;
      last = t;
      lamp.material.emissiveIntensity = .14+alarm*(1.6+1.35*cos(8*t));
    };
  }
  group.userData.animate(0,0);
  return trim(key,group);
}

function wave(flag,t) {
  flag.rotation.y = .21*sin(2*t)+.08*sin(4.3*t);
  flag.rotation.z = .055*sin(3.1*t);
}

// Fold the cloth along vertical seams. The streamer has a split fly end.
function pennant(p,short) {
  if (HI) {
    const Z = (x,y) => 15*Math.sin(x*.026+y*.006)*Math.min(1,x/70), f = (c,v) => p.face(c,v), e = short ? 24 : 54;
    sheet(f,green,[[0,-62],[225,-e],[225,e],[0,62]],20,8,Z,1);
    if (short) { sheet(f,green,[[225,-24],[307,-1],[307,1],[225,24]],7,4,Z,1); hem(f,0x0b8a4c,[[0,-62],[225,-24],[307,0],[225,24],[0,62]],Z,2); }
    else { for (const s of signs) sheet(f,green,[[225,0],[232,0],[330,s*64],[225,s*54]],8,6,Z,1); hem(f,0x0b8a4c,[[0,-62],[225,-54],[330,-64],[232,0],[330,64],[225,54],[0,62]],Z,2); }
    sheet(f,cream,[[20,-11],[89,-11],[89,11],[20,11]],10,3,Z,2.2); for (const s of signs) sheet(f,cream,[[44,s*11],[65,s*11],[65,s*35],[44,s*35]],3,4,Z,2.2);
    return;
  }
  const panels = short
    ? [[0,63,0],[94,53,22],[158,37,-12],[225,24,19]]
    : [[0,60,0],[94,60,22],[166,54,-15],[242,54,17]];
  for (let i=1; i<panels.length; i++) {
    const [x,h,z] = panels[i-1], [u,k,v] = panels[i];
    p.face(i===2 ? 0x079e51 : green,[[x,-h,z],[u,-k,v],[u,k,v],[x,h,z]]);
  }
  const [x,h,z] = panels.at(-1);
  if (short) p.face(green,[[x,-h,z],[307,0,-9],[x,h,z]]);
  else for (const s of signs) p.face(0x10db73,[[x,0,z],[330,s*64,-17],[x,s*h,z]]);
  // White safety cross on the first fold.
  for (const s of signs) {
    const point = (x,y) => [x,y,x*22/94+s*2];
    for (const [a,b,c,d] of [[44,65,-35,35],[20,44,-11,11],[65,89,-11,11]]) {
      p.face(cream,[point(a,c),point(b,c),point(b,d),point(a,d)]);
    }
  }
}

function boulder(p,x,y,z,w,h,d,c,top) {
  if (HI) { const q = {hard:true,face:(k,v) => p.face(k,v.map(([a,b,e]) => [x+(a-x)*w/100,Math.max(0,b),z+(e-z)*d/100]))}; rock(q,c,x,y+h*.42,z,118,h*.72,top,x*.013+z*.007); return; }
  const section = (v,r) => ring(0,0,0,r,6,x*.01).map(([a,,b],i) =>
    [x+w*(a+.12*v),Math.max(0,y+h*(v+.07*sin(5*i+x))),z+d*(b-.08*v)]);
  p.loft([c,top],[section(0,.88),section(.59,1),section(1,.58)],top);
}

function jar(p,x,z,r) {
  const profile = [[0,.64],[.83,1],[1.24,.94],[1.59,.54],[1.78,.62],[1.92,.62]];
  p.loft([0xaf6632,0xd48b46,0xe3a461,0xa56032,rope],
    profile.map(([v,k]) => ring(x,r*v,z,r*k,7)),oak);
}

function cave(p,door,fire,flag) {
  // Flatten the front of the hill behind the tunnel.
  const smooth = r => { if (!HI) return r; const n = r.length, o = []; for (let i=0; i<n; i++) for (let j=0; j<6; j++) { const t = j/6, [a,b,c,d] = [r[(i+n-1)%n],r[i],r[(i+1)%n],r[(i+2)%n]]; o.push(b.map((_,k) => b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k]))))); } return o; };
  const rim = [[-189,228],[189,228],[359,169],[435,-36],[357,-280],
    [143,-425],[-188,-405],[-371,-249],[-434,-23],[-345,178]];
  const hill = (y,k) => smooth(rim.map(([x,z],i) =>
    [x*k,y+(i>1 && y ? 20*cos(i*4)*(HI ? Math.min(1,y/155) : 1) : 0),(z+70)*k-70]));
  const slope = [[1,0],[.91,155],[.74,270],[.69,312],[.43,373]];
  if (HI) { const at = sweep(slope), c = [earth,0xb28b55,moss,turf];
    p.loft(Array.from({length:24},(_,i) => c[i/6|0]),heights(slope,6).map(y => hill(y,at(y)[0])),grass);
  } else p.loft([earth,0xb28b55,moss,turf],[hill(0,1),hill(155,.91),hill(270,.74),
    hill(312,.69),hill(373,.43)],grass);
  const rocks = [0x83776b,0x9a8971,0x756c66,0x958674];
  const caps = [0xb9ac94,0xcab995,0x9f9484,0xbdb198];
  for (const [x,y,z,w,h,d,i] of [
    [-256,12,144,149,240,131,0],[269,11,153,157,210,136,2],
    [-350,7,-44,87,130,119,1],[351,11,-98,84,179,152,0],
    [-246,142,-127,125,153,133,3],[225,125,-203,114,184,140,1],
    [-178,183,134,127,150,113,2],[171,165,132,141,159,132,0],
    [0,253,146,141,121,109,3],[29,237,-269,126,91,96,2],
    [-211,0,-312,110,147,102,2],[113,0,-336,113,163,99,3],
  ]) kindly(p,14,() => boulder(p,x,y,z,w,h,d,rocks[i],caps[i]));

  const mouth = z => (HI ? [[-160,0],[160,0],[160,160],[154,190],[138,218],[114,239],[84,249],[-84,249],[-114,239],[-138,218],[-154,190],[-160,160]] : [[-160,0],[160,0],[160,171],[109,249],[-109,249],[-160,171]])
    .map(([x,y]) => [x,y,z]);
  p.loft(0x554037,[mouth(122),mouth(273)],shade);
  p.loft(0xbca27d,[rect(0,0,352,316,158),rect(0,13,352,289,149)],0xd8c8ac);
  for (const z of [331,387]) p.face(0xb49a72,rect(0,14,z,289,5));
  for (const s of signs) {
    p.loft([bark,oak,rope],[ring(175*s,0,291,42,7),ring(154*s,185,291,38,7),
      ring(154*s,210,291,39,7),ring(156*s,243,291,40,7)],pine);
  }
  p.loft([bark,rope,timber,rope,bark],[-237,-176,-140,140,176,237]
    .map(x => axle(x,247,287,41,8)),pine,pine);
  for (let i=0; i<8; i++) {
    const edge = j => {
      const x = j*35.5, z = j%2 ? 20 : 0;
      return [[x,59+13*sin(j*4),z],[x,97,z],[x,115,z],[x,232,z]];
    };
    const a = edge(i), b = edge(i+1);
    const hide = i%2 ? 0xdb9e5c : 0xf3c57d;
    for (let j=0; j<3; j++) door.face(j===1 ? 0x358659 : hide,[a[j],b[j],b[j+1],a[j+1]]);
  }
  jar(p,268,321,65);
  jar(p,371,366,46);

  p.loft([oak,timber,rope,bark,rope],[ring(-143,308,-70,24,7),ring(-143,460,-70,18,7),
    ring(-143,717,-70,15,7),ring(-143,741,-70,16,7),ring(-143,844,-70,15,7),
    ring(-143,876,-70,18,7)],pine);
  pennant(flag,false);

  // Stone brazier with three tapering tongues of flame.
  p.loft([0x756c66,oak,0x6c5d53,0xb6a28a],[[0,65],[80,43],[93,49],[151,92],[175,92]]
    .map(([y,r]) => ring(-300,y,335,r,8)),oak);
  for (const [x,z,h,r] of [[-34,0,102,32],[15,-14,167,48],[27,32,82,29]]) {
    const mid = ring(x,h*.42,z,r,5);
    fire.loft(0xff960d,[ring(x,0,z,r*.68,5),mid]);
    for (let i=0; i<5; i++) fire.face(0xffdc43,[mid[i],mid[(i+1)%5],[x-20,h,z+9]]);
  }
}

// Broad, pinched ends on each course of sandbags.
function sandbag(p,x,y,z,c) {
  if (HI) { const q = fine(p), e = u => Math.sign(u)*Math.abs(u)**.62; for (let k=0,n=26,m=10; k<m; k++) for (let j=0; j<n; j++) { const at = (a,b) => { const v = -PI/2+PI*a/m, g = b*2*PI/n, r = Math.max(.02,Math.cos(v))**.5; return [x+82*e(Math.sin(g))*r,Math.max(y,y+23+26*Math.sin(v)+2*Math.sin(g*3)*Math.cos(v)),z+52*e(Math.cos(g))*r]; }; q.face(tone(c,.95+.07*Math.sin(j*.5+k*.6)),at(k,j),at(k,j+1),at(k+1,j+1),at(k+1,j)); } for (const s of signs) cord(q,tone(c,.68),[-1,-.4,.4,1].map(u => [x+s*(80-3*u*u),y+25+4*u,z+u*28]),2.4,5); return; }
  const section = (v,w,d) => ring(0,0,0,1,6,0).map(([a,,b]) => [x+w*a,y+v,z+d*b]);
  p.loft([0xa18051,c],[section(0,69,39),section(23,85,55),section(48,74,41)],0xe5c48a);
}

function cellar(p,door,lantern,flag,bell) {
  const stone = [0x9c9485,0xbfb29e,0xa89d8a,0xcac2af,0xb4afa5];
  p.box(0x726b63,0,127,-132,724,254,508);
  // Dress the faces of the wall in staggered courses.
  for (let i=0; i<3; i++) {
    const y = i*84, n = 5+i%2;
    for (const s of signs) {
      for (let j=0; j<n; j++) {
        const u = 738*j/n-369, v = u+738/n-4, z = -132+258*s;
        p.face(stone[(i+3*j)%5],[[u,y],[v,y],[v,y+80],[u,y+80]]
          .map(([x,h]) => [s*x,h,z]));
      }
      for (let j=0; j<4; j++) {
        const z = 126-129*j;
        p.face(stone[(i+j)%5],[[z,y],[z-125,y],[z-125,y+80],[z,y+80]]
          .map(([d,h]) => [366*s,h,-132+s*(d+132)]));
      }
    }
  }
  p.loft([0xd3cab5,earth,moss,turf],[rect(0,246,-132,761,544),rect(0,279,-132,761,544),
    rect(0,308,-132,750,537),rect(0,337,-132,710,507),rect(0,355,-132,609,416)],turf);
  for (const s of signs) {
    for (const z of [-308,44]) {
      kindly(p,2,() => p.loft([0x938772,0xb5aa95,0xd3c6af],[rect(s*375,0,z,117,109),rect(s*375,65,z,117,109),
        rect(s*360,218,z,85,95),rect(s*356,253,z,87,100)],stone[3]));
    }
    for (const [x,z] of [[191,-272],[260,-193],[213,-29],[280,18]]) {
      p.loft(grass,[rect(s*x,354,z,44,23),rect(s*x+12,378,z,27,9)],grass);
    }
    // Wedge-shaped cheeks support the sloping hatch.
    const cheek = x => [[x,0,108],[x,0,399],[x,26,399],[x,284,108]];
    const sections = [156,216].map(x => cheek(s*x));
    if (s>0) sections.forEach(v => v.reverse());
    p.loft(0xb2a693,sections,stone[1],stone[0]);
    p.loft(0xd7ccb3,[rect(s*186,15,385,69,31),rect(s*186,266,106,69,31)],stone[3]);
  }
  if (HI) {   // 裏の石壁：鉄格子の通気口2つと、石樋の水切り
    const b=-392;
    for (const s of signs) {
      p.box(shade,s*170,150,b-1,92,58,4);
      for (const q of signs) { p.box(0xcac2af,s*170+q*54,150,b-6,20,80,16); p.box(0xcac2af,s*170,150+q*36,b-6,126,16,16); }
      for (let i=0; i<5; i++) p.box(iron,s*170-34+i*17,150,b-5,6,58,6);
    }
    p.box(0xb5aa95,0,214,b-24,46,18,56); p.box(shade,0,224,b-26,28,3,50); p.box(0x8f8678,0,8,b-34,92,16,58); p.box(shade,0,17,b-34,66,2,36);
  }
  p.box(0xa49881,0,9,404,437,18,60);
  p.face(shade,[[-156,1,391],[156,1,391],[156,1,118],[-156,1,118]]);
  p.face(shade,[[-156,0,130],[156,0,130],[156,256,130],[-156,256,130]]);
  for (let i=0; i<3; i++) p.box([0x857c74,0x645c59,0x47404a][i],0,6,365-36*i,310,11-i*3,35);

  door.box(oak,77,10,174,154,20,348);
  for (let i=0; i<4; i++) door.face(i%2 ? timber : 0xc58949,rect(i*38+19,21,174,35,343));
  for (const z of [63,285]) {
    door.box(iron,69,26,z,149,11,31);
    door.box(steel,3,28,z,17,20,47);
    for (const x of [26,122]) door.face(silver,rect(x,32,z,11,11));
  }
  door.box(iron,123,28,174,26,16,59);
  door.box(gold,123,39,174,11,12,41);

  for (const s of signs) {
    p.box(oak,s*160,460,-135,37,222,41);
    p.box(iron,s*160,379,-135,46,41,51);
    p.loft(bark,[rect(s*160,351,-42,30,34),rect(s*160,489,-132,30,32)],pine);
  }
  p.box(timber,0,585,-135,405,47,66);
  p.loft([oak,pine],[ring(-160,601,-135,16,6),ring(-160,833,-135,15,6),
    ring(-160,864,-135,22,6)],gold);
  pennant(flag,true);
  bell.box(iron,0,-26,0,19,57,19);
  bell.loft([0xbc7828,0xffca53,0xd5942d,0xfabb36],
    [[-157,77],[-137,77],[-116,55],[-57,43],[-43,27]].map(([y,r]) => ring(0,y,0,r,9)),gold,0x875326);
  bell.loft(0x874d23,[ring(0,-181,0,15,6),ring(0,-151,0,21,6)],null,oak);

  p.box(oak,-294,118,240,23,236,23);
  p.box(timber,-294,237,277,28,23,116);
  p.loft([iron,steel],[ring(-294,194,315,54,6),ring(-294,219,315,22,6),ring(-294,230,315,14,6)],iron);
  lantern.loft(0xffde75,[ring(-294,114,315,32,6),ring(-294,196,315,41,6)]);
  p.box(iron,-294,108,315,74,19,74);
  for (const s of signs) p.box(iron,-294+s*30,154,328,8,86,9);
  for (const z of [242,337]) sandbag(p,315,0,z,0xc39d65);
  sandbag(p,311,46,282,0xd5b67a);
}

function bunker(p,door,beacon) {
  const cement = 0xbcc4bd, chalk = 0xe1e3d8, slate = 0x667684;
  // Barrel vault with two projecting concrete ribs and banked earth on either side.
  const vault = (z,r) => {
    const points = [[-r,0,z],[r,0,z]];
    for (let i=0; i<=10; i++) {
      const a = i*PI/10;
      points.push([r*cos(a),148+(r-137)*sin(a),z]);
    }
    return points;
  };
  p.loft(cement,[vault(-384,356),vault(211,356)],cement,cement);
  for (const z of [-352,146]) p.loft(chalk,[vault(z,373),vault(z+44,373)],cement,cement);
  for (const s of signs) {
    p.loft([earth,moss,turf],[rect(322*s,0,-80,226,697),rect(320*s,59,-81,211,661),
      rect(306*s,132,-86,187,627),rect(292*s,184,-91,163,570)],turf);
    const x = 211*s, z = -222, h = s<0 ? 518 : 472;
    p.loft([slate,steel,iron,silver,slate],[[275,61],[354,57],[h-59,39],[h-16,39],[h,67],[h+17,65]]
      .map(([y,r]) => ring(x,y,z,r,6)),chalk);
    for (const y of [h-51,h-32]) {
      p.loft(steel,[ring(x,y,z,45,6),ring(x,y+6,z,45,6)],silver);
    }
  }

  // A recessed pocket behind each jamb receives one half of the blast door.
  p.box(shade,0,128,216,322,256,9);
  p.box(steel,0,10,348,381,20,164);
  for (let i=0; i<3; i++) p.face(slate,rect(0,21,342+33*i,302,12));
  p.box(cement,0,274,263,459,67,137);
  p.box(chalk,0,310,263,470,22,157);
  p.face(iron,rect(0,322,301,420,48));
  for (let i=0; i<6; i++) {
    const x = -205+69*i;
    p.face(gold,[[x,323,325],[x+33,323,325],[x+59,323,277],[x+26,323,277]]);
  }
  for (const s of signs) {
    p.box(steel,s*235,126,278,168,252,32);
    p.box(cement,s*275,117,300,116,234,56);
    p.box(slate,s*186,121,304,71,242,83);
    p.box(iron,s*186,122,344,64,239,11);
    for (let i=0; i<4; i++) {
      const y = i*56+5;
      p.face(gold,[[-31,y],[31,y+26],[31,y+54],[-31,y+28]]
        .map(([u,h]) => [s*186+u,h,351]));
    }
  }
  door.box(iron,-78,130,232,156,242,21);
  door.box(steel,-80,131,246,145,211,10);
  door.box(0x536776,-78,133,252,99,149,6);
  for (const y of [71,191]) door.box(silver,-82,y,256,133,17,7);
  door.box(gold,-41,131,258,16,64,6);

  // Enamel rescue sign on the roof over the entrance.
  kindly(p,9,() => { p.box(0x068554,0,365,170,204,19,145);
  p.box(0x09b862,0,391,170,207,36,145); });   // 塗った箱に草の質感を出さない
  p.face(cream,rect(0,410,170,110,31));
  for (const s of signs) p.face(cream,rect(0,410,170+s*35,31,39));

  // Paired siren horns and the rotating lens above them.
  p.loft([slate,silver,iron,steel,iron],[[348,76],[406,63],[553,24],[619,34],[679,24],[705,77]]
    .map(([y,r]) => ring(0,y,-65,r,8)),iron);
  for (const s of signs) {
    const horn = [[18,27],[72,31],[155,69],[168,69],[168,52],[105,25]]
      .map(([x,r]) => axle(s*x,590,-65,r,6));
    if (s<0) horn.forEach(v => v.reverse());
    p.loft([steel,silver,gold,gold,slate],horn,iron);
  }
  beacon.loft([0x08aa53,green,0x54ff93],[[0,63],[17,70],[85,68],[112,42]]
    .map(([y,r]) => ring(0,y,0,r,10)),green);
  for (const s of signs) beacon.box(0xeaffbf,0,54,s*65,60,64,24);
  p.loft(slate,[ring(0,813,-65,50,8),ring(0,829,-65,43,8)],silver);

  const x = 317, z = 355;
  p.box(timber,x,62,z,161,124,131);
  for (const s of signs) {
    p.box(iron,x+s*54,64,z,18,128,137);
    p.box(pine,x,65+s*48,z+65,160,16,9);
  }
  p.box(moss,x,65,z+69,69,68,7);
  for (const [w,a,b] of [[24,58,72],[7,41,58],[7,72,89]]) {
    p.face(cream,[[x-w,a,z+74],[x+w,a,z+74],[x+w,b,z+74],[x-w,b,z+74]]);
  }
}
