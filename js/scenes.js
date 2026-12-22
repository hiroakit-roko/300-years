// Stationary vignettes. Model coordinates are thousandths of a tile, facing +Z.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

const span = (eraMin, eraMax, radius) => ({ eraMin, eraMax, radius });
export const SCENES = {
  hero: span(0,7,.1),
  builders_wood: span(0,3,.45),
  builders_modern: span(4,7,.45),
  dance_fire: span(0,1,.3),
  festival: span(1,4,.35),
  parade: span(5,7,.35),
  market_stall: span(1,4,.25),
  children_play: span(0,7,.25),
  storyteller: span(0,3,.22),
  fishing: span(0,5,.15),
  picnic: span(5,7,.2),
  stargazer: span(6,7,.15),
};

const { sin, cos, PI } = Math, TAU = 2*PI, sides = [-1,1];
const ink = 0x242539, navy = 0x28466b, iron = 0x47556b, steel = 0xb2cbd7;
const white = 0xfffaf0, cream = 0xffdf9e, gold = 0xffb72e, orange = 0xff762e;
const oak = 0x69412f, wood = 0xb57340, straw = 0xe9ac5e, red = 0xe33939;
const teal = 0x159c94, blue = 0x327dd5, pink = 0xf56787, sky = 0x87e4ff;
const cloth = [teal, red, blue, gold, 0x994ba3];
const skins = [0xffbd83, 0xb66542, 0xe39762, 0xffcd94, 0x975133];
const hairs = [oak, ink, 0x452b28, 0xad542e, 0x33202a];
const matte = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),{scale:.004,type:13});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();
const builders = {
  hero, builders_wood:buildersWood, builders_modern:buildersModern, dance_fire:danceFire,
  festival, parade, market_stall:marketStall, children_play:childrenPlay,
  storyteller, fishing, picnic, stargazer,
};

// One flat-shaded buffer per rigid part. Empty pivots become plain Groups.
class Part {
  positions = [];
  colors = [];
  children = [];
  color = new THREE.Color();

  joint(name, x=0,y=0,z=0, yaw=0, scale=1) {
    const child = new Part();
    this.children.push({name, x,y,z, yaw, scale, child});
    return child;
  }

  // Bake fixed props and figures into their parent's buffer.
  stamp(part, x,y,z, yaw=0, scale=1, pitch=0) {
    const p = part.positions, v = new THREE.Vector3();
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));
    for (let i=0; i<p.length; i+=3) {
      v.fromArray(p,i).applyQuaternion(rot).multiplyScalar(scale);
      this.positions.push(x+v.x,y+v.y,z+v.z);
    }
    this.colors.push(...part.colors);
  }

  // Collapse rigid geometry, preserving local frames for moving descendants.
  mergeFixed() {
    for (const {child,x,y,z,yaw,scale} of this.children) {
      child.mergeFixed();
      if (child.pose || child.glow !== this.glow) continue;
      this.stamp(child,x,y,z,yaw,scale);
      child.positions.length = child.colors.length = 0;
    }
    this.children = this.children.filter(({child}) =>
      child.positions.length || child.children.length);
  }

  face(color, a,b,c,d) {
    const rgb = this.color.setHex(color).toArray();
    this.positions.push(...a,...b,...c);
    this.colors.push(...rgb,...rgb,...rgb);
    if (d) {
      this.positions.push(...a,...c,...d);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  // Cross sections wind counterclockwise seen from the far end.
  loft(color, rings) {
    if(!this.hard) rings=organic(0,rings,2,2)[1];
    const n = rings[0].length, last = rings.at(-1);
    for (let k=1; k<rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        this.face(color,a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<n; i++) {
      this.face(color,rings[0][0],rings[0][i],rings[0][i-1]);
      this.face(color,last[0],last[i-1],last[i]);
    }
  }

  lathe(color, x,z, n, sections) {
    this.loft(color, sections.map(([y,w,d=w]) =>
      Array.from({length:n}, (_,i) => {
        const a = (i+.5)*TAU/n;
        return [x+w*sin(a),y,z+d*cos(a)];
      })));
  }

  box(color, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    this.hard=true;
    const rot = new THREE.Euler(rx,ry,rz), p = new THREE.Vector3();
    this.loft(color,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      p.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+p.x,y+p.y,z+p.z];
    })));
    this.hard=false;
  }

  beam(color, start,end, radius, tip=radius, n=4) {
    const p = new THREE.Vector3(), axis = new THREE.Vector3().fromArray(end);
    axis.sub(p.fromArray(start)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    this.loft(color,[start,end].map(([x,y,z],k) => Array.from({length:n},(_,i) => {
      const a = (i+.5)*TAU/n, r = k ? tip : radius;
      p.set(r*sin(a),0,r*cos(a)).applyQuaternion(rot);
      return [x+p.x,y+p.y,z+p.z];
    })));
  }

  compile() {
    let geometry;
    if (this.positions.length) {
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
      crease(geometry,48);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    return {
      geometry, material:this.glow ? light : matte, pose:this.pose,
      children:this.children.map(({child,...mount}) => ({...mount, model:child.compile()})),
    };
  }
}

function instantiate({geometry,material,pose,children}, motions) {
  const node = geometry ? new THREE.Mesh(geometry,material) : new THREE.Group();
  if (geometry) node.castShadow = material !== light;
  if (pose) motions.push(t => pose(node,t));
  for (const {name,x,y,z,yaw,scale,model} of children) {
    const child = instantiate(model,motions);
    child.name = name;
    child.position.set(x,y,z);
    child.rotation.y = yaw;
    child.scale.setScalar(scale);
    node.add(child);
  }
  return node;
}

export function createScene(id) {
  const known = Object.hasOwn(SCENES,id);
  const variant = known ? Math.floor(Math.random()*3) : 0;
  const key = known ? id + variant : '?';
  if (!cache.has(key)) {
    const root = new Part();
    if (known) builders[id](root,variant);
    else root.box(orange,0,25,0,50,50,50);
    root.mergeFixed();
    cache.set(key,root.compile());
  }
  const group = new THREE.Group(), motions = [];
  const model = instantiate(cache.get(key),motions);
  model.scale.setScalar(.001);
  group.add(model);
  group.userData.animate = t => {
    for (const motion of motions) motion(t);
  };
  group.userData.animate(0);
  return group;
}

// Common figures. Feet at 0, hips at 48, shoulders at 93, crown at 155.
function outfit(i, shirt=cloth[i%5]) {
  return {shirt, skin:skins[i%5], hair:hairs[i%5]};
}

function eyes(p, y=123,z=25) {
  for (const x of [-10,10]) {
    p.face(ink,[x-3,y-4,z],[x+3,y-4,z],[x+3,y+4,z],[x-3,y+4,z]);
  }
}

function head(p, {skin,hair}, style) {
  p.lathe(skin,0,2,8,[[99,25,23],[144,28,25]]);
  eyes(p);
  p.box(hair,0,131,-17,48,30,16);
  if (style === 'helmet') {
    p.lathe(gold,0,2,7,[[137,34,37],[143,34,37],[144,30,29],[157,21,20]]);
    p.box(orange,0,156,1,9,5,42);
  } else {
    p.box(hair,0,146,0,52,18,50);
    if (style === 'bob') {
      for (const s of sides) p.box(hair,24*s,123,-3,9,32,35);
    } else if (style === 'bun') {
      p.box(hair,0,151,-23,27,24,24,.4);
    } else {
      p.box(hair,-13,138,23,19,11,8,0,0,-.25);
    }
  }
}

function legs(p, color=navy, seated=false) {
  for (const s of sides) {
    if (seated) {
      p.beam(color,[10*s,11,0],[18*s,11,43],14,12);
      p.box(ink,s*18,12,45,18,24,15);
    } else {
      p.box(color,s*11,28,0,18,44,20);
      p.box(ink,s*11,7,4,19,14,27);
    }
  }
}

function torso(p, {shirt}, dress=false) {
  p.lathe(shirt,0,0,4,[[dress ? 31 : 46,dress ? 44 : 34,dress ? 36 : 26],[99,30,22]]);
}

function person(p, outfit, style, dress=false) {
  legs(p);
  torso(p,outfit,dress);
  head(p,outfit,style);
}

function arm(p, {shirt,skin}, s, x=32,y=57,z=8) {
  p.beam(shirt,[s*28,94,0],[s*x,y,z],13,10);
  p.box(skin,s*x,y,z,15,16,16);
}

// A seated figure's upper body retains the standing coordinates.
function seated(parent, x,y,z, yaw, scale, outfit, style) {
  const seat = parent.joint('seat',x,y,z,yaw,scale);
  legs(seat,navy,true);
  const body = seat.joint('sitter',0,-35);
  torso(body,outfit);
  head(body,outfit,style);
  return body;
}

function pulse(t, start,end, ramp) {
  const u = Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

// The researcher has a longer silhouette, thick spectacle rims and a field pack.
function hero(p,v) {
  const accent = [teal,orange,blue][v], skin = skins[0], hair = 0x352838;
  legs(p,iron);
  const coat = p.joint('lab coat',0,47);
  coat.lathe(white,0,0,4,[[-21,44,35],[21,35,26],[62,38,26]]);
  coat.box(navy,0,46,19,18,32,3);
  coat.box(accent,0,51,22,7,20,3);
  for (const s of sides) {
    coat.box(0xd9eef5,s*11,46,22,9,33,4,0,0,-s*.36);
    coat.box(oak,s*22,48,0,7,36,42);
    coat.box(0xd9e5eb,s*16,4,21,15,14,4);
  }
  coat.box(steel,15,33,20,16,12,4);
  coat.box(accent,15,35,23,12,4,2);
  for (const y of [-10,3,16,29]) coat.box(iron,0,y,21-y*.09,4,4,3);
  coat.box(oak,0,32,-32,51,59,31);
  coat.box(accent,0,45,-44,53,20,12);
  coat.box(wood,0,20,-48,40,24,12);
  coat.box(gold,0,34,-53,10,10,4);
  coat.beam(cream,[-29,65,-31],[29,65,-31],10,10,8);
  for (const s of sides) coat.box(oak,s*17,65,-31,6,20,20);

  const face = coat.joint('spectacles',0,62);
  face.lathe(skin,0,1,8,[[0,25,23],[48,32,28]]);
  face.box(hair,0,35,-18,57,44,25);
  face.box(hair,0,54,-2,61,18,53);
  face.box(hair,-11,53,20,35,18,18,0,0,-.32);
  face.box(hair,18,53,20,25,18,16,0,0,.27);
  face.box(hair,6,61,-5,18,13,24,0,0,.48);
  face.box(ink,0,25,28,53,5,4);
  for (const s of sides) {
    face.box(ink,s*27,26,13,4,5,33);
    face.box(ink,s*14,24,29,25,23,5);
    face.box(sky,s*14,24,32,18,16,2);
    face.box(ink,s*12,23,34,5,9,2);
    face.box(white,s*14-5,28,34,5,4,2);
  }
  face.box(oak,0,9,24,9,3,2);

  coat.beam(white,[-31,58,0],[-36,29,21],14);
  coat.beam(white,[-36,29,21],[-29,37,49],13,11);
  coat.box(skin,-28,37,50,16,14,16);
  const book = new Part();
  book.box(accent,0,0,0,51,9,44);
  book.box(white,0,5,0,46,4,39);
  book.box(oak,-22,6,0,4,5,43);
  for (const z of [-12,-5,2,9]) book.box(steel,0,7.5,z,30,1,2);
  book.box(red,11,6,-21,6,3,12);
  coat.stamp(book,-21,43,54,0,1,-.46);

  const reach = coat.joint('point',31,58,0);
  reach.beam(white,[0,0,0],[0,-8,28],15,13);
  reach.beam(white,[0,-8,25],[0,0,54],13,11);
  reach.box(skin,0,0,57,16,16,17);
  reach.box(skin,-4,4,69,7,7,15);
  const pen = reach.joint('pencil',-5,1,61);
  pen.beam(gold,[0,-10,4],[19,22,6],3);
  pen.beam(ink,[0,-14,6],[0,-10,4],1,3);

  // Turn, jot a few lines, then sight a landmark along the outstretched arm.
  const write = t => pulse(t%10,2,5.9,.65);
  const point = t => pulse(t%10,6.2,9.6,.72);
  coat.pose = (node,t) => { node.rotation.y = .34*point(t)-.13*write(t); };
  face.pose = (node,t) => {
    const w = write(t), a = point(t);
    node.rotation.set(.54*w-.21*a, .85*sin(t*TAU/5)*(1-w-a)-.29*w+.4*a, .08*w);
  };
  reach.pose = (node,t) => {
    const w = write(t), a = point(t);
    node.rotation.order = 'YXZ';
    node.rotation.x = 1.32*(1-w-a)-.32*a+w*(-.04+.05*sin(t*14));
    node.rotation.y = .4*a+w*(-.64+.09*sin(9*t));
  };
  pen.pose = (node,t) => { node.visible = write(t)>.55; };
}

// Keep all work, including the swept crane load, in strips outside ±300.
function scaffold(p, modern) {
  const post = modern ? iron : oak, rail = modern ? steel : wood;
  for (const x of [-280,0,280]) {
    for (const z of [-37,37]) p.box(post,x,114,z,16,228,16);
    p.box(rail,x,124,0,19,15,111);
  }
  for (const s of sides) {
    p.beam(rail,[0,12,-39],[s*278,115,-39],9);
    p.beam(rail,[0,115,-39],[s*278,12,-39],9);
    p.box(rail,0,138,s*24,600,12,45);
    p.box(post,0,212,s*38,580,10,10);
  }
  for (const x of [-220,-164]) p.box(rail,x,79,61,9,157,10,-.16);
  for (let i=0; i<5; i++) p.box(rail,-192,20+27*i,70-4.4*i,57,7,8);
}

function buildersWood(p,v) {
  const frame = new Part();
  scaffold(frame,false);
  p.stamp(frame,392,0,0,-PI/2);
  // Two trestles support the beam at hammer height.
  p.box(straw,0,48,389,267,24,72);
  for (const s of sides) {
    p.box(oak,s*96,18,389,18,36,84);
    const worker = p.joint('carpenter',s*184,0,389,-s*PI/2);
    const colors = outfit(v+(s+1)/2);
    person(worker,colors);
    arm(worker,colors,-1,32,66,19);
    worker.box(cream,0,137,0,54,7,52);
    worker.box(oak,0,55,0,48,7,37);
    const swing = worker.joint('mallet',28,93);
    swing.beam(colors.shirt,[0,0,0],[0,-7,41],13,10);
    swing.box(colors.skin,0,-6,39,15,17,15);
    swing.box(oak,0,-3,60,9,10,58,-.13);
    swing.box(iron,0,0,84,22,32,21);
    swing.box(steel,0,-14,84,23,7,22);
    swing.pose = (node,t) => {
      node.rotation.x = .185-1.55*Math.abs(sin(t*3.6+s*.7));
    };
  }
  const sawyer = p.joint('sawyer',-457,0,-24,PI/2);
  const colors = outfit(v+2);
  person(sawyer,colors);
  arm(sawyer,colors,-1,32,66,18);
  sawyer.box(straw,0,143,0,77,7,71);
  sawyer.box(straw,0,154,0,46,16,46);
  for (const s of sides) sawyer.box(oak,72*s,24,75,21,48,45);
  sawyer.box(wood,0,55,75,226,24,26);
  const saw = sawyer.joint('saw',28,93);
  saw.beam(colors.shirt,[0,0,0],[0,-16,36],12,10);
  saw.box(colors.skin,0,-16,36,15,16,16);
  saw.box(oak,0,-16,37,12,30,13,.3);
  saw.box(steel,0,-18,82,5,16,83,.07);
  for (let i=0; i<8; i++) saw.box(iron,0,-24-i*.6,49+9*i,5,7,7,.78);
  saw.pose = (node,t) => {
    const pull = sin(t*6);
    node.position.z = 11*pull;
    node.scale.z = 1+.08*pull;
  };
}

function buildersModern(p,v) {
  const frame = new Part();
  scaffold(frame,true);
  p.stamp(frame,0,0,380,PI);
  for (const s of sides) {
    const worker = p.joint('rigger',s*116,s>0 ? 144 : 0,s>0 ? 380 : 449,s>0 ? .35 : -.5);
    const colors = outfit(v+(s+1)/2,[orange,0xf5be22,0xe85434][v]);
    person(worker,colors,'helmet');
    worker.box(navy,0,61,0,47,28,35);
    for (const side of sides) worker.box(cream,side*13,85,17,6,26,4);
    arm(worker,colors,-1);
    const signal = worker.joint('signal',29,93);
    signal.beam(colors.shirt,[0,0,0],[27,28,8],13,10);
    signal.box(white,28,30,8,17,18,16);
    signal.pose = (node,t) => { node.rotation.z = -.42+.95*sin(4*t+s); };
  }

  const mast = p.joint('crane',-134,0,-401);
  mast.box(iron,0,16,0,117,32,102);
  for (const x of [-26,26]) {
    for (const z of [-26,26]) mast.box(gold,x,182,z,12,319,12);
  }
  for (let k=0; k<5; k++) {
    const x = k%2 ? 26 : -26;
    for (const z of [-26,26]) mast.beam(orange,[x,28+k*62,z],[-x,90+k*62,z],6);
  }
  mast.lathe(iron,0,0,8,[[335,52],[352,52]]);
  const jib = mast.joint('jib',0,352);
  jib.box(gold,102,10,0,456,20,42);
  jib.box(iron,-102,-4,0,59,57,68);
  jib.box(gold,0,55,0,18,95,18);
  jib.beam(iron,[0,102,0],[315,16,0],4);
  jib.beam(iron,[0,102,0],[-110,16,0],4);
  jib.box(blue,45,-8,0,53,55,54);
  jib.box(sky,45,-5,1,55,32,56);
  jib.box(gold,45,14,0,62,9,62);
  jib.box(iron,290,1,0,24,38,49);
  jib.pose = (node,t) => { node.rotation.y = .2*sin(t*1.1); };
  const cable = jib.joint('hoist',290,-16);
  cable.box(ink,0,-.5,0,4,1,4);
  const load = jib.joint('cargo',290);
  for (const s of sides) load.beam(iron,[0,0,0],[s*48,-40,0],3);
  load.box(orange,0,1,0,17,20,16);
  load.box(wood,0,-62,0,115,47,54);
  for (const s of sides) load.box(cream,s*40,-62,0,10,49,56);
  const drop = t => 133+99*cos(t*2.2);
  cable.pose = (node,t) => { node.scale.y = drop(t); };
  load.pose = (node,t) => { node.position.y = -16-drop(t); };
}

function dancer(parent,i,x,z,yaw,primitive) {
  const dancer = parent.joint('dancer',x,0,z,yaw);
  const colors = outfit(i,primitive ? [wood,straw,oak][i%3] : cloth[i%5]);
  const trim = primitive ? cloth[i%5] : cream;
  person(dancer,colors,i%2 ? 'bun' : '',true);
  dancer.face(trim,[-24,60,22],[24,60,22],[24,69,21],[-24,69,21]);
  dancer.box(trim,0,138,0,55,7,52);
  if (primitive) {
    dancer.beam(cream,[-18,138,0],[-34,171,-13],7,2);
    dancer.face(cream,[-22,95,17],[-22,84,19],[20,67,21],[20,78,19]);
  }
  const arms = dancer.joint('raised arms',0,93);
  for (const s of sides) {
    arms.beam(primitive ? colors.skin : colors.shirt,[25*s,0,0],[51*s,0,37],12,9);
    arms.box(colors.skin,51*s,0,37,16,16,16);
  }
  const phase = i*1.28;
  dancer.pose = (node,t) => {
    const beat = sin(6*t+phase);
    node.position.y = 20*Math.max(0,beat);
    node.rotation.set(0,yaw+.31*cos(3*t+phase),.095*beat,'YXZ');
  };
  arms.pose = (node,t) => { node.rotation.x = -.48-1.19*sin(3*t+phase); };
}

function danceFire(p,v) {
  const ring = p.joint('circle');
  ring.pose = (node,t) => { node.rotation.y = t*.67; };
  for (let i=0; i<5; i++) {
    const a = i*TAU/5;
    dancer(ring,i+v,216*sin(a),216*cos(a),a+PI,true);
  }
}

function festival(p,v) {
  for (let i=-1; i<=1; i++) dancer(p,i+1+v,164*i,158-78*Math.abs(i),-i*.41,false);
  p.box(oak,0,153,-190,19,306,19);
  p.box(wood,0,267,-190,440,11,13);
  p.lathe(gold,0,-190,4,[[292,15],[310,15],[330,3]]);
  const lamps = p.joint('paper lanterns');
  lamps.glow = true;
  for (const x of [-190,-94,94,190]) {
    p.beam(gold,[x,180,-190],[x,267,-190],6,6,3);
    lamps.lathe(Math.abs(x)>100 ? 0xff5341 : 0xffc755,x,-190,5,
      [[196,17],[223,29],[250,17]]);
  }
  for (const x of [-143,-46,46,143]) {
    const color = Math.abs(x)>100 ? teal : red;
    const a = [x-21,265,-190], b = [x+21,265,-190], tip = [x,213,-181];
    p.face(color,a,b,tip);
    p.face(color,b,a,tip);
  }

  const drum = new Part(), colors = outfit(v,navy);
  person(drum,colors);

  drum.lathe(red,0,54,5,[[41,35],[94,35]]);
  for (const y of [43,94]) drum.lathe(cream,0,54,5,[[y-4,38],[y+4,38]]);
  p.stamp(drum,-108,0,-90,.24);
  const drummer = p.joint('drummer',-108,0,-90,.24);
  for (const s of sides) {
    const stick = drummer.joint('drumstick',s*27,94);
    stick.beam(navy,[0,0,0],[0,12,32],12,10);
    stick.box(colors.skin,0,12,32,16,16,16);
    stick.beam(straw,[2*s,15,22],[-13*s,4,67],4);
    stick.pose = (node,t) => { node.rotation.x = -.55-.55*s*sin(9*t); };
  }

  const flute = p.joint('flutist',118,0,-88,-.31);
  const player = outfit(v+1,teal);
  person(flute,player,'bun',true);
  flute.beam(straw,[-24,111,30],[94,111,30],5);
  for (const [shoulder,x] of [[-25,6],[25,44]]) {
    flute.beam(teal,[shoulder,92,0],[x,109,34],12,10);
    flute.box(player.skin,x,110,34,14,14,14);
  }
  flute.pose = (node,t) => { node.rotation.y = -.31+.31*sin(t*3); };
}

function parade(p,v) {
  for (const s of sides) {
    const wave = p.joint('spectator',s*202,0,-54,-s*.45);
    const colors = outfit(v+(s+1)/2);
    person(wave,colors,s>0 ? 'bob' : '',s>0);
    arm(wave,colors,-s);
    const hand = wave.joint('wave',s*27,93);
    hand.beam(colors.shirt,[0,0,0],[s*19,36,5],12,10);
    hand.box(colors.skin,s*19,38,5,16,19,16);
    hand.pose = (node,t) => { node.rotation.z = .7*cos(t*6+s)-s*.21; };
  }

  const child = p.joint('child',82,0,94,-.5,.73);
  const kid = outfit(v+3,pink);
  person(child,kid,'bun',true);
  arm(child,kid,-1);
  arm(child,kid,1,56,93,24);
  const balloons = child.joint('balloons',56,93,24);
  for (const [x,y,z,c] of [[36,191,-39,teal],[-32,212,5,red],[74,234,27,gold],[13,278,0,blue]]) {
    balloons.beam(cream,[0,0,0],[x,y-46,z],2);
    balloons.lathe(c,x,z,7,[[y-51,4],[y-19,37],[y+16,43],[y+42,24],[y+48,11]]);
    balloons.box(white,x-15,y+16,z+35,10,19,6,.17,-.4,-.3);
  }
  balloons.pose = (node,t) => {
    node.rotation.set(.15*sin(t*2),.32*sin(t*1.6),.19*cos(t*2.3));
    node.scale.y = 1+.056*cos(t*3);
  };

  const thrower = p.joint('confetti',-72,0,49,.28);
  const colors = outfit(v+2,navy);
  person(thrower,colors);
  thrower.box(gold,0,139,0,55,8,52);
  const hands = thrower.joint('toss',0,93);
  for (const s of sides) {
    hands.beam(navy,[s*28,0,0],[s*24,0,44],13,11);
    hands.box(colors.skin,s*24,0,44,16,16,16);
  }
  hands.pose = (node,t) => { node.rotation.x = .64-2.05*pulse(t%2.4,.05,1.54,.46); };
  for (let i=0; i<3; i++) {
    const shower = thrower.joint('paper');
    for (let j=0; j<9; j++) {
      const a = j*2.4+i, r = 72+34*(j%3);
      const color = [pink,blue,gold,teal,white][(j+i)%5];
      const x = r*sin(a), y = j*12, z = r*cos(a);
      const paper = [[x-7,y-6,z],[x+4,y-10,z+6],[x+7,y+6,z],[x-4,y+10,z-6]];
      shower.face(color,...paper);
      shower.face(color,...paper.reverse());
    }
    shower.pose = (node,t) => {
      const u = Math.min(1,((t+2.4-.39-i*.095)%2.4)/1.76);
      node.visible = u<1;
      node.position.set(0,132+560*u-680*u*u,19);
      node.scale.setScalar(Math.min(1,.15+2*u,Math.max(.01,6*(1-u))));
      node.rotation.y = i+2*u;
    };
  }
}

function marketStall(p,v) {
  const stripe = [red,teal,blue][v];
  for (const s of sides) {
    p.box(oak,150*s,100,-84,14,200,18);
    p.box(wood,150*s,198,-87,14,11,171,.19);
  }
  p.box(oak,0,211,-148,322,12,12);
  for (let i=-3; i<=3; i++) {
    const x = 50*i, c = i%2 ? stripe : white;
    p.box(c,x,209,-87,50,9,193,.19);
    p.lathe(c,x,7,4,[[161,21,6],[175,35,6],[193,35,6]]);
  }
  p.box(wood,0,29,5,297,58,60);
  p.box(straw,0,61,5,320,9,80);
  for (const y of [10,48]) p.box(oak,0,y,36,300,6,6);
  for (const [x,c] of [[-108,orange],[-39,red],[109,0x91c849]]) {
    p.lathe(oak,x,8,6,[[65,26],[86,34]]);
    p.lathe(straw,x,8,6,[[81,35],[88,35]]);
    for (const s of sides) p.lathe(c,x+s*13,13,5,[[82,12],[99,11]]);
    p.lathe(c,x,0,5,[[90,13],[110,10]]);
  }
  const seller = new Part(), vendor = outfit(v,stripe);
  person(seller,vendor,'bun');
  seller.box(cream,0,78,17,37,43,6);
  arm(seller,vendor,-1);
  p.stamp(seller,2,0,-43,.1);
  const offer = p.joint('offer',32,94,-43);
  offer.beam(stripe,[0,0,0],[0,-8,31],13,11);
  offer.beam(stripe,[0,-8,31],[0,0,64],11,10);
  offer.box(vendor.skin,0,1,65,19,15,18);
  offer.lathe(red,0,66,7,[[8,11],[24,18],[37,12]]);
  offer.box(0x67ad39,5,40,66,16,7,8,0,0,.52);
  const pass = t => .5-.5*cos(t*2);
  offer.pose = (node,t) => {
    node.rotation.set(.12-.34*pass(t),.92*(1-pass(t)),0,'YXZ');
  };
  const buyer = p.joint('buyer',82,0,79,-PI+.46);
  const customer = outfit(v+2);
  person(buyer,customer,'bob',true);
  arm(buyer,customer,-1);
  buyer.box(straw,0,148,0,77,8,69);
  buyer.box(straw,0,157,0,44,17,44);
  const hand = buyer.joint('receive',27,93);
  hand.beam(customer.shirt,[0,0,0],[0,0,54],13,10);
  hand.box(customer.skin,0,0,55,16,16,16);
  hand.pose = (node,t) => { node.rotation.x = 1.27-1.57*pass(t-.24); };
}

function childrenPlay(p,v) {
  const ring = p.joint('chase');
  ring.pose = (node,t) => { node.rotation.y = 1.85*t; };
  for (let i=0; i<3; i++) {
    const a = i*1.67, r = i===1 ? 164 : 144;
    const runner = ring.joint('runner',r*sin(a),0,r*cos(a),a+PI/2,.71);
    const colors = outfit(i+v);
    torso(runner,colors);
    head(runner,colors,i===1 ? 'bun' : '');
    arm(runner,colors,1,40,79,34);
    arm(runner,colors,-1,40,82,-35);
    runner.box(cream,0,97,0,47,8,38);
    runner.box(cream,0,94,-39,20,6,48,-.15,0,.1);
    const stride = t => sin(12*t+i*2);
    runner.pose = (node,t) => {
      node.position.y = 12*stride(t)**2;
      node.rotation.set(.17,a+PI/2+.17*stride(t),.15,'YXZ');
    };
    for (const s of sides) {
      const leg = runner.joint('stride',s*11,50);
      leg.box(navy,0,-20,0,18,43,21);
      leg.box(ink,0,-43,4,19,14,27);
      leg.pose = (node,t) => { node.rotation.x = s*1.03*stride(t); };
    }
  }

  const a = 5.15, fur = [straw,wood,oak][v];
  const dog = ring.joint('dog',144*sin(a),0,144*cos(a),a+PI/2);
  dog.box(fur,0,38,0,36,31,68);
  dog.box(cream,0,40,29,33,35,19);
  dog.box(red,0,52,29,38,9,24);
  dog.box(fur,0,66,38,43,37,38);
  for (const s of sides) dog.box(oak,21*s,69,28,13,30,18,.38,0,.27*s);
  dog.box(cream,0,60,59,26,16,18);
  dog.box(ink,0,65,69,11,8,6);
  dog.box(pink,0,52,65,10,11,5,.41);
  eyes(dog,71,58);
  dog.beam(cream,[0,45,-27],[0,72,-52],8,5);
  dog.pose = (node,t) => {
    node.position.y = 14*sin(12*t)**2;
    node.rotation.x = .21*cos(12*t);
  };
  for (const s of sides) {
    const paws = dog.joint('paws',0,31,s*23);
    for (const x of [-11,11]) paws.box(cream,x,-15,0,11,32,13);
    paws.pose = (node,t) => { node.rotation.x = s*.97*sin(12*t); };
  }
}

function storyteller(p,v) {
  const sage = p.joint('elder',0,0,-101);
  const colors = {...outfit(v,[0x89478d,teal,red][v]), hair:steel};
  person(sage,colors,'bun',true);
  sage.lathe(white,0,21,6,[[79,5],[105,21,14],[117,20,10]]);
  sage.box(white,0,132,25,39,5,4);
  sage.box(cream,0,54,0,57,9,46);
  for (const s of sides) {
    const gesture = sage.joint('gesture',s*27,93);
    gesture.beam(colors.shirt,[0,0,0],[s*23,-4,37],17,13);
    gesture.box(colors.skin,s*25,-4,41,16,19,16);
    gesture.pose = (node,t) => {
      node.rotation.x = .06+1.3*sin(3*t+s*.94);
      node.rotation.y = s*.43*cos(t*2);
    };
  }
  sage.pose = (node,t) => { node.rotation.y = .83*sin(1.5*t); };
  for (const i of [-1.5,-.5,.5,1.5]) {
    const a = i*.73, kid = outfit(i+1.5+v);
    const listener = seated(p,163*sin(a),0,163*cos(a)-48,PI+a,.7,kid,i>0 ? 'bun' : '');
    for (const s of sides) arm(listener,kid,s,26,61,24);
    listener.pose = (node,t) => {
      node.rotation.x = .09+.22*sin(4*t+i)*pulse(t%6,1,4,1);
    };
  }
}

// Woven basket with a bent handle.
function basket(p,x,y,z) {
  p.lathe(wood,x,z,8,[[y,32,25],[y+42,38,31]]);
  for (const h of [9,36]) p.lathe(straw,x,z,8,[[y+h,39,32],[y+h+6,39,32]]);
  for (const s of sides) p.beam(oak,[x+s*33,y+40,z],[x+s*21,y+73,z],4);
  p.beam(oak,[x-21,y+73,z],[x+21,y+73,z],4);
}

function fishing(p,v) {
  const colors = outfit(v);
  const fisher = seated(p,-25,0,-67,0,1,colors);
  fisher.lathe(straw,0,0,10,[[142,48],[149,47],[151,28],[166,21]]);
  fisher.lathe(oak,0,0,8,[[149,29],[155,28]]);
  arm(fisher,colors,-1,23,58,27);
  basket(p,76,0,-61);
  p.beam(steel,[67,34,-64],[61,64,-58],12,6);
  p.box(blue,61,64,-58,21,15,7,0,0,.43);
  const pole = fisher.joint('rod',29,93);
  pole.beam(colors.shirt,[0,0,0],[0,0,44],14,10);
  pole.box(colors.skin,0,1,43,17,17,17);
  pole.beam(oak,[0,0,30],[0,0,77],6);
  pole.beam(straw,[0,0,77],[0,0,232],5,2,6);
  for (const z of [75,147,226]) pole.box(ink,0,0,z,8,8,6);
  pole.beam(iron,[-8,-9,59],[8,-9,59],11,11,8);
  const angle = t => .28+.09*sin(t*3)+.83*pulse(t%6,2,4.8,.85);
  pole.pose = (node,t) => { node.rotation.x = -angle(t); };

  // Keep the line vertical. The float breaks the surface with the sharp tug.
  const line = p.joint('line'), float = p.joint('float');
  line.box(cream,0,-.5,0,1.8,1,1.8);
  float.lathe(red,0,0,6,[[0,3],[8,8],[17,6]]);
  float.lathe(white,0,0,6,[[17,6],[24,3]]);
  const bob = t => 3+2*sin(7*t)+59*pulse(t%6,2.36,4.4,.6);
  line.pose = (node,t) => {
    const a = angle(t);
    node.position.set(4,58+232*sin(a),-67+232*cos(a));
    node.scale.y = node.position.y-bob(t)-21;
  };
  float.pose = (node,t) => { node.position.set(4,bob(t),-67+232*cos(angle(t))); };
}

function picnic(p,v) {
  const border = [red,teal,blue][v];
  p.box(cream,0,2,0,305,4,239);
  for (const s of sides) {
    for (const d of [0,15]) {
      p.box(border,s*(143-d),4.5,0,8,1,239);
      p.box(border,0,5.5,s*(110-d),305,1,8);
    }
  }
  basket(p,-97,5,50);
  p.lathe(white,2,37,10,[[4,29],[9,32]]);
  for (const s of sides) {
    p.lathe(s>0 ? red : orange,s*12,38,6,[[9,9],[19,13],[29,8]]);
    p.box(0x609b31,s*12,31,38,10,4,6,0,0,s*.4);
  }
  const father = outfit(v,blue), mother = outfit(v+1,pink), girl = outfit(v+2,gold);
  const dad = seated(p,-81,5,-65,.8,1,father);
  dad.box(cream,0,78,18,42,8,3);
  arm(dad,father,-1,35,46,-21);
  arm(dad,father,1,26,67,26);
  dad.pose = (node,t) => { node.rotation.x = -.11+.055*sin(t*3); };
  const mom = seated(p,56,5,-72,-.67,1,mother,'bun');
  for (const s of sides) arm(mom,mother,s,23,68,29);
  mom.lathe(white,0,34,7,[[68,12],[86,14]]);
  mom.pose = (node,t) => { node.rotation.y = .25*sin(2*t); };
  const daughter = seated(p,97,5,46,-.58,.67,girl,'bob');
  for (const s of sides) {
    daughter.box(girl.hair,30*s,135,0,16,27,19,0,0,s*.43);
    daughter.box(red,28*s,145,4,15,9,19);
  }
  arm(daughter,girl,-1,24,62,26);
  const hand = daughter.joint('wave',26,93);
  hand.beam(gold,[0,0,0],[22,39,4],13,10);
  hand.box(girl.skin,23,41,4,17,20,17);
  hand.pose = (node,t) => { node.rotation.z = .77*sin(t*8)-.21; };
}

function stargazer(p,v) {
  // Local +Z follows the sight line in plan. The eyepiece is the elevation pivot.
  const observer = p.joint('observer',-66,0,-46,1.02);
  const colors = outfit(v,navy);
  legs(observer);
  torso(observer,colors);
  observer.box(teal,0,99,0,49,11,39);
  observer.box(teal,-14,80,-22,16,46,7,-.15);
  const gaze = observer.joint('gaze',0,123,0);
  const face = new Part();
  head(face,colors);
  face.lathe([red,blue,teal][v],0,0,8,[[137,32,31],[154,31,29],[161,14]]);
  face.box(white,0,163,0,14,14,14);
  gaze.stamp(face,0,-123,0);
  for (const s of sides) arm(observer,colors,s,21,111,32);
  const scope = gaze.joint('telescope',10,0,26);
  for (const [from,to,r,c] of [[0,25,9,ink],[24,44,15,gold],[43,142,22,white],
    [57,66,24,navy],[129,137,24,gold],[141,161,27,navy],[161,164,22,sky]]) {
    scope.beam(c,[0,0,from],[0,0,to],r,r,10);
  }
  scope.beam(iron,[10,18,54],[10,18,98],6,6,6);
  scope.box(blue,0,0,165,18,23,2);
  gaze.pose = (node,t) => { node.rotation.x = -.48-.075*sin(1.6*t); };

  observer.box(iron,10,139,88,24,42,23);
  observer.lathe(gold,10,88,8,[[113,19],[129,19]]);
  for (let i=0; i<3; i++) {
    const a = i*TAU/3;
    const x = 10+sin(a)*65, z = 88+cos(a)*65;
    observer.beam(iron,[10,120,88],[x,4,z],7,4);
    observer.box(ink,x,4,z,12,8,12);
  }

  const child = p.joint('skywatcher',64,0,97,1.02,.72);
  const kid = outfit(v+2,orange);
  person(child,kid,'bun');
  child.box(white,0,87,17,42,8,4);
  arm(child,kid,-1);
  const point = child.joint('look up',28,93);
  point.beam(orange,[0,0,0],[5,0,46],14,9);
  point.box(kid.skin,5,0,46,16,16,17);
  point.box(kid.skin,4,4,59,7,7,15);
  point.pose = (node,t) => { node.rotation.x = .64-1.56*pulse(t%5,.1,4.6,.8)+.09*sin(t*7); };
}
