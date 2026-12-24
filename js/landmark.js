// Dimensions in thousandths of a tile. The street side faces +Z.
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr, tint } from './refine.js';
import { gear as cog, anvilTrim, rope as cord, via, orb, blossom } from './relics.js';
import { HI, detail, crafted, flameify, roundRings, crease, sole } from './detail.js';

export const LANDMARKS = {
  landmark_know:  {name:'学びの碑'},
  landmark_gold:  {name:'市の時計'},
  landmark_craft: {name:'職人の像'},
};

const builders = { landmark_know: know, landmark_gold: gold, landmark_craft: craft };
const cache = new Map();
// 色ごとの質感。塗った鉄や真鍮に木目が、れんがに樹皮が出ないようにする
const PAINT = { landmark_know: [[9,0x80512e,0xe3a54a,0xffcf60],[17,0x205bbb,0xe1d2b1,0xfff5dd]], landmark_gold: [[9,0xcb3226,0x882325,0x80512e,0xe3a54a,0xffcf60,0x33283a]], landmark_craft: [[3,0x953833,0xbc5034,0xd76a42,0xa9402b,0xb04a33],[2,0x79534a]] };
const {sin, cos, PI} = Math, signs = [-1,1];
const bronze = 0x80512e, brass = 0xe3a54a, gilt = 0xffcf60;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const metal = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.42, metalness:.55}),{scale:.001,type:9});
const cloth = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, side:THREE.DoubleSide});
const glow = new THREE.MeshStandardMaterial({vertexColors:true, emissive:0xff8808, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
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
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createLandmark(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'landmark_know';
  if (!cache.has(key)) {
    const body = new Part(), moving = new Part();
    const pivot = builders[key](body,moving);
    tint(body,PAINT[key]);
    if (HI) {   // 紙と文字盤の白は、石積みの目地も漆喰のひびも出さない
      const [r,g,b] = new THREE.Color(0xfff5dd).toArray(), K = body.colors;
      for (let i=0; i<K.length; i+=9) if (Math.abs(K[i]-r)+Math.abs(K[i+1]-g)+Math.abs(K[i+2]-b)<.004) (body.kinds ||= []).push([i/3,i/3+3,9]);
    }
    const shape = body.geometry();
    if (HI && body.split) { shape.addGroup(0,body.split,0); shape.addGroup(body.split,1/0,1); }
    cache.set(key,{body:shape, moving:moving.geometry(), pivot});
  }
  const model = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  function add(g,material) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = material!==cloth && material!==glow;
    root.add(mesh);
    return mesh;
  }
  add(model.body,model.body.groups.length ? [matte,metal] : matte);
  const {material,position,animate} = model.pivot;
  const moving = add(model.moving,material===glow ? glow.clone() : material);
  moving.position.set(...position); if (material===glow) flameify(moving);
  group.userData.animate = (t,life=1) => {
    // Ease past full size by about 4%, then settle back onto the kerb.
    const u = life-1;
    root.scale.setScalar(.001*(1+u*u*(3*life*life-1)));
    animate(moving,t);
  };
  trim(key,root,1000);
  group.userData.animate(0,1);
  model.height ??= new THREE.Box3().setFromObject(group,true).max.y;
  group.userData.height = model.height;
  return group;
}

function know(p,fire) {
  const slate = 0x657791, stone = 0xa7bbcb, pale = 0xd4e1e6;
  const blue = 0x205bbb, ink = 0x344b70, ivory = 0xfff5dd;
  p.loft([slate,stone],[rect(0,0,0,202,194),rect(0,21,0,202,194),
    rect(0,30,0,184,176)],pale);
  p.loft(stone,[30,55].map(y => rect(0,y,-9,158,144)),pale);
  const top = (x,z,h=0) => [x,234-.5*z+h,z];
  p.loft([stone,blue,0x72c8fc,stone],[rect(0,55,-9,136,128),rect(0,112,-10,124,124),
    rect(0,148,-10,124,124),rect(0,154,-10,124,124),
    rect(0,0,-10,124,124).map(([x,,z]) => top(x,z))],pale);
  // A compass star inlaid in the blue band.
  p.face(gilt,[[0,102,53],[10,130,53],[0,158,53],[-10,130,53]]);
  p.face(ivory,[[-29,130,54],[0,123,54],[29,130,54],[0,137,54]]);

  // Carve both leaves from the same sloping plane, with a deep central fold.
  for (const s of signs) {
    const section = (z,profile) => {
      const row = profile.map(([x,h]) => top(s*x,z,h));
      return s<0 ? row.reverse() : row;
    };
    const cover = [[0,-5],[99,8],[99,19],[0,6]];
    p.loft(ink,[-48,84].map(z => section(z,cover)),blue,blue);
    const leaf = x => 22+18*Math.sin(Math.min(1,(x-3)/90)*PI*.62)**.8-5*Math.max(0,(x-50)/43)**2;   // 綴じ目からふくらんで端へ下がる紙
    const pages = HI ? [[3,6],[93,18],...Array.from({length:19},(_,i) => [93-5*i,leaf(93-5*i)])] : [[3,6],[93,18],[93,33],[50,39],[3,22]];
    p.loft(ivory,[-43,79].map(z => section(z,pages)),0xe1d2b1,0xe1d2b1);
    for (const z of [-14,8,30,52]) {
      const end = z===52 ? 58 : 81;
      const line = HI ? Array.from({length:15},(_,i) => { const x = 18+(end-18)*i/14; return [x,leaf(x)+.8]; }) : [[18,40-32*17/47],[50,40],[end,40-(end-50)*6/43]];
      for (let i=1; i<line.length; i++) {
        const [x,h] = line[i-1], [u,v] = line[i];
        const pts = [top(s*x,z+5,h),top(s*u,z+5,v),top(s*u,z,v),top(s*x,z,h)];
        p.face(z===-14 ? blue : slate,s<0 ? pts.reverse() : pts);
      }
    }
  }

  // A bronze lamp with a long wick spout on the back ledge.
  const N = HI ? 40 : 6;
  p.loft([bronze,brass,bronze,brass,gilt],[ring(-11,258,-59,19,N),ring(-11,286,-59,12,N),
    ring(-11,293,-59,18,N),ring(-11,315,-59,35,N),ring(-11,322,-59,35,N),
    ring(-11,322,-59,28,N)],0x51392b);
  p.loft(bronze,[rect(16,304,-59,15,18),rect(34,323,-59,33,23)],brass);
  const rim = ring(0,16,0,16,5);
  fire.loft(0xffb62a,[ring(0,0,0,7,5),rim]);
  for (let i=0; i<5; i++) fire.face(0xffec70,[rim[i],rim[(i+1)%5],[6,52,0]]);

  for (const [x,z,h,c] of [[-66,76,69,0xff6583],[-41,82,58,gilt],[58,78,65,0xff7493]]) {
    if (HI) { const q = via(p); for (let i=0; i<4; i++) { const a = i*1.7+x, X = x+9*sin(a), Z = z+9*cos(a), H = h-6-i*7; cord(q,0x4f8f3e,[[x,30,z],[(x+X)/2+3,H*.6,(z+Z)/2],[X,H,Z]],1.6,5); blossom(q,c,[X,H,Z],[.35*sin(a),1,.35*cos(a)],9-i,0xffe08a); for (const s of signs) { const L = [x+s*13,40+i*5,z+5*cos(a*2)]; q.face(0x7eb743,[x,31,z],L,[X,H*.62,Z]); q.face(0x5f9a3a,[X,H*.62,Z],L,[x,31,z]); } } continue; }
    for (const s of signs) {
      p.loft(s<0 ? 0x428648 : 0x7eb743,[ring(x,30,z,8,4),ring(x+s*10,h-9,z,6,4)]);
    }
    p.loft(c,[ring(x,h-15,z,5,5),ring(x,h,z,14,5)],gilt);
  }
  return {
    material:glow, position:[38,323,-59],
    animate(flame,t) {
      const flicker = .11*sin(15*t)+.06*sin(27*t);
      flame.scale.set(1+flicker,1,1+flicker);
      flame.rotation.y = .55*sin(8*t);
      flame.material.emissiveIntensity = .7+2*flicker;
    },
  };
}

function gold(p,banner) {
  const red = 0xcb3226, wine = 0x882325, cream = 0xfff5dd, black = 0x33283a;
  p.loft([0x8c6550,0xdbae76,brass],[[0,105],[21,105],[35,81],[44,81]]
    .map(([y,r]) => ring(0,y,0,r,HI ? 56 : 10)),cream);
  p.loft([wine,gilt,red,brass,wine],[[44,71],[76,63],[87,63],[174,41],...(HI ? [[188,42,8],[235,36,2]] : [[188,56],[235,50]])]
    .map(([y,w,z=-10]) => rect(0,y,z,w,w)));   // 上は時計の胴の中へおさめ、裏の扉を突き抜けない

  // Tip the dial up towards the camera. The gold bezel stands proud of the enamel.
  const dial = (x,y,z) => [x,284+y*cos(.32)+z*sin(.32),-14+z*cos(.32)-y*sin(.32)];
  const rim = (z,r) => ring(0,0,0,r,HI ? 72 : 16).map(([u,,v]) => dial(v,u,z));
  p.loft([wine,gilt,bronze],[rim(-28,94),rim(25,94),rim(33,81),rim(28,74)],cream,red);
  for (let i=0; i<12; i++) {
    const a = i*PI/6, w = i%3 ? 3 : 6, h = i%3 ? 59 : 51;
    p.face(i%3 ? bronze : wine,[[-w,h],[w,h],[w,68],[-w,68]]
      .map(([x,y]) => dial(x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),30)));
  }
  for (const [a,l,d] of [[-PI/3,43,32],[PI/3,56,34]]) {
    p.face(black,[[-6,-6],[6,-6],[5,l-6],[0,l],[-5,l-6]]
      .map(([x,y]) => dial(x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),d)));
  }
  p.face(red,ring(0,0,0,10,HI ? 24 : 6).map(([u,,v]) => dial(v,u,36)));
  if (HI) p.loft([brass,bronze,brass,gilt,gilt,gilt,gilt,gilt],[[358,17],[368,13],[374,13],[386,23],[391,22],[397,15],[402,7],[409,3.5],[418,1.2]].map(([y,r]) => ring(0,y,-42,r,36)),gilt);
  else p.loft([brass,gilt],[ring(0,365,-42,13,5),ring(0,386,-42,22,5),
    ring(0,401,-42,6,5)],gilt);

  if (HI) {   // 裏面：機械室の丸い扉。蝶番・骨・ボルト・取っ手
    const q = via(p), R = (r,z,n=48) => Array.from({length:n+1},(_,i) => dial(r*sin(i*2*PI/n),r*cos(i*2*PI/n),z));
    cord(q,gilt,R(82,-28.6),2.6,8); cord(q,bronze,R(60,-29),3.4,8);
    for (let i=0; i<8; i++) { const a = i*PI/4; cord(q,wine,[dial(10*sin(a),10*cos(a),-29),dial(58*sin(a),58*cos(a),-29)],2.4,8); }
    for (let i=0; i<16; i++) { const a = (i+.5)*PI/8; orb(q,gilt,...dial(71*sin(a),71*cos(a),-29.5),2.7,2.7,2.7,10,6); }
    orb(q,bronze,...dial(0,0,-29),12,12,6,24,10); orb(q,gilt,...dial(0,0,-33),6,6,5,18,9);
    for (const y of [-26,26]) { cord(q,brass,[dial(52,y,-31),dial(74,y,-31)],3.2,8); cord(q,brass,[dial(66,y-9,-32),dial(66,y+9,-32)],3.4,10); }
    cord(q,brass,[dial(-46,-11,-29),dial(-46,-10,-37),dial(-46,10,-37),dial(-46,11,-29)],2.2,8);
  }
  if (HI) { const q = via(p); for (let i=0; i<24; i++) { const a = i*PI/12; orb(q,gilt,...dial(87.5*sin(a),87.5*cos(a),29),4,4,4,10,6); } cord(q,bronze,Array.from({length:41},(_,i) => dial(72*sin(i*PI/20),72*cos(i*PI/20),29.5)),1.2,5); for (let i=0; i<60; i++) if (i%5) { const a = i*PI/30; cord(q,bronze,[dial(64*sin(a),64*cos(a),29.5),dial(68*sin(a),68*cos(a),29.5)],.8,4); } orb(q,gilt,...dial(0,0,37),7,7,5,14,8); for (const s of signs) cord(q,brass,[[s*58,182,-6],[s*82,214,-10],[s*66,236,-16],[s*50,222,-14],[s*60,208,-12]],4,8); }
  // Striped canvas with a scalloped valance, hinged at the crossbar.
  p.box(brass,0,182,21,198,13,16);
  for (let i=0; i<7; i++) {
    const x = (i-3)*26, c = i%2 ? cream : red;
    banner.face(c,[[x-13,0,0],[x-13,-40,51],[x+13,-40,51],[x+13,0,0]]);
    banner.face(i%2 ? 0xffda93 : 0xa32122,[[x-13,-40,51],[x-13,-59,53],
      [x,-67,53],[x+13,-59,53],[x+13,-40,51]]);
  }
  return {
    material:cloth, position:[0,182,21],
    animate(awning,t) { awning.rotation.x = .09*sin(2.2*t)+.04*sin(4.1*t); },
  };
}

function craft(p,gear) {
  const dark = 0x493831, patina = 0x42615b, edge = 0xc49053, orange = 0xff7b18;
  const brick = [0x953833,0xbc5034,0xd76a42,0xa9402b];
  p.loft(dark,[0,18].map(y => rect(0,y,0,202,180)),bronze);
  // Stagger the brick joints around the corners.
  for (let j=0; j<2; j++) {
    const y = 18+38*j, row = rect(0,y,0,178,158);
    for (let i=0; i<4; i++) {
      const [x,,z] = row[i], [u,,v] = row[(i+1)%4];
      const point = (f,h) => [x+(u-x)*f,y+h,z+(v-z)*f];
      let a = 0;
      for (const b of ((i+j)%2 ? [.25,.75,1] : [.5,1])) {
        p.face(HI ? 0xb04a33 : brick[(i+j+a*4)%4],[point(a,0),point(b,0),point(b,34),point(a,34)]);
        a = b;
      }
    }
  }
  p.loft(dark,[52,56].map(y => rect(0,y,0,178,158)));
  p.box(0x79534a,0,102,0,200,24,176);

  p.split = p.positions.length/3;
  // Flared anvil feet, narrow waist and a tapered horn on the right.
  p.loft([bronze,dark,patina,dark],[[114,130,78],[129,121,74],[163,57,43],
    [188,138,64],[215,138,64]].map(([y,w,d]) => rect(-17,y,42,w,d)),edge);
  const horn = (x,y,r) => ring(0,0,0,r,4).map(([u,,v]) => [x,y+v,42+u]);
  if (HI) anvilTrim(p,patina,edge); else p.loft(patina,[horn(52,196,24),horn(101,210,4)],edge);

  // The handle and head share a tilted local frame on the anvil face.
  const hammer = (x,y,z) => [-33+x*cos(.39)+y*sin(.39),207+y*cos(.39)-x*sin(.39),45+z];
  p.loft([bronze,orange,bronze],[0,74,97,146].map(y =>
    (HI ? ring(0,y,0,1,28).map(([x,v,z]) => [x*(13+1.6*cos(y*.05)),v,z*(14.5+1.6*cos(y*.05))]) : rect(0,y,0,25,27)).map(v => hammer(...v))));
  if (HI) {
    // 丸い打面・くびれ・くさび形のかしら
    const q = {hard:true,face:(c,...v) => p.face(c,v)}, n = 32, S = [[-74,20,edge],[-73,24,edge],[-69,26.5,edge],[-58,27,dark],[-52,23,dark],[-30,22,patina],[-24,27,patina],[24,27,patina],[34,23,patina],[52,20,dark],[68,13,edge],[73,8,edge]];
    const at = (k,i) => { const [x,r] = S[k], a = i/n*2*PI, f = x>34 ? Math.min(1,(x-34)/39) : 0; return hammer(x,151+r*cos(a)*(1-.35*f),r*sin(a)*(1+1.4*f)); };
    for (let k=0; k<S.length-1; k++) for (let i=0; i<n; i++) q.face(S[k][2],at(k+1,i+1),at(k+1,i),at(k,i),at(k,i+1));
    p.face(edge,Array.from({length:n},(_,i) => at(0,n-1-i))); p.face(edge,Array.from({length:n},(_,i) => at(S.length-1,i)));
  } else p.loft([edge,dark,patina],[[-71,43],[-55,53],[34,53],[72,35]].map(([x,h]) =>
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([y,z]) => hammer(x,151+y*h/2,z*h/2))),edge,edge);

  // One trapezoidal tooth and one sector of the open rim per pitch.
  const point = (a,r,z) => [r*cos(a),r*sin(a),z];
  if (HI) cog(gear,56,80,101,14,11,bronze,edge,dark);
  else for (let i=0; i<8; i++) {
    const a = i*PI/4, next = a+PI/4;
    const section = z => [point(a-.21,79,z),point(a-.13,102,z),point(a+.13,102,z),
      point(a+.21,79,z),point(next-.21,79,z),point(next-.21,54,z),point(a-.21,54,z)];
    const back = section(-10), front = section(10);
    for (let j=0; j<4; j++) {
      gear.face(j===1 ? edge : bronze,[back[j],back[j+1],front[j+1],front[j]]);
    }
    gear.face(dark,[back[5],back[6],front[6],front[5]]);
    for (const face of [[0,1,2,3],[0,3,4,5,6]]) {
      gear.face(edge,face.map(k => front[k]));
      gear.face(bronze,face.reverse().map(k => back[k]));
    }
  }
  if (!HI) { gear.loft(bronze,[-62,62].map(y => rect(0,y,0,20,16)));
  gear.loft(bronze,[-62,62].map(x => [[-9,-7],[9,-7],[9,7],[-9,7]].map(([y,z]) => [x,y,z])));
  gear.face(edge,ring(0,0,0,17,6).map(([u,,v]) => [v,u,9])); }
  return {
    material:HI ? metal : matte, position:[0,204,-47],
    animate(wheel,t) { wheel.rotation.set(-.5,0,.19*t); },
  };
}
