// One-tile guard posts. Dimensions in thousandths of a tile, gate facing +Z.
import * as THREE from 'three';
import { glassy } from './pane.js';
import { trim } from './models.js';
import { split, ripple } from './soft.js';
import { HI } from './detail.js';
import { fineLoft, kindAttr, dress } from './refine.js';
import { crafted, flameify, roundRings, crease } from './detail.js';
import { boulder } from './relics.js';
import { kindly } from './rear.js';

const eras = {
  primitive:  {name:'狩人の陣幕', build:primitive, ground:0xc09659},
  classical:  {name:'石造りの詰所', build:classical, ground:0xd7b77d},
  medieval:   {name:'衛兵の番所', build:medieval, ground:0xb19a76},
  industrial: {name:'煉瓦の兵舎', build:industrial, ground:0x998879, paved:true},
  modern:     {name:'野営基地', build:modern, ground:0xa4b0b6, paved:true, tech:1},
  future:     {name:'前線基地', build:future, ground:0x556c83, paved:true, tech:2},
};
const roles = {
  melee:   {name:'近接兵', build:melee},
  ranged:  {name:'射撃兵', build:ranged},
  mounted: {name:'機動兵', build:mounted},
  siege:   {name:'攻城兵', build:siege},
  support: {name:'支援兵', build:support},
  air:     {name:'飛行兵', build:air},
};

export const GARRISONS = {};
for (const [eraKind,era] of Object.entries(eras)) {
  for (const [role,unit] of Object.entries(roles)) {
    GARRISONS[`garrison_${eraKind}_${role}`] = {name:unit.name+'・'+era.name, eraKind, role};
  }
}

const blue = 0x1966e5, navy = 0x203d77, ice = 0x81cbff, cyan = 0x42faff;
const bronze = 0xbc7736, shade = 0x222439, green = 0x08b768, slate = 0x465f77;
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const gold = 0xffbc36, orange = 0xf48a18, cream = 0xffedbd;
const glass = 0x367c99, white = 0xfff9e9;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85})); if (HI) glassy(matte, [0x367c99], 1.5, 1);
const cloth = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
const glow = new THREE.MeshStandardMaterial({vertexColors:true, emissive:0xff9108, toneMapped:false});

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

  box(c,x,y,z,w,h,d) {
    this.loft(c,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],c,c);
  }

  // Omit the underside of resting blocks.
  block(c,x,y,z,w,h,d,top=c) {
    this.loft(c,[rect(x,y,z,w,d),rect(x,y+h,z,w,d)],top);
  }

  // Negative width winds the marking toward the rear.
  front(c,x,y,z,w,h) {
    this.face(c,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]]);
  }

  rod(c,a,b,r,n=4,cap=null) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const v = new THREE.Vector3();
    this.loft(c,[a,b].map(([x,y,z]) => ring(0,0,0,r,n).map(([u,,w]) => {
      v.set(u,0,w).applyQuaternion(rot);
      return [x+v.x,y+v.y,z+v.z];
    })),cap,cap);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    if (this.wave) {
      g.morphTargetsRelative = true;
      for (const k of ['position','color']) g.morphAttributes[k]=this.wave[k].map(a => new THREE.BufferAttribute(a,3));
    }
    crease(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// Circular sections facing the open yard.
function disc(x,y,z,r,n) {
  return ring(0,0,0,r,n).map(([u,,v]) => [x+v,y+u,z]);
}

const mastX=322, mastZ=78, mastHeight=766;
const lampX=308, lampZ=306;

function build(era,role) {
  const body=new Part(), flag=new Part(), tail=new Part(), lamp=new Part();
  yard(body,era);
  era.build(body);
  const from=body.positions.length/3;
  role.build(body,era.paved,era.tech || 0);
  const till=body.positions.length/3;
  standard(body,flag,tail,era.paved);
  if (HI) {
    [flag.positions,flag.colors]=split(flag.positions,flag.colors,17);
    // 柄の側はひもで張り、先へ行くほど大きくうねる
    flag.wave=ripple(flag.positions,flag.colors,(x,y) => { const u=-x/321; return [u,8.2*u+y*.0032,38*u*(1-.25*u),5*u]; });
  }
  beacon(body,lamp,era.paved);
  if (era.tech) dress(body,era.tech>1 ? 9 : 11,30);
  if (HI) {   // 天幕・毛布は布、金の飾りと十字は塗装。石の目地や草むらの柄を出さない
    const C=body.colors, out=[]; for (let i=0; i<C.length/3; i+=3) {
      const r=C[i*3], g=C[i*3+1], b=C[i*3+2], own=i>=from && i<till;
      const k=r>.7 && g>.3 && b<.1 || own && g>r*2 && g>b*1.6 ? 9 : own && role===roles.support && Math.min(r,g,b)>.4 ? 13 : own && era.paved && role!==roles.support ? 9 : 0;
      if (!k) continue; const q=out.at(-1); if (q && q[1]===i && q[2]===k) q[1]=i+3; else out.push([i,i+3,k]);
    }
    body.kinds=[...(body.kinds || []),...out];
  }
  return {body:body.geometry(), flag:flag.geometry(), tail:HI ? null:tail.geometry(), lamp:lamp.geometry()};
}

export function createGarrison(eraKind,role) {
  if (!Object.hasOwn(eras,eraKind)) eraKind='primitive';
  if (!Object.hasOwn(roles,role)) role='melee';
  const key=`garrison_${eraKind}_${role}`;
  if (!cache.has(key)) cache.set(key,build(eras[eraKind],roles[role]));
  const model=cache.get(key);
  const group=new THREE.Group(), root=new THREE.Group();
  group.add(root);
  root.scale.setScalar(.001);
  function add(name,material,parent=root) {
    const mesh=new THREE.Mesh(model[name],material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=material===matte;
    parent.add(mesh);
    return mesh;
  }
  add('body',matte);
  const flag=add('flag',cloth), tail=model.tail ? add('tail',cloth,flag):new THREE.Group(), lamp=add('lamp',glow.clone());
  flag.position.set(mastX,0,mastZ);
  tail.position.x=-163;
  lamp.position.set(lampX,126,lampZ);
  const fire=!eras[eraKind].paved; if (fire) flameify(lamp);
  group.userData.height=mastHeight*.001;
  group.userData.animate=(t,ready=1) => {
    flag.position.y=mastHeight*.5+(mastHeight*.5-120)*ready;
    if (flag.morphTargetInfluences) {
      const wind=4.2*t+.5*sin(1.3*t), gust=.85+.25*sin(.7*t);
      flag.morphTargetInfluences[0]=gust*sin(wind);
      flag.morphTargetInfluences[1]=gust*cos(wind);
      flag.rotation.y=.22+.07*sin(1.7*t);
      flag.rotation.z=.03*sin(1.9*t)-.02;
    } else {
      flag.rotation.y=.22+.16*sin(4*t)+.06*cos(7*t);
      flag.rotation.z=.048*sin(3*t);
    }
    tail.rotation.y=.39*sin(4*t-1.2);
    tail.rotation.z=.063*sin(5*t);
    const busy=1-ready, flicker=.29*sin(17*t)+.18*cos(29*t);
    lamp.material.emissiveIntensity=.16+busy*(1.29+flicker);
    if (fire) {
      lamp.scale.y=.39+busy*(.75+.55*flicker);
      lamp.rotation.z=.14*busy*sin(13*t);
    }
  };
  group.userData.animate(0,1);
  return trim(key,group);
}

function standard(p,flag,tail,paved) {
  const x=mastX,z=mastZ;
  p.block(paved ? steel : bark,x,8,z,87,62,87);
  p.loft([paved ? iron : oak,gold,paved ? silver : timber,blue,gold],
    [[70,22],[119,19],[136,19],[697,13],[717,18],[733,18]].map(([y,r]) => ring(x,y,z,r,6)),gold);
  if (HI) { const from=p.positions.length/3, h0=p.hard; p.hard=true; p.loft(gold,[[731,10],[734,15],[738,17],[742,15],[745,9],[748,9],[752,12],[mastHeight-4,6],[mastHeight+8,1]].map(([y,r]) => ring(x,y,z,r,20)),gold,gold); p.hard=h0; (p.kinds ||= []).push([from,p.positions.length/3,9]); }
  else p.loft(gold,[rect(x,733,z,33,33),rect(x,mastHeight,z,4,4)],gold);
  // The white diamond and gold piping match the soldiers' shields.
  flag.front(blue,-82,-70,0,164,140);
  for (const s of signs) {
    flag.front(gold,-82,s*75-5,0,164,10);
    for (const [r,c,d] of [[53,white,2],[26,gold,4]]) {
      flag.face(c,[[-83,-r,s*d],[-83+r,0,s*d],[-83,r,s*d],[-83-r,0,s*d]]);
    }
    const end=HI ? flag:tail, x0=HI ? -164:0, lean=HI ? 0:1;   // 細かい旗は、尾まで1枚の布にする
    const swallow=q=>q.map(([u,v,w]) => [u+x0,v,w*lean]);
    end.face(blue,swallow([[0,0,0],[0,70*s,0],[-146,60*s,18],[-73,0,8]]));
    end.face(gold,swallow([[0,80*s,0],[0,70*s,0],[-146,60*s,18],[-157,69*s,18]]));
  }
}

function beacon(p,lamp,paved) {
  const x=lampX,z=lampZ;
  const base=paved ? [[8,55],[30,51],[109,38],[126,48]] : [[8,48],[28,28],[70,27],[126,62]];
  p.loft([iron,paved ? blue : bark,iron],base.map(([y,r]) => ring(x,y,z,r,7)),shade);
  if (paved) {
    lamp.loft(orange,[ring(0,0,0,38,8),ring(0,68,0,38,8)],gold);
    p.loft(iron,[ring(x,194,z,49,8),ring(x,210,z,31,8)],silver);
  } else {
    for (const [u,v,h,r] of [[-21,-6,82,23],[12,0,116,30],[7,22,63,21]]) {
      lamp.loft([orange,gold],[ring(u,0,v,r*.72,5),ring(u,h*.41,v,r,5),ring(u-10,h,v,2,5)],cream);
    }
  }
}

function yard(p,era) {
  const edge=era.paved ? iron : bark, rail=era.paved ? silver : timber;
  const outline=[[-386,430],[386,430],[430,386],[430,-386],[386,-430],[-386,-430],[-430,-386],[-430,386]];
  p.loft(edge,[0,8].map(y => outline.map(([x,z]) => [x,y,z])),era.ground);
  for (const s of signs) {
    // Rails stop either side of a clear central gate.
    for (const [x,z] of [[396,-342],[396,-41],[396,173],[396,395],[113,395]]) {
      p.block(edge,x*s,8,z,34,118,34,rail);
    }
    p.box(rail,s*396,76,27,19,32,744);
    p.box(rail,s*252,76,395,288,32,18);
    p.box(blue,s*113,114,395,39,24,39);
    p.box(gold,s*113,130,395,40,8,40);
    if (era.paved) {
      for (let i=0; i<4; i++) p.face(white,rect(87*s,9,60+96*i,10,56));
    }
  }
  if (!era.paved) {
    for (let i=0; i<6; i++) p.face(i%2 ? 0xd7b47e : 0xdfbe8c,rect(0,9,30+i*65,156,59));
  }
}

function primitive(p) {
  // Hide field tent with a split entry, crossed poles and guy ropes.
  const x=-41;
  for (const s of signs) {
    const u=x+s*300;
    for (let i=0; i<4; i++) {
      const z=-400+i*95;
      const end=d => [[x,347,d],[u,15,d],[u,32,d],[x,364,d]];
      const sections=[end(z),end(z+95)];
      if (s<0) sections.reverse();
      p.loft(0xbc783c,sections,oak,oak);
      const panel=[[x,365,z],[x,365,z+94],[u,33,z+94],[u,33,z]];
      p.face(i===2 ? blue : i%2 ? 0xe69d49 : 0xf1b869,s>0 ? panel : panel.reverse());
    }
    for (const z of [-391,-26]) {
      p.rod(bark,[u,11,z],[x-s*51,415,z],16,5,pine);
      p.rod(rope,[x,352,z],[x+s*333,13,z],5);
      p.block(oak,x+s*333,8,z,22,49,22,pine);
    }
    const flap=[[x,352,-19],[x+s*278,19,-19],[x+s*105,19,-19]];
    p.face(pine,s<0 ? flap : flap.reverse());
  }
  p.face(shade,[[x-288,12,-49],[x+288,12,-49],[x,346,-49]]);
  p.face(bark,[[x+291,12,-396],[x-291,12,-396],[x,346,-396]]);
  if (HI) {   // 裏の幕：縫い合わせた皮、編み上げのひも、青い文様、裾のおもり石
    const z=-397, at=(u,v,d=0) => [x-u*(1-v)*286,14+v*330,z-d];   // u=横(-1〜1), v=高さ(0〜1)
    const skins=[0xd9924a,0xe9ad62,0xcf8a44,0xe3a257,0xd9924a];
    for (let i=0;i<5;i++) for (let j=0;j<4;j++) { const a=-1+i*.4, b=a+.4, c=j/4*.94, e=(j+1)/4*.94, k=.94+.09*((i*7+j*3)%4)/3; const hex=skins[(i+j*2)%5], q=n=>Math.min(255,Math.round((hex>>n&255)*k))<<n;
      p.face(q(16)|q(8)|q(0),[at(a,c,1),at(b,c,1),at(b,e,1),at(a,e,1)]); }
    for (let i=1;i<5;i++) p.rod(rope,at(-1+i*.4,.01,3),at(-1+i*.4,.93,3),2.6,6);
    for (let j=1;j<4;j++) p.rod(rope,at(-1,j/4*.94,3),at(1,j/4*.94,3),2.6,6);
    for (let k=0;k<9;k++) { const v=.05+k*.075; for (const s of signs) p.rod(cream,at(s*.055/(1-v),v,5),at(-s*.055/(1-v),v+.06,5),2.8,6); }
    p.face(blue,[at(-1,.27,4),at(1,.27,4),at(1,.35,4),at(-1,.35,4)]);
    for (let i=0;i<7;i++) { const u=-.78+i*.26, m=at(u,.31,5.5); p.face(gold,[[m[0]+13,m[1],m[2]],[m[0],m[1]-11,m[2]],[m[0]-13,m[1],m[2]],[m[0],m[1]+11,m[2]]]); }
    for (let i=0;i<9;i++) { const X=x-252+i*63, r=17+6*((i*5)%3); p.loft([0x8e8a86,0xa39d95,0x8e8a86],[[8,.9],[8+r*.5,1.12],[8+r,.8],[8+r*1.25,.3]].map(([y,w]) => ring(X,y,z-13,r*w,9,i*.37)),0xa39d95); }
  }
  p.rod(oak,[x,352,-414],[x,352,7],22,6,pine);
  p.box(rope,x,355,-25,62,38,49);
  badge(p,x,293,1);
}

// A garrison badge above the entry, repeated on the standard.
function badge(p,x,y,z) {
  if (HI) {   // 金の棒から垂れる布。縦のひだと、布の質感
    const q=new Part(), rod=y+44;
    q.face(blue,[[x-43,y-47,0],[x,y-69,0],[x+43,y-47,0],[x+43,rod,0],[x-43,rod,0]]);
    for (const s of signs) {
      const edge=[[x+s*43,rod,1],[x+s*37,rod,1],[x+s*37,y-43.5,1],[x+s*43,y-47,1]];
      q.face(gold,s>0 ? edge:edge.reverse());
      const foot=[[x+s*43,y-47,1],[x+s*37,y-43.5,1],[x,y-62,1],[x,y-69,1]];
      q.face(gold,s>0 ? foot:foot.reverse());
    }
    q.face(white,[[x,y-36,1.2],[x+29,y,1.2],[x,y+36,1.2],[x-29,y,1.2]]);
    q.face(gold,[[x,y-16,2.2],[x+13,y,2.2],[x,y+16,2.2],[x-13,y,2.2]]);
    const [P,C]=split(q.positions,q.colors,9), from=p.positions.length/3;
    for (let i=0; i<P.length; i+=3) {
      const fall=(rod-P[i+1])/113;
      p.positions.push(P[i],P[i+1],z+P[i+2]+3+4.2*fall*(1+sin(P[i]*.17)));
      p.colors.push(C[i],C[i+1],C[i+2]);
    }
    (p.kinds ||= []).push([from,p.positions.length/3,13]);
    return p.box(gold,x,rod,z+5,98,7,7);
  }
  p.front(blue,x,y-47,z,86,96);
  p.face(blue,[[x-43,y-47,z],[x,y-69,z],[x+43,y-47,z]]);
  p.face(white,[[x,y-36,z+2],[x+29,y,z+2],[x,y+36,z+2],[x-29,y,z+2]]);
  p.front(gold,x,y+39,z+2,86,10);
}

function classical(p) {
  const clay=0xbc5834, sand=0xdeb879;
  p.block(sand,0,8,-214,665,27,382,cream);
  p.block(cream,0,35,-258,577,220,272);
  for (const x of [-174,0,174]) {
    p.front(sand,x,91,-395,-94,122);
    p.front(oak,x,103,-396,-67,98);
    p.front(cream,x,101,-397,-10,103);
  }
  p.front(oak,0,35,-121,182,202);
  p.front(shade,0,35,-119,142,179);
  for (const x of [-263,-144,144,263]) {
    p.loft([sand,cream,sand],[ [35,37],[58,37],[229,26],[248,39] ]
      .map(([y,r]) => ring(x,y,-69,r,6)),cream);
  }
  p.box(cream,0,264,-225,654,39,375);
  p.front(blue,0,255,-36,654,19);
  // Ridged clay roof and triangular stone pediment.
  const pediment=z => [[-354,282,z],[354,282,z],[0,417,z]];
  p.loft(clay,[pediment(-420),pediment(-16)],sand,sand);
  p.face(cream,[[-287,293,-15],[287,293,-15],[0,401,-15]]);
  for (const s of signs) for (let i=0; i<4; i++) {
    const a=i*89, b=a+94;
    const end=z => [[s*a,417-.38*a,z],[s*b,417-.38*b,z],[s*b,434-.38*b,z],[s*a,434-.38*a,z]];
    const ends=[end(-419),end(-8)];
    if (s<0) ends.reverse();
    p.loft(i%2 ? 0xd97440 : 0xea8a4b,ends,clay,clay);
  }
  p.box(0xffae5a,0,435,-214,34,22,416);
  badge(p,0,323,-6);
  if (!HI) return;
  // 裏の破風：縁の蛇腹と、丸い盾の浮き彫り。
  p.box(cream,0,290,-424,632,14,12);
  for (const s of signs) p.rod(cream,[s*316,292,-424],[0,406,-424],8,6);
  for (const [c,r,z] of [[cream,37,-427],[bronze,29,-431],[cream,11,-436]]) p.loft(c,[disc(0,336,z+8,r,20).reverse(),disc(0,336,z,r*.93,20).reverse()],c);
  // 横の壁：明かり取りの小窓2つと、壁際に置いた水がめ。
  for (const s of signs) {
    for (const z of [-326,-196]) {
      const at=(c,out,y,dz,t,h,d) => p.box(c,s*(288+out),y,z+dz,t,h,d);
      at(shade,1,170,0,3,76,46); for (const q of signs) at(sand,5,170,q*29,12,88,12); at(sand,6,216,0,15,14,78); at(sand,8,126,0,19,11,80);
      kindly(p,1,() => { for (const q of signs) at(oak,3,170,q*8,6,74,6); });
    }
    kindly(p,11,() => p.loft(clay,[[35,20],[62,33],[88,30],[104,17],[113,22]].map(([y,r]) => ring(s*326,y,-262,r,16)),shade));
  }
}

function medieval(p) {
  const stone=0x96a1b2, chalk=0xc7cfdb;
  p.loft([HI ? 0x79828f : slate,stone,HI ? 0x79828f : slate,chalk],[
    rect(0,8,-217,663,370),rect(0,72,-217,616,332),rect(0,287,-217,616,332),
    rect(0,317,-217,674,391),rect(0,344,-217,674,391)],slate);
  for (const s of signs) {
    for (let i=0; i<5; i++) p.block(stone,(i-2)*144,344,-217+s*155,94,82,80, chalk);
    p.block(stone,s*296,344,-217,82,82,100,chalk);
    for (let i=0; i<4; i++) {
      p.front(i%2 ? chalk : silver,s*278,75+i*53,-50,60+(i%2)*27,49);
    }
    p.front(shade,s*151,132,-384,-23,96);
    p.front(shade,s*151,182,-385,-61,17);
    p.front(shade,s*195,132,-50,23,96);
    p.front(shade,s*195,182,-49,61,17);
  }
  // Raised portcullis with three visible teeth.
  const gate=(z,w,h) => [[-w,8,z],[w,8,z],[w,h,z],[w*.62,h+62,z],[-w*.62,h+62,z],[-w,h,z]];
  p.loft(chalk,[gate(-57,132,170),gate(-11,132,170)],silver);
  p.face(shade,gate(-9,103,146));
  for (const x of [-68,0,68]) {
    p.front(iron,x,116,-8,16,76);
    p.face(steel,[[x-11,116,-6],[x,88,-6],[x+11,116,-6]]);
  }
  p.front(iron,0,153,-5,182,13);
  p.box(timber,0,346,-213,462,7,203);
  for (let i=0; i<6; i++) p.face(bark,rect(i*70-175,351,-213,6,202));
  badge(p,0,282,-4);
  if (!HI) return;
  // 裏と横の矢狭間：切り石の縁取りと、奥の暗がり。
  const loop=(at) => {
    at(shade,0,178,2,13,104,3); at(shade,0,190,2,58,15,3);
    kindly(p,14,() => {
      for (const q of signs) {
        at(chalk,q*19,146,7,24,54,14); at(chalk,q*19,219,7,24,43,14);
        at(chalk,q*42,190,7,22,34,14);
      }
      at(chalk,0,246,8,66,16,17); at(chalk,0,115,9,70,14,20);
    });
  };
  for (const s of signs) {
    loop((c,u,y,out,w,h,t) => p.box(c,s*151+u,y,-383-out,w,h,t));
    loop((c,u,y,out,w,h,t) => p.box(c,s*(308+out),y,-217+u,t,h,w));
    // 横の壁に掛けた盾：木の胴、鉄の縁と中央の鉢。
    for (const z of [-309,-125]) {
      const side=(y,a,b) => ring(0,0,0,a,24).map(([u,,v]) => [s*b,y+v*1.0,z+u*s]);
      kindly(p,9,() => p.loft([iron,z<-217 ? blue : cream],[side(182,39,309),side(182,39,317),side(182,34,321)],z<-217 ? blue : cream));
      p.loft(steel,[side(182,13,320),side(182,11,327),side(182,5,331)],steel);
      for (const q of signs) p.box(steel,s*321,182+q*23,z,4,20,6);
    }
  }
}

// 横の壁の上げ下げ窓：石のまぐさと窓台、塗った枠、二段の桟。
function sash(p,s,x,z) {
  const at=(c,out,y,dz,t,h,d) => p.box(c,s*(x+out),y,z+dz,t,h,d);
  at(cream,5,211,0,16,20,132); at(cream,8,88,0,24,13,136);
  kindly(p,9,() => {
    for (const q of signs) at(navy,4,148,q*49,11,108,11);
    at(navy,4,197,0,11,10,108); at(navy,4,99,0,11,10,108); at(navy,5,148,0,10,10,96);
    at(navy,3,148,0,7,98,6);
  });
  at(glass,1,148,0,4,98,92);
}

function industrial(p) {
  const brick=0xac5437, clay=0xd87b4e;
  p.block(iron,0,8,-218,679,45,361);
  kindly(p,3,() => p.block(brick,0,53,-218,656,197,343));
  if (HI) for (const s of signs) sash(p,s,328,-226);
  for (const s of signs) {
    for (let i=0; i<4; i++) p.front(clay,s*302,55+48*i,-45,45+18*(i%2),42);
    const x=s*191;
    p.front(cream,x,94,-391,-126,126);
    p.front(navy,x,103,-392,-110,107);
    for (const j of signs) p.front(glass,x+j*26,111,-393,-44,91);
    p.front(cream,x,94,-44,126,126);
    p.front(navy,x,103,-43,110,107);
    for (const j of signs) p.front(glass,x+j*26,111,-42,44,91);
    p.box(pine,x,92,-37,145,17,35);
    kindly(p,3,() => p.block(brick,s*213,265,-294,76,196,85));
    p.box(clay,s*213,455,-294,91,34,98);
    p.face(shade,rect(s*213,473,-294,55,62));
  }
  p.box(silver,0,251,-218,687,22,369);
  p.loft(slate,[rect(0,262,-218,718,388),rect(0,399,-218,492,65)],iron);
  p.box(steel,0,403,-218,512,15,75);
  for (let x=-225; x<=225; x+=75) p.rod(iron,[x,398,-176],[x,266,-21],6);
  p.box(cream,0,119,-36,183,220,28);
  p.front(shade,0,8,-20,149,201);
  for (const s of signs) p.front(oak,s*37,8,-19,69,174);
  p.box(blue,0,226,-16,213,30,67);
  badge(p,0,245,19);
}

function modern(p) {
  // Lightweight corrugated hangar with an overhead shutter and radio aerial.
  const arch=(z,r) => {
    const a=[[-r,8,z],[r,8,z]];
    const n=HI ? 32 : 8; for (let i=0; i<=n; i++) a.push([r*cos(i*PI/n),151+(r-139)*sin(i*PI/n),z]);
    return a;
  };
  p.loft(slate,[arch(-405,342),arch(-34,342)],steel,steel);
  for (const z of [-317,-133]) p.loft(steel,[arch(z,344),arch(z+15,344)]);
  for (const z of [-412,-228,-44]) {
    const c=z===-44 ? blue : 0x7594ab;
    p.loft(c,[arch(z,353),arch(z+22,353)]);
    // Narrow annular end faces leave the hangar wall visible.
    for (const s of signs) {
      const d=z+(s>0 ? 22 : 0), a=arch(d,353), b=arch(d,341);
      for (let j=1; j<a.length; j++) {
        const k=(j+1)%a.length;
        const panel=[a[j],a[k],b[k],b[j]];
        p.face(c,s>0 ? panel : panel.reverse());
      }
    }
  }
  p.front(shade,0,8,-32,389,217);
  for (let i=0; i<4; i++) p.front(iron,0,81+i*35,-30,371,31);
  p.box(blue,0,229,-24,425,26,36);
  for (const s of signs) {
    p.box(iron,s*205,112,-25,29,208,32);
    p.front(gold,s*205,48,-7,27,71);
  }
  badge(p,0,282,-4);
  p.front(iron,0,128,-406,-302,57);
  for (const x of [-94,0,94]) p.front(glass,x,137,-407,-82,39);
  if (HI) {   // 裏口：波板の扉と踏み段、灯り、換気口、ボンベの棚
    p.box(steel,196,92,-409,98,176,12); p.box(navy,196,90,-414,82,160,8); for (let i=0;i<5;i++) p.box(slate,196,30+i*30,-419,74,5,5);
    p.rod(silver,[166,82,-424],[166,112,-424],3.5,8,silver); p.box(gold,196,186,-416,98,8,20); p.block(iron,196,8,-428,110,16,34); p.box(cream,196,206,-416,26,15,14);
    for (const X of [-236,-10]) { p.box(iron,X,232,-409,92,54,10); for (let i=0;i<5;i++) p.box(silver,X,214+i*9.5,-416,82,3.5,9); }
    for (let i=0;i<5;i++) { const X=-296+i*27, c=i%2 ? white:blue; p.loft([c,c,c,steel,iron,iron],[[8,11],[78,11],[86,10],[92,6],[93,3.5],[103,3.5],[104,1]].map(([y,r]) => ring(X,y,-417,r,16)),iron); }
    for (const y of [32,68]) p.box(silver,-242,y,-428.5,142,5,4); for (const X of [-315,-169]) p.box(iron,X,46,-418,7,84,24);
  }
  if (HI) sidelights(p);
  p.block(iron,-161,295,-288,53,84,53);
  p.rod(steel,[-161,379,-288],[-161,546,-288],7,4,silver);
  for (const y of [477,525]) p.box(silver,-161,y,-288,128,10,12);
}

// 格納庫の横：小ひさしと鉄格子の付いた窓、配電箱。
function sidelights(p) {
  for (const s of signs) {
    for (const z of [-354,-170]) {
      const at=(c,out,y,dz,t,h,d) => p.box(c,s*(343+out),y,z+dz,t,h,d);
      at(glass,1,128,0,5,56,48);
      kindly(p,9,() => {
        for (const q of signs) { at(silver,5,128,q*26,14,68,8); at(silver,5,128+q*31,0,14,8,60); }
        at(silver,4,128,0,9,56,5); for (const q of signs) at(iron,11,128+q*11,0,4,4,52);
        p.face(steel,s>0 ? [[s*344,176,z+34],[s*374,163,z+34],[s*374,163,z-34],[s*344,176,z-34]] : [[s*344,176,z-34],[s*374,163,z-34],[s*374,163,z+34],[s*344,176,z+34]]);
        at(steel,15,167,0,30,5,68);
      });
    }
    kindly(p,9,() => { p.box(0x9fb0bc,s*352,122,-266,20,58,38); p.box(iron,s*363,122,-251,4,12,5); p.box(gold,s*363,138,-269,3,12,14); });
    p.rod(iron,[s*352,93,-266],[s*352,10,-266],4,8,iron);
  }
}

function future(p) {
  const hull=(y,w,d) => [[-w+76,y,-209+d],[w-76,y,-209+d],[w,y,-285+d],[w,y,-133-d],
    [w-76,y,-209-d],[-w+76,y,-209-d],[-w,y,-133-d],[-w,y,-285+d]];
  p.loft([navy,white,blue,glass,cyan,silver],[
    hull(8,366,202),hull(67,366,202),hull(223,328,180),hull(251,332,181),
    hull(314,332,181),hull(327,341,190),hull(390,275,123)],white);
  p.box(navy,0,122,-20,338,228,48);
  for (const s of signs) {
    p.box(slate,81*s,99,6,152,182,9);
    p.box(blue,178*s,128,-6,39,243,48);
    p.front(cyan,178*s,59,19,14,147);
    for (let i=0; i<4; i++) p.face(iron,rect(172*s,391,-267+i*39,96,24));
  }
  if (HI) {   // 裏の壁：二重の搬出口、放熱板、青い灯の帯、太い管、点検口
    const at=y => -411+(y-67)*22/156;   // 壁は上へいくほど内へ傾く
    p.box(slate,0,132,at(132)-3,214,168,26); for (const s of signs) { p.box(steel,s*49,126,at(126)-15,92,146,14); for (let i=0;i<4; i++) p.box(silver,s*49,72+i*36,at(72+i*36)-24,74,20,6); p.box(cyan,s*106,132,at(132)-17,6,150,6); p.rod(iron,[s*12,108,at(110)-27],[s*12,144,at(144)-27],4,8,iron); }
    p.box(blue,0,222,at(222)-4,246,18,40); p.box(gold,0,50,at(67)-16,206,8,10);
    for (const s of signs) { const X=s*196; p.box(iron,X,176,at(176)-2,104,62,18); for (let i=0;i<6;i++) p.box(silver,X,152+i*9.6,at(152+i*9.6)-13,94,3.6,10);
      p.box(steel,X,104,at(104)-2,84,50,14); p.box(white,X,104,at(104)-9,72,38,6); p.box(s>0 ? gold : cyan,X,116,at(116)-14,40,5,4);
      p.rod(steel,[s*276,10,at(67)-10],[s*276,214,at(214)-10],9,14,steel); p.rod(steel,[s*276,212,at(214)-10],[s*276,214,at(214)+26],9,14,steel); for (const y of [50,120,190]) p.box(iron,s*276,y,at(y)-6,30,8,22); }
  }
  p.box(white,0,235,-3,425,47,56);
  p.front(cyan,0,221,26,318,16);
  // Rooftop landing mark and paired fins.
  p.face(blue,rect(0,391,-209,170,170));
  p.face(white,[[0,392,-137],[56,392,-209],[0,392,-281],[-56,392,-209]]);
  for (const s of signs) p.loft([blue,cyan],[rect(s*256,317,-277,48,139),
    rect(s*256,472,-323,32,57),rect(s*256,493,-331,29,51)],white);
}

function crate(p,x,z,paved) {
  const c=paved ? slate : timber;
  p.block(c,x,8,z,134,92,103,paved ? steel : pine);
  for (const s of signs) p.box(paved ? silver : bark,x+43*s,55,z,14,96,108);
  p.front(gold,x,42,z+53,47,19);
}

// 銃を立てた架台・盾・標的（産業の時代から先）
function arms(p,tech) {
  p.box(iron,-216,22,150,286,28,120);
  p.box(steel,-216,38,150,270,8,104);
  for (const s of signs) p.rod(iron,[-216+s*134,30,132],[-216+s*134,226,120],10);
  p.box(steel,-216,208,122,286,22,26);
  for (let i=0; i<5; i++) {
    const x=-316+i*50, at=(y,o=0) => [x,y,184-y*.24+o];
    const wood=tech ? shade : bark;
    // 床尾・機関部・握り・弾倉・銃身・照星
    p.loft(wood,[rect(x,42,176,17,44),rect(x,74,168,16,36),rect(x,112,158,15,25)],wood,wood);
    p.loft(tech>1 ? white : iron,[rect(x,110,157,19,33),rect(x,184,139,19,29)],iron,iron);
    p.rod(shade,at(116,20),at(92,46),7);
    if (tech) p.rod(tech>1 ? cyan : iron,at(150,12),at(132,50),9);
    p.loft(wood,[rect(x,182,139,17,27),rect(x,240,126,14,21)],wood,wood);
    p.rod(steel,at(176),at(tech ? 276 : 292),5,6,silver);
    p.rod(iron,at(262),at(276),8,6,shade);
    p.box(iron,x,262,132,4,15,5);
    if (!tech) p.loft(silver,[rect(x+9,280,117,4,9),rect(x+9,352,100,3,2)],white);
  }
  // 持ち手の縁とのぞき窓のある大盾
  const face=(z,k) => [[-88,-132],[-88,112],[-58,146],[58,146],[88,112],[88,-132],[60,-150],[-60,-150]].reverse()
    .map(([x,y]) => [-24+x*k*.78,12+(150+y*k)*.78,z-(x*x)*.0032-(y+150)*.1]);
  p.loft([navy,tech>1 ? white : steel],[face(256,1),face(266,1),face(268,.93)],tech>1 ? white : blue,shade);
  p.box(shade,-24,186,247,74,28,9);
  p.box(tech>1 ? cyan : glass,-24,186,251,64,20,8);
  p.face(gold,[[-24,70,262],[2,106,257],[-24,142,252],[-50,106,257]]);
  p.face(tech>1 ? navy : white,[[-24,84,262],[-8,106,259],[-24,128,256],[-40,106,259]]);
  for (const s of signs) for (const y of [40,110,180]) p.box(silver,-24+s*56,y,257-(y-12)*.128,7,7,8);
  // 標的：産業＝わら人形、現代＝防弾着を着せた胴、未来＝強化服の立て台
  p.block(iron,156,8,197,132,24,121);
  p.box(gold,156,33,197,112,5,101);
  p.rod(steel,[156,30,197],[156,212,197],13,8);
  if (HI && !tech) { p.box(bark,156,177,197,204,20,20); dummy(p); return; }
  const from=p.positions.length/3;
  const torso=tech ? [[92,48],[118,53],[176,72],[214,64],[232,28]] : [[86,44],[104,56],[184,66],[222,40]];
  const oval=(y,r,d=.66,k=HI ? 32 : 8) => ring(156,y,197,r,k).map(([x,,z]) => [x,y,197+(z-197)*d]);
  p.loft(tech>1 ? white : tech ? 0x3c4a3c : 0xc9a257,(HI && tech ? [[90,40],[92,48],[104,50],[118,53],[134,58],[150,63.5],[164,68.5],[176,71.5],[188,72],[200,69],[211,63],[220,51],[227,38],[232,26]] : torso).map(([y,r]) => oval(y,r)),tech ? shade : pine,shade);
  p.loft(tech>1 ? navy : tech ? 0xb98d68 : cream,(HI ? [[226,18],[234,19],[239,25],[245,32],[252,36],[262,38.5],[276,39],[290,30],[300,18]].map(([y,r]) => oval(y,r,1)) : [oval(232,20,1),oval(246,36,1),oval(276,40,1),oval(300,18,1)]),tech>1 ? navy : tech ? 0xb98d68 : cream);
  if (tech) {
    p.loft(tech>1 ? white : 0x4c5b48,[...(HI ? [[262,45],[266,45],[270,43],[280,42.5],[290,39],[299,32],[305,23],[309,12],[311,3]].map(([y,r]) => oval(y,r,1.02)) : [oval(266,43,1.02),oval(290,38,1.02),oval(309,16,1)])],tech>1 ? white : 0x4c5b48,shade);
    if (HI) { const g=(x,y,o) => { const a=x/44; return [156+(44+o)*sin(a),y,197+(45+o)*cos(a)]; };   // ゴーグル：顔の丸みに沿った帯と枠
      for (let i=-6; i<6; i++) { p.face(tech>1 ? cyan : 0x2a3a44,[g(i*5,256,2.5),g(i*5+5,256,2.5),g(i*5+5,271,2.5),g(i*5,271,2.5)]); for (const y of [255,272]) p.rod(tech>1 ? navy : 0x1d211c,g(i*5,y,2),g(i*5+5.4,y,2),2.2,6); }
      for (const d of signs) p.rod(tech>1 ? navy : 0x1d211c,g(d*30,254,2),g(d*30,273,2),2.4,6); }
    else p.box(tech>1 ? cyan : shade,156,264,235,54,14,12);
    for (const s of signs) {
      p.box(tech>1 ? navy : 0x2f3b30,156+s*32,214,197,20,16,84);
      p.box(tech>1 ? navy : 0x2f3b30,156+s*31,128,242,40,30,16);
      p.box(gold,156+s*31,136,251,30,4,3);
      p.loft(tech>1 ? white : 0x4c5b48,(HI ? [[80,166,17],[82,170,21],[83,180,23],[84,194,26.5],[84,204,27],[82,214,24],[79,222,17],[76,227,7]].map(([x,y,r]) => ring(156+s*x,y,197,r,24)) : [ring(156+s*82,176,197,20,8),ring(156+s*84,204,197,27,8),ring(156+s*78,224,197,14,8)]),tech>1 ? white : 0x4c5b48,shade);
    }
    p.box(tech>1 ? cyan : steel,156,180,243,46,34,10);
    if (HI) {
      const R=[[92,48],[118,53],[150,63.5],[176,71.5],[188,72],[200,69],[211,63],[232,26]], rad=y => { for (let i=0; i<R.length-1; i++) if (y<=R[i+1][0]) return R[i][1]+Math.max(0,(y-R[i][0])/(R[i+1][0]-R[i][0]))*(R[i+1][1]-R[i][1]); return 26; };
      const on=(x,y,o=1.5) => { const r=rad(y),q=Math.max(-.98,Math.min(.98,(x-156)/r)); return [x,y,197+(.66*r)*Math.sqrt(1-q*q)+o]; };
      const line=(c,q,w,o) => { for (let i=0; i<q.length-1; i++) p.rod(c,on(...q[i],o),on(...q[i+1],o),w,5); }, span=(x0,x1,y,n=8) => Array.from({length:n+1},(_,i) => [156+x0+(x1-x0)*i/n,y]);
      const ink=tech>1 ? 0x9fb4c4 : 0x26301f, web=tech>1 ? navy : 0x59674b;
      if (tech>1) {   // 強化服：装甲の割れ目、光る筋、ボルト
        line(ink,span(-60,60,205),1.4,1); line(ink,span(-54,54,150),1.4,1); line(ink,span(-46,46,116),1.4,1);
        for (const s of signs) { line(ink,[[156+s*30,206],[156+s*42,180],[156+s*36,150],[156+s*24,117]],1.4,1); line(cyan,[[156+s*52,198],[156+s*56,176],[156+s*48,152]],1.8,1.5); for (const y of [202,154,121]) p.rod(silver,on(156+s*22,y,0),on(156+s*22,y,3.5),3.2,10); }
        for (let i=0; i<4; i++) p.box(navy,156,171+i*6,249,34,2.2,2);
      } else {        // 防弾着：横に渡した取り付け帯と縫い留め、肩ひも、名札
        for (const y of [112,122,156,204]) { line(web,span(-.8*rad(y),.8*rad(y),y,12),2.1,.4); for (let x=-.66*rad(y); x<=.67*rad(y); x+=12) p.rod(ink,on(156+x,y-2.8,2.6),on(156+x,y+2.8,2.6),.9,4); }
        for (const s of signs) { line(ink,[[156+s*40,222],[156+s*41,204],[156+s*37,190]],2,2.4); line(ink,span(s*66,s*50,140,4),2.6,.6); }
        for (let i=0; i<3; i++) p.box(ink,156,172+i*8,249,38,1.6,2);
      }
      for (const s of signs) { p.rod(tech>1 ? cyan : ink,[156+s*37,262,214],[156+s*21,237,226],1.8,6); p.box(web,156+s*31,150,244,42,8,17,2); p.rod(silver,[156+s*31,146,253],[156+s*31,146,256],2.4,10); }
      if (tech<2) { p.rod(ink,[135,237,226],[177,237,226],1.8,6); p.box(ink,156,292,236,16,12,8,2); for (let i=0; i<14; i++) { const a=i/14*Math.PI*2,b=(i+.7)/14*Math.PI*2; p.rod(web,[156+43*sin(a),276,197+43.5*cos(a)],[156+43*sin(b),276,197+43.5*cos(b)],1.6,5); } }
      else for (const s of signs) { p.rod(navy,[156+s*41,272,197],[156+s*47,272,197],10,16); p.rod(cyan,[156+s*47,272,197],[156+s*48.5,272,197],5,14); }
    }
    if (HI) (p.kinds ||= []).push([from,p.positions.length/3,tech>1 ? 9 : 13]);   // 布の戦闘服・強化服の塗装
  } else {
    for (const y of [108,142,176]) p.loft(rope,[oval(y,64,.7),oval(y+7,64,.7)],rope,rope);
    p.box(bark,156,196,197,204,15,18);
  }
}

function melee(p,paved,tech) {
  if (paved) return arms(p,tech);
  const frame=paved ? iron : bark;
  for (const x of [-326,-106]) {
    p.block(frame,x,8,113,27,179,32);
    p.box(frame,x,23,141,34,28,138);
  }
  p.box(paved ? silver : pine,-216,162,116,275,28,29);
  for (const x of [-296,-232,-168]) {
    p.rod(paved ? steel : timber,[x,14,196],[x,264,116],11);
    const point=[[x-24,260,117],[x,345,92],[x+24,260,117],[x,238,124]];
    const ridge=[x,269,139];
    for (let i=0; i<4; i++) {
      p.face(i%2 ? silver : white,[point[(i+1)%4],point[i],ridge]);
    }
    p.face(iron,point);
    p.box(gold,x,234,126,24,15,22);
  }
  const round=HI ? 64 : 10;
  p.loft(gold,[disc(-170,97,190,90,round),disc(-170,97,219,90,round)],gold,oak);
  p.face(blue,disc(-170,97,220,76,round));
  p.face(white,[[-170,42,221],[-132,97,221],[-170,152,221],[-208,97,221]]);
  // Padded practice dummy on a weighted stand.
  p.block(frame,156,8,197,132,31,121);
  p.block(frame,156,38,197,27,224,27);
  p.box(frame,156,177,197,204,25,27);
  if (HI) { dummy(p); return; }
  p.loft([bark,paved ? slate : pine,rope],
    [[87,44],[104,52],[184,66],[204,44]].map(([y,r]) => ring(156,y,197,r,6)),bark);
  p.loft(paved ? steel : cream,[ring(156,211,197,41,7),ring(156,278,197,44,7)],pine);
  p.front(shade,156,239,238,42,11);
  p.front(blue,156,142,255,68,18);
}

function ranged(p,paved) {
  for (const x of [-239,125]) {
    const y=x<0 ? 202 : 165, r=x<0 ? 107 : 80, z=x<0 ? 113 : 135;
    for (const s of signs) p.rod(paved ? iron : bark,[x+s*r*.75,10,z+25],[x+s*23,y,z],14);
    if (paved) {
      p.box(iron,x,y,z,2*r,2*r+24,31);
      p.front(white,x,y-r,z+17,2*r-21,2*r);
      if (HI) {   // 人の形の標的紙：頭と、なで肩の胴
        p.face(slate,disc(x,y+.55*r,z+18,.27*r,28)); p.face(slate,[[x-.12*r,y+.2*r,z+18],[x+.12*r,y+.2*r,z+18],[x+.12*r,y+.36*r,z+18],[x-.12*r,y+.36*r,z+18]]);
        const L = Array.from({length:9},(_,i) => { const a=i/8*PI/2; return [.3+.32*sin(a),-.02+.26*cos(a)]; });
        p.face(slate,[[-.56,-.78],[.56,-.78],...L.slice().reverse(),...L.map(([u,v]) => [-u,v])].map(([u,v]) => [x+u*r,y+v*r,z+18]));
      } else {
      p.front(slate,x,y-r*.74,z+18,1.24*r,1.07*r);
      p.face(slate,disc(x,y+.41*r,z+18,.39*r,8));
      }
    } else {
      p.loft(pine,[disc(x,y,z-33,r,12),disc(x,y,z+16,r,12)],cream,timber);
    }
    const rings=paved ? [gold,shade,gold] : [oak,white,blue,white,gold];
    rings.forEach((c,i) => p.face(c,disc(x,y,z+19+i,r*(rings.length-i)*.16,HI ? 40 : 12)));
  }
  crate(p,-231,302,paved);
  if (!paved) for (let i=0; i<4; i++) {
    const x=-273+i*28, h=174+i%2*27;
    p.rod(timber,[x,97,290],[x-12,h,322],5);
    p.box(i%2 ? white : blue,x-12,h,322,17,44,10);
  }
  else crate(p,160,288,true);
}

const kinded=(p,k,make) => { const from=p.positions.length/3; make(); (p.kinds ||= []).push([from,p.positions.length/3,k]); };
/** 桶の水面：風で寄る細かい波 */
function basin(p,x,y,z,w,d) {
  const n=30, m=10, wave=(u,v) => .6*sin(u*.09+v*.05)+.4*sin(u*.05-v*.13+1.3);
  const at=(i,k) => { const u=w*(i/n-.5), v=d*(k/m-.5), rim=Math.min(i,n-i,k,m-k)>0; return [x+u,y+(rim ? 1.3*wave(u,v) : 0),z+v]; };
  const mix=(a,b,t) => [16,8,0].reduce((q,s) => q | Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s,0);
  kinded(p,26,() => { for (let i=0; i<n; i++) for (let k=0; k<m; k++) {
    const g=Math.min(1,Math.max(0,.4+.38*wave(w*((i+.5)/n-.5),d*((k+.5)/m-.5))));
    p.face(mix(0x1d5670,0x5fa9c0,g),[at(i,k+1),at(i+1,k+1),at(i+1,k),at(i,k)]);
  } });
}
/** 麻袋に藁を詰めた稽古人形 */
function dummy(p) {
  const sack=(c,rows) => p.loft(c,rows.map(([y,r],k) => ring(156,y,197,r,36).map(([x,h,z],i) => {
    const q=1+.022*sin(i*1.05+k*.9)+.014*sin(i*2.6-k*1.7); return [156+(x-156)*q,h,197+(z-197)*q]; })),c,c);
  kinded(p,13,() => {
    sack(0xc79f62,[[84,20],[90,41],[100,49],[108,58],[118,64],[128,64],[138,68],[150,69],[160,66],[170,66],[180,60],[190,53],[198,45],[207,32]]);
    sack(0xe3c78f,[[203,30],[209,37],[216,38],[224,41],[236,43],[250,43],[262,41],[272,35],[280,25],[286,12],[288,3]]);
    // 腕：麻布を巻いた藁束
    for (const d of signs) sackArm(p,d);
  });
  const R=[[100,49],[108,58],[118,64],[128,64],[138,68],[150,69],[160,66],[170,66],[180,60],[190,53],[198,45],[207,32]];
  const rad=y => { for (let i=0; i<R.length-1; i++) if (y<=R[i+1][0]) { const q=(y-R[i][0])/(R[i+1][0]-R[i][0]); return R[i][1]+q*(R[i+1][1]-R[i][1]); } return 32; };
  const on=(u,y,o) => { const r=rad(y)*1.02+o; return [156+r*sin(u),y,197+r*cos(u)]; };
  // 胸の的：同心円を布の丸みに沿わせて描く
  const disk=(c,r0,r1,o) => { const N=28; for (let i=0; i<N; i++) { const q=(r,k) => { const a=k/N*Math.PI*2; return on(sin(a)*r/66,150+cos(a)*r,o); };
    p.face(c,r0 ? [q(r0,i),q(r0,i+1),q(r1,i+1),q(r1,i)] : [on(0,150,o),q(r1,i+1),q(r1,i)]); } };
  disk(cream,0,37,4.2); disk(0xa8412f,27,35,5); disk(0xa8412f,11,19,5); disk(0xa8412f,0,5,5);
  // 荒縄の巻き締めと、背と脇の縫い目
  const wrap=(y,r) => { const k=36; for (let i=0; i<k; i++) { const a=i/k*Math.PI*2,b=(i+1.25)/k*Math.PI*2; p.rod(rope,[156+r*sin(a),y-2.2,197+r*cos(a)],[156+r*sin(b),y+2.2,197+r*cos(b)],3,6); } };
  wrap(100,51); wrap(106,57); wrap(204,37); wrap(209,38);
  for (const u of [-1.25,1.25,3.14]) for (let y=112; y<196; y+=7) p.rod(bark,on(u-.05,y,1.2),on(u+.05,y+3,1.2),.9,4);
  // 縫い付けた目と口、つぎ
  const hd=(x,y) => { const r=43.5+.5*(y>252 ? 252-y : 0)*.5; return [156+x,y,197+Math.sqrt(Math.max(1,r*r-x*x))+1]; };
  for (const d of signs) for (const e of signs) p.rod(bark,hd(d*15-6,249-e*6),hd(d*15+6,249+e*6),1.6,5);
  for (let i=0; i<6; i++) p.rod(bark,hd(-15+i*5,228+Math.abs(i-2.5)*1.4),hd(-11.5+i*5,228+Math.abs(i-2)*1.4),1.3,5);
  // はみ出した藁：首、裾、頭のてっぺん
  const straw=(o,v,n,l,s) => { for (let i=0; i<n; i++) { const a=i/n*Math.PI*2+.4*sin(i*7.3), k=.65+.35*sin(i*12.9+s); p.rod(i%3 ? 0xd9b45c : 0xb98f42,[o[0]+v*sin(a)*.8,o[1],o[2]+v*cos(a)*.8],[o[0]+sin(a)*(v+l*.55*k),o[1]+(s<0 ? -1 : 1)*l*k,o[2]+cos(a)*(v+l*.55*k)],.9,3); } };
  straw([156,88,197],36,44,24,-1); straw([156,206,197],30,26,13,1); straw([156,284,197],7,14,20,2);
}
/** 人形の腕：横木に藁束を巻き、縄で二か所しばって、先から藁を出す */
function sackArm(p,d) {
  const row=(x,r) => Array.from({length:20},(_,i) => { const a=d*i/20*Math.PI*2,q=r*(1+.03*sin(i*2.1+x)); return [156+d*x,177+cos(a)*q,197+sin(a)*q]; });
  p.loft(0xc79f62,[[44,20],[60,22],[70,19],[74,17],[78,19],[88,22],[97,20],[101,17],[105,19],[112,20]].map(([x,r]) => row(x,r)),0xb08a50,0xb08a50);
  for (const x of [72,76,101]) for (let i=0; i<18; i++) { const a=i/18*Math.PI*2,b=(i+1.2)/18*Math.PI*2; p.rod(rope,[156+d*x,177+18.5*cos(a),197+18.5*sin(a)],[156+d*(x+1),177+18.5*cos(b),197+18.5*sin(b)],2.2,5); }
  for (let i=0; i<26; i++) { const a=i*2.4, r=18*Math.sqrt((i+.5)/26), l=14+7*sin(i*5.1); p.rod(i%3 ? 0xd9b45c : 0xb98f42,[156+d*110,177+r*cos(a),197+r*sin(a)],[156+d*(112+l),177+r*1.35*cos(a),197+r*1.35*sin(a)],.9,3); }
}
function mounted(p,paved) {
  if (paved) {
    // Open service bay and striped loading ramp.
    p.block(iron,-213,8,89,288,53,171);
    p.block(shade,-213,61,31,261,146,15);
    for (const x of [-340,-86]) {
      p.block(steel,x,60,104,27,152,153);
      p.front(gold,x,64,182,26,80);
    }
    p.box(blue,-213,220,102,307,30,211);
    p.box(silver,-213,238,102,202,7,210);
    const ramp=x => [[x,8,169],[x,61,169],[x,11,362],[x,8,362]];
    p.loft(slate,[ramp(-347),ramp(-79)],steel,steel);
    for (const x of [-315,-111]) for (let i=0; i<5; i++) {
      const z=179+36*i, h=61-(z-169)*50/193;
      p.face(gold,[[x-19,h,z],[x-19,h-5,z+20],[x+19,h-5,z+20],[x+19,h,z]]);
    }
    for (const x of [112,214]) p.block(iron,x,8,163,28,157,55);
    p.box(steel,163,145,164,133,17,82);
    for (const x of [112,214]) p.box(gold,x,166,164,47,24,84);
    crate(p,154,310,true);
  } else {
    for (const x of [-330,-102]) {
      p.block(bark,x,8,30,24,239,25);
      p.block(bark,x,8,188,24,189,25);
      p.box(timber,x,76,107,18,50,161);
    }
    const roof=x => [[x,237,1],[x,265,1],[x,197,229],[x,169,229]];
    p.loft(pine,[roof(-364),roof(-68)],timber,timber);
    for (const x of [-340,-216,-92]) p.rod(bark,[x,268,1],[x,200,229],10);
    p.block(0xeab74e,-251,8,82,114,104,89,rope);
    for (const x of [104,239]) {
      p.block(bark,x,8,142,32,156,36,pine);
      p.box(rope,x,137,142,39,37,41);
    }
    p.box(timber,171,159,142,219,22,28);
    p.rod(rope,[124,151,158],[136,61,172],5);
    p.rod(rope,[136,61,172],[169,146,158],5);
    p.loft([oak,timber],[rect(-195,8,302,212,69),rect(-195,77,302,259,106),
      rect(-195,93,302,261,107)],pine);
    if (HI) basin(p,-195,95,302,232,80);
    else p.face(glass,rect(-195,94,302,229,78));
    if (!HI) for (const x of [-271,-119]) p.face(ice,rect(x,95,304,47,10));
  }
}

// 飛行場（現代は駐機した戦闘機、未来は無人機の発着台）。吹き流し、滑走路の印、誘導灯、燃料
function air(p,paved,tech) {
  const n=HI ? 28:12, X=-150;
  p.loft(0x3a4450,[rect(-70,8,212,590,306),rect(-70,13,212,584,300)],0x4a5562);
  for (const s of signs) p.face(white,rect(-70+s*283,13.8,212,7,286));
  if (tech<2) {
    for (let i=0; i<4; i++) p.face(white,rect(X,13.8,100+i*76,12,40));
    for (let i=0; i<5; i++) p.face(gold,rect(66+i*26,13.8,322,13,60));
  } else {
    const band=(r0,r1,c) => { for (let i=0; i<n*2; i++) { const a=i*PI/n, b=(i+1)*PI/n, q=(r,t) => [X+r*sin(t),13.9,212+r*cos(t)]; p.face(c,[q(r0,a),q(r1,a),q(r1,b),q(r0,b)]); } };
    band(112,124,cyan); band(84,90,white);
    for (const s of signs) p.face(white,rect(X+s*30,14,212,13,86)); p.face(white,rect(X,14.1,212,48,13));
  }
  for (const s of signs) for (let i=0; i<4; i++) { const x=-70+s*270, z=88+i*84; p.loft(iron,[ring(x,13,z,9,n/2),ring(x,20,z,8,n/2)],iron); p.loft(i%2 ? cyan:gold,[ring(x,20,z,6,n/2),ring(x,28,z,4,n/2)],i%2 ? cyan:gold); }
  // 吹き流し
  p.rod(silver,[176,8,96],[176,330,96],7,HI ? 14:6,gold);
  for (let i=0; i<5; i++) { const a=i/5, b=(i+1)/5, at=(t) => ring(0,0,0,40-21*t,n).map(([u,,v]) => [180+150*t,316-34*t*t+u,96+v]); p.loft(i%2 ? white:0xf4511e,[at(b),at(a)],0x8f3114,0x8f3114); }
  // 燃料の缶と、車輪止めの箱
  for (const [x,z,c] of [[92,96,blue],[124,132,gold],[74,140,blue]]) p.loft([c,steel,c,steel,c],[[8,22],[28,22],[31,23.5],[56,23.5],[59,22],[82,22]].map(([y,q]) => ring(x,y,z,q,n)),silver);
  crate(p,176,250,true);
  if (tech<2) {   // 駐機した戦闘機
    const Y=66, Z=214, foil=(x,y,z,c,h) => Array.from({length:14},(_,i) => { const a=(i+.5)*2*PI/14; return [x,y+h*cos(a),z+c*sin(a)]; });
    p.loft([navy,blue,white,blue,blue,gold],[[-128,4,12],[-84,15,6],[-46,24,2],[-22,27,0],[18,29,0],[62,28,0],[82,24,0]].map(([z,q,y]) => disc(X,Y+y,Z+z,q,n)),navy,iron);
    p.loft([white,blue,blue,white],[[-168,30,3],[-136,34,5],[0,58,10],[136,34,5],[168,30,3]].map(([x,c,h]) => foil(X+x,Y-10+Math.abs(x)*.07,Z+18,c*.72,h)),navy,navy);
    p.loft(blue,[[-62,17,3],[0,25,4],[62,17,3]].map(([x,c,h]) => foil(X+x,Y+14,Z-104,c,h)),white,white);
    p.loft([blue,gold],[[12,26],[48,20],[70,10]].map(([y,c]) => ring(0,0,0,1,14).map(([u,,v]) => [X+4*u,Y+y,Z-106+c*v-y*.12])),white);
    p.loft(glass,[[24,16,26],[36,14,21],[44,7,12]].map(([y,w,c]) => ring(0,0,0,1,n).map(([u,,v]) => [X+w*u,Y+y,Z-4+c*v])),ice);
    p.loft([gold,0xe23732],[[82,13],[96,10],[108,2]].map(([z,q]) => disc(X,Y,Z+z,q,n)),gold,0xe23732);
    for (let i=0; i<3; i++) { const a=i*2*PI/3+.5; p.rod(shade,[X+10*sin(a),Y+10*cos(a),Z+92],[X+58*sin(a),Y+58*cos(a),Z+92],5,8,gold); }
    for (const s of signs) { p.rod(steel,[X+s*46,Y-14,Z+30],[X+s*50,24,Z+34],4,8); p.loft(shade,[X+s*50-6,X+s*50+6].map(x => ring(0,0,0,13,n).map(([u,,v]) => [x,26+v,Z+34+u])),iron,iron); }
    p.rod(steel,[X,Y,Z-112],[X,19,Z-118],3.4,8);
  } else {   // 発着台で待つ無人機
    const Y=74, Z=212;
    p.loft([navy,white,blue],[[Y-20,30],[Y-8,48],[Y+8,46],[Y+22,20]].map(([y,q]) => ring(X,y,Z,q,n)),blue,navy);
    p.loft(cyan,[disc(X,Y-4,Z+40,15,n),disc(X,Y-4,Z+54,11,n)],cyan,iron);
    for (const a of signs) for (const b of signs) { const x=X+a*76, z=Z+b*76; p.rod(steel,[X+a*30,Y,Z+b*30],[x,Y+6,z],7,8); p.loft(navy,[ring(x,Y-8,z,13,n),ring(x,Y+16,z,10,n)],gold,navy); p.box(iron,x,Y+18,z,76,2.4,7); p.box(iron,x,Y+18,z,7,2.4,76);
      const q=(r,y) => ring(x,y,z,r,n); for (const [r0,y0,r1,y1] of [[45,Y,45,Y+18],[45,Y+18,39,Y+18],[39,Y+18,39,Y],[39,Y,45,Y]]) p.loft(blue,[q(r0,y0),q(r1,y1)]); }
    for (const s of signs) { p.rod(iron,[X+s*24,Y-16,Z-10],[X+s*38,18,Z-10],4,8); p.rod(iron,[X+s*38,18,Z-50],[X+s*38,18,Z+40],4.5,8); }
  }
}

// 自走砲（現代）と、浮いて走る電磁砲（未来）
function heavy(p,tech) {
  const X=-216, Z=205, hull=tech>1 ? white : 0x556650, dark=tech>1 ? navy : 0x39463a;
  const disk=(x,y,z,r,n=12) => ring(0,0,0,r,n).map(([a,,b]) => [x,y+b,z+a]);
  for (const s of signs) {
    const x=X+s*88;
    if (tech>1) for (const z of [Z-92,Z+92]) {
      p.loft([shade,navy,white,white],[ring(x,16,z,30,12),ring(x,26,z,46,12),ring(x,44,z,48,12),ring(x,66,z,34,12),ring(x,74,z,18,12)],silver,cyan);
      p.loft(cyan,[ring(x,29,z,50,12),ring(x,35,z,50,12)],cyan,cyan);
      p.box(iron,x-s*26,64,z,46,20,34);
    } else {
      const track=(u,k=1) => [[84,-118],[84,118],[58,148],[12,112],[12,-112],[58,-148]].map(([y,z]) => [u,48+(y-48)*k,Z+z*k]);
      p.loft(shade,[track(x-21),track(x+21)],iron,iron);
      for (let i=0; i<11; i++) for (const y of [10,87]) p.box(iron,x,y,Z-112+i*22.4,48,6,12);
      for (let i=0; i<5; i++) {
        const z=Z-96+i*48, out=x+s*21, a=Math.min(out,out+s*8), b=Math.max(out,out+s*8);
        p.loft(dark,[disk(a,38,z,23),disk(b,38,z,23)],dark,dark);
        p.loft(steel,[disk(Math.min(out,out+s*12),38,z,9,8),disk(Math.max(out,out+s*12),38,z,9,8)],silver,silver);
      }
      p.box(hull,x,94,Z,54,9,286);
    }
  }
  p.loft([dark,hull,hull],[rect(X,48,Z,126,250),rect(X,84,Z,142,286),rect(X,108,Z-8,146,264),rect(X,122,Z-16,128,224)],hull,shade);
  for (let i=0; i<5; i++) p.box(shade,X,124,Z-112+i*13,92,4,6);
  // 砲塔
  p.loft(iron,[ring(X,120,Z-4,58,16),ring(X,130,Z-4,58,16)],iron);
  p.loft([hull,hull,dark],[rect(X,130,Z-14,126,150),rect(X,176,Z-20,118,138),rect(X,196,Z-30,88,98)],hull,shade);
  p.loft(dark,[ring(X-24,196,Z-34,20,12),ring(X-24,204,Z-34,20,12)],hull);
  p.box(steel,X+26,200,Z-46,30,8,26);
  p.box(tech>1 ? cyan : glass,X-24,206,Z-18,24,9,7);
  p.rod(iron,[X+46,190,Z-74],[X+50,300,Z-84],2.4,5);
  p.box(shade,X,160,Z+58,52,44,28);
  if (tech>1) {
    for (const s of signs) p.rod(steel,[X+s*15,164,Z+60],[X+s*15,238,Z+226],9,6,cyan);
    for (let i=0; i<6; i++) { const k=i/6+.05; p.box(i%2 ? navy : cyan,X,164+74*k,Z+60+166*k,50,20,11); }
  } else {
    const at=k => [X,164+76*k,Z+60+172*k];
    p.rod(dark,at(0),at(.36),20,12);
    p.rod(iron,at(.3),at(1),12,12,shade);
    p.rod(steel,at(.56),at(.66),18,12,steel);
    p.rod(iron,at(.9),at(1.02),19,10,shade);
  }
  p.box(gold,X,102,Z+137,70,14,8);
  for (const s of signs) p.box(tech>1 ? cyan : cream,X+s*50,102,Z+137,20,16,9);
  // 砲弾の台／蓄電筒
  p.block(iron,150,8,190,190,22,178);
  for (const s of signs) p.box(gold,150+s*88,32,190,10,5,170);
  for (const x of [100,150,200]) for (const z of [146,196,246]) {
    if (tech>1) p.loft([steel,cyan,white,navy,steel],[[30,20],[52,20],[62,20],[122,20],[134,20],[146,13]].map(([y,r]) => ring(x,y,z,r,10)),cyan);
    else p.loft([bronze,gold,dark,gold,dark],[[30,19],[82,19],[88,19],[128,18],[134,18],[184,3]].map(([y,r]) => ring(x,y,z,r,10)),dark);
  }
}

function siege(p,paved,tech) {
  if (tech) return heavy(p,tech);
  const frame=paved ? iron : oak;
  p.box(frame,-222,84,160,167,33,212);
  for (const x of [-318,-126]) {
    const wheel=(u,r) => ring(0,0,0,r,8,0).map(([a,,b]) => [u,87+b,160+a]);
    p.loft(frame,[wheel(x-16,79),wheel(x+16,79)],steel,steel);
    // Only the outer hub is exposed alongside the cart bed.
    const hub=wheel(x+(x<-222 ? -17 : 17),36);
    p.face(gold,x<-222 ? hub.reverse() : hub);
  }
  for (const x of [-282,-162]) {
    p.rod(frame,[x,88,203],[x,122,360],13,4,pine);
    p.box(paved ? blue : timber,x,133,152,31,69,195);
  }
  if (paved) {
    p.box(navy,-222,139,140,101,75,153);
    p.box(gold,-222,141,140,109,80,30);
    p.block(iron,150,8,184,185,29,175);
    for (const x of [104,196]) for (const z of [144,225]) {
      p.loft([bronze,steel,gold,navy],[[37,32],[69,32],[153,32],[171,27],[219,6]]
        .map(([y,r]) => ring(x,y,z,r,6)),gold);
    }
  } else {
    p.rod(timber,[-222,127,79],[-222,192,230],38,7,oak);
    p.block(oak,147,8,207,198,28,193);
    for (const [x,y,z] of [[102,72,162],[192,72,162],[102,72,252],[192,72,252],[147,138,207]]) {
      if (HI) { kinded(p,14,() => boulder(p,0x858d98,x,y,z,47,43,0xaab2bb,x*.7+z)); continue; }
      p.loft([shade,iron],[ring(x,y-36,z,19,6),ring(x,y,z,49,6),ring(x,y+36,z,19,6)],steel);
    }
  }
}

function support(p,paved) {
  const tent=z => [[-359,9,z],[-75,9,z],[-217,212,z]];
  p.loft(white,[tent(34),tent(264)],cream,cream);
  p.face(shade,[[-292,9,265],[-142,9,265],[-217,172,265]]);
  p.rod(paved ? steel : bark,[-217,206,21],[-217,206,275],11,4,pine);
  p.block(iron,-217,207,157,13,163,14);
  p.box(white,-144,317,157,143,98,8);
  for (const s of signs) {
    const z=157+5*s;
    p.front(green,-144,305,z,76*s,24);
    for (const j of signs) p.front(green,-144,304+25*j,z,24*s,26);
  }
  // Canvas litter with exposed handles, pillow and two trestles.
  for (const z of [116,279]) p.block(iron,147,8,z,151,35,22);
  p.box(paved ? silver : rope,147,48,197,138,14,209);
  for (const x of [78,216]) p.box(bark,x,47,197,14,19,301);
  p.box(white,147,67,123,101,28,49);
  crate(p,-181,323,paved);
  p.face(white,rect(-181,101,323,62,59));
  p.face(green,rect(-181,102,323,42,14));
  for (const s of signs) p.face(green,rect(-181,102,323+14*s,14,14));
}
