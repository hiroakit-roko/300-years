// Defense miniatures. Build in thousandths of a tile, with +Z forward.
import * as THREE from 'three';
import { roll } from './pace.js';
import { crafted, flameify, roundRings, crease } from './detail.js';

export const WAR2 = {
  archer:    {name:'弓兵'},
  swordsman: {name:'剣士'},
  crossbow:  {name:'弩兵'},
  cannon:    {name:'野戦砲'},
  medic:     {name:'衛生兵'},
  artillery: {name:'榴弾砲'},
  skydrone:  {name:'戦闘ドローン'},
  missile:   {name:'ミサイル発射車'},
};

const {sin, cos, PI} = Math, tau = 2*PI, sides = [-1,1];
const blue = 0x1966e5, navy = 0x203d77, ice = 0x81cbff, white = 0xfff9e9, gold = 0xffbc36;
const ink = 0x1b1927, green = 0x08b768, bronze = 0xbc7736;
const iron = 0x495971, steel = 0x96b0c9, silver = 0xd4e6ed, cyan = 0x42faff;
const oak = 0x633929, wood = 0xaa6032, honey = 0xe3a453, bone = 0xffe1ae;
const tan = 0xe69a63, skin = 0xffbe8c;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8}));
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

// One non-indexed flat-shaded buffer per rigid joint. Empty joints are pivots.
class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,a,b,d,e) {
    const rgb = this.color.setHex(c).toArray();
    this.positions.push(...a,...b,...d);
    this.colors.push(...rgb,...rgb,...rgb);
    if (e) {
      this.positions.push(...a,...d,...e);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  // Outward winding viewed from the far end. A single final vertex makes a point.
  loft(c,rings,caps=true) {
    { const R_ = roundRings(rings); if (R_) { rings = R_; if (typeof c === 'function') { const f_ = c; c = (k,i) => f_(k,Math.floor(i/4)); } } }
    const first = rings[0], last = rings.at(-1), n = first.length;
    const tint = (k,i) => typeof c === 'function' ? c(k,i) : c;
    for (let k=0; k<rings.length-1; k++) {
      const a = rings[k], b = rings[k+1];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        if (b.length === 1) this.face(tint(k,i),a[i],a[j],b[0]);
        else this.face(tint(k,i),a[i],a[j],b[j],b[i]);
      }
    }
    if (!caps) return;
    for (let i=2; i<n; i++) {
      this.face(tint(0,0),first[0],first[i],first[i-1]);
      if (last.length > 1) this.face(tint(rings.length-2,0),last[0],last[i-1],last[i]);
    }
  }

  // [height, radius X, radius Z, offset Z] from bottom to top.
  profile(c,x,z,n,sections) {
    this.loft(c,sections.map(([y,w,d=w,dz=0]) => w === 0 ? [[x,y,z+dz]] :
      Array.from({length:n},(_,i) => {
        const a = tau*(i+.5)/n;
        return [x+w*sin(a),y,z+dz+d*cos(a)];
      })));
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
  }

  beam(c,a,b,r,end=r,n=4) {
    const v = new THREE.Vector3(), dir = new THREE.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const ring = ([x,y,z],radius) => Array.from({length:n},(_,i) => {
      const angle = (i+.5)*tau/n;
      v.set(radius*sin(angle),0,radius*cos(angle)).applyQuaternion(q);
      return [x+v.x,y+v.y,z+v.z];
    });
    this.loft(c,[ring(a,r),end ? ring(b,end) : [b]]);
  }

  // Small painted details on a forward-facing surface.
  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if (!this.positions.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    crease(geo);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

function build(id) {
  const joints = [];
  function part(name,x=0,y=0,z=0,parent='root',glow=false) {
    const shape = new Part();
    joints.push({name,x,y,z,parent,glow,shape});
    return shape;
  }
  const builder = ({
    archer:infantry, swordsman:infantry, crossbow:infantry, medic:infantry,
    cannon:fieldGun, artillery:fieldGun, skydrone, missile,
  })[id];
  const bind = builder?.(part,id);
  if (!builder) part('box').box(gold,0,30,0,60,60,60);
  return {bind, joints:joints.map(({shape,...joint}) => ({...joint,geo:shape.finish()}))};
}

export function createWar2(id) {
  const key = Object.hasOwn(WAR2,id) ? id : '';
  if (!cache.has(key)) cache.set(key,build(key));
  const {joints,bind} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = {root};
  root.scale.setScalar(.001);
  group.add(root);
  for (const {name,x,y,z,parent,geo,glow} of joints) {
    const node = geo ? new THREE.Mesh(geo,glow ? light : matte) : new THREE.Group();
    node.name = name;
    node.position.set(x,y,z);
    if (geo) node.castShadow = !glow;
    rig[parent].add(node);
    rig[name] = node;
  }
  bind?.(rig,group.userData);
  return group;
}

// A quick downstroke followed by a longer recovery, independent of frame rate.
function strike(t) {
  const u = (t/.6)%1;
  return .5-.5*cos(tau*(u<.32 ? u/.64 : .5+(u-.32)/1.36));
}

function steps(r,t,state,speed=12) {
  const stride = state === 'walk' ? sin(t*speed) : 0;
  r.left.rotation.x = .62*stride;
  r.right.rotation.x = -.62*stride;
  return stride;
}

function eyes(p,y,z,c=ink) {
  for (const s of sides) p.patch(c,s*10,y,z,5,8);
}

function infantry(part,id) {
  const hunter = id==='archer', medic = id==='medic', blade = id==='swordsman';
  const coat = hunter ? wood : medic ? white : blue, face = hunter ? tan : skin;
  for (const s of sides) {
    const leg = part(s<0 ? 'left':'right',s*13,55);
    leg.box(hunter ? tan : navy,0,-21,0,20,43,21);
    leg.box(hunter ? oak : ink,0,-45,4,22,20,29);
  }
  const body = part('body',0,55);
  body.profile(k => [coat,oak,coat][k],0,0,4,
    [[medic ? -17 : -6,40,32],[9,34,25],[16,34,25],[54,41,28]]);
  body.patch(gold,0,12,19,13,8);
  body.profile(face,0,2,8,[[52,26,24],[88,28,26]]);
  eyes(body,74,26);
  if (hunter) {
    body.profile(oak,0,-2,6,[[83,34,32],[103,30,29],[111,16,17]]);
    body.box(blue,0,87,1,61,11,57);
    body.beam(white,[-21,90,-13],[-40,122,-31],9,1);
    body.box(bone,0,35,19,11,60,7,0,0,-.94);
    for (const x of [-18,0,18]) body.beam(honey,[x,2,18],[x,-16,21],12,0);
    // Sling the quiver diagonally so the fletching clears the hunter's head.
    body.beam(oak,[-22,1,-28],[25,65,-33],17,22,6);
    body.beam(honey,[21,59,-33],[27,68,-34],24,24,6);
    for (let i=-1; i<=1; i++) {
      const x=49+10*i, y=101-7*i;
      body.beam(honey,[23+8*i,59,-34],[x,y,-38],3);
      body.box(i ? white : blue,x,y,-38,8,22,9,0,0,-.55);
    }
    bow(part);
  } else if (medic) {
    body.profile(k => [navy,blue,navy][k],0,0,8,[[84,33],[90,32],[106,31],[109,33]]);
    body.box(ink,0,85,25,48,6,31);
    body.patch(gold,0,98,31,9,10);
    body.box(oak,0,33,20,10,59,6,0,0,.92);
    body.box(blue,0,53,1,57,10,47);
    medicalKit(part,body);
  } else {
    body.profile(k => [iron,steel,silver][k],0,0,8,
      [[82,blade ? 35 : 44],[89,35],[106,26],[113,10]]);
    for (const s of sides) body.box(iron,s*25,70,1,9,32,36);
    if (blade) {
      body.box(steel,0,75,28,7,28,5);
      body.box(blue,0,111,-8,14,15,53,-.15);
      body.diamond(white,0,36,21,19,25);
      sword(part,body);
    } else crossbow(part,body);
  }

  return (r,data) => {
    data.animate = (t,state) => {
      const walk=steps(r,t,state), firing=state==='attack';
      const hit=firing ? strike(t) : 0, sway=sin(4*t), kick=hit**5;
      r.body.position.y = 55+2*sway+3*walk*walk;
      r.body.rotation.set(.035*sway,.11*walk,0);
      if (hunter) {
        // Slow draw, fast release. Stretch the string from its two fixed tips.
        const draw = firing ? 1-strike(t+.192) : 0;
        r.arm.rotation.x = firing ? -.11 : .21+.08*walk;
        r.string.scale.z = (7+34*draw)/41;
        r.nock.position.z = 47-34*draw;
        r.sleeve.scale.z = r.nock.position.z/47;
        r.body.rotation.y -= .21*draw;
      } else if (blade) {
        r.body.rotation.y -= .38*hit;
        r.body.rotation.x += .15*hit;
        r.arm.rotation.set(-.38+1.87*hit+.12*walk,0,-.42+.69*hit);
        r.arm.position.z = 12*hit;
      } else if (medic) {
        r.arm.rotation.x = -.15-1.45*hit+.21*walk;
        r.arm.rotation.z = .12+.23*hit;
        r.bag.rotation.x = -r.arm.rotation.x;
      } else {
        r.arm.rotation.x = (firing ? -.08-.16*kick : .09+.07*walk)+.025*sway;
        r.arm.position.z = -14*kick;
        r.body.rotation.x -= .09*kick;
      }
    };
    data.animate(0,'idle');
  };
}

function bow(part) {
  const arm=part('arm',0,44,0,'body');
  arm.beam(tan,[-32,0,0],[26,-5,84],15,9);
  arm.box(oak,26,0,84,14,20,15);
  const string=part('string',0,0,54,'arm');
  for (const s of sides) {
    const mid=[26-s*40,s*30,80], end=[26-s*70,s*53,54];
    arm.beam(wood,[26,0,84],mid,9,7);
    arm.beam(honey,mid,end,8,4);
    string.beam(bone,[26-s*70,s*53,0],[26,0,-41],2);
  }
  const sleeve=part('sleeve',0,0,0,'arm');
  sleeve.beam(tan,[38,0,0],[33,0,47],15,10);
  const nock=part('nock',0,0,47,'arm');
  nock.box(tan,32,0,0,17,16,16);
  nock.beam(honey,[26,0,0],[26,0,104],4);
  nock.beam(silver,[26,0,103],[26,0,123],10,0);
}

function sword(part,body) {
  body.beam(steel,[-30,42,0],[-42,23,30],17,11);
  const kite = (z,k) => [[0,-59],[37,-6],[37,33],[0,46],[-37,33],[-37,-6]]
    .map(([x,y]) => [-42+x*k,25+y*k,z]);
  body.loft(gold,[kite(26,1),kite(38,1)]);
  body.loft(blue,[kite(38,.89),kite(42,.84)]);
  body.diamond(white,-42,28,43,37,58);
  body.diamond(gold,-42,28,44,17,31);
  const arm=part('arm',37,44,0,'body');
  arm.beam(steel,[0,0,0],[9,-12,38],16,12);
  arm.box(iron,9,-13,38,10,32,10);
  arm.box(gold,9,1,38,45,8,13);
  arm.box(gold,9,-29,38,13,10,12);
  const edge = (y,w) => [[9+w,y,38],[9,y,32],[9-w,y,38],[9,y,44]];
  arm.loft((k,i) => i%2 ? white : silver,[edge(4,12),edge(80,9),[[9,105,38]]]);
}

function crossbow(part,body) {
  // Tall, ridged pavise, with the painted face towards the rear.
  body.box(oak,0,30,-32,82,115,16);
  body.box(blue,0,30,-41,73,104,6);
  body.box(gold,0,30,-46,13,116,12);
  body.box(white,0,53,-45,71,11,4);
  const arm=part('arm',0,43,0,'body');
  arm.beam(navy,[32,0,0],[13,-9,35],16,11);
  arm.beam(blue,[-33,0,0],[-3,-9,79],16,10);
  arm.box(skin,-2,-5,79,23,17,15);
  arm.box(wood,6,0,60,18,18,133);
  arm.box(iron,6,3,87,22,11,62);
  for (const s of sides) {
    arm.beam(iron,[6,6,110],[6+s*54,6,106],11,8);
    arm.beam(steel,[6+s*54,6,106],[6+s*82,6,83],9,4);
    arm.beam(bone,[6+s*82,6,83],[6,10,40],2);
  }
  arm.beam(honey,[6,13,40],[6,13,129],4);
  arm.beam(silver,[6,13,128],[6,13,151],10,0);
  arm.box(gold,6,9,36,21,12,10);
}

function cross(p,x,y,z,w) {
  p.patch(green,x,y,z,w,w/3);
  for (const s of sides) p.patch(green,x,y+s*w/3,z,w/3,w/3);
}

function medicalKit(part,body) {
  body.box(blue,-39,35,1,26,32,26);
  body.box(white,-39,35,1,28,24,28);
  cross(body,-39,35,16,21);
  body.beam(white,[-39,23,1],[-48,16,33],16,11);
  body.box(skin,-48,16,34,16,17,18);
  body.beam(wood,[-48,-26,34],[-48,157,34],5);
  body.box(white,-82,123,34,69,53,5);
  cross(body,-82,123,37,42);
  body.box(green,-82,123,31,42,14,4);
  body.box(green,-82,123,31,14,42,5);
  const arm=part('arm',39,43,0,'body');
  arm.beam(white,[0,0,0],[8,-32,12],16,11);
  arm.box(skin,9,-35,14,16,18,16);
  const bag=part('bag',9,-35,14,'arm');
  bag.box(oak,0,-8,1,13,15,10);
  bag.box(wood,0,-27,1,49,35,27);
  bag.box(honey,0,-20,2,51,15,29);
  bag.box(white,0,-26,17,28,27,4);
  cross(bag,0,-26,20,23);
}

// Rings normal to the axle (+X) and bore (+Z), respectively.
function axle(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*i/n;
    return [x,y+r*cos(a),z+r*sin(a)];
  });
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

function fieldGun(part,id) {
  const heavy = id==='artillery', radius = heavy ? 57 : 65;
  const cart = part('cart'), wheels = part('wheels',0,radius,0);
  cart.box(heavy ? navy : oak,0,65,-13,147,36,95);
  cart.box(blue,0,88,-9,110,31,77);
  for (const s of sides) {
    const x=s*89;
    if (heavy) {
      wheels.loft(ink,[x-19,x+19].map(u => axle(u,0,0,radius,10)));
      wheels.beam(steel,[x+s*18,0,0],[x+s*24,0,0],38,34,8);
      wheels.box(navy,x+s*24,0,0,9,45,13);
      cart.beam(iron,[s*41,65,-22],[s*114,14,-195],24,15);
      cart.box(steel,s*114,15,-191,54,30,29);
      // Sloped shield cheeks leave a central slot for the sliding barrel.
      cart.box(steel,s*75,136,35,88,90,12,-.2,-s*.22);
      cart.box(blue,s*75,173,27,89,17,15,-.2,-s*.22);
      cart.patch(white,s*74,132,47,16,29);
    } else {
      const rim = [[-11,50],[11,50],[11,radius],[-11,radius],[-11,50]];
      wheels.loft(k => k===1 ? iron : wood,rim.map(([d,r]) => axle(x+d,0,0,r,8)).reverse(),false);
      for (let i=0; i<3; i++) wheels.box(honey,x,0,0,11,109,10,i*PI/3);
      wheels.beam(gold,[x-15,0,0],[x+15,0,0],17,17,6);
      cart.box(wood,s*43,84,0,24,63,137);
      cart.box(blue,s*43,92,0,26,19,139);
    }
  }
  if (!heavy) {
    cart.beam(wood,[0,67,-29],[0,16,-171],34,20);
    cart.box(iron,0,14,-165,44,28,37);
  }
  const y = heavy ? 132 : 111, pitch = heavy ? .27 : .09;
  const gun=part('gun',0,y);
  const barrel = heavy
    ? [[-71,24],[-12,24],[11,18],[164,15],[166,23],[202,23],[202,13],[189,13]]
    : [[-84,20],[-73,34],[-57,34],[5,29],[11,33],[21,33],[24,28],
       [133,22],[143,30],[159,30],[159,17],[142,17]];
  const colors = heavy ? [iron,steel,iron,silver,navy,steel,ink]
    : [bronze,gold,bronze,honey,gold,honey,bronze,honey,bronze,gold,ink];
  gun.loft(k => colors[k],barrel.map(([z,r]) => bore(0,0,z,r,8)));
  if (heavy) {
    gun.box(navy,0,-21,49,33,23,120);
    gun.box(steel,0,-21,117,22,17,32);
  }
  const flash=part('flash',0,0,heavy ? 202 : 159,'gun',true);
  flash.beam(gold,[0,0,0],[0,0,64],24,0,6);
  flash.beam(white,[-32,0,6],[32,0,6],9);

  // The crewman walks alongside the trail, clear of the moving wheel.
  const crew=part('crew',149,55,-83);
  for (const s of sides) {
    const leg=part(s<0 ? 'left':'right',149+s*12,55,-83);
    leg.box(navy,0,-27.5,1,19,55,25);
  }
  crew.box(blue,0,24,0,54,57,38);
  crew.box(heavy ? iron : white,0,13,0,56,10,40);
  crew.box(skin,0,71,2,46,39,44);
  eyes(crew,72,25);
  crew.profile(k => k ? (heavy ? iron : navy) : heavy ? blue : gold,0,0,heavy ? 6 : 3,
    [[83,heavy ? 37 : 49],[91,heavy ? 37 : 49],[108,heavy ? 24 : 34]]);
  crew.beam(blue,[-31,41,0],[-61,25,29],15,10);
  crew.beam(blue,[31,41,0],[33,14,26],15,10);
  crew.box(skin,-61,25,29,16,17,17);
  if (!heavy) crew.beam(oak,[-61,-31,-28],[-61,93,100],6);

  return (r,data) => {
    r.gun.rotation.x = -pitch;
    data.animate = (t,state) => {
      const walk=steps(r,t,state,10), kick=state==='attack' ? strike(t)**(heavy ? 3 : 6) : 0;
      const slide=(heavy ? 73 : 37)*kick;
      roll(r.wheels,t,8,state==='walk');
      r.crew.position.y = 55+2*sin(t*4)+3*walk*walk;
      r.crew.rotation.set(-.21*kick,-.47+.1*walk,0);
      r.gun.position.set(0,y-slide*sin(pitch),-slide*cos(pitch));
      r.flash.visible = kick>.53;
      r.flash.scale.setScalar(kick);
    };
    data.animate(0,'idle');
  };
}

function skydrone(part) {
  const body=part('body',0,350);
  body.profile(k => [navy,blue,white][k],0,0,8,
    [[-25,29,43],[-8,53,69],[14,52,62],[30,32,40]]);
  body.box(blue,0,30,0,19,5,66);
  body.box(iron,0,-32,23,38,27,42);
  body.beam(navy,[0,-34,40],[0,-34,99],10,8,6);
  body.box(gold,0,-34,93,16,16,13);
  const lights=part('lights',0,0,0,'body',true);
  lights.box(cyan,0,2,61,37,11,9);
  for (const x of sides) for (const z of sides) {
    const a=x*88, b=z*84;
    body.beam(navy,[x*23,1,z*25],[a,9,b],15,10);
    body.profile(k => k ? white : blue,a,b,6,[[-12,17],[12,21],[20,18]]);
    lights.box(z>0 ? cyan : gold,a,0,b+z*18,18,8,5);
    const name=(z>0 ? 'front' : 'rear')+(x>0 ? 'Right' : 'Left');
    const blade=part(name,a,25,b,'body');
    blade.box(iron,0,0,0,125,5,16);
    for (const s of sides) blade.box(ice,s*55,0,0,16,6,17);
    blade.box(blue,0,3,0,19,11,19);
  }
  return (r,data) => {
    const {body,frontLeft,frontRight,rearLeft,rearRight}=r;
    data.animate = (t,state) => {
      const kick=state==='attack' ? strike(t)**4 : 0;
      body.position.y = 350+10*sin(5*t);
      body.position.z = -9*kick;
      body.rotation.set(state==='walk' ? .19 : .025+.27*kick,0,.055*sin(4*t));
      frontRight.rotation.y = rearLeft.rotation.y = t*42;
      frontLeft.rotation.y = rearRight.rotation.y = PI/2-t*42;
    };
    data.animate(0,'idle');
  };
}

function missile(part) {
  const hull=part('hull'), tread=part('tread');
  hull.box(navy,0,73,0,190,74,317);
  hull.box(blue,0,111,0,236,25,326);
  hull.box(white,0,132,112,143,43,98);
  hull.box(navy,0,140,159,129,26,12);
  hull.patch(ice,0,141,166,111,13);
  for (const s of sides) {
    const x=101*s;
    hull.box(ink,x,46,0,54,92,338);
    hull.box(white,x,115,0,55,14,320);
    hull.box(gold,x,110,163,29,15,10);
    for (let i=-2; i<=2; i++) {
      const wheel=axle(x+s*29,46,i*64,32,8);
      if (s<0) wheel.reverse();
      for (let j=2; j<8; j++) hull.face(iron,wheel[0],wheel[j-1],wheel[j]);
    }
    for (let i=-2; i<=2; i++) {
      const u=x+s*30, z=i*56;
      tread.face(steel,[u,6,z+7*s],[u,6,z-7*s],[u,88,z-7*s],[u,88,z+7*s]);
    }
    hull.box(iron,s*70,165,-96,33,100,65);
    hull.beam(gold,[s*86,210,-96],[s*94,210,-96],23,21,6);
  }
  // The rear trunnions stay fixed while the rack slides along its own axis.
  part('pivot',0,215,-96);
  const rack=part('rack',0,0,0,'pivot');
  rack.box(navy,0,0,68,14,124,194);
  rack.box(blue,0,0,68,133,13,194);
  for (const x of [-36,36]) for (const y of [-35,35]) {
    const tube=[[-46,34],[-22,34],[180,34],[207,35],[207,25],[194,25]];
    rack.loft(k => [blue,white,blue,ice,navy][k],
      tube.map(([z,r]) => bore(x,y,z,r,6)));
    rack.beam(gold,[x,y,195],[x,y,218],17,0,6);
  }
  return (r,data) => {
    data.animate = (t,state) => {
      const hit=state==='attack' ? strike(t) : 0;
      r.tread.position.z = state==='walk' ? 56*((t*5)%1-.5) : 0;
      r.pivot.rotation.x = -.24-.58*hit+.08*hit**8;
      r.rack.position.z = -24*hit**8;
    };
    data.animate(0,'idle');
  };
}
