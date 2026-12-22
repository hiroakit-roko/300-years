// Fire vignettes, in thousandths of a tile. The fire is ahead (+Z).
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

export const FIRESCENES = {
  brigade: { eraMin:0, eraMax:3, radius:.4 },
  pump:    { eraMin:4, eraMax:7, radius:.4 },
  gawk:    { eraMin:0, eraMax:7, radius:.3 },
};

const builders = { brigade, pump, gawk };
const { sin, cos, PI } = Math, TAU = 2*PI, sides = [-1,1];
const ink = 0x252338, navy = 0x304872, oak = 0x75402d, wood = 0xb36a36, straw = 0xe9a64b;
const cream = 0xffe2a1, white = 0xfff9ed, red = 0xe33342, pink = 0xfa7698, gold = 0xffbe25;
const teal = 0x12a28e, blue = 0x3579da, plum = 0x944496, brass = 0xe99428;
const water = 0x14baff, sky = 0x65edff, foam = 0xeaffff;
const matte = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),{scale:.004,type:13});
const cache = new Map();

function ring(x,y,z,w,d,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*TAU/n;
    return [x+w*sin(a),y,z+d*cos(a)];
  });
}

// Only moving joints get a separate buffer. Stamp fixed details into the parent.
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
    const v = new THREE.Vector3(), rot = new THREE.Euler(pitch,yaw,0,'YXZ');
    for (let i=0; i<part.positions.length; i+=3) {
      v.fromArray(part.positions,i).applyEuler(rot).multiplyScalar(scale);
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

  // A separate color per band, or per panel for staves and hair.
  loft(color,sections) {
    if(!this.hard) [color,sections]=organicBands(color,sections);
    const first = sections[0], last = sections.at(-1);
    const bands = Array.isArray(color) ? color : sections.slice(1).map(() => color);
    for (let k=1; k<sections.length; k++) {
      const a = sections[k-1], b = sections[k], n = Math.max(a.length,b.length);
      const band = bands[k-1];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n, c = Array.isArray(band) ? band[i%band.length] : band;
        if (a.length===1) this.face(c,a[0],b[j],b[i]);
        else if (b.length===1) this.face(c,a[i],a[j],b[0]);
        else this.face(c,a[i],a[j],b[j],b[i]);
      }
    }
    const base = Array.isArray(bands[0]) ? bands[0][0] : bands[0];
    for (let i=2; i<first.length; i++) this.face(base,first[0],first[i],first[i-1]);
    for (let i=2; i<last.length; i++) this.face(bands.at(-1),last[0],last[i-1],last[i]);
  }

  lathe(color,x,z,n,sections) {
    this.loft(color,sections.map(([y,w,d=w]) => ring(x,y,z,w,d,w ? n : 1)));
  }

  box(color,x,y,z,w,h,d) {
    this.hard=true;
    this.loft(color,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) =>
      [x+i*w/2,y+s*h/2,z+j*d/2])));
    this.hard=false;
  }

  beam(color,start,end,r,tip=r,n=4) {
    const p = new THREE.Vector3(), axis = new THREE.Vector3().fromArray(end);
    axis.sub(p.fromArray(start)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    this.loft(color,[start,end].map(([x,y,z],k) =>
      ring(0,0,0,k ? tip : r,k ? tip : r,n).map(point => {
        p.fromArray(point).applyQuaternion(rot);
        return [x+p.x,y+p.y,z+p.z];
      })));
  }

  drop(color,x,y,z,r,length) {
    this.loft(color,[[[x,y-length,z]],ring(x,y,z,r,r,4),[[x,y+length,z]]]);
  }

  compile(bake=false) {
    const children = [];
    for (const {child,...mount} of this.children) {
      const fixed = !child.pose;
      const model = child.compile(fixed);
      if (fixed) {
        const {x,y,z,yaw,scale} = mount;
        this.stamp(child,x,y,z,yaw,scale);
      }
      if (!fixed || model.children.length) children.push({...mount,model});
    }
    let geometry;
    if (!bake && this.positions.length) {
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
      crease(geometry,48);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    return {geometry,pose:this.pose,children};
  }
}

function instantiate({geometry,pose,children},motions) {
  const node = geometry ? new THREE.Mesh(geometry,matte) : new THREE.Group();
  if (geometry) node.castShadow = true;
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

export function createFireScene(id) {
  const known = Object.hasOwn(FIRESCENES,id);
  const variant = known ? Math.floor(Math.random()*3) : 0;
  const key = known ? id+variant : '?';
  if (!cache.has(key)) {
    const root = new Part();
    if (known) builders[id](root,variant);
    else root.box(red,0,25,0,50,50,50);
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
  return {skin,hair,shirt};
}

function legs(p,step=0) {
  for (const s of sides) {
    const x = 11*s, z = step*s;
    p.loft([ink,navy],[ring(x,0,z+4,14,20,4),ring(x,14,z,14,15,4),ring(x,48,0,13,14,4)]);
  }
}

// Local origin at the chin, so a backward tilt makes the eyes follow the fire.
function head(p,{skin,hair},helmet) {
  const panels = [skin,hair,hair,hair,hair,hair,skin,skin];
  p.lathe([panels,hair],0,1,8,[[0,26,25],[40,30,26],[58,26,24]]);
  for (const s of sides) {
    const x = 9*s;
    p.face(ink,[x-3,21,25],[x+3,21,25],[x+3,30,25],[x-3,30,25]);
    p.face(pink,[x-3,16,25],[x+3,16,25],[x+3,19,25],[x-3,19,25]);
  }
  if (helmet) {
    p.lathe(helmet,0,1,8,[[37,39,40],[44,38,39],[67,19,19]]);
    p.face(gold,[-7,50,34],[7,50,34],[6,62,24],[-6,62,24]);
  } else {
    p.face(hair,[-12,42,26],[-9,33,26],[6,42,26]);
  }
}

// Waist pivot at 48, shoulder line at 93.
function coat(p,c,belt=cream) {
  p.lathe([belt,c.shirt],0,0,4,[[-9,39,30],[-2,38,29],[52,31,24]]);
}

function reach(p,c,s,x,y,z) {
  p.beam(c.shirt,[s*25,0,0],[x,y,z],14,10);
  p.box(c.skin,x,y,z,16,16,16);
}

function wavingArms(p,c) {
  const arms = p.joint('waving',0,93);
  for (const s of sides) reach(arms,c,s,51*s,0,45);
  arms.pose = (node,t) => {
    node.rotation.set(-.61-1.08*sin(10*t),0,.22*cos(10*t),'ZXY');
  };
}

function tub(p) {
  const staves = [wood,straw], x = 20, z = -309;
  p.lathe([oak,staves,oak,staves,cream,water],x,z,10,
    [[0,71],[9,73],[36,81],[44,83],[54,86],[54,77],[51,76]]);
  for (const [dx,dz,w] of [[20,-28,20],[36,-17,11]]) {
    const a = x+dx, b = z+dz;
    p.face(foam,[a-w,52,b+2],[a+w,52,b+2],[a+w,52,b-2],[a-w,52,b-2]);
  }
}

function bucket(p) {
  const staves = [wood,straw];
  p.lathe([oak,staves,oak,cream,water],0,0,6,
    [[-25,22],[-19,23],[9,28],[15,29],[18,25],[16,24]]);
}

function brigade(p,v) {
  tub(p);
  const x = -42, first = -190, spacing = 122, reachZ = 72;
  const angle = Math.acos(spacing/(2*reachZ));
  // One beat per handoff. Neighbours turn in opposite directions, with
  // their palms meeting halfway between them at each end of the stroke.
  const beat = t => t*1.6;
  function turn(i,u) {
    const f = smooth(u) - smooth(u-1);
    if (i===3) return PI-angle - (PI-angle)*(smooth(u/.62)-smooth((u-1)/.9));
    return PI-angle - (PI-2*angle)*f;
  }
  function lean(i,u) {
    if (i===3) return -.44*smooth((u-.2)/.37)+.66*smooth((u-.57)/.28)-.22*smooth(u-1);
    const dip = i===0 ? .51*(1-smooth(u/.36)+smooth((u-1.6)/.4)) : 0;
    return dip-.2*sin(PI*u);
  }

  for (let i=0; i<4; i++) {
    const z = first+i*spacing, c = outfit(i+v);
    legs(p.joint('feet',x,0,z,PI/2));
    const carrier = p.joint('pass',x,48,z);
    coat(carrier,c);
    head(carrier.joint('head',0,50,0,i===3 ? 0 : -.25),c);
    const arms = carrier.joint('arms',0,45);
    for (const s of sides) reach(arms,c,s,27*s,0,reachZ);
    carrier.pose = (node,t) => {
      const u = (beat(t)+i)%2;
      node.rotation.set(lean(i,u),turn(i,u),0,'YXZ');
    };
  }

  // Rotate the hand position about the waist, keeping the water level until the throw.
  const forward = b => reachZ*cos(b)+45*sin(b);
  const height = b => 48+45*cos(b)-reachZ*sin(b);
  const tip = u => 2.08*smooth((u-.48)/.34);
  for (let j=0; j<2; j++) {
    const pail = p.joint('bucket');
    bucket(pail);
    pail.pose = (node,t) => {
      const k = (beat(t)+2*j)%4, i = Math.floor(k), u = k-i;
      const a = turn(i,u), b = lean(i,u);
      const r = forward(b);
      node.position.set(x+r*sin(a),height(b),first+i*spacing+r*cos(a));
      node.rotation.x = i===3 ? tip(u) : 0;
      node.scale.setScalar(smooth(k/.16)*smooth((4-k)/.2));
    };
  }

  // Successive sheets break into a widening fan of blue and white droplets.
  for (let j=0; j<3; j++) {
    const burst = p.joint('splash');
    const release = .64+.085*j, pitch = lean(3,release), tilt = tip(release);
    const y = height(pitch)+18*cos(tilt), z = first+3*spacing+forward(pitch)+18*sin(tilt);
    const arc = 530-49*j, rise = 155-y, run = 545-z;
    for (let i=0; i<4; i++) {
      burst.drop([sky,water,foam][(i+j)%3],26*(i-1.5),17*cos(i*4+j),20*sin(3*i+j),14-i,21-i);
    }
    if (j===1) burst.drop(sky,0,4,0,22,32);
    burst.pose = (node,t) => {
      const u = Math.min(1,((beat(t)+1-release)%2)/1.04);
      node.position.set(x+25*u*sin(j*4),y+u*(rise+arc*(1-u)),z+run*u);
      node.rotation.x = Math.atan2(run,rise+arc*(1-2*u));
      node.scale.setScalar((.48+.95*u)*smooth((1-u)/.18));
      node.visible = u<1;
    };
  }

  const c = outfit(v+4), child = p.joint('child',137,0,35,-.64,.72);
  legs(child);
  const face = new Part();
  coat(child.joint('coat',0,48),c);
  head(face,c);
  child.stamp(face,0,98,0,0,1,-.24);
  wavingArms(child,c);
}

function cart(p) {
  p.box(red,0,62,0,128,64,178);
  p.box(gold,0,87,0,132,8,182);
  p.box(ink,0,32,0,140,12,187);
  for (const s of sides) {
    for (const z of [-59,59]) {
      p.beam(ink,[s*64,36,z],[s*82,36,z],38,38,8);
      p.beam(brass,[s*82,36,z],[s*87,36,z],24,13,4);
    }
  }
  // Brass pressure chamber and the pivot for the transverse rocker.
  p.lathe([brass,gold,brass,cream],0,-49,8,[[94,30],[106,30],[151,24],[161,26],[176,9]]);
  p.box(brass,0,105,14,33,35,30);
}

function pump(p,v) {
  const base = -105, z = base+14, length = 176, stance = 225;
  cart(p.joint('cart',0,0,base));
  const tilt = t => .245*sin(5.7*t);
  const rocker = p.joint('rocker',0,100,z);
  rocker.box(red,0,0,0,length*2,14,16);
  for (const s of sides) rocker.box(oak,s*length,0,0,13,14,88);
  rocker.pose = (node,t) => { node.rotation.z = tilt(t); };

  const helmet = [red,navy,red][v];
  for (const s of sides) {
    const c = outfit(v+(s>0 ? 1 : 0),helmet===red ? navy : red);
    legs(p.joint('feet',s*stance,0,z,-s*PI/2),8);
    const worker = p.joint('operator',s*stance,48,z,-s*PI/2);
    coat(worker,c,gold);
    head(worker.joint('helmet',0,50),c,helmet);
    const lean = t => .16-.21*s*sin(5.7*t);
    worker.pose = (node,t) => { node.rotation.set(lean(t),-s*PI/2,0,'YXZ'); };

    // Pivot the sleeves at the shoulders and track the actual end of the bar.
    const arms = p.joint('press',s*stance,93,z);
    for (const side of sides) reach(arms,c,side,side*26,0,50);
    arms.pose = (node,t) => {
      const a = tilt(t), b = lean(t);
      const shoulder = 48+45*cos(b), offset = stance-45*sin(b);
      const dy = 100+s*length*sin(a)-shoulder, dz = offset-length*cos(a);
      node.position.set(s*offset,shoulder,z);
      node.rotation.set(-Math.atan2(dy,dz),-s*PI/2,0,'YXZ');
      node.scale.z = Math.hypot(dy,dz)/50;
    };
  }

  const c = outfit(v+2,navy), crew = p.joint('hose crew',0,0,117), face = new Part();
  legs(crew,11);
  coat(crew.joint('coat',0,48),c,gold);
  head(face,c,red);
  crew.stamp(face,0,98,0,0,1,-.21);
  const hands = crew.joint('grip',0,93);
  reach(hands,c,-1,-14,9,58);
  reach(hands,c,1,9,-7,34);

  const hose = [[0,66,-16],[66,14,17],[85,13,98],[45,34,148],[5,85,151]];
  for (let i=1; i<hose.length; i++) p.beam(ink,hose[i-1],hose[i],13,13);
  p.beam(brass,[4,85,151],[-8,117,198],17,10,6);
  p.beam(gold,[-8,117,198],[-8,123,207],13,13,5);

  // A solid jet at the nozzle separates into travelling packets of spray.
  const height = u => 123+u*(33+362*(1-u));
  p.beam(sky,[-8,123,207],[-8,height(.18),270],10,7);
  for (let j=0; j<6; j++) {
    const jet = p.joint('jet');
    jet.drop(j%2 ? sky : water,0,0,0,11,26);
    jet.drop(foam,9,18,-6,6,11);
    jet.drop(sky,-12,-17,7,6,9);
    jet.pose = (node,t) => {
      const u = (t*1.68+j/6)%1, slope = 395-724*u;
      node.position.set(-8+14*u*sin(9*t+j),height(u),207+350*u);
      node.rotation.x = Math.atan2(350,slope);
      node.scale.setScalar(smooth(u/.12)*smooth((1-u)/.12));
    };
  }
}

// A small open mouth, a knotted scarf and a fringe on the onlookers.
function onlooker(p,c,accent,bun) {
  head(p,c);
  p.box(ink,0,11,25,8,9,3);
  p.box(c.hair,-12,39,21,17,10,10);
  if (bun) {
    p.lathe(accent,0,-20,6,[[48,15],[56,16]]);
    p.lathe(c.hair,0,-21,7,[[55,14],[63,18],[72,12]]);
  }
}

function gawk(p,v) {
  for (const s of sides) {
    const i = s<0 ? v : v+2;
    const c = outfit(i), accent = [gold,teal,red,cream,blue][i];
    const person = p.joint('watcher',s*86,0,s*16,-s*.29);
    legs(person,6);
    const body = person.joint('look up',0,48);
    coat(body,c);
    body.box(accent,0,49,0,54,11,45);
    body.beam(accent,[14,47,-16],[22,16,-31],12,10);
    body.pose = (node,t) => {
      node.rotation.x = -.13+.07*cos(3*t+s);
      node.rotation.y = .12*sin(2*t+s);
    };
    const face = body.joint('gaze',0,52);
    onlooker(face,c,accent,s>0);
    face.pose = (node,t) => {
      node.rotation.x = -.36+.12*sin(3*t+s);
      node.rotation.y = .22*cos(2*t+s);
    };

    if (s<0) {
      const point = body.joint('point',25,45);
      point.beam(c.shirt,[0,0,0],[6,0,51],15,11);
      point.box(c.skin,6,1,55,17,17,17);
      point.box(c.skin,6,6,70,8,8,19);
      point.pose = (node,t) => {
        node.rotation.set(-.5+.22*cos(4*t)+.08*sin(8*t),-.21+.24*sin(2*t),0,'YXZ');
      };
      body.beam(c.shirt,[-24,45,0],[-39,17,-3],14,12);
      body.beam(c.shirt,[-39,17,-3],[-29,9,19],12,9);
      body.box(c.skin,-29,9,19,16,16,16);
    } else {
      const gasp = body.joint('gasp',0,45);
      for (const side of sides) {
        const elbow = [side*30,-17,21];
        gasp.beam(c.shirt,[side*24,0,0],elbow,14,12);
        gasp.beam(c.shirt,elbow,[side*10,18,33],12,9);
        gasp.box(c.skin,side*10,22,33,18,20,16);
      }
      gasp.pose = (node,t) => {
        node.rotation.x = -.18+.49*smooth(.1+.9*sin(3.8*t))+.05*sin(15*t);
      };
    }
  }

  const c = outfit(v+1,[plum,gold,teal][v]), kid = p.joint('hop',0,0,83,.05,.72);
  legs(kid);
  const body = kid.joint('coat',0,48), face = new Part();
  coat(body,c);
  body.box(red,0,49,0,52,11,43);
  onlooker(face,c,red,false);
  kid.stamp(face,0,99,0,0,1,-.49);
  const jump = t => Math.min(1,(t*1.62)%1/.74);
  kid.pose = (node,t) => {
    const u = jump(t);
    node.position.y = 214*u*(1-u);
    node.scale.y = .72-.12*Math.max(0,cos(TAU*((t*1.62)%1+.13)));
    node.rotation.y = .18*sin(5*t);
  };
  for (const s of sides) {
    const arm = kid.joint('fling',s*25,93);
    arm.beam(c.shirt,[0,0,0],[s*31,0,36],14,10);
    arm.box(c.skin,s*31,0,36,17,17,17);
    arm.pose = (node,t) => {
      node.rotation.x = .74-2.05*sin(PI*jump(t));
      node.rotation.z = .32*s*sin(PI*jump(t));
    };
  }
}
