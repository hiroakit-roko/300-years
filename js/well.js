// Dimensions in thousandths of a tile. The open side faces +Z.
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr, pool } from './refine.js';
import { HI, crafted, roundRings, crease, sole } from './detail.js';
import { rope as cord } from './fine.js';

const builders = { well_wood: wood, well_stone: stone, well_hydrant: hydrant };
export const WELLS = Object.fromEntries(Object.keys(builders).map(id => [id,true]));

const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const water = 0x14608f, blue = 0x188ccb, sky = 0x70e1ff;

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

// Circular section perpendicular to the winch or pipe.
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
    sole(this);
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

export function createWell(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : '?';
  if (!cache.has(key)) {
    const body = new Part();
    let bucket;
    if (key === '?') body.box(timber,0,40,0,80,80,80);
    else bucket = builders[key](body);
    cache.set(key,{
      geometry: body.geometry(),
      bucket: bucket?.geometry(),
      material: crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}),1),
    });
  }
  const {geometry,bucket,material} = cache.get(key);
  const group = new THREE.Group();
  function add(g) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  add(geometry);
  if (bucket) {
    const lift = add(bucket);
    group.userData.animate = t => { lift.position.y = .027*sin(t*1.15); };
  }
  return key==='well_hydrant' || key==='well_stone' ? trim(key,group) : group;
}

const wet = (p,x,y,z,r) => pool((c,q) => p.face(c,q),x,y,z,r,{p});

function pail(p,x,y,z,r,h) {
  const profile = [[0,.81],[.62,.92],[.78,.98],[1,1],[1,.83]];
  p.loft([timber,iron,bark,pine],profile.map(([v,k]) => ring(x,y+h*v,z,r*k,8)),
    water,y ? oak : null);
  wet(p,x,y+h+1.5,z,r*.84);
}

function hanging(x,y,z,bottom) {
  const p = new Part();
  pail(p,x,bottom,z,70,104);
  const join = bottom+159;
  for (const s of signs) {
    p.loft(iron,[rect(x+s*62,bottom+90,z,13,12),rect(x,join,z,13,12)]);
  }
  // The rope's upper end travels inside the winding drum.
  p.loft(rope,[rect(x,join-6,z,14,14),rect(x,y,z,14,14)]);
  return p;
}

const plain = p => ({ face:(c,...v) => p.face(c,v) });

function winch(p,y,z,end) {
  p.loft(bark,[-355,end].map(x => axle(x,y,z,30,6)),pine,pine);
  if (HI) {   // 胴に巻いた一本の縄。両脇は木のつば
    for (const x of [-104,6]) p.loft(timber,[x,x+13].map(u => axle(u,y,z,47,6)),oak,oak);
    const T = 8, N = 26*T, from = p.positions.length/3;
    cord(plain(p),(i,j) => (i+j*2)%5 ? rope : 0xd9a95f,Array.from({length:N+1},(_,i) => {
      const a = i/26*2*PI; return [-86+i/N*88,y+36*sin(a),z+36*cos(a)];
    }),6.1,8);
    (p.kinds ||= []).push([from,p.positions.length/3,17]);
    return;
  }
  p.loft([timber,rope,timber],[-104,-91,6,19].map(x => axle(x,y,z,44,6)),oak,oak);
}

// Stagger the courses by half a stone. Only the exposed faces are needed.
function masonry(p,rough) {
  const colors = rough ? [0xa79d8a,0x847d75,0xb5aa99,0x948878,0xc4bca7]
    : [0xa69888,0xc6b6a1,0xb2a696,0xd3c5ac,0xbab2a6];
  const caps = [0xe6d9bc,0xcbbda6,0xf0e6cf,0xd8c9ae];
  const F = HI ? 4 : 1, n = 12*F;
  const profile = rough
    ? [[0,297],[66,292],[83,272],[101,294],[154,299],[177,278],[174,203],[133,203]]
    : [[0,279],[77,279],[84,279],[159,279],[159,301],[226,301],[226,214],[183,214]];
  const joint = rough ? 3 : 2;
  const rows = profile.map(([y,r],i) => ring(0,y,0,r,n,i<joint ? .5*F : 0));
  if (rough) {
    for (let i=0; i<n; i++) {
      for (let j=1; j<=3; j++) rows[j][i][1] += 11*sin(Math.floor(i/F)*4);
      for (let j=4; j<=6; j++) rows[j][i][1] += 10*cos(Math.floor(i/F)*2);
    }
  }
  const start = p.positions.length/3, crown = [];
  for (let i=0; i<n; i++) {
    const k = (i+1)%n;
    const m = Math.floor(i/F), low = colors[m%5], high = colors[(m*3+1)%5], cap = caps[m%4];
    const shades = rough ? [low,low,high,high,high,high,0x645b50]
      : [low,0x746960,high,0x857967,cap,cap,0x857967];
    for (let j=0; j<shades.length; j++) {
      const a = rows[j], b = rows[j+1];
      const at = p.positions.length/3;
      p.face(shades[j],[a[i],a[k],b[k],b[i]]);
      if (j>2) crown.push([at,p.positions.length/3,14]);
    }
  }
  if (HI) {   // 縁は一つずつ切った石。継ぎ目は溝の影で描く
    (p.kinds ||= []).push([start,p.positions.length/3,2],...crown);
    const from = p.positions.length/3;
    for (let i=0; i<n; i+=F) cord(plain(p),0x57504a,rows.slice(3,7).map(r => r[i]),2,6);
    p.kinds.push([from,p.positions.length/3,17]);
  }
  p.face(water,rows.at(-1));
  wet(p,0,profile.at(-1)[0]+2,0,rough ? 200 : 211);
}

function wood(p) {
  masonry(p,true);
  for (const s of signs) {
    const x = 251*s;
    p.loft([bark,oak,rope],[ring(x,136,0,41,6),ring(x+7*s,340,0,32,6),
      ring(x,417,0,34,6),ring(x,445,0,35,6)],pine);
    for (const side of signs) {
      p.loft(bark,[ring(x,427,side*9,24,5),ring(x,548,side*52,21,5)],pine);
    }
    p.loft(rope,[x-13,x+13].map(u => axle(u,509,0,37,6)),timber,timber);
  }
  winch(p,509,0,355);
  pail(p,-278,0,270,87,124);
  pail(p,282,0,249,71,100);
  return hanging(-42,509,13,252);
}

function stone(p) {
  masonry(p,false);
  p.box(oak,0,694,-101,614,58,54);
  for (const s of signs) {
    p.box(bark,s*238,445,-101,53,462,59);
    // Three overlapping courses of red clay tiles on each slope.
    for (let i=0; i<3; i++) {
      const a = 54*i, y = 740-40*i;
      const profile = x => [[y,a],[y-33,a+54],[y-57,a+54],[y-17,a]]
        .map(([h,d]) => [x,h,-101+s*d]);
      const sections = [-324,324].map(profile);
      if (s<0) sections.forEach(v => v.reverse());
      p.loft(i%2 ? 0xb8472b : 0xd55f34,sections,oak,oak);
      for (let j=0; j<5-i%2; j++) {
        const x = (j-2)*120+(i%2 ? 60 : 0);
        const seam = [[x,y+1,a],[x,y-32,a+54],[x+7,y-32,a+54],[x+7,y+1,a]]
          .map(([u,h,d]) => [u,h,-101+s*d]);
        p.face(0x963e27,s>0 ? seam : seam.reverse());
      }
    }
  }
  p.box(0xa93821,0,739,-101,666,25,39);
  winch(p,477,-101,313);
  p.box(iron,310,425,-101,23,141,29);
  p.loft(timber,[310,393].map(x => axle(x,365,-101,18,6)),pine);

  // A fire ladder leans on the left eave.
  for (const x of [-312,-190]) {
    p.loft(timber,[rect(x,0,371,23,28),rect(x,652,57,23,28)],pine);
  }
  for (let i=1; i<=6; i++) {
    const y = 95*i;
    const z = 371-y*314/652;
    p.loft(pine,[-312,-190].map(x => axle(x,y,z,14,4)));
  }
  pail(p,265,0,280,107,137);
  return hanging(-42,477,-88,254);
}

// 塗った鉄と布：石や木の目を出さない
function hydrant(p) {
  fittings(p);
  if (HI) p.kinds = [[0,p.positions.length/3,9],...(p.kinds || [])];
}

function fittings(p) {
  const red = 0xed3827, crimson = 0xa91f20, brass = 0xffbb3c;
  const x = 127, z = -121;
  // Cross-braced stand under the open, banded steel tank.
  for (const s of signs) {
    for (const side of signs) {
      const leg = x+side*135, depth = z+s*135;
      p.loft(iron,[rect(leg,0,depth,37,37),rect(leg,352,depth,37,37)]);
      p.loft(steel,[rect(leg,42,depth,35,18),rect(x-side*135,311,depth,35,18)]);
    }
  }
  const tank = [[319,196],[359,235],[397,235],[664,235],[699,235],[799,235],[799,217],[761,217]];
  const paint = 0x719db7, band = 0x314e67;
  p.loft([steel,band,paint,band,paint,silver,band],
    tank.map(([y,r]) => ring(x,y,z,r,12)),water,band);
  wet(p,x,764,z,216);
  // Water drop painted on the front panel.
  p.face(0xe0faff,[[0,617],[-50,541],[-50,501],[-28,477],[28,477],[50,501],[50,541]]
    .map(([u,y]) => [x+u,y,z+228]));

  const hx = -215, hz = 128;
  const body = [[0,126],[42,126],[62,99],[306,99],[317,119],[347,119],[407,72],[425,40]];
  p.loft([iron,crimson,red,brass,crimson,red,red],
    body.map(([y,r]) => ring(hx,y,hz,r,8)),red);
  p.loft(brass,[425,457].map(y => ring(hx,y,hz,35,6)),brass);
  for (const s of signs) {
    const pipe = [[70,50],[128,50],[136,69],[167,69]];
    const ends = pipe.map(([u,r]) => axle(hx+s*u,230,hz,r,6));
    if (s<0) ends.forEach(v => v.reverse());
    p.loft([crimson,brass,red],ends,brass);
  }
  const front = [[58,63],[112,63],[125,79],[157,79]];
  const outlet = (d,r) => ring(0,0,0,r,6).map(([u,,v]) => [hx+v,224+u,hz+d]);
  p.loft([red,iron,brass],front.map(([d,r]) => outlet(d,r)),brass);
  p.loft(iron,[outlet(157,34),outlet(181,34)],silver);

  // One continuous spiral of canvas hose, with a coupling on its free end.
  if (HI) {
    // 丸い布ホースを三巻き。先は口金へ
    const q = {hard:true,face:(c,...v) => p.face(c,v)}, P = [];
    for (let i=0; i<=110; i++) { const a = i/110*3.25*2*PI, r = 34+i*.98; P.push([166+r*Math.sin(a),20+3*Math.sin(i*.4),222+r*Math.cos(a)]); }
    const e = P.at(-1), t = P.at(-2), d = [e[0]-t[0],e[2]-t[2]], l = Math.hypot(...d), g = k => [e[0]+d[0]/l*k,20,e[2]+d[1]/l*k];
    cord(q,0xf0a62c,P,17,14); cord(q,0xffd98a,P.map(([x,y,z]) => [x,y+15.6,z]),3.2,6);
    cord(q,iron,[g(-4),g(18)],21,16); cord(q,silver,[g(16),g(34)],24,16); cord(q,iron,[g(32),g(72)],u => 20-8*u,16); cord(q,silver,[g(70),g(80)],14,16);
    return;
  }
  const coils = [];
  for (let i=0; i<=18; i++) {
    const a = i*2*PI/9, r = 30+i*6;
    coils.push([[0,22],[22,0],[0,-22],[-22,0]].map(([dr,dy]) =>
      [166+(r+dr)*sin(a),22+dy,222+(r+dr)*cos(a)]));
  }
  p.loft(0xffb433,coils,null,iron);
  p.loft([iron,silver],[coils.at(-1),axle(202,24,360,33,4),axle(256,24,360,17,4)],iron);
}
