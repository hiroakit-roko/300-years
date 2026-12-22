// Defense miniatures. Build in thousandths of a tile, with +Z forward.
import * as THREE from 'three';
import { crafted, flameify, roundRings, crease } from './detail.js';

const roster = {
  unit: ['warrior','spearman','knight','musketeer','rifleman','tank','mech'],
  foe: ['wolf','raider','raider_spear','horseman','ram','brigand','rebel','armored','drone','warmech'],
  tower: ['watchtower','stonetower','cannontower','turret','lasertower'],
  wall: ['palisade','stonewall'],
  shot: ['arrow','bolt','ball','bullet','laser','rocket'],
  prop: ['rubble','banner','warn','camp'],
};
export const WAR = Object.fromEntries(Object.entries(roster).flatMap(
  ([kind,ids]) => ids.map(id => [id,{kind}])
));

const {sin, cos, PI} = Math, tau = 2*PI, sides = [-1,1];
const blue = 0x1966e5, navy = 0x203d77, ice = 0x81cbff, white = 0xfff9e9, gold = 0xffbc36;
const ink = 0x1b1927, coal = 0x34303d, soot = 0x504656, wine = 0x811e32, red = 0xf12732;
const iron = 0x495971, steel = 0x96b0c9, silver = 0xd4e6ed, cyan = 0x42faff;
const oak = 0x633929, wood = 0xaa6032, honey = 0xe3a453, bone = 0xffe1ae;
const tan = 0xe69a63, skin = 0xffbe8c, orange = 0xff6921;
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
  loft(c,rings) {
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
  const joints = [], kind = WAR[id]?.kind;
  function part(name,x=0,y=0,z=0,parent='root',glow=false) {
    const shape = new Part();
    joints.push({name,x,y,z,parent,glow,shape});
    return shape;
  }
  const builder = ({
    tank:vehicle, armored:vehicle, mech:walker, warmech:walker, wolf:beast, horseman:beast,
    ram, drone,
  })[id] ?? ({unit:infantry,foe:infantry,tower,wall,shot,prop})[kind];
  const bind = builder?.(part,id);
  if (!builder) part('box').box(gold,0,30,0,60,60,60);
  return {bind, joints:joints.map(({shape,...joint}) => ({...joint,geo:shape.finish()}))};
}

export function createWar(id) {
  const key = Object.hasOwn(WAR,id) ? id : '';
  if (!cache.has(key)) cache.set(key,build(key));
  const {joints,bind} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = {root};
  root.scale.setScalar(.001);
  group.add(root);
  for (const {name,x,y,z,parent,geo,glow} of joints) {
    const node = geo ? new THREE.Mesh(geo,glow ? light : matte) : new THREE.Group();
    node.name = name;
    node.position.set(x,y,z);
    if (geo) node.castShadow = !glow && WAR[key]?.kind !== 'shot';
    rig[parent].add(node);
    rig[name] = node;
  }
  if (rig.fire?.isMesh) flameify(rig.fire);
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

function horns(p,y) {
  for (const s of sides) {
    p.beam(bone,[s*21,y,0],[s*37,y+5,1],9,6);
    p.beam(bone,[s*37,y+4,1],[s*40,y+23,4],7,0);
  }
}

function infantry(part,id) {
  const foe = WAR[id].kind === 'foe', mark = foe ? red : blue;
  const knight = id==='knight', wild = id==='warrior' || id==='raider';
  const spear = id==='spearman' || id==='raider_spear';
  const gun = !(wild || knight || spear), rocket = id==='rebel';
  const coat = wild ? (foe ? oak : wood) : knight ? steel : foe ? coal : blue;
  const face = foe || wild ? tan : skin;
  const body = part('body',0,55);
  for (const s of sides) {
    const leg = part(s<0 ? 'left':'right',s*13,55);
    leg.box(wild ? face : knight ? steel : foe ? ink : navy,0,-21,0,20,43,21);
    leg.box(knight ? iron : wild ? oak : ink,0,-45,4,22,20,29);
  }
  body.profile(k => [coat,foe ? wine : gold,coat][k],0,0,4,
    [[-6,38,29],[9,34,25],[16,34,25],[54,41,28]]);
  if (knight) {
    body.profile(steel,0,1,8,[[52,30,28],[94,32,30],[106,19,20]]);
    body.patch(ink,0,78,29,39,12);
    body.patch(gold,0,75,30,6,39);
    body.box(blue,0,105,-9,15,16,46,-.25);
    body.box(blue,0,14,-29,62,88,8,-.25);
    body.diamond(gold,0,38,21,20,22);
  } else {
    body.profile(face,0,2,8,[[52,26,24],[88,28,26]]);
    eyes(body,74,26);
    if (wild && !foe) {
      body.profile(oak,0,-2,6,[[84,35,33],[103,32,29],[112,16,15]]);
      body.box(oak,0,74,-19,54,36,20);
      body.box(blue,0,88,1,60,10,56);
      body.box(bone,0,41,19,54,13,9,0,0,-.42);
      for (const x of [-15,0,15]) body.beam(honey,[x,1,16],[x,-15,20],11,0);
    } else if (spear || id==='raider') {
      const helmet = foe ? [wine,ink] : [gold,steel];
      body.profile(k => helmet[k],0,0,6,
        [[81,36,34],[90,36,34],[109,19,19]]);
      if (foe) {
        horns(body,98);
        for (const s of sides) body.patch(red,s*14,65,26,10,7);
        body.box(wine,0,42,19,54,14,9,0,0,.49);
      } else body.box(blue,0,108,-5,13,16,49,-.14);
    } else if (id==='musketeer') {
      body.profile(navy,0,1,3,[[85,47,53],[101,52,59],[106,31,34]]);
      body.box(gold,0,94,30,16,14,6);
      body.beam(white,[25,94,-1],[36,120,-9],8,1);
      body.box(white,0,32,20,11,50,6,0,0,.68);
    } else if (id==='brigand') {
      body.profile(ink,0,0,8,[[84,45],[88,45],[89,30],[108,25]]);
      body.box(ink,0,15,-30,64,90,10,-.29);
      body.box(red,0,57,4,58,19,54);
    } else {
      body.profile(k => k===0 ? mark : (foe ? ink : iron),0,0,8,
        [[80,35,35],[87,35,35],[101,32,31],[112,18,18]]);
      body.box(foe ? ink : navy,0,32,-23,44,44,22);
      body.box(foe ? wine : steel,0,33,19,43,28,8);
    }
  }

  const arm = part('arm',37,44,0,'body');
  if (gun) {
    // Both hands follow the same shoulder pivot while raising the weapon.
    const modern = rocket || id==='rifleman';
    const sleeve = modern && !foe ? navy : coat;
    arm.beam(sleeve,[0,0,0],[2,-8,33],15,10);
    arm.beam(sleeve,[-69,0,0],[rocket ? -7 : -18,-8,52],16,10);
    arm.box(modern ? mark : (foe ? wine : gold),-59,-1,12,28,28,16,.12,.77);
    if (modern) arm.box(mark,2,-3,12,27,25,14,.18);
    arm.box(face,rocket ? -4 : -14,rocket ? 0 : -5,52,16,16,17);
    let length = 124, height = 0;
    if (rocket) {
      height = 20;
      arm.beam(ink,[3,20,-58],[3,20,93],18,16,6);
      arm.beam(red,[3,20,-61],[3,20,-44],21,18,6);
      arm.beam(wine,[3,20,83],[3,20,105],13,20,6);
      arm.beam(red,[3,20,105],[3,20,124],20,0,4);
      arm.box(iron,2,4,32,13,25,14);
    } else {
      const long = id==='musketeer';
      length = long ? 155 : 118;
      arm.box(long ? wood : ink,-5,-4,30,16,18,100);
      arm.box(iron,-5,4,78,11,11,(length-78)*2);
      arm.box(long ? gold : steel,-5,4,length-9,14,14,12);
      if (!long) arm.box(ink,-5,-16,44,13,28,19,-.28);
    }
    const flash = part('flash',rocket ? 3 : -5,height+3,length,'arm',true);
    flash.beam(gold,[0,0,0],[0,0,34],14,0);
    flash.box(white,0,0,5,7,35,8,0,0,.7);
  } else {
    body.beam(knight ? steel : face,[-32,42,0],[-42,20,27],16,13);
    const rim = wild ? oak : foe ? iron : gold;
    body.beam(rim,[-41,21,25],[-41,21,38],41,41,8);
    body.beam(wild ? honey : foe ? ink : blue,[-41,21,38],[-41,21,41],36,34,8);
    if (wild) {
      for (const x of [-54,-28]) body.patch(oak,x,21,42,3,56);
      body.patch(mark,-41,21,43,18,62);
    }
    body.diamond(foe ? red : white,-41,21,44,26,45);
    body.diamond(foe ? ink : gold,-41,21,45,12,22);
    arm.beam(knight ? steel : face,[0,0,0],[7,-13,37],16,11);
    if (spear) {
      arm.beam(oak,[7,-13,-55],[7,-13,134],6);
      arm.beam(foe ? red : gold,[7,-13,114],[7,-13,134],8);
      arm.beam(silver,[7,-13,134],[7,-13,175],14,0);
    } else if (knight) {
      arm.box(gold,7,0,36,39,7,10);
      arm.box(silver,7,34,36,16,66,8);
      arm.beam(white,[7,66,36],[7,88,36],10,0);
      arm.box(iron,7,-14,36,9,26,9);
    } else {
      arm.beam(oak,[7,-26,36],[14,46,36],7,18,5);
      arm.beam(foe ? iron : wood,[14,43,36],[15,66,36],19,13,5);
      if (foe) for (const s of sides) arm.beam(silver,[14+s*12,56,36],[14+s*30,60,36],7,0);
      arm.box(mark,14,41,36,31,10,31,0,.2,-.1);
    }
  }

  return (r,data) => {
    data.animate = (t,state) => {
      const walk = steps(r,t,state), hit = state==='attack' ? strike(t) : 0;
      const sway = sin(4*t), kick = hit**5;
      r.body.position.y = 55+2*sway+3*walk*walk;
      r.body.rotation.set(.035*sway+.18*hit-(gun ? .17*kick : 0),.11*walk,0);
      r.body.position.z = spear ? 11*hit : 0;
      r.arm.position.z = gun ? -10*kick : 8*hit;
      if (gun) {
        r.arm.rotation.x = (state==='attack' ? -.04-.22*kick : .45+.1*walk)+.03*sway;
        r.flash.visible = kick>.58;
      } else {
        r.arm.rotation.x = spear ? -.65+.49*hit : -.4+1.72*hit;
        r.arm.rotation.x += .12*walk+.035*sway;
        r.arm.rotation.z = spear ? -.24*(1-hit) : -.27+.48*hit;
      }
    };
    data.animate(0,'idle');
  };
}

function beast(part,id) {
  const horse = id==='horseman', coat = horse ? oak : coal, h = horse ? 91 : 44;
  const back = part('back',0,h);
  back.box(coat,0,horse ? 23 : 14,0,horse ? 81 : 54,horse ? 77 : 51,horse ? 166 : 115);
  for (const x of sides) for (const z of sides) {
    const leg = part('leg'+x+z,x*(horse ? 27 : 17),h,z*(horse ? 59 : 39));
    leg.beam(coat,[0,12,0],[0,-h+8,z*4],horse ? 19 : 12,horse ? 12 : 8);
    leg.box(ink,0,8-h,4+z*4,horse ? 23 : 16,16,horse ? 31 : 21);
  }
  if (horse) {
    back.beam(ink,[0,39,-71],[0,-47,-117],23,9,6);
    back.beam(coat,[0,23,59],[0,94,101],44,30,7);
    back.beam(ink,[0,62,44],[0,111,93],23,14);
    back.box(coat,0,93,122,54,50,83,.32);
    back.box(ink,0,81,153,51,34,30,.32);
    back.box(red,0,92,132,58,47,10,.32);
    for (const s of sides) {
      back.beam(coat,[17*s,111,99],[24*s,140,96],12,0);
      back.box(ink,26*s,101,123,6,9,10);
      back.box(coal,s*42,49,-7,24,64,29);
      back.box(ink,s*42,21,2,26,23,42);
    }
    back.box(wine,0,46,-14,88,44,92);
    back.box(ink,0,93,-13,56,64,44);
    back.box(red,0,116,-15,69,17,58);
    back.box(tan,0,140,-10,49,46,44);
    for (const s of sides) back.patch(ink,s*10,139,13,6,8);
    back.profile(coal,0,-12,6,[[148,37],[165,33],[177,14]]);
    horns(back,160);
    back.beam(ink,[-33,111,-8],[-31,91,44],16,12);
    back.beam(honey,[-32,91,44],[-30,88,126],3);
    const sword = part('sword',40,108,-5,'back');
    sword.beam(coal,[0,0,0],[16,-13,42],18,13);
    sword.box(gold,16,-3,42,43,8,13);
    sword.beam(silver,[16,0,42],[23,49,45],10,15);
    sword.beam(white,[23,48,45],[31,91,16],15,0);
  } else {
    back.beam(ink,[0,21,-44],[0,49,-81],14,18);
    back.beam(soot,[0,49,-81],[0,67,-106],19,0);
    back.profile(ink,0,32,6,[[-9,28],[29,43],[56,25]]);
    for (const z of [-26,-11]) back.box(wine,0,40,z,47,4,7,0,.27);
    const head = part('head',0,33,41,'back');
    head.box(coal,0,9,20,60,47,54);
    head.box(soot,0,1,47,33,21,34);
    head.box(ink,0,7,63,24,13,10);
    for (const s of sides) {
      head.beam(ink,[19*s,25,15],[25*s,59,11],16,0);
      head.patch(red,17*s,15,48,12,7);
      head.beam(bone,[12*s,-7,58],[12*s,-19,58],4,0);
    }
    // The lower jaw remains on the neck pivot as the snout snaps down.
    back.box(ink,0,11,63,40,29,32);
    back.box(red,0,10,84,30,6,35);
    back.box(ink,0,5,85,33,8,39);
  }
  return (r,data) => {
    data.animate = (t,state) => {
      const walk = state==='walk' ? sin(t*15) : 0, bite = state==='attack' ? strike(t) : 0;
      for (const x of sides) for (const z of sides) r['leg'+x+z].rotation.x = x*z*.54*walk;
      r.back.position.y = h+walk*walk*5+2*sin(4*t);
      r.back.position.z = horse ? 0 : bite*17;
      r.back.rotation.x = .04*walk+.12*bite;
      if (horse) r.sword.rotation.x = -.45+1.85*bite+.08*walk;
      else {
        r.head.rotation.x = (state==='attack' ? -.49+.69*bite : .04)+.055*sin(4*t);
      }
    };
    data.animate(0,'idle');
  };
}

function ram(part) {
  const cart = part('cart');
  cart.box(oak,0,74,-6,206,30,337);
  for (const s of sides) {
    for (const z of [-112,112]) {
      cart.box(wood,84*s,145,z,25,154,25);
      cart.beam(ink,[85*s,56,z],[121*s,56,z],58,58,8);
      cart.beam(honey,[121*s,56,z],[130*s,56,z],33,33,8);
      cart.beam(iron,[130*s,56,z],[138*s,56,z],14);
    }
    cart.box(wine,61*s,236,0,153,24,371,0,0,-s*.53);
    for (const z of [-145,0,145]) cart.box(ink,63*s,247,z,157,13,19,0,0,-s*.53);
    cart.beam(iron,[0,209,93*s],[0,133,93*s],9);
    // Two pushing figures share the same alternating pairs of feet.
    cart.box(coal,s*131,86,-186,47,59,40,-.24);
    cart.box(tan,s*131,126,-173,46,40,42);
    cart.box(ink,s*131,149,-174,57,23,55);
    cart.box(red,s*131,107,-176,51,13,51);
    for (const j of sides) cart.beam(ink,[s*131+j*21,95,-180],[s*108+j*10,83,-133],11);
  }
  for (const s of sides) {
    const leg = part(s<0 ? 'left':'right',0,62,-193);
    for (const x of sides) leg.box(ink,x*131+s*12,-31,0,19,62,24);
  }
  cart.box(red,0,276,0,29,20,381);
  const log = part('log',0,138);
  log.beam(wood,[0,0,-193],[0,0,214],41,41,8);
  for (const z of [-133,150,202]) log.beam(iron,[0,0,z-12],[0,0,z+12],45,45,8);
  log.beam(ink,[0,0,215],[0,0,246],45,28,8);
  log.diamond(red,0,0,247,34,39);
  return (r,data) => {
    data.animate = (t,state) => {
      const move = steps(r,t,state,10);
      r.log.position.z = state==='attack' ? 121*strike(t)-36 : move*6+4*sin(3*t);
      r.cart.rotation.x = move*.018;
    };
  };
}

function vehicle(part,id) {
  const tank = id==='tank', paint = tank ? blue : coal, trim = tank ? white : red;
  const hull = part('hull');
  hull.profile(k => k ? paint : iron,0,0,4,[[37,130,208],[93,164,245],[136,132,194]]);
  hull.box(tank ? navy : ink,0,97,-160,183,35,21);
  hull.box(trim,0,116,147,37,12,69,.64);
  for (const s of sides) {
    hull.box(tank ? gold : red,72*s,99,164,28,20,20);
    hull.box(paint,102*s,95,0,51,24,319);
    if (tank) {
      hull.box(ink,100*s,46,0,52,88,335);
      for (let z=-124; z<=124; z+=62) {
        hull.beam(iron,[124*s,43,z],[131*s,43,z],32,32,6);
        hull.beam(steel,[131*s,43,z],[135*s,43,z],16,16,5);
      }
    } else {
      for (const z of [-132,0,132]) {
        hull.beam(ink,[80*s,52,z],[131*s,52,z],52,52,10);
        hull.beam(soot,[131*s,52,z],[137*s,52,z],32,32,8);
        hull.beam(wine,[137*s,52,z],[142*s,52,z],16,16,6);
      }
      hull.box(red,115*s,117,8,23,22,110);
    }
  }
  if (tank) {
    const tread = part('tread');
    for (const s of sides) for (let i=-3; i<=3; i++)
      tread.box(iron,102*s,47,41*i,56,93,15);
  }
  const top = part('top',0,135,tank ? -19 : -34);
  top.profile(k => k===0 ? ink : paint,0,0,8,[[0,83],[14,86],[23,112,115],[80,84,83]]);
  top.box(trim,0,81,0,32,5,144);
  top.profile(tank ? navy : ink,-34,-25,8,[[80,36],[94,34]]);
  top.box(tank ? ice : red,0,54,89,92,15,13);
  top.beam(iron,[52,65,-35],[55,137,-48],4,2);
  const gun = part('gun',0,43,68,'top');
  const reach = tank ? 233 : 189;
  gun.box(tank ? navy : wine,0,0,20,69,61,51);
  gun.beam(iron,[0,0,34],[0,0,reach],tank ? 21 : 12,tank ? 17 : 10,8);
  gun.beam(ink,[0,0,reach-39],[0,0,reach],tank ? 24 : 15,tank ? 24 : 15,8);
  gun.beam(trim,[0,0,reach-47],[0,0,reach-36],tank ? 22 : 13);
  const flash = part('flash',0,0,reach,'gun',true);
  flash.beam(gold,[0,0,0],[0,0,70],31,0,6);
  flash.beam(white,[0,-39,9],[0,39,9],11);
  return (r,data) => {
    data.animate = (t,state) => {
      const recoil = state==='attack' ? strike(t)**6 : 0;
      if (tank) r.tread.position.z = state==='walk' ? 41*((t*6)%1-.5) : 0;
      r.top.rotation.y = state==='idle' ? sin(2*t)*.19 : 0;
      r.top.rotation.x = state==='walk' ? sin(17*t)*.025 : -.09*recoil;
      r.gun.position.z = 68-37*recoil;
      r.flash.visible = recoil>.45;
      r.flash.scale.setScalar(recoil);
    };
    data.animate(0,'idle');
  };
}

function walker(part,id) {
  const enemy = id==='warmech', paint = enemy ? coal : blue;
  const trim = enemy ? wine : white, signal = enemy ? red : cyan;
  for (const s of sides) {
    const leg = part(s<0 ? 'left':'right',s*54,175);
    leg.beam(iron,[0,0,0],[0,-106,-13],37,30,6);
    leg.box(paint,0,-112,0,67,82,75,-.13);
    leg.box(trim,0,-88,36,58,34,26,-.13);
    leg.box(ink,0,-154,14,82,42,119);
    leg.box(paint,0,-145,42,77,36,65,.21);
    leg.beam(steel,[s*31,-89,0],[s*43,-89,0],22,22,6);
  }
  const chest = part('chest',0,177);
  chest.profile(k => [iron,paint,trim,paint][k],0,0,6,
    [[-26,74,63],[32,87,65],[97,132,95],[119,126,91],[142,86,65]]);
  chest.box(ink,0,174,1,115,78,101);
  chest.box(paint,0,207,0,129,32,114);
  chest.box(trim,0,151,35,117,23,47);
  const lights = part('lights',0,0,0,'chest',true);
  if (enemy) {
    lights.beam(red,[0,178,50],[0,178,64],25,19,8);
    lights.diamond(bone,0,178,65,14,21);
  } else lights.box(cyan,0,178,52,96,19,12);
  for (const s of sides) {
    chest.box(iron,s*64,89,-79,63,132,48);
    chest.box(paint,s*138,107,0,82,78,119,0,0,-s*.18);
    chest.box(trim,s*138,132,0,87,21,126,0,0,-s*.18);
    if (enemy) chest.beam(soot,[s*140,134,0],[s*185,216,-28],31,0);
    const arm = part(s<0 ? 'port':'starboard',s*141,86,0,'chest');
    arm.box(iron,0,-45,-10,58,116,60,.18);
    arm.beam(paint,[0,-88,-56],[0,-88,93],55,53,8);
    arm.beam(trim,[0,-88,69],[0,-88,93],56,56,8);
    arm.beam(ink,[0,-88,92],[0,-88,132],41,40,8);
    arm.beam(signal,[0,-88,132],[0,-88,136],29,29,8);
    lights.box(signal,s*43,92,78,40,12,9);
  }
  return (r,data) => {
    r.root.scale.setScalar(enemy ? .00125 : .001);
    data.animate = (t,state) => {
      const move = steps(r,t,state,9);
      r.chest.position.y = 177+4*sin(t*4)+10*move*move;
      r.chest.rotation.y = .15*move;
      for (const s of sides) {
        const arm = s<0 ? r.port : r.starboard;
        const kick = state==='attack' ? strike(t+(s<0 ? 0 : .3))**5 : 0;
        arm.rotation.x = state==='attack' ? -.3*kick : .32+.23*s*move;
        arm.position.z = -44*kick;
      }
    };
    data.animate(0,'idle');
  };
}

function drone(part) {
  const body = part('body',0,300);
  body.profile(k => [ink,wine,coal][k],0,0,8,[[-24,30,40],[0,50,61],[9,50,61],[29,27,39]]);
  body.box(ink,0,-16,46,42,29,31);
  const glow = part('lights',0,0,0,'body',true);
  glow.box(red,0,-11,63,28,11,6);
  glow.beam(red,[0,29,0],[0,33,0],15,14,6);
  for (const x of sides) for (const z of sides) {
    const a = x*81, b = z*77;
    body.beam(ink,[x*22,0,z*24],[a,6,b],13,8);
    body.beam(coal,[a,-9,b],[a,15,b],16,16);
    const rotor = part('rotor'+x+z,a,18,b,'body');
    rotor.box(iron,0,0,0,88,4,12);
    rotor.box(red,0,0,0,11,5,85);
    rotor.box(ink,0,3,0,17,8,17);
  }
  return (r,data) => {
    data.animate = (t,state) => {
      const kick = state==='attack' ? strike(t)**4 : 0;
      r.body.position.y = 300+11*sin(5*t)+15*kick;
      r.body.position.z = -28*kick;
      r.body.rotation.set(state==='walk' ? .26 : .06+.42*kick,0,.06*sin(t*4));
      r.lights.scale.x = 1+kick*.7;
      for (const x of sides) for (const z of sides) r['rotor'+x+z].rotation.y = x*z*t*41;
    };
    data.animate(0,'idle');
  };
}

// The bow bends back towards the string at both tips.
function bow(p,x,y,z,size,vertical) {
  for (const s of sides) {
    const point = (u,v) => vertical ? [x,y+s*u*size,z+v*size] : [x+s*u*size,y,z+v*size];
    p.beam(oak,point(0,0),point(.59,-.09),size*.095,size*.08);
    p.beam(wood,point(.59,-.09),point(1,-.42),size*.085,size*.045);
    p.beam(bone,point(1,-.42),point(0,-.84),size*.014);
  }
  p.beam(honey,[x,y,z-size*.84],[x,y,z+size*.32],size*.039);
  p.beam(silver,[x,y,z+size*.3],[x,y,z+size*.52],size*.087,0);
}

function lookout(base,seat,weapon) {
  for (const s of sides) {
    for (const j of sides) {
      base.beam(oak,[s*177,3,j*177],[s*148,453,j*148],36,30);
      base.box(iron,s*174,41,j*174,60,40,60);
      base.beam(wood,[s*162,70,j*162],[-s*144,359,j*151],21);
      base.beam(wood,[s*165,70,j*161],[s*151,359,-j*144],21);
    }
    base.box(honey,0,438,s*172,370,19,22);
    base.box(honey,s*172,438,0,22,19,370);
    base.box(oak,0,340,s*168,414,38,30);
    base.box(oak,s*168,340,0,30,38,414);
  }
  base.box(wood,0,374,0,417,38,417);
  base.box(blue,0,326,187,84,103,8);
  base.diamond(gold,0,326,192,51,72);
  for (const s of sides) seat.box(navy,17*s,34,0,28,68,34);
  seat.box(blue,0,96,0,69,73,57);
  seat.box(gold,0,82,0,73,11,60);
  seat.box(skin,0,155,4,61,56,53);
  eyes(seat,154,31);
  seat.profile(k => k===0 ? gold : blue,0,0,8,[[168,46],[176,45],[201,26]]);
  seat.box(white,0,206,-11,12,26,31,-.45);
  seat.beam(blue,[-36,113,0],[-28,123,39],16);
  seat.beam(blue,[36,111,0],[20,123,96],16,10);
  weapon.box(skin,19,0,0,24,24,22);
  bow(weapon,8,0,0,103,true);
}

function masonry(base,brick) {
  const stone = [0x8d99ad,0xb2bac9,0x99a7ba], clay = [0xb35439,0xcd6d45,0x974536];
  const colors = brick ? clay : stone, h = brick ? 291 : 481;
  const n = brick ? 10 : 8, radius = brick ? 334 : 271;
  base.profile(iron,0,0,n,[[0,radius+39],[50,radius+39],[77,radius]]);
  // Slightly recessed seams give the courses a readable silhouette.
  const layers = [[74,radius]];
  for (let i=1; i<=5; i++) {
    const y = 74+(h-74)*i/5, r = radius-8*i;
    layers.push([y-5,r],[y,r-5]);
  }
  base.profile((k,i) => k%2 ? (brick ? oak : iron) : colors[(i+k)%3],0,0,n,layers);
  base.profile(k => [iron,blue,gold,steel][k],0,0,n,
    [[h-4,radius-45],[h+31,radius+14],[h+55,radius+14],[h+63,radius+16],[h+80,radius+16]]);
  for (let i=0; i<8; i++) {
    const a = i*PI/4;
    if (!brick) {
      base.box(steel,sin(a)*237,h+114,cos(a)*237,106,78,79,0,a);
      base.box(ink,sin(a)*223,332,cos(a)*223,26,101,26,0,a);
    } else {
      base.box(iron,sin(a)*305,h+90,cos(a)*305,133,29,72,0,a);
    }
  }
  base.box(oak,0,100,radius-6,122,186,33);
  base.patch(ink,0,99,radius+12,89,165);
  base.diamond(gold,0,111,radius+13,38,56);
}

function tower(part,id) {
  const watch = id==='watchtower', stone = id==='stonetower', cannon = id==='cannontower';
  const laser = id==='lasertower';
  const base = part('base'), seat = part('seat');
  // The four flat sides of the footing meet wall ends at the tile boundary.
  const edge = 500/cos(PI/8);
  const paving = watch ? [0xad7853,0x976344] : [0x7a879a,0x8894a5];
  base.profile((k,i) => k===0 ? (watch ? oak : iron) : paving[i%2],
    0,0,8,[[0,edge],[21,edge],[30,watch ? 218 : 286]]);
  // Locations in the rotating seat's frame. The origin of the moving part
  // follows the recoil, so the launch point stays attached to it.
  const [deck,pivot,offset,tip] = ({
    watchtower:[393,124,101,54], stonetower:[561,142,0,302],
    cannontower:[371,117,0,348], turret:[342,118,0,359], lasertower:[581,108,0,245],
  })[id];
  const gun = part('weapon',0,pivot,offset,'seat');
  if (watch) {
    lookout(base,seat,gun);
  } else if (stone || cannon) {
    masonry(base,cannon);
    seat.profile(iron,0,0,8,[[0,149],[21,146],[38,101]]);
    if (stone) {
      seat.box(oak,0,81,0,99,112,118);
      for (const s of sides) seat.beam(wood,[s*89,32,0],[s*28,133,0],23);
      gun.box(wood,0,-17,25,71,52,397);
      gun.box(gold,0,-15,-116,79,61,26);
      bow(gun,0,12,167,259,false);
    } else {
      for (const s of sides) {
        seat.box(wood,s*102,72,0,45,100,245);
        seat.beam(iron,[s*70,102,0],[s*147,102,0],70,70,8);
        seat.beam(gold,[s*147,102,0],[s*154,102,0],29,24,8);
      }
      gun.beam(ink,[0,0,-156],[0,0,tip],99,63,10);
      for (const z of [-99,68,294]) {
        const r = z<0 ? 107 : z<100 ? 93 : 80;
        gun.beam(z===294 ? gold : iron,[0,0,z],[0,0,z+33],r,r,10);
      }
      gun.beam(0x0b0a10,[0,0,tip],[0,0,tip+2],50,50,8);
    }
  } else {
    const h = deck-120;
    base.profile(k => [iron,navy,steel,white,blue,iron][k],0,0,10,
      [[0,342],[46,342],[84,287],[h,laser ? 138 : 247],[h+46,245],[h+86,245],[deck,193]]);
    for (let i=0; i<6; i++) {
      const a = i*PI/3;
      base.beam(blue,[sin(a)*284,49,cos(a)*284],[sin(a)*171,h+29,cos(a)*171],50,31);
      base.box(laser ? cyan : gold,233*sin(a),h+66,233*cos(a),51,20,28,0,a);
    }
    seat.profile(navy,0,0,8,[[0,184],[41,183],[77,147]]);
    seat.box(blue,0,104,-38,296,125,221);
    seat.box(white,0,169,-52,263,27,175);
    for (const s of sides) {
      seat.box(steel,s*152,101,0,55,124,184);
      seat.box(gold,s*181,108,0,10,30,126);
    }
    if (laser) {
      gun.beam(navy,[0,0,26],[0,0,201],106,87,10);
      gun.beam(white,[0,0,155],[0,0,203],113,114,10);
      const lens = part('lens',0,0,203,'weapon',true);
      lens.beam(cyan,[0,0,0],[0,0,34],88,55,10);
      lens.beam(white,[0,0,34],[0,0,42],45,23,8);
    } else {
      for (const s of sides) {
        const x = s*84;
        gun.beam(iron,[x,0,42],[x,0,tip],42,30,8);
        for (const z of [108,162,291]) gun.beam(ink,[x,0,z],[x,0,z+36],48,48,8);
        gun.beam(gold,[x,0,321],[x,0,341],44,44,8);
      }
    }
  }
  const flash = part('flash',0,0,tip,'weapon',true);
  if (laser) flash.beam(cyan,[0,0,0],[0,0,117],51,0,8);
  else if (watch || stone) flash.beam(gold,[0,9,-40],[0,9,53],11,0);
  else for (const s of cannon ? [0] : sides) {
    const x = 84*s;
    flash.beam(gold,[x,0,0],[x,0,109],53,0,6);
    flash.beam(white,[x,-64,11],[x,64,11],16);
  }
  return (r,data) => {
    r.seat.position.y = deck;
    const muzzle = data.muzzle = new THREE.Vector3();
    let firedAt;
    function locate() {
      r.weapon.updateMatrix();
      r.seat.updateMatrix();
      muzzle.set(watch ? 8 : 0,stone ? 12 : 0,tip)
        .applyMatrix4(r.weapon.matrix).applyMatrix4(r.seat.matrix).multiplyScalar(.001);
    }
    data.aim = angle => {
      r.seat.rotation.y = angle;
      locate();
    };
    data.animate = (t,firing) => {
      // Begin the recoil on the first firing frame, even for brief bursts.
      if (!firing) firedAt = undefined;
      else firedAt ??= t;
      const pulse = firing ? (.5+.5*cos((t-firedAt)*tau/.6))**4 : 0;
      r.weapon.position.z = offset-pulse*(watch ? 12 : 44);
      r.weapon.rotation.x = -(cannon ? .08 : 0)-pulse*.085;
      r.flash.visible = pulse>.23;
      r.flash.scale.setScalar(pulse);
      if (laser) r.lens.scale.setScalar(1+.12*pulse);
      locate();
    };
    data.animate(0,false);
  };
}

function wall(part,id) {
  const woodWall = id==='palisade';
  const post = part('post'), dirs = ['north','east','south','west'];
  if (woodWall) {
    post.profile(k => [wood,iron,honey][k],0,0,5,
      [[0,89],[185,89],[224,89],[300,0]]);
  } else {
    post.profile(k => [iron,steel,iron,silver,steel][k],0,0,4,
      [[0,212],[53,212],[284,212],[306,212],[324,212],[400,212]]);
    post.patch(blue,0,222,151,81,103);
    post.diamond(gold,0,223,152,45,73);
  }
  for (const dir of dirs) {
    const arm = part(dir);
    if (woodWall) {
      arm.box(oak,0,134,275,120,48,450);
      for (let i=0; i<4; i++) arm.profile(k => k ? honey : i%2 ? wood : 0x92502a,
        0,115+110*i,4,[[0,77,78],[213,77,78],[i%2 ? 266 : 288,0]]);
    } else {
      arm.profile(k => [iron,0x9bafc4,0x8c9fb5,steel][k],0,325,4,
        [[0,212,248],[53,212,248],[169,212,248],[284,212,248],[317,212,248]]);
      for (const z of [240,449]) arm.box(silver,0,357,z,300,81,102);
    }
  }
  return (r,data) => {
    dirs.forEach((dir,i) => { r[dir].rotation.y = PI-i*PI/2; });
    data.link = (n,e,s,w) => {
      r.north.visible = !!n;
      r.east.visible = !!e;
      r.south.visible = !!s;
      r.west.visible = !!w;
    };
    data.link(false,false,false,false);
  };
}

function shot(part,id) {
  // Center the beam so scaling it along Z spans both sides of the midpoint.
  const p = part('projectile',0,0,id==='laser' ? -250 : 0,'root',id==='bullet' || id==='laser');
  if (id==='ball') {
    p.profile(ink,0,0,7,[[0,14],[25,26],[50,14]]);
  } else if (id==='laser' || id==='bullet') {
    const laser = id==='laser', length = laser ? 500 : 80, r = laser ? 9 : 6;
    p.beam(laser ? cyan : 0xffef51,[0,r,0],[0,r,length],r*.65,r,6);
    p.beam(white,[0,r,length*.83],[0,r,length],r*1.04,0,6);
  } else if (id==='rocket') {
    p.beam(iron,[0,13,13],[0,13,74],13,13,5);
    p.beam(red,[0,13,74],[0,13,100],16,0,5);
    p.beam(orange,[0,13,0],[0,13,16],3,10);
    for (const s of sides) {
      const a = [s*9,13,13], b = [s*23,13,8], c = [s*9,13,46];
      p.face(red,a,b,c);
      p.face(red,c,b,a);
    }
  } else {
    const bolt = id==='bolt', len = bolt ? 160 : 120, r = bolt ? 6 : 3;
    p.beam(bolt ? oak : honey,[0,11,0],[0,11,len-23],r);
    p.beam(steel,[0,11,len-24],[0,11,len],r*2.55,0);
    p.box(blue,0,11,15,4,21,27);
    for (const s of sides) {
      const a = [0,11,0], b = [s*14,11,0], c = [0,11,32];
      p.face(white,a,b,c);
      p.face(white,c,b,a);
    }
  }
}

function flag(part,base,x,z,height,enemy) {
  const w = height*.22, h = height*.3, y = height*.79;
  base.beam(oak,[x,0,z],[x,height-12,z],10,8,6);
  base.beam(enemy ? iron : gold,[x,height-33,z],[x,height,z],19,0,6);
  const cloth = part('cloth',x,y,z), tail = part('tail',w,0,0,'cloth');
  const color = enemy ? red : blue;
  cloth.box(color,w/2,0,0,w+2,h,5);
  for (const s of sides) cloth.box(enemy ? wine : gold,w/2,s*h*.46,0,w+2,h*.08,7);
  for (const s of sides) {
    const points = [[w*.5,-h*.32,4*s],[w*.85,0,4*s],[w*.5,h*.32,4*s],[w*.15,0,4*s]];
    cloth.face(enemy ? ink : white,...(s<0 ? points.reverse() : points));
    const a = [0,s*h/2,0], b = [w*1.14,s*h*.44,0], c = [w*.54,0,0], d = [0,0,0];
    tail.face(color,a,b,c,d);
    tail.face(color,d,c,b,a);
  }
}

function prop(part,id) {
  const base = part('base');
  if (id==='rubble') {
    const stones = [iron,soot,0x898087,0xbfa891];
    for (let i=0; i<27; i++) {
      const a = 2.4*i, d = 62*Math.sqrt(i), h = 124-d*.29;
      base.box(stones[i%4],sin(a)*d,h*.5+6,cos(a)*d,86+(i%5)*21,h,113,.07*cos(i),a,.09*sin(i));
    }
    for (let i=0; i<5; i++) {
      const a = i*2.1;
      base.box(i%2 ? ink : 0x46312d,149*sin(a),100,151*cos(a),44,39,416,.14,a+.67);
    }
    return;
  }
  if (id==='camp') {
    for (const s of sides) {
      const x = s*218, z = s*51-156;
      for (const j of sides) {
        base.box(j<0 ? ink : coal,x+j*96,135,z,340,17,382,0,0,-j*.97);
        base.beam(oak,[x+j*202,6,z+197],[x,288,z+197],11);
        base.beam(wine,[x+j*191,12,z+206],[x,271,z+206],13);
      }
      base.face(coal,[x,271,z+190],[x+72,4,z+190],[x+190,4,z+190]);
      base.face(coal,[x,271,z+190],[x-190,4,z+190],[x-72,4,z+190]);
      base.face(0x100e18,[x-184,3,z+165],[x+184,3,z+165],[x,258,z+165]);
      base.face(ink,[x,271,z-186],[x+185,0,z-186],[x-185,0,z-186]);
      base.beam(wood,[x,277,z-211],[x,277,z+222],13);
    }
    flag(part,base,298,218,430,true);
    for (let i=0; i<9; i++) {
      const a = tau*i/9;
      base.box(i%2 ? iron : soot,113*sin(a),23,260+113*cos(a),64,46,54,0,a);
    }
    for (const s of sides) base.box(oak,0,38,260,47,51,196,0,s*.88);
    const fire = part('fire',0,46,260,'root',true);
    fire.profile(orange,0,0,6,[[0,53],[62,67],[153,0,0,21]]);
    for (const s of sides) fire.beam(gold,[34*s,0,42],[48*s,96,41],41,0,5);
    fire.beam(bone,[0,0,55],[0,71,69],28,0,5);
  } else {
    const enemy = id==='warn';
    flag(part,base,0,0,enemy ? 500 : 350,enemy);
    base.profile(enemy ? coal : steel,0,0,6,[[0,46],[19,47],[38,19]]);
    if (enemy) {
      base.beam(oak,[-80,0,0],[-100,338,0],13,10);
      base.profile(bone,-100,0,8,[[259,35,31],[283,59,46],[337,56,45],[355,35,32]]);
      for (const s of sides) {
        base.box(ink,-100+s*21,308,42,23,25,7,0,0,s*.18);
        base.beam(bone,[-100+s*61,195,7],[-100-s*61,253,7],10);
      }
      base.diamond(ink,-100,286,44,14,16);
      for (let i=-1; i<=1; i++) base.box(bone,-100+16*i,262,29,13,27,19);
    }
  }
  return (r,data) => {
    data.animate = t => {
      r.cloth.rotation.y = .31*sin(7*t);
      r.tail.rotation.y = .59*sin(7*t-1.35);
      r.tail.rotation.z = .075*sin(5*t);
      if (r.fire) {
        r.fire.scale.y = 1+.14*sin(18*t)+.12*cos(11*t);
        r.fire.rotation.z = .14*sin(13*t);
      }
    };
    data.animate(0);
  };
}
