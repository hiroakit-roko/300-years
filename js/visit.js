// Memorial visits in thousandths of a tile. The portrait lies ahead (+Z).
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

export const VISITS = {
  visit_child: { eraMin:0, eraMax:7, radius:.3 },
  visit_elder: { eraMin:0, eraMax:7, radius:.3 },
  visit_pair:  { eraMin:0, eraMax:7, radius:.3 },
};

const builders = { visit_child:child, visit_elder:elder, visit_pair:pair };
const matte = detail(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}),{scale:.004,type:13});
const cache = new Map();
const { sin, cos, PI } = Math, sides = [-1,1];
const ink = 0x282337, denim = 0x36476a, cream = 0xffe6ac, blush = 0xef8073;
const wool = 0xfff6db, silver = 0xb5adab, honey = 0xf8b43c;
const outfits = [
  { skin:0xffc28c, hair:0x693226, shirt:0x218d89, trim:0xffb339 },
  { skin:0xba6948, hair:0x302132, shirt:0xc55548, trim:0xffdb83 },
  { skin:0xe89763, hair:0x432536, shirt:0x506eaa, trim:0xff9462 },
];

function ring(x,y,z,w,d,n) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+.5)*2*PI/n;
    return [x+w*sin(a),y,z+d*cos(a)];
  });
}

// All rigid details of a joint share a single flat-shaded vertex color buffer.
class Part {
  positions = [];
  colors = [];
  children = [];
  color = new THREE.Color();

  joint(name,x,y,z,pose,scale=1) {
    const child = new Part();
    this.children.push({name,x,y,z,pose,scale,child});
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

  loft(colors,rings) {
    if(!this.hard) [colors,rings]=organicBands(colors,rings);
    const band = k => Array.isArray(colors) ? colors[k] : colors;
    const first = rings[0], last = rings.at(-1);
    for (let k=1; k<rings.length; k++) {
      const a = rings[k-1], b = rings[k], color = band(k-1);
      for (let i=0; i<a.length; i++) {
        const j = (i+1)%a.length;
        this.face(Array.isArray(color) ? color[i] : color,a[i],a[j],b[j],b[i]);
      }
    }
    const base = Array.isArray(band(0)) ? band(0)[0] : band(0);
    for (let i=2; i<first.length; i++) this.face(base,first[0],first[i],first[i-1]);
    for (let i=2; i<last.length; i++) this.face(band(rings.length-2),last[0],last[i-1],last[i]);
  }

  box(color,x,y,z,w,h,d) {
    this.hard=true;
    this.loft(color,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) =>
      [x+i*w/2,y+s*h/2,z+j*d/2])));
    this.hard=false;
  }

  beam(color,start,end,r,tip=r,n=4) {
    const v = new THREE.Vector3(), axis = new THREE.Vector3().fromArray(end);
    axis.sub(v.fromArray(start)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    this.loft(color,[start,end].map(([x,y,z],i) => {
      const radius = i ? tip : r;
      return ring(0,0,0,radius,radius,n).map(point => {
        v.fromArray(point).applyQuaternion(q);
        return [x+v.x,y+v.y,z+v.z];
      });
    }));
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
    return {geometry,children:this.children.map(({child,...mount}) => ({...mount,model:child.compile()}))};
  }
}

function instantiate({geometry,children},motions) {
  const node = geometry ? new THREE.Mesh(geometry,matte) : new THREE.Group();
  if (geometry) node.castShadow = true;
  for (const {name,x,y,z,pose,scale,model} of children) {
    const child = instantiate(model,motions);
    child.name = name;
    child.position.set(x,y,z);
    child.scale.setScalar(scale);
    if (pose) motions.push(t => pose(child,t));
    node.add(child);
  }
  return node;
}

export function createVisit(id) {
  const known = Object.hasOwn(VISITS,id);
  const variant = known ? Math.floor(Math.random()*3) : 0;
  const key = known ? id+variant : '?';
  if (!cache.has(key)) {
    const root = new Part();
    if (known) builders[id](root,variant);
    else root.box(0xe33342,0,25,0,50,50,50);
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

// Rise, hold and settle. All poses are functions of absolute time.
function gesture(t,a,b,c,d) {
  return smooth((t-a)/(b-a))-smooth((t-c)/(d-c));
}

function legs(p) {
  for (const s of sides) {
    const x = 11*s, z = 5*s;
    p.loft([ink,denim],[ring(x,0,z+4,14,20,4),ring(x,14,z,14,15,4),ring(x,48,0,13,14,4)]);
  }
}

// Origin at the waist, shoulder at 45, chin at 52.
function tunic(p,c) {
  p.loft([cream,c.shirt,c.shirt],[ring(0,-9,0,39,30,4),ring(0,-3,0,38,29,4),
    ring(0,27,0,32,24,4),ring(0,51,0,33,25,4)]);
  p.box(c.trim,0,48,0,53,11,44);
  p.beam(c.trim,[13,47,-17],[20,21,-25],11,8);
  p.beam(cream,[19,25,-24],[20,21,-25],8.6,8.6);
  p.face(c.trim,[-13,43,23],[0,30,21],[13,43,23]);
  p.face(cream,[-4,43,23.5],[0,37,22.5],[4,43,23.5]);
}

function head(p,{skin,hair,trim},style) {
  const panels = [skin,hair,hair,hair,hair,hair,skin,skin];
  p.loft([panels,panels,hair,hair],[ring(0,0,1,23,21,8),ring(0,10,1,29,26,8),
    ring(0,39,1,31,26,8),ring(0,53,0,28,25,8),ring(0,59,0,18,17,8)]);
  for (const s of sides) {
    const x = 9*s;
    p.face(ink,[x-2.8,21,25.5],[x+2.8,21,25.5],[x+2.8,29,25.5],[x-2.8,29,25.5]);
    p.face(wool,[x-2,26,26],[x,26,26],[x,28,26],[x-2,28,26]);
    p.face(blush,[x-3,16,25.5],[x+3,16,25.5],[x+3,19,25.5],[x-3,19,25.5]);
  }
  p.face(ink,[-3,13,25.5],[3,13,25.5],[3,15,25.5],[-3,15,25.5]);
  if (style==='elder') {
    for (const s of sides) {
      p.box(wool,10*s,33,25,12,4,4);
      p.box(silver,24*s,20,13,8,22,10);
    }
    p.loft([silver,wool],[ring(0,-7,19,9,7,6),ring(0,6,15,22,14,6),ring(0,12,17,20,10,6)]);
    p.box(wool,0,16,27,21,5,5);
  } else {
    p.face(hair,[-12,40,26],[-9,31,26],[5,40,26]);
    p.face(hair,[0,40,26],[8,34,26],[12,40,26]);
    if (style==='parent') {
      p.beam(trim,[0,43,-20],[0,51,-23],15,16,6);
      p.loft(hair,[ring(0,49,-23,13,12,6),ring(0,59,-24,18,17,6),ring(0,69,-24,11,10,6)]);
    } else {
      p.beam(hair,[3,55,0],[-7,68,-5],10,3);
      p.beam(hair,[4,55,0],[11,64,-2],8,2);
    }
  }
}

// Bake the two stationary figures, including their clasped hands, together.
function standing(p,c,x,z,scale,arms) {
  const fixed = new Part();
  legs(fixed);
  const top = new Part();
  tunic(top,c);
  arms(top);
  for (const [part,y] of [[fixed,0],[top,48]]) {
    const v = part.positions;
    for (let i=0; i<v.length; i+=3) {
      p.positions.push(x+scale*v[i],scale*(y+v[i+1]),z+scale*v[i+2]);
    }
    p.colors.push(...part.colors);
  }
}

function sleeve(p,c,start,elbow,hand) {
  p.beam(c.shirt,start,elbow,15,13);
  p.beam(c.shirt,elbow,hand,13,10);
  p.box(c.skin,...hand,16,16,16);
}

// A planted elbow with a moving shoulder. Aim local +Y along the upper arm.
function support(p,c,x,y,z,dx,waistY,waistZ,lean) {
  const arm = p.joint('support',x,y,z,(node,t) => {
    const a = lean(t), dy = waistY+45*cos(a)-y, dz = waistZ+45*sin(a)-z;
    node.rotation.set(Math.atan2(dz,dy),0,Math.atan2(-dx,Math.hypot(dy,dz)),'XYZ');
    node.scale.y = Math.hypot(dx,dy,dz)/34;
  });
  arm.beam(c.shirt,[0,-4,0],[0,34,0],13,15);
}

function pair(p,v) {
  const adult = outfits[v], kid = {...outfits[(v+1)%3],skin:adult.skin,trim:adult.trim};
  standing(p,adult,-43,-8,1,body => {
    sleeve(body,adult,[24,45,0],[34,20,10],[45,7,27]);
    body.box(adult.skin,51,12,30,10,8,10);
  });
  standing(p,kid,42,9,.7,body => {
    sleeve(body,kid,[-24,45,0],[-38,33,4],[-47,32,14]);
    sleeve(body,kid,[24,45,0],[37,16,6],[24,10,26]);
  });

  // The child follows the finger, then looks back up for another word.
  const explain = t => gesture(t%9,.35,2.3,5.4,7.7);
  const turn = t => gesture(t%9,4,5.6,7.2,8.9);
  const listen = t => gesture(t%9,4.7,6,7.6,8.95);
  const parent = p.joint('explain',-43,100,-8,(node,t) => {
    node.rotation.set(.39+.15*turn(t)+.066*sin(4.2*t)*turn(t)+.035*sin(1.4*t),
      .19+1.09*turn(t),-.075*turn(t),'YXZ');
  });
  head(parent,adult,'parent');
  const small = p.joint('listen',42,70,9,(node,t) => {
    const look = listen(t);
    node.rotation.set(.3-.8*look+.05*sin(2.7*t),-.18-1.52*look,.11*sin(1.5*t),'YXZ');
  },.7);
  head(small,kid,'child');

  const point = p.joint('point',-68,93,-8,(node,t) => {
    const f = explain(t);
    node.rotation.set(1.26-.87*f+.045*sin(2.4*t),.08+.25*f+.055*sin(1.8*t),0,'YXZ');
  });
  sleeve(point,adult,[0,0,0],[-10,-6,28],[0,0,57]);
  point.beam(cream,[-4,-2,45],[-2,-1,50],12,11);
  point.box(adult.skin,4,4,71,8,8,18);
  point.box(adult.skin,8,-2,61,7,8,9);
}

function elder(p,v) {
  const c = {...outfits[v],hair:0xd8d2c4};
  legs(p);
  const bow = t => gesture(t%10,.9,3.9,6.1,9);
  const lean = t => .15+.34*bow(t)+.018*sin(1.8*t);
  const body = p.joint('bow',0,48,0,(node,t) => { node.rotation.x = lean(t); });
  tunic(body,c);
  const gaze = body.joint('gaze',0,52,0,(node,t) => {
    node.rotation.set(.23+.33*bow(t)+.045*sin(1.8*t)-.15*gesture(t%10,7.6,8.7,9,10),
      -.085*sin(.9*t),.035*cos(1.2*t));
  });
  head(gaze,c,'elder');

  const elbow = [-36,15,9];
  body.beam(c.shirt,[-24,45,0],[-38,11,10],15,13);
  const heart = body.joint('hand to heart',...elbow,(node,t) => {
    node.rotation.z = -1.14+1.14*gesture(t%10,0,2.1,7.4,9.9)+.026*sin(2*t);
  });
  heart.beam(c.shirt,[0,0,0],[26,15,14],13,10);
  heart.beam(cream,[20,12,11],[25,14,13],12,11);
  heart.box(c.skin,32,18,15,19,15,13);
  heart.box(c.skin,29,25,14,8,7,9);

  // Keep the ferrule and the grip planted as the shoulder follows the bow.
  const oak = 0x70402a;
  p.beam(oak,[42,2,47],[39,62,42],4,5,6);
  p.beam(ink,[42,0,47],[42,8,47],5,5,6);
  p.beam(honey,[39,49,43],[39,54,43],5.7,5.7,6);
  p.beam(oak,[39,62,29],[39,62,51],6,6,6);
  p.beam(oak,[39,62,49],[39,55,55],6,5,6);
  p.beam(c.shirt,[41,61,11],[39,64,37],13,10);
  p.box(c.skin,39,66,42,17,14,18);
  p.box(c.skin,32,62,44,7,10,9);
  support(p,c,41,61,11,-17,48,0,lean);
}

// Cupped daisies face up even after the stems have been laid down.
function daisies(p) {
  for (const [x,y,z,r,color] of [[-15,-5,38,11,wool],[13,-7,42,10,0xffda42],[-3,-4,55,12,0xfffdf1]]) {
    p.beam(0x559245,[-x*.2,-9.9,-11],[x,y,z],2.3,1.7,3);
    const point = (a,k,h) => [x+r*k*cos(a),y+.36*r*k*sin(a)+h,z-.93*r*k*sin(a)+.39*h];
    for (let i=0; i<5; i++) {
      const a = 2*PI*i/5+x;
      const b = point(a-.36,1,2), d = point(a+.36,1,2);
      p.face(color,[x,y,z],point(a-PI/5,.45,0),b,d);
      p.face(color,[x,y,z],d,point(a+PI/5,.45,0));
      p.face(color,[x,y,z],d,b);
      p.face(0xf29224,point(0,0,4),point(a-PI/5,.35,1),point(a+PI/5,.35,1));
    }
  }
  for (const s of sides) {
    const leaf = [[0,-8,6],[14*s,-8,11],[23*s,-4,25],[9*s,-6,21]];
    if (s>0) leaf.reverse();
    p.face(0x79b53f,...leaf);
    p.face(0x50893e,...leaf.reverse());
  }
}

function child(root,v) {
  const c = outfits[v], p = root.joint('crouch',-12,0,44,null,.74);
  for (const s of sides) {
    const x = 17*s;
    p.loft([ink,denim],[ring(x,0,8,15,23,4),ring(x,12,5,15,18,4),ring(x,31,24,15,16,4)]);
    p.beam(denim,[12*s,23,-9],[x,30,25],17,15);
  }

  // Return to the stems before lifting them for the next cycle. The flowers
  // stay at the end of the reach while the empty hand draws back to the knee.
  const place = t => gesture(t%11,.4,2.8,9.3,11);
  const rest = t => gesture(t%11,3.3,5,7.8,9.1);
  const reach = t => place(t)-.91*rest(t);
  const tilt = t => gesture(t%11,4.4,5.9,7.3,8.6);
  const lean = f => .21+.4*f;
  const upper = f => 1.81-.65*f, lower = f => -.44+1.07*f;
  const body = p.joint('lean',0,26,-6,(node,t) => { node.rotation.x = lean(reach(t)); });
  tunic(body,c);
  const gaze = body.joint('regard',0,52,0,(node,t) => {
    node.rotation.set(.14-.2*tilt(t)+.04*sin(2*t),.18-.2*tilt(t),-.32*tilt(t)+.045*cos(1.7*t),'YXZ');
  });
  head(gaze,c,'child');

  // One hand braces against a bent knee.
  p.beam(c.shirt,[-37,40,6],[-24,39,28],13,10);
  p.box(c.skin,-22,39,29,16,14,16);
  support(p,c,-37,40,6,13,26,-6,t => lean(reach(t)));

  const arm = body.joint('offer',27,45,0,(node,t) => {
    const f = reach(t);
    node.rotation.x = upper(f)-lean(f);
  });
  arm.beam(c.shirt,[0,0,0],[0,0,38],15,13);
  const wrist = arm.joint('release',0,0,34,(node,t) => {
    const f = reach(t);
    node.rotation.x = lower(f)-upper(f)+.32*rest(t);
  });
  wrist.beam(c.shirt,[0,0,0],[0,0,30],12,10);
  wrist.beam(cream,[0,0,22],[0,0,27],12,11);
  wrist.box(c.skin,0,0,34,16,14,16);
  wrist.box(c.skin,-6,-5,35,8,7,9);
  const blooms = p.joint('wildflowers',0,0,0,(node,t) => {
    const f = place(t), a = lean(f), b = upper(f), d = lower(f);
    node.position.set(27,26+45*cos(a)-34*(sin(b)+sin(d)),-6+45*sin(a)+34*(cos(b)+cos(d)));
    node.rotation.x = -.55*(1-f);
  });
  daisies(blooms);
}
