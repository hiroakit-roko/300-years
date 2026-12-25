// Dimensions in thousandths of a tile. Entrances and walking figures face +Z.
import * as THREE from 'three';
import { crafted, creaseSteps, HI as FULL, gather, flameify } from './detail.js';
import { fineLoft, kindAttr, dress, tint } from './refine.js';
import { curveSteps } from './curve.js';
import { rest } from './replay.js';
import { softMaterial } from './storm.js';
import { shade as tone } from './fine.js';
import { crewBody, crewLeg, crewArm, boulder, thatch } from './relics.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

export const SITES = {
  site_primitive:  {name:'竪穴住居の建設現場'},
  site_classical: {name:'石造建築の建設現場'},
  site_medieval:  {name:'木骨造りの建設現場'},
  site_industrial:{name:'煉瓦造りの建設現場'},
  site_modern:    {name:'鉄骨造りの建設現場'},
  site_future:    {name:'自動建設現場'},
};

export const BUILDERS = {
  builder_primitive:  {name:'原始の建て手'},
  builder_classical: {name:'石工'},
  builder_medieval:  {name:'大工'},
  builder_industrial:{name:'煉瓦職人'},
  builder_modern:    {name:'建設作業員'},
  builder_future:    {name:'建設技師'},
};

const cache = new Map(), wips = new Map();   // wips：作りかけ（replay.js）
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const ink = 0x252635, navy = 0x233e64, gold = 0xffbc36, orange = 0xff6b19;
const cream = 0xffedbd, white = 0xf4fbfa, red = 0xd84935, blue = 0x367ba5;
const teal = 0x0da69d, mint = 0x61fff2, glass = 0x245575, sky = 0x98eaff;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, side:THREE.DoubleSide}));
const glow = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
const translucent = new THREE.MeshBasicMaterial({
  vertexColors:true, side:THREE.DoubleSide, transparent:true, depthWrite:false, toneMapped:false,
});

const mist = FULL ? softMaterial(false,1.2) : null;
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
  art = true;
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
    if (HI && n<12) n=12;   // 丸い棒はすべて丸く
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const v = new THREE.Vector3();
    this.loft(c,[a,b].map(([x,y,z]) => ring(0,0,0,r,n).map(([u,,w]) => {
      v.set(u,0,w).applyQuaternion(rot);
      return [x+v.x,y+v.y,z+v.z];
    })),cap,cap);
  }

  append(p,x,y,z,tilt=0) {
    const a=cos(tilt), b=sin(tilt);
    for (let i=0; i<p.positions.length; i+=3) {
      const v=p.positions[i+1], w=p.positions[i+2];
      this.positions.push(x+p.positions[i],y+a*v-b*w,z+b*v+a*w);
    }
    this.colors.push(...p.colors);
  }

  geometry() { const it = this.steps(); for (;;) { const r = it.next(); if (r.done) return r.value; } }
  *steps() {   // 途中で何度か手を離す（replay.js）
    if (this.gray) dress(this,this.gray);
    if (!FULL && !this.poses && !this.posed) gather(this,5);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    yield* creaseSteps(g,44,false);
    if (FULL && !this.poses && !this.posed) yield* curveSteps(g,36);
    if (this.poses) {
      const targets = this.poses.map(p => { p.posed = true; return p.geometry(); });
      g.morphAttributes.position = targets.map(t => t.attributes.position);
      g.morphAttributes.normal = targets.map(t => t.attributes.normal);
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function fraction(p,a,b) {
  return Math.max(0,Math.min(1,(p-a)/(b-a)));
}

// 木・わら・皮・縄を、色の近さで見分けて質感を決める（茶色がすべて土壁のひび割れになるのを防ぐ）。個別に決めた面はそのまま
const EARTHY=[[1,oak,bark,timber,pine,0xc69356],[4,0xeab950,0xdba037,0xf4c972],[13,rope],[7,0xcd8050,0xd9a369,0xe9ba78],[10,0xd0ab74,0xb58a54,0x9e7851],[14,0xd2b692,0xffe6b4,0xe5c692,0xf0d4a3,0xf9e2b8,0xe2c29c,0xaa855e,0xc68d55]].flatMap(([k,...cs]) => cs.map(c => [k,new THREE.Color().setHex(c).toArray()]));
function earthy(p,name,key) {
  const n=p.positions.length/3, C=p.colors, out=[], seen=new Map(), roof=name.startsWith('thatch');
  for (let i=0; i<n; i+=3) {
    const c=[C[i*3],C[i*3+1],C[i*3+2]], id=c.join(), l=Math.hypot(...c); let best=.1, kind=roof ? 4 : seen.get(id) || 0;   // 同じ色の答えは覚えておく
    if (!roof && !seen.has(id)) for (const [k,q] of EARTHY) { if (k===14 && key!=='site_classical' || k===7 && key!=='site_primitive') continue; const m=Math.hypot(...q), r=l/m; if (r<.6 || r>1.5) continue; const e=Math.hypot(...c.map((v,j) => v/l-q[j]/m))+.03*Math.abs(Math.log(r)); if (e<best) { best=e; kind=k; } }
    seen.set(id,kind);
    if (!kind) continue;
    const q=out.at(-1); if (q && q[1]===i && q[2]===kind) q[1]=i+3; else out.push([i,i+3,kind]);
  }
  if (out.length) p.kinds=[...out,...(p.kinds || [])];
}

// Cache only the joint descriptions and buffers. Children inherit the growth
// of their parent, so a working hoist can be assembled along with its tower.
function model(key,build,height) {
  if (!cache.has(key)) {
    let w = wips.get(key);
    if (!w) wips.set(key,w = {joints:[]});
    const {joints} = w;
    function part(name,options={}) {
      const shape = new Part();
      if (key==='site_modern') shape.gray = 11;       // 仮設小屋や基礎はコンクリートと鉄板
      if (key==='site_future') shape.gray = 9;
      joints.push({name,shape,...options});
      return shape;
    }
    w.build ||= build(part) || [].values();
    while (!w.build.next().done) rest();
    if (!w.dyed) { w.dyed = true;
    if (/^site_(industrial|modern|future)$/.test(key)) for (const {shape,name} of joints) if (!name.startsWith('worker')) tint(shape,[[9,iron,steel,silver,gold,orange,0xffb51a,navy,blue,ink,0xdc8044,0x306459,0x658070,0x57748a,0x718da0],[11,0xcac9c2,0x716c6c,0xb6a798],[3,0xb8543a]]);
    if (HI && key.startsWith('site_')) for (const {shape,name} of joints) if (!name.startsWith('worker')) earthy(shape,name,key);
    }
    for (const j of joints) while (!j.geometry) { rest(); j.steps ||= j.shape.steps(); const r = j.steps.next(); if (r.done) j.geometry = r.value; }
    cache.set(key,joints.map(({shape,steps,...joint}) => joint)); wips.delete(key);
  }
  const group = new THREE.Group(), root = new THREE.Group(), rig = {root};
  root.scale.setScalar(.001);
  group.add(root);
  const updates = [];
  for (const joint of cache.get(key)) {
    const {name,geometry,parent='root',x=0,y=0,z=0,turn=0,material=matte,from,move} = joint;
    const mesh = new THREE.Mesh(geometry,material===matte ? material : material===mist ? softMaterial(false,1.2) : material.clone());
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = material===matte;
    mesh.position.set(x,y,z);
    mesh.rotation.y = turn;
    if (name==='flames') flameify(mesh);
    rig[parent].add(mesh);
    rig[name] = mesh;
    if (from!=null || move) updates.push({mesh,joint});
  }
  function animate(t,p) {
    for (let i=0; i<updates.length; i++) {
      const {mesh,joint} = updates[i];
      const {from,to,base=0,move} = joint;
      if (from!=null) {
        const k = fraction(p,from,to);
        mesh.visible = k>0;
        mesh.scale.y = k;
        mesh.position.y = k>0 ? base*(1-k) : 0;
      }
      if (move) move(mesh,t,p);
    }
  }
  group.userData.animate = animate;
  if (height) group.userData.height = height*.001;
  animate(0,height ? 0 : false);
  return group;
}

const sites = {
  site_primitive:[primitive,650], site_classical:[classical,680],
  site_medieval:[medieval,750], site_industrial:[industrial,700],
  site_modern:[modern,880], site_future:[future,730],
};

export function createSite(id) {
  const key = Object.hasOwn(SITES,id) ? id : 'site_primitive';
  const [build,height] = sites[key];
  return model(key,build,height);
}

export function createBuilder(id) {
  const key = Object.hasOwn(BUILDERS,id) ? id : 'builder_primitive';
  return model(key,part => builder(part,Object.keys(BUILDERS).indexOf(key)));
}

// The same costumes are used for the work crews and the travelling builders.
const shirts = [0xb37038,cream,0x288e8a,blue,orange,white];
const skin = [0xd78456,0x995033,0xffba81,0xd78456,0x995033,iron];

const fists = [oak,0x231a18,0x6b3f22,0x231a18,0x2b1d18,ink];
function coat(p,era) {
  if (HI) return crewBody(p,era,shirts[era],era===5 ? white : skin[era],fists[era],era===0 ? 0x8a4f26 : era===5 ? white : navy);
  const long = era<2, hair = era===0 ? oak : ink;
  p.loft(shirts[era],[rect(0,long ? -13 : -2,0,long ? 52 : 45,36),rect(0,43,0,42,31)],shirts[era]);
  p.box(era===5 ? teal : oak,0,5,0,47,6,37);
  p.block(era===5 ? white : skin[era],0,43,1,46,37,43);
  if (era===5) {
    p.box(teal,0,62,21,48,24,10);
    p.front(mint,-7,66,27,25,4);
    p.front(teal,0,22,17,22,8);
    p.block(silver,0,80,1,48,6,46);
  } else {
    for (const s of signs) p.front(ink,10*s,57,23,5,7);
    p.block(hair,0,59,-15,48,21,15);
    if (era<2) {
      p.block(hair,0,78,0,50,10,46);
      p.face(era ? red : rope,[[-21,37,17],[-21,46,17],[21,16,19],[21,7,19]]);
      if (era) p.box(gold,0,76,0,50,5,48);
      else p.box(oak,-19,73,12,14,22,22);
    } else {
      const hat = [red,iron,gold][era-2];
      p.box(hat,0,78,6,54,5,55);
      p.loft(hat,[rect(0,80,0,54,48),rect(0,92,era===3 ? -6 : 0,41,38)],hat);
      if (era===2) p.front(bark,0,-3,19,34,38);
      if (era===4) {
        for (const s of signs) p.front(rope,13*s,9,18,6,34);
        p.box(0xeaff80,0,16,0,47,7,36);
        p.box(gold,0,92,0,9,6,39);
      }
    }
  }
}

function leg(p,era,x) {
  if (HI) return crewLeg(p,x,era===0 ? skin[0] : era===5 ? white : navy,era===5 ? silver : 0x3a2418,era===0);
  p.box(era===0 ? skin[0] : era===5 ? white : navy,x,-20,0,17,40,19);
  p.box(era===0 ? skin[0] : ink,x,-41,3,19,12,26);
}

function sleeve(p,era,x=0) {
  if (HI) return crewArm(p,x ? x+3 : -3,x ? 37 : 0,era===0 ? skin[0] : shirts[era],era===5 ? 0xc2d1db : skin[era],x ? -1 : 1,era===0);
  p.box(era===0 ? skin[0] : shirts[era],x,-12,0,15,32,20);
  p.box(skin[era],x,-32,1,15,15,16);
}

function hammer(p,era) {
  p.rod(era<4 ? timber : steel,[0,-39,-9],[0,-32,37],5);
  p.box(era===2 ? bark : iron,0,-32,35,17,29,15);
}

function builder(part,era) {
  const body = part('body',{y:47,move(m,t,walking) {
    m.position.y = 47+(walking ? 3*sin(10*t)**2 : 0);
    m.rotation.y = walking ? .09*sin(10*t) : .12*sin(2*t);
  }});
  coat(body,era);
  for (const s of signs) {
    leg(part('leg'+s,{x:s*11,y:47,move(m,t,walking) {
      const angle = walking ? s*.57*sin(10*t) : 0;
      m.rotation.x = angle;
      m.position.y = Math.max(47,47*cos(angle)+(angle>0 ? 16 : -10)*sin(angle));
    }}),era,0);
    const arm = part('arm'+s,{parent:'body',x:s*29,y:37,move(m,t,walking) {
      const stride = sin(10*t);
      if (s<0 && era<=3) m.rotation.x = -(era===1 ? .97 : 1.62)+.12*stride;
      else if (walking) m.rotation.x = -s*(era===3 || era===4 ? .26 : .52)*stride;
      else if (era===4) m.rotation.x = s<0 ? -2.4+.54*sin(5*t) : -.12;
      else if (era===3) m.rotation.x = s>0 ? -.35+.21*sin(5*t) : -.12;
      else m.rotation.x = s>0 ? -1.55+.74*sin(t*5) : -.12;
    }});
    sleeve(arm,era);
    if (s>0 && era===2) hammer(arm,era);
    if (s>0 && (era===3 || era===4)) {
      const kit = part('toolbox',{parent:'arm1',y:-34,move(m,t,walking) {
        m.rotation.x = -m.parent.rotation.x;
        m.position.y = -34+(walking ? 2*sin(t*10) : 0);
      }});
      kit.box(iron,7,-6,0,7,14,26);
      kit.box(red,8,-22,0,26,24,48);
      kit.box(ink,8,-14,0,28,6,50);
      kit.front(silver,8,-22,25,8,9);
    }
  }
  if (era<4) {
    const load = part('cargo',{parent:'body',move(m,t,walking) {
      m.position.y = walking ? 2*sin(10*t) : 0;
      m.rotation.x = .04*cos(10*t);
    }});
    if (era===0) {
      for (const [x,y,z] of [[-34,48,4],[-50,48,-7],[-42,61,0]]) {
        load.rod(bark,[x,y,z-62],[x,y,z+60],9,5,pine);
      }
      for (const z of [-30,26]) load.rod(rope,[-42,53,z],[-42,53,z+6],21,5);
    } else if (era===1) {
      load.loft([timber,rope],[rect(0,-5,39,50,30),rect(0,17,39,68,41),rect(0,23,39,69,42)],bark,oak);
      for (const s of signs) load.block(s<0 ? red : 0xb44828,s*15,23,39,27,13,33);
    } else if (era===2) {
      load.box(pine,-37,48,0,25,14,155);
    } else {
      load.box(steel,-39,54,0,7,20,121);
      for (const s of signs) load.box(iron,-39,54+s*10,0,24,6,123);
    }
  } else if (era===5) {
    const bot = part('scout',{parent:'body',x:-56,z:-6,move(m,t) {
      m.position.y = 87+8*sin(4*t);
      m.rotation.y = .5*cos(t*2);
    }});
    bot.box(teal,0,0,0,25,14,23);
    for (const s of signs) bot.box(white,s*17,3,0,12,7,28);
    bot.front(mint,0,-2,12,14,5);
  }
}

// Bake three poses into one draw call per worker. Blend through the
// middle pose to follow the arc of the tool without sliding the feet.
function worker(part,era,x,z,turn,phase,saw=false) {
  const body = part('worker'+phase,{x,z,turn,from:.05,to:.085,move(m,t) {
    const k=sin(5*t+phase);
    m.morphTargetInfluences[0] = Math.max(0,-k);
    m.morphTargetInfluences[1] = Math.max(0,k);
  }});
  const legs=new Part(), hand=new Part();
  for (const s of signs) leg(legs,era,s*11);
  sleeve(hand,era);
  if (saw) {
    hand.box(bark,0,-33,1,10,17,16);
    hand.box(silver,0,-76,0,4,82,17);
  } else hammer(hand,era);
  function pose(p,k) {
    const chest=new Part();
    coat(chest,era);
    sleeve(chest,era,-29);
    chest.append(hand,29,37,saw ? 17*k : 0,saw ? -1.59-.11*k : -1.45+.75*k);
    p.append(legs,0,53,0);
    p.append(chest,0,53,0,.18+.17*k);
    return p;
  }
  pose(body,0);
  body.poses = [pose(new Part(),-1),pose(new Part(),1)];
}

function yard(p,c,edge) {
  const outline = [[-405,444],[383,444],[449,380],[449,-390],[384,-448],[-372,-448],[-448,-370],[-448,373]];
  p.loft(edge,[0,6].map(y => outline.map(([x,z]) => [x,y,z])),c);
}

function rock(p,x,y,z,r,c) {
  if (HI) return boulder(p,c,x,y+r*.42,z,r*1.12,r*.74);
  p.loft(c,[ring(x,y,z,r,5),ring(x+3,y+r*.95,z,r*.69,5,.8)],c);
}

function* primitive(part) {
  const g = part('clearing'), straw = 0xeab950, hide = 0xcd8050;
  yard(g,0xb58a54,0x805431);
  const circle = (y,r) => ring(0,y,-80,r,10,-.5);
  g.face(0x95623e,circle(7,317));
  const stones = [0x72675f,0xafa08a,0x8a8178,0xd0b392];
  for (const [i,[x,y,z]] of ring(0,6,-80,314,27,0).entries()) {
    if (i%6===0) yield;
    if (i>1 && i<26) rock(g,x,y,z,24+6*sin(i*7),stones[i%4]);
  }
  // Tied poles, folded hides and sheaves near the entrance.
  yield;
  for (let i=0; i<5; i++) {
    const x = -419+i%3*29, y = i<3 ? 21 : 46;
    g.rod(i%2 ? timber : bark,[x,y,-174],[x+4,y,172+15*sin(i*2)],16,5,pine);
  }
  yield;
  for (const z of [-99,94]) g.box(rope,-390,31,z,94,53,10);
  yield;
  for (let i=0; i<3; i++) {
    g.block([oak,hide,0xe39f60][i],-331+6*i,6+i*12,357,148-i*10,12,104);
    const x = 259+i*49, z = 335+22*sin(i*3.8);
    g.loft([straw,bark,0xdba037],[[-86,34],[-9,22],[3,22],[81,36]].map(([d,r]) =>
      ring(0,0,0,r,6).map(([u,,v]) => [x+u,38-v,z+d])),rope,straw);
  }
  // The blade is wedged in a chopping block.
  g.loft(bark,[ring(-206,6,266,55,8),ring(-206,73,266,44,8)],pine);
  g.rod(timber,[-221,89,266],[-160,151,266],8,5,pine);
  g.loft(iron,[rect(-213,71,266,41,10),rect(-219,108,266,28,21)],steel);
  const fx=81, fz=352;
  g.face(ink,ring(fx,7,fz,63,9));
  yield;
  ring(fx,6,fz,59,9).forEach(([x,y,z],i) => rock(g,x,y,z,19,stones[i%4]));
  yield;
  for (const s of signs) g.rod(oak,[fx-41,22,fz+29*s],[fx+41,22,fz-29*s],12,5,pine);
  const fire = part('flames',{x:fx,y:24,z:fz,material:glow,move(m,t) {
    m.scale.y = .91+.21*sin(12*t)+.14*cos(19*t);
    m.rotation.y = t;
  }});
  yield;
  for (const s of [-1,0,1]) fire.loft(s ? orange : gold,
    [ring(s*21,0,0,20,5),ring(s*15,30,0,15,5),ring(s*26+5,s ? 56 : 83,3,2,5)]);

  const floor = part('packed earth',{from:.15,to:.45,base:7});
  floor.loft(0x795036,[circle(7,291),circle(51,280)],0xdfac68);
  const frame = part('lashed poles',{from:.45,to:.76,base:51});
  const foot = circle(51,260), top = circle(337,226), peak = circle(602,36);
  yield;
  for (let i=0; i<10; i++) {
    const [x,,z] = foot[i], [u,,v] = top[i];
    floor.loft(0xc69356,[ring(x,51,z,29,6),ring(x,58,z,24,6)],oak);
    frame.loft([bark,rope,bark],[ring(x,51,z,15,5),ring(u,315,v,14,5),
      ring(u,348,v,17,5),ring(u,368,v,13,5)],pine);
    frame.rod(timber,top[i],top[(i+1)%10],15,5);
  }
  // Roll the hides up from their lower edges, working round to the door.
  const order = [5,4,6,3,7,2,8,1,9];
  const hides = part('hides',{parent:'lashed poles',move(m,t,p) {
    const count = fraction(p,.58,.81)*order.length;
    const weights = m.morphTargetInfluences;
    for (let i=0; i<weights.length; i++) weights[i] = Math.max(0,1-Math.abs(count-i-1));
    m.visible = count>0;
    m.scale.y = count>0 ? 1 : 0;
  }});
  const bottom=circle(52,252), edgeTop=circle(314,221), hem=circle(102,248), mid=circle(233,240);
  function cover(wall,count) {
    for (let n=0; n<order.length; n++) {
      const i=order[n], k=(i+1)%10;
      const start=wall.positions.length;
      wall.face([hide,0xd9a369,0xe9ba78][i%3],[bottom[i],bottom[k],edgeTop[k],edgeTop[i]]);
      wall.face(bark,[bottom[i],bottom[k],hem[k],hem[i]]);
      wall.face(0xb45634,[mid[i],mid[k],[(mid[i][0]+mid[k][0])*.53,149,(mid[i][2]+mid[k][2])*.53+5]]);
      if (n>=count) {
        for (let j=start+1; j<wall.positions.length; j+=3) wall.positions[j]=49;
      }
    }
    return wall;
  }
  cover(hides,0);
  hides.poses=order.map((_,i) => cover(new Part(),i+1));
  frame.front(0x4e3024,0,51,126,128,254);
  frame.rod(rope,[-68,292,132],[68,292,132],9);
  const poles = part('rafters',{from:.74,to:.88,base:337});
  yield;
  for (let i=0; i<10; i++) {
    const [x,,z]=peak[i];
    poles.rod(timber,top[i],[x*.5,642,(z+80)*.5-80],13,5,pine);
  }
  poles.loft(rope,[circle(589,56),circle(610,46)]);
  frame.rod(bark,[0,51,-80],[0,337,-80],15,6,pine);
  poles.rod(bark,[0,337,-80],[0,650,-80],15,6,pine);
  yield;
  for (let j=0; j<3; j++) {
    const roof = part('thatch '+j,{from:.8+j/15,to:.8+(j+1)/15,base:301+j*93});
    const y=301+j*93, r=311-j*94;
    const edge = ring(0,y,-80,r,20), lip = ring(0,y+22,-80,r+2,20);
    const ridge = ring(0,y+119,-80,r-94,20);
    edge.forEach((v,i) => { v[1] += 7*sin(i*4); });
    if (HI) { roof.loft(0x8a5626,[ring(0,y+6,-80,r-6,20),ring(0,y+113,-80,(j<2?r-129:r-95)-3,20)]); thatch(roof,0,-80,y+4,r,y+124,j<2?r-129:r-95,j); continue; }
    for (let i=0; i<20; i++) {
      const k=(i+1)%20;
      roof.face(0x9d5c27,[edge[i],edge[k],lip[k],lip[i]]);
      roof.face([0xd49133,straw,0xf4c972,0xe6a947][(i+3*j)%4],[lip[i],lip[k],ridge[k],ridge[i]]);
    }
  }
  yield;
  worker(part,0,-324,219,.99,0);
  yield;
  worker(part,0,210,232,.54,2);
}

// A winch pays out line from a fixed point. Only the line stretches.
function hoist(part,parent,x,y,z,range,speed,load) {
  const lift = part('hoist',{parent,x,y,z,move(m,t) {
    m.morphTargetInfluences[0] = .5+.5*sin(t*speed);
    m.rotation.y = .13*sin(t*speed*2);
  }});
  const hook = new Part();
  hook.box(iron,0,0,0,24,24,21);
  hook.rod(steel,[0,-9,0],[0,-33,0],6);
  hook.rod(steel,[0,-32,0],[14,-24,0],6);
  for (const s of signs) hook.rod(rope,[0,-30,0],[s*57,-77,0],4);
  load(hook);
  function length(p,d) {
    p.box(ink,0,-d/2,0,6,d,6);
    p.append(hook,0,-d,0);
    return p;
  }
  length(lift,range*.38);
  lift.poses = [length(new Part(),range)];
}

function* classical(part) {
  const g = part('survey'), stone = 0xd2b692, chalk = 0xffe6b4, terra = 0xcc4c29;
  yard(g,0xd0ab74,0x9e7851);
  const stakes = rect(-44,61,-107,597,552);
  stakes.forEach(([x,,z],i) => {
    g.block(bark,x,6,z,15,74,15,pine);
    g.rod(rope,stakes[i],stakes[(i+1)%4],3);
  });
  // Roller beds and runners beneath the two sledges.
  yield;
  for (const s of signs) {
    const x=s*283;
    for (let i=0; i<4; i++) g.rod(bark,[x-121,21,231+54*i],[x+121,21,231+54*i],16,6,pine);
    for (const u of signs) g.block(timber,x+74*u,35,310,21,18,201);
    g.block(pine,x,52,310,204,13,166);
    if (s<0) {
      for (const u of signs) g.block(stone,x+u*48,65,310,92,66,142,chalk);
    } else {
      if (HI) bricks(g,x,65,310,6,5,2,30,14,72);
      else for (let j=0; j<3; j++) for (let i=0; i<3; i++) {
        g.block([0xb35a35,0xe38a50,0xc5633b][(i+j)%3],x+60*(i-1),65+j*25,284,57,23,88);
      }
      if (!HI) for (let i=0; i<6; i++) g.block(i%2 ? terra : 0xe97540,x-75+i*30,65,366,25,47,46);
    }
  }
  const floor = part('stylobate',{from:.15,to:.45,base:6});
  floor.block(0xaa855e,-44,6,-110,558,47,494,stone);
  floor.block(stone,-44,53,-110,529,51,463,chalk);
  yield;
  for (let i=0; i<4; i++) floor.block(stone,-44,6,242-32*i,224,22+24*i,34,chalk);
  yield;
  for (let i=0; i<6; i++) floor.face(stone,rect(-44,105,-287+i*68,525,4));
  floor.loft(0xb68b51,[rect(325,6,-218,235,156),rect(235,103,-218,55,114)],0xddad68);
  const rig = part('shear legs',{from:.22,to:.47});
  yield;
  for (const s of signs) {
    rig.rod(bark,[337+s*93,6,-10],[326-s*16,539,22],16,6,pine);
    rig.rod(rope,[326,505,22],[412,29,-348*s],4);
  }
  rig.box(rope,326,497,22,59,32,40);
  rig.rod(timber,[326,508,0],[326,508,110],17,5,pine);
  rig.rod(oak,[304,488,85],[348,488,85],24,7,timber);
  yield;
  hoist(part,'shear legs',326,483,85,274,1.8,h => h.box(stone,0,-100,0,134,54,79));

  // Short drums and recessed joints keep each course legible at a distance.
  yield;
  for (let j=0; j<4; j++) {
    const y=104+j*90;
    const wall = part('course '+j,{from:.45+j*.0825,to:.45+(j+1)*.0825,base:y});
    for (const x of [-257,-115,27,169]) for (const z of [-296,76]) {
      if (!j) wall.block(0xe5c692,x,y,z,80,24,80,chalk);
      const bottom=y+(j ? 0 : 24), radius=36-j*1.6;
      wall.loft(j%2 ? 0xf0d4a3 : 0xf9e2b8,[ring(x,bottom,z,radius,8),ring(x,y+90,z,radius-1,8)],chalk);
      if (j===3) wall.block(chalk,x,y+67,z,81,23,81,stone);
    }
    for (let i=0; i<4; i++) wall.block((i+j)%2 ? stone : 0xe2c29c,-194+i*100,y,-208,99,89,63,chalk);
    for (const x of [-218,130]) wall.block(stone,x,y,-91,49,89,177,chalk);
  }
  const lintel = part('pediment',{from:.78,to:.82,base:464});
  lintel.block(stone,-44,464,-110,531,60,465,chalk);
  lintel.block(chalk,-44,516,-110,560,22,482);
  yield;
  for (let i=0; i<13; i++) lintel.front(i%2 ? blue : 0x98502f,-284+i*40,476,124,19,30);
  yield;
  for (const z of [130,-350]) {
    lintel.face(chalk,[[-317,538,z],[230,538,z],[-44,665,z]]);
    lintel.face(0xc68d55,[[-260,549,z+1],[172,549,z+1],[-44,642,z+1]]);
  }
  pitchedRoof(part,-44,-110,538,680,288,506,[terra,0xe96935,0xbc4126],true);
  yield;
  worker(part,1,-132,359,-1.52,0);
  yield;
  worker(part,1,157,226,.97,2);
}

// Lay overlapping strips from the eaves up to the ridge. Rounded tile ribs
// run down the slope, while the shingle joints alternate from row to row.
function pitchedRoof(part,x,z,y,peak,w,d,colors,tile=false) {
  const h=peak-y-14;
  for (let j=0; j<3; j++) {
    const roof=part('roof '+j,{from:.8+j/15,to:.8+(j+1)/15,base:y+j*h/3-10});
    for (const s of signs) {
      const point = (u,v,dy=0) => [x+s*w*(1-u/3),y+h*u/3+dy,z+v];
      const section = v => [point(j,v,-11),point(j,v,6),point(j+1.04,v),point(j+1.04,v,-11)];
      roof.loft(colors[j],[section(-d/2),section(d/2)],colors[j],colors[j]);
      if (HI) {   // 一枚ずつ重ねた瓦（丸瓦）と割り板
        const from=roof.positions.length/3, R=tile ? 3 : 4, n=Math.round(d/(tile ? 27 : 36)), K=tile ? 5 : 1, put=(c,q) => roof.face(c,s>0 ? q : q.reverse());
        for (let r=0; r<R; r++) for (let i=-1; i<n; i++) {
          const u=j+r/R, t=Math.min(3.02,u+1.22/R), o=tile ? 0 : (r%2)*.5, a=Math.max(-d/2,-d/2+(i+o+.02)*d/n), b=Math.min(d/2,-d/2+(i+o+.98)*d/n);
          if (b-a<6) continue;
          const c=tone(colors[(j+(i*7+r*3)%5%2)%3],.8+.36*Math.abs(sin(i*12.9+r*78.2+j*37.7+s))), hump=k => tile ? 9*sin(PI*k/K) : 0, v=k => a+(b-a)*k/K;
          for (let k=0; k<K; k++) {
            put(c,[point(u,v(k+1),10+hump(k+1)),point(u,v(k),10+hump(k)),point(t,v(k),3+hump(k)*.8),point(t,v(k+1),3+hump(k+1)*.8)]);
            put(tone(c,.6),[point(u,v(k+1),2),point(u,v(k),2),point(u,v(k),10+hump(k)),point(u,v(k+1),10+hump(k+1))]);
          }
        }
        (roof.kinds ||= []).push([from,roof.positions.length/3,tile ? 5 : 17]);
        continue;
      }
      for (let i=1; i<10; i++) {
        const v=d*(i-5+(tile || j%2 ? 0 : .5))/10;
        if (tile) {
          const a=point(j,v,7), b=point(j+1,v,1);
          roof.face(0xf58b48,[point(j,v-8,7),[a[0],a[1]+6,a[2]],[b[0],b[1]+6,b[2]],point(j+1,v-8,1)]);
          roof.face(0x973826,[point(j,v+8,7),[a[0],a[1]+6,a[2]],[b[0],b[1]+6,b[2]],point(j+1,v+8,1)]);
        } else roof.face(ink,[point(j,v,7),point(j,v+4,7),point(j+1,v+4,1),point(j+1,v,1)]);
      }
    }
    if (j===2) roof.box(colors[0],x,peak-10,z,30,20,d+12);
  }
}

function scaffold(p,x,z,w,y,metal) {
  const post = metal ? steel : timber, brace = metal ? silver : pine;
  for (const dx of [-w/2,0,w/2]) {
    for (const dz of [-44,44]) {
      if (HI && metal) {   // 丸い鋼管と、受けの皿・継ぎ手
        p.rod(post,[x+dx,8,z+dz],[x+dx,y+66,z+dz],7.5,14,post); p.block(post,x+dx,6,z+dz,26,3,26);
        for (const h of [y/2+55,y+55,y/2-14,y-14]) p.rod(gold,[x+dx,h-6,z+dz],[x+dx,h+6,z+dz],10.5,14,gold);
      } else p.block(post,x+dx,6,z+dz,14,y+58,14);
    }
    if (dx<w/2) {
      for (const s of signs) p.rod(brace,[x+dx,28,z+47*s],[x+dx+w/2,y,z-47*s],9);
    }
  }
  for (const h of [y/2,y]) {
    as(p,1,() => { for (const s of signs) p.box(s<0 ? pine : timber,x,h,z+s*23,w+36,14,44); });
    if (HI && metal) p.rod(post,[x-w/2-14,h+55,z+44],[x+w/2+14,h+55,z+44],6,14,post);
    else p.box(post,x,h+55,z+44,w+13,10,10);
  }
  // Access ladder.
  for (const dx of [-34,34]) p.rod(post,[x+dx,6,z+118],[x+dx,y+42,z+47],7);
  for (let i=1; i<=7; i++) p.rod(brace,[x-35,i*y/7,z+118-9*i],[x+35,i*y/7,z+118-9*i],6);
}

function truss(p,x,z,y,peak,w,c) {
  p.rod(c,[x-w,y,z],[x+w,y,z],13);
  for (const s of signs) {
    p.rod(c,[x+s*w,y,z],[x,peak,z],15);
    p.rod(c,[x+s*w*.54,(y+peak)*.5,z],[x,y,z],10);
  }
  p.rod(c,[x,y,z],[x,peak,z],12);
}

function* medieval(part) {
  const g=part('joinery'), plaster=0xffdda3;
  yard(g,0xad875a,0x815731);
  yield;
  for (const x of [-178,286]) for (const z of [-354,144]) g.block(bark,x,6,z,19,60,19,pine);
  yield;
  for (const s of signs) g.face(rope,rect(54,7,-105,464,5).map(([x,y,z]) => [x,y,z+s*249]));
  // Mortar trough, ashlar and wheelbarrow.
  g.loft(timber,[rect(-52,6,372,120,59),rect(-52,64,372,147,80),rect(-52,64,372,129,64)],silver);
  g.rod(bark,[-54,63,368],[-8,112,389],6);
  yield;
  for (let i=0; i<5; i++) g.block(i%2 ? steel : 0xb1a797,-116+65*(i%3),6+41*Math.floor(i/3),265,61,40,75,silver);
  g.rod(iron,[157,37,329],[186,37,329],32,8,bark);
  yield;
  for (const s of signs) {
    g.rod(bark,[165,41,329+s*21],[363,81,329+s*47],8);
    g.block(oak,289,6,329+s*34,11,64,11);
  }
  g.loft(timber,[rect(235,57,329,84,63),rect(235,114,329,138,99)],0x736054);
  yield;
  for (const x of [212,259]) rock(g,x,102,329,26,steel);
  // Saw bench with splayed legs and a board overhanging at the front.
  yield;
  for (const s of signs) for (const z of [10,161]) g.rod(bark,[342+s*42,6,z],[342,70,z],11);
  g.block(pine,342,65,89,56,16,234);
  yield;
  for (const x of [-178,286]) g.face(rope,rect(x,7,-105,5,498));
  const crane=part('treadwheel crane',{from:.17,to:.45});
  yield;
  for (const s of signs) {
    crane.rod(oak,[-317+s*104,6,2],[-302,669,2],20);
    crane.rod(timber,[-302,326,2],[-302,651,273*s],14);
  }
  crane.box(bark,-302,652,0,36,35,614);
  crane.rod(rope,[-302,680,-278],[-302,704,0],6);
  crane.rod(rope,[-302,704,0],[-302,673,288],6);
  crane.block(pine,-302,663,0,22,51,22);
  crane.rod(rope,[-303,232,90],[-303,665,90],5);
  crane.rod(timber,[-302,212,-48],[-302,212,145],24,6,pine);
  const wheel=part('wheel',{parent:'treadwheel crane',x:-302,y:212,z:88,move(m,t) {
    m.rotation.z = -2.8*sin(1.45*t);
  }});
  const rim = (r,z) => ring(0,0,0,r,12).map(([u,,v]) => [u,-v,z]);
  wheel.loft([bark,pine,timber,pine],[rim(112,-43),rim(112,43),rim(91,43),rim(91,-43),rim(112,-43)]);
  yield;
  for (const [x,y] of rim(100,0).filter((_,i) => i%2===0)) wheel.rod(timber,[0,0,0],[x,y,0],12);
  yield;
  hoist(part,'treadwheel crane',-302,642,285,417,1.45,h => {
    h.box(bark,0,-94,0,239,39,44);
    for (const s of signs) h.box(rope,57*s,-94,0,9,42,47);
  });
  const floor=part('sill',{from:.15,to:.45,base:6});
  floor.block(0x887971,44,6,-129,442,64,399,silver);
  yield;
  for (let i=0; i<9; i++) floor.block(i%2 ? pine : 0xd99956,-147+i*48,70,-129,46,15,385);
  scaffold(part('staging',{from:.32,to:.68}),50,132,408,322,false);

  const frame=part('oak frame',{from:.45,to:.72,base:85});
  yield;
  for (const z of [-312,54]) {
    for (const x of [-156,-19,117,254]) frame.block(oak,x,85,z,22,401,24);
    for (const y of [95,290,477]) frame.box(bark,49,y,z,444,24,29);
    for (const s of signs) {
      frame.rod(oak,[49+s*192,104,z],[49+s*74,275,z],15);
      frame.rod(oak,[49+s*192,464,z],[49+s*74,305,z],15);
    }
  }
  yield;
  for (const x of [-156,254]) {
    frame.block(oak,x,85,-129,23,401,19);
    for (const y of [290,477]) frame.box(bark,x,y,-129,26,24,389);
  }
  yield;
  for (let j=0; j<3; j++) {
    const wall=part('infill '+j,{from:.55+.08*j,to:.69+.08*j,base:85});
    const x=-87+j*137;
    for (const z of [-312,54]) {
      if (j!==1 || z<0) wall.block(plaster,x,86,z,127,195,13);
      wall.block(cream,x,293,z,127,176,13);
    }
    if (j!==1) wall.block(plaster,j ? 254 : -156,86,-129,14,385,364);
    else {
      wall.front(oak,x,314,62,88,131);
      for (const s of signs) wall.front(glass,x+19*s,328,63,30,103);
    }
  }
  const gable=part('king posts',{from:.73,to:.82,base:477});
  yield;
  for (const z of [-314,-129,56]) truss(gable,49,z,480,711,229,oak);
  pitchedRoof(part,49,-129,481,750,254,450,[0x354762,0x526b85,0x425675]);
  yield;
  worker(part,2,-167,368,1.57,0);
  yield;
  worker(part,2,405,149,-1.57,2,true);
}

// 質感の種類を決めて描く
const as=(p,k,f) => { const from=p.positions.length/3; f(); if (HI) (p.kinds ||= []).push([from,p.positions.length/3,k]); };
// 割った煉瓦の山・荷：1個ずつ積む
function bricks(p,x,y,z,nx,ny,nz,w=27,h=13,d=56) {
  const plain=p.plain; p.plain=true;
  as(p,14,() => { for (let j=0; j<ny; j++) for (let k=0; k<nz; k++) for (let i=0; i<nx; i++) {
    const q=(i*7+j*13+k*5)%11, u=(q%5-2)*.8;
    p.block(tone([0xb8492f,0xa63f2a,0xc65a3a,0x98402e][q%4],.92+.03*(q%6)),x+(i-(nx-1)/2)*(w+1.6)+u,y+j*(h+1),z+(k-(nz-1)/2)*(d+2)+u*1.4,w,h,d);
  } });
  p.plain=plain;
}
function cabin(p,x,z,c) {
  if (HI) {   // 縦板張りの詰所：波板の片流れ屋根、鎧張りの扉、桟のある窓、煙突
    const W=155, D=181, H=137, plain=p.plain, dark=tone(c,.45); p.plain=true;
    as(p,14,() => p.block(0x6f6a66,x,5,z,W+12,9,D+12));
    p.block(dark,x,12,z,W-7,H-6,D-7);
    as(p,1,() => {
      for (const s of signs) {
        for (let i=0; i<9; i++) { const t=tone(c,.88+.05*((i*5+(s>0?2:0))%6)); p.block(t,x+(i-4)*W/9,13,z+s*(D/2-2),W/9-1.6,H-7,4.5); }
        for (let i=0; i<11; i++) { const t=tone(c,.88+.05*((i*4+(s>0?1:3))%6)); p.block(t,x+s*(W/2-2),13,z+(i-5)*D/11,4.5,H-7,D/11-1.6); }
        for (const u of signs) p.block(oak,x+s*(W/2-1),12,z+u*(D/2-1),11,H-4,11);
        for (const y of [30,118]) p.box(oak,x+s*(W/2+1.5),y,z,4,8,D-8);
      }
      const f=z+D/2;
      for (let i=0; i<4; i++) p.block(tone(pine,.9+.06*(i*3%4)),x-49+i*10.4,14,f+3,9.6,100,4);
      for (const y of [32,92]) p.box(tone(timber,.9),x-33.4,y,f+6.4,40,8,3.4);
      p.rod(tone(timber,.9),[x-50,38,f+6.4],[x-17,86,f+6.4],4);
      for (const s of signs) p.block(oak,x-33.4+s*24.5,13,f+3,6,107,7);
      p.box(oak,x-33.4,121,f+3.5,57,7,8); p.block(timber,x-33.4,5,f+14,54,8,22);
      for (const s of signs) { p.box(cream,x+34+s*26,88,f+3.5,6,56,8); p.box(cream,x+34,88+s*27,f+3.5,58,6,8); }
      p.box(cream,x+34,58,f+7,64,5,16); p.box(cream,x+34,88,f+3,4,50,5); p.box(cream,x+34,88,f+3,50,4,5);
    });
    as(p,17,() => p.front(glass,x+34,62,z+D/2+1.4,50,52));
    as(p,9,() => {
      for (const y of [32,92]) p.box(iron,x-46,y,z+D/2+8.6,14,4,1.6);
      p.rod(gold,[x-18,66,z+D/2+5],[x-18,66,z+D/2+11],3.2);
      const N=96, y=(u,v) => H+24-6*v+2.6*sin(u*2*PI*15), X=u => x+(u-.5)*(W+30), Z=v => z+(v-.5)*(D+34);   // v=0 が前、奥へ低く
      for (let i=0; i<N; i++) { const a=i/N, b=(i+1)/N, q=[[a,0],[b,0],[b,1],[a,1]].map(([u,v]) => [X(u),y(u,v),Z(1-v)]);
        p.face(tone(steel,.92+.1*(Math.floor(a*5)%2)),q); p.face(tone(steel,.6),q.map(([a,b,c]) => [a,b-2,c]).reverse());
        for (const v of signs) { const e=v>0 ? [q[0],q[1]] : [q[2],q[3]]; p.face(steel,[e[0],[e[0][0],e[0][1]-2,e[0][2]],[e[1][0],e[1][1]-2,e[1][2]],e[1]]); } }
      p.rod(iron,[x+44,H-6,z-40],[x+44,H+58,z-40],8,16); p.rod(iron,[x+44,H+58,z-40],[x+44,H+63,z-40],14,16,iron); p.rod(ink,[x+44,H+4,z-40],[x+44,H+12,z-40],12,16);
    });
    as(p,1,() => { p.box(oak,x,H+8,z+D/2-3,W+4,20,8); for (const s of signs) p.box(oak,x+s*(W/2-3),H+6,z,8,18,D); });
    p.plain=plain; return;
  }
  p.block(c,x,6,z,155,137,181);
  p.block(iron,x,143,z,171,15,197,steel);
  p.front(ink,x-34,7,z+91,54,112);
  p.front(pine,x-33,8,z+92,46,104);
  p.front(cream,x+31,63,z+91,56,53);
  for (const s of signs) p.front(glass,x+31+s*12,69,z+92,19,41);
  for (const s of signs) p.box(silver,x+s*73,78,z+90,8,143,9);
}

function lamp(part,x,y,z,c) {
  const light=part('beacon',{x,y,z,material:translucent,move(m,t) {
    m.material.opacity = .58+.4*cos(6*t);
  }});
  light.box(c,0,0,0,31,37,31);
}

function* industrial(part) {
  const g=part('rail siding'), brick=0xaa4831, copper=0xdc8044;
  yard(g,0x867667,0x544940);
  cabin(g,-353,-298,0x658070);
  yield;
  for (let i=0; i<9; i++) g.block(oak,-80+i*58,6,356,24,12,133);
  yield;
  for (const z of [316,396]) g.block(steel,146,18,z,565,11,10,silver);
  const cart=part('wagon',{z:356,move(m,t) { m.position.x=141+96*sin(t*1.17); }});
  yield;
  for (const s of signs) for (const u of signs) {
    cart.rod(iron,[s*64,51,u*33],[s*64,51,u*49],24,7,steel);
  }
  cart.block(iron,0,65,0,188,21,123);
  cart.loft(copper,[rect(0,86,0,142,96),rect(0,147,0,196,121),rect(0,147,0,179,106)],oak);
  if (HI) bricks(cart,0,142,0,6,2,1,24,12,72);
  else for (let i=0; i<3; i++) cart.block(brick,i*52-56,146,2,46,18,76);
  if (HI) { as(g,1,() => { for (const x of [-396,-338,-280]) g.block(oak,x,6,354,14,8,124); for (let i=0; i<5; i++) g.block(tone(pine,.9+.05*(i%3)),-338,14,354+(i-2)*25,172,4,22); }); bricks(g,-338,18,354,6,7,2); }
  else for (let j=0; j<4; j++) for (let i=0; i<3; i++) {
    g.block((i+j)%2 ? brick : 0xd56440,-398+i*57+11*(j%2),6+j*27,354,54,25,117);
  }
  yield;
  for (const z of [-359,56]) g.face(rope,rect(-16,7,z,471,6));
  yield;
  for (const x of [-251,219]) g.face(rope,rect(x,7,-151,6,420));
  yield;
  for (let i=0; i<3; i++) {
    const x=-414+i*54;
    g.face(iron,rect(x,8,-16,49,287));
    g.block(steel,x,8,-16,10,53,284);
    g.block(iron,x,61,-16,49,9,287,steel);
  }
  g.block(iron,-247,6,260,19,188,19);
  g.block(ink,-247,190,260,44,12,44);
  g.loft(iron,[rect(-247,235,260,58,58),rect(-247,262,260,11,11)],gold);
  lamp(part,-247,219,260,gold);

  const crane=part('steam winch',{from:.18,to:.44});
  crane.block(iron,338,6,-145,180,73,301,steel);
  crane.block(0x306459,338,79,-206,154,155,134);
  crane.block(ink,338,234,-206,170,19,152);
  crane.front(rope,338,143,-138,112,70);
  yield;
  for (const s of signs) crane.front(glass,338+26*s,148,-137,45,60);
  crane.loft([iron,copper,iron,copper],[ [251,28],[303,21],[322,18],[405,18],[429,29] ]
    .map(([y,r]) => ring(344,y,-220,r,8)),ink);
  crane.rod(iron,[270,155,-56],[405,155,-56],69,10,copper);
  yield;
  for (const x of [292,376]) crane.rod(copper,[x,155,-56],[x+13,155,-56],74,10);
  yield;
  for (const s of signs) {
    crane.rod(iron,[338+66*s,79,-16],[338+11*s,523,236],18);
    crane.rod(steel,[338+67*s,235,-241],[338+11*s,523,236],5);
  }
  yield;
  for (let i=0; i<5; i++) crane.box(copper,338,128+73*i,11+42*i,125-i*18,13,19);
  crane.rod(iron,[308,518,235],[368,518,235],33,8,gold);
  yield;
  hoist(part,'steam winch',338,511,249,245,2,h => { if (!HI) return h.box(brick,0,-102,0,149,59,84); bricks(h,0,-126,0,5,3,2,28,14,42); as(h,1,() => { for (let i=0; i<3; i++) h.box(timber,0,-129,(i-1)*30,156,6,18); }); for (const s of signs) h.box(iron,s*57,-103,0,2.4,50,90); });
  yield;
  for (let i=0; i<2; i++) {
    const puff=part('steam '+i,{parent:'steam winch',material:FULL?mist:translucent,move(m,t) {
      const age = (t*.66+i/2)%1;
      m.position.set(344-99*age,428+205*age,-220+13*sin(5*t+i));
      m.scale.setScalar(12+53*age);
      m.material.opacity = .78*(1-age);
    }});
    if (HI) { puff.hard=true; const N=22, M=12; puff.loft(white,Array.from({length:M+1},(_,j) => { const v=PI*(j/M-.5); return ring(0,.95*sin(v),0,Math.max(.01,cos(v)),N).map(([x,y,z],k) => { const a=k/N*2*PI, q=1+.13*sin(3*a+i*2)*cos(v*2)+.09*sin(5*a+4*v+i); return [x*q,y*(1+.08*sin(4*a+i)),z*q]; }); })); }
    else puff.loft(white,[ring(0,-.8,0,.42,5),ring(0,0,0,1,5),ring(0,.9,0,.55,5)],white,white);
  }

  const floor=part('concrete',{from:.15,to:.45,base:6});
  floor.block(0x716c6c,-16,6,-149,476,63,435,0xb6a798);
  yield;
  for (const z of [-308,-202,-96,10]) floor.face(iron,rect(-16,70,z,474,5));
  scaffold(part('pipe scaffold',{from:.27,to:.72}),-17,118,431,379,true);
  // Stagger the joints over a darker brick backing. Lintels pick out the
  // two high factory windows and the central loading door.
  yield;
  for (let j=0; j<3; j++) {
    const y=69+j*144;
    const wall=part('brickwork '+j,{from:.45+j*.35/3,to:.45+(j+1)*.35/3,base:y});
    if (HI) wall.plain=true;   // 段の継ぎ目に面取りの筋を出さない
    const brick=HI ? 0xb8543a : 0xaa4831;
    wall.block(brick,-16,y,-335,427,144,32);
    for (const s of signs) {
      wall.block(brick,-16+s*203,y,-149,32,144,364);
      wall.block(brick,-16+s*138,y,33,155,144,32);
      if (!HI) for (let row=0; row<4; row++) {
        for (let i=0; i<3; i++) {
          const u=i*47+23+row%2*15;
          wall.front([0xcc5d3d,0xe37c50,0xb34b32][(i+j+row)%3],-16+s*(60+u),y+row*36+2,50,44,31);
        }
        for (let i=0; i<5; i++) {
          const z=-331+i*70+(row%2)*21;
          const x=-16+s*220, h=y+row*36+2;
          wall.face((i+row+j)%2 ? 0xb9543a : 0xd96e4c,[[x,h,z],[x,h,z+65],[x,h+31,z+65],[x,h+31,z]]);
        }
      }
      if (j) {
        const x=-16+s*143;
        wall.front(navy,x,y,52,86,144);
        for (const u of signs) wall.front(glass,x+u*19,y+7,53,31,130);
        wall.front(silver,x,y+62,54,83,7);
        wall.plain=false; as(wall,14,() => wall.block(HI ? 0xd9c7a8 : 0xe6bf89,x,y+(j===2 ? 122 : 0),42,105,22,42)); if (HI) wall.plain=true;
      }
    }
    if (j===2) wall.block(brick,-16,y,33,130,144,32);
  }
  const roof=part('iron trusses',{from:.8,to:.9,base:501});
  yield;
  for (const z of [-343,-149,45]) truss(roof,-16,z,510,677,239,iron);
  yield;
  for (const s of signs) roof.box(steel,-16+s*219,508,-149,39,22,429);
  const sheet=part('sheet metal',{from:.9,to:1,base:510});
  yield;
  for (const s of signs) {
    for (let i=0; i<7; i++) {
      const z=-366+i*63;
      const panel=(a,b) => [-16+s*(248-a),515+a*.71,z+b];
      sheet.face(i===2 || i===4 ? glass : i%2 ? 0x57748a : 0x718da0,
        [panel(0,0),panel(248,0),panel(248,61),panel(0,61)]);
      sheet.face(silver,[panel(0,-2),panel(248,-2),panel(248,2),panel(0,2)].map(([x,y,z]) => [x,y+2,z]));
    }
  }
  sheet.box(iron,-16,690,-147,27,20,464);
  yield;
  worker(part,3,-310,219,2.65,0);
  yield;
  worker(part,3,-202,385,-1.66,2);
}

function* modern(part) {
  const g=part('excavation'), yellow=0xffb51a, concrete=0xcac9c2;
  yard(g,0xb39270,0x79614f);
  g.loft([0x94613f,0xd9af72,0x674330],[rect(-62,6,-96,556,559),rect(-62,44,-96,522,532),
    rect(-62,44,-96,481,485),rect(-62,7,-96,430,430)],0x563f37);
  cabin(g,339,-3,white);
  g.front(blue,339,121,89,148,16);
  // Orange mesh fencing, with a break for arrivals.
  yield;
  for (const s of signs) {
    for (let i=0; i<=4; i++) {
      const x=s*(124+i*75);
      g.block(iron,x,6,423,10,111,10,white);
      g.block(concrete,x,6,423,32,17,40);
    }
    for (let i=0; i<6; i++) g.front(orange,s*274,24+i*16,427,305,7);
    for (let i=0; i<19; i++) g.front(orange,s*(139+i*15),25,428,5,86);
  }
  g.block(iron,-399,6,-225,17,369,17);
  g.box(iron,-399,368,-225,90,52,30);
  yield;
  for (const s of signs) g.front(white,-399+s*21,349,-209,35,39);
  lamp(part,-399,370,-210,cream);
  yield;
  for (let i=0; i<3; i++) {
    const x=-391+i*34, z=90+i*108;
    g.block(ink,x,6,z,57,10,57);
    g.loft([orange,white,orange],[[16,26],[43,18],[59,13],[83,6]].map(([y,r]) => ring(x,y,z,r,6)),orange);
  }
  yield;
  for (const s of signs) {
    g.rod(ink,[268+s*61,34,265],[268+s*81,34,265],31,8,steel);
    g.rod(steel,[268+s*61,33,265],[268+s*61,121,275],10);
  }
  g.rod(steel,[268,25,180],[268,114,271],11);
  g.rod(iron,[201,111,270],[334,111,270],12);
  const drum=part('mixer',{x:268,y:112,z:265,move(m,t) {
    m.rotation.set(.88,t*1.9,0,'XYZ');
  }});
  drum.loft([orange,yellow,orange,yellow,iron],[[ -71,32],[-34,63],[17,63],[68,39],[82,40],[82,32]]
    .map(([y,r]) => ring(0,y,0,r,8)),ink,iron);
  yield;
  for (const s of signs) drum.box(white,s*60,-8,0,6,46,10);

  const foot=part('footings',{from:.15,to:.45,base:7});
  foot.block(concrete,-62,7,-96,424,60,425);
  yield;
  for (const x of [-241,117]) for (const z of [-275,83]) {
    foot.block(steel,x,67,z,69,18,69);
    for (const s of signs) foot.block(iron,x+s*16,85,z,6,85,6);
  }
  yield;
  for (let i=0; i<3; i++) {
    const y=82+i*184;
    const frame=part('storey '+i,{from:.45+i*.35/3,to:.45+(i+1)*.35/3,base:y});
    for (const x of [-241,117]) for (const z of [-275,83]) {
      frame.block(navy,x,y,z,29,181,29);
      frame.box(blue,x,y+148,z,37,34,37);
    }
    for (const s of signs) {
      frame.box(steel,-62,y+155,-96+s*179,379,22,19);
      frame.box(steel,-62+s*179,y+155,-96,19,22,379);
    }
    frame.block(silver,-62,y+166,-96,409,18,409,concrete);
    for (let n=0; n<4; n++) frame.face(steel,rect(-62,y+185,-245+n*99,408,4));
    const facade=part('curtain wall '+i,{from:.8+i/15,to:.8+(i+1)/15,base:y});
    const edges=rect(-62,y,-96,387,387);
    for (let j=0; j<4; j++) {
      const [x,,z]=edges[j], [u,,v]=edges[(j+1)%4];
      const point=(k,h) => [x+(u-x)*k,y+h,z+(v-z)*k];
      for (let k=0; k<5; k++) {
        const a=k/5,b=a+.19;
        facade.face([0x257aa9,0x479aca,0x226895][(i+j+k)%3],[point(a,0),point(b,0),point(b,165),point(a,165)]);
        if ((i+k)%3===0) facade.face(sky,[point(a,98),point(b,44),point(b,72),point(a,126)]
          .map(([px,py,pz]) => [px+(v-z)*-.004,py,pz+(u-x)*.004]));
      }
    }
    if (i===2) {
      facade.block(white,-62,634,-96,369,22,369);
      facade.block(steel,-114,656,-158,139,53,102,silver);
      for (let j=0; j<5; j++) facade.face(iron,rect(-114,710,-192+j*17,113,8));
    }
  }

  const mast=part('tower',{from:.17,to:.72});
  mast.block(concrete,288,6,-220,188,63,175);
  yield;
  for (const x of [242,334]) for (const z of [-266,-174]) mast.block(yellow,x,69,z,16,665,16);
  yield;
  for (let j=0; j<6; j++) {
    const y=69+j*109;
    for (const s of signs) {
      const k=s*(j%2 ? 46 : -46);
      mast.rod(yellow,[288+k,y,-220+s*46],[288-k,y+109,-220+s*46],9);
      mast.rod(orange,[288+s*46,y,-220-k],[288+s*46,y+109,-220+k],9);
    }
  }
  mast.block(iron,288,728,-220,133,25,133);
  const jib=part('slew',{parent:'tower',x:288,z:-220,move(m,t) {
    m.rotation.y = -.60+.17*sin(t*.81);
  }});
  jib.box(yellow,0,768,200,58,32,764);
  jib.box(gold,0,811,200,16,14,760);
  yield;
  for (let i=0; i<13; i++) jib.rod(orange,[0,778,-178+i*56],[0,811,-122+i*56],10);
  jib.box(steel,0,753,-133,104,81,79);
  jib.box(yellow,0,816,0,30,128,28);
  yield;
  for (const z of [-168,443]) jib.rod(iron,[0,870,0],[0,810,z],5);
  jib.box(yellow,0,712,104,83,92,91);
  jib.box(glass,0,724,106,85,49,94);
  jib.box(iron,0,747,574,61,24,36);
  yield;
  hoist(part,'slew',0,746,574,351,1.33,h => {
    h.box(orange,0,-102,0,142,55,83);
    for (const s of signs) h.box(cream,s*54,-102,0,11,57,85);
  });
  yield;
  for (const x of [-155,-78]) g.block(concrete,x,6,194,71,52,58);
  yield;
  worker(part,4,-155,261,2.91,0);
  yield;
  worker(part,4,169,298,1.87,2);
}

// Chamfered print path, shared by the foundation, shell and projection.
function path(y,r) {
  const b=r*.64;
  return [[-b,r],[b,r],[r,b],[r,-b],[b,-r],[-b,-r],[-r,-b],[-r,b]].map(([x,z]) => [x,y,z-66]);
}

function* future(part) {
  const g=part('print bed');
  yard(g,0x445468,navy);
  g.loft([iron,teal],[path(6,288),path(22,288),path(28,274)],0x293956);
  yield;
  for (const s of signs) {
    g.block(white,s*365,6,-77,109,26,675,silver);
    g.block(navy,s*365,32,-77,62,14,643,teal);
    for (let i=0; i<9; i++) g.face(white,rect(s*365,47,-350+i*68,44,6));
    g.block(silver,s*196,6,340,139,62,98,white);
    g.block(teal,s*196,68,340,37,5,96);
    for (const z of [-364,191]) {
      g.block(iron,s*268,6,z,46,54,46);
      g.block(mint,s*268,60,z,38,8,38);
    }
  }
  const pad=part('landing pad',{from:.15,to:.45,base:28});
  pad.loft([white,teal,white],[path(28,255),path(76,259),path(86,259),path(113,240)],silver);
  pad.face(white,path(114,195));
  pad.face(0x82b4c6,path(115,174));
  yield;
  for (let i=0; i<4; i++) pad.block(white,0,6,353-i*34,167,26*(i+1),34,teal);

  const holo=part('projection',{from:.11,to:.24,material:translucent,move(m,t,p) {
    m.material.opacity = (.52+.13*sin(4*t))*(1-fraction(p,.46,.98));
    m.visible = p>.11 && p<.98;
    if (p>=.98) m.scale.y=0;
  }});
  const levels=[path(113,218),path(344,218),path(575,218),path(705,109)];
  levels.forEach((row,j) => row.forEach((v,i) => {
    holo.rod(mint,v,row[(i+1)%8],3,3);
    if (j) holo.rod(sky,levels[j-1][i],v,3,3);
  }));

  // The nozzle follows the active perimeter at the height of the last bead.
  const contour=path(0,214);
  function trace(t,axis) {
    const f=t*2.8, j=Math.floor(f)%8;
    const a=contour[j][axis], b=contour[(j+1)%8][axis];
    return a+(b-a)*(f%1);
  }
  const gantry=part('gantry',{from:.2,to:.45,move(m,t,p) {
    const z=trace(t,2);
    // The carriage rolls forward clear of the roof as printing finishes.
    m.position.z = 65+z+(219-z)*fraction(p,.79,.82);
  }});
  yield;
  for (const s of signs) {
    gantry.block(iron,s*365,46,-65,83,91,151,white);
    gantry.block(white,s*365,137,-65,44,466,48);
    gantry.block(teal,s*365,137,-39,24,423,8);
    gantry.block(steel,s*365,554,-65,81,63,83);
    gantry.rod(white,[s*365,590,-65],[s*267,685,-65],23);
    gantry.rod(teal,[s*267,685,-65],[s*161,685,-65],18);
    gantry.rod(iron,[s*283,682,-65],[s*253,682,-65],37,8,mint);
  }
  gantry.box(silver,0,684,-65,383,20,26);
  const head=part('extruder',{parent:'gantry',z:-65,move(m,t,p) {
    m.position.x = trace(t,0);
    m.position.y = 113+462*fraction(p,.45,.8);
  }});
  const shaft=part('piston',{parent:'extruder',y:102,move(m) {
    m.scale.y = 582-m.parent.position.y;
  }});
  shaft.block(steel,0,0,0,22,1,22);
  head.loft([ink,teal,white],[ring(0,3,0,8,6),ring(0,38,0,25,6),ring(0,57,0,25,6),ring(0,93,0,37,6)],silver);
  head.box(iron,0,101,0,84,26,79);
  const bead=part('arc',{parent:'extruder',material:translucent,move(m,t,p) {
    m.material.opacity = p>.45 && p<.81 ? .77+.2*sin(27*t) : .18;
  }});
  bead.loft(mint,[ring(0,2,0,36,6),ring(0,31,0,12,6)],white);
  bead.box(mint,0,102,0,86,8,81);

  yield;
  for (let j=0; j<2; j++) {
    const y=113+j*231;
    const floor=part('printed shell '+j,{from:.45+.175*j,to:.625+.175*j,base:y});
    const rows=[[0,219],[19,219],[28,211],[46,211],[59,203],[147,203],[157,212],
      [171,212],[180,218],[195,218],[202,216],[218,216],[224,218],[231,218]];
    floor.loft([white,teal,silver,white,glass,navy,teal,white,white,steel,white,silver,white],
      rows.map(([h,r]) => path(y+h,r)),iron);
    const a=path(y+56,206), b=path(y+148,206);
    for (let i=0; i<8; i++) {
      floor.rod(white,a[i],b[i],14);
      if (i%2===0) {
        for (const s of signs) {
          const [x,,z]=a[i], [u,,v]=a[i+1], k=.5+s*.21;
          floor.rod(silver,[x+(u-x)*k,y+52,z+(v-z)*k],[x+(u-x)*k,y+151,z+(v-z)*k],7);
        }
      }
    }
    if (!j) {
      floor.block(white,0,113,151,156,173,17);
      for (const s of signs) floor.front(navy,s*32,113,161,60,155);
      floor.front(mint,0,255,162,110,7);
    }
  }
  const seam=part('hot layer',{material:glow,move(m,t,p) {
    m.visible = p>.45 && p<.8;
    m.position.y = 113+462*fraction(p,.45,.8);
  }});
  seam.loft(mint,[path(-7,221),path(1,221),path(1,203)]);
  const dome=part('canopy',{from:.8,to:1,base:575});
  dome.loft([white,teal,0x48abae,glass,white,navy],[path(575,218),path(608,237),path(622,237),
    path(668,181),path(698,114),path(720,94),path(729,94)],mint);
  yield;
  for (const [i,a] of path(620,235).entries()) dome.rod(white,a,path(707,106)[i],9);
  const strips=part('light strips',{parent:'canopy',material:glow});
  strips.loft(mint,[path(609,239),path(617,239)]);
  strips.face(white,path(730,69));
  yield;
  for (const s of signs) {
    const bot=part('courier '+s,{move(m,t,p) {
      const height=221+318*fraction(p,.18,.86);
      m.position.set(s*(287+30*sin(t*1.4)),height+48*sin(3*t+s),313+33*sin(t*1.8+s));
      m.rotation.set(.06*cos(t*3),.21*sin(t*2+s),.09*cos(t*2+s));
    }});
    bot.box(navy,0,0,0,94,36,62);
    bot.box(white,0,19,0,72,17,56);
    bot.front(mint,0,-9,32,53,12);
    for (const side of signs) {
      const x=side*63;
      if (HI) {   // 丸い囲い・三枚羽・中心の軸
        const h0=bot.hard; bot.hard=true;
        bot.loft([teal,white,white,navy,navy],[[-8,30],[2,34],[18,34],[21,31.5],[18,29],[-8,27]].map(([y,r]) => ring(x,y,0,r,36)),null,null);
        for (let i=0; i<3; i++) bot.rod(i ? silver : mint,[x,3,0],[x+28*cos(i*2.094+side),3,28*sin(i*2.094+side)],1.6,6,silver);
        for (let i=0; i<3; i++) { const a=i*2.094+side*.4, q=(r,d,y) => [x+r*cos(a+d),y,r*sin(a+d)]; for (const k of [1,-1]) { const f=[q(5,-.5,12),q(5,.5,9),q(27,.17,9),q(27,-.12,13)]; bot.face(mint,k>0 ? f : f.reverse()); } }
        bot.loft([navy,white],[[2,5],[12,5],[17,2]].map(([y,r]) => ring(x,y,0,r,16)),white);
        bot.hard=h0; bot.rod(steel,[side*28,-14,0],[side*50,-63,0],5); continue;
      }
      bot.loft([teal,white],[ring(x,-8,0,30,6),ring(x,4,0,34,6),ring(x,20,0,34,6)],navy);
      bot.face(mint,ring(x,21,0,20,6));
      bot.rod(steel,[side*28,-14,0],[side*50,-63,0],5);
    }
    bot.box(white,0,-69,0,149,16,86);
    bot.box(teal,0,-69,0,31,18,88);
  }
  yield;
  worker(part,5,-299,344,1.61,0);
  yield;
  worker(part,5,291,341,-1.49,2);
}
