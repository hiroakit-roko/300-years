// Dimensions in thousandths of a tile. Spans repeat along X.
import * as THREE from 'three';
import { trim } from './models.js';
import { fineLoft, kindAttr } from './refine.js';
import { organic, organicBands, crease, crafted, detail, roundRings, HI } from './detail.js';

const builders = { bridge_wood: wood, bridge_stone: stone, bridge_steel: steel };
export const BRIDGES = Object.fromEntries(Object.keys(builders).map(id => [id, true]));

const cache = new Map();
const signs = [-1,1];

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function section(x,y,z,h,d) {
  return [[x,y+h/2,z-d/2],[x,y+h/2,z+d/2],[x,y-h/2,z+d/2],[x,y-h/2,z-d/2]];
}

// Emit flat faces directly into one non-indexed mesh per bridge type.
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

  // Sections wind counterclockwise as seen from the last section.
  loft(color, rings, cap=color, base=color) {
    if (fineLoft(this,color,rings,cap,base)) return;
    if (base != null) this.face(base,rings[0].slice().reverse());
    for (let i=1; i<rings.length; i++) {
      const a = rings[i-1], b = rings[i];
      for (let j=0; j<a.length; j++) {
        const k = (j+1)%a.length;
        this.face(Array.isArray(color) ? color[i-1] : color,[a[j],a[k],b[k],b[j]]);
      }
    }
    if (cap != null) this.face(cap,rings.at(-1));
  }

  box(color,x,y,z,w,h,d,top=color) {
    this.loft(color,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],top);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    crease(g,48);
    g.scale(.001,.001,.001);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createBridge(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : '?';
  if (!cache.has(key)) {
    const p = new Part();
    if (key === '?') p.box(0xb4733d,0,40,0,80,80,80);
    else builders[key](p);
    cache.set(key,{
      geometry: p.geometry(),
      material: crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}),1),
    });
  }
  const {geometry,material} = cache.get(key);
  const mesh = new THREE.Mesh(geometry,material);
  mesh.castShadow = mesh.receiveShadow = true;
  return trim(key,new THREE.Group().add(mesh));
}

function wood(p) {
  const oak = 0x613823, bark = 0x865031, rope = 0xffd58b;
  const boards = [0xd59952,0xc58649,0xe2a760,0xcc8e4b,0xb97840];
  // A half plank at either end completes the neighbour's plank.
  p.box(bark,0,15,0,1000,30,500,null);
  for (let i=0; i<=10; i++) {
    const x = i*100-500;
    const a = Math.max(-500,x-47), b = Math.min(500,x+47);
    { const from = p.positions.length/3; p.face(boards[i%boards.length],rect((a+b)/2,30,0,b-a,500)); if (HI) (p.kinds ||= []).push([from,p.positions.length/3,9]); }
    if (i<10) p.face(oak,rect(b+3,30,0,6,500));
  }

  // At each joint two half logs and two half crossbeams form one support.
  for (const x of [-500,0,500]) {
    p.box(bark,x ? Math.sign(x)*484 : 0,-46,0,x ? 32 : 64,32,558);
    const corners = HI ? Array.from({length:18},(_,i) => i/3) : x<0 ? [0,1,2,3] : x>0 ? [3,4,5,0] : [0,1,2,3,4,5];
    for (const s of signs) {
      const rings = [-350,69,85,99].map(y => corners.map(i => {
        const a = i*Math.PI/3;
        return [(HI && x ? Math.sign(x)*466 : x)+32*Math.sin(a),y,s*263+32*Math.cos(a)];
      }));
      p.loft([bark,rope,bark],rings,0xe2a760,oak);
    }
  }
  for (const s of signs) {
    p.box(oak,0,-15,s*211,1000,30,40);
    const z = s*263;
    const cable = [77,56,49,56,77,56,49,56,77].map((y,i) => {
      const x = i*125-500;
      return [[x,y+8,z],[x,y,z+8],[x,y-8,z],[x,y,z-8]];
    });
    const from = p.positions.length/3; p.loft(rope,cable,null,null); if (HI) (p.kinds ||= []).push([from,p.positions.length/3,9]);
  }
}

function stone(p) {
  const mortar = 0x696867, wall = 0x998f82, cap = 0xe6d9bc;
  const colors = [0xaaa69b,0x989694,0xb3afa6,0xa4a19e,0xa19f99];
  p.box(mortar,0,27,0,1000,6,540,null);
  // Paving and joints partition the same plane. Offset rows cross the tile edge.
  if (HI) p.face(0xa8a398,rect(0,30,0,1000,500));   // 目地は石の質感が描くので、面は一枚にする（二重の目地を防ぐ）
  else for (let row=0; row<4; row++) {
    const z = row*125-187.5;
    for (const s of signs) p.face(mortar,rect(0,30,z+s*60,1000,5));
    if (row%2===0) p.face(mortar,rect(-497.5,30,z,5,115));
    for (let i=0; i<5+row%2; i++) {
      const x = i*200-500-(row%2)*100;
      const a = Math.max(-500,x+5), b = Math.min(500,x+195);
      p.face(colors[(3*row+2*i)%5],rect((a+b)/2,30,z,b-a,115));
      const joint = Math.min(10,500-b);
      if (joint) p.face(mortar,rect(b+joint/2,30,z,joint,115));
    }
  }

  // The vault is open through Z. Its projecting stone rim frames both sides.
  function arc(i,rx,ry) {
    const a = (i/11-.5)*Math.PI;
    return [rx*Math.sin(a),-175+ry*Math.cos(a)];
  }
  const fineArc = HI ? 4 : 1;
  for (let j=0; j<11*fineArc; j++) {
    const i = Math.floor(j/fineArc), u = j/fineArc, v = (j+1)/fineArc;
    const a = arc(u,405,178), b = arc(v,405,178);
    const c = arc(v,450,199), d = arc(u,450,199);
    const color = i===5 ? cap : i%2 ? 0xbcae98 : 0xd6cbb5;
    for (const s of signs) {
      const rim = [a,b,c,d].map(v => [...v,267*s]);
      const fill = [d,c,[c[0],24],[d[0],24]].map(v => [...v,245*s]);
      p.face(color,s>0 ? rim : rim.reverse());
      p.face(wall,s>0 ? fill : fill.reverse());
    }
    p.face(color,[[...a,-267],[...b,-267],[...b,267],[...a,267]]);
    p.face(color,[[...c,-267],[...d,-267],[...d,267],[...c,267]]);
  }

  for (const s of signs) {
    p.box(wall,s*475,-75.5,0,50,199,490);
    p.box(0x888481,s*452.5,-274.5,0,95,151,534);
    p.box(0xbcae98,s*450,-187,0,100,24,564);
    const z = s*250;
    p.box(0xafa795,0,49,z,1000,38,40);
    const coping = Array.from({length:6},(_,i) => section(i*200-500,76,z,16,52));
    p.loft(HI ? [0xd6cbb5,0xcfc3ac,0xd6cbb5,0xcfc3ac,0xd6cbb5] : [0xd6cbb5,0xc6b6a1,0xd6cbb5,0xc6b6a1,0xd6cbb5],coping,cap,cap);
    for (const x of [-400,400]) p.box(wall,x,64,z,56,68,62,cap);
  }
}

function steel(p) {
  const iron = 0x414958, red = 0xc64729, paint = 0xef6635, asphalt = 0x474b53;
  const tar = q => { const from = p.positions.length/3; p.face(asphalt,q); (p.kinds ||= []).push([from,p.positions.length/3,10]); };
  p.box(iron,0,12,0,1000,36,486,null);
  // Inlay the dashed centre line so it stays flush even at grazing angles.
  for (let i=0; i<5; i++) {
    const x = i*200-400;
    p.face(0xffd36a,rect(x,30,0,118,18));
    for (const s of signs) tar(rect(x+s*79.5,30,0,41,18));
  }
  for (const s of signs) {
    tar(rect(0,30,s*126,1000,234));
    p.box(0x89929a,s*300,-208,0,76,284,398);
    p.box(0xb4bdc1,s*300,-48,0,110,36,560);
    p.box(iron,s*300,-18,0,88,24,540);

    // Continuous folded web between the two chords of a Warren truss.
    const z = s*265;
    p.box(iron,0,-14,z,1000,32,44);
    p.box(red,0,8,z,1000,12,44);
    const web = Array.from({length:9},(_,i) => section(i*125-500,i%2 ? 87 : 2,z,22,20));
    p.loft(paint,web,null,null);
    p.box(red,0,91,z,1000,16,28,paint);
    for (const end of signs) p.box(red,end*494,48.5,z,12,69,26);
    for (const x of [-375,-125,125,375]) {
      p.box(0xa53222,x,85,z,38,32,34,red);
      const bolt = [[-5,-5],[5,-5],[5,5],[-5,5]].map(([dx,dy]) => [x+dx,84+dy,z+s*18]);
      p.face(0xc2d1db,s>0 ? bolt : bolt.reverse());
    }
  }
}
