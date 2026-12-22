// Roadside spectators, in thousandths of a tile. The parade is ahead (+Z).
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

export const CHEERS = {
  cheer_pair:   { eraMin:0, eraMax:7, radius:.3 },
  cheer_family: { eraMin:0, eraMax:7, radius:.3 },
  cheer_kids:   { eraMin:0, eraMax:7, radius:.3 },
};

const builders = { cheer_pair:pair, cheer_family:family, cheer_kids:kids };
const { sin, cos, PI } = Math, sides = [-1,1];
const ink = 0x252338, navy = 0x304872, wood = 0x99502c, cream = 0xffefbf;
const red = 0xed3046, gold = 0xffbd22, teal = 0x0dab91, blue = 0x3876dc, pink = 0xff7b88;
const matte = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),{scale:.004,type:13});
const cache = new Map();

function outfit(i) {
  return {
    skin: [0xffbf84,0xba6746,0xe99461,0xffce96,0x995136][i],
    hair: [0x75402d,ink,0x442831,0xa44928,0x36222c][i],
    shirt:[teal,red,blue,0x9e4eac,gold][i],
    trim: [gold,cream,red,gold,teal][i],
  };
}

function ring(x,y,z,w,d,n=4) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*2*PI/n;
    return [x+w*sin(a),y,z+d*cos(a)];
  });
}

// One flat-shaded buffer per moving joint, including all its fixed details.
class Part {
  positions = [];
  colors = [];
  children = [];
  color = new THREE.Color();

  joint(name,x,y,z,pose) {
    const child = new Part();
    this.children.push({name,x,y,z,pose,child});
    return child;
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

  // Bands may use individual panel colours, e.g. the hair around the face.
  loft(colors,rows) {
    if(!this.hard) [colors,rows]=organicBands(colors,rows);
    const first = rows[0], last = rows.at(-1), n = first.length;
    const tint = (k,i) => Array.isArray(colors[k]) ? colors[k][i] : colors[k];
    for (let k=0; k<rows.length-1; k++) {
      const a = rows[k], b = rows[k+1];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        this.face(tint(k,i),a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<n; i++) {
      this.face(tint(0,0),first[0],first[i],first[i-1]);
      this.face(tint(colors.length-1,0),last[0],last[i-1],last[i]);
    }
  }

  box(color,x,y,z,w,h,d) {
    this.hard=true;
    this.loft([color],sides.map(s => ring(x,y+s*h/2,z,w*Math.SQRT1_2,d*Math.SQRT1_2)));
    this.hard=false;
  }

  beam(color,start,end,r,tip=r) {
    const axis = new THREE.Vector3(...end).sub(new THREE.Vector3(...start)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    this.loft([color],[start,end].map(([x,y,z],k) => {
      const size = k ? tip : r;
      return ring(0,0,0,size,size).map(point => {
        const v = new THREE.Vector3(...point).applyQuaternion(rot);
        return [x+v.x,y+v.y,z+v.z];
      });
    }));
  }

  stamp(part,x,y,z,scale=1,pitch=0) {
    const v = new THREE.Vector3(), axis = new THREE.Vector3(1,0,0);
    for (let i=0; i<part.positions.length; i+=3) {
      v.fromArray(part.positions,i).applyAxisAngle(axis,pitch).multiplyScalar(scale);
      this.positions.push(x+v.x,y+v.y,z+v.z);
    }
    this.colors.push(...part.colors);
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
    const children = this.children.map(({child,...mount}) => ({...mount,model:child.compile()}));
    return {geometry,children};
  }
}

function instantiate({geometry,children},motions) {
  const node = geometry ? new THREE.Mesh(geometry,matte) : new THREE.Group();
  if (geometry) node.castShadow = true;
  for (const {name,x,y,z,pose,model} of children) {
    const child = instantiate(model,motions);
    child.name = name;
    child.position.set(x,y,z);
    motions.push(t => pose(child,t));
    node.add(child);
  }
  return node;
}

export function createCheer(id) {
  const known = Object.hasOwn(CHEERS,id);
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

function legs(p) {
  for (const s of sides) {
    const x = s*11, z = s*6;
    p.loft([ink,navy],[ring(x,0,z+4,14,20),ring(x,14,z,14,15),ring(x,48,0,13,14)]);
  }
}

function coat(p,c) {
  p.loft([c.shirt,cream,c.shirt],[ring(0,39,0,39,30),ring(0,56,0,36,27),
    ring(0,63,0,36,27),ring(0,100,0,31,24)]);
  p.box(c.trim,0,96,0,53,11,44);
  p.face(c.trim,[-13,91,21],[3,79,21],[14,91,21]);
  p.beam(c.trim,[14,96,-16],[27,72,-34],10,8);
}

// Tilt the chin up to keep the smile visible from the town camera.
function head(p,c,y=100,z=0,scale=1,pitch=-.28,tuft=false) {
  const h = new Part(), {skin,hair} = c;
  const panels = [skin,hair,hair,hair,hair,hair,skin,skin];
  h.loft([panels,hair,hair],[ring(0,0,1,26,25,8),ring(0,39,1,30,26,8),
    ring(0,50,1,30,26,8),ring(0,58,1,23,21,8)]);
  for (const s of sides) {
    const x = 10*s;
    h.face(ink,[x-3,21,25],[x+3,21,25],[x+3,30,25],[x-3,30,25]);
    h.face(pink,[x-4,15,25],[x+4,15,25],[x+4,19,25],[x-4,19,25]);
  }
  h.face(ink,[-7,14,25],[-3,7,25],[3,7,25],[7,14,25]);
  h.face(pink,[-4,10,25.5],[-3,7,25.5],[3,7,25.5],[4,10,25.5]);
  h.face(hair,[-12,41,26],[-7,32,26],[5,41,26]);
  h.face(hair,[2,41,26],[9,34,26],[15,41,26]);
  if (tuft) {
    h.loft([c.trim,hair,hair],[ring(0,45,-20,12,12,6),ring(0,54,-22,13,13,6),
      ring(0,60,-24,17,15,6),ring(0,69,-24,10,10,6)]);
  }
  p.stamp(h,0,y,z,scale,pitch);
}

function sleeve(p,c,start,elbow,hand) {
  p.beam(c.shirt,start,elbow,15,12);
  p.beam(c.shirt,elbow,hand,12,10);
  p.box(c.skin,...hand,17,19,16);
}

function wave(p,c,shoulder=23) {
  const arm = p.joint('wave',shoulder,93,4,(node,t) => {
    node.rotation.z = -.21+.56*sin(8*t);
    node.rotation.x = .08*cos(8*t);
  });
  sleeve(arm,c,[23-shoulder,0,0],[15,32,19],[0,67,37]);
  arm.box(c.skin,-9,65,38,6,10,12);
}

function pair(p,v) {
  const a = outfit(v), b = outfit(v+2);
  const clap = p.joint('clapper',-49,0,-22,(node,t) => {
    node.scale.y = .98+.045*cos(13*t);
    node.rotation.y = .13+.1*sin(4*t);
  });
  legs(clap);
  coat(clap,a);
  head(clap,a);
  for (const s of sides) {
    const arm = clap.joint('clap',s*23,93,5,(node,t) => {
      // Brief contact at the top of each beat, then open both arms wide.
      node.rotation.z = s*(.18-.65*Math.max(0,.42-.58*cos(13*t)));
    });
    sleeve(arm,a,[0,0,0],[14*s,34,18],[0,76,23]);
  }

  const friend = p.joint('waver',47,0,22,(node,t) => {
    node.scale.y = .98+.05*sin(9*t);
    node.rotation.y = -.14+.12*cos(4*t);
  });
  legs(friend);
  coat(friend,b);
  head(friend,b,100,0,1,-.3,true);
  sleeve(friend,b,[-23,93,0],[-40,65,9],[-18,78,31]);
  wave(friend,b);
}

// Fold the pennant along its stripe. Wind both sides for views across the road.
function flag(p,s,color) {
  p.beam(wood,[0,-12,0],[0,43,0],4);
  p.box(gold,0,44,0,8,8,8);
  const a = [0,42,0], b = [0,10,0], c = [s*10,14,6], d = [s*10,38,6];
  const tip = [s*44,26,-3], stripe = color===red ? gold : red;
  p.face(stripe,a,b,c,d);
  p.face(stripe,d,c,b,a);
  p.face(color,d,c,tip);
  p.face(color,tip,c,d);
}

function family(p,v) {
  const a = outfit(v), b = outfit(v+2);
  const parent = p.joint('parent',0,0,0,(node,t) => {
    node.rotation.y = .17*sin(4*t);
    node.scale.y = .94+.016*sin(8*t);
  });
  legs(parent);
  coat(parent,a);
  head(parent,a,98,10,.95,-.12);
  wave(parent,a,36);

  // Knees wrap around the neck. The supporting hand and ankle move together.
  for (const s of sides) {
    const knee = [s*33,103,16];
    parent.beam(navy,[s*13,109,-24],knee,13);
    parent.beam(navy,knee,[s*33,80,23],13,10);
    parent.box(ink,s*33,78,27,15,13,21);
  }
  sleeve(parent,a,[-23,92,0],[-49,64,13],[-40,84,30]);

  const rider = parent.joint('rider',0,108,-26,(node,t) => {
    node.rotation.z = .09*sin(7*t);
    node.rotation.x = .09+.06*cos(8*t);
  });
  const body = new Part();
  coat(body,b);
  head(body,b,101,0,1,-.24);
  sleeve(body,b,[23,93,0],[44,85,15],[37,69,38]);
  rider.stamp(body,0,-31,0,.72);
  const arm = rider.joint('pennant',-16,34,0,(node,t) => {
    node.rotation.z = .22+.33*sin(7*t+.6);
    node.rotation.y = .26*cos(7*t);
  });
  arm.beam(b.shirt,[0,0,0],[-39,0,12],11,8);
  arm.box(b.skin,-39,0,12,13,14,13);
  const pennant = new Part();
  flag(pennant,-1,v===1 ? gold : red);
  arm.stamp(pennant,-39,0,12,.85);
}

function pinwheel(p) {
  p.beam(wood,[0,-12,0],[0,41,0],4);
  const wheel = p.joint('spinner',0,41,6,(node,t) => {
    node.rotation.z = 12*t+sin(4*t);
  });
  for (let i=0; i<4; i++) {
    const a = i*PI/2;
    const point = (x,y,z) => [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z];
    const hub = [0,0,0], fold = point(-8,21,7), edge = point(16,28,0);
    const corner = point(15,10,-4), color = [red,gold,teal,blue][i];
    wheel.face(color,hub,corner,edge);
    wheel.face(color,edge,corner,hub);
    wheel.face(cream,hub,edge,fold);
    wheel.face(cream,fold,edge,hub);
  }
  wheel.box(gold,0,0,4,12,12,12);
}

function kids(p,v) {
  for (const s of sides) {
    const c = outfit(s<0 ? v : v+2);
    // Half a cycle apart, with a short crouch between landing and takeoff.
    const phase = t => (t*1.22+(s<0 ? 0 : .5))%1;
    const kid = p.joint('hop',s*46,0,s*15,(node,t) => {
      const u = phase(t), flight = Math.min(1,u*2);
      node.position.y = 152*flight*(1-flight);
      node.scale.set(.72,.72-.09*Math.max(0,-sin(2*PI*u)),.72);
      node.rotation.y = -s*.1+.09*sin(6*t);
    });
    legs(kid);
    coat(kid,c);
    head(kid,c,100,0,1,-.32,s>0);
    const free = kid.joint('fling',-s*23,93,0,(node,t) => {
      node.rotation.x = .35-1.49*Math.max(0,sin(2*PI*phase(t)));
    });
    free.beam(c.shirt,[0,0,0],[-s*27,0,42],14,10);
    free.box(c.skin,-s*27,0,42,16,17,16);

    const swing = t => .4+.57*sin(2*PI*phase(t)+.5);
    const arm = kid.joint('swing',s*23,93,2,(node,t) => {
      node.rotation.z = s*swing(t);
    });
    sleeve(arm,c,[0,0,0],[s*25,-5,13],[s*42,0,31]);
    const toy = arm.joint('toy',s*42,0,31,(node,t) => {
      node.rotation.z = -s*swing(t)+(s<0 ? .18+.31*sin(10*t) : .49*sin(10*t+s));
      node.rotation.x = -.24+.18*cos(8*t);
    });
    if (s<0) pinwheel(toy);
    else flag(toy,s,v===2 ? gold : red);
  }
}
