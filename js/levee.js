// Dimensions in thousandths of a tile. The sluices face +Z.
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr, dress, tint } from './refine.js';
import { organic, organicBands, crease, sole, crafted, detail, roundRings, HI } from './detail.js';
import { bag } from './flag.js';
import { rope as cord, shade as tone } from './fine.js';
const fine = p => ({hard:true,face:(c,...v) => p.face(c,v)});

export const LEVEES = {
  levee_earth:    {name:'土の堤防'},
  levee_stone:    {name:'石積みの堤防'},
  levee_concrete: {name:'コンクリート堤防'},
};

const builders = { levee_earth: earth, levee_stone: stone, levee_concrete: concrete };
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const blades = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, side:THREE.DoubleSide});
const glow = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

// Circular section perpendicular to the pump shaft.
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
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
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
    sole(this);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    crease(g,48);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createLevee(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'levee_earth';
  if (!cache.has(key)) {
    const body = new Part(), light = new Part(), moving = new Part();
    builders[key](body,light,moving);
    if (key==='levee_concrete') dress(body,11);
    if (key==='levee_earth') tint(body,[[10,0x925833,0x784524,0xb67440,0xc49350]]);   // 土の面に木目を出さない
    cache.set(key,{
      body: body.geometry(),
      light: light.positions.length ? light.geometry() : null,
      moving: moving.positions.length ? moving.geometry() : null,
    });
  }
  const {body,light,moving} = cache.get(key);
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
  const lamp = light && add(light,glow.clone());
  const part = moving && add(moving,lamp ? matte : blades);
  group.userData.height = .001*Math.max(body.boundingBox.max.y,
    light?.boundingBox.max.y || 0, moving?.boundingBox.max.y || 0);
  if (key==='levee_earth') {
    // Shear the blades about their roots on the crest.
    part.matrixAutoUpdate = false;
    group.userData.animate = t => {
      const wind = .18*sin(2.8*t)+.09*sin(5*t);
      part.matrix.elements[4] = wind;
      part.matrix.elements[12] = -180*wind;
      part.matrixWorldNeedsUpdate = true;
    };
  } else if (key==='levee_stone') {
    group.userData.animate = t => {
      lamp.material.color.setScalar(.83+.12*sin(13*t)+.05*sin(23*t));
    };
  } else {
    group.userData.animate = t => {
      lamp.material.color.setScalar(cos(5*t)>.3 ? 1 : .13);
      part.position.set(1.4*sin(46*t),1.1*sin(61*t),0);
    };
  }
  group.userData.animate(0);
  return trim(key,group);
}

// Each arm ends in the same closed section, even across a change of era.
function cross(y,r) {
  return [[-r,y,500],[r,y,500],[r,y,r],[500,y,r],[500,y,-r],[r,y,-r],
    [r,y,-500],[-r,y,-500],[-r,y,-r],[-500,y,-r],[-500,y,r],[-r,y,r]];
}

function bank(p,colors) {
  const rows = [[0,350],[67,290],[73,286],[137,244],[145,244],[180,220]]
    .map(([y,r]) => cross(y,r));
  const blocks = [0x908476,0xafa493,0x9d958a,0xc6b89e,0xa89b8c];
  for (let i=0; i<12; i++) {
    const k = (i+1)%12;
    for (let j=0; j<colors.length; j++) {
      const a = rows[j], b = rows[j+1];
      if (colors[j]!=null) {
        p.face(colors[j],[a[i],a[k],b[k],b[i]]);
        continue;
      }
      // Fitted stone courses. Offset the head joints on the upper row.
      const n = i%3===0 ? 4 : 2;
      const at = (row,u) => row[i].map((v,d) => v+(row[k][d]-v)*u);
      let start = 0;
      for (let h=1; h<=n; h++) {
        const end = h===n ? 1 : (h+(j ? .32 : -.15))/n;
        const edge = h===n ? 1 : end-.04/n;
        p.face(blocks[(i+h+2*j)%5],[at(a,start),at(a,edge),at(b,edge),at(b,start)]);
        if (edge<end) p.face(colors[1],[at(a,edge),at(a,end),at(b,end),at(b,edge)]);
        start = end;
      }
    }
  }
}

// Split the concave crest into a central square and four matching approaches.
function crest(p,lane,edge,border) {
  p.face(lane,rect(0,180,0,440,440));
  const width = 440-2*border;
  for (const s of signs) {
    p.face(lane,rect(0,180,s*360,width,280));
    p.face(lane,rect(s*360,180,0,280,width));
    for (const side of signs) {
      const u = side*(220-border/2);
      p.face(edge,rect(u,180,s*360,border,280));
      p.face(edge,rect(s*360,180,u,280,border));
    }
  }
}

function wattle(p,x,z) {
  for (let i=0; i<4; i++) {
    const u = x+i*94, h = 308+Math.round(11*sin(i*4+x));
    p.loft(bark,[ring(u,123,z,26,4),ring(u,h,z,23,4)],pine);
  }
  if (HI) {   // しなる柳の枝を、杭の表と裏へ交互に通す
    for (let j=0; j<6; j++) {
      const sg = j%2 ? 1 : -1, y = 186+j*17, P = [];
      for (let i=0; i<=28; i++) { const u = -36+354*i/28; P.push([x+u,y+3*sin(u*.021+j*2),z+sg*27*cos(u/94*PI)]); }
      cord(fine(p),tone(j%3===1 ? timber : 0xd99550,.88+.05*(j%4)),P,7.6,8);
    }
    return;
  }
  // The willow rods pass alternately in front of and behind each stake.
  for (let j=0; j<3; j++) {
    const y = 191+j*33;
    const rod = [-32,0,94,188,282,314].map((u,i) => {
      const v = z+((i+j)%2 ? 29 : -29)*(i===0 || i===5 ? -.5 : 1);
      return [[x+u,y+12,v-6],[x+u,y+12,v+6],[x+u,y-12,v+6],[x+u,y-12,v-6]];
    });
    p.loft(j===1 ? timber : 0xd99550,rod,pine,pine);
  }
}

function earth(p,light,grass) {
  bank(p,[0x925833,0x784524,0xb67440,0x658231,0x86ac3d]);
  const turf = 0x97bb46;
  crest(p,0xc49350,turf,110);
  // The worn path widens at the crossing.
  for (const s of signs) {
    for (const side of signs) {
      const patch = [[110,220],[220,220],[220,110],[143,153]]
        .map(([x,z]) => [x*s,181,z*side]);
      p.face(turf,s===side ? patch : patch.reverse());
    }
  }
  for (const [x,z,r] of [[-65,410,23],[10,330,12],[69,286,29],[-52,149,16],
    [-86,45,31],[-148,65,13],[83,-49,24],[25,-294,20],[268,-77,31],[355,-52,14]]) {
    p.face(r>20 ? 0xdca963 : 0xab743d,ring(x,182,z,r,5));
  }
  wattle(p,-452,223);
  wattle(p,170,223);
  wattle(p,-141,-218);

  // A short stack of bulging canvas sandbags.
  for (const [x,y,z,c] of [[-272,179,-135,0xc6975c],[-272,179,-45,0xe6ba78],
    [-261,239,-94,0xf6d597],[310,179,97,0xeabd79]]) {
    if (HI) { bag(fine(p),c,x,y,z,102,46,64); continue; }
    const sack = (h,w,d) => [[-w,0],[-w+24,d],[w-24,d],[w,0],[w-24,-d],[-w+24,-d]]
      .map(([u,v]) => [x+u,y+h,z+v]);
    p.loft(c,[sack(0,80,33),sack(32,104,49),sack(64,81,35)],c);
  }
  for (const [x,z] of [[-409,151],[-170,166],[184,146],[409,-164],[157,-379],
    [-153,-300],[-161,327],[142,403],[171,299]]) {
    for (let i=-2; i<=2; i++) {
      const u = x+11*i, v = z+14*sin(i*3.7);
      const blade = [[u-12,177,v+5],[u+12,177,v-5],[u+i*17,239+24*cos(i+x),v+i*8]];
      const c = [0x4f882b,0xc2da4c,0x80af29,0xe0e65e,0x58952b][i+2];
      if (HI) { for (let e=0; e<3; e++) { const bx = u+7*sin(e*2.3+i), bz = v+9*cos(e*1.9+x), h = 46+20*Math.abs(sin(i*3+e*5+x)), lx = 26*sin(i*2.1+e*4+z), lz = 20*cos(i*1.7+e*3+x), at = (k,m) => { const t = k/5, w = 2.6*(1-t**1.8); return [bx+lx*t*t+m*w,179+h*(t-.15*t*t*t),bz+lz*t*t+m*w*.4]; }; for (let k=0; k<5; k++) grass.face(tone(c,.55+.13*k),[at(k,-1),at(k,1),at(k+1,1),at(k+1,-1)]); } continue; }
      grass.face(c,blade);
    }
  }
}

// The dark sill and strip of water sit between the gate runners.
function sluice(p,x,z,w) {
  p.box(iron,x,186,z+91,w+32,14,214);
  p.face(0x16688e,rect(x,194,z+114,w,148));
  for (const [u,v] of [[-48,99],[27,138],[-31,162]]) {
    p.face(0x65cce2,rect(x+u,195,z+v,59,9));
  }
  for (const s of signs) p.box(steel,x+s*(w/2+9),198,z+119,18,16,156);
}

function wheel(p,x,y,z) {
  const rim = (d,r) => ring(0,0,0,r,10).map(([u,,v]) => [x+v,y+u,z+d]);
  p.loft([0xb84a20,0xf59b39,0x9c401c,0xb84a20],
    [rim(-12,91),rim(12,91),rim(12,66),rim(-12,66),rim(-12,91)]);
  for (let i=0; i<3; i++) {
    const a = i*PI/3;
    const spoke = d => [[-76,-8],[76,-8],[76,8],[-76,8]].map(([u,v]) =>
      [x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+d]);
    p.loft(0xbc5726,[spoke(-8),spoke(8)],pine);
  }
  p.loft(iron,[rim(-64,25),rim(22,25)],rope);
}

function stone(p,light) {
  const mortar = 0x645f5a, cap = 0xe6d6b8;
  bank(p,[null,mortar,null,mortar,cap]);
  crest(p,mortar,cap,56);
  // Flagstones leave a narrow mortar joint and a pale coping on both sides.
  const paving = [0xc4b39c,0xd7c7ac,0xb6aa99,0xcfc1ac];
  for (let i=0; i<3; i++) {
    for (let j=0; j<3; j++) {
      p.face(paving[(i*3+j)%4],rect((i-1)*146,181,(j-1)*146,139,139));
    }
  }
  for (const s of signs) {
    for (let i=0; i<2; i++) {
      const u = s*(290+140*i);
      p.face(paving[i],rect(u,181,0,133,317));
      p.face(paving[i+1],rect(0,181,u,317,133));
    }
    for (const z of [-152,152]) {
      const x = 392*s;
      p.loft([iron,bark,rope,iron],[ring(x,180,z,46,6),ring(x,205,z,46,6),
        ring(x,253,z,33,6),ring(x,275,z,33,6),ring(x,300,z,44,6)],steel);
    }
  }

  sluice(p,0,154,273);
  p.box(oak,0,267,154,296,168,48);
  for (let i=0; i<5; i++) {
    const x = (i-2)*56;
    p.loft(i%2 ? timber : 0xcf8741,[rect(x,192,180,52,12),rect(x,348,180,52,12)]);
  }
  for (const s of signs) {
    p.box(bark,158*s,273,155,44,186,84);
    p.box(iron,0,269+55*s,190,283,17,12);
  }
  p.box(timber,0,364,155,375,33,91);
  wheel(p,30,295,242);

  const x = -253, z = 158;
  p.box(oak,x,230,z,40,100,40);
  p.box(iron,x,277,z,95,21,95);
  light.loft(0xffb725,[rect(x,287,z,73,73),rect(x,377,z,83,83)],rope);
  p.loft(iron,[rect(x,376,z,105,105),rect(x,410,z,29,29)],rope);
}

function pump(p,motor) {
  const z = 127, y = 259;
  p.box(iron,-307,195,z,213,30,143);
  const casing = [[-405,47],[-382,65],[-272,65],[-261,73],[-230,73],[-230,41],[-207,41]];
  motor.loft([steel,0x158495,0x0f596e,0x21a6ac,iron,steel],
    casing.map(([x,r]) => axle(x,y,z,r,8)),iron,iron);
  for (let i=0; i<4; i++) {
    const x = -367+24*i;
    motor.loft(0x55ced0,[axle(x,y,z,69,8),axle(x+9,y,z,69,8)],0x136879,0x136879);
  }
  // The outlet stays fixed as the motor shakes inside its coupling.
  const elbow = [axle(-223,y,z,24,8),axle(-164,y,z,24,8)];
  for (let i=1; i<=3; i++) {
    const a = i*PI/6;
    elbow.push(ring(0,0,0,24,8).map(([u,,v]) =>
      [-164+(42+v)*sin(a),y-42+(42+v)*cos(a),z+u]));
  }
  elbow.push(elbow.at(-1).map(([x,,v]) => [x,180,v]));
  p.loft(silver,elbow);
  p.loft(iron,[ring(-122,180,z,36,8),ring(-122,203,z,36,8)],steel);
}

function concrete(p,light,motor) {
  const cement = 0xb5babb, chalk = 0xe1e3dd, dark = 0x242e39, yellow = 0xffc31b;
  bank(p,[0x828d96,0x68737c,cement,0x818992,chalk]);
  crest(p,cement,chalk,40);
  for (const s of signs) {
    p.face(steel,rect(0,181,358*s,360,8));
    p.face(steel,rect(358*s,181,0,8,360));
    const x = 52+s*209;
    const end = s<0 ? -435 : 435;
    const w = Math.abs(end-x), u = (x+end)/2;
    p.loft(0xa0a9ae,[rect(u,180,0,w,151),rect(u,318,0,w,87)],chalk);
    p.loft([cement,chalk],[rect(x,180,0,108,182),rect(x,337,0,91,124),
      rect(x,350,0,83,113)],chalk);
    p.box(iron,52+s*153,270,0,26,180,106);
  }

  sluice(p,52,24,269);
  p.box(0x375575,52,261,0,290,157,58);
  for (const s of signs) {
    for (let i=0; i<3; i++) p.box(steel,52,215+i*43,s*34,282,12,14);
  }
  // The warning band wraps over the lintel so it reads from above.
  p.box(dark,52,344,0,336,44,114);
  for (let i=0; i<6; i++) {
    const x = -115+55*i;
    p.face(yellow,[[x,322,58],[x+27,322,58],[x+49,366,58],[x+22,366,58]]);
    p.face(yellow,[[x+22,367,58],[x+49,367,58],[x+27,367,-57],[x,367,-57]]);
  }

  // Graduated staff on the right pier, directly beneath the beacon.
  p.box(0xf7fbff,261,262,77,55,164,46);
  for (let i=0; i<8; i++) {
    const w = i%2 ? 21 : 41;
    p.face(i<6 ? dark : 0xe53328,[[234,188+i*20,101],[234+w,188+i*20,101],
      [234+w,197+i*20,101],[234,197+i*20,101]]);
  }
  p.loft(dark,[ring(261,350,0,43,8),ring(261,367,0,43,8)],steel);
  light.loft([0xff2613,0xff5423],[ring(261,367,0,34,8),ring(261,406,0,34,8),
    ring(261,420,0,21,8)],0xff9866);
  pump(p,motor);
}
