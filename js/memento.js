// Thousandths of a tile, ground at 0, portrait facing +Z.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { HI } from './detail.js';
import { fineLoft } from './refine.js';
import { via, fan, boulder, blossom, rope, orb, shade, carved, teardrop } from './relics.js';

export const MEMENTOS = { slab: { radius:.1 } };

const { sin, cos, PI } = Math, sides = [-1,1];
const ink = 0x242539, stone = 0xb5a593;
const oak = 0x69412f, wood = 0xb57340, pine = 0xe2a760;
const cache = new Map();

// One flat-shaded buffer per independently moving or revealed part.
class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(color, a,b,c,d) {
    const rgb = this.color.setHex(color).toArray();
    this.positions.push(...a,...b,...c);
    this.colors.push(...rgb,...rgb,...rgb);
    if (d) {
      this.positions.push(...a,...c,...d);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  loft(color, rings, cap, base) {
    if (fineLoft(fan(this),color,rings,cap,base)) return;
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
    for (let k=1; k<rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      const shade = Array.isArray(color) ? color[k-1] : color;
      for (let i=0; i<a.length; i++) {
        const j = (i+1)%a.length;
        this.face(shade,a[i],a[j],b[j],b[i]);
      }
    }
    const first = rings[0], last = rings.at(-1);
    for (let i=2; i<last.length; i++) {
      if (cap != null) this.face(cap,last[0],last[i-1],last[i]);
      if (base != null) this.face(base,first[0],first[i],first[i-1]);
    }
  }

  compile() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    crease(geometry,48);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

// Keep the artist's coordinates from hero_sketch. Turn the entire drawing
// with the stone, resting its lowest back corner (z = 64 - 28*.94) on the ground.
function tablet(p) {
  if (HI) carved(fan(p),ink,stone);
  else {
  const outline = [[-42,48],[-40,83],[-31,89],[33,88],[42,82],[41,43],[25,36],[-31,38]];
  const section = (y,k) => outline.map(([x,z]) => [x*k,y,64+(z-64)*k]);
  p.loft(stone,[section(0,.94),section(13,1),section(18,.9)],stone,stone);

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
  const v = p.positions;
  for (let i=0; i<v.length; i+=3) {
    const y = v[i+1], z = v[i+2]-64;
    v[i] = -v[i];
    v[i+1] = .6*y+.8*(z+28*.94);
    v[i+2] = .8*y-.6*z-7;
  }
}

function support(p) {
  if (HI) {
    for (const [x,z,r,h,c] of [[0,-15,27,26,0x807675],[-43,9,14,17,0x998a79],[42,11,16,15,0x817a76],[-25,27,15,11,0x716c6a],[25,28,13,10,0x9e8e78],[5,33,8,6,0x8a8078],[-54,24,6,4,0x9a8d7c],[52,29,7,5,0x77706c]]) boulder(fan(p),c,x,h*.42,z,r,h*.62,shade(c,1.18),x);
    return;
  }
  // A broad wedge behind the slab and smaller river stones at its foot.
  for (const [x,z,w,d,h,color] of [
    [0,-13,30,18,28,0x807675], [-42,8,13,15,19,0x998a79],
    [41,10,16,14,16,0x817a76], [-25,25,17,11,12,0x716c6a], [24,26,14,10,11,0x9e8e78],
  ]) {
    const rim = (y,k) => ring(0,y,0,k,5).map(([u,,v]) => [x+u*w,y,z+v*d]);
    const shoulder = rim(h*.64,.88);
    p.loft(color,[rim(0,1),shoulder]);
    for (let i=0; i<5; i++) p.face(color,shoulder[i],shoulder[(i+1)%5],[x-w*.13,h,z+d*.12]);
  }
}

function flower(p, x,y,z,r,color,angle) {
  if (HI) {
    const q = via(fan(p)), b = angle*3;
    rope(q,0x428350,[[0,0,0],[x*.3+2*sin(b),y*.4,z*.4],[x*.75,y*.75,z*.8],[x,y-1,z]],.95,7);
    for (const [k,s] of [[.28,-1],[.45,1],[.62,-1]]) {
      const a = [x*k,y*k,z*k], w = 14-6*k, m = (t,e) => [a[0]+s*w*t,a[1]+w*(.75*t-.35*t*t),a[2]+3*t+e*2.7*sin(PI*(.12+.88*t))];
      for (let i=0; i<6; i++) for (const e of sides) { const f = [m(i/6,0),m((i+1)/6,0),m((i+1)/6,e),m(i/6,e)]; q.face(e<0?0x68aa47:0x7fbb4c,...f); q.face(0x4f8a3a,...f.reverse()); }
    }
    orb(q,0x4a8a3c,x,y-1.6,z-.6,2.2,2,2.2,10,6);
    blossom(q,color,[x,y,z],[0,.6,.8],r,0xffb320);
    return;
  }
  p.loft(0x428350,[ring(0,.06,0,1.6,3),ring(x,y,z,1.1,3)]);
  for (const s of sides) {
    const k = s<0 ? .34 : .48, u = x*k, v = y*k, w = z*k;
    const leaf = [[u,v,w],[u+6*s,v+1,w+4],[u+14*s,v+10,w+3],[u+5*s,v+8,w-1]];
    if (s<0) leaf.reverse();
    p.face(s<0 ? 0x68aa47 : 0x94c950,...leaf);
  }
  // Five cupped petals around a raised pollen centre.
  function point(a,d,h) {
    const u = r*d*cos(a), v = r*d*sin(a);
    return [x+u,y+.6*v+.8*h,z-.8*v+.6*h];
  }
  const middle = [x,y,z], pollen = point(0,0,3);
  for (let i=0; i<5; i++) {
    const a = angle+2*PI*i/5;
    const left = point(a-PI/5,.5,.6), right = point(a+PI/5,.5,.6);
    const b = point(a-.29,1,2), c = point(a+.29,1,2);
    p.face(color,middle,left,b,c);
    p.face(color,middle,c,right);
    p.face(color,middle,c,b);
    p.face(0xffb320,pollen,point(a-PI/5,.32,1),point(a+PI/5,.32,1));
  }
}

function bowl(p) {
  const profile = [[0,10],[10,18],[14,19],[14,15],[7,12]];
  p.loft([0xae5334,0xcc7043,0xffc47a,0x924427],
    profile.map(([y,r]) => ring(9,y,51,r,8)),0x5d3428);
}

function shelter(p) {
  for (const s of sides) {
    // Bound posts and three split boards on each slope, with uneven eaves.
    p.loft([oak,0xe9bc72,wood],[0,72,78,90].map(y => rect(s*54,y,-16,12,14)));
    const boards = [76,79,77,78].map((end,i) => {
      const depth = -56+24*i;
      const profile = [[0,114],[end,80],[end,89],[0,123]]
        .map(([x,y]) => [s*x,y,depth]);
      return s<0 ? profile.reverse() : profile;
    });
    p.loft([0xb36c39,0x96502e,0xc88243],boards,pine,wood);
  }
  p.loft(wood,[rect(0,82,-16,140,17),rect(0,92,-16,140,17)],wood,oak);
  p.loft(oak,[rect(0,118,-20,14,82),rect(0,129,-20,14,82)],wood,pine);
  // Two strips of bark lash the ridge pole to the boards.
  for (const z of [-46,6]) {
    const strap = [[-8,118],[-8,130],[8,130],[8,118]];
    for (let i=1; i<strap.length; i++) {
      const [x,y] = strap[i-1], [u,v] = strap[i];
      p.face(0xe9bc72,[x,y,z],[x,y,z+6],[u,v,z+6],[u,v,z]);
    }
  }
}

function flame(p) {
  if (HI) { teardrop(fan(p),1,6.4,26,[0xfff2a0,0xffd34a,0xffa326,0xff721b]); return; }
  const low = ring(0,7,0,7,5), high = ring(-1,14,0,4.6,5);
  p.loft(0xffae23,[low,high]);
  for (let i=0; i<5; i++) {
    const j = (i+1)%5;
    p.face(0xffef83,low[j],low[i],[0,0,0]);
    p.face(0xff721b,high[i],high[j],[3,26,0]);
  }
}

function build(id) {
  const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
  const parts = [];
  function part(name,stage,origin,pose,material=matte) {
    const buffer = new Part();
    parts.push({name,stage,origin,pose,material,buffer});
    return buffer;
  }
  // 自然の岩。積み石の目地が出ないよう、質感を岩に決めておく
  const rock = HI && id==='slab' ? detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.92}),{scale:.001,type:14}) : matte;
  const base = part(id,0,[0,0,0],undefined,rock);
  if (id==='slab') {
    tablet(base);
    support(base);
    bowl(part('clay bowl',1,[0,0,0]));
    const sway = phase => (mesh,t) => {
      mesh.rotation.z = .026*sin(1.9*t+phase)+.009*sin(3.1*t);
    };
    const left = part('first flowers',1,[-49,0,23],sway(0));
    flower(left,-10,43,-4,11,0xff7490,.3);
    flower(left,-25,28,6,9,0xfff3ce,.8);
    flower(left,4,26,14,8,0x91caff,-.2);
    shelter(part('wooden shelter',2,[0,0,0]));
    const right = part('more flowers',2,[48,0,23],sway(.7));
    flower(right,15,36,1,11,0xffefbf,.6);
    flower(right,-3,26,13,9,0xff7186,0);
    flame(part('oil flame',2,[9,7,51],(mesh,t) => {
      mesh.scale.y = 1+.06*sin(8*t)+.03*sin(13*t);
      mesh.rotation.z = .07*sin(5*t);
    },new THREE.MeshBasicMaterial({vertexColors:true})));
  } else {
    base.loft(0xff762e,[rect(0,0,0,50,50),rect(0,50,0,50,50)],0xff762e,0xff762e);
  }
  return parts.map(({buffer,...mount}) => ({...mount,geometry:buffer.compile()}));
}

export function createMemento(id) {
  const key = id==='slab' ? id : '?';
  if (!cache.has(key)) cache.set(key,build(key));
  const group = new THREE.Group(), model = new THREE.Group();
  model.scale.setScalar(.001);
  group.add(model);
  const parts = cache.get(key).map(({name,stage,origin,pose,geometry,material}) => {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = name;
    mesh.position.set(...origin);
    mesh.castShadow = true;
    model.add(mesh);
    return {mesh,stage,pose};
  });
  group.userData.setStage = n => {
    for (const part of parts) part.mesh.visible = part.stage<=n;
  };
  group.userData.animate = t => {
    for (const part of parts) part.pose?.(part.mesh,t);
  };
  group.userData.setStage(0);
  group.userData.animate(0);
  return group;
}
