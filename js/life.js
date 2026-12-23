// Moving miniatures. Coordinates below are thousandths of a tile, facing +Z.
import * as THREE from 'three';
import { roll } from './pace.js';

const meta = kind => (eraMin, eraMax, speed, weight) => ({ kind, eraMin, eraMax, speed, weight });
const person = meta('person'), animal = meta('animal'), land = meta('land');
const water = meta('water'), air = meta('air');
export const ACTORS = {
  caveman: person(0, 0, .36, 5),
  hunter_p: person(0, 1, .48, 3),
  villager_ancient: person(1, 2, .39, 5),
  farmer: person(1, 4, .35, 5),
  merchant: person(1, 3, .34, 3),
  soldier: person(1, 3, .43, 2),
  knight: person(2, 3, .37, 2),
  monk: person(2, 3, .30, 2),
  noble: person(3, 4, .32, 2),
  worker: person(4, 5, .44, 5),
  citizen: person(4, 7, .42, 5),
  child: person(0, 7, .70, 3),
  businessman: person(5, 7, .50, 3),
  scientist: person(5, 7, .38, 2),
  astronaut: person(7, 7, .31, 4),
  robot: person(6, 7, .46, 3),

  mammoth: animal(0, 0, .19, 2),
  deer: animal(0, 7, .49, 4),
  boar: animal(0, 3, .34, 3),
  rabbit: animal(0, 7, .52, 5),
  wolf: animal(0, 2, .55, 2),
  dog: animal(0, 7, .60, 4),
  sheep: animal(1, 7, .23, 5),
  cow: animal(1, 7, .18, 4),
  chicken: animal(1, 7, .29, 5),
  horse: animal(1, 5, .56, 3),

  oxcart: land(1, 3, .50, 4),
  horsecart: land(2, 4, .75, 4),
  carriage: land(3, 4, .84, 3),
  steamtruck: land(4, 4, .65, 3),
  car: land(5, 7, 1.15, 5),
  truck: land(5, 7, .90, 3),
  bus: land(5, 7, .84, 2),
  hovercar: land(7, 7, 1.20, 5),

  canoe: water(0, 1, .37, 4),
  fishingboat: water(1, 5, .32, 5),
  galley: water(1, 2, .48, 3),
  sailship: water(3, 4, .45, 4),
  steamship: water(4, 5, .53, 3),
  cargoship: water(5, 7, .42, 4),
  yacht: water(5, 7, .70, 3),

  bird: air(0, 7, .82, 5),
  eagle: air(0, 7, .91, 2),
  balloon: air(3, 5, .30, 2),
  airship: air(4, 5, .30, 2),
  biplane: air(4, 5, 1.55, 4),
  airliner: air(5, 7, 2.10, 4),
  helicopter: air(5, 7, 1.50, 2),
  drone: air(6, 7, 1.60, 3),
  shuttle: air(7, 7, 2.45, 3),
};

const { sin, cos, PI } = Math, TAU = PI * 2, sides = [-1, 1];
const ink = 0x252635, iron = 0x465063, steel = 0xaec2ce, white = 0xfff9e8, cream = 0xffdea0;
const wood = 0xa36538, oak = 0x653d2b, gold = 0xffbc36, red = 0xdb4437, navy = 0x233e64;
const glass = 0x295476, sky = 0x94e6ff, mint = 0x40e9e3, orange = 0xf57832;
const paint = [0xe74939, 0x288bd2, 0xffb529, 0x199d88];
const cloth = [0x288e8a, 0xc14743, 0x496dad, 0xe28d31];
const fur = [0xb96c38, 0x75432a, 0xd59855, 0x544040];
const wool = [white, 0xe6d6bd, 0xfff0cc, 0xb0a69d];
const skin = [0xffba81, 0x995033, 0xd78456, 0xffcc9e];

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
const cache = new Map();

// Emit flat faces directly into one buffer per joint. Profiles run from base
// to tip along Y, or along Z for hulls and fuselages.
class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c, a, b, d, e) {
    this.color.setHex(c);
    const { r, g, b: blue } = this.color;
    this.positions.push(...a, ...b, ...d);
    this.colors.push(r,g,blue, r,g,blue, r,g,blue);
    if (e) {
      this.positions.push(...a, ...d, ...e);
      this.colors.push(r,g,blue, r,g,blue, r,g,blue);
    }
  }

  // Rings wind outwards as seen from the positive end of the axis.
  rings(c, rings) {
    const n = rings[0].length, last = rings.at(-1);
    const tint = typeof c === 'function' ? c : () => c;
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      for (let i = 0; i < n; i++) {
        const j = (i+1) % n;
        this.face(tint(i,k-1), a[i], a[j], b[j], b[i]);
      }
    }
    for (let i = 2; i < n; i++) {
      this.face(tint(0,0), rings[0][0], rings[0][i], rings[0][i-1]);
      this.face(tint(0,rings.length-2), last[0], last[i-1], last[i]);
    }
  }

  profile(c, x, y, z, n, sections, alongZ = false) {
    this.rings(c, sections.map(([h, w, d = w, offset = 0]) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i+.5)*TAU/n, u = sin(a)*w, v = cos(a)*d;
        return alongZ ? [x+u,y+offset-v,z+h] : [x+u,y+h,z+offset+v];
      })));
  }

  box(c, x,y,z, w,h,d, rx=0, ry=0, rz=0) {
    const rot = new THREE.Euler(rx,ry,rz);
    const v = new THREE.Vector3();
    this.rings(c, sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
  }

  // Tapered beam between two arbitrary points (radius measured to corners).
  rod(c, a, b, r, end=r, n=4) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
    const v = new THREE.Vector3();
    this.rings(c, [a,b].map(([x,y,z],k) => Array.from({ length:n }, (_,i) => {
      const angle = (i+.5)*TAU/n, radius = k ? end : r;
      v.set(sin(angle)*radius,0,cos(angle)*radius).applyQuaternion(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
  }

  // Convex plan view in clockwise XZ order, e.g. swept wings.
  plate(c, y, h, points) {
    this.rings(c, sides.map(s => points.map(([x,z]) => [x,y+s*h/2,z])));
  }

  finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

function build(id, variant) {
  const parts = [];
  function part(name, x=0, y=0, z=0, parent='root') {
    const shape = new Part();
    parts.push({ name, x, y, z, parent, shape });
    return shape;
  }
  const builders = { person: buildPerson, animal: buildAnimal, land: buildLand, water: buildBoat, air: buildAir };
  const builder = builders[ACTORS[id]?.kind];
  if (!builder) part('box').box(orange, 0,25,0, 50,50,50);
  const animate = builder ? builder(part,id,variant) : () => {};
  return {
    joints: parts.map(({shape, ...joint}) => ({ ...joint, geo: shape.finish() })),
    animate,
  };
}

export function createActor(id) {
  const known = Object.hasOwn(ACTORS, id);
  const variant = known ? Math.floor(Math.random()*4) : 0;
  const key = known ? id + variant : '?';
  if (!cache.has(key)) cache.set(key, build(known ? id : '', variant));
  const { joints, animate } = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  group.add(root);
  root.scale.setScalar(id === 'child' ? .00072 : .001);
  const rig = { root };
  for (const { name, x, y, z, parent, geo } of joints) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.position.set(x,y,z);
    rig[parent].add(mesh);
    rig[name] = mesh;
  }
  group.userData.animate = (t, moving) => animate(rig,t,moving);
  return group;
}

// People. The torso pivot is at the hips so looking around leaves both feet planted.
function eyes(p, x,y,z, size, color=ink) {
  for (const s of sides) {
    const l = s*x-size/2, r = l+size;
    p.face(color,[l,y-size,z],[r,y-size,z],[r,y+size*.4,z],[l,y+size*.4,z]);
  }
}

function buildPerson(part,id,v) {
  const bot = id === 'robot', suit = id === 'astronaut', knight = id === 'knight';
  const child = id === 'child', monk = id === 'monk', wild = id === 'caveman' || id === 'hunter_p';
  const long = monk || id === 'scientist' || id === 'villager_ancient';
  const accent = cloth[v], face = skin[v], hair = [oak,ink,0x412b24,0xc07b34][v];
  const shirt = ({
    caveman: fur[v], hunter_p: fur[v], knight: steel, soldier: 0xa54b36,
    monk: [0x7e4532,0x9d613b,0x564042,0xad753d][v], businessman: [navy,iron,ink,0x3e5371][v],
    astronaut: white, scientist: white, robot: steel, noble: [0x842f8b,0xb02d53,navy,0x31795e][v],
  })[id] ?? accent;
  const trousers = wild ? face : knight || bot ? iron : suit ? white : monk ? shirt : navy;
  const body = part('body',0,52);
  const arms = [];
  for (const s of sides) {
    const leg = part(s < 0 ? 'legL' : 'legR',s*11,52);
    leg.box(trousers,0,-21,0,17,44,19);
    leg.box(wild ? face : bot ? accent : ink,0,-45,3,19,14,26);
    const arm = part(s < 0 ? 'armL' : 'armR',s*29,44,0,'body');
    arm.box(wild ? face : shirt,s,-14,0,16,36,21);
    arm.box(bot ? iron : suit || knight ? ink : face,s,-36,1,14,15,17);
    arms.push(arm);
  }
  body.profile(shirt,0,0,0,4,[[long ? -24 : -3,long ? 39 : 32,long ? 31 : 24],[48,30,21]]);
  body.box(monk ? cream : knight ? gold : oak,0,7,0,48,6,36);

  if (suit || bot) {
    body.profile(suit ? white : iron,0,0,0,8,[[51,26,24],[59,33,31],[98,33,31],[106,24,23]]);
    body.box(suit ? gold : ink,0,78,25,48,29,14);
    if (bot) {
      eyes(body,11,81,32.5,8,mint);
      body.rod(iron,[0,104,0],[0,119,0],3);
      body.box(accent,0,119,0,11,11,11);
      body.box(accent,0,31,16,32,18,4);
      body.box(mint,0,31,19,17,5,3);
    } else {
      body.box(steel,0,30,-24,42,51,22);
      body.box(accent,0,31,17,29,18,5);
      body.box(cream,-12,85,33,16,5,2);
      body.box(accent,0,54,0,45,6,41);
    }
  } else {
    body.profile(face,0,0,2,8,[[49,25,23],[92,27,25]]);
    eyes(body,10,71,25,5);
    if (!knight && !monk) {
      if (!['soldier','worker','farmer','noble','child'].includes(id)) body.box(hair,0,92,0,51,15,48);
      body.box(hair,0,76,-17,49,24,15);
    }
  }

  const [left,right] = arms;
  switch (id) {
    case 'caveman':
    case 'hunter_p':
      body.box(cream,0,36,1,52,12,35,0,0,-.35);
      body.box(hair,-19,82,14,13,18,20);
      body.box(hair,5,100,-3,26,13,31,0,0,.23);
      if (id === 'caveman') {
        right.rod(oak,[1,-43,0],[13,28,22],6,15,6);
        right.rod(wood,[13,25,21],[14,40,24],16,11,6);
        break;
      }
      // Hunter and guard share a tall pointed silhouette.
      spear(right);
      break;
    case 'villager_ancient':
      body.box(cream,0,32,16,10,55,5,0,0,-.72);
      body.box(gold,0,86,0,54,5,51);
      break;
    case 'farmer':
      body.profile(0xf1bf53,0,0,0,10,[[91,46],[97,46],[98,27],[114,21]]);
      body.rod(oak,[0,98,0],[0,103,0],28,27,8);
      right.rod(wood,[0,-69,17],[0,35,-11],4);
      right.box(iron,0,-67,26,24,6,24,-.25);
      break;
    case 'merchant':
      body.box(wood,0,36,-34,57,62,38);
      body.box(oak,0,36,-35,12,65,41);
      body.rod(cream,[-34,72,-36],[34,72,-36],13,13,6);
      for (const s of sides) body.box(cream,15*s,31,15,6,38,4);
      break;
    case 'soldier':
      body.profile(steel,0,0,0,8,[[81,32],[94,31],[105,14]]);
      left.rod(accent,[0,-28,7],[0,-28,17],31,30,8);
      left.rod(gold,[0,-28,17],[0,-28,24],11,6,6);
      spear(right);
      break;
    case 'knight':
      body.profile(steel,0,0,0,8,[[52,29,29],[95,31,29],[105,17,17]]);
      body.box(ink,0,77,27,42,9,5);
      body.box(gold,0,71,31,5,25,4);
      body.box(accent,0,110,-8,10,17,33,-.32);
      body.box(accent,0,14,-26,53,78,8,-.27);
      for (const arm of arms) arm.box(steel,0,0,0,24,17,32);
      break;
    case 'monk':
      body.profile(shirt,0,0,-7,8,[[43,35,28],[90,32,30],[109,13,15,-5]]);
      body.box(cream,0,32,17,4,33,4);
      body.box(gold,0,18,20,11,11,6,0,0,.78);
      left.box(oak,0,-32,14,25,32,10);
      break;
    case 'noble':
      body.box(cream,0,49,2,57,11,48);
      body.profile(shirt,0,0,0,8,[[92,41],[98,41],[99,27],[117,29]]);
      body.box(gold,0,102,0,53,6,54);
      body.box(white,26,117,0,10,37,10,-.25,0,-.42);
      for (const arm of arms) arm.box(gold,0,-5,0,22,22,28);
      break;
    case 'worker':
      body.profile(gold,0,0,0,8,[[85,34,36,4],[90,34,36,4],[91,30],[104,27],[110,13]]);
      for (const s of sides) body.box(cream,13*s,30,16,6,40,5);
      body.box(navy,0,15,17,24,18,4);
      break;
    case 'citizen':
    case 'child':
      body.box(white,0,29,0,45,8,34);
      if (child) {
        body.box(accent,0,91,0,54,20,51);
        body.box(accent,0,85,30,47,5,22);
      } else body.box(accent,0,48,-15,46,17,20);
      break;
    case 'businessman':
      body.box(white,0,37,15,17,23,4);
      body.box(paint[v],0,32,18,7,31,4);
      right.box(oak,4,-48,0,10,16,21);
      right.box(oak,5,-63,0,19,27,44);
      right.box(gold,15,-59,0,2,6,9);
      break;
    case 'scientist':
      body.box(accent,0,35,16,15,30,5);
      body.box(steel,12,20,18,13,11,4);
      body.box(ink,0,70,26,45,4,3);
      for (const s of sides) body.box(glass,s*11,71,27,17,13,4);
      break;
  }

  const carrying = wild || id === 'farmer' || id === 'soldier' || id === 'businessman';
  const rate = child ? 18 : ACTORS[id].speed * 26;
  return (p,t,moving) => {
    const step = moving ? sin(t*rate) : 0;
    const stride = step * (child ? .85 : bot ? .45 : .58);
    p.legL.rotation.x = stride;
    p.legR.rotation.x = -stride;
    const sway = moving ? -stride*.78 : .06*sin(2.2*t);
    p.armL.rotation.x = sway - (monk ? .42 : .08);
    p.armR.rotation.x = -sway*(carrying ? .18 : 1) - (carrying ? .24 : .08);
    p.body.position.y = 52 + (moving ? (child ? 10 : 3)*(1-step*step) : 1.2*sin(3*t));
    p.body.rotation.set(moving ? (child ? .19 : .07) : .025*cos(2*t),
      moving ? step*.12 : .41*sin(t*1.47)*cos(.58*t), moving ? .04*step : .035*sin(t*1.9));
  };
}

function spear(arm) {
  arm.rod(oak,[2,-77,9],[2,72,9],4);
  arm.rod(steel,[2,71,9],[2,97,9],10,1);
}

// Shoulder height, chest width/height/length, leg pivot, head width and
// head centre relative to the shoulder. Cart teams reuse the same animals.
const anatomy = {
  mammoth: [190,151,179,250,126,123,27,77],
  deer:    [101, 45, 52,100, 79, 35,36,34],
  boar:    [ 58, 60, 65,104, 36, 49,-3,30],
  rabbit:  [ 30, 32, 36, 47, 17, 31, 9,15],
  wolf:    [ 60, 39, 44, 91, 44, 35,12,29],
  dog:     [ 40, 29, 30, 60, 29, 29, 9,19],
  sheep:   [ 65, 65, 65, 90, 42, 38, 5,32],
  cow:     [ 98, 77, 82,149, 69, 61,14,49],
  chicken: [ 37, 38, 40, 48, 23, 26,18,14],
  horse:   [ 96, 58, 66,138, 69, 45,36,46],
};

function buildAnimal(part,id,v,team=false) {
  const [y,w,h,d,hip,a,hy,hz] = anatomy[id];
  const mammoth = id === 'mammoth', deer = id === 'deer', boar = id === 'boar';
  const rabbit = id === 'rabbit', chicken = id === 'chicken', sheep = id === 'sheep';
  const cow = id === 'cow', horse = id === 'horse', dog = id === 'dog', wolf = id === 'wolf';
  const coat = sheep || chicken || rabbit ? wool[v] : wolf ? [iron,0x948a82,0xbfc2bf,0x686678][v]
    : cow ? [white,0xd39258,0xb27347,0xe0bc82][v] : fur[v];
  const dark = sheep ? ink : cow ? [0x493331,oak,white,0x48302b][v] : oak;
  const body = part('beast',0,0,team ? 91 : 0);
  const head = part('head',0,y,d*.32,'beast');
  const tail = team || chicken ? body : part('tail',0,y+h*.18,-d*.44,'beast');
  const rump = -d*.44;
  body.profile(coat,0,y,0,8,[[-h*.51,w*.37,d*.37],[0,w*.56,d*.57],[h*.49,w*.43,d*.45]]);
  if (cow) {
    body.box(dark,-w*.4,y+6,17,24,55,45,.27);
    body.box(dark,w*.4,y-4,-31,23,47,49,-.17);
    body.box(dark,0,y+34,-15,54,16,38,.14);
    body.box(0xf7aa96,0,58,-29,34,26,42);
  } else if (horse || deer) {
    head.box(horse ? ink : cream,0,hy*.52,hz*.27,a*.65,hy+21,a*.52,.57);
    if (horse) {
      head.box(ink,0,hy+16,hz-10,23,17,37,-.17);
      head.box(white,0,hy+6,hz+20,8,26,5);
    }
    if (deer) for (const s of sides) for (const z of [-11,0,11]) {
      // Follow the slope of the upper flank with flat spots.
      const a = [s*22,y+8,z+s*3], b = [s*22,y+8,z-s*3];
      body.face(cream,a,b,[s*20.5,y+15,z-s*3],[s*20.5,y+15,z+s*3]);
    }
  } else if (sheep) {
    for (const s of sides) body.box(coat,s*21,y,0,25,44,68,.16);
  } else if (wolf || dog) {
    body.box(cream,0,y-4,d*.35,w*.76,h*.79,d*.3,-.2);
    if (dog) head.box(red,0,2,7,29,9,20,-.3);
  }

  if (!rabbit && !boar) head.rod(coat,[0,-4,-d*.06],[0,hy,hz],a*.61,a*.48,cow || deer ? 4 : 6);
  const headColor = sheep ? ink : coat;
  head.profile(headColor,0,hy,hz,8,[[-a*.45,a*.47,a*.46],[a*.45,a*.55,a*.50]]);
  eyes(head,a*(mammoth ? .32 : .22),hy+a*.14,hz+(mammoth ? 50 : a*.46),a*.12,sheep ? white : ink);
  if (chicken) {
    head.rod(gold,[0,hy-3,hz+9],[0,hy-6,hz+24],9,1);
    head.box(red,0,hy+13,hz,8,14,22,-.21);
    head.box(red,0,hy-12,hz+11,8,13,8);
    for (const s of sides) body.box(0xd9af80,16*s,y,0,13,24,36,-.46);
    body.box(0x266365,0,50,-24,20,36,13,-.7);
  } else if (mammoth) {
    head.rod(coat,[0,hy,hz+46],[0,-79,hz+77],39,25,7);
    head.rod(coat,[0,-76,hz+77],[0,-133,hz+102],26,20,7);
    head.rod(coat,[0,-131,hz+101],[0,-121,hz+137],21,17,7);
    head.box(oak,0,hy+49,hz+15,109,36,95,.1);
    for (const s of sides) {
      head.box(oak,s*66,hy-10,hz-17,46,117,78,.25,s*.28);
      head.rod(white,[s*36,-6,hz+19],[s*57,-54,hz+97],18,14,6);
      head.rod(white,[s*57,-54,hz+97],[s*66,-46,hz+153],15,10,6);
      head.rod(white,[s*66,-46,hz+153],[s*63,-5,hz+179],11,1,6);
    }
  } else {
    const nose = cow || boar ? 0xeea58f : rabbit ? 0xe78085 : sheep ? iron : cream;
    const muzzle = rabbit ? .21 : horse ? .81 : .6;
    head.box(nose,0,hy-a*.24,hz+a*.52,a*muzzle,a*muzzle*.61,a*muzzle*.88,horse ? .54 : .06);
    if (dog || wolf || deer || horse) head.box(ink,0,hy-a*.21,hz+a*(.5+muzzle*.45),a*.38,a*.21,a*.18);
    for (const s of sides) {
      if (rabbit) {
        head.box(coat,s*9,hy+25,hz-3,11,38,11,-.22,0,-s*.2);
        head.box(0xf29999,s*10,hy+27,hz+2,6,25,3,-.22,0,-s*.2);
      } else if (dog || sheep) {
        head.box(dog ? oak : ink,s*a*.51,hy+a*.1,hz,a*.29,a*.64,a*.39,.2,0,s*.28);
      } else {
        head.rod(headColor,[s*a*.31,hy+a*.32,hz-5],[s*a*.53,hy+a*.77,hz-8],a*.24,1);
      }
      if (cow) head.rod(cream,[s*19,hy+20,hz],[s*47,hy+42,hz],10,2);
      if (boar) head.rod(white,[s*15,hy-18,hz+24],[s*23,hy+1,hz+39],6,1);
      if (deer) {
        head.rod(oak,[s*10,hy+12,hz],[s*33,hy+55,hz-14],5,2);
        head.rod(oak,[s*22,hy+33,hz-7],[s*16,hy+55,hz-4],4,1);
      }
    }
  }

  if (team) {
    body.box(ink,0,y-12,rump,14,72,14,.4);
    body.box(oak,0,y+8,28,w+12,h+8,14);
    body.box(gold,0,y+8,36,100,12,6);
  } else if (rabbit || sheep || deer || boar) {
    tail.box(boar ? oak : white,0,0,-4,w*.37,w*.4,w*.42,.42);
  } else if (!chicken) {
    const up = dog ? 1 : -1;
    const end = dog || wolf ? -d*.43 : -d*.13;
    tail.rod(horse ? ink : coat,[0,0,0],[0,hip*.79*up,end],w*.16,w*(wolf ? .27 : .09));
    tail.box(horse || cow ? ink : cream,0,hip*.78*up,end,w*.27,w*.33,w*.29);
  }

  // Opposite feet share a mesh. Shear from hip height to stride forward
  // without rotating the far leg around the near leg's pivot.
  for (const s of sides) {
    const legs = part(s < 0 ? 'pairL' : 'pairR',0,hip,0,'beast');
    for (const f of chicken ? [1] : sides) {
      const x = s*f*w*.29, z = chicken ? 0 : f*d*.32;
      const width = w*(chicken ? .11 : mammoth || rabbit ? .32 : deer ? .2 : .24);
      const foot = chicken ? orange : rabbit ? coat : ink;
      const leg = chicken ? gold : sheep ? ink : coat;
      const ring = (height, toe) => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) =>
        [x+i*width*.5, height*hip, z+width*(j*.59+(j>0 ? toe : 0))]);
      legs.rings((i,k) => k ? leg : foot, [ring(-1,.44),ring(-.82,.16),ring(.16,0)]);
    }
  }
  const rate = mammoth ? 4.6 : rabbit ? 15 : chicken ? 17 : team ? 11 : 6+ACTORS[id].speed*10;
  const dip = mammoth ? .17 : deer || horse || chicken ? 1.18 : cow ? 1.09 : boar ? .57 : .77;
  return (p,t,moving) => {
    const phase = t*rate, swing = moving ? sin(phase) : 0;
    const hop = rabbit && moving ? Math.max(0,swing) : 0;
    const idle = .5 + .5*sin((chicken ? 7 : 2.4)*t);
    const step = swing*(rabbit ? .23 : .49);
    stridePair(p.pairL,hip,step,moving ? cos(phase) : 0);
    stridePair(p.pairR,hip,-step,moving ? -cos(phase) : 0);
    p.beast.position.y = hop*33;
    p.head.rotation.x = moving ? .09*cos(phase*2) : idle*idle*dip;
    p.head.rotation.y = moving ? .045*swing : .34*sin(2*t);
    if (p.tail) p.tail.rotation.y = (dog ? .85 : .33)*sin(t*(dog ? 14 : 5));
  };
}

function stridePair(legs,hip,slope,lift) {
  legs.matrixAutoUpdate = false;
  const m = legs.matrix.elements;
  m[13] = hip;
  m[5] = 1 - Math.max(0,lift)*.14;
  m[6] = slope;
  legs.matrixWorldNeedsUpdate = true;
}

// Road traffic. Both wheels and their off-centre hub markings turn on one axle.
function axle(part,name,z,x,r,wooden=false) {
  const wheels = part(name,0,r,z);
  for (const s of sides) {
    wheels.rod(ink,[s*(x-9),0,0],[s*(x+9),0,0],r,r,10);
    wheels.rod(wooden ? wood : steel,[s*(x+9),0,0],[s*(x+11),0,0],r*.72,r*.72,8);
    wheels.box(wooden ? cream : iron,s*(x+12),0,0,3,r*1.32,r*.21);
    if (wooden) wheels.box(cream,s*(x+12),0,0,3,r*.21,r*1.32);
    wheels.box(wooden ? oak : ink,s*(x+14),0,0,4,r*.38,r*.38);
  }
}

function buildCart(part,id,v) {
  const coach = id === 'carriage', ox = id === 'oxcart';
  const walk = buildAnimal(part,ox ? 'cow' : 'horse',v,true);
  const bed = part('wagon',0,0,-85);
  const c = coach ? [0x9b2936,navy,0x25715c,0x71377c][v] : wood;
  bed.box(oak,0,54,0,112,17,145);
  for (const s of sides) {
    bed.rod(wood,[44*s,57,48],[44*s,104,214],7);
    bed.box(c,51*s,80,0,10,43,140);
    if (!coach) for (const z of [-54,54]) bed.box(oak,56*s,81,z,8,54,10);
  }
  if (coach) {
    bed.box(c,0,85,0,101,54,136);
    bed.box(glass,0,137,0,97,54,130);
    for (const s of sides) for (const z of [-63,0,63]) bed.box(gold,s*48,136,z,7,56,7);
    bed.box(c,0,168,0,113,14,148);
    bed.box(ink,0,178,0,95,10,126);
    bed.box(ink,0,76,83,77,14,32);
  } else {
    bed.box(wood,0,80,-66,98,41,8);
    if (ox) {
      for (const z of [-31,23]) bed.box(gold,0,100,z,91,54,51);
      for (const s of sides) bed.box(oak,s*24,104,0,6,50,110);
    } else {
      bed.box(paint[v],-18,100,13,51,73,66);
      bed.box(cream,21,97,-12,36,67,81);
      bed.box(oak,-18,100,13,9,77,70);
    }
  }
  axle(part,'wheels',-85,65,48,true);
  return (p,t,moving) => {
    walk(p,t,moving);
    roll(p.wheels,t,ACTORS[id].speed/.048,moving);
    p.wagon.rotation.x = moving ? .019*sin(14*t) : 0;
  };
}

function buildLand(part,id,v) {
  if (id.endsWith('cart') || id === 'carriage') return buildCart(part,id,v);
  const car = id === 'car', bus = id === 'bus', hover = id === 'hovercar', steam = id === 'steamtruck';
  const c = paint[v], r = car ? 27 : 34;
  const length = car || hover ? 260 : bus ? 404 : 336, half = length/2;
  const width = car || hover ? 115 : 132;
  const b = part('chassis');
  if (hover) {
    b.profile(c,0,64,0,8,[[-127,51,18],[-65,67,30],[65,59,24],[130,35,10]],true);
    b.profile(glass,0,76,0,8,[[-82,38,8],[-41,47,39],[30,45,35],[81,31,8]],true);
    for (const s of sides) {
      b.box(iron,57*s,51,-10,25,25,189,.05);
      b.box(mint,70*s,51,-10,4,9,169,.05);
      b.rod(mint,[46*s,62,-109],[46*s,62,-141],17,12,8);
      b.box(white,24*s,63,125,23,9,13);
    }
    return (p,t,moving) => {
      p.chassis.position.y = 7*sin(3.5*t);
      p.chassis.rotation.set(moving ? .06 : .02*sin(t),0,.04*cos(2*t));
    };
  }
  const spacing = car ? 81 : bus ? 139 : 111;
  axle(part,'front',spacing,width/2-3,r);
  axle(part,'back',-spacing,width/2-3,r);
  b.box(iron,0,r+6,0,width-13,24,length);
  b.box(c,0,r+25,0,width,33,length-4);
  for (const s of sides) {
    b.box(cream,s*width*.34,r+27,half,26,14,8);
    b.box(red,s*width*.34,r+25,-half,21,11,7);
  }
  b.box(ink,0,r+24,half,39,16,4);
  if (car) {
    b.profile(glass,0,0,-12,4,[[66,78,123],[111,62,77,-7]]);
    b.box(c,0,113,-19,93,9,118);
    for (const s of sides) {
      b.box(c,50*s,89,-14,8,47,9,0,0,s*.22);
      b.box(c,61*s,79,42,16,9,15);
    }
  } else if (bus) {
    b.box(white,0,89,0,131,38,398);
    b.box(glass,0,130,0,129,57,395);
    b.box(c,0,164,0,136,14,403);
    for (let i=-3; i<=3; i++) b.box(white,0,131,i*53,132,59,7);
    b.box(iron,0,152,198,83,18,6);
    b.box(gold,0,152,202,54,7,3);
    b.box(steel,0,176,-41,85,12,119);
  } else if (steam) {
    b.rod(iron,[0,97,-58],[0,97,129],52,52,10);
    for (const z of [4,105]) b.rod(gold,[0,97,z],[0,97,z+9],55,55,10);
    b.rod(ink,[0,131,87],[0,205,87],18,31,8);
    b.rod(gold,[0,191,87],[0,199,87],32,32,8);
    b.box(c,0,102,-102,132,67,113);
    for (const s of sides) for (const z of [-151,-54]) b.box(oak,57*s,163,z,10,73,10);
    b.box(c,0,199,-103,144,14,129);
    b.box(oak,0,129,-115,98,40,29);
  } else {
    b.box(c,0,98,114,131,53,104);
    b.box(glass,0,138,111,127,44,98);
    b.box(c,0,163,110,135,12,108);
    b.box(white,0,122,-55,139,119,218);
    b.box(c,0,112,-55,141,28,220);
    for (const s of sides) b.box(steel,33*s,122,-166,5,103,6);
  }
  const rate = ACTORS[id].speed*1000/r;
  return (p,t,moving) => {
    roll(p.front,t,rate,moving); roll(p.back,t,rate,moving);
    p.chassis.position.y = moving ? 1.45*sin(18*t) : .45*sin(9*t);
    p.chassis.rotation.z = moving ? .012*cos(8*t) : 0;
  };
}

// Boats. Broad stern, pinched bow and a contrasting gunwale at deck height.
function hull(b,length,width,height,c,deck) {
  const w = width/2, l = length/2;
  const outline = [[.08,1],[.81,.67],[1,.25],[1,-.57],[.7,-1],[-.7,-1],[-1,-.57],[-1,.25],[-.81,.67],[-.08,1]];
  const ring = (y,k) => outline.map(([x,z]) => [x*w*k,y,z*l*(.7+.3*k)]);
  b.rings((i,k) => [c,cream,deck][k], [ring(-10,.7),ring(height-6,1),ring(height,1),ring(height+1,.9)]);
}

// Both faces of the cloth are visible. The middle of each sail bellies out.
function sail(p,x,y,z,width,height,c,triangle=false) {
  const row = (f,side) => [x+side*width*(triangle ? .5-.49*f : .5-.14*f),
    y+height*f, z+sin(PI*f)*width*.18];
  for (let i=0; i<3; i++) {
    const bottom = i/3, top = (i+1)/3;
    const a = row(bottom,-1), b = row(bottom,1), d = row(top,1), e = row(top,-1);
    const tint = i === 0 ? c : white;
    p.face(tint,a,b,d,e);
    p.face(tint,e,d,b,a);
  }
}

function buildBoat(part,id,v) {
  const c = paint[v], b = part('hull');
  const canoe = id === 'canoe', galley = id === 'galley', steam = id === 'steamship';
  const tall = id === 'sailship', fishing = id === 'fishingboat', yacht = id === 'yacht';
  const row = galley || canoe, sails = tall || fishing || galley || yacht;
  if (canoe) {
    hull(b,286,76,23,wood,oak);
    b.box(wood,0,26,-29,71,9,31);
    b.box(c,0,52,-28,43,55,34,-.13);
    b.box(skin[v],0,94,-24,42,40,40);
    b.box(oak,0,111,-25,46,15,46);
    eyes(b,10,94,-3,5);
    const paddle = part('paddle',0,67,-21);
    for (const s of sides) paddle.rod(skin[v],[20*s,0,0],[s<0 ? 19 : 52,-11,31],10);
    paddle.rod(wood,[5,4,31],[82,-67,31],5);
    paddle.box(cream,76,-60,31,18,32,7,0,0,.78);
  } else if (galley) {
    hull(b,432,106,38,oak,wood);
    b.rod(gold,[0,21,184],[0,29,247],15,3);
    b.rod(wood,[0,27,-194],[0,113,-227],20,10);
    b.box(gold,0,112,-221,22,23,27);
    for (const s of sides) {
      const oars = part(s<0 ? 'port' : 'starboard',s*49,36,0);
      for (let i=-3; i<=3; i++) {
        const z = i*39;
        oars.rod(cream,[0,0,z],[s*98,-40,z-16],4);
        oars.box(wood,s*89,-37,z-14,31,6,14,0,.16*s,-.39*s);
        b.rod(i%2 ? c : gold,[s*48,44,z],[s*57,44,z],17,17,6);
      }
    }
  } else if (tall || fishing) {
    hull(b,tall ? 511 : 301,tall ? 154 : 105,tall ? 62 : 35,tall ? oak : c,wood);
    if (tall) {
      b.box(wood,0,77,-186,110,36,113);
      b.box(gold,0,81,-187,114,9,115);
      b.rod(oak,[0,54,165],[0,134,325],9,5);
      for (let i=-3; i<=3; i++) b.box(ink,0,35,i*43,151,14,20);
    } else {
      b.box(cream,0,52,-81,70,33,69);
      b.box(oak,0,71,-81,81,9,80);
      b.box(glass,0,55,-81,72,14,39);
    }
  } else if (steam) {
    hull(b,519,168,56,navy,wood);
    b.box(white,0,87,-22,133,66,352);
    b.box(glass,0,94,-26,136,28,327);
    for (let i=-3; i<=3; i++) b.box(white,0,94,i*46,138,30,8);
    b.box(c,0,124,-22,149,11,373);
    b.box(white,0,152,72,89,47,91);
    b.box(glass,0,161,72,93,16,93);
    for (const s of sides) {
      b.rod(ink,[s*39,129,-71],[s*39,234,-71],19,23,8);
      b.rod(c,[s*39,201,-71],[s*39,220,-71],24,24,8);
    }
    const wheel = part('wheel',0,67,-25);
    for (const s of sides) {
      wheel.rod(red,[82*s,0,0],[94*s,0,0],55,55,10);
      for (let i=0; i<8; i++) {
        const a = TAU*i/8;
        wheel.box(wood,102*s,53*cos(a),53*sin(a),34,21,9,a);
        wheel.box(cream,96*s,24*cos(a),24*sin(a),5,51,7,a);
      }
    }
  } else if (yacht) {
    hull(b,352,108,36,white,cream);
    b.box(white,0,54,-41,81,35,121);
    b.box(glass,0,60,-41,84,14,123);
    b.box(c,0,74,-41,88,8,125);
  } else {
    hull(b,697,190,72,navy,steel);
    b.box(red,0,18,-45,182,15,478);
    b.box(white,0,129,-237,137,117,96);
    b.box(glass,0,168,-237,151,24,98);
    b.box(white,0,189,-237,160,13,106);
    b.box(c,0,208,-250,69,41,39);
    b.box(ink,0,231,-250,71,9,42);
    for (let i=0; i<4; i++) for (let j=-1; j<=1; j++) {
      const z = -132+i*108, x = j*54;
      b.box(paint[(i+j+v+4)%4],x,99,z,49,52,101);
      if ((i+j)%3) b.box([c,iron,red,cream][(i-j+5)%4],x,153,z,49,51,101);
    }
  }

  if (sails) {
    const masts = tall ? [[-144,283,158],[0,373,198],[143,310,169]]
      : yacht ? [[20,310,147]] : fishing ? [[22,216,124]] : [[-9,240,172]];
    for (const [z,top,w] of masts) {
      const cloth = part(!tall || !z ? 'canvas' : z<0 ? 'aft' : 'fore',0,0,z);
      b.rod(oak,[0,32,z],[0,top,z],7,4);
      const base = tall ? 108 : 80;
      const h = top-base-25;
      if (tall) {
        for (const f of [0,.56]) {
          const width = f ? w*.78 : w;
          const y = base+h*f, height = h*(f ? .44 : .51);
          sail(cloth,0,y,5,width,height,f ? cream : c);
          cloth.box(wood,0,y+height,0,width*.84,6,8);
        }
      } else {
        sail(cloth,0,base,5,w,h,c,yacht || fishing);
        cloth.box(wood,0,base,0,w,7,7);
      }
      cloth.box(c,0,top-6,-24,5,17,50,.09);
    }
  }
  return (p,t,moving) => {
    p.root.rotation.set(.019*sin(t*2),0,.042*sin(t*2.7));
    if (sails) {
      p.canvas.rotation.y = (yacht || fishing ? .33 : .09)+.08*sin(t*3);
      if (tall) {
        p.aft.rotation.y = .14+.08*sin(t*3-.6);
        p.fore.rotation.y = .05+.08*sin(t*3+.6);
      }
    }
    if (steam) roll(p.wheel,t,7,moving);
    if (row) {
      const stroke = moving ? sin(5*t) : .12*sin(t*2);
      const lift = moving ? cos(5*t) : .4;
      if (canoe) p.paddle.rotation.set(stroke*.54,0,.19+.12*lift);
      else {
        p.port.rotation.set(0,0,-.10*lift);
        p.starboard.rotation.set(0,0,.10*lift);
        p.port.position.z = p.starboard.position.z = 33*stroke;
      }
    }
  };
}

// Mirroring reverses polygon winding. Keep both wing tops facing up.
function wing(p,c,s,y,h,outline) {
  const points = outline.map(([x,z]) => [s*x,z]);
  p.plate(c,y,h,s<0 ? points.reverse() : points);
}

function buildBird(part,id,v) {
  const eagle = id === 'eagle', k = eagle ? 2 : 1;
  const c = eagle ? fur[v] : [white,0x71a9cd,0xd88354,0x8293ac][v];
  const b = part('bird');
  b.profile(c,0,12*k,0,6,[[-25*k,4*k,4*k],[0,10*k,9*k],[19*k,6*k,7*k]],true);
  b.box(eagle ? white : c,0,17*k,20*k,15*k,15*k,15*k);
  eyes(b,4*k,20*k,28*k,3*k);
  b.rod(gold,[0,16*k,26*k],[0,14*k,39*k],6*k,1);
  b.box(eagle ? white : ink,0,11*k,-25*k,19*k,4*k,15*k);
  for (const s of sides) {
    const p = part(s<0 ? 'wingL' : 'wingR',s*6*k,15*k);
    wing(p,c,s,0,3*k,[[0,10*k],[28*k,15*k],[43*k,6*k],[29*k,-9*k],[0,-12*k]]);
    wing(p,eagle ? ink : navy,s,0,2*k,[[28*k,15*k],[54*k,k],[52*k,-9*k],[29*k,-9*k]]);
    if (eagle) for (let i=0; i<3; i++) p.box(ink,s*(98+i*5),0,-16+i*10,35,4,7,0,s*(.5-i*.16));
  }
  return (p,t,moving) => {
    const flap = eagle ? Math.max(0,sin(1.6*t))**3*sin(8*t) : sin(19*t);
    const angle = moving ? .14+flap*(eagle ? .49 : .77) : .16+.07*sin(2*t);
    p.wingL.rotation.z = -angle;
    p.wingR.rotation.z = angle;
    p.root.rotation.z = .15*sin(1.8*t);
    p.root.position.y = -.004*flap;
  };
}

function buildBalloon(part,id,v) {
  const c = paint[v], hot = id === 'balloon', b = part('gondola');
  if (hot) {
    b.box(wood,0,32,0,83,62,83);
    b.box(oak,0,57,0,94,15,94);
    for (const s of sides) for (const f of sides) b.rod(oak,[s*39,60,f*39],[s*59,162,f*59],4);
    b.rod(orange,[0,79,0],[0,144,0],10,27,6);
    b.profile((i,j) => j === 0 ? oak : j === 3 ? gold : i%2 ? c : white,0,0,0,12,
      [[117,53],[139,59],[231,134],[300,165],[332,166],[418,148],[481,84],[504,29]]);
    b.rod(c,[0,500,0],[0,511,0],33,30,6);
  } else {
    b.profile((i,j) => j === 0 || j === 4 ? c : i%3 ? white : 0xc1d0d3,0,145,0,12,
      [[-297,18],[-191,81],[-87,108],[105,107],[224,76],[278,26]],true);
    b.box(c,0,32,7,71,58,153);
    b.box(glass,0,30,7,73,22,145);
    for (const z of [-38,10,58]) b.box(cream,0,31,z,75,26,6);
    b.box(c,0,145,-235,17,230,78,.32);
    b.box(c,0,145,-235,219,14,73);
    const prop = part('prop',0,52,-84);
    prop.box(iron,0,0,0,13,108,7);
    prop.box(gold,0,0,0,20,20,22);
  }
  return (p,t,moving) => {
    p.root.rotation.set(.037*sin(1.3*t),0,(hot ? .068 : .045)*sin(1.7*t));
    p.root.position.y = .009*sin(2*t);
    if (!hot && moving) p.prop.rotation.z = 27*t;
  };
}

function buildRotorcraft(part,id,v) {
  const b = part('cabin'), c = paint[v];
  if (id === 'drone') {
    b.box(c,0,27,0,60,30,67);
    b.box(ink,0,14,29,33,27,28);
    b.rod(sky,[0,14,40],[0,14,47],10,10,8);
    for (let i=0; i<4; i++) {
      const x = i%2 ? 64 : -64, z = i<2 ? 64 : -64;
      b.rod(iron,[0,29,0],[x,37,z],10);
      b.box(z>0 ? mint : red,x,37,z,21,21,21);
      const rotor = part('rotor'+i,x,51,z);
      rotor.box(ink,0,0,0,105,5,12);
      rotor.box(steel,0,0,0,16,12,16);
    }
    return (p,t,moving) => {
      p.root.rotation.set(moving ? .16 : 0,0,.085*sin(4*t));
      p.root.position.y = .006*sin(5*t);
      if (moving) {
        p.rotor0.rotation.y = p.rotor3.rotation.y = t*43;
        p.rotor1.rotation.y = p.rotor2.rotation.y = -t*43;
      }
    };
  }
  b.profile(c,0,95,24,8,[[-113,24,26],[-47,72,64],[51,71,60],[107,31,32]],true);
  b.profile(glass,0,108,24,8,[[4,72,49],[52,74,53],[103,43,31],[113,22,19]],true);
  b.rod(c,[0,102,-52],[0,134,-247],33,11,8);
  b.box(c,0,157,-226,14,108,41,.42);
  b.box(white,0,143,-198,122,8,26);
  for (const s of sides) {
    b.box(iron,s*57,7,20,12,13,177);
    for (const z of [-31,68]) b.rod(iron,[s*57,7,z],[s*31,61,z],6);
    b.box(cream,s*68,103,20,9,94,9);
  }
  b.rod(iron,[0,145,0],[0,198,0],11);
  const main = part('main',0,196,0);
  const tail = part('tailRotor',17,154,-227);
  for (const angle of [0,PI/2]) main.box(ink,0,0,0,477,6,19,0,angle);
  main.box(c,0,3,0,31,16,31);
  tail.box(iron,0,0,0,7,96,11);
  tail.box(iron,0,0,0,7,11,96);
  tail.box(gold,0,0,0,12,17,17);
  return (p,t,moving) => {
    p.root.rotation.x = moving ? .095 : .017*sin(3*t);
    p.root.position.y = .006*sin(4*t);
    if (moving) {
      p.main.rotation.y = t*29;
      p.tailRotor.rotation.x = t*48;
    }
  };
}

function buildAir(part,id,v) {
  if (id === 'bird' || id === 'eagle') return buildBird(part,id,v);
  if (id === 'balloon' || id === 'airship') return buildBalloon(part,id,v);
  if (id === 'helicopter' || id === 'drone') return buildRotorcraft(part,id,v);

  const bi = id === 'biplane', jet = id === 'airliner';
  const c = paint[v], b = part('plane');
  if (bi) {
    b.profile(c,0,90,0,8,[[-218,14,16],[-26,38,39],[121,48,48],[171,41,41]],true);
    b.box(c,0,113,-177,12,91,59,.29);
    b.box(cream,0,95,-172,197,10,54);
    b.box(oak,0,125,2,46,18,69);
    b.box(skin[v],0,144,1,35,36,35);
    b.box(ink,0,157,1,39,17,39);
    for (const y of [68,185]) {
      b.box(c,0,y,41,563,14,106);
      for (const s of sides) b.box(cream,229*s,y,41,28,16,108);
    }
    for (const s of sides) {
      for (const z of [0,76]) {
        b.rod(oak,[s*211,71,z],[s*211,181,z],6);
        b.rod(iron,[s*32,97,z],[s*71,182,z],5);
      }
      b.rod(iron,[s*24,69,69],[s*54,27,69],7);
      b.rod(ink,[s*46,26,69],[s*62,26,69],26,26,8);
    }
    const prop = part('prop',0,90,185);
    prop.box(oak,0,0,0,19,172,11);
    prop.rod(gold,[0,0,-18],[0,0,23],19,7,8);
    for (const s of sides) prop.box(cream,0,s*73,0,21,16,12);
  } else {
    const length = jet ? 1 : .72;
    b.profile((i,j) => j===0 ? c : i===0 || i===9 ? iron : white,0,66,0,10,
      [[-307*length,15,16,27],[-203*length,36,35,6],[-122*length,44,44],
        [179*length,44,44],[258*length,35,36],[302*length,12,14,-6]],true);
    b.box(glass,0,82,249*length,70,24,44,.18);
    b.box(c,0,132*length+12,-244*length,14,124*length,75*length,.58);
    for (const s of sides) {
      if (jet) {
        wing(b,steel,s,55,13,[[27,87],[305,-85],[305,-127],[28,-58]]);
        wing(b,c,s,89,10,[[8,-171],[125,-252],[125,-281],[8,-240]]);
        b.box(c,s*301,69,-106,9,38,42);
        b.box(c,s*43,62,1,5,11,351);
        for (let i=-4; i<=5; i++) b.box(glass,s*42,79,32*i,6,12,16);
        b.rod(c,[s*133,35,-24],[s*133,35,59],28,34,10);
        b.rod(ink,[s*133,35,59],[s*133,35,62],25,25,10);
      } else {
        wing(b,white,s,47,23,[[29,128],[199,-114],[199,-170],[28,-162]]);
        wing(b,ink,s,38,11,[[29,135],[206,-110],[206,-172],[28,-167]]);
        b.box(c,s*164,60,-125,22,6,78,0,s*-.29);
        b.rod(iron,[s*38,67,-119],[s*38,68,-211],27,37,8);
        b.rod(mint,[s*38,68,-210],[s*38,68,-221],30,23,8);
      }
    }
  }
  return (p,t,moving) => {
    if (bi && moving) p.prop.rotation.z = t*34;
    p.root.rotation.set(.014*sin(2*t),0,(moving ? .085 : .03)*sin(1.4*t));
  };
}
