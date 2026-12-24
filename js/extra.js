// Dimensions in thousandths of a tile. The loading yards face +Z.
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr, tint } from './refine.js';
import { thatchRect, hash, boulder } from './relics.js';
import { HI, crafted, flameify, createFlame, roundRings, crease } from './detail.js';
import { rope as cord, shade as tone } from './fine.js';
import { orb } from './season.js';
import { depotRear } from './rear.js';
import { sheet, hem, log as timber } from './flag.js';
const fine = p => ({hard:true,face:(c,...v) => p.face(c,v)});

const builders = {
  storehouse, warehouse, depot, vault, gate,
  road_dirt: dirt, road_stone: stone, road_asphalt: asphalt,
};
export const EXTRA = Object.fromEntries(Object.keys(builders).map(id => [id, true]));

/* 石の倉の横：格子窓と、綱をつなぐ鉄の輪 */
function storeSides(p) {
  for (const s of signs) {
    const at=(c,out,y,z,t,h,d) => p.box(c,s*(376+out),y,z,t,h,d);
    for (const z of [-272,-46]) {
      at(dark,1,196,z,4,74,86);
      for (const q of signs) { at(oak,5,196,z+q*46,18,92,11); at(oak,5,196+q*41,z,18,11,102); }
      for (let i=0; i<4; i++) at(iron,4,196,z-30+i*20,6,76,6);
      at(iron,5,196,z,6,6,86); at(0xc9bda9,9,145,z,28,14,120);
    }
    at(iron,2,112,-158,8,30,30);
    const n=18, hoop=r => Array.from({length:n+1},(_,i) => { const a=i*2*PI/n; return [r*sin(a),r*cos(a)]; });
    const A=hoop(19), B=hoop(14);
    for (let i=0; i<n; i++) { const q=[A[i],A[i+1],B[i+1],B[i]].map(([z,y]) => [s*390,94+y,-158+z]); p.face(steel,s>0 ? q : q.slice().reverse()); p.face(steel,s>0 ? q.map(([,y,z]) => [s*385,y,z]).reverse() : q.map(([,y,z]) => [s*385,y,z])); }
    at(iron,8,112,-158,12,7,7);
  }
}

const metal = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.55, metalness:.25}),1,9);
const straw = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.9}),1,4);
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),1);
const glow = new THREE.MeshStandardMaterial({
  vertexColors:true, roughness:.8, emissive:0x008aff, emissiveIntensity:1.25,
});
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const dark = 0x272634, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const oak = 0x613823, bark = 0x865031, wood = 0xb4733d, pine = 0xe2a760;
const cream = 0xffe3a8, gold = 0xffb41e, navy = 0x193454, blue = 0x216ade;
const white = 0xf5f7f6, cyan = 0x30caff, orange = 0xff7427;

function ring(x,y,z,r,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function disk(x,y,z,r,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*2*PI/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

// Flat faces share a single buffer for each rigid part and material.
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

  // Rings wind counterclockwise as seen from the last section.
  loft(color, rings, cap=color, base=color) {
    if (fineLoft(this,color,rings,cap,base)) return;
    { const R_ = roundRings(rings); if (R_) { rings = R_; if (typeof color === 'function') { const f_ = color; color = (k,i) => f_(k,Math.floor(i/4)); } } }
    if (base != null) this.face(base, rings[0].slice().reverse());
    for (let i=1; i<rings.length; i++) {
      const a = rings[i-1], b = rings[i];
      for (let j=0; j<a.length; j++) {
        const k = (j+1)%a.length;
        this.face(Array.isArray(color) ? color[i-1] : color, [a[j],a[k],b[k],b[j]]);
      }
    }
    if (cap != null) this.face(cap, rings.at(-1));
  }

  box(color,x,y,z,w,h,d) {
    this.loft(color, [rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)]);
  }

  // Extrude a convex XY profile along Z.
  prism(color,z,d,points,cap=color) {
    this.loft(color, signs.map(s => points.map(([x,y]) => [x,y,z+s*d/2])),cap);
  }

  // Painted detail or trim on a front face.
  strip(color,x,y,z,w,h,angle=0) {
    this.face(color, [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) =>
      [x+(u*w*cos(angle)-v*h*sin(angle))/2,y+(u*w*sin(angle)+v*h*cos(angle))/2,z]));
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    crease(g);
    g.scale(.001,.001,.001);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createExtra(id) {
  const key = Object.hasOwn(builders,id) ? id : '?';
  if (!cache.has(key)) {
    const body = new Part();
    let parts = []; const skin = key === 'depot' || key === 'vault' ? metal : key === 'storehouse' ? straw : matte;
    if (key === '?') body.box(wood,0,40,0,80,80,80);
    else parts = builders[key](body) || [];
    if (HI && key === 'depot') depotRear(body);
    if (HI && key === 'warehouse') storeSides(body);
    if (key === 'depot' || key === 'vault') for (const q of [body,...parts.map(v => v.part)]) tint(q,[[9,orange,gold,blue,navy,iron,steel,silver,0xe9582c,0xa33826,0x2379c9,0x195497,0x24ab99,0x147975,0x407593]]);
    cache.set(key,[{part:body},...parts].map(({part,material=skin,pose}) =>
      ({geometry:part.geometry(),material,pose})));
  }

  const group = new THREE.Group();
  if (HI && key === 'gate') for (const s of signs) for (const w of signs) { const f = createFlame(.055,.075,3,.5); f.position.set(s*.21,.212,w*.232); group.add(f); }
  for (const {geometry,material,pose} of cache.get(key)) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (pose) {
      group.userData.animate = t => pose(mesh,t);
      group.userData.animate(0);
    }
  }
  return ['depot','vault','gate','warehouse','road_dirt','road_stone','road_asphalt'].includes(key) ? trim(key,group) : group;
}

function storehouse(p) {
  // A raised granary with broad rat guards above the posts.
  for (const x of [-277,173]) for (const z of [-270,10]) {
    p.box(oak,x,49,z,42,98,42);
    p.box(wood,x,81,z,78,15,78);
  }
  p.box(bark,-52,107,-130,566,30,384);
  p.box(0xd59952,-52,182,-130,510,120,334);
  for (const x of [-297,-126,22,193]) p.box(oak,x,181,38,22,122,16);
  p.strip(0x392523,-52,180,39,126,116);
  for (const x of [-212,108]) {
    p.strip(wood,x,175,39,157,15,.5);
    p.strip(wood,x,175,40,157,15,-.5);
  }
  for (let i=0; i<4; i++) p.box(wood,-52,106-30*i,83+36*i,120,22,40);
  for (const x of [-111,7]) {
    p.loft(oak,[rect(x,0,205,14,28),rect(x,125,59,14,28)]);
  }

  if (HI) {
    const q = fine(p);   // 戸：板・横木・取っ手。筋交いは厚みのある材
    for (let i=0; i<6; i++) p.box(i%2 ? 0x7a4a2a : 0x6a3e22,-110+i*23.2,178,40+(i%3),22,112,5);
    for (const y of [140,214]) p.box(oak,-52,y,45,128,11,6);
    cord(q,0x8d8a86,[[-20,186,44],[-20,186,52],[-20,170,52],[-20,170,44]],2.6,7);
    p.box(oak,-52,236,42,150,12,12);
    for (const x of [-212,108]) { cord(q,wood,[[x-70,140,43],[x+70,212,43]],6.5,8); cord(q,wood,[[x-70,212,47],[x+70,140,47]],6.5,8); for (let i=0; i<3; i++) cord(q,0xdcb676,[[x-9+i*4,166,48],[x-7+i*4,176,55],[x-1+i*4,187,48]],1.7,5); }
    // 寄棟の茅葺き。軒から棟まで束を重ね、隅は太い茅の束で押さえる
    p.loft([0x8a6428,0x9c7430],[rect(-52,224,-130,600,420),rect(-52,236,-130,622,442),rect(-52,384,-130,330,22)],0x9c7430,oak);
    thatchRect(p,-52,-130,234,630,450,388,336,24,3);
    for (const sx of signs) for (const sz of signs) {
      const at = t => [-52+sx*(317-149*t),240+152*t,-130+sz*(227-215*t)];
      cord(q,(i,j) => tone(0xc99d48,.82+.3*hash(i*7+j,5)),Array.from({length:9},(_,i) => at(i/8)),t => 12-2*t,10);
      for (const t of [.12,.34,.56,.78]) cord(q,oak,[at(t-.008),at(t+.012)],13.4-2*t,10);
    }
  }
  // Overlapping courses of bundled straw.
  if (!HI) for (let i=0; i<3; i++) {
    const y = 226+47*i, w = 640-102*i, d = 460-144*i;
    p.loft([0xb5732c,[0xe3a33a,0xf4bc4e,0xffcf69][i]],[
      rect(-52,y,-130,w,d),rect(-52,y+17,-130,w-6,d-6),
      rect(-52,y+63,-130,w-130,d-158),
    ],0xeeb14b,oak);
  }
  p.box(bark,-52,384,-130,344,26,42);
  for (const x of [-165,61]) p.box(cream,x,385,-130,17,30,46);

  // Bark and exposed end grain on a lashed stack of logs.
  for (let row=0; row<3; row++) for (let i=0; i<3-row; i++) {
    const x = 335+(i-1+row/2)*68, y = 38+row*58;
    const end = 122-((i+row)%2)*19;
    if (HI) {
      timber(fine(p),x,y,-280,end,34,i%2 ? oak : bark,pine,row*3+i);
      continue;
    }
    p.loft(i%2 ? oak : bark,[disk(x,y,-280,38,6),disk(x,y,end,38,6)]);
    p.face(pine,disk(x,y,end+1,30,6));
  }
  if (HI) for (const z of [-203,54]) for (const d of [-6,5]) {   // 丸太の束に、ぴったり沿わせた縄
    const L = [], arc = (x,y,a,b) => { for (let i=0; i<=8; i++) { const t = a+(b-a)*i/8; L.push([x+38*sin(t),y+38*cos(t),z+d+1.5*sin(L.length)]); } }, k = Math.atan2(116,68);
    arc(335,154,-k,k); arc(403,38,k,PI); arc(267,38,PI,2*PI-k); L.push(L[0]);
    cord(fine(p),0xd8b67c,L,4.2,7);
    if (d>0) { orb(fine(p),0xd8b67c,402,115,z,8,8,10,10,7); for (const s of signs) cord(fine(p),0xd8b67c,[[403,115,z],[414,106,z+s*9],[424,88,z+s*13]],t => 3.4-t,6); }
  }
  else for (const z of [-203,54]) {
    p.prism(0xe1b170,z,19,[[236,10],[434,10],[434,53],[354,186],[316,186],[236,53]]);
  }

  // Open-mouthed clay jars with a painted shoulder.
  for (const [x,z,h,c] of [[129,210,161,0xb7502e],[277,248,129,0xe17f46],[162,356,99,0xd15c36]]) {
    const sections = [[0,32],[.47,48],[.62,46],[.82,23],[1,27],[1,HI?20:16],...(HI?[[.94,17],[.84,18],[.7,34],[.4,40]]:[])];
    p.loft([c,cream,c,c,pine,tone(c,.8),tone(c,.5),0x2a1c1a,0x181416],sections.map(([y,r]) => ring(x,y*h,z,r*h/100,6)),HI?0x181416:oak,null);
  }

  // Meat drying on a free-standing rack.
  for (const x of [-404,-176]) {
    p.box(oak,x,102,239,18,204,20);
    p.box(bark,x,10,239,29,20,131);
  }
  p.box(wood,-290,190,239,280,17,22);
  for (const [x,y] of [[-365,72],[-292,43],[-220,81]]) {
    if (HI) {
      const q = fine(p), b = y+4, h = 150-b; // 骨つきの腿肉。脂の筋と縄
      orb(q,(a,k) => tone(0xa83a30,.86+.16*Math.sin(a*.9+x)+.1*Math.sin(k*.8)),x,b+h*.4,239,22,h*.47,20,24,14,(a,v) => 1+.05*Math.sin(a*2+x)-.12*Math.max(0,Math.sin(v)));
      cord(q,0xf0c8a8,[[x-12,b+h*.66,239+14],[x-17,b+h*.45,239+17],[x-10,b+h*.2,239+15]],3,6); cord(q,0xf0c8a8,[[x+7,b+h*.6,239+16],[x+10,b+h*.42,239+17],[x+8,b+h*.24,239+16]],2.2,6);
      cord(q,0xf4e6cc,[[x,b+h*.7,239],[x,b+h*.95,239],[x,b+h+6,239]],5.5,8); for (const s of signs) orb(q,0xf4e6cc,x+s*5,b+h+8,239,6.5,6.5,6.5,10,6);
      cord(q,0xc9a066,[[x-7,b+h,239],[x-4,b+h+20,239],[x-2,196,250],[x+2,202,239],[x+4,196,228],[x+4,b+h+20,239],[x+7,b+h,239]],2.4,5);
      continue;
    }
    p.box(cream,x,165,239,13,58,14);
    p.loft(0xc7372d,[rect(x-7,y,239,29,24),rect(x,y+35,239,53,34),rect(x,149,239,23,22)]);
    p.strip(0xff9d79,x,y+34,257,32,7,.3);
  }
}

function crate(p,x,y,z,w) {
  const half = w/2, front = z+half;
  p.box(wood,x,y+half,z,w,w,w);
  for (const s of signs) {
    p.strip(oak,x+s*.43*w,y+half,front+1,w*.14,w);
    p.strip(pine,x,y+half+s*.43*w,front+2,w,.14*w);
    p.face(pine,rect(x+s*.36*w,y+w+1,z,w*.13,w));
  }
  p.strip(pine,x,y+half,front+2,w*1.1,w*.12,PI/4);
}

function wheel(p,x,y,z,r,side,tire,hub) {
  if (HI) {
    const R = r*cos(PI/8), wood_ = tire===oak, w = wood_ ? 9 : 12, h0 = p.hard, inner = wood_ ? .78 : .56; p.hard = true;
    const turn = (c,L,n=40) => p.loft(c,L.map(([d,q]) => disk(x,y,z+d,R*q,n)),null,null);
    turn(tire,[[-w*.8,inner],[-w,inner+.06],[-w,.93],[-w*.6,1],[w*.6,1],[w,.93],[w,inner+.06],[w*.8,inner],[-w*.8,inner]]);
    if (wood_) {
      turn(iron,[[-w*.7,1],[-w*.7,1.035],[w*.7,1.035],[w*.7,1]]);
      for (let i=0; i<10; i++) { const a = i*PI/5, at = (q,s) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => [x+R*q*cos(a)-u*s*sin(a),y+R*q*sin(a)+u*s*cos(a),z+v*s*.8]); p.loft(hub,[at(.12,4.6),at(.82,3.4)]); }
      p.loft(bark,[[-15,.17],[-11,.23],[11,.23],[15,.17]].map(([d,q]) => disk(x,y,z+d,R*q,20)));
      p.loft(iron,[[-17,.1],[17,.1]].map(([d,q]) => disk(x,y,z+d,R*q,14)));
    } else {
      p.loft(hub,[[-w*.5,.57],[w*.5,.57]].map(([d,q]) => disk(x,y,z+d,R*q,32)));
      p.loft(hub,[[-w*.9,.2],[w*.9,.2]].map(([d,q]) => disk(x,y,z+d,R*q,20)));
      for (let i=0; i<6; i++) { const a = i*PI/3; p.loft(iron,[-w*.62,w*.62].map(d => disk(x+R*.38*cos(a),y+R*.38*sin(a),z+d,R*.055,6))); }
      for (let i=0; i<24; i++) { const a = i*PI/12, at = q => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => [x+R*q*cos(a)-u*R*.045*sin(a),y+R*q*sin(a)+u*R*.045*cos(a),z+v*w*.72]); p.loft(tire,[at(.97),at(1.035)]); }
    }
    p.hard = h0; return;
  }
  p.loft(tire,[disk(x,y,z-10,r,8),disk(x,y,z+10,r,8)]);
  const plate = disk(x,y,z+side*11,r*.46,8);
  p.face(hub,side>0 ? plate : plate.reverse());
}

function warehouse(p) {
  p.box(0xc6b6a1,0,154,-158,736,308,448);
  p.box(0x887c73,0,25,-158,766,50,464);
  p.prism(0xe9d6ae,-158,449,[[-364,303],[364,303],[0,474]]);
  for (const s of signs) {
    // Terracotta roof with stepped tile courses and dark timber fascia.
    for (let i=0; i<4; i++) {
      const a = i*102, b = a+102, y = 494-i*48;
      const roof = [[a,y-23],[b,y-71],[b,y-48],[a,y]].map(([x,h]) => [s*x,h]);
      p.prism(i%2 ? 0xb8472b : 0xcb5a32,-158,514,s<0 ? roof.reverse() : roof,oak);
    }
    p.box(oak,s*345,176,68,32,260,28);
    for (let i=0; i<4; i++) {
      p.box(i%2 ? 0x998b80 : 0xa99d90,s*350,80+i*60,-158,53,56,460);
    }
    p.strip(bark,s*260,172,69,188,23,-s*1.03);
    p.strip(oak,s*99,365,69,201,19,s*.49);
    p.box(oak,s*158,138,79,26,276,40);
  }
  p.box(0xa93821,0,487,-158,40,26,522);
  p.box(oak,0,300,73,740,32,38);
  p.strip(oak,0,391,69,25,159);
  p.box(oak,0,262,82,354,33,53);
  p.box(dark,0,123,79,296,246,30);
  for (const s of signs) {
    const x = s*73;
    p.box(bark,x,121,94,140,242,12);
    for (let i=-1; i<=1; i++) p.strip(wood,x+35*i,121,102,5,242);
    for (const y of [27,216]) p.strip(0xd2924d,x,y,103,137,21);
    p.strip(pine,x,121,103,209,16,-s*.99);
    p.box(iron,s*21,121,107,19,40,9);
    p.strip(gold,s*21,124,113,11,12);
  }

  for (const [x,y,z] of [[-362,0,171],[-216,0,171],[-288,138,171],[-340,0,319]]) {
    crate(p,x,y,z,138);
  }
  for (const [x,z] of [[-186,324],[-53,351]]) {
    const profile = [[0,54],[21,60],[34,63],[75,68],[112,63],[125,60],[145,54]];
    p.loft([bark,iron,wood,wood,iron,bark],profile.map(([y,r]) => ring(x,y,z,r,7)),pine,null);
    p.face(bark,rect(x,146,z,8,96));
  }

  // Handcart loaded with another shipping crate.
  for (const z of [206,316]) p.box(oak,194,76,z,444,17,17);
  p.box(bark,302,91,261,237,26,165);
  crate(p,321,104,261,116);
  for (const s of signs) {
    p.box(wood,302,129,261+s*77,238,67,13);
    p.box(pine,302,162,261+s*77,243,11,16);
    wheel(p,288,69,261+s*101,69/cos(PI/8),s,oak,wood);
  }
}

function container(p,x,y,z,c,shade) {
  p.box(c,x,y+68,z,345,136,162);
  for (let i=-4; i<=4; i++) {
    p.strip(shade,x+34*i,y+68,z+82,12,112);
    p.face(shade,rect(x+34*i,y+137,z,12,145));
  }
  for (const s of signs) {
    p.strip(shade,x+163*s,y+68,z+82,13,136);
    p.strip(cream,x+145*s,y+113,z+83,17,16);
    const end = x+s*174;
    for (const dz of [-54,0,54]) {
      const line = [[end,y+8,z+dz+4],[end,y+8,z+dz-4],[end,y+128,z+dz-4],[end,y+128,z+dz+4]];
      p.face(shade,s>0 ? line : line.reverse());
    }
  }
  p.strip(white,x-91,y+94,z+83,77,31);
}

function depot(p) {
  p.box(0x8295a8,0,195,-216,816,390,402);
  p.box(iron,0,37,-216,837,74,417);
  p.box(0x365778,0,363,-216,843,53,429);
  // Folded sheet roof. The same ridges run down both slopes.
  for (let i=0; i<11; i++) {
    const x = -440+80*i;
    for (const s of signs) {
      const points = [[0,0],[55,0],[63,14],[72,14],[80,0]];
      for (let j=1; j<points.length; j++) {
        const [a,h] = points[j-1], [b,k] = points[j];
        const quad = [[x+a,390+h,-216+s*232],[x+b,390+k,-216+s*232],
          [x+b,486+k,-216],[x+a,486+h,-216]];
        p.face([0,0x9db3c3,0x657e95,silver,steel][j],s>0 ? quad : quad.reverse());
      }
    }
  }
  for (const s of signs) {
    const x = s*439;
    const gable = [[x,385,16],[x,385,-448],[x,486,-216]];
    p.face(steel,s>0 ? gable : gable.reverse());
    p.box(iron,0,382,-216+s*229,880,21,13);
    const door = s*195;
    p.box(navy,door,149,-5,324,298,34);
    const height = s>0 ? 122 : 272;
    p.box(silver,door,284-height/2,14,286,height,10);
    for (let y=269; y>284-height; y-=34) p.strip(steel,door,y,21,286,5);
    for (const side of signs) {
      const post = door+side*154;
      p.box(gold,post,65,24,22,130,26);
      for (let i=0; i<3; i++) p.strip(dark,post,23+i*38,38,23,17,.47);
    }
    p.strip(gold,door,318,-12,99,19);
  }
  container(p,-244,0,134,0xe9582c,0xa33826);
  container(p,-244,0,309,0x2379c9,0x195497);
  container(p,-244,138,139,0x24ab99,0x147975);

  const lift = new Part();
  lift.box(iron,0,54,0,180,47,119);
  lift.box(gold,18,90,0,161,48,124);
  lift.box(gold,69,122,0,57,41,118);
  if (HI) {   // 骨組みだけの運転席。座席・ハンドル・運転する人
    const q = fine(lift), bar = (A,B,r=3.6) => cord(q,iron,[A,B],r,8), skin = 0xd9a47c, vest = 0xff7427, cloth = 0x2f4a6b;
    for (const z of [-56,56]) { bar([-52,112,z],[-44,198,z]); bar([56,140,z],[50,198,z]); bar([-44,198,z],[50,198,z]); }
    for (let k=0; k<7; k++) bar([-44+k*15.6,199,-56],[-44+k*15.6,199,56],2.6);
    for (const y of [122,160]) bar([57,y,-56],[54,y,56],2.6);
    lift.box(dark,-16,113,0,78,5,100); lift.box(0x23262e,26,122,0,40,16,50); lift.box(0x23262e,46,146,0,10,46,48);
    lift.box(iron,-52,124,0,12,30,84); cord(q,iron,[[-48,136,0],[-31,148,0]],3,8);
    cord(q,dark,Array.from({length:21},(_,k) => { const a = k*PI/10; return [-30+7*cos(a),149+9*cos(a),13*sin(a)]; }),2,6);
    orb(q,cloth,24,136,0,15,9,19,16,8);
    orb(q,(a,k) => k%5===2 ? 0xf1f3c8 : vest,25,154,0,13,20,19,20,14);
    orb(q,skin,20,181,0,9.5,11,9,18,12); orb(q,0xf2c230,21,187,0,11.5,8.5,11,18,8); cord(q,0xf2c230,[[10,187,-6],[7,186,0],[10,187,6]],2,6);
    for (const z of [-1,1]) { cord(q,cloth,[[20,134,z*9],[-6,136,z*11],[-14,122,z*11],[-15,115,z*11]],7,10); orb(q,dark,-19,117,z*11,9,4.5,5.5,12,6); cord(q,vest,[[24,166,z*17],[12,153,z*21],[2,149,z*18]],5.4,10); cord(q,skin,[[4,149,z*19],[-14,151,z*14],[-27,151,z*11]],3.8,9); orb(q,skin,-29,152,z*11,4.6,4.4,4.6,10,7); }
    for (const z of [-50,50]) { cord(q,iron,[[-56,152,z],[-66,154,z]],2.4,6); q.hard = true; orb(q,silver,-68,154,z,4,8,8,14,8); orb(q,0xfff2c0,-72,154,z,3,6,6,12,6); }
  } else {
    lift.prism(0x407593,0,105,[[-58,113],[49,113],[49,189],[-41,189]]);
    lift.strip(iron,-45,150,54,9,76,-.22);
    lift.strip(iron,43,150,54,9,76);
    lift.box(gold,0,195,0,130,17,130);
  }
  for (const s of signs) {
    lift.box(dark,-92,129,s*47,15,223,15);
    lift.box(iron,-143,29,s*36,115,10,13);
    for (const x of [-57,59]) wheel(lift,x,34,65*s,34/cos(PI/8),s,dark,silver);
  }
  lift.box(gold,-92,219,0,20,20,115);
  lift.box(orange,35,211,0,19,16,19);
  lift.box(wood,-149,41,0,93,14,97);
  lift.box(pine,-149,87,0,85,78,91);
  lift.strip(oak,-149,87,47,14,78);
  return [{part:lift,pose(mesh,t) {
    mesh.position.set(.238+.102*sin(t*1.65),0,.25);
  }}];
}

function vault(p) {
  const leds = new Part();
  // Chamfered shell with a recessed light strip wrapping the upper floor.
  function shell(part,c,w,d,bottom,top,cap=null,base=null) {
    const a = w/2, b = d/2, k = 57;
    part.loft(c,[bottom,top].map(y =>
      [[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]]
        .map(([x,z]) => [x,y,z-148])),cap,base);
  }
  shell(p,navy,787,551,0,65);
  shell(p,white,800,562,65,329,white,white);
  shell(p,navy,774,541,329,395);
  shell(leds,cyan,780,547,347,378,cyan,cyan);
  shell(p,white,810,570,395,477,white,white);
  shell(p,silver,761,521,477,488,silver);
  for (const s of signs) {
    p.box(0xe6eef8,s*306,181,121,109,325,71);
    p.box(blue,s*306,276,159,38,77,10);
    leds.strip(cyan,s*306,276,166,13,57);
    p.box(steel,s*401,185,-147,10,215,291);
    for (let i=-1; i<=1; i++) p.box(white,s*407,185,-147+i*95,14,225,68);
  }
  // Landing circle and alignment marks.
  p.loft(blue,[ring(0,489,-148,167,16),ring(0,489,-148,143,16)],null,null);
  for (const s of signs) p.face(white,rect(57*s,490,-148,31,183));
  p.face(white,rect(0,490,-148,86,31));

  p.box(navy,0,156,134,433,312,29);
  p.box(iron,0,164,149,329,222,6);
  for (let y=194; y<=264; y+=24) p.strip(steel,0,y,154,320,8);
  leds.strip(cyan,0,293,151,342,12);
  p.box(navy,0,29,290,227,58,300);
  for (let i=0; i<10; i++) p.face(silver,rect(0,59,162+i*28,205,17));
  for (const s of signs) leds.box(cyan,111*s,58,291,8,7,298);

  function cargo(x,y,z,c) {
    p.box(c,x,y+49,z,128,98,121);
    p.box(navy,x,y+87,z,134,18,127);
    p.strip(white,x,y+49,z+62,67,23);
    for (const s of signs) p.face(navy,rect(x+s*39,y+99,z,13,121));
  }
  cargo(0,60,221,orange);
  cargo(0,60,364,blue);
  for (const s of signs) {
    cargo(227*s,0,230,blue);
    cargo(369*s,0,230,white);
    cargo(296*s,100,230,orange);
    cargo(296*s,0,364,s>0 ? blue : white);
  }

  const drone = new Part();
  drone.box(orange,0,-39,0,60,43,58);
  drone.box(navy,0,-14,0,75,11,65);
  drone.box(0x708daf,0,3,0,87,27,73);
  drone.box(blue,0,5,37,55,14,8);
  for (const s of signs) {
    drone.box(navy,0,7,38*s,155,11,15);
    for (const x of [-73,73]) {
      drone.loft(iron,[ring(x,10,38*s,32,6),ring(x,22,38*s,32,6)],cyan);
      drone.face(navy,rect(x,23,38*s,52,9));
    }
  }
  return [{part:leds,material:glow},{part:drone,pose(mesh,t) {
    const a = t*1.16;
    mesh.position.set(.25*sin(a),.568+.009*sin(a*3),.235*cos(a)-.089);
    mesh.rotation.y = a+PI/2;
  }}];
}

function gate(p) {
  // Each spandrel stops at the intrados, leaving a real tunnel along Z.
  function arc(i,r) {
    const a = (i/12-.5)*PI;
    return [r*sin(a),145+r*cos(a)];
  }
  const as = (k,f) => { const from = p.positions.length/3; f(); if (HI) (p.kinds ||= []).push([from,p.positions.length/3,k]); };
  if (HI) as(14,() => {   // 一つずつ切り出したアーチ石。角を落とし、間に奥まった目地を見せる
    const M = 48, ringArc = (r,z) => Array.from({length:M+1},(_,j) => [...arc(j/M*12,r),z]);
    for (const s of signs) { const u = ringArc(156,201*s), v = ringArc(190,201*s); for (let j=0; j<M; j++) { const q = [u[j],u[j+1],v[j+1],v[j]]; p.face(0x6d665c,s>0 ? q : q.reverse()); } }
    { const u = ringArc(156,-201), v = ringArc(156,201), o = ringArc(190,-201), w = ringArc(190,201); for (let j=0; j<M; j++) { p.face(0x6d665c,[u[j],u[j+1],v[j+1],v[j]]); p.face(0x6d665c,[o[j+1],o[j],w[j],w[j+1]]); } }
    const N = 5;
    for (let i=0; i<12; i++) {
      const tone = [0xd6cbb5,0xbcae98,0xcabda6,0xc4b69e][(i*7+3)%4];
      const loop = (g,q,z) => [...Array.from({length:N+1},(_,j) => [...arc(i+g+(1-2*g)*j/N,154+q),z]),...Array.from({length:N+1},(_,j) => [...arc(i+1-g-(1-2*g)*j/N,193-q),z])];
      const R = [loop(.075,3.5,-206),loop(.035,0,-202),loop(.035,0,202),loop(.075,3.5,206)], n = R[0].length;
      for (let k=0; k<3; k++) for (let j=0; j<n; j++) { const e = (j+1)%n; p.face(tone,[R[k][j],R[k][e],R[k+1][e],R[k+1][j]]); }
      for (const k of [0,3]) for (let j=0; j<N; j++) { const q = [R[k][j],R[k][j+1],R[k][n-2-j],R[k][n-1-j]]; p.face(tone,k ? q : q.reverse()); }
    }
  });
  for (let i=0; i<12; i++) {
    const a = arc(i,154), b = arc(i+1,154), c = arc(i+1,192), d = arc(i,192);
    const color = i%2 ? 0xd6cbb5 : 0xbcae98;
    for (const s of signs) {
      const wall = [a,b,[b[0],356],[a[0],356]].map(v => [...v,166*s]);
      const trim = [a,b,c,d].map(v => [...v,205*s]);
      p.face(0x888888,s>0 ? wall : wall.reverse());
      if (!HI) p.face(color,s>0 ? trim : trim.reverse());
    }
    if (HI) continue;
    p.face(color,[[...a,-205],[...b,-205],[...b,205],[...a,205]]);
    p.face(color,[[...c,-205],[...d,-205],[...d,205],[...c,205]]);
  }
  p.box(0xafa795,0,363,0,326,21,382);
  for (const s of signs) {
    as(14,() => { p.prism(0xe6d9bc,202*s,15,[[-19,299],[19,299],[27,347],[-27,347]]);
    for (const x of [-108,0,108]) p.box(0xbab4a8,x,394,156*s,57,41,58); });

    const x = 297*s;
    p.box(0x777578,x,182,0,286,364,385);
    for (let i=0; i<6; i++) {
      const y = 29+i*58;
      const edge = x+144*s;
      const outer = [[edge,y-27,s*191],[edge,y-27,-s*191],
        [edge,y+27,-s*191],[edge,y+27,s*191]];
      p.face(i%2 ? 0x9e9b95 : 0xaaa79f,outer);
      for (const side of signs) {
        const w = 143+side*(i%2 ? 39 : -39);
        const mid = x+side*(143-w/2);
        const c = side*s>0 ? 0xada9a0 : 0x979596;
        p.strip(c,mid,y,194,w-4,54);
        p.face(c,[[mid-w/2+2,y-27,-194],[mid-w/2+2,y+27,-194],
          [mid+w/2-2,y+27,-194],[mid+w/2-2,y-27,-194]]);
      }
    }
    p.box(0x777777,x,350,0,302,26,405);
    p.box(0xc6c1b7,x,374,0,306,23,412);
    for (const side of signs) {
      as(14,() => { for (const dx of [-113,0,113]) p.box(0xb1aea6,x+dx,414,167*side,72,58,72);
      p.box(0xb1aea6,x+113*side,414,0,72,58,95); });
      p.box(0x35363e,x,251,196*side,23,91,6);
      p.box(0xcac5ba,x,203,196*side,60,12,14);
      p.box(0xccc4b3,172*s,72,189*side,42,144,28);
      as(14,() => p.box(0xb5a792,172*s,146,189*side,49,19,36));
    }
  }

  // A forked pennant, folded so it is also visible from overhead.
  p.box(oak,0,462,0,12,176,12);
  p.box(gold,0,542,0,19,16,19);
  if (HI) {
    const from = p.positions.length/3;
    const Z = (x,y) => 13*Math.sin(x*.035+y*.01)*Math.min(1,x/50), f = (c,v) => p.face(c,v);
    sheet(f,blue,[[0,459],[125,455],[125,493],[0,497]],12,5,Z,1); sheet(f,blue,[[0,497],[125,493],[125,531],[0,535]],12,5,Z,1);
    for (const k of signs) sheet(f,blue,[[125,493],[140,493],[196,493+44*k],[125,493+38*k]],7,5,Z,1);
    sheet(f,cream,[[21,495],[48,468],[75,494],[48,521]],6,6,Z,2);
    hem(f,gold,[[0,459],[125,455],[196,449],[140,493],[196,537],[125,531],[0,535]],Z,1.8);
    (p.kinds ||= []).push([from,p.positions.length/3,13]);
  } else for (const points of [
    [[0,459,0],[86,448,27],[86,524,27],[0,535,0]],
    [[86,448,27],[193,459,-6],[148,493,8]],
    [[86,448,27],[148,493,8],[86,524,27]],
    [[86,524,27],[148,493,8],[193,535,-6]],
  ]) {
    p.face(blue,points);
    p.face(0x1553b7,points.slice().reverse());
  }
  if (!HI) p.face(cream,[[21,495,8],[48,466,17],[75,488,25],[48,518,17]]);
}

function road(p,c,top=c) {
  // All four edges meet at y=17, with no raised border.
  p.loft(c,[rect(0,7,0,1000,1000),rect(0,17,0,1000,1000)],top);
}

function dirt(p) {
  road(p,0xb1895d);
  for (const [x,z,r] of [[-429,-316,27],[-387,-287,14],[139,-448,22],[168,-419,13],
    [447,59,31],[405,87,18],[-59,441,19],[-395,377,24],[416,315,16],[-449,61,16]]) {
    if(HI) { boulder({positions:p.positions,face:(c,q)=>p.face(c,q.map(v=>v.map(e=>e*4)))},0xa29586,x/4,3.75,z/4,r*.24,r*.155,0xb6a794); continue; }
    p.loft(0x958475,[ring(x,17,z,r,5),ring(x+3,17+r*.53,z,r*.6,5)],0xc5b19a,null);
  }
}

function stone(p) {
  const mortar = 0x696867;
  if (HI) { road(p,mortar,0xa8a398); return; }   // 目地は石の質感が描く。面を割ると目地が二重になる
  road(p,mortar,null);
  const colors = [0xaaa69b,0x989694,0xb3afa6,0xa4a19e,0xa19f99];
  // Tile the top plane with stones and joints, including half joints at the edges.
  for (let row=0; row<8; row++) {
    const z = -437.5+125*row;
    for (const s of signs) p.face(mortar,rect(0,17,z+s*59.75,1000,5.5));
    for (let i=0; i<5+row%2; i++) {
      const start = -500+200*i-100*(row%2);
      const a = Math.max(-500,start)+5, b = Math.min(500,start+200)-5;
      const c = colors[(row*3+i*2+row*i)%colors.length];
      const points = [[a,17,z+48],[a+10,17,z+57],[b-10,17,z+57],[b,17,z+48],
        [b,17,z-48],[b-10,17,z-57],[a+10,17,z-57],[a,17,z-48]];
      p.face(c,points);
      for (const x of [a-2.5,b+2.5]) p.face(mortar,rect(x,17,z,5,114));
      const corners = rect((a+b)/2,17,z,b-a,114);
      corners.forEach((v,k) => p.face(mortar,[v,points[2*k+1],points[2*k]]));
    }
  }
}

function asphalt(p) {
  const from = p.positions.length/3;
  road(p,0x474b53);
  if (HI) for (const [x,z,l,a] of [[-330,-210,260,.3],[210,-330,190,1.5],[300,240,250,.9],[-180,320,170,2.4]]) {
    let u = x, v = z;   // 補修したひび
    for (let i=0;i<9;i++) { const b = a+1.1*(hash(i,x)-.5), k = l/9, u2 = u+k*sin(b), v2 = v+k*cos(b), w = 2.2+1.4*hash(i,z); p.face(0x35383f,[[u-w*cos(b),17.4,v+w*sin(b)],[u+w*cos(b),17.4,v-w*sin(b)],[u2+w*cos(b),17.4,v2-w*sin(b)],[u2-w*cos(b),17.4,v2+w*sin(b)]].reverse()); u = u2; v = v2; }
  }
  (p.kinds ||= []).push([from,p.positions.length/3,10]);
}
