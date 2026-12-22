// Rain gear for life2.js. Work in the rig's thousandths of a tile, +Z forward.
import * as THREE from 'three';
import { HI, crease, detail } from './detail.js';
import { fineLeaf, fineHat, fineCape, fineUmbrella, fineDrop } from './rainfine.js';

const { sin, cos, PI } = Math;
const people = new Set([
  'caveman', 'hunter_p', 'villager_ancient', 'farmer', 'merchant', 'soldier',
  'knight', 'monk', 'noble', 'worker', 'citizen', 'child', 'businessman',
  'scientist', 'astronaut', 'robot',
]);
const cache = new Map();
const fabric = new THREE.MeshStandardMaterial({
  vertexColors: true, side: THREE.DoubleSide, roughness: .76,
});
const vinyl = new THREE.MeshStandardMaterial({
  vertexColors: true, transparent: true, opacity: .36, depthWrite: false, roughness: .24,
});
const water = new THREE.MeshBasicMaterial({ vertexColors: true });

// Unindexed faces keep the folds sharp. Only the finished buffers are shared.
class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(tint, a, b, c, d) {
    const rgb = this.color.setHex(tint).toArray();
    this.positions.push(...a, ...b, ...c);
    this.colors.push(...rgb, ...rgb, ...rgb);
    if (d) {
      this.positions.push(...a, ...c, ...d);
      this.colors.push(...rgb, ...rgb, ...rgb);
    }
  }

  finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (HI) crease(g, 50); else g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const polar = (a, r, y) => [r * sin(a), y, r * cos(a)];
const grip = 132;

// Sweep a triangular section from the crown to the palm, then around the crook.
function shaft(p, leaf, trim, wide) {
  let last;
  function section(color, x, y, angle, r) {
    const ring = [0, 2*PI/3, 4*PI/3].map(a =>
      [x + r*cos(a)*cos(angle), y - r*cos(a)*sin(angle), r*sin(a)]);
    if (last) for (let i = 0; i < 3; i++) {
      const j = (i+1)%3;
      p.face(color, last[i], last[j], ring[j], ring[i]);
    }
    last = ring;
  }
  // On wide-brimmed actors support the canopy at a rib, clear of the brim.
  if (leaf && wide) section(null, 0, 0, PI/2, 3);
  section(0x68833b, wide ? (leaf ? -34 : -42) : 0, wide ? -11 : 0, 0, leaf ? 4 : 2.1);
  section(leaf ? 0x68833b : 0x657482, 0, -grip, 0, 3);
  if (leaf) {
    section(0x97ae4e, 0, -grip-9, 0, 3.6);
  } else {
    for (let i = 0; i <= 4; i++) {
      const a = i*PI/4;
      section(i ? 0x9b5934 : trim, 7*(cos(a)-1), -grip-7-7*sin(a), a, 3.6);
    }
  }
  p.face(trim, ...last);
}

function leafGear(v, wide) {
  const p = new Part();
  const greens = [[0x348347, 0x57a347, 0x83bd4c], [0x217453, 0x37965b, 0x69ae58],
    [0x507e32, 0x76a735, 0x9abd46]][v];
  // Broad, folded blade with a cleft at the stalk and a long drip tip.
  const edge = [[-13,-8,0], [-36,-12,23], [-26,-17,44], [0,-14,56],
    [25,-18,60], [48,-13,49], [68,-19,29], [90,-27,0]];
  if (HI) {
    fineLeaf(p, greens, wide);
    return { main: p.finish(), drips: [edge.at(-1), edge[4], [-26,-17,-44]] };
  }
  const crown = [0,0,0], ridge = [42,3,0], tip = edge.at(-1);
  for (const s of [-1,1]) {
    const side = edge.map(([x,y,z]) => [x,y,z*s]);
    for (let i = 0; i < side.length-1; i++) {
      const base = i < 4 ? crown : ridge;
      p.face(greens[(i + (s > 0 ? 1 : 0)) % 2], base, side[i], side[i+1]);
      if (i > 0 && i !== 4) {
        p.face(0xb6d96a, [base[0]-1.6,base[1]+.7,0], [base[0]+1.6,base[1]+.7,0], side[i]);
      }
    }
    p.face(greens[s > 0 ? 2 : 1], crown, side[4], ridge);
    p.face(0xc4d967, [0,1,0], [42,4,0], [42,2,3*s], [0,-.5,3*s]);
    p.face(0xaaca52, [42,4,0], tip, [42,2,3*s]);
  }
  shaft(p, true, 0xb2c563, wide);
  return { main: p.finish(), drips: [tip, edge[4], [-26,-17,-44]] };
}

function strawGear(v, pack) {
  const hat = new Part(), cape = new Part();
  const straw = [[0xf1c36b, 0xd9a54c], [0xeab159, 0xc58c40], [0xffda87, 0xe6b85f]][v];
  if (HI) fineHat(hat, straw);
  for (let i = 0; !HI && i < 16; i++) {
    const a = i*PI/8, b = (i+1)*PI/8;
    hat.face(0xaa6930, [0,35,0], polar(a,9,28), polar(b,9,28));
    hat.face(straw[i%2], polar(a,9,28), polar(a,50,2), polar(b,50,2), polar(b,9,28));
    hat.face(0x98562b, polar(a,50,2), polar(a,53,-1), polar(b,53,-1), polar(b,50,2));
  }
  // Woven headband under the cone, just above the brow.
  for (let i = 0; !HI && i < 5; i++) {
    const a = i*2*PI/5, b = (i+1)*2*PI/5;
    hat.face(0xb27a39, polar(a,15,5), polar(b,15,5), polar(b,14,25), polar(a,14,25));
  }
  // Open in front. The merchant's bedroll sits higher than the shoulders.
  const bundle = i => {
    const a = PI + (i-5)*.46, x = sin(a), z = cos(a);
    const hem = [47*x,-40+16*z+4*(i%2), (pack ? 61 : 34)*z-10];
    if (pack && z < 0) {
      const side = Math.abs(i-5) === 3;
      return [[41*x,side ? 3 : 19,side ? -10 : -23], [44*x,side ? -3 : 16,side ? -24 : -51], hem];
    }
    return [[11*x, 2, 11*z], [39*x,-7,23*z-3], hem];
  };
  if (HI) fineCape(cape, bundle, straw);
  for (let i = 0; !HI && i < 10; i++) {
    const [a,b,c] = bundle(i), [d,e,f] = bundle(i+1);
    cape.face(straw[i%2], a,b,e,d);
    cape.face(i%2 ? 0xb07936 : 0xcf9343, b,c,f,e);
    cape.face(straw[1], c, [(c[0]+f[0])*.51, c[1]-9, (c[2]+f[2])*.52], f);
  }
  return { main: hat.finish(), cape: cape.finish(), drips: [0,5,11].map(i => polar(i*PI/8,53,-1)) };
}

function umbrella(v, clear, wide) {
  const frame = new Part(), skin = clear ? new Part() : frame;
  const [dark, light, seam] = [
    [0x1e2432,0x343e51,0x65758a], [0x162e50,0x264575,0x6684a2], [0x492234,0x692e48,0x985765],
  ][v];
  const trim = clear ? [0x68d8e1,0xf6a7b9,0xf8ce69][v] : seam;
  const top = [0,0,0], drips = [];
  if (HI) {
    fineUmbrella(frame, skin, [dark, light, seam], trim, clear, wide);
    for (const i of [1, 5]) drips.push(polar(i*PI/4, clear ? 61 : 66, clear ? -58 : -33));
    return { main: frame.finish(), dome: clear ? skin.finish() : null, drips };
  }
  const trimEdge = (a,b) => frame.face(trim, a, [a[0],a[1]-3,a[2]], [b[0],b[1]-3,b[2]], b);
  for (let i = 0; i < 8; i++) {
    const a = i*PI/4, b = (i+1)*PI/4;
    const mid = polar(a,37,-9), next = polar(b,37,-9);
    const lip = polar(a,clear ? 56 : 66,-30), end = polar(b,clear ? 56 : 66,-30);
    const rim = clear ? polar(a,61,-55) : lip;
    const tint = clear ? (i%2 ? 0xc1ecfa : 0x95d5f4) : (i%2 ? light : dark);
    skin.face(tint, top, mid, next);
    if (clear) {
      const other = polar(b,61,-55);
      skin.face(tint, mid,lip,end,next);
      skin.face(tint, lip,rim,other,end);
      trimEdge(rim,other);
    } else {
      const notch = polar((a+b)/2,57,-24);
      skin.face(tint, mid,lip,notch);
      skin.face(tint, mid,notch,next);
      skin.face(tint, next,notch,end);
      trimEdge(lip,notch);
      trimEdge(notch,end);
    }
    // Narrow raised ribs follow the panel breaks all the way down the dome.
    const rib = clear ? 0xc2e1eb : seam;
    const rail = (point,s) => [point[0]+.6*sin(a)+s*cos(a), point[1]+.6, point[2]+.6*cos(a)-s*sin(a)];
    frame.face(rib, top, rail(mid,-1), rail(mid,1));
    frame.face(rib, rail(mid,-1), rail(lip,-1), rail(lip,1), rail(mid,1));
    if (clear) frame.face(rib, rail(lip,-1), rail(rim,-1), rail(rim,1), rail(lip,1));
    if (i === 1 || i === 5) drips.push([rim[0],rim[1]-3,rim[2]]);
  }
  for (let i = 0; i < 4; i++)
    frame.face(trim, [0,8,0], polar(i*PI/2,5,-1), polar((i+1)*PI/2,5,-1));
  shaft(frame, false, trim, wide);
  return { main: frame.finish(), dome: clear ? skin.finish() : null, drips };
}

const drop = new Part();
if (HI) fineDrop(drop);
else for (let i = 0; i < 3; i++) {
  const a = polar(i*2*PI/3,2.4,0), b = polar((i+1)*2*PI/3,2.4,0);
  drop.face(i ? 0x99dafa : 0xe1fbff, [0,5,0], a,b);
  drop.face(0x75bbeb, [0,-2.5,0], b,a);
}
const bead = drop.finish();
const down = new THREE.Vector3(0,-1,0);

export function createRainGear(era, actorId) {
  if (!people.has(actorId)) return null;
  const style = Math.floor(THREE.MathUtils.clamp(era,0,7)/2);
  const child = actorId === 'child', unit = child ? .00072 : .001;
  const pack = style === 1 && actorId === 'merchant';
  const wide = style !== 1 && (actorId === 'farmer' || actorId === 'noble');
  const v = Math.floor(Math.random()*3), key = style*6 + v + (pack || wide ? 3 : 0);
  if (!cache.has(key)) cache.set(key, style === 0 ? leafGear(v,wide) :
    style === 1 ? strawGear(v,pack) : umbrella(v,style === 3,wide));
  const { main, dome, cape, drips } = cache.get(key);
  const gear = new THREE.Group(), cover = new THREE.Mesh(main,fabric);
  gear.add(cover);
  if (dome) cover.add(new THREE.Mesh(dome,vinyl));
  const cloak = cape && new THREE.Mesh(cape,fabric);
  if (cloak) {
    gear.add(cloak);
    cover.position.y = ({ farmer: 14, noble: 17, monk: 16, merchant: 19, knight: 15, child: 16, worker: 14 })[actorId] ?? 10;
    if (actorId === 'knight') cover.scale.y = 1.24;
    cloak.position.set(0,child ? 3 : -2,-2);
  }

  const drops = new THREE.InstancedMesh(bead,water,drips.length);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,-40,0),110);
  cover.add(drops);
  const matrix = new THREE.Matrix4(), phase = Math.random();
  const anchor = new THREE.Vector3(), hand = new THREE.Vector3();
  const extra = ({ farmer: 14, noble: 22, knight: 15, robot: 10, monk: 6, worker: 6, child: 6 })[actorId] ?? 0;
  let actor, head, body, wrist;

  gear.userData.setShown = k => {
    gear.visible = k > 0;
    gear.scale.setScalar(unit * THREE.MathUtils.clamp(k,0,1));
  };
  gear.userData.animate = (t,moving) => {
    if (!gear.visible) return;
    // Read the local pose after actor.animate, before the renderer updates matrixWorld.
    if (actor !== gear.parent) {
      actor = gear.parent;
      head = actor?.getObjectByName('head');
      body = head?.parent;
      wrist = actor?.getObjectByName('wristL');
    }
    if (body) anchor.copy(head.position).applyQuaternion(body.quaternion).add(body.position);
    else anchor.set(0,child ? 119 : 134,2);
    const step = moving ? (body ? -body.rotation.y/.13 : sin(11*t)) : 0;
    if (cloak) {
      if (body) {
        gear.quaternion.copy(body.quaternion);
        cover.quaternion.copy(head.quaternion);
      }
      cloak.rotation.set(.08 + .08*step + .025*sin(3*t), .09*step, .035*sin(4*t));
    } else {
      // Keep the crown steady over the head while the hand swings underneath.
      if (wrist) {
        const arm = wrist.parent;
        hand.set(0,-30,0).applyQuaternion(wrist.quaternion).add(wrist.position)
          .applyQuaternion(arm.quaternion).add(arm.position)
          .applyQuaternion(body.quaternion).add(body.position);
      } else hand.set(-31,child ? 53 : 63,6-22*step);
      anchor.x -= (style === 0 ? 24 : 18) + 3*step;
      anchor.y += (style === 0 ? 51 : style === 2 ? 62 : 71) + extra + 1.5*sin(3*t) - 2*step*step;
      anchor.z += 12 - 5*step;
      hand.sub(anchor);
      cover.scale.y = hand.length()/grip;
      cover.quaternion.setFromUnitVectors(down, hand.normalize());
    }
    gear.position.copy(anchor).multiplyScalar(unit);
    for (let i = 0; i < drips.length; i++) {
      const p = drips[i], u = (t*1.9 + phase + i/drips.length) % 1;
      const s = Math.min(1,u*7,(1-u)*5);
      matrix.makeScale(s,s*(1+u),s).setPosition(p[0],p[1]-42*u*u,p[2]);
      drops.setMatrixAt(i,matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    if (drops.boundingBox) drops.computeBoundingBox();
  };
  gear.userData.setShown(1);
  gear.userData.animate(0,false);
  return gear;
}
