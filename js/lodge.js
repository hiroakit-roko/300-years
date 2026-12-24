// Dimensions in thousandths of a tile. The open work bay faces +Z.
import * as THREE from 'three';
import { glassy } from './pane.js';
import { trim } from './models.js';
import { fineLoft, kindAttr, tint } from './refine.js';
import { HI, crafted, flameify, roundRings, crease, sole } from './detail.js';
import { sheet, hem } from './flag.js';
import { rope as cord, shade as tone } from './fine.js';
import { dense } from './livery.js';
import { masonRear, guildRear, worksRear, kindly } from './rear.js';
const fine = p => ({hard:true,face:(c,...v) => p.face(c,v)});

export const LODGES = {
  lodge_primitive:  {name:'建て手の小屋'},
  lodge_classical:  {name:'石工の作業場'},
  lodge_medieval:   {name:'石工組合の工房'},
  lodge_industrial: {name:'建材工場'},
  lodge_modern:     {name:'建設資材基地'},
  lodge_future:     {name:'自動組立工房'},
};

const builders = {
  lodge_primitive:primitive, lodge_classical:classical, lodge_medieval:medieval,
  lodge_industrial:industrial, lodge_modern:modern, lodge_future:future,
};
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const gold = 0xffbd23, lemon = 0xffdc50, orange = 0xf48a18, cream = 0xffedbd;
const navy = 0x304d6a, glass = 0x367c99, teal = 0x138c9c, white = 0xf4fbfa;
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

export function createLodge(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'lodge_primitive';
  if (!cache.has(key)) {
    const parts = [];
    function part(name,x=0,y=0,z=0,material=matte,parent='root') {
      const shape = new Part();
      parts.push({name,x,y,z,material,parent,shape});
      return shape;
    }
    builders[key](part('body'),part);
    if (HI) ({lodge_classical:masonRear,lodge_medieval:guildRear,lodge_industrial:worksRear})[key]?.(parts[0].shape);
    if (key!=='lodge_primitive') for (const {shape} of parts) tint(shape,[[9,iron,steel,silver,...(/industrial|modern|future/.test(key) ? [gold,lemon,orange,navy,teal,white,0x2e6966,0x4e6b78,0x527796,0x7095af] : [])],[3,0xb46a3a,0xd58a51],[11,0xa9aba6,0xc4c6c0]]);
    cache.set(key,{parts:parts.map(({shape,...p}) => ({...p,geometry:shape.geometry()}))});
  }

  const model = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = {root};
  root.scale.setScalar(.001);
  group.add(root);
  for (const {name,x,y,z,material,parent,geometry} of model.parts) {
    const mesh = new THREE.Mesh(geometry,material===glow ? glow.clone() : material);
    mesh.name = name;
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = material===matte;
    rig[parent].add(mesh);
    rig[name] = mesh;
  }

  const {flag,jib,cable,load,wheel,mixer,light,cargo,drone} = rig;
  if (mixer) mixer.rotation.x = -.41;
  let last = 0, phase = 0;
  group.userData.animate = (t,busy=0) => {
    phase += (t-last)*busy;
    last = t;
    if (flag) {
      flag.rotation.y = .19*sin(2*t)+.06*sin(4.3*t);
      flag.rotation.z = .048*sin(3.1*t);
    }
    if (jib) {
      // Leave room for the tilted mixer at the left end of the arc.
      jib.rotation.y = (mixer ? -.63 : -.71)+.18*busy*sin(1.3*t);
      const lift = busy*sin(2.2*t);
      const swing = (.042+.06*busy)*sin(2.7*t);
      // The load hangs from the cable tip without inheriting its stretch.
      cable.rotation.z = swing;
      cable.scale.y = 1-.29*lift;
      load.position.set(0,cable.geometry.boundingBox.min.y*cable.scale.y,0)
        .applyQuaternion(cable.quaternion).add(cable.position);
      if (wheel) wheel.rotation.z = 2.8*lift;
    }
    if (mixer) mixer.rotation.z = phase*2.4;
    if (light) light.material.emissiveIntensity = .32+busy*(.87+.65*sin(t*(drone ? 5 : 11)));
    if (cargo) cargo.position.y = 57+12*sin(2*t);
    if (drone) {
      drone.position.set(85+167*cos(phase*1.8),798+19*cos(3*t),39+115*sin(phase*1.8));
      drone.rotation.y = -phase*1.8;
    }
  };
  group.userData.animate(0,0);
  model.height ??= new THREE.Box3().setFromObject(group,true).max.y;
  group.userData.height = model.height;
  return trim(key,group);
}

function yard(p,ground,edge) {
  const outline = [[-386,430],[386,430],[430,386],[430,-386],[386,-430],[-386,-430],[-430,-386],[-430,386]];
  p.loft(edge,[0,8].map(y => outline.map(([x,z]) => [x,y,z])),ground);
}

// Keep the mallet and the workpiece out in the light, beyond the eaves.
function bench(p,frame,top,stock) {
  for (const x of [-257,-37]) {
    p.block(frame,x,8,-13,31,87,86);
    p.box(frame,x,20,-13,44,24,112);
  }
  p.box(frame,-147,54,-13,220,17,21);
  p.box(top,-147,105,-13,305,23,115);
  p.block(stock,-199,117,-23,151,26,62);
  p.rod(pine,[-60,125,-54],[-109,125,27],10,4,bark);
  p.rod(iron,[-88,136,-57],[-31,136,-24],22,4,silver);
}

// Rear wall and two open sides. The header sits behind the front roof edge.
function shed(p,wall,frame,h) {
  p.block(wall,-150,8,-380,492,h-8,36);
  for (const x of [-380,80]) {
    for (const z of [-380,-105]) p.block(frame,x,8,z,41,h-8,43);
    p.box(frame,x,h-18,-242,36,36,284);
    p.rod(frame,[x,85,-376],[x,h-36,-111],17);
    p.rod(frame,[x,h-118,-106],[x+(x<0 ? 90 : -90),h-26,-106],20);
  }
  p.box(frame,-150,h-20,-105,516,42,42);
}

function flagpole(p,part,x,z,h,style) {
  p.loft([bark,rope,timber],[ [8,27],[h-168,17],[h-142,18],[h,14] ]
    .map(([y,r]) => ring(x,y,z,r,6)),pine);
  const f = part('flag',x,h-87,z,cloth);
  if (style==='guild') {
    // The guild's gold, forked banner bears a carpenter's hammer.
    f.box(pine,-82,55,0,196,14,15);
    if (HI) {
      const Z = (x,y) => -(y+20)*.03*Math.sin(x*.07+1)*4*Math.min(1,(55-y)/120), g = (c,v) => f.face(c,v);
      sheet(g,gold,[[-159,-95],[-21,-95],[-21,50],[-159,50]],10,12,Z,1);
      for (const s of signs) sheet(g,orange,[[-90,-95],[-90+69*s,-95],[-90+69*s,-157],[-90+68*s,-157]],6,6,Z,1);
      sheet(g,oak,[[-98.5,-73],[-81.5,-73],[-81.5,-4],[-98.5,-4]],2,6,Z,2.4); sheet(g,oak,[[-129,-8],[-51,-8],[-51,18],[-129,18]],6,3,Z,2.4);
      hem(g,oak,[[-90,-95],[-159,-157],[-159,50],[-21,50],[-21,-157],[-90,-95]],Z,1.8);
      for (let i=0; i<6; i++) cord(fine(f),rope,Array.from({length:9},(_,j) => [-150+i*24,55+10*Math.cos(j*PI/4),10*Math.sin(j*PI/4)]),1.8,5);
      return;
    }
    f.front(gold,-90,-95,0,138,145);
    for (const s of signs) {
      const u = -90+69*s;
      f.face(orange,[[-90,-95,0],[u,-95,0],[u,-157,11]]);
      f.front(oak,-90,-73,s,17,69);
      f.front(oak,-90,-8,s,78,26);
    }
  } else {
    const streamer = style==='streamer';
    if (HI) {
      const Z = (x,y) => 14*Math.sin(-x*.03+y*.006)*Math.min(1,-x/70), g = (c,v) => f.face(c,v), e = streamer ? 38 : 1;
      sheet(g,lemon,[[-265,-e],[0,-54],[0,54],[-265,e]],22,8,Z,1);
      sheet(g,gold,[[-265,-e*.3],[0,-15],[0,15],[-265,e*.3]],22,3,Z,1.8);
      if (streamer) for (const s of signs) sheet(g,gold,[[-265,0],[-351,44*s],[-350,44.5*s],[-265,38*s]],8,5,Z,1);
      hem(g,0xc98a1e,streamer ? [[0,-54],[-265,-38],[-351,-44],[-265,0],[-351,44],[-265,38],[0,54]] : [[0,-54],[-265,0],[0,54]],Z,1.9);
      return;
    }
    const folds = [[0,54,0],[-94,57,18],[-181,streamer ? 42 : 26,-20],[-265,streamer ? 38 : 6,12]];
    for (let i=1; i<folds.length; i++) {
      const [u,a,v] = folds[i-1], [w,b,k] = folds[i];
      f.face(i===2 ? gold : lemon,[[u,-a,v],[w,-b,k],[w,b,k],[u,a,v]]);
    }
    if (streamer) for (const s of signs) {
      f.face(gold,[[-265,0,12],[-351,44*s,-13],[-265,38*s,12]]);
    }
  }
}

// Circular sections facing the open yard.
function disc(x,y,z,r,n) {
  return ring(0,0,0,r,n).map(([u,,v]) => [x+v,y+u,z]);
}

function primitive(p,part) {
  yard(p,0xba9056,0x916636);
  bench(p,bark,pine,0x918579);
  for (const x of [-370,79]) {
    for (const [z,h] of [[-363,204],[-104,354]]) {
      p.loft([bark,rope,timber],[ [8,23],[h-50,19],[h-18,21],[h,17] ]
        .map(([y,r]) => ring(x,y,z,r,6)),pine);
    }
    p.rod(timber,[x,158,-402],[x,348,-53],19,6,pine);
    p.rod(bark,[x,10,-355],[x,236,-106],14,5);
  }
  p.rod(oak,[-413,309,-103],[124,309,-103],24,6,pine);
  p.rod(bark,[-374,134,-366],[84,134,-366],20,5);
  // Sagging hide panels, with a scalloped free edge and leather stitches.
  const hides = [0xcb8542,0xeba954,0xc5834b,0xdf9753];
  if (HI) {
    // 四枚の皮を縫い合わせ、柱の間でたるませる。へりは毛皮のように不ぞろい
    const q = fine(p), N = 44, M = 16, sp = (P,v) => { const f = v*3, i = Math.min(2,Math.floor(f)), t = f-i, [a,b,c,d] = [P[Math.max(0,i-1)],P[i],P[i+1],P[Math.min(3,i+2)]]; return [0,1].map(k => b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])))); };
    const at = (i,j,o) => { const u = i/N*4, w = u%1, v = j/M, [y,z] = sp([[190,-414],[236,-272],[353,-98],[303,-45]],v), g = Math.sin(PI*w); return [-416+134*u,y-15*g*Math.sin(PI*v)-(v>.9 ? (v-.9)*(150*g+22*Math.sin(i*2.3)) : 0)+o,z+(v===1 ? 5*Math.sin(i*1.7) : 0)]; };
    for (let i=0; i<N; i++) for (let j=0; j<M; j++) { const c = tone(hides[Math.floor(i/N*4)],.93+.09*Math.sin(i*.7+j*.5)+.05*Math.sin(j*1.9)); q.face(c,at(i,j,0),at(i,j+1,0),at(i+1,j+1,0),at(i+1,j,0)); q.face(bark,at(i+1,j,-3),at(i+1,j+1,-3),at(i,j+1,-3),at(i,j,-3)); }
    for (let k=1; k<4; k++) { const P = Array.from({length:M+1},(_,j) => at(k*11,j,1)); cord(q,0x8a5a2c,P,2,5); for (let j=1; j<M; j++) { const [x,y,z] = P[j]; cord(q,cream,[[x-10,y+1,z-3],[x,y+5,z],[x+10,y+1,z+3]],1.7,5); } }
    for (const j of [0,M]) cord(q,0x8a5a2c,Array.from({length:N+1},(_,i) => at(i,j,0)),2.6,5);
  } else for (let i=0; i<4; i++) {
    const x = -416+134*i;
    const strip = (u,dip) => [[u,190,-414],[u,236-dip,-272],[u,353,-98],[u,303-2*dip,-45]];
    const a=strip(x,0), b=strip(x+67,14+i%2*5), c=strip(x+134,0);
    for (let j=0; j<3; j++) {
      p.face(hides[i],[a[j],a[j+1],b[j+1],b[j]]);
      p.face(hides[i],[b[j],b[j+1],c[j+1],c[j]]);
      p.face(bark,[a[j],b[j],b[j+1],a[j+1]]);
      p.face(bark,[b[j],c[j],c[j+1],b[j+1]]);
    }
    if (i) for (let j=0; j<4; j++) {
      const z=-254+41*j, y=239+(z+272)*117/174;
      p.face(cream,[[x-12,y,z],[x+9,y+7,z+10],[x+12,y+3,z+5],[x-9,y-4,z-5]]);
    }
  }

  flagpole(p,part,259,-167,678,'streamer');
  for (const s of signs) p.rod(bark,[259+106*s,10,-137],[259,204,-167],17,5);
  for (const [x,z,r] of [[203,-325,91],[342,-298,76],[327,-26,73]]) {
    for (let i=0; i<3; i++) {
      const y = 8+34*i, k = r-7*i;
      p.loft(i%2 ? steel : 0x8b8279,[ring(x,y,z,k,6,i),ring(x+6,y+34,z,k-7,6,i+.13)],0xc5b7a4);
    }
  }

  // A triangular pile of logs with pale end grain.
  for (let row=0; row<3; row++) for (let i=0; i<3-row; i++) {
    const x=-349+90*i+45*row, y=50+76*row, z=368+23*cos(4*i+row);
    p.loft(i%2 ? bark : 0x975a2f,[disc(x,y,83,y>100 ? 43 : 46,8),disc(x,y,z,45,8)],pine,pine);
    p.face(timber,disc(x,y,z+1,24,7));
  }

  // Three flaked stone axes bound to a low rail.
  for (const x of [107,372]) {
    p.block(bark,x,8,148,29,218,32,pine);
    p.box(timber,x,21,148,45,26,125);
  }
  p.box(timber,240,162,148,324,28,29);
  for (const x of [143,235,327]) {
    p.rod(pine,[x-24,13,227],[x+6,234,165],13,6,rope);
    p.loft([iron,steel],[rect(x+25,171,172,52,13),rect(x+9,209,171,81,36),
      rect(x+4,226,169,53,22)],silver,steel);
    p.box(rope,x+3,202,170,19,52,40);
  }
  p.loft(bark,[ring(78,8,332,79,8),ring(78,97,332,66,8)],pine);
  p.face(rope,ring(78,98,332,43,8));
  p.loft(iron,[rect(69,94,332,44,9),rect(80,145,332,32,28)],steel);
  p.rod(timber,[62,127,332],[196,188,355],13,5,pine);
  for (const [x,z] of [[-27,321],[167,364],[194,323],[13,398]]) {
    p.loft(pine,[ring(x,8,z,18,4),ring(x+6,16,z,13,4)],rope);
  }
}

function hoist(part,y,z,length,stone=false) {
  const cable = part('cable',0,y,z,matte,'jib');
  cable.loft(stone ? rope : iron,[rect(0,-length,0,10,10),rect(0,0,0,10,10)]);
  const load = part('load',0,0,0,matte,'jib');
  if (stone) {
    load.box(0xe9d5ad,0,-78,0,140,81,99);
    for (const x of [-46,46]) {
      load.rod(oak,[0,0,0],[x,-41,0],7);
      load.box(bark,x,-79,0,11,86,105);
    }
  } else {
    load.box(orange,0,-13,0,41,33,47);
    load.box(gold,0,-10,0,44,11,49);
    // A bent hook in the plane of the boom.
    const bend = [[-29,0],[-44,0],[-57,-16],[-75,-10],[-76,9],[-60,19]];
    load.loft(silver,bend.map(([y,d],i) => {
      const [a,b]=bend[Math.max(0,i-1)], [c,e]=bend[Math.min(bend.length-1,i+1)];
      const k = (i===5 ? 4 : 8)/Math.hypot(c-a,e-b);
      return ring(0,0,0,k,4).map(([u,,v]) => [u,y-v*(e-b),d+v*(c-a)]);
    }),silver);
  }
}

function woodCrane(p,part,guild) {
  const x=273, z=-74, h=guild ? 575 : 532;
  flagpole(p,part,x,z,guild ? 873 : 787,guild ? 'guild' : 'pennant');
  p.block(oak,x,8,z,118,60,116,timber);
  for (const s of signs) {
    p.rod(bark,[x+s*112,8,z],[x,311,z],21);
    if (guild || s<0) p.rod(timber,[x,8,z+s*128],[x,296,z],19);
  }
  const j = part('jib',x,0,z);
  j.box(bark,0,h,205,44,38,588);
  j.box(pine,0,h-3,475,49,51,36);
  j.rod(timber,[0,h-221,0],[0,h-9,336],23);
  j.rod(rope,[0,h+55,0],[0,h+17,477],7);
  j.box(oak,0,h-213,0,66,37,68);
  j.box(rope,0,h,0,59,56,54);
  hoist(part,h,475,guild ? 205 : 160,true);
}

function classical(p,part) {
  yard(p,0xd8b97e,0x96734d);
  shed(p,cream,bark,304);
  bench(p,oak,pine,cream);
  // Overlapping rows of clay tiles with staggered joints.
  for (const s of signs) for (let i=0; i<3; i++) {
    const y=433-i*38, z=-233+s*61*i;
    const section = x => [[x,y,z],[x,y-32,z+s*64],[x,y-52,z+s*64],[x,y-20,z]];
    const ends = [-420,120].map(section);
    if (s<0) ends.forEach(r => r.reverse());
    p.loft(i%2 ? 0xc87935 : 0xe69544,ends,oak,oak);
    for (let k=0; k<7; k++) {
      const x=-397+73*k+32*(i%2);
      const seam=[[x,y+1,z],[x,y-31,z+s*64],[x+7,y-31,z+s*64],[x+7,y+1,z]];
      p.face(0xa8612b,s>0 ? seam : seam.reverse());
    }
  }
  p.box(0xffbf62,-150,431,-233,550,24,38);
  for (const x of [-380,80]) {
    p.box(timber,x,315,-233,36,34,321);
    p.box(bark,x,370,-233,34,88,35);
  }
  woodCrane(p,part,false);

  // Broad hollow treadwheel with a lighter rim and through axle.
  p.rod(oak,[273,168,-88],[273,168,139],31,8,pine);
  const wheel = part('wheel',273,168,73);
  const rim=[[46,119],[-46,119],[-46,148],[46,148],[46,119]];
  wheel.loft([pine,timber,bark,oak],rim.map(([z,r]) => disc(0,0,z,r,HI?48:12)));
  for (let i=0; i<4; i++) {
    const u=124*cos(i*PI/4), v=124*sin(i*PI/4);
    wheel.rod(bark,[-u,-v,31],[u,v,31],15);
  }
  for (let i=0; i<12; i++) {
    const a=i*PI/6;
    wheel.rod(pine,[142*cos(a),142*sin(a),-46],[142*cos(a),142*sin(a),46],7);
  }

  for (let i=0; i<3; i++) for (let j=0; j<2; j++) {
    const x=-332+j*139+(i%2)*39;
    p.block((i+j)%2 ? 0xb9a688 : 0xd3c3a7,x,8+i*63,207,135,62,179,cream);
  }
  for (const [x,z,n] of [[308,313,2],[125,326,1],[286,-314,3]]) {
    for (let i=0; i<n; i++) {
      const y = 8+i*70;
      p.loft([0xbcaa92,0xeee2c5],[ring(x,y,z,81,10),ring(x,y+61,z,81,10),
        ring(x,y+70,z,74,10)],cream);
    }
    p.face(0xb6a283,ring(x,9+n*70,z,16,HI?28:6));
  }
}

function medieval(p,part) {
  yard(p,0xbfa476,0x91724f);
  shed(p,0xf5ce8b,oak,306);
  bench(p,bark,pine,silver);
  // Steep, open gable with a king post and courses of split shingles.
  for (const z of [-378,-91]) {
    p.box(bark,-150,421,z,27,247,29);
    for (const s of signs) {
      p.rod(timber,[-150,545,z],[-150+s*233,298,z],25);
      p.rod(timber,[-150,303,z],[-150+s*105,426,z],16);
    }
  }
  for (const s of signs) for (let i=0; i<5; i++) {
    const x=-150+s*54*i, y=584-55*i;
    const section = z => [[x,y-20,z],[x+58*s,y-70,z],[x+58*s,y-49,z],[x,y,z]];
    const ends=[-421,-46].map(section);
    if (s<0) ends.forEach(r => r.reverse());
    p.loft(i%2 ? 0x4c707e : 0x608797,ends,navy,navy);
    for (let k=0; k<5; k++) {
      const z=-411+k*73+35*(i%2);
      const joint=[[x,y+2,z],[x,y+2,z+6],[x+58*s,y-47,z+6],[x+58*s,y-47,z]];
      p.face(navy,s>0 ? joint : joint.reverse());
    }
  }
  p.box(timber,-150,578,-233,37,34,390);
  woodCrane(p,part,true);

  // Two prefabricated trusses lying flat on spacers.
  for (const x of [-301,-51]) p.block(oak,x,8,268,42,17,236);
  for (const y of [38,66]) {
    p.rod(timber,[-390,y,372],[35,y,372],19,4,pine);
    p.rod(pine,[-177,y,125],[-177,y,374],17,4,cream);
    for (const s of signs) {
      p.rod(pine,[-177+s*206,y,373],[-177,y,119],20,4,cream);
      p.rod(timber,[-177+s*107,y,248],[-177,y,353],14);
    }
  }
  for (const x of [152,334]) {
    for (const s of signs) {
      p.loft(bark,[rect(x,8,276+s*73,25,28),rect(x,161,276-s*17,25,28)],pine);
    }
    p.box(oak,x,66,276,31,18,118);
  }
  p.box(pine,240,158,276,340,42,47);
  p.box(cream,410,158,276,3,42,47);
  // Framing square and pencil marks across the beam.
  p.box(steel,274,183,276,15,8,94);
  p.box(iron,231,183,299,76,8,12);
  for (let i=0; i<5; i++) p.face(oak,rect(110+20*i,180,265,4,21));
  for (let i=0; i<3; i++) {
    kindly(p,14,() => { for (const x of [205,334]) p.block(i%2 ? 0x958875 : 0xb7a991,x,8+62*i,-310,125,61,141,0xd5ccae); });
  }
}

function industrial(p,part) {
  const brick=0xb46a39, clay=0xd58a50, mortar=0xf2c692;
  yard(p,0x998879,0x73665c);
  shed(p,brick,iron,301);
  bench(p,iron,steel,pine);
  p.block(brick,-380,8,-242,37,293,243);
  for (let i=0; i<6; i++) {
    p.front(mortar,-150,39+43*i,-361,426,5);
    for (let k=0; k<4; k++) p.front(clay,-321+91*k+42*(i%2),45+43*i,-361,84,36);
    p.face(mortar,[[-399,39+i*43,-363],[-399,39+i*43,-121],
      [-399,44+i*43,-121],[-399,44+i*43,-363]]);
  }
  // Two steep glazed faces and shallow metal slopes running back to front.
  for (const x of [-419,-149]) {
    const profile = z => [[x,297,z],[x+270,297,z],[x+270,439,z],[x,317,z]];
    p.loft(0x4e6b78,[-412,-61].map(profile),navy,navy);
    p.face(glass,[[x+271,323,-69],[x+271,323,-404],[x+271,432,-404],[x+271,432,-69]]);
    for (let i=0; i<4; i++) p.box(silver,x+271,376,-404+i*111,9,111,10);
    p.box(steel,x+268,435,-236,24,17,366);
    p.face(steel,[[x+7,303,-60],[x+253,303,-60],[x+253,413,-60]]);
    p.front(gold,x+136,285,-59,270,16);
  }
  // Bevelled brick chimney with a banked fire visible down the flue.
  const stack = [[8,69],[347,62],[371,66],[386,59],[608,46],[612,58],[645,58],[645,39],[598,39]];
  p.loft([0xb46a3a,0xd58a51,iron,0xb46a3a,steel,iron,steel,iron],stack.map(([y,r]) => ring(-321,y,-304,r,8)));
  const light = part('light',0,0,0,glow);
  light.face(orange,ring(-321,600,-304,40,8));
  light.loft(gold,[610,624].map(y => ring(-321,y,-304,60,8)));

  // Steam slewing platform with a banded boiler and twin lattice cheeks.
  p.loft([iron,steel],[ring(248,8,-68,129,8),ring(248,66,-68,129,8),ring(248,86,-68,107,8)],iron);
  const j=part('jib',248,0,-68);
  j.box(iron,0,105,-30,171,41,251);
  j.box(0x2e6966,0,186,-70,142,126,133);
  j.box(glass,0,212,-64,145,51,123);
  j.box(steel,0,258,-70,161,18,156);
  j.loft([iron,orange,iron],[ [261,30],[322,23],[336,25],[365,38] ]
    .map(([y,r]) => ring(0,y,-99,r,6)),steel);
  j.rod(steel,[-88,165,43],[88,165,43],47,8,gold);
  for (const s of signs) {
    j.rod(gold,[71*s,173,55],[21*s,613,469],20);
    j.rod(iron,[59*s,254,-129],[21*s,613,469],7);
  }
  for (let i=0; i<6; i++) {
    const a=71-8*i, b=a-8;
    j.rod(gold,[(i%2 ? a : -a),173+73*i,55+69*i],[i%2 ? -b : b,246+73*i,124+69*i],13);
  }
  j.rod(iron,[-39,613,469],[39,613,469],33,7,gold);
  hoist(part,611,470,275);

  // I-section girders on sleepers and staggered courses of fired bricks.
  for (const z of [152,343]) p.block(timber,-266,8,z,282,28,44);
  for (const [x,y] of [[-353,36],[-265,36],[-177,36],[-309,116],[-221,116]]) {
    for (const h of [y,y+66]) p.box(iron,x,h+7,242,79,14,314);
    p.box(steel,x,y+40,242,14,54,314);
  }
  for (let i=0; i<4; i++) {
    for (let k=0; k<3; k++) {
      p.block((i+k)%2 ? 0xa65c36 : 0xc97f4d,103+101*k+36*(i%2),8+39*i,302,97,37,163,mortar);
    }
  }
}

function modern(p,part) {
  yard(p,0xa8afb1,steel);
  shed(p,0x527796,navy,315);
  bench(p,navy,silver,pine);
  // Corrugated roof with a safety-yellow fascia.
  const edge = z => {
    const y=336+(z+60)*.13;
    const row=[[-420,y-16,z],[120,y-16,z],[120,y,z]];
    for (let i=0; i<9; i++) {
      const x=120-60*i;
      row.push([x-12,y+11,z],[x-29,y+11,z],[x-41,y,z],[x-60,y,z]);
    }
    return row;
  };
  p.loft(0x7095af,[edge(-415),edge(-57)]);
  p.box(gold,-150,332,-58,543,39,19);
  p.box(navy,-150,287,-413,543,39,19);
  for (const x of [-420,120]) {
    p.rod(silver,[x,283,-414],[x,333,-60],14,4,silver);
  }

  // A compact tower crane on a concrete footing.
  p.block(0xa9aba6,272,8,-88,204,57,211,0xc4c6c0);
  for (const s of signs) {
    const x=272+s*48;
    for (const z of [-136,-40]) p.block(gold,x,65,z,21,576,21);
    for (let i=0; i<5; i++) {
      const y=65+115*i, a=i%2 ? -48 : 48;
      p.rod(orange,[x,y,-88+a],[x,y+115,-88-a],12);
      p.rod(gold,[272+a,y,-88+s*48],[272-a,y+115,-88+s*48],12);
    }
  }
  p.block(iron,272,633,-88,142,27,142);
  const j=part('jib',272,0,-88);
  j.box(gold,0,690,191,64,42,664);
  j.box(lemon,0,749,191,19,17,664);
  for (let i=0; i<10; i++) {
    const y=i%2 ? 746 : 706;
    j.rod(orange,[0,y,-140+i*66],[0,1452-y,-74+i*66],12);
  }
  j.box(orange,0,791,0,34,180,36);
  for (const z of [-135,437]) j.rod(iron,[0,870,0],[0,749,z],6);
  j.box(steel,0,638,-103,123,96,72);
  j.box(iron,0,616,-103,126,17,75);
  j.box(gold,0,620,95,96,113,92);
  j.box(glass,0,625,97,100,58,96);
  j.box(iron,0,660,499,74,26,43);
  hoist(part,653,499,311);

  // The orange drum spins about its inclined axis. The lip turns inward.
  const mixer=part('mixer',-273,189,224);
  const drum=HI ? [[-104,56],[-100,66],[-90,79],[-76,92],[-58,103],[-39,109],[-19,109],[32,109],[48,106],[65,99],[82,88],[98,71],[113,71],[113,55],[55,71]]
    : [[-104,56],[-39,109],[-19,109],[32,109],[98,71],[113,71],[113,55],[55,71]];
  mixer.loft(HI ? [orange,orange,orange,orange,orange,iron,gold,orange,orange,orange,orange,lemon,steel,iron] : [orange,iron,gold,orange,lemon,steel,iron],
    drum.map(([z,r]) => disc(0,0,z,r,HI?40:10)),iron,steel);
  for (let i=0; i<3; i++) {
    const a=i*PI*2/3;
    mixer.rod(cream,[108*cos(a),108*sin(a),-16],[108*cos(a),108*sin(a),28],8);
  }
  mixer.kinds=[[0,mixer.positions.length/3,9]];   // 内側も含めて鋼板の肌
  for (const s of signs) {
    const x=-273+s*116;
    p.rod(navy,[x,37,163],[x,197,224],16);
    p.rod(iron,[x,8,330],[x,197,224],16);
    p.rod(iron,[x-13,44,163],[x+13,44,163],38,8,silver);
  }
  p.rod(steel,[-407,189,224],[-139,189,224],16,6,iron);
  for (const y of [8,69]) {
    for (const x of [112,231,350]) p.block(timber,x,y,290,33,42,198);
    for (let i=0; i<4; i++) p.block(pine,231,y+42,209+i*54,290,19,44);
  }
}

function future(p,part) {
  yard(p,0x516878,navy);
  bench(p,teal,white,gold);
  // A continuous folded shell with a recessed graphite lining.
  const arch = (z,inset) => {
    const a=423-inset, b=122-inset, h=399-inset;
    return [[-a,8,z],[-a,306,z],[-329,h,z],[28,h,z],[b,306,z],[b,8,z]];
  };
  const shell = z => [...arch(z,0),...arch(z,49).reverse()];
  const front=shell(-67), back=shell(-414);
  p.loft(white,[front,back]);
  for (let i=0; i<5; i++) {
    const j=11-i;
    p.face(i%2 ? silver : white,[front[i],front[j],front[j-1],front[i+1]]);
    p.face(navy,[back[i],back[i+1],back[j-1],back[j]]);
  }
  p.face(navy,arch(-397,42).reverse());
  p.face(teal,arch(-413,42));
  const light=part('light',0,0,0,glow);
  const stripe=arch(-68,0), top=arch(-108,0);
  for (let i=0; i<5; i++) {
    const j=i+1;
    const outer = ([x,y,z]) => [x+(x<-150 ? -2 : 2),y+2,z];
    light.face(gold,[outer(stripe[i]),outer(stripe[j]),outer(top[j]),outer(top[i])]);
  }
  for (const x of [-258,-45]) {
    p.block(silver,x,399,-257,179,10,225);
    for (let i=0; i<4; i++) p.face(navy,rect(x,410,-318+i*42,131,21));
  }
  for (const x of [-301,1]) p.block(teal,x,8,-361,45,302,58);
  p.front(steel,-150,77,-395,212,198);
  p.front(orange,-150,218,-394,176,24);

  // A cantilevered overhead rail with an assembly head.
  p.block(steel,315,8,-25,172,68,206,silver);
  for (const z of [-87,37]) {
    p.loft(white,[rect(315,76,z,82,54),rect(315,377,z,47,49),
      rect(251,557,z,54,49)],white);
    p.loft(teal,[rect(315,87,z,86,58),rect(315,135,z,83,57)]);
  }
  p.box(navy,100,550,-25,485,61,109);
  p.box(silver,100,585,-25,506,26,132);
  light.front(gold,101,542,31,454,16);
  p.face(navy,rect(100,599,-25,476,35));
  for (let i=0; i<6; i++) {
    const x=-123+i*34;
    p.face(gold,[[x,600,-9],[x+17,600,-9],[x+34,600,-41],[x+17,600,-41]]);
  }
  p.box(teal,43,522,-25,101,87,118);
  p.loft([steel,orange],[ring(43,409,-25,23,6),ring(43,444,-25,46,6),
    ring(43,482,-25,46,6)],null,lemon);

  // Stock waiting for the two magnetic loading pads.
  for (const x of [207,345]) {
    for (let i=0; i<(x===207 ? 2 : 3); i++) {
      const y=8+i*75;
      p.loft([navy,teal,silver],[rect(x,y,-288,112,155),rect(x,y+9,-288,129,177),
        rect(x,y+66,-288,129,177),rect(x,y+75,-288,112,155)],white);
      p.front(cream,x,y+31,-198,66,15);
      p.face(orange,rect(x,y+76,-288,31,149));
    }
  }
  for (const x of [-96,53]) {
    p.face(silver,rect(x,9,270,9,277));
    for (let i=0; i<5; i++) p.face(gold,rect(x,10,150+57*i,17,26));
  }
  const cargo=part('cargo');
  for (const x of [-270,227]) {
    p.loft([navy,silver],[rect(x,8,273,257,232),rect(x,23,273,257,232),
      rect(x,30,273,225,198)],teal);
    light.face(lemon,rect(x,31,273,203,176));
    const y=x>0 ? 44 : 0;
    const crate=[[0,161],[16,197],[101,197],[119,163]];
    cargo.loft([silver,white,silver],crate.map(([h,w]) => rect(x,y+h,273,w,w-26)),navy,navy);
    for (const s of signs) cargo.box(s<0 ? orange : gold,x+58*s,y+60,273,22,125,176);
    cargo.front(navy,x,y+44,360,62,37);
    cargo.front(lemon,x,y+54,361,36,16);
    cargo.box(teal,x,y+120,273,72,5,80);
  }

  // Twin ducted fans and a pair of pincer jaws.
  const d=part('drone');
  if (HI) {
    const S=dense([[-46,14],[-42,35],[-17,65],[14,64],[36,44],[47,24],[51,3]],5)[0];
    d.loft(S.slice(1).map(([y],k) => { const m=(y+S[k][0])/2; return m<-17?navy:m<14?gold:m<44?white:orange; }),S.map(([y,r]) => ring(0,y,0,r,40)),orange,steel);
  } else {
  d.loft([navy,gold,white],[[-42,35],[-17,65],[14,64],[41,39]]
    .map(([y,r]) => ring(0,y,0,r,8)),white,steel);
  d.face(orange,ring(0,42,0,27,8));
  }
  d.box(glass,0,0,55,65,24,18);
  d.front(lemon,0,-5,65,39,10);
  for (const s of signs) {
    const x=s*97;
    d.box(steel,s*53,4,0,45,17,32);
    d.loft([teal,white,navy],[[0,52],[25,52],[25,37],[0,37]]
      .map(([y,r]) => ring(x,y,0,r,8)),glass,steel);
    if (HI) {   // 三枚のねじれた羽根と、丸い軸
      const M=6, N=6;
      for (let i=0; i<3; i++) {
        const a=i*2*PI/3+.4;
        d.loft(gold,Array.from({length:N+1},(_,k) => { const t=k/N, r=5+30*t, c=5+4*sin(t*PI*.8), w=.75-.4*t; return Array.from({length:M*2},(_,j) => { const e=-j/M*PI, u=c*cos(e), v=1.3*sin(e), h=u*cos(w)-v*sin(w); return [x+r*cos(a)-h*sin(a),14+u*sin(w)+v*cos(w),r*sin(a)+h*cos(a)]; }); }),gold,gold);
      }
      d.loft([steel,steel,silver,silver],[[2,8],[14,8],[19,6.5],[22,3.5],[23,.6]].map(([y,r]) => ring(x,y,0,r,20)),silver);
    } else d.box(gold,x,14,0,64,7,16);
    d.rod(orange,[s*26,-29,0],[s*43,-64,0],HI?8:12,HI?16:4,orange);
    d.rod(silver,[s*43,-64,0],[s*19,-90,0],HI?6.5:9,HI?16:4,silver);
  }
}
