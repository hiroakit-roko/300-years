// Seasonal vignettes. Coordinates in thousandths of a tile, facing +Z.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

const span = (season,radius) => ({ season, eraMin:0, eraMax:7, radius });
export const SEASONAL = {
  hanami: span(0,.25),
  kite: span(0,.2),
  splash: span(1,.22),
  melon: span(1,.2),
  harvest: span(2,.28),
  leafpile: span(2,.22),
  snowman: span(3,.22),
  snowfight: span(3,.25),
  warmfire: span(3,.2),
};

const builders = { hanami, kite, splash, melon, harvest, leafpile, snowman, snowfight, warmfire };
const { sin, cos, PI } = Math, TAU = 2*PI, sides = [-1,1];
const ink = 0x252338, navy = 0x304872, oak = 0x75402d, wood = 0xb36a36, straw = 0xe9a64b;
const cream = 0xffe2a1, white = 0xfff9ed, red = 0xe33342, pink = 0xfa7698, gold = 0xffbe25;
const orange = 0xff7023, teal = 0x12a28e, blue = 0x3579da, plum = 0x944496, green = 0x6ca638;
const snow = 0xf7fdff, ice = 0xbddff6, sky = 0x6de5ff, steel = 0xb9d7df;
const matte = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),{scale:.004,type:13});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

function ring(x,y,z,w,d,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*TAU/n;
    return [x+w*sin(a), y, z+d*cos(a)];
  });
}

// One flat-shaded vertex buffer per independently moving part.
class Part {
  positions = [];
  colors = [];
  children = [];
  color = new THREE.Color();

  joint(name,x=0,y=0,z=0,yaw=0,scale=1) {
    const child = new Part();
    this.children.push({name,x,y,z,yaw,scale,child});
    return child;
  }

  stamp(part,x,y,z,yaw=0,scale=1,pitch=0) {
    const v = new THREE.Vector3(), p = part.positions;
    const rot = new THREE.Euler(pitch,yaw,0,'YXZ');
    for (let i=0; i<p.length; i+=3) {
      v.fromArray(p,i).applyEuler(rot).multiplyScalar(scale);
      this.positions.push(x+v.x,y+v.y,z+v.z);
    }
    this.colors.push(...part.colors);
  }

  face(color,a,b,c,d) {
    const rgb = this.color.setHex(color).toArray();
    this.positions.push(...a,...b,...c);
    this.colors.push(...rgb,...rgb,...rgb);
    if (d) {
      this.positions.push(...a,...c,...d);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  sheet(color,a,b,c,d) {
    this.face(color,a,b,c,d);
    this.face(color,c,b,a);
    if (d) this.face(color,d,c,a);
  }

  // Single-point end sections let cones and rounded shapes share the same loft.
  loft(color,sections) {
    if(!this.hard) sections=organic(0,sections,2,2)[1];
    const first = sections[0], last = sections.at(-1);
    for (let k=1; k<sections.length; k++) {
      const a = sections[k-1], b = sections[k], n = Math.max(a.length,b.length);
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        if (a.length===1) this.face(color,a[0],b[j],b[i]);
        else if (b.length===1) this.face(color,a[i],a[j],b[0]);
        else this.face(color,a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<first.length; i++) this.face(color,first[0],first[i],first[i-1]);
    for (let i=2; i<last.length; i++) this.face(color,last[0],last[i-1],last[i]);
  }

  lathe(color,x,z,n,sections) {
    this.loft(color,sections.map(([y,w,d=w]) => ring(x,y,z,w,d,w ? n : 1)));
  }

  ball(color,x,y,z,w,h=w,d=w,n=6) {
    this.lathe(color,x,z,n,[[y-h,0],[y-.62*h,.8*w,.8*d],[y,w,d],
      [y+.62*h,.8*w,.8*d],[y+h,0]]);
  }

  gem(color,x,y,z,w,h=w,d=w) {
    this.lathe(color,x,z,4,[[y-h,0],[y,w,d],[y+h,0]]);
  }

  box(color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    this.hard=true;
    const rot = new THREE.Euler(rx,ry,rz), p = new THREE.Vector3();
    this.loft(color,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      p.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+p.x,y+p.y,z+p.z];
    })));
    this.hard=false;
  }

  beam(color,start,end,r,tip=r,n=4) {
    const p = new THREE.Vector3(), axis = new THREE.Vector3().fromArray(end);
    axis.sub(p.fromArray(start)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    this.loft(color,[start,end].map(([x,y,z],k) =>
      ring(0,0,0,k ? tip : r,k ? tip : r,k && !tip ? 1 : n).map(point => {
        p.fromArray(point).applyQuaternion(rot);
        return [x+p.x,y+p.y,z+p.z];
      })));
  }

  // Bake fixed descendants bottom-up, retaining their frames for animated joints.
  compile(bake=false) {
    const children = [];
    for (const {child,...mount} of this.children) {
      const fixed = !child.pose && child.glow===this.glow;
      const model = child.compile(fixed);
      if (fixed) {
        const {x,y,z,yaw,scale} = mount;
        this.stamp(child,x,y,z,yaw,scale);
      }
      if (model.geometry || model.children.length || child.pose) children.push({...mount,model});
    }
    let geometry;
    if (this.positions.length && !bake) {
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
      crease(geometry,48);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    return {geometry,material:this.glow ? light : matte,pose:this.pose,children};
  }
}

function instantiate({geometry,material,pose,children},motions) {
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

export function createSeasonal(id) {
  const known = Object.hasOwn(SEASONAL,id);
  const variant = known ? Math.floor(Math.random()*3) : 0;
  const key = known ? id+variant : '?';
  if (!cache.has(key)) {
    const root = new Part();
    if (known) builders[id](root,variant);
    else root.box(orange,0,25,0,50,50,50);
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

function smooth(u) {
  u = Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}

function outfit(i,shirt=[teal,red,blue,gold,plum][i%5]) {
  const skin = [0xffbf84,0xba6746,0xe99461,0xffce96,0x995136][i%5];
  const hair = [oak,ink,0x442831,0xab5129,0x36222c][i%5];
  return {skin,hair,shirt,trim:[gold,teal,red,blue,pink][i%5]};
}

function leg(p,s) {
  p.box(navy,11*s,28,0,18,44,20);
  p.box(ink,11*s,7,4,20,14,27);
}

function torso(p,c,style) {
  p.lathe(c.shirt,0,0,4,[[39,39,30],[98,31,23]]);
  p.box(cream,0,56,0,53,7,41);
  p.lathe(c.skin,0,2,8,[[98,25,23],[143,28,25]]);
  for (const s of sides) {
    const x = s*10;
    p.face(ink,[x-3,119,25],[x+3,119,25],[x+3,128,25],[x-3,128,25]);
    p.face(pink,[x-3,114,25],[x+3,114,25],[x+3,117,25],[x-3,117,25]);
  }
  p.box(c.hair,0,129,-17,48,35,16);
  if (style==='winter') {
    p.lathe(c.shirt,0,0,7,[[136,32,30],[150,30,28],[161,13]]);
    p.box(white,0,138,0,58,8,56);
    p.gem(c.trim,0,165,0,14,11,14);
    p.box(c.trim,0,98,0,53,12,46);
    p.box(c.trim,-13,83,20,14,27,7,.15,0,-.24);
  } else {
    p.box(c.hair,0,146,0,54,18,51);
    p.box(c.hair,-13,138,23,20,11,8,0,0,-.26);
    if (style==='bun') p.box(c.hair,0,152,-23,26,23,25,.47);
    if (style==='bob') for (const s of sides) p.box(c.hair,s*24,123,-4,10,34,36);
  }
}

// Arms are drawn from shoulder to palm in the pivot's local frame.
function reach(p,c,s,x,y,z) {
  p.beam(c.shirt,[27*s,93,0],[x,y,z],14,10);
  p.box(c.skin,x,y,z,16,16,16);
}

function swing(p,c,s,name,dx=0,length=43) {
  const arm = p.joint(name,s*27,93);
  arm.beam(c.shirt,[0,0,0],[dx,0,length],14,10);
  arm.box(c.skin,dx,0,length,16,16,16);
  return arm;
}

function seated(p,x,z,yaw,scale,c,style) {
  const seat = p.joint('seat',x,5,z,yaw,scale);
  for (const s of sides) {
    seat.beam(navy,[10*s,11,0],[18*s,11,43],14,12);
    seat.box(ink,s*18,12,45,18,24,15);
  }
  const body = seat.joint('sitter',0,-35);
  torso(body,c,style);
  return body;
}

function stride(p,s,angle) {
  const foot = p.joint('step',0,49);
  foot.box(navy,11*s,-21,0,18,44,20);
  foot.box(ink,11*s,-42,4,20,14,27);
  foot.pose = (node,t) => { node.rotation.x = s*angle(t); };
}

// Folded two-sided petals and leaves catch the light as they tumble.
function leaf(p,color,x,y,z,r,a) {
  const dx = r*cos(a), dz = r*sin(a);
  const base = [x-dx,y,z-dz], tip = [x+dx,y+3,z+dz];
  for (const s of sides) p.sheet(color,base,[x-s*dz*.64,y+r*.38,z+s*dx*.64],tip);
}

function hanami(p,v) {
  const border = [red,teal,plum][v];
  p.box(cream,0,2,62,304,4,210);
  for (const s of sides) {
    p.box(border,s*139,4.5,62,12,1,210);
    p.box(border,0,5.5,62+s*93,304,1,10);
  }
  p.beam(oak,[-123,0,-99],[-103,139,-94],33,22,6);
  for (const end of [[-171,202,-80],[-30,239,-118],[80,195,-71]]) {
    p.beam(oak,[-105,125,-95],end,19,9,5);
  }
  p.beam(oak,[3,165,-80],[51,228,-26],12,6);
  const blooms = [0xf5769f,0xffadc6,0xffd4df];
  for (const [x,y,z,r,i] of [[-152,212,-86,76,1],[-72,220,-111,93,0],
    [34,234,-115,94,1],[102,206,-71,70,0],[-40,263,-92,96,2],
    [-96,236,-32,68,1],[24,235,-33,76,2]]) {
    p.ball(blooms[i],x,y,z,r,r*.68,r*.85);
  }
  // A few five-petal rosettes on the front of the canopy.
  for (const [x,y,z] of [[-111,239,20],[34,235,25],[116,218,-21]]) {
    for (let i=0; i<5; i++) {
      const a = i*TAU/5;
      const point = (u,r) => [x+r*sin(u),y+r*cos(u),z];
      p.face(0xffedf0,[x,y,z],point(a+.54,11),point(a,17),point(a-.54,11));
    }
    p.face(gold,[x-4,y-4,z+1],[x+4,y-4,z+1],[x+4,y+4,z+1],[x-4,y+4,z+1]);
  }
  for (let i=0; i<11; i++) leaf(p,blooms[i%3],124*sin(4*i),6,64+82*cos(i*2),8,i);
  for (const s of sides) {
    const c = outfit(v+(s>0 ? 1 : 0));
    const adult = seated(p,s*92,13,-s*.85,1,c,s>0 ? 'bun' : '');
    reach(adult,c,s,35*s,51,12);
    const toast = swing(adult,c,-s,'toast',-s*5,52);
    const cup = toast.joint('cup',-s*5,6,52);
    cup.lathe(white,0,0,6,[[0,8],[17,15]]);
    cup.lathe(red,0,0,6,[[12,15],[16,16]]);
    const angle = t => .68-1.54*smooth(.44+.8*sin(2.7*t+s*.19));
    toast.pose = (node,t) => { node.rotation.x = angle(t); };
    cup.pose = (node,t) => { node.rotation.x = -angle(t); };
  }
  const c = outfit(v+2), kid = seated(p,0,83,.08,.72,c,'bob');
  kid.pose = (node,t) => { node.rotation.x = .13*cos(9*t); };
  for (const s of sides) {
    const clap = swing(kid,c,s,'clap');
    clap.pose = (node,t) => {
      node.rotation.set(-.2,s*(.24+.72*sin(t*9)),0);
    };
  }
  for (let i=0; i<4; i++) {
    const petals = p.joint('petals');
    leaf(petals,blooms[i%3],0,0,0,12,i);
    leaf(petals,blooms[(i+1)%3],24,6,16,9,-i);
    petals.pose = (node,t) => {
      const u = (t*.32+i*.25)%1;
      node.position.set(-138+i*75+31*sin(10*u+i),213-201*u,12+112*u+32*cos(12*u+i));
      node.rotation.set(5*u,9*u+i,1.4*sin(13*u+i));
      node.scale.setScalar(Math.min(1,(1-u)*6,u*9));
    };
  }
}

function kite(p,v) {
  const accent = [red,teal,plum][v], c = outfit(v+2);
  const kid = p.joint('runner',-57,0,50,-.86,.72);
  torso(kid,c,'bun');
  kid.box(accent,0,97,0,52,9,41);
  kid.box(accent,0,95,-53,17,6,76,-.1);
  const beat = t => sin(11*t);
  kid.pose = (node,t) => { node.position.y = 8*beat(t)**2; };
  for (const s of sides) stride(kid,s,t => 1.12*beat(t));
  const free = swing(kid,c,-1,'run');
  free.pose = (node,t) => { node.rotation.x = 1.37+.99*beat(t); };
  const pull = swing(kid,c,1,'tug',28);
  pull.box(wood,28,0,43,32,10,11);
  const angle = t => -.59+.49*sin(4*t);
  pull.pose = (node,t) => { node.rotation.x = angle(t); };

  // Cancel the arm pitch at the wrist. The string itself carries the kite.
  const wrist = pull.joint('anchor',28,0,43);
  wrist.pose = (node,t) => { node.rotation.set(-angle(t),.86,0); };
  const string = wrist.joint('string');
  const length = 494;
  string.box(cream,0,length/2,0,3.5,length,3.5);
  string.pose = (node,t) => {
    node.rotation.set(-.35+.09*cos(2.6*t),0,-.19-.32*sin(1.8*t));
  };
  const sail = string.joint('diamond',0,length);
  const tips = [[0,98,0],[-91,14,0],[0,-126,0],[91,14,0]];
  for (let i=0; i<4; i++) {
    sail.sheet([accent,gold,accent,white][i],[0,9,12],tips[i],tips[(i+1)%4]);
    sail.beam(oak,tips[i],tips[(i+1)%4],3);
    sail.beam(cream,tips[i],[0,9,12],3);
  }
  sail.ball(blue,0,9,12,17,17,8);
  sail.pose = (node,t) => {
    node.rotation.set(-.18,.41*sin(2.3*t),.34*cos(t*2.5));
  };
  let tail = sail;
  for (let i=0; i<4; i++) {
    tail = tail.joint('ribbon',0,i ? -49 : -126);
    tail.box(cream,0,-25,0,5,51,4);
    for (const s of sides) tail.sheet(i%2 ? accent : gold,[0,-34,0],[23*s,-21,0],[23*s,-47,0]);
    tail.pose = (node,t) => {
      node.rotation.set(.21*sin(5*t-i),0,.47*sin(6*t-i*1.24));
    };
  }
  // Spring flowers underfoot.
  for (let i=0; i<7; i++) {
    const x = sin(i*4)*124, z = 92*cos(i*2);
    p.beam(green,[x,0,z],[x+4,20,z],3);
    leaf(p,green,x,5,z,12,i);
    for (let j=0; j<5; j++) {
      const a = j*TAU/5;
      p.gem(i%2 ? pink : white,x+4+8*sin(a),20,z+8*cos(a),8,6,8);
    }
    p.gem(gold,x+4,22,z,7);
  }
}

function splash(p,v) {
  // Tapered staves, two hoops, and an inset blue surface.
  const bottom = ring(0,0,0,72,72,14), rim = ring(0,50,0,86,86,14);
  const inside = ring(0,50,0,76,76,14);
  for (let i=0; i<rim.length; i++) {
    const j = (i+1)%rim.length;
    p.face(i%2 ? straw : wood,bottom[i],bottom[j],rim[j],rim[i]);
    p.face(cream,rim[i],rim[j],inside[j],inside[i]);
  }
  for (const y of [9,37]) p.lathe(oak,0,0,14,[[y,74+y*.28],[y+6,76+y*.28]]);
  p.lathe(0x18bce6,0,0,14,[[44,80],[49,78]]);
  for (let i=0; i<3; i++) {
    const a = i*TAU/3, x = sin(a), z = cos(a), c = outfit(v+i);
    const kid = p.joint('bather',-104*x,0,-104*z,a,.72);
    for (const s of sides) leg(kid,s);
    torso(kid,c,['bun','bob',''][i]);
    kid.box(white,0,138,0,56,7,55);
    const arms = kid.joint('scoop',0,93);
    for (const s of sides) {
      arms.beam(c.shirt,[s*27,0,0],[s*17,0,48],14,10);
      arms.box(c.skin,s*17,0,48,17,17,17);
    }
    const phase = t => (t*.59+i/3)%1;
    arms.pose = (node,t) => {
      const u = phase(t);
      node.rotation.x = .65-1.83*(smooth(u/.18)-smooth((u-.33)/.5));
    };
    const spray = p.joint('spray');
    for (let j=0; j<8; j++) {
      spray.gem([sky,0x14abff,white][j%3],28*sin(4*j),j*6-20,26*cos(5*j),7+j%4,12,8);
    }
    spray.pose = (node,t) => {
      const u = Math.min(1,((phase(t)+.94)%1)/.65);
      // Aim across the tub at the next child in the circle.
      const r = 127*u-75, side = 90*u;
      node.position.set(x*r+side*z,58+403*u*(1-u)+16*u,z*r-side*x);
      node.rotation.y = a+3*u;
      node.scale.setScalar(Math.min(1,.1+3*u,6*(1-u)));
      node.visible = u<1;
    };
    p.box(white,38*x,50,38*z,31,1.5,5,0,a);
    p.lathe(sky,117*sin(a+.8),117*cos(a+.8),7,[[0,38,22],[3,34,20]]);
  }
}

function wedge(p,x,y,z) {
  p.box(0x208647,x,y,z,42,7,14);
  p.box(cream,x,y+4,z,40,4,14);
  p.loft(0xff4248,[[[x+19,y+6,z+7],[x+19,y+6,z-7],[x-19,y+6,z-7],[x-19,y+6,z+7]],
    [[x,y+30,z+6],[x,y+30,z-6],[x-1,y+30,z-6],[x-1,y+30,z+6]]]);
  for (const s of sides) p.box(ink,x+s*7,y+12,z,3,4,15);
}

function melon(p,v) {
  const stripe = [teal,blue,red][v];
  for (const s of sides) {
    p.box(wood,151*s,96,-77,13,192,13);
    p.box(oak,151*s,191,-67,11,10,144,.19);
  }
  p.box(oak,0,190,-76,322,11,12);
  for (let i=-3; i<=3; i++) {
    const color = i%2 ? stripe : white, x = i*48;
    p.box(color,x,198,-65,48,7,151,.19);
    p.lathe(color,x,9,4,[[160,18,5],[168,34,5],[185,34,5]]);
  }
  p.box(0xe9bc71,0,2,12,270,4,166);
  p.box(wood,0,10,58,150,11,71);
  p.box(cream,0,16,58,150,4,71);
  // A striped half melon, cut side up, with seeds on the exposed flesh.
  const base = ring(-20,18,57,20,20,12), mid = ring(-20,32,57,35,35,12);
  const rim = ring(-20,54,57,40,40,12);
  for (let i=0; i<12; i++) {
    const color = i%2 ? green : 0x147645, j = (i+1)%12;
    p.face(color,base[i],base[j],mid[j],mid[i]);
    p.face(color,mid[i],mid[j],rim[j],rim[i]);
  }
  p.lathe(cream,-20,57,12,[[52,40],[55,40]]);
  p.lathe(red,-20,57,12,[[55,36],[56,36]]);
  for (let i=0; i<8; i++) {
    const a = i*PI/4, x = -20+22*sin(a), z = 57+22*cos(a);
    p.face(ink,[x-2,57,z-3],[x-2,57,z+3],[x+2,57,z+3],[x+2,57,z-3]);
  }
  wedge(p,44,22,64);

  for (const s of sides) {
    const c = outfit(v+(s>0 ? 1 : 0));
    const sitter = seated(p,s*74,-15,-s*.49,1,c,s>0 ? 'bun' : '');
    const bite = swing(sitter,c,s,'bite',-s*19,41);
    wedge(bite,-s*19,5,41);
    bite.pose = (node,t) => {
      const u = .5+.5*sin(2.3*t+s);
      node.rotation.x = .67-.87*smooth(1.4*u);
    };
    if (s>0) {
      const fan = swing(sitter,c,-1,'fan',-9);
      fan.box(wood,-9,15,43,5,46,5);
      fan.beam(white,[-9,49,40],[-9,49,46],31,31,10);
      fan.beam(red,[-9,53,46],[-9,53,48],13,13,8);
      for (let j=-2; j<=2; j++) fan.face(straw,[-9,20,47],[-7+j*11,41,47],[-11+j*11,41,47]);
      fan.pose = (node,t) => { node.rotation.set(.25+.55*sin(8*t),-.31,.12); };
    } else {
      const cut = swing(sitter,c,1,'slice',-2,46);
      cut.box(oak,-2,0,51,7,8,31);
      cut.box(steel,-2,-4,85,4,15,47);
      cut.pose = (node,t) => {
        node.rotation.set(.13-.54*Math.max(0,sin(4.6*t)),-.23,0,'YXZ');
      };
    }
  }
}

// A tied sheaf with a flared base and individual ears of grain.
function sheaf(p) {
  p.lathe(straw,0,0,5,[[0,31],[36,18],[80,29]]);
  p.lathe(oak,0,0,4,[[31,25],[42,25]]);
  for (let i=0; i<5; i++) {
    const a = i*TAU/5, x = sin(a), z = cos(a);
    p.beam(i%2 ? gold : cream,[18*x,66,18*z],[32*x,105+i%3*7,32*z],14,0,3);
  }
}

function harvest(p,v) {
  const wheat = new Part();
  sheaf(wheat);
  const stack = new Part();
  for (const x of [-60,0,60]) stack.stamp(wheat,x,31,-52,0,1,PI/2);
  for (const x of [-30,30]) stack.stamp(wheat,x,80,-52,0,1,PI/2);
  p.stamp(stack,-99,0,-100,.83);

  p.lathe(wood,-153,19,7,[[0,29],[44,41]]);
  p.lathe(straw,-153,19,7,[[36,41],[46,43]]);
  p.lathe(oak,-153,19,7,[[46,36],[47,36]]);
  for (const s of sides) p.beam(wood,[-153+s*36,41,19],[-153+s*21,81,19],5);
  p.beam(wood,[-174,81,19],[-132,81,19],5);
  for (const [x,z,r] of [[-125,99,36],[-63,111,29],[-79,59,23]]) {
    const base = ring(x,1,z,r*.62,r*.62,8), belly = ring(x,r*.72,z,r,r,8);
    const top = ring(x,r*1.42,z,r*.62,r*.62,8);
    for (let i=0; i<8; i++) {
      const color = i%2 ? orange : 0xff9220, j = (i+1)%8;
      p.face(color,base[i],base[j],belly[j],belly[i]);
      p.face(color,belly[i],belly[j],top[j],top[i]);
      p.face(color,top[i],top[j],[x,r*1.29,z]);
    }
    p.box(0x597232,x,r*1.55,z,10,21,10,0,0,.28);
    leaf(p,green,x+11,r*1.46,z,16,.4);
  }

  const c = outfit(v), farmer = p.joint('reaper',118,0,30,-.53);
  for (const s of sides) leg(farmer,s);
  torso(farmer,c);
  farmer.lathe(straw,0,0,8,[[142,49],[149,48],[151,28],[167,21]]);
  reach(farmer,c,1,42,65,19);
  const reap = swing(farmer,c,-1,'sickle',0,50);
  reap.box(oak,0,0,64,10,10,57);
  // Silver crescent in the plane of the sweep.
  for (let i=0; i<7; i++) {
    const a = i*.43, b = a+.43;
    const point = (u,r) => [30-r*cos(u),0,89+r*sin(u)];
    reap.sheet(steel,point(a,36),point(a,22+i*1.7),point(b,23.7+i*1.7),point(b,36));
  }
  reap.pose = (node,t) => {
    const sweep = sin(3.7*t);
    node.rotation.set(.27+.44*Math.max(0,cos(3.7*t)),.82*sweep,0,'YXZ');
  };
  for (let i=0; i<6; i++) {
    const x = 5+20*i, z = 132+12*sin(5*i);
    p.beam(straw,[x,0,z],[x-6,53,z],4,3,3);
    p.beam(gold,[x-6,49,z],[x-11,82+i%3*6,z],10,0,3);
  }

  const d = outfit(v+1), carrier = p.joint('carrier',69,0,-111,-.46);
  torso(carrier,d,'bun');
  carrier.stamp(wheat,-51,79,37,PI/2,1,PI/2);
  for (const s of sides) {
    reach(carrier,d,s,s*30,65,42);
    stride(carrier,s,t => .74*sin(7*t));
  }
  carrier.pose = (node,t) => {
    node.position.y = 7*sin(7*t)**2;
    node.rotation.z = .11*cos(7*t);
  };
}

function leafpile(p,v) {
  const autumn = [gold,orange,0xd33c21,0xff9d1b,0xb84b22];
  const edge = ring(0,0,37,120,96,12), ridge = ring(6,48,37,67,48,12);
  for (let i=0; i<12; i++) {
    const j = (i+1)%12;
    p.face(autumn[i%5],edge[i],edge[j],ridge[i]);
    p.face(autumn[(i+3)%5],edge[j],ridge[j],ridge[i]);
    p.face(autumn[(i+1)%5],ridge[i],ridge[j],[0,72,37]);
  }
  for (let i=0; i<75; i++) {
    const a = i*2.4, r = Math.sqrt(i/75);
    const y = Math.max(2,73-51*r-77*Math.max(0,r-.42));
    leaf(p,autumn[i%5],150*r*sin(a),y,37+115*r*cos(a),15+i%9,a+.9);
  }
  const c = outfit(v), adult = p.joint('sweeper',-40,0,-119,.26);
  for (const s of sides) leg(adult,s);
  torso(adult,c,'bun');
  const broom = adult.joint('broom',0,94);
  for (const s of sides) {
    broom.beam(c.shirt,[27*s,0,0],[0,s*15-8,37-s*11],14,11);
    broom.box(c.skin,0,s*15-8,37-s*11,16,16,16);
  }
  broom.beam(oak,[0,32,7],[0,-74,89],5);
  for (let i=-2; i<=2; i++) {
    broom.beam(i%2 ? straw : gold,[i*4,-63,81],[i*13,-91,112],7,10);
  }
  broom.box(red,0,-68,86,32,8,15,-.8);
  broom.pose = (node,t) => { node.rotation.y = .81*sin(3.6*t); };

  for (const s of sides) {
    const d = outfit(v+(s>0 ? 1 : 2));
    const kid = p.joint('dive',0,0,0,-s*1.4,.72);
    torso(kid,d,s>0 ? 'bob' : '');
    for (const side of sides) {
      leg(kid,side);
      reach(kid,d,side,side*49,129,24);
    }
    const phase = t => (t*.38+(s>0 ? .5 : 0))%1;
    kid.pose = (node,t) => {
      const u = phase(t), hop = Math.min(1,u/.34);
      const dive = smooth(hop)-smooth((u-.56)/.35);
      node.position.set(s*(159-71*dive),4+36*dive+93*4*hop*(1-hop),27+s*34);
      node.rotation.x = 1.38*dive;
    };
    for (let j=0; j<2; j++) {
      const burst = p.joint('flying leaves');
      for (let i=0; i<9; i++) {
        leaf(burst,autumn[(i+j)%5],56*sin(i*2.4),i*6-20,50*cos(i*2.4),14,i);
      }
      burst.pose = (node,t) => {
        const u = Math.min(1,((phase(t)+.69-j*.052)%1)/.43);
        node.position.set(s*(20+65*u),54+4*u*(1-u)*(126-41*j),37+s*30);
        node.rotation.set(2*u,5*u*s,j+3*u);
        node.scale.setScalar(Math.min(1,.25+4*u,4*(1-u)));
        node.visible = u<1;
      };
    }
  }
}

function snowman(p,v) {
  p.ball(ice,0,4,-20,105,6,86,10);
  p.ball(snow,0,54,-25,65,59,60,10);
  p.ball(snow,0,139,-25,48,46,46,10);
  p.lathe(red,0,-25,10,[[92,46],[107,47]]);
  p.box(red,25,80,19,20,56,11,.35,0,.31);
  p.box(white,32,59,26,21,6,12,.35,0,.31);
  for (const s of sides) {
    p.box(ink,s*16,147,16,10,11,9);
    p.beam(oak,[s*45,69,-25],[s*103,113,-25],5,4);
    p.beam(oak,[s*86,100,-25],[s*88,122,-25],4,3);
  }
  p.beam(orange,[0,133,15],[8,131,59],10,0,7);
  for (let i=-2; i<=2; i++) p.box(ink,i*7,117+i*i,13,5,5,6);
  for (const y of [42,69]) p.box(ink,0,y,31,11,11,9);
  const hat = p.joint('bucket',0,171,-25);
  hat.lathe([blue,teal,plum][v],0,0,8,[[0,38],[6,38],[7,32],[42,25]]);
  hat.lathe(white,0,0,8,[[32,29],[37,28]]);

  const c = outfit(v), cheer = p.joint('cheer',118,0,36,-1.15,.72);
  torso(cheer,c,'winter');
  const arms = cheer.joint('hooray',0,93);
  for (const s of sides) {
    leg(cheer,s);
    arms.beam(c.shirt,[27*s,0,0],[52*s,0,42],14,10);
    arms.box(c.trim,s*52,0,42,18,19,18);
  }
  cheer.pose = (node,t) => { node.position.y = 34*Math.max(0,sin(t*6)); };
  arms.pose = (node,t) => { node.rotation.x = -.48-1.05*sin(t*6+.38); };

  const d = outfit(v+1), push = p.joint('push',-128,0,67,1.25);
  const kid = push.joint('roll',0,0,0,0,.72);
  const lean = kid.joint('lean',0,48);
  const body = lean.joint('coat',0,-48);
  torso(body,d,'winter');
  for (const s of sides) {
    stride(kid,s,t => .51*cos(9*t));
    reach(body,d,s,22*s,67,45);
  }
  lean.pose = (node,t) => { node.rotation.x = .44+.07*sin(4*t); };
  const ball = push.joint('snowball',0,32,65);
  ball.ball(snow,0,0,0,33,33,33,9);
  for (let i=0; i<5; i++) ball.gem(ice,11*sin(i*4),30*sin(i*1.26),30*cos(i*1.26),8);
  const roll = t => 33*sin(2.1*t);
  push.pose = (node,t) => { node.position.set(-128+sin(1.25)*roll(t),0,67+cos(1.25)*roll(t)); };
  ball.pose = (node,t) => { node.rotation.x = roll(t)/33; };
}

function snowfight(p,v) {
  for (const s of sides) {
    for (let i=-1; i<=1; i++) {
      p.box(ice,94*s,17,i*54,39,34,53);
      p.box(snow,94*s,37,i*54,42,12,54);
      p.gem(snow,95*s,43,i*54,31,10+i*3,38);
    }
  }
  for (let i=0; i<3; i++) {
    const s = i===1 ? 1 : -1, z = (i-1)*68, c = outfit(v+i);
    const kid = p.joint('thrower',153*s,0,z,-s*PI/2,.72);
    torso(kid,c,'winter');
    for (const side of sides) leg(kid,side);
    reach(kid,c,-1,-35,78,34);
    const arm = swing(kid,c,1,'throw',9);
    const phase = t => (t*.42+i/3)%1;
    arm.pose = (node,t) => {
      const u = phase(t);
      node.rotation.x = .83-3.33*smooth(u/.21)+3.33*smooth((u-.23)/.16);
    };
    kid.pose = (node,t) => {
      const u = phase(t);
      node.scale.y = .72-.28*(smooth((u-.52)/.12)-smooth((u-.81)/.18));
    };
    const ready = arm.joint('windup',9,0,43);
    ready.ball(snow,0,0,0,17,17,17,5);
    ready.pose = (node,t) => { node.visible = phase(t)<.32 || phase(t)>.79; };
  }

  // Throws are spaced a third of a cycle apart. Reuse the ball and impact
  // across the three lanes, with the spray trailing the flight by .33 cycles.
  const lane = (t,start) => (t*.42+1-start)%1*3;
  const shot = p.joint('lob');
  shot.ball(snow,0,0,0,13);
  shot.pose = (node,t) => {
    const k = lane(t,.32), i = (3-Math.floor(k))%3, s = i===1 ? 1 : -1;
    const launch = (i-1)*68+s*26, target = i===1 ? -60 : 0;
    const u = k%1;
    node.position.set(s*(126-206*u),82-36*u+435*u*(1-u),launch+(target-launch)*u);
  };
  const puff = p.joint('impact');
  for (let j=0; j<6; j++) puff.gem(snow,21*sin(4*j),j*7,24*cos(j),7);
  puff.pose = (node,t) => {
    const k = lane(t,.32+1/3), right = Math.floor(k)===2;
    const u = Math.min(1,(k%1)*1.75);
    node.visible = u<1;
    node.position.set(right ? -80 : 80,44+151*u*(1-u),right ? -60 : 0);
    node.scale.setScalar(Math.min(.3+3*u,3*(1-u)));
  };
}

function warmfire(p,v) {
  for (let i=0; i<9; i++) {
    const a = i*TAU/9;
    p.gem(i%2 ? 0x776878 : 0x958884,54*sin(a),9,54*cos(a),24,14,22);
  }
  for (const s of sides) {
    p.beam(oak,[-38,13,s*28],[38,13,-s*28],13,13,6);
    p.beam(wood,[s*26,13,33],[0,44,-19],12,11,6);
  }
  for (let i=0; i<2; i++) {
    const fire = p.joint('flames',0,19);
    fire.glow = true;
    for (let j=0; j<5; j++) {
      const a = j*TAU/5+i*.6, x = (16+9*i)*sin(a), z = (16+9*i)*cos(a);
      fire.loft(i ? 0xffbb1a : 0xff5013,[ring(x,0,z,12,12,5),ring(x,21,z,19,19,5),
        [[x*.52+9,99-36*i+17*cos(j*4),z*.61]]]);
    }
    for (let j=0; j<4; j++) {
      fire.gem(i ? cream : gold,23*sin(4*j+i),83+14*j,24*cos(j+i),4,7,4);
    }
    fire.pose = (node,t) => {
      node.scale.y = .84+.2*sin(10*t+i*PI)+.11*sin(17*t+i);
      node.rotation.z = .13*sin(6*t+i);
    };
  }
  for (let i=0; i<3; i++) {
    const a = (i-1)*1.82, c = outfit(v+i);
    const person = p.joint('warming',-105*sin(a),0,-105*cos(a),a);
    torso(person,c,'winter');
    leg(person,-1);
    const boot = person.joint('stamp');
    leg(boot,1);
    boot.pose = (node,t) => {
      const lift = Math.max(0,sin(6*t+i*2));
      node.position.set(0,16*lift,8*lift);
    };
    for (const s of sides) {
      const arm = swing(person,c,s,'rub',-19*s,47);
      arm.pose = (node,t) => {
        const rub = smooth(.5+.8*cos(2.7*t+i*2));
        node.rotation.x = .25-.55*rub+s*.21*rub*sin(13*t+i);
        node.rotation.y = s*.38*(1-rub);
      };
    }
  }
}
