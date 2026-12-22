// The researcher's quiet moments. Thousandths of a tile, feet at 0, facing +Z.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

export const KEEPSAKES = {
  hero_photo: { radius:.1 },
  hero_sketch: { radius:.1 },
  hero_wave: { radius:.1 },
};

const { sin, cos, PI } = Math, TAU = 2*PI, sides = [-1,1];
const ink = 0x242539, navy = 0x28466b, iron = 0x47556b, steel = 0xb2cbd7;
const white = 0xfffaf0, cream = 0xffdf9e, gold = 0xffb72e, sky = 0x87e4ff;
const oak = 0x69412f, wood = 0xb57340, accent = 0x159c94, red = 0xe33939;
const skin = 0xffbd83, hair = 0x352838;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}));
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();
const builders = { hero_photo:photo, hero_sketch:sketch, hero_wave:wave };

// All fixed details go straight into their moving parent's flat-shaded buffer.
class Part {
  positions = [];
  colors = [];
  children = [];
  color = new THREE.Color();

  joint(name, x,y,z, pose) {
    const child = new Part();
    this.children.push({name, x,y,z, pose, child});
    return child;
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
  loft(color, rings, bottom=true) {
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
    const n = rings[0].length, last = rings.at(-1);
    for (let k=1; k<rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        this.face(color,a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<n; i++) {
      if (bottom) this.face(color,rings[0][0],rings[0][i],rings[0][i-1]);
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
    const rot = new THREE.Euler(rx,ry,rz), p = new THREE.Vector3();
    this.loft(color,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      p.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+p.x,y+p.y,z+p.z];
    })));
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
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    crease(geometry,48);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return {
      geometry, material:this.glow ? light : matte,
      children:this.children.map(({child,...mount}) => ({...mount, model:child.compile()})),
    };
  }
}

function instantiate({geometry,material,children}, motions) {
  const node = new THREE.Mesh(geometry,material);
  node.castShadow = true;
  for (const {name,x,y,z,pose,model} of children) {
    const child = instantiate(model,motions);
    child.name = name;
    child.position.set(x,y,z);
    motions.push(t => pose(child,t));
    node.add(child);
  }
  return node;
}

export function createKeepsake(id) {
  const key = Object.hasOwn(KEEPSAKES,id) ? id : '?';
  if (!cache.has(key)) {
    const root = new Part();
    if (key === '?') root.box(0xff762e,0,25,0,50,50,50);
    else builders[key](root);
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

function pulse(t, start,end, ramp) {
  const u = Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

// The seated coat pools around the hips. Keep the same shoulders and neck.
function researcher(root, hipY,hipZ, breathe, gaze, seated=false) {
  const coat = root.joint('lab coat',0,hipY,hipZ,breathe);
  coat.lathe(white,0,0,4,[[seated ? -10 : -21,44,35],[21,35,26],[62,38,26]]);
  coat.box(navy,0,46,19,18,32,3);
  coat.box(accent,0,51,22,7,20,3);
  for (const s of sides) {
    coat.box(0xd9eef5,s*11,46,22,9,33,4,0,0,-s*.36);
    coat.box(oak,s*22,48,0,7,36,42);
    coat.box(0xd9e5eb,s*16,4,21,15,14,4);
  }
  coat.box(steel,15,33,20,16,12,4);
  coat.box(accent,15,35,23,12,4,2);
  for (const y of seated ? [3,16,29] : [-10,3,16,29]) coat.box(iron,0,y,21-y*.09,4,4,3);
  coat.box(oak,0,32,-32,51,59,31);
  coat.box(accent,0,45,-44,53,20,12);
  coat.box(wood,0,20,-48,40,24,12);
  coat.box(gold,0,34,-53,10,10,4);
  coat.beam(cream,[-29,65,-31],[29,65,-31],10,10,8);
  for (const s of sides) coat.box(oak,s*17,65,-31,6,20,20);

  const face = coat.joint('spectacles',0,62,0,gaze);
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
  return coat;
}

// Print coordinates run right and up as seen by the person holding the photo.
function portrait(p) {
  p.glow = true;
  p.box(0xfff3db,0,0,0,52,1.6,37);
  function patch(layer, color, points) {
    const v = points.map(([x,y]) => [-x,layer,y]);
    for (let i=2; i<v.length; i++) p.face(color,v[0],v[i-1],v[i]);
  }
  function dot(layer,color,x,y,r) {
    patch(layer,color,Array.from({length:8},(_,i) => [x+r*cos(i*PI/4),y+r*sin(i*PI/4)]));
  }
  patch(1,0x80c4d9,[[-23,-14],[23,-14],[23,16],[-23,16]]);
  dot(1.2,cream,16,10,3.5);
  // Misaki's long hair and blue dress, Hina leaning against her shoulder.
  patch(1.2,oak,[[-20,-8],[-2,-9],[0,5],[-4,12],[-12,14],[-18,10]]);
  patch(1.4,0x355b98,[[-22,-14],[3,-14],[-1,-4],[-10,0],[-18,-4]]);
  dot(1.4,hair,8,-1,8.5);
  dot(1.6,0xffc393,-10,4,7.5);
  patch(1.6,0xf86d87,[[-2,-14],[19,-14],[16,-9],[8,-6],[2,-8]]);
  patch(1.8,oak,[[-18,4],[-8,9],[-9,12],[-16,10]]);
  dot(1.8,0xffd19e,8,-2,6);
  for (const [x,y] of [[-10,4],[8,-2]]) {
    for (const s of sides) {
      const u = x+s*2.7;
      patch(2,ink,[[u-1,y-1],[u+1,y-1],[u+1,y+1],[u-1,y+1]]);
    }
    patch(2,0xb45347,[[x-2,y-3],[x,y-4.6],[x+2,y-3]]);
  }
  patch(2,red,[[9,4],[14,6],[9,9]]);
  patch(2,red,[[14,6],[18,3],[19,8]]);
}

function photo(root) {
  // The folded hem stays on the ground as he leans back.
  root.box(white,0,5,0,59,10,46);
  for (const s of sides) {
    const knee = [30*s,20,32];
    root.beam(iron,[12*s,14,0],knee,14);
    root.beam(iron,knee,[21*s,12,65],14,12);
    root.box(ink,s*21,12,68,19,24,16);
  }
  const lookUp = t => pulse(t%14,6.2,12,1.9);
  const coat = researcher(root,15,0,
    (node,t) => { node.rotation.x = .06+.014*sin(t*1.65)-.11*lookUp(t); },
    (node,t) => {
      const a = lookUp(t);
      node.rotation.set(.43-.95*a+.024*sin(t*1.3), .09*sin(t*.84)-.13*a, -.065);
    }, true);

  for (const s of sides) {
    const elbow = [s*37,29,22];
    coat.beam(white,[s*31,58,0],elbow,14);
    coat.beam(white,elbow,[s*29,37,53],13,11);
    coat.box(skin,s*29,37,54,15,14,16);
    coat.box(skin,s*23,42,54,7,6,11);
  }
  const print = coat.joint('family photo',0,39,55,(node,t) => {
    node.rotation.x = -.2+.025*sin(t*1.5)+.09*lookUp(t);
  });
  portrait(print);
}

function tablet(p) {
  const outline = [[-42,48],[-40,83],[-31,89],[33,88],[42,82],[41,43],[25,36],[-31,38]];
  const ring = (y,k) => outline.map(([x,z]) => [x*k,y,64+(z-64)*k]);
  p.loft(0xb5a593,[ring(0,.94),ring(13,1),ring(18,.9)],false);

  // Uneven charcoal outlines on the top of the stone, facing the artist.
  function line(x,z,u,v,w=1.1) {
    const k = w/Math.hypot(u-x,v-z), a = (v-z)*k, b = (x-u)*k;
    p.face(ink,[x-a,18.3,z-b],[u-a,18.3,v-b],[u+a,18.3,v+b],[x+a,18.3,z+b]);
  }
  for (const [x,z,r] of [[-14,65,15],[16,62,11]]) {
    const point = (i,d) => [x+d*cos(i*PI/6),18.3,z+d*sin(i*PI/6)];
    for (let i=0; i<12; i++) {
      p.face(ink,point(i,r+1.3),point(i,r-1.3),point(i+1,r-1.3),point(i+1,r+1.3));
    }
    for (const s of sides) {
      const eye = x+s*r*.36;
      line(eye,z,eye,z+3);
      line(x,z-r*.5,eye,z-r*.3,.85);
    }
  }
  line(-28,68,-31,52,2);
  line(-1,70,1,52,2);
  line(-13,79,-26,71);
  line(-13,79,-2,73);
  p.face(ink,[18,18.3,76],[23,18.3,72],[18,18.3,70]);
  p.face(ink,[23,18.3,72],[28,18.3,74],[28,18.3,68]);
}

function sketch(root) {
  // Left foot planted, right knee and trailing toe on the ground.
  root.beam(iron,[-12,35,-9],[-28,39,23],15,14);
  root.beam(iron,[-28,39,23],[-30,9,22],14,12);
  root.box(ink,-30,7,24,19,14,26);
  root.beam(iron,[13,36,-9],[19,10,14],15,14);
  root.beam(iron,[19,10,14],[19,10,-26],14,12);
  root.box(ink,19,12,-29,19,24,15);
  tablet(root);

  const pause = t => pulse(t%10,5.6,9.7,1.15);
  const coat = researcher(root,36,-10,
    (node,t) => { node.rotation.x = .39+.012*sin(t*1.8)-.065*pause(t); },
    (node,t) => {
      const a = pause(t);
      node.rotation.set(.32-.13*a+.02*sin(t*2), .16-.36*a+.045*sin(t*1.6), -.09*a);
    });
  coat.beam(white,[-31,58,0],[-39,33,6],14);
  coat.beam(white,[-39,33,6],[-28,30,30],13,11);
  coat.box(skin,-28,30,31,16,14,16);

  // Pivot at the charcoal tip. Trace the bow, then lift clear of the drawing.
  const arm = root.joint('charcoal',23,18.5,72,(node,t) => {
    const a = pause(t), stroke = (1-a)*sin(t*4.2);
    node.position.set(23+4*stroke+6*a,18.3+6*a,72+2*stroke*cos(t*2.1)-3*a);
    node.rotation.set(-.06*a,0,.06*stroke+.09*a);
  });
  arm.beam(white,[8,71,-60],[17,41,-43],14);
  arm.beam(white,[17,41,-43],[10,18,-13],13,11);
  arm.box(skin,10,17,-12,16,15,17);
  arm.box(skin,4,16,-6,7,8,11);
  arm.beam(ink,[0,0,0],[9,29,-12],2.5,4);
}

// Flared loops and notched ends, with the knot anchored in his hand.
function ribbon(p) {
  for (const s of sides) {
    const loop = (x,y,z) => [s*x,y,z];
    const a = loop(1,2,1), b = loop(16,10,2), c = loop(19,-3,1);
    const d = loop(2,-3,1), fold = loop(13,2,6), back = loop(13,3,-4);
    const rim = [a,b,c,d];
    if (s > 0) rim.reverse();
    for (let i=0; i<4; i++) {
      const u = rim[i], v = rim[(i+1)%4];
      p.face(u[1]+v[1]>6 ? 0xff6860 : red,u,v,fold);
      p.face(0xc3243a,v,u,back);
    }
    const knot = loop(0,0,0);
    const tail = [loop(8,-2,0),loop(13,-15,4),loop(9,-12,3),loop(5,-19,4)];
    if (s > 0) tail.reverse();
    for (let i=0; i<3; i++) {
      p.face(red,knot,tail[i],tail[i+1]);
      p.face(0xbc1a36,knot,tail[i+1],tail[i]);
    }
  }
  p.box(0xff5055,0,0,2,8,8,9);
}

function wave(root) {
  for (const s of sides) {
    root.box(iron,s*11,28,0,18,44,20);
    root.box(ink,s*11,7,4,19,14,27);
  }
  const coat = researcher(root,47,0,
    (node,t) => { node.rotation.x = .014*sin(t*1.55); },
    (node,t) => { node.rotation.set(-.1+.035*sin(t*.81), .105*sin(t*.58), 0); });

  coat.beam(white,[31,58,0],[44,75,25],14);
  coat.beam(white,[44,75,25],[24,103,36],13,11);
  coat.box(skin,20,105,36,19,13,16,0,0,-.18);
  coat.box(skin,4,107,36,20,10,14,0,0,-.08);
  coat.beam(white,[-31,58,0],[-37,30,5],14);
  coat.beam(white,[-37,30,5],[-39,12,28],13,11);
  coat.box(skin,-39,12,30,16,16,17);
  coat.box(skin,-37,13,39,9,8,7,0,0,-.4);

  const bow = coat.joint('red ribbon',-39,7,40,(node,t) => {
    const breeze = sin(t*2.2)+.4*sin(t*3.7);
    node.rotation.set(-.27+.17*breeze, -.35+.17*sin(t*1.9), .14+.19*breeze);
  });
  ribbon(bow);
}
