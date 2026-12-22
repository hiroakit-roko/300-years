// Dimensions in thousandths of a tile. The open side faces +Z.
import * as THREE from 'three';
import { crafted, crease, sole, HI, flameify } from './detail.js';
import { fineLoft, kindAttr } from './refine.js';
import * as R from './relics.js';
import { bevelBox, rope as cord, shade } from './fine.js';

export const CACHES = {
  cache_food:  {name:'保存食の籠'},
  cache_wood:  {name:'丸太の山'},
  cache_stone: {name:'切り石の山'},
  cache_metal: {name:'鉱石の荷車'},
  cache_gold:  {name:'黄金の宝箱'},
  cache_know:  {name:'知識の石碑'},
};

const builders = {
  cache_food: food, cache_wood: wood, cache_stone: stone,
  cache_metal: metal, cache_gold: treasure, cache_know: knowledge,
};
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const clay = 0xc57041, ochre = 0xe79b56, cream = 0xffefba, jade = 0x38b8aa;
const brass = 0xc47c1e, gold = 0xffb71c, honey = 0xffdf52;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}),.001,14);
const grape = new Set([0x7140c7,0xb046a8,0x5353cd,0x8738bc]);
const glow = new THREE.MeshBasicMaterial({
  vertexColors:true, transparent:true, depthWrite:false, toneMapped:false,
  blending:THREE.AdditiveBlending, side:THREE.DoubleSide, forceSinglePass:true,
});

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
    crease(g,44);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const flat = p => ({hard:true, face:(c,...v)=>p.face(c,v)});
const rnd = (a,b=0) => { const v=sin(a*127.1+b*311.7)*43758.5453; return v-Math.floor(v); };

// Tilt the diamonds towards the sky so they read from above as well as in front.
const star = new Part();
star.face(cream,[[0,-12,25],[13,0,0],[0,12,-25],[-13,0,0]]);
const diamond = star.geometry();
// 宝のきらめき：十字に伸びる光。いつもカメラを向く
let glint = null;
const spark = () => {
  if (!glint) {
    const n = 64, d = new Uint8Array(n*n*4);
    for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
      const u = Math.abs((x+.5)/n*2-1), v = Math.abs((y+.5)/n*2-1), r = Math.hypot(u,v), e = Math.max(0,1-r);
      const k = Math.min(1,e*e*(.05/(u+.03)*(1-v)+.05/(v+.03)*(1-u))*.8+Math.exp(-r*r*40)), i = (y*n+x)*4;
      d[i] = 255; d[i+1] = 246; d[i+2] = 214; d[i+3] = 255*k;
    }
    glint = new THREE.DataTexture(d,n,n); glint.magFilter = glint.minFilter = THREE.LinearFilter; glint.colorSpace = THREE.SRGBColorSpace; glint.needsUpdate = true;
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({map:glint,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));
};

export function createCache(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'cache_food';
  if (!cache.has(key)) {
    const body = new Part(), light = new Part();
    const points = builders[key](body,light);
    cache.set(key,{body:body.geometry(),light:light.geometry(),points});
  }
  const {body,light,points} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  const pile = new THREE.Mesh(body,matte);
  pile.castShadow = pile.receiveShadow = true;
  const gleam = new THREE.Mesh(light,glow.clone());
  root.add(pile,gleam);
  const stars = points.map(([x,y,z],i) => {
    const m = HI ? spark() : new THREE.Mesh(diamond,glow.clone());
    m.position.set(x,y,z);
    m.rotation.y = (i-1)*2*PI/3;
    root.add(m);
    return m;
  });
  group.userData.height = body.boundingBox.max.y*.001;
  group.userData.animate = t => {
    gleam.material.opacity = .47+.16*sin(3.1*t);
    for (let i=0; i<stars.length; i++) {
      const m = stars[i], a = t*2.8+i*2*PI/3;
      const f = .5+.5*sin(a);
      m.material.opacity = .84*f*f;
      m.scale.setScalar((.35+.78*f)*(HI ? 74 : 1));
      m.position.y = points[i][1]+9*sin(a*.5);
    }
  };
  group.userData.animate(0);
  return group;
}

// Two pyramids sharing an irregular equator.
function lump(p,c,x,y,z,r,h,cap=c) {
  if (HI) {
    if (grape.has(c)) return R.grapes(p,c,x,y,z,r);
    if (c===gold) return R.coins(p,x,y-h*.3,z,r,h);
    if (c===jade) return R.gem(p,c,x,y+6,z+6,r*1.2);
    const n = c===clay ? 1 : 3;   // ひとつの塊を、大小の割れ石に分ける
    const from = p.positions.length/3;
    for (let i=0; i<n; i++) { const a = i*2.3+x, k = i ? .5 : .78; R.boulder(p,c,x+(i ? r*.62*sin(a) : 0),y-(i ? h*.35 : 0),z+(i ? r*.62*cos(a) : 0),r*k,h*k*1.05,cap); }
    (p.kinds ||= []).push([from,p.positions.length/3,14]);   // 石の質感に固定する
    return;
  }
  const edge = ring(x,y,z,r,4,x*.01);
  const top = [x+r*.19,y+h,z-r*.21], base = [x,y-h,z];
  for (let i=0; i<4; i++) {
    const a = edge[i], b = edge[(i+1)%4];
    p.face(i===0 ? cap : c,[a,b,top]);
    p.face(c,[b,a,base]);
  }
}

function food(p,light) {
  // Uneven skirt of the hide under the provisions.
  const edge = [[-207,189],[-64,168],[23,213],[86,178],[198,184],[170,79],
    [214,-9],[181,-91],[202,-195],[72,-162],[-50,-192],[-207,-181],[-181,-43],[-218,38]];
  if (HI) R.pelt(p,edge); else edge.forEach(([x,z],i) => {
    const [u,v] = edge[(i+1)%edge.length];
    p.face(i%3 ? 0xd6a365 : 0xe6b97b,[[0,9,0],[x,1,z],[u,1,v]]);
  });

  for (const x of [-174,70]) p.loft(bark,[rect(x,0,-122,23,26),rect(x,279,-122,19,20)],pine);
  p.box(timber,-52,249,-103,306,22,24);
  for (const x of [-174,70]) p.box(rope,x,249,-110,33,30,48);
  // Split tails, silvery bellies and tapered heads on the drying rail.
  for (let i=0; i<3; i++) {
    const x = -125+i*73, y = 151+9*sin(i*4);
    if (HI) { R.fish(p,x,196,y-60,-84); continue; }
    p.loft(rope,[rect(x,197,-86,9,8),rect(x,260,-93,9,8)],rope);
    const tail = [x,194,-83], chin = [x+5,y-60,-82];
    const left = [x-23,220,-88], right = [x+23,220,-88];
    p.face(ochre,[tail,right,left]);
    p.face(ochre,[left,right,tail]);
    const fin = [[x-27,y,-84],[x,y,-63],[x+26,y,-84],[x,y,-101]];
    for (let j=0; j<4; j++) {
      const a = fin[j], b = fin[(j+1)%4];
      p.face(j%2 ? 0x619ba2 : silver,[a,b,tail]);
      p.face(j%2 ? 0x568498 : cream,[b,a,chin]);
    }
    p.face(iron,[[x+5,y-30,-69],[x+15,y-30,-69],[x+10,y-20,-66]]);
  }

  const jar = [[3,40],[85,66],[118,61],[147,32],[164,40],[164,26]];
  if (HI) jar.push([158,24],[146,27],[118,50],[70,54]);
  p.loft([clay,jade,ochre,clay,rope,0x8a4a2c,0x4a2b20,0x241a1a,0x171416],jar.map(([y,r]) => ring(148,y,-54,r,7)),HI ? 0x171416 : oak);

  function basket(x,z,r,h,fill) {
    if (HI) return R.weave(p,x,z,r,h,fill);
    p.loft([timber,pine,0xbf7834,rope],[
      ring(x,6,z,r*.67,7),ring(x,h*.48,z,r*.87,7),ring(x,h*.63,z,r*.92,7),
      ring(x,h-14,z,r,7),ring(x,h,z,r,7),
    ],fill);
    for (const i of [-1,0,1]) {
      const a = i*2*PI/7;
      const reed = (y,d,u) => [x+d*sin(a)+u*cos(a),y,z+d*cos(a)-u*sin(a)];
      p.face(pine,[reed(9,r*.65,-6),reed(9,r*.65,5),reed(h-14,r*.92,6),reed(h-14,r*.92,-5)]);
    }
  }
  basket(-101,61,91,98,0x573179);
  for (let i=0; i<7; i++) {
    const a = i*2*PI/7;
    lump(p,[0x7140c7,0xb046a8,0x5353cd][i%3],-101+55*sin(a),105,61+55*cos(a),34,32,0xd699fb);
  }
  for (const [x,z] of [[-123,77],[-76,66],[-108,39]]) lump(p,0x8738bc,x,127,z,33,35,0xcb8bfd);
  light.face(0xffbbff,[[-141,145,78],[-115,165,71],[-119,141,93]]);

  basket(70,100,81,79,bark);
  for (const [x,z,dx] of [[27,96,-23],[75,65,3],[112,107,28],[66,135,-6]]) {
    const u = x+dx, y = 138+dx*.5;
    if (HI) { R.carrot(p,x,z,dx,75,y); continue; }
    p.loft(0xff831d,[ring(x,75,z,13,5),ring(u,y,z-10,28,5)],0xffbc37);
    for (const s of signs) {
      const tip = [u+s*26+dx,y+48,z-26];
      const leaf = [[u,y-2,z],[u+s*27,y+19,z-4],tip,[u-s*8,y+28,z-20]];
      p.face(s>0 ? 0x92cd36 : 0x539930,s>0 ? leaf : leaf.reverse());
    }
  }
  return [[-146,183,121],[17,309,-93],[153,210,64]];
}

function wood(p,light) {
  // Stagger the sawn ends. Offset the back of each log to expose the bark.
  for (let row=0; row<3; row++) {
    for (let i=0; i<3-row; i++) {
      const x = -138+row*49+i*98, y = 52*cos(PI/8)+row*86, z = 63+15*sin(i*4+row*9);
      const end = (u,v,r) => ring(0,0,0,r,8).map(([a,,b]) => [u+b,y+a,v]);
      const back = end(x-26,z-259,52), front = end(x,z,52);
      p.loft([bark,oak],[back,front,end(x,z+1,42)],rope,pine);
      p.face(rope,ring(0,0,0,32,6).map(([a,,b]) => [x-26-b,y+a,z-260]));
      p.face(pine,end(x+2,z+2,25));
      p.face(oak,[[x-7,y+3,z+3],[x-34,y+20,z+3],[x-37,y+14,z+3]]);
      p.face(timber,[[x-15,y+49,z-23],[x-9,y+49,z-83],[x-39,y+49,z-219]]);
      p.face(oak,[[x+8,y+49,z-48],[x-2,y+49,z-193],[x-8,y+49,z-149]]);
    }
  }
  const stump = [[0,92],[39,74],[114,70],[115,59]];
  p.loft([oak,bark,0x9f572b],stump.map(([y,r]) => ring(127,y,121,r,8)),rope);
  p.face(pine,ring(134,116,117,35,7));

  // A flint blade buried edge first, with rawhide binding around the haft.
  const blade = [[88,104],[174,113],[162,143],[130,190],[94,177]];
  const profile = z => blade.map(([x,y]) => [x,y,z]);
  p.loft(iron,[profile(102),profile(141)],steel,steel);
  p.face(silver,[[88,104,142],[174,113,142],[163,140,142],[91,126,142]]);
  light.face(cream,[[103,118,143],[156,123,143],[147,130,143]]);
  const haft = [[160,146,15],[138,161,19],[102,187,19],[95,192,14],[-69,311,15],[-96,331,19]];
  p.loft([timber,rope,bark,pine,bark],haft.map(([x,y,r]) =>
    ring(0,0,0,r,5).map(([a,,b]) => [x+.59*a,y+.81*a,124+b])),pine,timber);
  if (HI) {
    // 斧で飛んだ木っ端と、くるりと巻いた削りくず
    for (let i=0; i<26; i++) { const a=i*2.4, r=70+95*Math.sqrt(rnd(i)), w=10+16*rnd(i,1); bevelBox(p,shade(i%4?pine:bark,.8+.35*rnd(i,2)),70+r*cos(a),4+3*rnd(i,3),110+r*.6*sin(a),w,4,w*.45,.3*rnd(i,4),a,.35*(rnd(i,5)-.5),(c,v)=>p.face(c,v)); }
    for (let i=0; i<7; i++) { const x=-20+i*37, z=170+22*rnd(i,6), t=rnd(i,7)*6; cord(flat(p),shade(rope,.85+.2*rnd(i)),Array.from({length:18},(_,j)=>{ const e=j*.55, q=9-j*.28; return [x+(j*1.5)*cos(t)+q*cos(e)*sin(t),10+q*sin(e),z+(j*1.5)*sin(t)+q*cos(e)*cos(t)]; }),1.7,5); }
  } else for (const [x,z,r] of [[-17,158,25],[24,193,17],[190,-13,21],[-137,125,14],[116,-90,27],[157,-73,11]]) {
    p.face(pine,[[x-r,1,z+4],[x+r,3,z+11],[x,13,z-r]]);
    p.face(bark,[[x-r,1,z+4],[x,13,z-r],[x-r,1,z-r]]);
  }
  return [[-142,251,77],[36,307,24],[166,205,80]];
}

function stone(p,light) {
  // Upturned runners, plank bed and the slack loop of the hauling rope.
  for (const s of signs) {
    const x = s*103;
    p.loft(oak,[-193,105,155].map((z,i) => {
      const y = i===2 ? 53 : 17;
      return [[x-19,y-17,z],[x+19,y-17,z],[x+19,y+17,z],[x-19,y+17,z]];
    }),pine,timber);
  }
  for (let i=0; i<4; i++) p.box(i%2 ? timber : bark,0,43,-148+i*76,329,22,74);
  const loop = [[-106,54,151],[-82,18,184],[5,8,208],[77,12,185],[105,55,151]];
  if (HI) { const P=new THREE.CatmullRomCurve3(loop.map(v=>new THREE.Vector3(...v))).getPoints(60).map(v=>v.toArray()); for (let k=0; k<3; k++) cord(flat(p),shade(rope,[.8,1,.9][k]),P.map((q,i)=>{ const a=i*.7+k*2.09; return [q[0]+3.4*cos(a),Math.max(5,q[1]+3.4*sin(a)),q[2]+3.4*cos(a)*.4]; }),4,6); for (const s of signs) cord(flat(p),rope,Array.from({length:22},(_,i)=>[s*105+19*cos(i*.95),54+17*sin(i*.95),148+i*.7]),3.4,6); }
  else p.loft(rope,loop.map(([x,y,z],i) => {
    const a = (i-2)*.62;
    return [[0,8],[9,0],[0,-8],[-9,0]].map(([r,h]) => [x+r*sin(a),y+h,z+r*cos(a)]);
  }));

  // Quarry marks and broken corners interrupt the pale bevels.
  function block(x,y,z,w,h,d,c,b) {
    if (HI) {
      // のみで平らにした面、欠けた角、上端に残る矢穴
      const n=11, m=7, tone=[0xb9b2a4,0xc7c1b2,0xa9a597,0xbdb8ab][Math.floor(rnd(x,z)*4)], seed=x*.37+z*.11+y, at=(f,i,k)=>{ const u=i/n*2-1, v=k/m, e=[[u*w/2,d/2],[w/2,-u*d/2],[-u*w/2,-d/2],[-w/2,u*d/2]][f], edge=Math.max(0,Math.abs(u)-.9)*10, tb=Math.max(0,Math.abs(v*2-1)-.8)*5, q=1-.028*edge-.02*tb-.016*rnd(Math.round((e[0]+e[1]*1.7)*.21+v*13),seed), chip=1; return [x+e[0]*q*chip,y+h*v*(chip<1?.86:1)-(k===m?1.5*rnd(i,f+seed):0),z+e[1]*q*chip]; };
      for (let f=0; f<4; f++) for (let k=0; k<m; k++) for (let i=0; i<n; i++) p.face(shade(tone,.82+.26*rnd(i+f*13,k+seed)),[at(f,i,k),at(f,i+1,k),at(f,i+1,k+1),at(f,i,k+1)]);
      const c0=[x,y+h-1.5,z]; for (let f=0; f<4; f++) for (let i=0; i<n; i++) { const a=at(f,i,m), g=at(f,i+1,m), l=(q,t)=>q.map((e,j)=>e+(c0[j]-e)*t); for (let k=0; k<4; k++) p.face(shade(tone,.98+.14*rnd(i,k+f)),[l(a,k/4),l(g,k/4),l(g,(k+1)/4),l(a,(k+1)/4)]); }
      for (let i=0; i<Math.floor(w/34); i++) { const u=x-w/2+22+i*34; cord(flat(p),0x5d584e,[[u,y+h-1,z+d/2-1.2],[u+.6,y+h-24,z+d/2-1.6]],4.6,8); }
      return;
    }
    const section = (v,k) => {
      const u = w/2-k, t = d/2-k;
      return [[-u,t-b],[-u+b,t],[u,t],[u,-t+17],[u-17,-t],[-u,-t]]
        .map(([a,e]) => [x+a,v,z+e]);
    };
    p.loft([c,silver],[section(y,0),section(y+h-10,0),section(y+h,9)],0xe4e4d9);
  }
  block(-90,54,-109,184,79,145,0x88909d,24);
  block(91,54,-109,171,87,147,0xa5adac,18);
  block(-109,54,36,135,82,132,0xacb6b9,16);
  block(65,54,36,205,82,132,0x85929e,27);
  block(-34,136,-31,227,68,166,0xb4b9b7,21);
  block(138,136,-35,98,63,128,steel,23);

  // The top stone is partway through being dressed into a fluted drum.
  const blank = [[-52,-53],[52,-53],[56,-22],[56,10],[56,46],[31,54],
    [0,54],[-31,54],[-54,42],[-56,10],[-54,-22]];
  const carved = [[-23,-53],[23,-53],[49,-30],[55,2],[35,11],[43,29],
    [0,55],[-43,29],[-35,11],[-55,2],[-49,-30]];
  const course = (x,profile) => profile.map(([z,y]) => [x,257+y,-32-z]);
  if (HI) {
    // 溝を彫りかけの柱：左は粗削り、右から溝が進んでいる
    const n=80, L=26, at=(i,k)=>{ const t=k/L, a=i/n*2*PI, done=Math.max(0,Math.min(1,(t-.38)*7+.7*(rnd(i>>2,3)-.5))), sq=1/Math.pow(Math.abs(cos(a))**5+Math.abs(sin(a))**5,.2), r=(54+3*rnd(i>>2,k))*Math.min(1.12,sq)*(1-done)+(54-6.5*Math.abs(cos(a*8))**1.4)*done-(k===0||k===L?3:0); return [-129+240*t,257+r*sin(a),-32+r*cos(a)]; };
    for (let k=0; k<L; k++) for (let i=0; i<n; i++) p.face(shade(0xcdc7b8,.84+.2*rnd(k<11?i>>2:i>>5,k<11?k:1)),[at(i,k),at(i,k+1),at(i+1,k+1),at(i+1,k)]);
    for (const [k,s] of [[0,-1],[L,1]]) for (let i=0; i<n; i++) { const q=[at(i,k),at(i+1,k),[s>0?111:-129,257,-32]]; p.face(shade(0xded8c9,.95+.08*rnd(i>>3)),s>0?q.reverse():q); }
    cord(flat(p),0x5d584e,Array.from({length:33},(_,i)=>[111.6,257+30*sin(i/32*2*PI),-32+30*cos(i/32*2*PI)]),.9,5); bevelBox(p,0x4b463d,111,257,-32,2.5,13,13,0,0,0,(c,v)=>p.face(c,v));
    for (let i=0; i<20; i++) R.boulder(p,shade(0xc7c1b2,.8+.3*rnd(i)),-185+rnd(i,1)*370,5,130+70*rnd(i,2),4+8*rnd(i,3)**2,4+5*rnd(i,3)**2);
    // 木槌の手前に置いた、のみ
    cord(flat(p),steel,[[-20,142,60],[24,142,84]],4.2,8); cord(flat(p),silver,[[24,142,84],[40,141,93]],t=>4.6-2.6*t,8); cord(flat(p),oak,[[-46,143,46],[-20,142,60]],7,12);
  } else {
  const end = course(111,carved);
  p.loft([0x969da3,steel,0xbfcad0],[course(-129,blank),course(-34,blank),
    course(-17,carved),end],null,0xbac2c6);
  end.forEach((v,i) => p.face(0xe6e7db,[[111,257,-32],v,end[(i+1)%end.length]]));
  for (const z of [-56,-37,-18]) p.face(steel,rect(-59,312,z,38,6));
  }
  light.face(cream,[[1,312,-30],[86,312,-30],[70,304,-17]]);

  // The mason's wooden mallet rests against the near corner.
  const shaft = (x,y,z) => rect(0,0,z,26,24).map(([u,,v]) => [x-u*.53,y+u*.85,v]);
  p.loft(pine,[shaft(-176,12,137),shaft(45,159,121)],timber,timber);
  const head = (x,y) => [[-36,-31],[36,-31],[36,31],[-36,31]]
    .map(([a,b]) => [x+a*.86,y+a*.51,121-b]);
  p.loft([oak,timber,oak],[head(62,108),head(54,122),head(17,186),head(9,200)],pine,bark);
  for (const [x,z,r] of [[186,98,28],[164,141,16],[-185,40,25],[-150,174,16]]) {
    lump(p,silver,x,r*.6,z,r,r*.6,0xeeeee4);
  }
  return [[-163,265,57],[76,349,-12],[166,177,84]];
}

// The back of the standing wheel is against the cart, the other lies in the dirt.
function wheel(p,fallen) {
  const point = ([x,y,z]) => fallen ? [111+x,y,114+z] : [-164-y,91*cos(PI/8)+z,-60-x];
  const section = (r,y,n=8) => ring(0,y,0,r,n).map(point);
  p.loft([iron,timber,oak],[section(91,0),section(91,24),section(66,24),section(66,0)]);
  for (let i=0; i<3; i++) {
    const a = i*PI/3;
    const spoke = rect(0,18,0,142,19).map(([x,y,z]) =>
      point([x*cos(a)-z*sin(a),y,z*cos(a)+x*sin(a)]));
    p.face(pine,spoke);
    if (!fallen) p.face(bark,spoke.reverse());
  }
  p.loft(steel,[section(23,0,5),section(23,37,5)],iron);
}

function metal(p,light) {
  // The axle has snapped on the right. The forward boards have splintered.
  p.box(bark,-38,70,-67,235,27,173);
  p.box(timber,-38,143,-150,240,128,20);
  for (const x of [-150,73]) {
    p.loft(timber,[74,211].map(y => rect(x,y,-66,20,144+y*.24)),pine);
  }
  p.loft(bark,[rect(-51,80,13,202,23),rect(-117,164,26,73,21)],pine);
  p.loft(timber,[rect(46,80,13,53,23),rect(65,134,27,22,24)],pine);
  p.box(iron,-46,78,-59,264,25,23);
  p.box(oak,54,31,-77,37,62,117);
  wheel(p,false);
  p.loft(iron,[rect(-36,85,-79,203,127),rect(-40,191,-77,200,132)],0x505c74);
  for (const [x,y,z,r] of [[-96,193,-91,66],[-6,211,-96,78],[-56,179,-34,71],
    [27,167,-29,55],[-31,83,28,70]]) {
    lump(p,0x475573,x,y,z,r,r*.65,steel);
  }
  for (const [x,y,z,r] of [[-70,235,-65,44],[13,238,-86,41],[-15,213,-28,47]]) {
    lump(p,0xff8d46,x,y,z,r,r*.66,0xffdc91);
  }
  // Turn the cart to expose the surviving wheel and the break in the boards.
  for (let i=0; i<p.positions.length; i+=3) {
    const x = p.positions[i], z = p.positions[i+2];
    p.positions[i] = 15+x*cos(.41)+z*sin(.41);
    p.positions[i+2] = z*cos(.41)-x*sin(.41);
  }
  wheel(p,true);
  const sack = [[0,46],[85,64],[144,23],[158,24],[186,46]];
  const cup = [[0,40],[98,63],[110,65],[110,49],[68,33]];
  if (HI) sack.push([178,38],[164,20],[152,14]);
  p.loft([0x997763,ochre,cream,0x705040],cup.map(([y,r]) => ring(-132,y,149,r,6)),iron);
  p.loft([0xb0774a,0xc78e52,rope,bark,0x7a4c28,0x3a2418,0x1c1614],sack.map(([y,r]) => ring(148,y,-119,r,6)),HI ? 0x1c1614 : oak);
  for (const [x,y,z,r] of [[8,48,82,70],[43,29,134,43],[-54,17,174,24],[96,25,11,38]]) {
    lump(p,0x475573,x,y,z,r,r*.65,steel);
  }
  for (const [x,y,z,r] of [[22,101,53,37],[-35,56,98,38],[6,25,155,35],
    [78,40,128,30],[-120,82,151,19],[102,51,24,27]]) {
    lump(p,0xff8d46,x,y,z,r,r*.66,0xffdc91);
  }
  light.face(0xffab68,[[2,116,59],[29,128,45],[40,110,71]]);
  return [[-155,244,8],[7,317,-55],[90,157,121]];
}

function treasure(p,light) {
  // Sunken plank chest. Carry the iron straps all the way around the lid.
  p.loft([bark,oak,timber,iron,brass],[0,49,55,113,133,133].map((y,i) =>
    rect(0,y,-39,i===5 ? 296 : 338,i===5 ? 170 : 210)),oak);
  for (const s of signs) {
    p.box(iron,s*113,64,-39,35,128,216);
    for (const y of [33,95]) {
      const x = s*113;
      if (!HI) p.face(honey,[[x-8,y-8,71],[x+8,y-8,71],[x+8,y+8,71],[x-8,y+8,71]]);
    }
  }
  p.box(brass,0,92,72,62,69,14);
  p.box(honey,0,99,81,48,46,9);
  p.box(oak,0,99,87,13,24,6);

  // Cross-section from the hinge to the lip, then back over the curved boards.
  const bow = Array.from({length:21},(_,i) => { const t = PI*i/20; return [105+105*cos(t),32+47*sin(t)**.85]; });   // かまぼこ形のふた
  const lid = x => (HI ? [[0,0],[210,0],...bow] : [[0,0],[210,0],[210,32],[178,62],[115,79],[57,70],[0,35]])
    .map(([u,v]) => [x,130+u*.87+v*.49,-144+u*.49-v*.87]);
  const ends = [169,130,96,-96,-130,-169].map(lid);
  const plank = [bark,pine,timber,bark,timber,bark,oak];
  for (let i=0; i<5; i++) {
    const a = ends[i], b = ends[i+1];
    for (let j=0; j<a.length; j++) {
      const k = (j+1)%a.length;
      p.face(i%2 ? iron : HI ? (j<2 ? plank[j] : j>21 ? oak : shade([bark,timber,pine][Math.floor((j-2)/4)%3],(j-2)%4===3 ? .7 : 1)) : plank[j],[a[j],a[k],b[k],b[j]]);
    }
  }
  p.face(bark,ends[0].slice().reverse());
  p.face(timber,ends.at(-1));
  p.box(brass,0,318,-50,38,34,30);
  if (HI) {   // 板の継ぎ目、帯の鋲、側面の引き手
    for (const y of [30,55,82]) { for (const z of [66.4,-144.4]) p.box(0x3a2016,0,y,z,330,2.2,1.2); for (const s of signs) p.box(0x3a2016,s*169.4,y,-39,1.2,2.2,204); }
    for (const s of signs) {
      for (const y of [14,54,74,116]) for (const z of [70,-148]) R.orb(R.via(p),honey,s*113,y,z,5,5,3.4,12,7);
      cord(R.via(p),iron,[[s*170,92,-66],[s*182,86,-64],[s*188,66,-52],[s*189,60,-39],[s*188,66,-26],[s*182,86,-14],[s*170,92,-12]],4.4,8); for (const z of [-66,-12]) { p.box(iron,s*170,92,z,5,20,16); R.orb(R.via(p),honey,s*173,92,z,3.4,3.4,3.4,10,6); }
    }
  }
  for (const s of signs) {
    p.box(brass,113*s,123,-149,48,26,16);
    if (HI) { cord(R.via(p),brass,[[113*s-26,137,-150],[113*s+26,137,-150]],7,14); for (const e of signs) R.orb(R.via(p),honey,113*s+e*16,122,-158,3.6,3.6,2.4,10,6); continue; }
    const x = 72*s;
    p.face(oak,[[x-35,66,67],[x+19,73,67],[x-10,77,67]]);
    p.face(pine,[[x-25,94,67],[x+29,86,67],[x+7,92,67]]);
    p.face(oak,[[x-29,90,-145],[x+25,83,-145],[x-12,78,-145]]);
  }

  // A diadem with a turquoise cabochon rises from the coins.
  if (HI) {   // 箱の中は、ゆるく盛り上がった金貨の山
    const top = (x,z) => 134+58*Math.max(0,1-(x/165)**2-((z+40)/112)**2)**.7, N = 24, M = 14, at = (i,j) => { const x = -146+292*i/N, z = -115+164*j/M; return [x,top(x,z)-5,z]; };
    for (let i=0; i<N; i++) for (let j=0; j<M; j++) p.face(shade(0xb87a18,.8+.3*R.hash(i,j)),[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)]);
    for (let i=0; i<84; i++) { const x = 272*(R.hash(i,11)-.5), z = -35+142*(R.hash(i,12)-.5), y = top(x,z); R.coin(p,x,y+1+3*R.hash(i,13),z,15+4*R.hash(i,14),(z+40)*.004+.7*(R.hash(i,15)-.5),6.28*R.hash(i,16),i); }
  } else p.loft([brass,0xea9413],[rect(0,112,-33,293,164),rect(0,155,-34,277,157),
    rect(-17,196,-59,173,67)],gold);
  const crown = [[-72,180,-11],[-38,179,4],[0,178,8],[38,179,4],[72,180,-11]];
  if (HI) { const n = p.positions.length/3; R.crown(p,0,186,-22,62); (p.kinds ||= []).push([n,p.positions.length/3,9]); }
  else for (let i=0; i<4; i++) {
    const a = crown[i], b = crown[i+1];
    const high = ([x,y,z]) => [x*1.16,y+98-Math.abs(x%72)*.76,z-19];
    const notch = [(a[0]+b[0])*.54,211,(a[2]+b[2])*.5-5];
    p.face(honey,[a,b,notch]);
    p.face(honey,[a,notch,high(a)]);
    p.face(gold,[b,high(b),notch]);
  }
  if (!HI) lump(p,jade,0,213,8,20,26,cream); else for (const [x,y,z,c,r] of [[-58,206,22,jade,17],[70,196,26,0xd23a4a,15],[-104,197,8,0x3b6fd8,14],[104,196,-18,0xe8f4ff,13]]) R.gem(p,c,x,y,z,r);
  light.face(cream,[[2,261,-5],[18,211,2],[36,237,-7]]);
  for (const [x,y,z,r] of [[-99,164,-60,54],[93,169,-58,56],[-65,163,21,47],
    [114,146,11,41],[49,140,32,29],[95,33,109,45],[153,21,129,34],[-105,23,124,36]]) {
    lump(p,gold,x,y,z,r,r*.6,cream);
  }
  // Banks of sand partly cover the base and a small spill of doubloons.
  for (const [x,z,w,d,h] of [[-155,-64,122,220,66],[162,-36,110,182,46],[-69,83,195,99,34]]) {
    if (HI) {   // なだらかにくずれた砂の山
      const N = 40, M = 12, at = (i,k) => { const a = i/N*2*PI, t = k/M, r = (1-t)*(1+.09*sin(a*3+x)+.05*sin(a*7+z)); return [x+w*.56*r*sin(a),h*(sin(t*PI/2)**1.5)*(1+.05*sin(a*5+k)*(1-t)),z+d*.56*r*cos(a)]; };
      for (let k=0; k<M; k++) for (let i=0; i<N; i++) p.face(shade(0xc28c50,.92+.14*k/M+.05*sin(i*1.3+k*2.1)),k===M-1 ? [at(i,k),at(i+1,k),at(0,M)] : [at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1)]);
      continue;
    }
    const base = rect(x,0,z,w,d);
    base[0][2] -= 41;
    base[2][0] -= 35;
    p.loft(0xc28c50,[base,rect(x*.91,h,z*.78,w*.28,d*.37)],pine);
  }
  for (const [x,z,n] of [[-37,138,3],[21,172,1],[63,153,2],[133,186,1],[-156,142,1]]) {
    if (HI) { for (let k=0; k<n*2; k++) R.coin(p,x+3*sin(k*3+x),4+k*5.6,z+3*cos(k*4+x),25,.05*sin(k+x),k*2+x,k+x); continue; }
    p.loft(brass,[ring(x,0,z,26,7),ring(x,11*n,z,26,7)],honey);
    p.face(gold,ring(x,11*n+1,z,16,6));
  }
  light.face(cream,ring(21,12.5,172,13,6));
  return [[-127,238,55],[38,357,-27],[142,171,118]];
}

function knowledge(p,light) {
  // A battered stele, tilted back to present the carved face to the camera.
  const slab = (y,w,d) => rect(-52+y*.046,y,3-y*.4,w,d);
  if (HI) {
    // 風化した石碑：角は丸く欠け、縁に沿って一段彫り込む
    const n=72, L=34, S=[[0,122,55],[38,116,51],[52,108,43],[300,98,43],[330,88,40],[350,66,32],[361,40,20],[364,2,2]], sec=y=>{ let i=1; while(i<S.length-1&&y>S[i][0]) i++; const a=S[i-1], b=S[i], t=(y-a[0])/(b[0]-a[0]); return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; };
    const at=(i,k)=>{ const y=364*(k/L)**.94, [w,d]=sec(y), a=i/n*2*PI, C=cos(a), Q=sin(a), e=.16, X=w*Math.sign(Q)*Math.abs(Q)**e, Z=d*Math.sign(C)*Math.abs(C)**e, corner=Math.abs(X)/w>.9&&Math.abs(Z)/d>.9?1:0, q=1-.012*rnd(i>>1,k)-corner*(.02+.09*Math.max(0,rnd(i>>2,k>>1)-.72)*3); return [X*q-52+y*.046,y,Z*(corner?q:1)-(C>0?1.2*rnd(i>>1,k+5):-1.5*rnd(i,k))+3-y*.4]; };
    for (let k=0; k<L; k++) for (let i=0; i<n; i++) p.face(shade(k<5?0x6d7074:0x858a8c,.84+.24*rnd(i>>1,k)*(k>28?1.2:1)),[at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1)]);
    const f=(x,y,h=.6)=>[x-52+y*.046,y,46-y*.4+h], B=flat(p);
    for (const [w,c,t] of [[91,0x2c3338,2],[84,0x3a4247,1.1]]) cord(B,c,[[-w,62],[-w+4,300],[-w*.72,322],[w*.72,322],[w-4,300],[w,62],[-w,62]].map(([x,y])=>f(x,y,0)),t,6);
    // 台に刻まれた小さな文字と、根元の苔・草
    for (let r=0; r<2; r++) for (let i=0; i<15; i++) { const x=-88+i*12.5, y=42-r*17, z=2.5, q=(u,v)=>{ const [,d]=sec(y+v); return [x+u-52+(y+v)*.046,y+v,d+3-(y+v)*.4+.4]; }; void z; const g=Math.floor(rnd(i,r)*4); cord(B,0x23292d,[[q(-3,5),q(-3,-5),q(3,-5)],[q(0,5),q(0,-5)],[q(-3,-5),q(0,5),q(3,-5)],[q(-3,4),q(3,4),q(3,-4),q(-3,-4),q(-3,4)]][g],.8,4); }
    for (let i=0; i<16; i++) R.boulder(p,shade(0x6f8a45,.75+.4*rnd(i)),-165+rnd(i,1)*215,4+3*rnd(i,4),(i%3?62:-60)+16*rnd(i,2),7+8*rnd(i,3),4+3*rnd(i,3));
    for (let i=0; i<30; i++) { const x=-172+rnd(i,5)*230, z=(i%4?64:-62)+20*rnd(i,6), a=rnd(i,7)*6; cord(B,shade(0x6f9a45,.75+.5*rnd(i,8)),[[x,0,z],[x+5*cos(a),13,z+4*sin(a)],[x+13*cos(a),22+13*rnd(i,9),z+10*sin(a)]],t=>1.8*(1-t)+.2,4); }
  } else p.loft([0x626d7b,0x435667,0x71838a,0xa4b9b2],
    [slab(0,236,104),slab(51,217,86),slab(306,197,86),slab(348,135,86),
      slab(360,111,59)],silver);

  // Dark cut lines around the luminous inlay. Coordinates follow the rake.
  function stroke(x,y,u,v,w) {
    const a = Math.atan2(v-y,u-x), dx = sin(a), dy = -cos(a);
    const point = (i,j,r,h) => [i-52+j*.046+dx*r,j+dy*r,46-(j+dy*r)*.4+h];
    const line = (r,h) => [point(x,y,r,h),point(u,v,r,h),point(u,v,-r,h),point(x,y,-r,h)];
    p.face(0x1e414b,line(w+5,1));
    p.face(0x20a79c,line(w,2));
    light.face(0x64fff2,line(w,3));
  }
  for (const s of signs) {
    stroke(0,303,s*61,246,9);
    stroke(s*61,246,0,189,9);
    stroke(s*68,291,s*82,308,6);
    stroke(s*12,151,s*66,178,8);
    stroke(s*23,114,s*64,114,7);
  }
  stroke(0,262,0,230,13);
  stroke(0,163,0,82,8);
  stroke(-31,74,31,74,7);
  // Repeat the diamond seal on the reverse.
  const seal = (r,h) => [[0,-r],[-r,0],[0,r],[r,0]].map(([x,y]) =>
    [x-43,y+201,-40-(y+201)*.4-h]);
  p.face(0x1e414b,seal(79,1));
  p.face(jade,seal(66,2));
  light.face(0x64fff2,seal(66,3));
  p.face(0x435667,seal(39,4));
  p.face(jade,seal(19,5));

  // A stack of smaller inscribed tablets, each set down at a different angle.
  for (let i=0; i<3; i++) {
    const y = 36*i, a = [.14,-.16,.03][i];
    const panel = (h,w,d,z=0) => rect(0,h,0,w,d).map(([u,v,b]) =>
      [-99+u*cos(a)-b*sin(a),v,123+z+u*sin(a)+b*cos(a)]);
    p.loft(HI ? shade(0xa39f93,[.9,1.05,1][i]) : [i%2 ? steel : 0x77848b,silver],[panel(y,177,124),panel(y+27,177,124),
      panel(y+35,161,108)],0xcad2c7);
    if (i===2) {
      for (const z of [-24,0,24]) p.face(0x526676,panel(108,z ? 92 : 123,9,z));
    }
  }

  // The jagged mouth of a broken jar cradles tied rolls of birch bark.
  const jar = [[0,51],[80,87],[111,79],[155,64],[155,49],[90,55]];
  const rings = jar.map(([y,r],i) => ring(120,y,11,r,8).map(([x,h,z],j) =>
    [x,h+(i===3 || i===4 ? [-31,5,-15,11,-27,18,-9,-42][j] : 0),z]));
  if (HI) { R.brokenJar(p,120,11,jar,[clay,ochre,clay,rope,bark]); p.face(oak,ring(120,92,11,56,18)); }
  else p.loft([clay,ochre,clay,rope,bark],rings,oak);
  for (const [x,z,dx,h] of [[96,4,-31,236],[139,-2,29,276],[120,34,9,202]]) {
    const end = (y,r) => ring(x+dx*(y-92)/(h-92),y,z-(y-92)*.14,r,6);
    p.loft([pine,bark,rope,cream],[end(91,22),end(h-47,25),end(h-32,25),end(h,26),end(h,12)],oak);
  }
  p.loft([rope,bark,rope],[[30,22],[87,23],[106,23],[183,26]]
    .map(([x,r]) => axle(x,26,157,r,6)),cream,cream);
  p.face(oak,axle(184,26,157,12,6));
  for (const x of [55,176]) lump(p,clay,x,9,98,29,9,ochre);
  return [[-174,224,61],[23,357,-103],[163,301,38]];
}
