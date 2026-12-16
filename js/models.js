// Procedural building models (three.js primitives, merged per material).
// Every model fits one tile: x,z in [-0.46, 0.46], base at y = 0, front faces +Z.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const HP = Math.PI / 2;
const G = 0.02; // thickness of the ground plot slab

/* ------------------------------------------------------------------ */
/* Palette                                                             */
/* ------------------------------------------------------------------ */
const C = {
  dirt: 0x8a7050, dirtDark: 0x66513a, soil: 0x5a4028, soilDark: 0x483220,
  grass: 0x6f9c48, grassDark: 0x55823a, grassDry: 0x9aa05a, moss: 0x5f7f3c,
  sand: 0xd8c08a, sandstone: 0xdcbc7c, sandDark: 0xb99a5e,
  stone: 0x9c9b94, stoneDark: 0x75746f, stoneLight: 0xbfbdb4, gravel: 0x8b877d,
  wood: 0x8a5f3a, woodDark: 0x5c3d25, woodLight: 0xb88d58, log: 0x6e4a2c, logEnd: 0xcfa970,
  thatch: 0xcaa755, thatchDark: 0xa5823e, hide: 0xb98f66, hideDark: 0x8c6746, hideLight: 0xd6b68e,
  mud: 0xbf9b6c, adobe: 0xd4b488, adobeDark: 0xb8966a, plaster: 0xeadfc8, timber: 0x4e3524,
  tile: 0xb5512f, tileDark: 0x8e3d25, slate: 0x4c5462, slateDark: 0x3a404c,
  brick: 0xa04e38, brickDark: 0x7c3b2c, brickLight: 0xbd6e50,
  marble: 0xeeeade, marbleDark: 0xd2ccba, gold: 0xe8b62a, bronze: 0x8a6a3a, copper: 0x4fa58c,
  white: 0xf3f3ef, offwhite: 0xdcdcd6, concrete: 0xb9b9b2, concreteDark: 0x8d8d88,
  asphalt: 0x4a4c50, paved: 0x9a958a, pavedDark: 0x7d786e,
  steel: 0x9299a2, steelDark: 0x565c64, iron: 0x3a3d42, rust: 0x8c4c2c, graphite: 0x26292e,
  red: 0xc23a2c, redDark: 0x8f2a20, blue: 0x2f6fb5, navy: 0x1f3260, green: 0x3f8f4a,
  yellow: 0xe8c33a, orange: 0xe07a2a, purple: 0x7a3f8f, cream: 0xf0e6c8,
  water: 0x3f8fc2, waterDeep: 0x2f74a8,
  leaf: 0x4f8f3a, leafDark: 0x3a7230, leafLight: 0x7ab04a, pine: 0x2f6a3a, pineDark: 0x24552e,
  berry: 0xb02a4a, wheat: 0xe2ba4c, wheatDark: 0xc79a36,
  coal: 0x222120, ore: 0x9a6a4a, glass: 0xa8d8e8, glassBlue: 0x5f9fc8, glassDark: 0x2c3e50,
  panel: 0x16286a, panelLine: 0x6f8fd0, black: 0x18181a, canvas: 0xe8dec2, fish: 0xb8c4cc,
};

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */
export const WINDOW_MAT = new THREE.MeshStandardMaterial({
  color: 0x34587e, emissive: 0xffc45e, emissiveIntensity: 0.15, roughness: 0.3, metalness: 0.2,
});

const std = (o) => new THREE.MeshStandardMaterial(o);
const MATS = {
  matte: std({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  smooth: std({ vertexColors: true, roughness: 0.5, metalness: 0.05 }),
  metal: std({ vertexColors: true, roughness: 0.38, metalness: 0.6 }),
  glossy: std({ vertexColors: true, roughness: 0.12, metalness: 0.35 }),
  glass: std({ vertexColors: true, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.45 }),
  window: WINDOW_MAT,
  fire: std({ vertexColors: true, emissive: 0xff5a08, emissiveIntensity: 1.3, roughness: 1 }),
  glow: std({ vertexColors: true, emissive: 0xff6a1a, emissiveIntensity: 0.95, roughness: 0.8 }),
  led: std({ color: 0x0a1a3a, emissive: 0x2a9dff, emissiveIntensity: 1.6, roughness: 0.4 }),
  cyan: std({ color: 0x0a3038, emissive: 0x30f0ff, emissiveIntensity: 1.5, roughness: 0.3 }),
};

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Triangular prism: extruded along x (length w), base depth d along z, apex at z = tz, height h.
function prismGeo(w, h, d, tz = 0) {
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  const A0 = [x0, 0, z0], B0 = [x0, 0, z1], T0 = [x0, h, tz];
  const A1 = [x1, 0, z0], B1 = [x1, 0, z1], T1 = [x1, h, tz];
  const tris = [
    A0, B0, T0, A1, T1, B1,
    B0, B1, T1, B0, T1, T0,
    A1, A0, T0, A1, T0, T1,
    A0, A1, B1, A0, B1, B0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  g.computeVertexNormals();
  return g;
}

// Low-poly jittered hemisphere (flat base at y=0) used for rocks, mounds and piles.
function rockGeo(r, rand) {
  const g = new THREE.SphereGeometry(r, 6, 3, 0, TAU, 0, HP);
  const p = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let d = seen.get(key);
    if (!d) {
      d = [(rand() - 0.5) * 0.36 * r, (rand() - 0.5) * 0.36 * r, (rand() - 0.5) * 0.36 * r];
      seen.set(key, d);
    }
    const base = y < 1e-5;
    p.setXYZ(i, x + d[0], base ? 0 : Math.max(0.15 * r, y + d[1]), z + d[2]);
  }
  return g;
}

function signedVolume(g) {
  const p = g.attributes.position, idx = g.index;
  const n = idx ? idx.count : p.count;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let v = 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, idx ? idx.getX(i) : i);
    b.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1);
    c.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2);
    v += a.dot(b.cross(c));
  }
  return v;
}

function latheGeo(pts, seg) {
  const g = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), seg);
  if (signedVolume(g) < 0) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  g.computeVertexNormals();
  return g;
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();
const _col = new THREE.Color();

// Merge parts ({geo, color, m, k, flat}) into one BufferGeometry per material kind.
function mergeParts(parts) {
  const byKind = new Map();
  for (const p of parts) {
    if (!byKind.has(p.k)) byKind.set(p.k, []);
    byKind.get(p.k).push(p);
  }
  const out = [];
  for (const [k, list] of byKind) {
    let nv = 0, ni = 0;
    const preps = [];
    for (const p of list) {
      let g = p.geo;
      if (p.flat) {
        const ng = g.index ? g.toNonIndexed() : g.clone();
        ng.computeVertexNormals();
        g.dispose();
        g = ng;
      }
      preps.push({ g, p });
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3);
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const { g, p } of preps) {
      const pos = g.attributes.position, nor = g.attributes.normal, idx = g.index;
      _nm.getNormalMatrix(p.m);
      const flip = p.m.determinant() < 0;
      _col.set(p.color);
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i).applyMatrix4(p.m);
        _n.fromBufferAttribute(nor, i).applyMatrix3(_nm).normalize();
        const o = (vo + i) * 3;
        P[o] = _v.x; P[o + 1] = _v.y; P[o + 2] = _v.z;
        N[o] = _n.x; N[o + 1] = _n.y; N[o + 2] = _n.z;
        K[o] = _col.r; K[o + 1] = _col.g; K[o + 2] = _col.b;
      }
      const n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        const a = idx ? idx.getX(t) : t;
        let b = idx ? idx.getX(t + 1) : t + 1;
        let c = idx ? idx.getX(t + 2) : t + 2;
        if (flip) { const s = b; b = c; c = s; }
        I[io++] = vo + a; I[io++] = vo + b; I[io++] = vo + c;
      }
      vo += pos.count;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(K, 3));
    geo.setIndex(new THREE.BufferAttribute(I, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    out.push({ geo, k });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Builder                                                             */
/* ------------------------------------------------------------------ */
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p3 = new THREE.Vector3();
const _s3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function opt(o) { return typeof o === 'number' ? { ry: o } : (o || {}); }

class Builder {
  constructor(seed = 1) {
    this.parts = [];
    this.subs = [];
    this.smoke = [];
    this.extra = {};
    this.stack = [new THREE.Matrix4()];
    this.rand = rng(seed);
  }
  get M() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(s, s, s),
    );
    this.stack.push(this.M.clone().multiply(m));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  addM(geo, c, m, o) {
    o = opt(o);
    this.parts.push({ geo, color: c, m: this.M.clone().multiply(m), k: o.k || 'matte', flat: !!o.flat });
    return this;
  }
  add(geo, c, x, y, z, o) {
    o = opt(o);
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    const s = o.s;
    if (s) _s3.set(s[0], s[1], s[2]); else _s3.set(1, 1, 1);
    const m = new THREE.Matrix4().compose(_p3.set(x, y, z), _q, _s3);
    return this.addM(geo, c, m, o);
  }
  // y = bottom of the shape unless o.c (centered)
  box(c, w, h, d, x, y, z, o) {
    o = opt(o);
    const g = new THREE.BoxGeometry(w, h, d);
    if (!o.c) g.translate(0, h / 2, 0);
    return this.add(g, c, x, y, z, o);
  }
  cyl(c, rt, rb, h, x, y, z, seg = 8, o) {
    o = opt(o);
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open);
    g.translate(0, h / 2, 0);
    return this.add(g, c, x, y, z, o);
  }
  cone(c, r, h, x, y, z, seg = 8, o) {
    const g = new THREE.ConeGeometry(r, h, seg);
    g.translate(0, h / 2, 0);
    return this.add(g, c, x, y, z, o);
  }
  // horizontal cylinder, axis along x, centered at (x,y,z)
  hcyl(c, r, len, x, y, z, ry = 0, seg = 8, o) {
    o = { ...opt(o), ry };
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.rotateZ(HP);
    return this.add(g, c, x, y, z, o);
  }
  sph(c, r, x, y, z, o) {
    o = opt(o);
    return this.add(new THREE.SphereGeometry(r, o.ws || 10, o.hs || 7), c, x, y, z, o);
  }
  dome(c, r, x, y, z, o) {
    o = opt(o);
    return this.add(new THREE.SphereGeometry(r, o.ws || 14, o.hs || 6, 0, TAU, 0, HP), c, x, y, z, o);
  }
  rock(c, r, x, y, z, s, ry = 0, o) {
    return this.add(rockGeo(r, this.rand), c, x, y, z, { ...opt(o), s: s || [1, 1, 1], ry, flat: true });
  }
  gable(c, w, h, d, x, y, z, o) {
    return this.add(prismGeo(w, h, d, 0), c, x, y, z, o);
  }
  // right-triangle prism: vertical face at z = -d/2, sloping down to +z
  wedge(c, w, h, d, x, y, z, o) {
    return this.add(prismGeo(w, h, d, -d / 2), c, x, y, z, o);
  }
  pyr(c, w, h, d, x, y, z, o) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    g.translate(0, 0.5, 0);
    g.scale(w, h, d);
    return this.add(g, c, x, y, z, { ...opt(o), flat: true });
  }
  // square frustum (top width wt, bottom width wb)
  taper(c, wt, wb, h, x, y, z, o) {
    const g = new THREE.CylinderGeometry(wt * Math.SQRT1_2, wb * Math.SQRT1_2, h, 4, 1);
    g.rotateY(Math.PI / 4);
    g.translate(0, h / 2, 0);
    return this.add(g, c, x, y, z, { ...opt(o), flat: true });
  }
  torus(c, R, r, x, y, z, o) {
    o = opt(o);
    return this.add(new THREE.TorusGeometry(R, r, o.ts || 6, o.rs || 18, o.arc || TAU), c, x, y, z, o);
  }
  // flat ring lying on the ground plane
  ring(c, R, r, x, y, z, o) {
    return this.torus(c, R, r, x, y, z, { ...opt(o), rx: HP });
  }
  lathe(c, pts, x, y, z, seg = 14, o) {
    return this.add(latheGeo(pts, seg), c, x, y, z, o);
  }
  // rod between two points
  beam(c, t, a, b, o) {
    o = opt(o);
    const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
    const d = B.clone().sub(A);
    const L = d.length();
    const g = o.round ? new THREE.CylinderGeometry(t / 2, t / 2, L, o.seg || 6) : new THREE.BoxGeometry(t, L, t);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.addM(g, c, m, o);
  }
  // half-cylinder vault resting at y; axis along x (default) or z
  vault(c, r, len, x, y, z, alongZ, o) {
    o = opt(o);
    const g = new THREE.CylinderGeometry(r, r, len, o.seg || 14, 1, false, alongZ ? HP : 0, Math.PI);
    if (alongZ) g.rotateX(HP); else g.rotateZ(HP);
    return this.add(g, c, x, y, z, o);
  }
  win(w, h, x, y, z, ry = 0) {
    return this.box(C.glassDark, w, h, 0.012, x, y, z, { ry, k: 'window' });
  }
  // two sloped roof slabs over a wall of length w (x) and depth d (z), ridge along x, eaves at height y
  roof(c, w, d, rh, x, y, z, o) {
    o = opt(o);
    const over = o.over ?? 0.035, t = o.t ?? 0.022, k = o.k;
    const a = Math.atan2(rh, d / 2);
    const L = Math.hypot(d / 2, rh) + over;
    this.push(x, y, z, o.ry || 0);
    for (const s of [-1, 1]) {
      const cz = s * (Math.cos(a) * L / 2 + Math.sin(a) * t / 2);
      const cy = rh - Math.sin(a) * L / 2 + Math.cos(a) * t / 2;
      this.box(c, w + over * 2, t, L, 0, cy, cz, { c: true, rx: s * a, k });
    }
    this.box(o.ridge ?? shade(c, 0.8), w + over * 2 + 0.004, t * 0.9, t * 1.5, 0, rh + t * 0.45, 0, { k });
    this.pop();
    return this;
  }
  pt(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  smokeAt(x, y, z) { this.smoke.push(this.pt(x, y, z)); return this; }
  addSub(sub, x, y, z, info) {
    const p = this.pt(x, y, z);
    this.subs.push({ parts: sub.parts, pos: [p.x, p.y, p.z], ...info });
    return this;
  }
  finish() {
    return {
      meshes: mergeParts(this.parts),
      subs: this.subs.map((s) => ({ ...s, parts: undefined, meshes: mergeParts(s.parts) })),
      smoke: this.smoke,
      extra: this.extra,
    };
  }
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  return new THREE.Color(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f)).getHex();
}

/* ------------------------------------------------------------------ */
/* Reusable props                                                      */
/* ------------------------------------------------------------------ */
function plot(b, c = C.dirt, k) {
  b.box(c, 0.92, G, 0.92, 0, 0, 0, { k });
  b.push(0, G, 0);
}

// rows x cols window grid on one face. face: 0=+z 1=+x 2=-z 3=-x ; dist = distance of face from (ox,oz)
function facade(b, face, dist, cols, rows, span, y0, dy, w, h, ox = 0, oz = 0, k = 'window', c = C.glassDark, t = 0.012) {
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const u = (i - (cols - 1) / 2) * (span / cols);
      let x, z, ry = 0;
      if (face === 0) { x = ox + u; z = oz + dist; }
      else if (face === 1) { x = ox + dist; z = oz - u; ry = HP; }
      else if (face === 2) { x = ox - u; z = oz - dist; }
      else { x = ox - dist; z = oz + u; ry = HP; }
      b.box(c, w, h, t, x, y0 + r * dy, z, { ry, k });
    }
  }
}

// walls + gable roof with overhang. Local origin at ground center, front = +z.
function house(b, o) {
  const { w, d, h, rh, wall, roof, ridgeZ = false, over = 0.035, t = 0.022, k, rk } = o;
  b.box(wall, w, h, d, 0, 0, 0, { k });
  if (ridgeZ) b.push(0, 0, 0, HP);
  const W = ridgeZ ? d : w, D = ridgeZ ? w : d;
  b.gable(o.gableC ?? wall, W, rh, D, 0, h, 0, { k });
  b.roof(roof, W, D, rh, 0, h, 0, { over, t, k: rk });
  if (ridgeZ) b.pop();
}

function tree(b, x, z, s = 1, type = 'round') {
  b.cyl(C.log, 0.012 * s, 0.02 * s, 0.11 * s, x, 0, z, 6);
  if (type === 'pine') {
    b.cone(C.pineDark, 0.085 * s, 0.13 * s, x, 0.06 * s, z, 7);
    b.cone(C.pine, 0.068 * s, 0.12 * s, x, 0.13 * s, z, 7);
    b.cone(C.pine, 0.045 * s, 0.11 * s, x, 0.2 * s, z, 7);
  } else if (type === 'cypress') {
    b.cone(C.pineDark, 0.045 * s, 0.26 * s, x, 0.04 * s, z, 7);
  } else {
    b.sph(C.leaf, 0.075 * s, x, 0.16 * s, z, { ws: 8, hs: 6, s: [1, 0.9, 1] });
    b.sph(C.leafLight, 0.05 * s, x + 0.03 * s, 0.21 * s, z + 0.02 * s, { ws: 7, hs: 5 });
    b.sph(C.leafDark, 0.05 * s, x - 0.035 * s, 0.14 * s, z - 0.03 * s, { ws: 7, hs: 5 });
  }
}

function bush(b, x, z, s = 1, berries = 0, c = C.leafDark) {
  b.sph(c, 0.05 * s, x, 0.03 * s, z, { ws: 7, hs: 5, s: [1, 0.75, 1] });
  b.sph(C.leaf, 0.035 * s, x + 0.03 * s, 0.035 * s, z + 0.02 * s, { ws: 6, hs: 4 });
  for (let i = 0; i < berries; i++) {
    const a = i * 2.4 + x * 10;
    b.sph(C.berry, 0.009 * s, x + Math.cos(a) * 0.035 * s, 0.05 * s + (i % 2) * 0.012 * s, z + Math.sin(a) * 0.035 * s, { ws: 5, hs: 4 });
  }
}

function barrel(b, x, z, s = 1, y = 0) {
  b.cyl(C.wood, 0.024 * s, 0.024 * s, 0.062 * s, x, y, z, 8);
  b.cyl(C.woodLight, 0.028 * s, 0.028 * s, 0.03 * s, x, y + 0.016 * s, z, 8);
  b.cyl(C.iron, 0.0285 * s, 0.0285 * s, 0.006 * s, x, y + 0.012 * s, z, 8);
  b.cyl(C.iron, 0.0285 * s, 0.0285 * s, 0.006 * s, x, y + 0.044 * s, z, 8);
}

function crate(b, x, y, z, s = 0.06, ry = 0, c = C.woodLight) {
  b.box(c, s, s, s, x, y, z, ry);
  b.box(shade(c, 0.75), s * 1.04, s * 0.14, s * 1.04, x, y + s * 0.43, z, ry);
  b.box(shade(c, 0.75), s * 1.04, s * 0.14, s * 1.04, x, y, z, ry);
}

function log(b, r, len, x, y, z, ry = 0, c = C.log) {
  b.hcyl(c, r, len, x, y, z, ry, 7);
  b.hcyl(C.logEnd, r * 0.78, len + 0.004, x, y, z, ry, 7);
}

function logPile(b, x, z, len, r, ry = 0) {
  b.push(x, 0, z, ry);
  const rows = [3, 2, 1];
  rows.forEach((n, j) => {
    for (let i = 0; i < n; i++) log(b, r, len, 0, r + j * r * 1.72, (i - (n - 1) / 2) * r * 2, 0, j === 1 ? C.wood : C.log);
  });
  b.pop();
}

function fence(b, x1, z1, x2, z2, n, h = 0.06, c = C.wood) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    b.box(c, 0.014, h, 0.014, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t);
  }
  b.beam(c, 0.008, [x1, h * 0.8, z1], [x2, h * 0.8, z2]);
  b.beam(c, 0.008, [x1, h * 0.42, z1], [x2, h * 0.42, z2]);
}

function chimney(b, c, w, h, x, y, z, smoke) {
  b.box(c, w, h, w, x, y, z);
  b.box(shade(c, 0.75), w * 1.3, w * 0.3, w * 1.3, x, y + h, z);
  if (smoke) b.smokeAt(x, y + h + w * 0.4, z);
}

function teepee(b, x, z, r, h, c = C.hide, ry = 0, band = C.red) {
  b.push(x, 0, z, ry);
  b.cone(c, r, h, 0, 0, 0, 8, { ry: Math.PI / 8 });
  const bandAt = (t0, t1, col) => b.cyl(col, r * (1 - t1 / h) + 0.003, r * (1 - t0 / h) + 0.003, t1 - t0, 0, t0, 0, 8, { ry: Math.PI / 8 });
  bandAt(h * 0.12, h * 0.19, band);
  bandAt(h * 0.74, h * 0.9, C.hideDark);
  for (let i = 0; i < 4; i++) {
    const a = i * HP + 0.5, cx = Math.cos(a) * r * 0.8, cz = Math.sin(a) * r * 0.8;
    b.beam(C.woodDark, 0.011, [cx, 0, cz], [-cx * 0.22, h * 1.22, -cz * 0.22]);
  }
  const ri = r * Math.cos(Math.PI / 8);
  b.push(0, 0, ri + 0.003, 0, -Math.atan(ri / h));
  b.gable(C.black, 0.008, h * 0.42, r * 0.5, 0, 0, 0, HP);
  b.pop();
  b.pop();
}

function fireAt(b, x, y, z, s = 1) {
  const f = new Builder(7);
  f.push(0, 0, 0, 0, 0, 0, s);
  f.cone(0xffb030, 0.04, 0.17, 0, 0, 0, 7, { k: 'fire' });
  f.cone(0xff7a18, 0.028, 0.11, 0.024, 0, 0.012, 6, { k: 'fire' });
  f.cone(0xffd860, 0.02, 0.09, -0.022, 0, -0.014, 6, { k: 'fire' });
  f.cone(0xff5a10, 0.022, 0.1, 0.002, 0, -0.03, 6, { k: 'fire' });
  f.pop();
  b.addSub(f, x, y, z, { type: 'fire' });
}

function firePit(b, x, z, s = 1, lit = true) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.rock(i % 2 ? C.stone : C.stoneDark, 0.024 * s, x + Math.cos(a) * 0.078 * s, 0, z + Math.sin(a) * 0.078 * s, [1, 0.8, 1], a);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    b.beam(C.log, 0.018 * s, [x + Math.cos(a) * 0.058 * s, 0.006, z + Math.sin(a) * 0.058 * s],
      [x - Math.cos(a) * 0.012 * s, 0.075 * s, z - Math.sin(a) * 0.012 * s], { round: true });
  }
  if (lit) {
    b.cyl(0xff8a30, 0.04 * s, 0.045 * s, 0.008, x, 0, z, 8, { k: 'glow' });
    fireAt(b, x, 0.01, z, s);
    b.smokeAt(x, 0.2 * s, z);
  } else {
    b.cyl(C.coal, 0.04 * s, 0.045 * s, 0.006, x, 0, z, 8);
  }
}

function column(b, x, y, z, h, r, c = C.marble, k) {
  b.box(c, r * 2.6, 0.012, r * 2.6, x, y, z, { k });
  b.cyl(c, r * 0.85, r, h - 0.027, x, y + 0.012, z, 8, { k });
  b.box(c, r * 2.7, 0.015, r * 2.7, x, y + h - 0.015, z, { k });
}

function flag(b, x, y, z, h, c, w = 0.1, t = 0.008) {
  b.beam(C.steelDark, t, [x, y, z], [x, y + h, z]);
  b.box(c, w, w * 0.6, 0.005, x + w / 2 + t / 2, y + h - w * 0.62, z);
  b.sph(C.gold, t * 1.1, x, y + h, z, { ws: 6, hs: 4, k: 'metal' });
}

function statue(b, x, y, z, s = 1, c = C.bronze) {
  b.cyl(c, 0.012 * s, 0.02 * s, 0.07 * s, x, y, z, 6, { k: 'metal' });
  b.sph(c, 0.014 * s, x, y + 0.082 * s, z, { ws: 6, hs: 5, k: 'metal' });
  b.box(c, 0.05 * s, 0.012 * s, 0.014 * s, x, y + 0.05 * s, z, { k: 'metal' });
}

function hull(b, c, len, wid, hgt, x, y, z, ry = 0) {
  b.push(x, y, z, ry);
  b.add(new THREE.SphereGeometry(1, 10, 4, 0, TAU, HP, HP), c, 0, hgt, 0, { s: [len / 2, hgt, wid / 2] });
  b.cyl(shade(c, 0.6), 1, 1, 0.006, 0, hgt - 0.012, 0, 10, { s: [len / 2 * 0.93, 1, wid / 2 * 0.9] });
  b.torus(shade(c, 0.8), 1, 0.012, 0, hgt, 0, { rx: HP, s: [len / 2, wid / 2, 1], ts: 4, rs: 14 });
  b.pop();
}

function amphora(b, x, z, s = 1, c = C.tile) {
  b.cyl(c, 0.012 * s, 0.008 * s, 0.012 * s, x, 0, z, 6);
  b.sph(c, 0.026 * s, x, 0.04 * s, z, { ws: 8, hs: 6, s: [1, 1.3, 1] });
  b.cyl(c, 0.011 * s, 0.013 * s, 0.03 * s, x, 0.066 * s, z, 6);
  b.cyl(shade(c, 0.8), 0.016 * s, 0.012 * s, 0.008 * s, x, 0.094 * s, z, 6);
}

function sack(b, x, z, s = 1, y = 0) {
  b.sph(C.canvas, 0.03 * s, x, y + 0.026 * s, z, { ws: 7, hs: 5, s: [1, 0.9, 0.8] });
  b.cone(C.canvas, 0.01 * s, 0.016 * s, x, y + 0.048 * s, z, 5);
}

function merlonsLine(b, c, x1, z1, x2, z2, n, y, w, h, t) {
  const ry = Math.abs(x2 - x1) > Math.abs(z2 - z1) ? 0 : HP;
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    b.box(c, w, h, t, x1 + (x2 - x1) * f, y, z1 + (z2 - z1) * f, ry);
  }
}
function merlonsRing(b, c, cx, y, cz, R, n, w, h, t) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    b.box(c, w, h, t, cx + Math.sin(a) * R, y, cz + Math.cos(a) * R, a);
  }
}

function hideRack(b, x, z, ry = 0, w = 0.16, h = 0.15) {
  b.push(x, 0, z, ry);
  b.beam(C.woodDark, 0.012, [-w / 2, 0, 0], [-w / 2, h, 0]);
  b.beam(C.woodDark, 0.012, [w / 2, 0, 0], [w / 2, h, 0]);
  b.beam(C.woodDark, 0.01, [-w / 2 - 0.015, h - 0.01, 0], [w / 2 + 0.015, h - 0.01, 0]);
  b.box(C.hideLight, w * 0.72, h * 0.68, 0.006, 0, h * 0.2, 0);
  b.box(C.hideDark, w * 0.4, h * 0.36, 0.008, 0, h * 0.36, 0);
  b.pop();
}

function bench(b, x, z, ry = 0) {
  b.push(x, 0, z, ry);
  b.box(C.wood, 0.11, 0.008, 0.035, 0, 0.03, 0);
  b.box(C.wood, 0.11, 0.03, 0.006, 0, 0.042, -0.018);
  b.box(C.iron, 0.008, 0.03, 0.035, -0.045, 0, 0);
  b.box(C.iron, 0.008, 0.03, 0.035, 0.045, 0, 0);
  b.pop();
}

function lamp(b, x, z, h = 0.16) {
  b.beam(C.iron, 0.008, [x, 0, z], [x, h, z]);
  b.box(C.iron, 0.022, 0.004, 0.022, x, h + 0.022, z);
  b.box(C.glassDark, 0.016, 0.022, 0.016, x, h, z, { k: 'window' });
}

function acUnit(b, x, y, z, w = 0.1, c = C.steel) {
  b.box(c, w, w * 0.45, w, x, y, z, { k: 'metal' });
  b.cyl(C.iron, w * 0.36, w * 0.36, 0.006, x, y + w * 0.45, z, 10);
  b.cyl(C.steelDark, w * 0.1, w * 0.1, 0.01, x, y + w * 0.45, z, 6);
}

/* ------------------------------------------------------------------ */
/* Building definitions                                                */
/* ------------------------------------------------------------------ */
const BUILDERS = {
  /* ============================ HOUSING ============================ */
  center(b) {
    plot(b, C.dirt);
    b.cyl(C.dirtDark, 0.19, 0.19, 0.004, 0.13, 0, 0.23, 12);
    // big hide longhouse (A-frame), ridge along z
    b.push(-0.17, 0, -0.1);
    b.gable(C.hide, 0.5, 0.3, 0.36, 0, 0, 0, HP);
    for (const z of [-0.15, 0.0, 0.15]) b.gable(C.hideDark, 0.03, 0.304, 0.366, 0, 0, z, HP);
    b.gable(C.hideLight, 0.09, 0.303, 0.364, 0, 0, -0.075, HP);
    b.beam(C.woodDark, 0.016, [0, 0.3, -0.3], [0, 0.3, 0.3]);
    for (const z of [-0.256, 0.256]) for (const s of [-1, 1]) b.beam(C.woodDark, 0.014, [s * 0.19, 0, z], [-s * 0.05, 0.38, z]);
    b.gable(C.black, 0.01, 0.17, 0.15, 0, 0, 0.251, HP);
    b.box(C.hideLight, 0.012, 0.15, 0.05, 0.08, 0, 0.256, { rz: 0.5 });
    b.pop();
    // totem pole
    b.push(0.3, 0, -0.3);
    b.cyl(C.wood, 0.034, 0.04, 0.44, 0, 0, 0, 8);
    b.cyl(C.red, 0.042, 0.042, 0.05, 0, 0.07, 0, 8);
    b.cyl(C.navy, 0.04, 0.04, 0.04, 0, 0.19, 0, 8);
    b.cyl(C.yellow, 0.038, 0.038, 0.03, 0, 0.3, 0, 8);
    b.box(C.red, 0.24, 0.04, 0.014, 0, 0.34, 0.028);
    b.box(C.woodDark, 0.05, 0.03, 0.03, 0, 0.25, 0.035);
    b.sph(C.woodLight, 0.044, 0, 0.46, 0, { ws: 8, hs: 6 });
    b.cone(C.yellow, 0.014, 0.05, 0, 0.45, 0.035, 5, { rx: HP });
    b.pop();
    firePit(b, 0.13, 0.23, 1.15);
    teepee(b, 0.32, -0.02, 0.1, 0.22, C.hideLight, -0.5, C.navy);
    log(b, 0.028, 0.2, -0.06, 0.028, 0.36, 0.25);
    log(b, 0.028, 0.16, 0.34, 0.028, 0.3, 1.25);
    hideRack(b, -0.33, 0.3, 0.6, 0.14, 0.14);
    b.sph(C.tile, 0.03, -0.14, 0.024, 0.24, { ws: 7, hs: 5, s: [1, 0.85, 1] });
    b.sph(C.mud, 0.022, -0.2, 0.018, 0.2, { ws: 7, hs: 5, s: [1, 0.85, 1] });
  },

  tent(b) {
    plot(b, C.grassDry);
    b.cyl(C.dirt, 0.26, 0.26, 0.004, -0.02, 0, 0.02, 12, { s: [1.3, 1, 1.2] });
    teepee(b, -0.2, -0.16, 0.2, 0.4, C.hide, 0.3, C.red);
    teepee(b, 0.22, 0.14, 0.17, 0.33, C.hideLight, -0.2, C.navy);
    firePit(b, -0.14, 0.26, 0.8, false);
    hideRack(b, 0.27, -0.3, -0.3, 0.16, 0.15);
    b.cyl(C.woodLight, 0.035, 0.026, 0.045, -0.36, 0, 0.14, 7);
    b.sph(C.berry, 0.028, -0.36, 0.04, 0.14, { ws: 6, hs: 4, s: [1, 0.5, 1] });
    log(b, 0.024, 0.16, 0.02, 0.024, 0.39, 0.1);
    b.rock(C.stone, 0.04, 0.4, 0, -0.08, [1, 0.8, 1]);
    b.beam(C.woodDark, 0.008, [0.02, 0, -0.34], [0.05, 0.2, -0.38]);
    b.cone(C.stoneDark, 0.008, 0.03, 0.05, 0.2, -0.38, 4, { rx: -0.19, rz: -0.15 });
  },

  hut(b) {
    plot(b, C.dirt);
    b.push(-0.17, 0, -0.14);
    house(b, { w: 0.4, d: 0.32, h: 0.19, rh: 0.17, wall: C.mud, roof: C.thatch, t: 0.035, over: 0.04 });
    b.box(C.woodDark, 0.07, 0.13, 0.012, -0.06, 0, 0.162);
    b.box(C.wood, 0.09, 0.014, 0.016, -0.06, 0.13, 0.162);
    b.box(C.black, 0.05, 0.05, 0.012, 0.1, 0.08, 0.162);
    b.box(C.wood, 0.06, 0.008, 0.016, 0.1, 0.072, 0.162);
    for (const x of [-0.2, 0.2]) b.box(C.wood, 0.02, 0.19, 0.02, x, 0, 0.16);
    b.box(C.adobeDark, 0.41, 0.03, 0.33, 0, 0, 0);
    b.pop();
    b.push(0.21, 0, 0.2);
    house(b, { w: 0.28, d: 0.28, h: 0.16, rh: 0.15, wall: C.adobe, roof: C.thatchDark, ridgeZ: true, t: 0.032, over: 0.035 });
    b.box(C.woodDark, 0.06, 0.11, 0.012, 0, 0, 0.142);
    b.box(C.black, 0.012, 0.04, 0.04, -0.142, 0.07, 0);
    b.box(C.adobeDark, 0.29, 0.025, 0.29, 0, 0, 0);
    b.pop();
    amphora(b, 0.0, 0.12, 0.9, C.tile);
    amphora(b, -0.05, 0.17, 0.7, C.mud);
    fence(b, -0.42, 0.42, -0.02, 0.42, 4, 0.055);
    fence(b, -0.42, 0.1, -0.42, 0.42, 3, 0.055);
    b.rock(C.thatch, 0.06, -0.26, 0, 0.26, [1, 0.8, 1]);
    b.cyl(C.stone, 0.035, 0.04, 0.03, 0.36, 0, -0.3, 8);
    b.cyl(C.coal, 0.026, 0.026, 0.004, 0.36, 0.03, -0.3, 8);
    bush(b, 0.3, -0.12, 0.8);
  },

  stonehouse(b) {
    plot(b, C.paved);
    b.push(-0.14, 0, -0.15);
    b.box(C.stone, 0.42, 0.17, 0.34, 0, 0, 0);
    b.box(C.stoneDark, 0.43, 0.03, 0.35, 0, 0, 0);
    b.box(C.plaster, 0.46, 0.15, 0.38, 0, 0.17, 0);
    b.box(C.timber, 0.47, 0.018, 0.39, 0, 0.165, 0);
    b.gable(C.plaster, 0.46, 0.25, 0.38, 0, 0.32, 0);
    b.roof(C.tile, 0.46, 0.38, 0.25, 0, 0.32, 0, { over: 0.03 });
    for (const x of [-0.225, -0.075, 0.075, 0.225]) b.box(C.timber, 0.016, 0.15, 0.012, x, 0.17, 0.186);
    b.beam(C.timber, 0.012, [-0.225, 0.18, 0.189], [-0.075, 0.31, 0.189]);
    b.beam(C.timber, 0.012, [0.225, 0.18, 0.189], [0.075, 0.31, 0.189]);
    for (const s of [-1, 1]) {
      b.box(C.timber, 0.012, 0.15, 0.016, s * 0.228, 0.17, 0.1);
      b.box(C.timber, 0.012, 0.15, 0.016, s * 0.228, 0.17, -0.1);
      b.beam(C.timber, 0.012, [s * 0.232, 0.32, -0.19], [s * 0.232, 0.56, 0]);
      b.beam(C.timber, 0.012, [s * 0.232, 0.32, 0.19], [s * 0.232, 0.56, 0]);
      b.win(0.06, 0.07, s * 0.232, 0.36, 0, HP);
    }
    b.box(C.woodDark, 0.075, 0.13, 0.012, -0.08, 0, 0.172);
    b.box(C.stoneLight, 0.095, 0.018, 0.016, -0.08, 0.13, 0.172);
    b.win(0.06, 0.06, 0.09, 0.07, 0.171);
    b.win(0.055, 0.075, -0.15, 0.21, 0.191);
    b.win(0.055, 0.075, 0, 0.21, 0.191);
    b.win(0.055, 0.075, 0.15, 0.21, 0.191);
    chimney(b, C.stoneDark, 0.07, 0.34, 0.12, 0.3, -0.08);
    b.pop();
    b.push(0.25, 0, 0.25);
    b.box(C.stone, 0.26, 0.14, 0.26, 0, 0, 0);
    b.box(C.plaster, 0.28, 0.12, 0.28, 0, 0.14, 0);
    b.box(C.timber, 0.29, 0.016, 0.29, 0, 0.135, 0);
    b.push(0, 0, 0, HP);
    b.gable(C.plaster, 0.28, 0.2, 0.28, 0, 0.26, 0);
    b.roof(C.tileDark, 0.28, 0.28, 0.2, 0, 0.26, 0, { over: 0.028 });
    b.pop();
    b.box(C.woodDark, 0.06, 0.11, 0.012, -0.05, 0, 0.132);
    b.win(0.05, 0.05, 0.06, 0.06, 0.131);
    b.win(0.05, 0.06, 0, 0.17, 0.141);
    b.beam(C.timber, 0.012, [-0.14, 0.27, 0.143], [0, 0.45, 0.143]);
    b.beam(C.timber, 0.012, [0.14, 0.27, 0.143], [0, 0.45, 0.143]);
    b.win(0.05, 0.06, -0.141, 0.17, 0, HP);
    b.pop();
    // well + props
    b.cyl(C.stone, 0.05, 0.055, 0.05, -0.3, 0, 0.28, 10);
    b.cyl(C.waterDeep, 0.038, 0.038, 0.004, -0.3, 0.048, 0.28, 10, { k: 'glossy' });
    b.beam(C.wood, 0.01, [-0.35, 0, 0.28], [-0.35, 0.13, 0.28]);
    b.beam(C.wood, 0.01, [-0.25, 0, 0.28], [-0.25, 0.13, 0.28]);
    b.gable(C.tileDark, 0.14, 0.04, 0.09, -0.3, 0.125, 0.28);
    barrel(b, -0.06, 0.12);
    crate(b, 0.02, 0, 0.1, 0.05, 0.3);
    barrel(b, 0.36, -0.16, 0.9);
    bush(b, 0.3, -0.34, 0.9, 0, C.leaf);
  },

  apartment(b) {
    plot(b, C.paved);
    const cz = -0.04, W = 0.68, D = 0.5, H = 0.84;
    b.push(0, 0, cz);
    b.box(C.brick, W, H, D, 0, 0, 0);
    b.box(C.stoneLight, W + 0.02, 0.05, D + 0.02, 0, 0, 0);
    for (const y of [0.225, 0.425, 0.625]) b.box(C.brickLight, W + 0.012, 0.014, D + 0.012, 0, y, 0);
    b.box(C.stoneLight, W + 0.05, 0.035, D + 0.05, 0, H, 0);
    b.box(C.brickDark, W + 0.02, 0.04, D + 0.02, 0, H + 0.035, 0);
    b.box(C.asphalt, W - 0.03, 0.01, D - 0.03, 0, H + 0.068, 0);
    for (const f of [0, 2]) {
      facade(b, f, D / 2 + 0.001, 5, 4, 0.64, 0.085, 0.2, 0.07, 0.1);
      facade(b, f, D / 2 + 0.004, 5, 4, 0.64, 0.072, 0.2, 0.086, 0.013, 0, 0, 'matte', C.stoneLight, 0.02);
      facade(b, f, D / 2 + 0.002, 5, 4, 0.64, 0.185, 0.2, 0.082, 0.014, 0, 0, 'matte', C.brickDark);
    }
    for (const f of [1, 3]) {
      facade(b, f, W / 2 + 0.001, 3, 4, 0.45, 0.085, 0.2, 0.07, 0.1);
      facade(b, f, W / 2 + 0.004, 3, 4, 0.45, 0.072, 0.2, 0.086, 0.013, 0, 0, 'matte', C.stoneLight, 0.02);
    }
    // entrance
    b.box(C.stoneLight, 0.13, 0.19, 0.03, 0, 0, D / 2 + 0.008);
    b.box(C.woodDark, 0.08, 0.15, 0.012, 0, 0.012, D / 2 + 0.024);
    b.box(C.stoneLight, 0.17, 0.016, 0.07, 0, 0.19, D / 2 + 0.03);
    b.box(C.stone, 0.16, 0.012, 0.09, 0, 0, D / 2 + 0.045);
    b.box(C.stone, 0.13, 0.012, 0.05, 0, 0.012, D / 2 + 0.03);
    // rooftop
    for (const [x, z] of [[-0.24, -0.12], [0.02, -0.14], [0.25, 0.1]]) {
      b.box(C.brickDark, 0.07, 0.1, 0.05, x, H + 0.07, z);
      b.cyl(C.tile, 0.012, 0.014, 0.03, x - 0.015, H + 0.17, z, 6);
      b.cyl(C.tile, 0.012, 0.014, 0.03, x + 0.015, H + 0.17, z, 6);
    }
    b.box(C.concrete, 0.1, 0.07, 0.1, -0.1, H + 0.07, 0.08);
    b.box(C.woodDark, 0.04, 0.05, 0.008, -0.1, H + 0.075, 0.131);
    b.cyl(C.wood, 0.04, 0.04, 0.07, 0.1, H + 0.11, 0.02, 8);
    b.cone(C.slate, 0.046, 0.03, 0.1, H + 0.18, 0.02, 8);
    for (const [x, z] of [[0.07, -0.01], [0.13, -0.01], [0.07, 0.05], [0.13, 0.05]]) b.box(C.iron, 0.008, 0.04, 0.008, x, H + 0.07, z);
    b.pop();
    lamp(b, -0.38, 0.36, 0.17);
    lamp(b, 0.38, 0.36, 0.17);
    b.box(C.green, 0.1, 0.035, 0.035, -0.22, 0, 0.26);
    b.box(C.green, 0.1, 0.035, 0.035, 0.22, 0, 0.26);
    b.box(C.pavedDark, 0.92, 0.003, 0.12, 0, 0, 0.4);
  },

  tower(b) {
    plot(b, C.paved);
    b.box(C.concrete, 0.72, 0.11, 0.72, 0, 0, 0, { k: 'smooth' });
    b.box(C.white, 0.74, 0.014, 0.74, 0, 0.11, 0, { k: 'smooth' });
    for (let f = 0; f < 4; f++) facade(b, f, 0.361, 5, 1, 0.68, 0.02, 0, 0.1, 0.07);
    b.box(C.glassBlue, 0.14, 0.085, 0.02, 0, 0.012, 0.362, { k: 'glossy' });
    b.box(C.white, 0.2, 0.012, 0.07, 0, 0.1, 0.39, { k: 'smooth' });
    const S = 0.44, H = 1.33, y0 = 0.124;
    b.box(C.offwhite, S, H, S, 0, y0, 0, { k: 'smooth' });
    for (let f = 0; f < 4; f++) {
      facade(b, f, S / 2 + 0.001, 4, 15, 0.36, y0 + 0.03, 0.086, 0.066, 0.056);
    }
    // glass corners
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(C.glassBlue, 0.05, H - 0.02, 0.05, sx * (S / 2 - 0.02), y0 + 0.01, sz * (S / 2 - 0.02), { k: 'glossy' });
    // balconies on the front
    for (let r = 1; r < 15; r += 2) b.box(C.white, 0.2, 0.01, 0.03, 0, y0 + 0.022 + r * 0.086, S / 2 + 0.015, { k: 'smooth' });
    for (let r = 4; r < 15; r += 4) b.box(C.concreteDark, S + 0.016, 0.012, S + 0.016, 0, y0 + 0.012 + r * 0.086, 0, { k: 'smooth' });
    const T = y0 + H;
    b.box(C.white, S + 0.03, 0.03, S + 0.03, 0, T, 0, { k: 'smooth' });
    b.box(C.asphalt, S - 0.03, 0.008, S - 0.03, 0, T + 0.03, 0);
    b.box(C.concrete, 0.2, 0.08, 0.16, -0.08, T + 0.03, -0.1, { k: 'smooth' });
    b.box(C.steelDark, 0.21, 0.01, 0.17, -0.08, T + 0.11, -0.1, { k: 'metal' });
    acUnit(b, 0.12, T + 0.035, -0.12, 0.09);
    acUnit(b, 0.12, T + 0.035, 0.0, 0.09);
    b.cyl(C.steel, 0.045, 0.045, 0.06, -0.1, T + 0.05, 0.11, 10, { k: 'metal' });
    b.cone(C.steelDark, 0.048, 0.02, -0.1, T + 0.11, 0.11, 10, { k: 'metal' });
    b.beam(C.steelDark, 0.01, [-0.08, T + 0.12, -0.1], [-0.08, T + 0.24, -0.1], { k: 'metal' });
    b.beam(C.steelDark, 0.005, [-0.11, T + 0.2, -0.1], [-0.05, T + 0.2, -0.1], { k: 'metal' });
    b.sph(0xff4030, 0.01, -0.08, T + 0.245, -0.1, { ws: 6, hs: 4, k: 'glow' });
    b.cyl(C.steel, 0.02, 0.02, 0.004, 0.1, T + 0.14, 0.12, 8, { k: 'metal', rx: 0.7 });
    b.beam(C.steelDark, 0.006, [0.1, T + 0.035, 0.12], [0.1, T + 0.14, 0.12]);
    tree(b, -0.29, 0.29, 0.6);
    tree(b, 0.29, 0.29, 0.6);
    b.push(0, 0.124, 0);
    b.box(C.grass, 0.1, 0.012, 0.1, -0.29, 0, 0.29);
    b.box(C.grass, 0.1, 0.012, 0.1, 0.29, 0, 0.29);
    b.pop();
  },

  /* ============================== FOOD ============================== */
  gatherer(b) {
    plot(b, C.grass);
    b.cyl(C.dirt, 0.2, 0.2, 0.004, -0.14, 0, -0.14, 10, { s: [1.3, 1, 1.1] });
    // lean-to
    const a = Math.atan2(0.18, 0.3);
    for (const x of [-0.36, 0.08]) {
      b.beam(C.woodDark, 0.016, [x, 0, -0.05], [x, 0.27, -0.05], { round: true });
      b.beam(C.woodDark, 0.014, [x, 0, -0.37], [x, 0.09, -0.37], { round: true });
      b.beam(C.wood, 0.012, [x, 0.275, -0.03], [x, 0.07, -0.4]);
    }
    b.beam(C.woodDark, 0.014, [-0.4, 0.262, -0.05], [0.12, 0.262, -0.05], { round: true });
    b.box(C.thatch, 0.5, 0.03, 0.4, -0.14, 0.195, -0.215, { c: true, rx: -a });
    for (const x of [-0.3, -0.14, 0.02]) b.box(C.thatchDark, 0.03, 0.034, 0.41, x, 0.195, -0.215, { c: true, rx: -a });
    b.box(C.hideDark, 0.3, 0.012, 0.16, -0.16, 0, -0.24);
    b.box(C.hideLight, 0.12, 0.014, 0.1, -0.1, 0.004, -0.22, 0.4);
    // baskets
    const basket = (x, z, c, s = 1) => {
      b.cyl(C.woodLight, 0.04 * s, 0.028 * s, 0.05 * s, x, 0, z, 8);
      b.torus(C.wood, 0.04 * s, 0.005 * s, x, 0.05 * s, z, { rx: HP, ts: 4, rs: 8 });
      b.sph(c, 0.034 * s, x, 0.046 * s, z, { ws: 7, hs: 4, s: [1, 0.55, 1] });
    };
    basket(0.02, 0.1, C.berry);
    basket(0.12, 0.16, C.purple, 0.85);
    basket(-0.08, 0.17, C.leafLight, 0.9);
    bush(b, 0.3, -0.28, 1.5, 6);
    bush(b, 0.34, 0.02, 1.2, 5);
    bush(b, -0.32, 0.3, 1.3, 6);
    bush(b, 0.28, 0.32, 1.0, 4, C.leaf);
    log(b, 0.03, 0.2, -0.08, 0.03, 0.36, 0.2);
    // mushrooms
    for (const [x, z] of [[-0.2, 0.26], [-0.17, 0.29], [0.16, 0.37]]) {
      b.cyl(C.cream, 0.006, 0.007, 0.022, x, 0, z, 5);
      b.cone(C.red, 0.018, 0.016, x, 0.02, z, 7);
    }
    // herb drying rack
    b.beam(C.wood, 0.01, [0.2, 0, -0.06], [0.2, 0.14, -0.06]);
    b.beam(C.wood, 0.01, [0.38, 0, -0.12], [0.38, 0.14, -0.12]);
    b.beam(C.wood, 0.008, [0.19, 0.135, -0.057], [0.39, 0.135, -0.123]);
    for (let i = 0; i < 4; i++) b.cone(i % 2 ? C.leaf : C.wheat, 0.012, 0.05, 0.225 + i * 0.043, 0.08, -0.068 - i * 0.0143, 5);
    tree(b, -0.38, 0.06, 0.8);
  },

  hunter(b) {
    plot(b, C.grass);
    b.cyl(C.dirt, 0.2, 0.2, 0.004, 0.06, 0, 0.2, 10, { s: [1.6, 1, 1] });
    b.push(-0.13, 0, -0.16);
    const W = 0.44, D = 0.32;
    b.box(C.woodDark, W - 0.02, 0.2, D - 0.02, 0, 0, 0);
    for (let i = 0; i < 5; i++) {
      const y = 0.022 + i * 0.04;
      log(b, 0.022, W + 0.06, 0, y, D / 2 - 0.012, 0);
      log(b, 0.022, W + 0.06, 0, y, -D / 2 + 0.012, 0);
      log(b, 0.022, D + 0.06, W / 2 - 0.012, y, 0, HP, C.wood);
      log(b, 0.022, D + 0.06, -W / 2 + 0.012, y, 0, HP, C.wood);
    }
    b.gable(C.log, W, 0.16, D, 0, 0.2, 0);
    b.roof(C.woodDark, W, D, 0.16, 0, 0.2, 0, { over: 0.04, t: 0.026, ridge: C.moss });
    b.box(C.moss, 0.2, 0.01, 0.1, -0.08, 0.292, 0.1, { c: true, rx: Math.atan2(0.16, D / 2) });
    b.box(C.timber, 0.08, 0.14, 0.014, -0.05, 0, D / 2 + 0.012);
    b.box(C.woodLight, 0.1, 0.016, 0.02, -0.05, 0.14, D / 2 + 0.012);
    b.box(C.black, 0.06, 0.05, 0.014, 0.11, 0.08, D / 2 + 0.012);
    // antlers
    b.beam(C.cream, 0.008, [-0.05, 0.17, D / 2 + 0.03], [-0.1, 0.23, D / 2 + 0.035]);
    b.beam(C.cream, 0.008, [-0.05, 0.17, D / 2 + 0.03], [0.0, 0.23, D / 2 + 0.035]);
    b.beam(C.cream, 0.006, [-0.08, 0.2, D / 2 + 0.033], [-0.07, 0.235, D / 2 + 0.035]);
    b.beam(C.cream, 0.006, [-0.02, 0.2, D / 2 + 0.033], [-0.03, 0.235, D / 2 + 0.035]);
    chimney(b, C.stoneDark, 0.07, 0.2, 0.14, 0.22, -0.08);
    b.pop();
    hideRack(b, 0.3, 0.02, HP * 0.8, 0.2, 0.19);
    // spear rack
    b.push(0.3, 0, -0.32);
    b.beam(C.wood, 0.012, [-0.09, 0, 0], [-0.09, 0.13, 0]);
    b.beam(C.wood, 0.012, [0.09, 0, 0], [0.09, 0.13, 0]);
    b.beam(C.wood, 0.01, [-0.1, 0.12, 0], [0.1, 0.12, 0]);
    for (let i = 0; i < 3; i++) {
      const x = -0.05 + i * 0.05;
      b.beam(C.woodLight, 0.007, [x, 0, 0.07], [x, 0.26, -0.03]);
      b.cone(C.stoneDark, 0.009, 0.035, x, 0.26, -0.03, 4, { rx: -0.37 });
    }
    b.torus(C.woodLight, 0.06, 0.004, 0.02, 0.07, 0.03, { arc: Math.PI, rz: -HP, rx: -0.3, ts: 4, rs: 8 });
    b.pop();
    firePit(b, 0.02, 0.26, 0.75, false);
    // stump with axe, hanging game
    b.cyl(C.log, 0.04, 0.046, 0.05, -0.3, 0, 0.24, 8);
    b.cyl(C.logEnd, 0.034, 0.034, 0.004, -0.3, 0.05, 0.24, 8);
    b.beam(C.wood, 0.008, [-0.3, 0.06, 0.24], [-0.24, 0.14, 0.26]);
    b.box(C.steelDark, 0.03, 0.022, 0.008, -0.3, 0.05, 0.24, { k: 'metal', rz: -0.6 });
    log(b, 0.026, 0.18, 0.22, 0.026, 0.38, -0.2);
    tree(b, -0.38, 0.38, 0.75, 'pine');
    tree(b, 0.4, 0.3, 0.6, 'pine');
  },

  fisher(b) {
    b.box(C.sand, 0.92, 0.05, 0.5, 0, 0, -0.21);
    b.box(C.sandDark, 0.92, 0.03, 0.06, 0, 0, 0.05);
    b.box(C.water, 0.92, 0.03, 0.4, 0, 0, 0.26, { k: 'glossy' });
    b.box(C.grass, 0.92, 0.006, 0.2, 0, 0.05, -0.36);
    // hut
    b.push(-0.2, 0.05, -0.22);
    house(b, { w: 0.34, d: 0.28, h: 0.17, rh: 0.14, wall: C.wood, roof: C.thatch, t: 0.03, over: 0.035 });
    for (const x of [-0.11, 0, 0.11]) b.box(C.woodDark, 0.008, 0.17, 0.006, x, 0, 0.142);
    b.box(C.timber, 0.07, 0.12, 0.012, 0.05, 0, 0.142);
    b.box(C.black, 0.05, 0.045, 0.012, -0.09, 0.075, 0.142);
    b.pop();
    // pier
    for (let i = 0; i < 8; i++) b.box(i % 2 ? C.wood : C.woodLight, 0.13, 0.012, 0.048, 0.12, 0.068, 0.0 + i * 0.054);
    for (const z of [0.06, 0.22, 0.4]) for (const x of [0.06, 0.18]) b.cyl(C.woodDark, 0.012, 0.012, 0.1, x, 0.012, z, 6);
    b.beam(C.woodDark, 0.01, [0.06, 0.06, 0.0], [0.06, 0.06, 0.4]);
    b.beam(C.woodDark, 0.01, [0.18, 0.06, 0.0], [0.18, 0.06, 0.4]);
    // boat
    hull(b, C.wood, 0.3, 0.1, 0.045, -0.2, 0.022, 0.28, 0.25);
    b.push(-0.2, 0.022, 0.28, 0.25);
    b.box(C.woodLight, 0.02, 0.006, 0.08, -0.04, 0.04, 0);
    b.box(C.woodLight, 0.02, 0.006, 0.08, 0.05, 0.04, 0);
    b.beam(C.woodLight, 0.007, [-0.02, 0.05, -0.06], [0.1, 0.045, 0.09]);
    b.pop();
    b.beam(C.cream, 0.004, [-0.06, 0.06, 0.31], [0.06, 0.1, 0.22]);
    // fish drying rack
    b.push(0.3, 0.05, -0.2, -0.3);
    for (const x of [-0.1, 0.1]) {
      b.beam(C.woodDark, 0.012, [x, 0, -0.04], [x, 0.17, 0]);
      b.beam(C.woodDark, 0.012, [x, 0, 0.04], [x, 0.17, 0]);
    }
    b.beam(C.wood, 0.01, [-0.12, 0.165, 0], [0.12, 0.165, 0]);
    for (let i = 0; i < 5; i++) b.sph(C.fish, 0.014, -0.08 + i * 0.04, 0.125, 0, { ws: 6, hs: 4, s: [0.5, 2.2, 0.9], k: 'metal' });
    b.pop();
    b.push(0, 0.05, 0);
    barrel(b, 0.03, -0.1);
    b.cyl(C.woodLight, 0.036, 0.026, 0.04, 0.26, 0, -0.03, 8);
    b.sph(C.fish, 0.03, 0.26, 0.036, -0.03, { ws: 6, hs: 4, s: [1, 0.45, 1], k: 'metal' });
    b.box(C.hideDark, 0.14, 0.006, 0.1, -0.36, 0, -0.02, 0.4);
    b.rock(C.stone, 0.04, 0.4, -0.02, 0.02, [1, 0.8, 1]);
    b.pop();
    for (const [x, z] of [[-0.4, 0.1], [-0.37, 0.12], [-0.42, 0.14], [0.36, 0.1], [0.4, 0.12]]) {
      b.beam(C.leaf, 0.006, [x, 0.03, z], [x + 0.01, 0.14, z + 0.005]);
      b.cyl(C.woodDark, 0.006, 0.006, 0.025, x + 0.01, 0.13, z + 0.005, 5);
    }
  },

  farm(b) {
    plot(b, C.soil);
    const r = b.rand;
    for (let i = 0; i < 6; i++) {
      const z = -0.04 + i * 0.082;
      b.box(C.soilDark, 0.8, 0.014, 0.046, 0, 0, z);
      for (let j = 0; j < 13; j++) {
        const x = -0.375 + j * 0.0625 + (r() - 0.5) * 0.015;
        const h = 0.07 + r() * 0.03;
        b.cone(j % 3 ? C.wheat : C.wheatDark, 0.02, h, x, 0.01, z + (r() - 0.5) * 0.012, 4, { ry: r() * 3 });
      }
    }
    b.box(C.dirt, 0.92, 0.004, 0.26, 0, 0, -0.32);
    // shed
    b.push(-0.26, 0, -0.3);
    house(b, { w: 0.26, d: 0.2, h: 0.15, rh: 0.1, wall: C.wood, roof: C.tileDark, over: 0.03 });
    b.box(C.timber, 0.09, 0.11, 0.012, 0, 0, 0.102);
    b.beam(C.woodLight, 0.008, [-0.04, 0.005, 0.11], [0.04, 0.105, 0.11]);
    b.beam(C.woodLight, 0.008, [0.04, 0.005, 0.11], [-0.04, 0.105, 0.11]);
    b.pop();
    // hay bales
    b.hcyl(C.thatch, 0.045, 0.07, 0.02, 0.045, -0.32, 0.3, 10);
    b.hcyl(C.thatchDark, 0.047, 0.012, 0.02, 0.045, -0.32, 0.3, 10);
    b.hcyl(C.thatch, 0.045, 0.07, 0.12, 0.045, -0.28, HP, 10);
    b.box(C.thatch, 0.09, 0.05, 0.06, 0.25, 0, -0.33);
    // scarecrow
    b.push(0.26, 0, 0.17, -0.3);
    b.beam(C.woodDark, 0.012, [0, 0, 0], [0, 0.2, 0]);
    b.beam(C.woodDark, 0.01, [-0.08, 0.15, 0], [0.08, 0.15, 0]);
    b.box(C.blue, 0.07, 0.07, 0.03, 0, 0.09, 0);
    b.box(C.blue, 0.15, 0.022, 0.024, 0, 0.14, 0);
    b.sph(C.canvas, 0.024, 0, 0.195, 0, { ws: 7, hs: 5 });
    b.cone(C.thatchDark, 0.045, 0.045, 0, 0.207, 0, 8);
    b.pop();
    // fence
    const F = 0.435;
    fence(b, -F, F, F, F, 6, 0.06);
    fence(b, -F, -F, -F, F, 6, 0.06);
    fence(b, F, -F, F, F, 6, 0.06);
    fence(b, -F, -F, -0.05, -F, 3, 0.06);
    fence(b, 0.2, -F, F, -F, 2, 0.06);
    barrel(b, -0.07, -0.3);
    // wheelbarrow
    b.box(C.wood, 0.07, 0.03, 0.05, 0.36, 0.025, -0.2, 0.5);
    b.hcyl(C.iron, 0.02, 0.01, 0.33, 0.02, -0.17, 0.5 + HP, 8);
  },

  mill(b) {
    plot(b, C.grass);
    b.box(C.dirt, 0.14, 0.004, 0.4, 0, 0, 0.26);
    const cz = -0.08;
    b.cyl(C.stoneDark, 0.215, 0.225, 0.05, 0, 0, cz, 12);
    b.cyl(C.plaster, 0.13, 0.2, 0.5, 0, 0.05, cz, 12);
    b.cyl(C.stone, 0.205, 0.21, 0.05, 0, 0.05, cz, 12);
    b.cyl(C.woodDark, 0.19, 0.19, 0.014, 0, 0.3, cz, 12);
    b.torus(C.wood, 0.195, 0.006, 0, 0.345, cz, { rx: HP, ts: 4, rs: 12 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      b.box(C.wood, 0.008, 0.04, 0.008, Math.sin(a) * 0.195, 0.31, cz + Math.cos(a) * 0.195);
    }
    b.cyl(C.woodDark, 0.15, 0.14, 0.03, 0, 0.55, cz, 12);
    b.cone(C.tileDark, 0.16, 0.17, 0, 0.58, cz, 12);
    b.sph(C.gold, 0.012, 0, 0.752, cz, { ws: 6, hs: 4, k: 'metal' });
    b.box(C.woodDark, 0.09, 0.08, 0.12, 0, 0.56, cz + 0.11);
    b.gable(C.tileDark, 0.14, 0.04, 0.11, 0, 0.64, cz + 0.11, HP);
    b.hcyl(C.timber, 0.016, 0.1, 0, 0.6, cz + 0.2, HP, 6);
    // door & windows
    b.box(C.woodDark, 0.08, 0.13, 0.02, 0, 0.05, cz + 0.196, { rx: -0.14 });
    b.box(C.stoneLight, 0.1, 0.016, 0.022, 0, 0.18, cz + 0.18, { rx: -0.14 });
    b.box(C.stone, 0.12, 0.05, 0.06, 0, 0, cz + 0.24);
    b.push(0, 0, cz);
    for (const [a, y] of [[0, 0.38], [HP, 0.22], [-HP, 0.4], [Math.PI, 0.3]]) {
      const rr = 0.2 - (y - 0.05) * 0.14 + 0.001;
      b.box(C.glassDark, 0.04, 0.055, 0.012, Math.sin(a) * rr, y, Math.cos(a) * rr, { ry: a, rx: -0.14, k: 'window' });
    }
    b.pop();
    // blades (spin)
    const s = new Builder(3);
    s.hcyl(C.timber, 0.03, 0.04, 0, 0, 0, HP, 8);
    s.cone(C.iron, 0.02, 0.03, 0, 0, 0.02, 6, { rx: HP });
    for (let i = 0; i < 4; i++) {
      s.push(0, 0, 0, 0, 0, i * HP + 0.3);
      s.box(C.woodDark, 0.014, 0.32, 0.012, 0, 0.0, 0);
      s.box(C.canvas, 0.062, 0.23, 0.005, 0.036, 0.085, 0.002);
      for (let j = 0; j < 5; j++) s.box(C.wood, 0.066, 0.006, 0.009, 0.036, 0.085 + j * 0.056, 0.002);
      s.box(C.wood, 0.006, 0.23, 0.009, 0.068, 0.085, 0.002);
      s.pop();
    }
    b.addSub(s, 0, 0.6, cz + 0.262, { type: 'spin', axis: 'z', speed: 1.2 });
    sack(b, 0.14, 0.22);
    sack(b, 0.19, 0.25, 0.9);
    sack(b, 0.16, 0.26, 0.8, 0.035);
    crate(b, -0.18, 0, 0.24, 0.055, 0.2);
    // small wheat patch + fence
    for (let i = 0; i < 3; i++) {
      b.box(C.soil, 0.2, 0.012, 0.04, -0.32, 0, 0.26 + i * 0.065);
      for (let j = 0; j < 4; j++) b.cone(C.wheat, 0.018, 0.07, -0.395 + j * 0.05, 0.01, 0.26 + i * 0.065, 4);
    }
    fence(b, 0.26, 0.42, 0.43, 0.42, 2, 0.055);
    fence(b, 0.43, 0.1, 0.43, 0.42, 3, 0.055);
    bush(b, 0.34, -0.34, 1);
    bush(b, -0.36, -0.3, 0.9, 0, C.leaf);
  },

  port(b) {
    b.box(C.stone, 0.92, 0.07, 0.46, 0, 0, -0.23);
    b.box(C.stoneDark, 0.92, 0.072, 0.03, 0, 0, -0.012);
    b.box(C.waterDeep, 0.92, 0.03, 0.46, 0, 0, 0.23, { k: 'glossy' });
    // warehouse
    b.push(-0.2, 0.07, -0.25);
    house(b, { w: 0.44, d: 0.3, h: 0.2, rh: 0.13, wall: C.brick, roof: C.slate, over: 0.03 });
    b.box(C.stoneLight, 0.45, 0.025, 0.31, 0, 0, 0);
    b.box(C.woodDark, 0.12, 0.14, 0.012, -0.08, 0, 0.152);
    b.box(C.timber, 0.008, 0.14, 0.014, -0.08, 0, 0.153);
    b.win(0.05, 0.05, 0.07, 0.1, 0.151);
    b.win(0.05, 0.05, 0.16, 0.1, 0.151);
    b.win(0.05, 0.06, 0.221, 0.22, 0, HP);
    b.beam(C.timber, 0.012, [0.221, 0.3, 0], [0.3, 0.3, 0]);
    b.pop();
    // dock
    for (let i = 0; i < 8; i++) b.box(i % 2 ? C.wood : C.woodLight, 0.15, 0.012, 0.048, 0.1, 0.062, 0.02 + i * 0.053);
    for (const z of [0.08, 0.24, 0.41]) for (const x of [0.035, 0.165]) b.cyl(C.woodDark, 0.013, 0.013, 0.1, x, 0.01, z, 6);
    crate(b, 0.08, 0.074, 0.3, 0.05, 0.3);
    barrel(b, 0.13, 0.36, 0.8, 0.074);
    // crane
    b.push(0.34, 0.07, -0.08);
    b.box(C.stoneDark, 0.1, 0.03, 0.1, 0, 0, 0);
    b.cyl(C.woodDark, 0.018, 0.022, 0.36, 0, 0.03, 0, 8);
    b.beam(C.wood, 0.02, [0, 0.36, -0.04], [0, 0.5, 0.3]);
    b.beam(C.wood, 0.012, [0, 0.16, 0], [0, 0.41, 0.09]);
    b.beam(C.iron, 0.005, [0, 0.39, -0.04], [0, 0.03, -0.04]);
    b.beam(C.iron, 0.004, [0, 0.49, 0.28], [0, 0.22, 0.28]);
    b.box(C.woodLight, 0.06, 0.06, 0.06, 0, 0.16, 0.28, 0.4);
    b.box(C.iron, 0.016, 0.016, 0.016, 0, 0.22, 0.28);
    b.hcyl(C.iron, 0.025, 0.03, 0, 0.09, -0.03, 0, 8);
    b.pop();
    // ship
    hull(b, C.woodDark, 0.38, 0.13, 0.06, -0.2, 0.012, 0.25, 0.08);
    b.push(-0.2, 0.012, 0.25, 0.08);
    b.box(C.wood, 0.09, 0.035, 0.07, -0.1, 0.05, 0);
    b.box(C.woodLight, 0.1, 0.008, 0.08, -0.1, 0.085, 0);
    b.beam(C.wood, 0.014, [0.02, 0.04, 0], [0.02, 0.44, 0], { round: true });
    b.beam(C.wood, 0.009, [0.02, 0.33, -0.1], [0.02, 0.33, 0.1]);
    b.box(C.canvas, 0.008, 0.17, 0.17, 0.028, 0.155, 0);
    b.beam(C.wood, 0.008, [0.02, 0.16, -0.085], [0.02, 0.16, 0.085]);
    b.box(C.red, 0.05, 0.03, 0.004, -0.008, 0.405, 0);
    b.beam(C.cream, 0.003, [0.02, 0.43, 0], [0.18, 0.062, 0]);
    b.beam(C.cream, 0.003, [0.02, 0.43, 0], [-0.17, 0.062, 0]);
    b.pop();
    // quay props
    b.push(0, 0.07, 0);
    for (const x of [-0.4, -0.2, 0.22, 0.42]) b.cyl(C.iron, 0.012, 0.015, 0.03, x, 0, -0.03, 6);
    crate(b, 0.1, 0, -0.2, 0.07, 0.2);
    crate(b, 0.17, 0, -0.24, 0.06, -0.3);
    crate(b, 0.12, 0.07, -0.21, 0.05, 0.5);
    barrel(b, 0.14, -0.38);
    barrel(b, 0.2, -0.36);
    sack(b, 0.36, -0.36);
    sack(b, 0.4, -0.3, 0.9);
    b.box(C.hideDark, 0.12, 0.05, 0.08, 0.3, 0, -0.26, 0.3);
    lamp(b, -0.43, -0.42, 0.15);
    b.pop();
  },

  /* ============================ MATERIALS ============================ */
  woodcutter(b) {
    plot(b, C.grass);
    b.cyl(C.dirt, 0.24, 0.24, 0.004, 0.06, 0, 0.1, 10, { s: [1.4, 1, 1.2] });
    b.push(-0.25, 0, -0.26);
    house(b, { w: 0.3, d: 0.26, h: 0.17, rh: 0.12, wall: C.wood, roof: C.woodDark, over: 0.035, t: 0.024 });
    for (const x of [-0.1, -0.05, 0.05, 0.1]) b.box(C.woodDark, 0.006, 0.17, 0.006, x, 0, 0.131);
    b.box(C.timber, 0.07, 0.13, 0.012, 0, 0, 0.132);
    b.box(C.black, 0.012, 0.05, 0.06, 0.152, 0.08, 0);
    b.pop();
    logPile(b, 0.2, -0.28, 0.38, 0.036, 0);
    // sawbuck
    b.push(0.1, 0, 0.14, 0.2);
    for (const x of [-0.08, 0.08]) {
      b.beam(C.woodLight, 0.014, [x, 0, -0.06], [x, 0.14, 0.05]);
      b.beam(C.woodLight, 0.014, [x, 0, 0.06], [x, 0.14, -0.05]);
    }
    b.beam(C.woodLight, 0.01, [-0.08, 0.04, -0.03], [0.08, 0.04, -0.03]);
    b.beam(C.woodLight, 0.01, [-0.08, 0.04, 0.03], [0.08, 0.04, 0.03]);
    log(b, 0.03, 0.32, 0, 0.105, 0);
    b.box(C.steel, 0.006, 0.07, 0.12, 0.03, 0.1, 0.03, { k: 'metal', rx: 0.3 });
    b.box(C.wood, 0.012, 0.03, 0.03, 0.03, 0.15, 0.1, { rx: 0.3 });
    b.pop();
    // stumps
    const stump = (x, z, r) => {
      b.cyl(C.log, r, r * 1.2, 0.05, x, 0, z, 8);
      b.cyl(C.logEnd, r * 0.85, r * 0.85, 0.004, x, 0.05, z, 8);
    };
    stump(-0.3, 0.2, 0.04); stump(-0.12, 0.36, 0.03); stump(0.36, 0.34, 0.035);
    b.beam(C.woodLight, 0.01, [-0.3, 0.06, 0.2], [-0.22, 0.16, 0.22]);
    b.box(C.steelDark, 0.035, 0.03, 0.01, -0.3, 0.05, 0.2, { k: 'metal', rz: -0.65 });
    // plank stack
    for (let i = 0; i < 4; i++) b.box(i % 2 ? C.woodLight : C.logEnd, 0.2, 0.014, 0.06, -0.3, i * 0.015, -0.03 + (i % 2) * 0.01, 0.1);
    for (let i = 0; i < 3; i++) b.box(C.logEnd, 0.2, 0.014, 0.05, -0.29, i * 0.015, 0.045, 0.1);
    // fallen log w/ chips
    log(b, 0.034, 0.26, 0.2, 0.034, 0.38, -0.15);
    for (const [x, z] of [[0.0, 0.3], [0.04, 0.27], [-0.03, 0.25], [0.22, 0.2]]) b.box(C.logEnd, 0.02, 0.005, 0.012, x, 0.003, z, x * 9);
    tree(b, 0.38, 0.02, 0.9, 'pine');
    tree(b, -0.4, 0.38, 0.7, 'pine');
    tree(b, 0.4, -0.08, 0.6, 'pine');
  },

  quarry(b) {
    plot(b, C.gravel);
    // terraced rock face (back + left)
    b.box(C.stone, 0.92, 0.13, 0.3, 0, 0, -0.31);
    b.box(C.stoneDark, 0.78, 0.13, 0.2, -0.07, 0.13, -0.36);
    b.box(C.stone, 0.5, 0.12, 0.12, -0.21, 0.26, -0.4);
    b.box(C.stoneLight, 0.24, 0.1, 0.12, -0.34, 0.38, -0.4);
    b.box(C.stoneDark, 0.22, 0.12, 0.38, -0.35, 0, 0.03);
    b.box(C.stone, 0.12, 0.1, 0.3, -0.4, 0.12, -0.02);
    b.rock(C.stoneDark, 0.09, 0.35, 0.13, -0.36, [1, 1, 0.8]);
    b.rock(C.stone, 0.07, 0.02, 0.38, -0.4, [1.3, 0.8, 0.6]);
    // cut lines
    for (const x of [-0.25, 0.0, 0.25]) b.box(C.iron, 0.006, 0.13, 0.004, x, 0, -0.158);
    for (const x of [-0.3, -0.05, 0.18]) b.box(C.iron, 0.006, 0.13, 0.004, x, 0.13, -0.258);
    b.box(C.iron, 0.9, 0.004, 0.004, 0, 0.065, -0.158);
    b.box(C.iron, 0.004, 0.004, 0.36, -0.238, 0.06, 0.03);
    // cut blocks
    b.box(C.stoneLight, 0.12, 0.08, 0.08, 0.3, 0, 0.3, 0.1);
    b.box(C.stoneLight, 0.1, 0.07, 0.08, 0.31, 0.08, 0.3, -0.15);
    b.box(C.marbleDark, 0.1, 0.07, 0.07, 0.34, 0, 0.18, 0.4);
    b.box(C.stoneLight, 0.09, 0.06, 0.07, 0.16, 0, 0.36, -0.2);
    // tripod crane
    const ax = 0.08, az = 0.06;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      b.beam(C.wood, 0.018, [ax + Math.cos(a) * 0.17, 0, az + Math.sin(a) * 0.17], [ax - Math.cos(a) * 0.01, 0.5, az - Math.sin(a) * 0.01], { round: true });
    }
    b.cyl(C.iron, 0.02, 0.02, 0.02, ax, 0.4, az, 6, { rx: HP });
    b.beam(C.cream, 0.005, [ax, 0.46, az], [ax, 0.16, az]);
    b.box(C.stoneLight, 0.09, 0.07, 0.07, ax, 0.09, az, 0.3);
    b.torus(C.cream, 0.05, 0.004, ax, 0.125, az, { ry: 0.3, s: [1, 0.9, 1], ts: 4, rs: 8 });
    b.hcyl(C.woodDark, 0.02, 0.07, ax + 0.14, 0.05, az + 0.1, 0.9, 8);
    b.beam(C.wood, 0.01, [ax + 0.12, 0, az + 0.07], [ax + 0.12, 0.07, az + 0.07]);
    b.beam(C.wood, 0.01, [ax + 0.165, 0, az + 0.13], [ax + 0.165, 0.07, az + 0.13]);
    // ladder against the terrace
    b.beam(C.woodLight, 0.008, [0.26, 0, -0.08], [0.26, 0.15, -0.17]);
    b.beam(C.woodLight, 0.008, [0.32, 0, -0.08], [0.32, 0.15, -0.17]);
    for (let i = 1; i < 5; i++) b.beam(C.woodLight, 0.006, [0.26, i * 0.03, -0.08 - i * 0.018], [0.32, i * 0.03, -0.08 - i * 0.018]);
    // sled with block, rubble, tools
    b.box(C.wood, 0.14, 0.014, 0.1, -0.1, 0.012, 0.32, 0.2);
    b.box(C.woodDark, 0.16, 0.012, 0.016, -0.1, 0, 0.28, 0.2);
    b.box(C.woodDark, 0.16, 0.012, 0.016, -0.1, 0, 0.36, 0.2);
    b.box(C.stoneLight, 0.09, 0.06, 0.07, -0.1, 0.026, 0.32, 0.2);
    b.rock(C.stoneDark, 0.05, -0.3, 0, 0.34, [1, 0.7, 1]);
    b.rock(C.stone, 0.035, -0.24, 0, 0.38, [1, 0.8, 1]);
    b.rock(C.stoneLight, 0.03, 0.4, 0, 0.02, [1, 0.8, 1]);
    b.rock(C.stone, 0.04, 0.24, 0, 0.02, [1, 0.7, 1]);
    b.beam(C.wood, 0.008, [0.4, 0, -0.12], [0.41, 0.14, -0.16]);
    b.box(C.steelDark, 0.05, 0.012, 0.012, 0.41, 0.13, -0.16, { k: 'metal' });
  },

  mine(b) {
    plot(b, C.dirt);
    b.rock(C.stoneDark, 0.36, 0, 0, -0.13, [1.13, 0.95, 0.84], 0.4);
    b.rock(C.stone, 0.2, -0.24, 0, -0.02, [0.95, 0.9, 0.9], 1.2);
    b.rock(C.stone, 0.18, 0.27, 0, -0.04, [0.9, 0.85, 0.9], 2.2);
    b.rock(C.stoneLight, 0.1, 0.1, 0.24, -0.2, [1, 0.9, 1], 0.7);
    b.dome(C.moss, 0.1, -0.12, 0.25, -0.2, { ws: 7, hs: 3, s: [1.2, 0.5, 1] });
    b.dome(C.moss, 0.07, 0.24, 0.1, -0.12, { ws: 7, hs: 3, s: [1.2, 0.5, 1] });
    tree(b, -0.16, -0.26, 0.55, 'pine');
    // timber portal
    b.box(C.black, 0.17, 0.19, 0.12, 0, 0, 0.1);
    b.box(C.woodDark, 0.03, 0.2, 0.14, -0.1, 0, 0.1);
    b.box(C.woodDark, 0.03, 0.2, 0.14, 0.1, 0, 0.1);
    b.box(C.wood, 0.25, 0.03, 0.15, 0, 0.2, 0.1);
    b.box(C.wood, 0.04, 0.22, 0.04, -0.1, 0, 0.17);
    b.box(C.wood, 0.04, 0.22, 0.04, 0.1, 0, 0.17);
    b.box(C.woodLight, 0.28, 0.045, 0.05, 0, 0.21, 0.17);
    b.beam(C.wood, 0.02, [-0.1, 0.12, 0.175], [-0.05, 0.21, 0.175]);
    b.beam(C.wood, 0.02, [0.1, 0.12, 0.175], [0.05, 0.21, 0.175]);
    b.box(C.woodLight, 0.09, 0.03, 0.006, 0, 0.215, 0.197);
    // rails + cart
    for (let i = 0; i < 7; i++) b.box(C.woodDark, 0.13, 0.008, 0.02, 0, 0, 0.1 + i * 0.055);
    for (const x of [-0.04, 0.04]) b.box(C.steel, 0.01, 0.008, 0.36, x, 0.008, 0.265, { k: 'metal' });
    b.push(0, 0.016, 0.33);
    b.taper(C.iron, 0.1, 0.075, 0.055, 0, 0.022, 0, { k: 'metal' });
    b.box(C.rust, 0.105, 0.008, 0.105, 0, 0.074, 0, { k: 'metal' });
    for (const z of [-0.03, 0.03]) b.hcyl(C.steelDark, 0.02, 0.1, 0, 0.02, z, 0, 8, { k: 'metal' });
    b.rock(C.ore, 0.045, 0, 0.07, 0, [1, 0.8, 1]);
    b.sph(C.gold, 0.01, 0.015, 0.1, 0.01, { ws: 5, hs: 4, k: 'metal' });
    b.pop();
    // ore piles
    b.rock(C.ore, 0.09, 0.3, 0, 0.3, [1, 0.75, 1]);
    b.rock(C.coal, 0.07, 0.36, 0, 0.16, [1, 0.7, 1]);
    for (const [x, y, z] of [[0.28, 0.06, 0.3], [0.33, 0.045, 0.33], [0.3, 0.04, 0.25]]) b.sph(C.gold, 0.01, x, y, z, { ws: 5, hs: 4, k: 'metal' });
    // lantern post, tools, crate
    b.beam(C.woodDark, 0.012, [-0.2, 0, 0.26], [-0.2, 0.2, 0.26]);
    b.beam(C.woodDark, 0.01, [-0.2, 0.19, 0.26], [-0.15, 0.19, 0.26]);
    b.box(0xffc050, 0.022, 0.03, 0.022, -0.15, 0.15, 0.26, { k: 'glow' });
    b.box(C.iron, 0.028, 0.006, 0.028, -0.15, 0.18, 0.26);
    crate(b, -0.33, 0, 0.3, 0.07, 0.2);
    crate(b, -0.32, 0.07, 0.3, 0.05, 0.6);
    b.beam(C.woodLight, 0.008, [-0.3, 0, 0.18], [-0.28, 0.14, 0.14]);
    b.box(C.steelDark, 0.07, 0.01, 0.01, -0.28, 0.13, 0.14, { k: 'metal', ry: 0.4 });
    barrel(b, -0.38, 0.18);
  },

  steelworks(b) {
    plot(b, C.asphalt);
    // main shed
    b.push(-0.17, 0, -0.18);
    house(b, { w: 0.5, d: 0.38, h: 0.26, rh: 0.11, wall: C.brickDark, roof: C.steelDark, over: 0.02, t: 0.016, rk: 'metal' });
    b.box(C.steelDark, 0.36, 0.035, 0.07, 0, 0.36, 0, { k: 'metal' });
    b.box(C.iron, 0.38, 0.008, 0.09, 0, 0.395, 0, { k: 'metal' });
    b.box(C.concreteDark, 0.51, 0.03, 0.39, 0, 0, 0);
    b.box(C.iron, 0.14, 0.17, 0.012, -0.12, 0, 0.192);
    b.box(0xff7a20, 0.1, 0.05, 0.014, -0.12, 0.0, 0.193, { k: 'glow' });
    facade(b, 0, 0.191, 4, 1, 0.3, 0.12, 0, 0.045, 0.09, 0.08, 0);
    facade(b, 3, 0.251, 4, 1, 0.34, 0.12, 0, 0.045, 0.09);
    b.pop();
    // blast furnace
    b.push(0.28, 0, 0.12);
    b.cyl(C.concreteDark, 0.125, 0.13, 0.07, 0, 0, 0, 12);
    b.cyl(C.rust, 0.08, 0.115, 0.32, 0, 0.07, 0, 12, { k: 'metal' });
    for (const [y, r] of [[0.13, 0.112], [0.22, 0.102], [0.31, 0.092]]) b.cyl(C.iron, r, r + 0.004, 0.014, 0, y, 0, 12, { k: 'metal' });
    b.cyl(C.steelDark, 0.045, 0.082, 0.07, 0, 0.39, 0, 12, { k: 'metal' });
    b.cyl(C.iron, 0.03, 0.03, 0.06, 0, 0.46, 0, 8, { k: 'metal' });
    b.box(0xff8a20, 0.06, 0.04, 0.02, 0, 0.075, 0.108, { k: 'glow' });
    b.box(C.concreteDark, 0.05, 0.014, 0.2, 0, 0, 0.22);
    b.box(0xffa030, 0.026, 0.006, 0.19, 0, 0.012, 0.22, { k: 'glow' });
    b.box(C.iron, 0.07, 0.03, 0.05, 0, 0, 0.31, { k: 'metal' });
    // downcomer pipe to shed
    b.beam(C.steelDark, 0.04, [0, 0.5, 0], [-0.22, 0.5, 0], { round: true, k: 'metal', seg: 8 });
    b.beam(C.steelDark, 0.04, [-0.22, 0.5, 0], [-0.3, 0.33, -0.16], { round: true, k: 'metal', seg: 8 });
    b.sph(C.steelDark, 0.024, -0.22, 0.5, 0, { ws: 7, hs: 5, k: 'metal' });
    // gantry ring
    b.cyl(C.iron, 0.13, 0.13, 0.008, 0, 0.26, 0, 12, { k: 'metal' });
    b.torus(C.steel, 0.128, 0.004, 0, 0.3, 0, { rx: HP, ts: 4, rs: 12, k: 'metal' });
    b.pop();
    // hot blast stoves
    for (const [x, z] of [[0.14, -0.2], [0.24, -0.14]]) {
      b.cyl(C.steelDark, 0.045, 0.045, 0.3, x, 0, z, 10, { k: 'metal' });
      b.dome(C.steel, 0.045, x, 0.3, z, { ws: 10, hs: 4, k: 'metal' });
      b.cyl(C.iron, 0.047, 0.047, 0.01, x, 0.15, z, 10, { k: 'metal' });
    }
    // chimneys
    for (const [x, z, h] of [[0.2, -0.37, 1.0], [0.37, -0.36, 0.9]]) {
      b.box(C.brickDark, 0.1, 0.1, 0.1, x, 0, z);
      b.cyl(C.brick, 0.028, 0.044, h - 0.1, x, 0.1, z, 10);
      b.cyl(C.brickDark, 0.033, 0.031, 0.03, x, h - 0.04, z, 10);
      b.cyl(C.brickLight, 0.038, 0.039, 0.016, x, 0.5, z, 10);
      b.smokeAt(x, h + 0.02, z);
    }
    // yard: piles, ingots, rails
    b.rock(C.ore, 0.09, -0.3, 0, 0.3, [1.1, 0.7, 1]);
    b.rock(C.coal, 0.08, -0.12, 0, 0.34, [1, 0.7, 1]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j++) b.box(C.steel, 0.08, 0.016, 0.03, 0.04, i * 0.017, 0.2 + j * 0.036 + i * 0.008, { k: 'metal' });
    b.box(C.steel, 0.08, 0.016, 0.03, 0.03, 0, 0.36, { k: 'metal', ry: 0.4 });
    for (const z of [0.1, 0.13]) b.box(C.steelDark, 0.5, 0.006, 0.008, -0.2, 0, z, { k: 'metal' });
    b.box(C.iron, 0.09, 0.05, 0.06, -0.32, 0.012, 0.115, { k: 'metal' });
    b.rock(C.coal, 0.035, -0.32, 0.055, 0.115, [1, 0.6, 0.8]);
    barrel(b, -0.42, 0.4, 1);
  },

  /* ======================= CULTURE / KNOWLEDGE ======================= */
  campfire(b) {
    plot(b, C.grass);
    b.cyl(C.dirt, 0.31, 0.31, 0.005, 0, 0, 0, 14);
    b.cyl(C.dirtDark, 0.14, 0.14, 0.007, 0, 0, 0, 12);
    firePit(b, 0, 0, 1.5);
    // log seats
    log(b, 0.04, 0.28, 0, 0.04, 0.3, 0);
    log(b, 0.04, 0.26, -0.29, 0.04, -0.06, HP + 0.25);
    log(b, 0.038, 0.24, 0.28, 0.038, -0.1, HP - 0.3);
    b.box(C.hideLight, 0.1, 0.008, 0.09, 0, 0.076, 0.3);
    // spit
    for (const x of [-0.17, 0.17]) {
      b.beam(C.woodDark, 0.012, [x, 0, -0.01], [x, 0.26, -0.01]);
      b.beam(C.woodDark, 0.01, [x, 0.24, -0.01], [x + Math.sign(x) * 0.02, 0.3, -0.01]);
      b.beam(C.woodDark, 0.01, [x, 0.24, -0.01], [x - Math.sign(x) * 0.02, 0.3, -0.01]);
    }
    b.beam(C.wood, 0.008, [-0.2, 0.262, -0.01], [0.2, 0.262, -0.01]);
    b.sph(C.rust, 0.03, 0, 0.262, -0.01, { ws: 7, hs: 5, s: [1.5, 0.8, 0.8] });
    // firewood
    logPile(b, 0.28, -0.33, 0.2, 0.024, 0.5);
    b.rock(C.stone, 0.045, -0.34, 0, 0.32, [1, 0.8, 1]);
    b.rock(C.stoneDark, 0.03, -0.38, 0, 0.24, [1, 0.8, 1]);
    amphora(b, -0.22, -0.32, 0.9, C.mud);
    b.beam(C.woodLight, 0.008, [-0.3, 0, -0.3], [-0.28, 0.22, -0.36]);
    bush(b, 0.38, 0.36, 0.9, 0, C.leaf);
    bush(b, -0.4, -0.4, 0.8);
  },

  temple(b) {
    plot(b, C.grassDry);
    b.box(C.marbleDark, 0.82, 0.03, 0.9, 0, 0, 0, { k: 'smooth' });
    b.box(C.marble, 0.76, 0.03, 0.84, 0, 0.03, 0, { k: 'smooth' });
    b.box(C.marble, 0.7, 0.03, 0.78, 0, 0.06, 0, { k: 'smooth' });
    const y = 0.09;
    b.box(C.marbleDark, 0.4, 0.3, 0.5, 0, y, -0.02, { k: 'smooth' });
    b.box(C.bronze, 0.1, 0.2, 0.012, 0, y, 0.232, { k: 'metal' });
    b.box(C.marble, 0.14, 0.02, 0.02, 0, y + 0.2, 0.235, { k: 'smooth' });
    for (const x of [-0.3, -0.1, 0.1, 0.3]) for (const z of [-0.34, 0.34]) column(b, x, y, z, 0.3, 0.03, C.marble, 'smooth');
    for (const x of [-0.3, 0.3]) for (const z of [-0.204, -0.068, 0.068, 0.204]) column(b, x, y, z, 0.3, 0.03, C.marble, 'smooth');
    b.box(C.marble, 0.7, 0.045, 0.78, 0, y + 0.3, 0, { k: 'smooth' });
    b.box(C.gold, 0.704, 0.01, 0.784, 0, y + 0.33, 0, { k: 'metal' });
    b.gable(C.marble, 0.76, 0.12, 0.7, 0, y + 0.345, 0, { ry: HP, k: 'smooth' });
    b.roof(C.tile, 0.76, 0.7, 0.12, 0, y + 0.345, 0, { ry: HP, over: 0.02, t: 0.018 });
    b.gable(C.navy, 0.008, 0.075, 0.46, 0, y + 0.36, 0.381, HP);
    b.gable(C.navy, 0.008, 0.075, 0.46, 0, y + 0.36, -0.381, HP);
    b.sph(C.gold, 0.018, 0, y + 0.4, 0.384, { ws: 6, hs: 5, k: 'metal' });
    for (const z of [-0.39, 0.39]) {
      b.cone(C.gold, 0.02, 0.05, 0, y + 0.48, z, 6, { k: 'metal' });
      b.sph(C.gold, 0.014, -0.34, y + 0.37, z, { ws: 6, hs: 4, k: 'metal' });
      b.sph(C.gold, 0.014, 0.34, y + 0.37, z, { ws: 6, hs: 4, k: 'metal' });
    }
    // steps cut at front
    b.box(C.marbleDark, 0.3, 0.018, 0.03, 0, 0, 0.46 - 0.015 - 0.001, { k: 'smooth' });
    // corner cypress + braziers
    for (const s of [-1, 1]) {
      b.cyl(C.bronze, 0.016, 0.01, 0.03, s * 0.2, y, 0.3, 6, { k: 'metal' });
      b.sph(0xffa040, 0.012, s * 0.2, y + 0.034, 0.3, { ws: 6, hs: 4, k: 'glow' });
    }
  },

  scribe(b) {
    plot(b, C.sand);
    b.push(-0.1, 0, -0.14);
    const W = 0.56, D = 0.42, H = 0.27;
    b.box(C.adobe, W, H, D, 0, 0, 0);
    b.box(C.adobeDark, W + 0.01, 0.03, D + 0.01, 0, 0, 0);
    b.box(C.adobeDark, W - 0.05, 0.006, D - 0.05, 0, H, 0);
    b.box(C.adobe, W, 0.04, 0.03, 0, H, D / 2 - 0.015);
    b.box(C.adobe, W, 0.04, 0.03, 0, H, -D / 2 + 0.015);
    b.box(C.adobe, 0.03, 0.04, D, -W / 2 + 0.015, H, 0);
    b.box(C.adobe, 0.03, 0.04, D, W / 2 - 0.015, H, 0);
    for (let i = 0; i < 6; i++) b.hcyl(C.woodDark, 0.012, 0.07, -0.22 + i * 0.088, H - 0.04, D / 2, HP, 6);
    // upper room
    b.box(C.adobe, 0.26, 0.15, 0.22, -0.13, H, -0.08);
    b.box(C.adobeDark, 0.28, 0.02, 0.24, -0.13, H + 0.15, -0.08);
    b.win(0.05, 0.06, -0.13, H + 0.05, 0.031);
    b.box(C.woodDark, 0.012, 0.09, 0.05, 0.001, H, -0.08);
    // ladder
    b.beam(C.woodLight, 0.008, [0.2, 0, D / 2 + 0.07], [0.2, H + 0.06, D / 2 + 0.005]);
    b.beam(C.woodLight, 0.008, [0.25, 0, D / 2 + 0.07], [0.25, H + 0.06, D / 2 + 0.005]);
    for (let i = 1; i < 7; i++) b.beam(C.woodLight, 0.006, [0.2, i * 0.042, D / 2 + 0.07 - i * 0.0085], [0.25, i * 0.042, D / 2 + 0.07 - i * 0.0085]);
    // door + windows
    b.box(C.woodDark, 0.08, 0.15, 0.012, -0.08, 0, D / 2 + 0.002);
    b.box(C.wood, 0.11, 0.018, 0.018, -0.08, 0.15, D / 2 + 0.004);
    b.win(0.045, 0.05, 0.07, 0.11, D / 2 + 0.001);
    b.win(0.045, 0.05, W / 2 + 0.001, 0.12, 0.05, HP);
    b.win(0.045, 0.05, -W / 2 - 0.001, 0.12, 0.05, HP);
    // striped awning
    const a = Math.atan2(0.07, 0.2);
    b.push(-0.08, 0.205, D / 2 + 0.1, 0, a);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? C.cream : C.red, 0.05, 0.008, 0.215, -0.125 + i * 0.05, 0, 0, { c: true });
    b.pop();
    for (const x of [-0.22, 0.06]) b.beam(C.wood, 0.012, [x, 0, D / 2 + 0.195], [x, 0.17, D / 2 + 0.195]);
    // writing table
    b.box(C.wood, 0.14, 0.01, 0.07, -0.1, 0.06, D / 2 + 0.11);
    for (const x of [-0.16, -0.04]) for (const z of [0.085, 0.135]) b.box(C.woodDark, 0.01, 0.06, 0.01, x, 0, D / 2 + z);
    b.hcyl(C.cream, 0.008, 0.06, -0.12, 0.078, D / 2 + 0.11, 0.3, 6);
    b.box(C.mud, 0.035, 0.006, 0.045, -0.05, 0.07, D / 2 + 0.11, 0.2);
    b.box(C.woodDark, 0.05, 0.035, 0.04, -0.1, 0, D / 2 + 0.18);
    b.pop();
    // scroll shelf
    b.push(0.33, 0, 0.0, -HP);
    b.box(C.woodDark, 0.2, 0.2, 0.06, 0, 0, 0);
    for (let j = 0; j < 3; j++) {
      b.box(C.black, 0.18, 0.05, 0.008, 0, 0.015 + j * 0.062, 0.028);
      for (let i = 0; i < 6; i++) b.hcyl(i % 3 ? C.cream : C.canvas, 0.011, 0.05, -0.075 + i * 0.03, 0.03 + j * 0.062 + (i % 2) * 0.012, 0.012, HP, 6);
    }
    b.box(C.wood, 0.22, 0.012, 0.08, 0, 0.2, 0);
    b.pop();
    // clay tablets, jars, palm
    for (let i = 0; i < 5; i++) b.box(i % 2 ? C.mud : C.adobeDark, 0.07, 0.012, 0.05, 0.3, i * 0.012, 0.3, i * 0.25);
    b.box(C.mud, 0.06, 0.07, 0.012, 0.22, 0, 0.36, { ry: 0.3, rx: -0.3 });
    amphora(b, 0.36, 0.2, 1.1, C.tile);
    amphora(b, 0.4, 0.38, 0.8, C.mud);
    b.push(0.31, 0, -0.33);
    b.beam(C.log, 0.03, [0, 0, 0], [0.02, 0.34, 0.01], { round: true });
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * TAU;
      b.beam(C.leaf, 0.022, [0.02, 0.34, 0.01], [0.02 + Math.cos(an) * 0.09, 0.31, 0.01 + Math.sin(an) * 0.09]);
      b.beam(C.leafDark, 0.016, [0.02 + Math.cos(an) * 0.08, 0.315, 0.01 + Math.sin(an) * 0.08], [0.02 + Math.cos(an) * 0.11, 0.24, 0.01 + Math.sin(an) * 0.11]);
    }
    b.pop();
  },

  university(b) {
    plot(b, C.paved);
    b.box(C.grass, 0.3, 0.006, 0.2, -0.3, 0, 0.34);
    b.box(C.grass, 0.3, 0.006, 0.2, 0.3, 0, 0.34);
    // wings
    b.push(0, 0, -0.14);
    house(b, { w: 0.84, d: 0.36, h: 0.3, rh: 0.13, wall: C.plaster, roof: C.tile, over: 0.02, t: 0.02 });
    b.box(C.stoneLight, 0.85, 0.035, 0.37, 0, 0, 0);
    b.box(C.stoneLight, 0.85, 0.014, 0.37, 0, 0.29, 0);
    for (const s of [-1, 1]) {
      facade(b, 0, 0.181, 3, 1, 0.26, 0.19, 0, 0.045, 0.075, s * 0.28, 0);
      facade(b, 2, 0.181, 3, 2, 0.26, 0.07, 0.12, 0.045, 0.075, s * 0.28, 0);
      facade(b, s > 0 ? 1 : 3, 0.421, 3, 2, 0.3, 0.07, 0.12, 0.045, 0.075);
      // arcade
      for (let i = 0; i < 4; i++) column(b, s * (0.155 + i * 0.085), 0, 0.26, 0.15, 0.014, C.stoneLight);
      b.box(C.stoneLight, 0.29, 0.02, 0.03, s * 0.28, 0.15, 0.26);
      b.wedge(C.tileDark, 0.3, 0.03, 0.1, s * 0.28, 0.165, 0.23);
      b.box(C.black, 0.24, 0.12, 0.006, s * 0.28, 0.02, 0.182);
    }
    b.pop();
    // central block with pediment
    b.box(C.plaster, 0.3, 0.38, 0.46, 0, 0, -0.1);
    b.box(C.stoneLight, 0.31, 0.035, 0.47, 0, 0, -0.1);
    b.box(C.stoneLight, 0.32, 0.02, 0.48, 0, 0.38, -0.1);
    b.gable(C.plaster, 0.3, 0.08, 0.3, 0, 0.4, 0.105 - 0.15, { ry: HP });
    b.gable(C.stoneLight, 0.03, 0.09, 0.33, 0, 0.4, 0.125, { ry: HP });
    b.cyl(C.gold, 0.028, 0.028, 0.01, 0, 0.435, 0.142, 10, { rx: HP, k: 'metal' });
    b.box(C.woodDark, 0.09, 0.15, 0.012, 0, 0, 0.132);
    b.cyl(C.woodDark, 0.045, 0.045, 0.012, 0, 0.15, 0.126, 10, { rx: HP });
    b.win(0.04, 0.09, -0.09, 0.2, 0.131);
    b.win(0.04, 0.09, 0.09, 0.2, 0.131);
    b.win(0.05, 0.09, 0, 0.24, 0.131);
    for (const x of [-0.14, 0.14]) b.box(C.stoneLight, 0.025, 0.38, 0.02, x, 0, 0.135);
    b.box(C.stoneLight, 0.2, 0.014, 0.08, 0, 0, 0.17);
    b.box(C.stoneLight, 0.16, 0.014, 0.05, 0, 0.014, 0.155);
    // drum + dome + lantern
    b.cyl(C.plaster, 0.125, 0.125, 0.12, 0, 0.4, -0.14, 12);
    b.cyl(C.stoneLight, 0.135, 0.135, 0.016, 0, 0.51, -0.14, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      b.box(C.glassDark, 0.03, 0.05, 0.012, Math.sin(a) * 0.125, 0.44, -0.14 + Math.cos(a) * 0.125, { ry: a, k: 'window' });
    }
    b.dome(C.tile, 0.125, 0, 0.526, -0.14, { ws: 12, hs: 6, s: [1, 1.1, 1] });
    for (let i = 0; i < 8; i++) b.torus(C.plaster, 0.127, 0.006, 0, 0.526, -0.14, { ry: (i / 8) * Math.PI, arc: Math.PI, s: [1, 1.1, 1], ts: 4, rs: 10 });
    b.cyl(C.plaster, 0.024, 0.026, 0.05, 0, 0.66, -0.14, 8);
    b.cone(C.tileDark, 0.032, 0.04, 0, 0.71, -0.14, 8);
    b.sph(C.gold, 0.011, 0, 0.755, -0.14, { ws: 6, hs: 4, k: 'metal' });
    tree(b, -0.38, 0.36, 0.75, 'cypress');
    tree(b, 0.38, 0.36, 0.75, 'cypress');
    tree(b, -0.22, 0.38, 0.6, 'cypress');
    tree(b, 0.22, 0.38, 0.6, 'cypress');
  },

  theater(b) {
    plot(b, C.paved);
    const cz = -0.1;
    b.cyl(C.stoneLight, 0.345, 0.35, 0.03, 0, 0, cz, 20);
    b.cyl(C.plaster, 0.33, 0.33, 0.36, 0, 0, cz, 20);
    b.cyl(C.stoneLight, 0.345, 0.335, 0.028, 0, 0.36, cz, 20);
    b.cyl(C.redDark, 0.34, 0.34, 0.012, 0, 0.19, cz, 20);
    b.cone(C.red, 0.35, 0.15, 0, 0.388, cz, 20);
    b.cyl(C.plaster, 0.05, 0.055, 0.05, 0, 0.5, cz, 10);
    b.dome(C.gold, 0.052, 0, 0.55, cz, { ws: 10, hs: 4, k: 'metal' });
    b.beam(C.gold, 0.008, [0, 0.6, cz], [0, 0.66, cz], { k: 'metal' });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + TAU / 28;
      const sx = Math.sin(a), cs = Math.cos(a);
      if (cs > 0.75) continue;
      b.box(C.glassDark, 0.05, 0.08, 0.012, sx * 0.33, 0.24, cz + cs * 0.33, { ry: a, k: 'window' });
      b.box(C.glassDark, 0.05, 0.07, 0.012, sx * 0.33, 0.07, cz + cs * 0.33, { ry: a, k: 'window' });
      const a2 = a + TAU / 28;
      b.box(C.stoneLight, 0.022, 0.36, 0.016, Math.sin(a2) * 0.335, 0, cz + Math.cos(a2) * 0.335, a2);
    }
    // grand facade
    b.box(C.marble, 0.4, 0.42, 0.14, 0, 0, 0.25, { k: 'smooth' });
    b.box(C.marbleDark, 0.44, 0.03, 0.2, 0, 0.3, 0.28, { k: 'smooth' });
    b.gable(C.marble, 0.14, 0.1, 0.44, 0, 0.42, 0.25, { ry: HP, k: 'smooth' });
    b.gable(C.red, 0.01, 0.07, 0.32, 0, 0.43, 0.321, HP);
    b.sph(C.gold, 0.022, 0, 0.455, 0.326, { ws: 7, hs: 5, k: 'metal', s: [1, 1, 0.5] });
    b.cone(C.gold, 0.016, 0.04, 0, 0.52, 0.25, 6, { k: 'metal' });
    for (const x of [-0.18, -0.065, 0.065, 0.18]) column(b, x, 0.03, 0.36, 0.27, 0.022, C.marble, 'smooth');
    for (const x of [-0.12, 0, 0.12]) {
      b.box(C.redDark, 0.07, 0.15, 0.012, x, 0.03, 0.322);
      b.cyl(C.redDark, 0.035, 0.035, 0.012, x, 0.18, 0.322, 10, { rx: HP });
      b.win(0.05, 0.05, x, 0.34, 0.321);
    }
    for (const x of [-0.185, 0.185]) b.box(C.red, 0.045, 0.2, 0.008, x, 0.08, 0.324);
    b.box(C.marbleDark, 0.48, 0.03, 0.2, 0, 0, 0.32, { k: 'smooth' });
    b.box(C.marbleDark, 0.4, 0.015, 0.04, 0, 0, 0.435, { k: 'smooth' });
    b.box(C.red, 0.1, 0.004, 0.1, 0, 0.03, 0.37);
    flag(b, -0.2, 0.42, 0.25, 0.14, C.red, 0.07, 0.007);
    flag(b, 0.2, 0.42, 0.25, 0.14, C.red, 0.07, 0.007);
    lamp(b, -0.32, 0.4, 0.14);
    lamp(b, 0.32, 0.4, 0.14);
  },

  hospital(b) {
    plot(b, C.paved);
    b.box(C.asphalt, 0.92, 0.004, 0.2, 0, 0, 0.36);
    for (let i = 0; i < 5; i++) b.box(C.white, 0.05, 0.005, 0.008, -0.38 + i * 0.1, 0, 0.36);
    // main block
    const mx = -0.12, mz = -0.14, W = 0.6, D = 0.38, H = 0.52;
    b.box(C.white, W, H, D, mx, 0, mz, { k: 'smooth' });
    b.box(C.concrete, W + 0.01, 0.03, D + 0.01, mx, 0, mz, { k: 'smooth' });
    b.box(C.offwhite, W + 0.02, 0.025, D + 0.02, mx, H, mz, { k: 'smooth' });
    b.box(C.glassBlue, W + 0.004, 0.012, D + 0.004, mx, 0.135, mz, { k: 'glossy' });
    for (const s of [-1, 1]) facade(b, 0, D / 2 + 0.001, 2, 3, 0.22, 0.17, 0.115, 0.075, 0.07, mx + s * 0.18, mz);
    facade(b, 2, D / 2 + 0.001, 5, 3, 0.55, 0.17, 0.115, 0.075, 0.07, mx, mz);
    facade(b, 3, W / 2 + 0.001, 3, 3, 0.34, 0.17, 0.115, 0.075, 0.07, mx, mz);
    facade(b, 1, W / 2 + 0.001, 3, 1, 0.34, 0.4, 0, 0.075, 0.07, mx, mz);
    // red cross on facade
    b.box(C.white, 0.12, 0.34, 0.01, mx, 0.16, mz + D / 2 + 0.002, { k: 'smooth' });
    b.box(C.red, 0.03, 0.1, 0.012, mx, 0.36, mz + D / 2 + 0.005, { k: 'smooth' });
    b.box(C.red, 0.1, 0.03, 0.012, mx, 0.395, mz + D / 2 + 0.005, { k: 'smooth' });
    b.win(0.06, 0.07, mx, 0.2, mz + D / 2 + 0.004);
    // entrance
    b.box(C.offwhite, 0.26, 0.13, 0.12, mx, 0, mz + D / 2 + 0.06, { k: 'smooth' });
    b.win(0.16, 0.09, mx, 0.01, mz + D / 2 + 0.121);
    b.box(C.red, 0.3, 0.016, 0.17, mx, 0.13, mz + D / 2 + 0.075, { k: 'smooth' });
    // side wing
    const wx = 0.3, wz = -0.12, WW = 0.26, WD = 0.44, WH = 0.28;
    b.box(C.white, WW, WH, WD, wx, 0, wz, { k: 'smooth' });
    b.box(C.offwhite, WW + 0.02, 0.02, WD + 0.02, wx, WH, wz, { k: 'smooth' });
    facade(b, 0, WD / 2 + 0.001, 2, 2, 0.22, 0.06, 0.11, 0.07, 0.06, wx, wz);
    facade(b, 1, WW / 2 + 0.001, 4, 2, 0.4, 0.06, 0.11, 0.07, 0.06, wx, wz);
    facade(b, 2, WD / 2 + 0.001, 2, 2, 0.22, 0.06, 0.11, 0.07, 0.06, wx, wz);
    b.box(C.red, 0.03, 0.004, 0.11, wx, WH + 0.02, wz + 0.1, { k: 'smooth' });
    b.box(C.red, 0.11, 0.004, 0.03, wx, WH + 0.02, wz + 0.1, { k: 'smooth' });
    acUnit(b, wx, WH + 0.02, wz - 0.1, 0.1);
    // helipad
    const hy = H + 0.025;
    b.cyl(C.asphalt, 0.17, 0.17, 0.008, mx, hy, mz, 20);
    b.torus(C.white, 0.145, 0.008, mx, hy + 0.008, mz, { rx: HP, ts: 4, rs: 24, s: [1, 1, 0.3] });
    b.box(C.white, 0.022, 0.004, 0.15, mx - 0.05, hy + 0.008, mz, { k: 'smooth' });
    b.box(C.white, 0.022, 0.004, 0.15, mx + 0.05, hy + 0.008, mz, { k: 'smooth' });
    b.box(C.white, 0.1, 0.004, 0.022, mx, hy + 0.008, mz, { k: 'smooth' });
    b.box(C.concrete, 0.07, 0.06, 0.07, mx - 0.24, hy, mz - 0.13, { k: 'smooth' });
    b.sph(0xff4030, 0.008, mx + 0.27, hy + 0.012, mz + 0.16, { ws: 5, hs: 4, k: 'glow' });
    b.sph(0xff4030, 0.008, mx - 0.27, hy + 0.012, mz + 0.16, { ws: 5, hs: 4, k: 'glow' });
    // ambulance
    b.push(0.26, 0, 0.33);
    b.box(C.white, 0.11, 0.07, 0.075, -0.02, 0.018, 0, { k: 'smooth' });
    b.box(C.white, 0.05, 0.05, 0.075, 0.06, 0.018, 0, { k: 'smooth' });
    b.box(C.glassDark, 0.03, 0.025, 0.077, 0.066, 0.04, 0, { k: 'glossy' });
    b.box(C.red, 0.11, 0.012, 0.077, -0.02, 0.045, 0, { k: 'smooth' });
    b.box(C.blue, 0.02, 0.01, 0.04, 0.02, 0.088, 0, { k: 'led' });
    for (const x of [-0.05, 0.055]) b.hcyl(C.black, 0.018, 0.08, x, 0.018, 0, HP, 8);
    b.pop();
    tree(b, -0.4, 0.22, 0.6);
    b.box(C.green, 0.1, 0.03, 0.03, -0.32, 0, 0.14);
    b.box(C.green, 0.1, 0.03, 0.03, 0.08, 0, 0.14);
  },

  park(b) {
    plot(b, C.grass);
    b.box(C.sand, 0.09, 0.004, 0.92, -0.16, 0, 0);
    b.box(C.sand, 0.6, 0.004, 0.09, 0.14, 0, 0.2);
    b.cyl(C.sand, 0.09, 0.09, 0.005, -0.16, 0, 0.2, 12);
    // pond
    b.push(0.16, 0, -0.14);
    b.cyl(C.water, 0.15, 0.15, 0.008, 0, 0, 0, 16, { k: 'glossy', s: [1.2, 1, 0.9] });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      b.rock(i % 3 ? C.stone : C.stoneLight, 0.024, Math.cos(a) * 0.185, 0, Math.sin(a) * 0.14, [1, 0.6, 1], a);
    }
    b.cyl(C.leaf, 0.022, 0.022, 0.002, 0.05, 0.008, 0.03, 7);
    b.cyl(C.leaf, 0.018, 0.018, 0.002, -0.06, 0.008, -0.04, 7);
    b.sph(0xf0a0c0, 0.008, -0.06, 0.014, -0.04, { ws: 5, hs: 4 });
    b.pop();
    tree(b, -0.34, -0.3, 1.2);
    tree(b, 0.34, 0.36, 1.0);
    tree(b, -0.34, 0.36, 0.95, 'pine');
    tree(b, 0.38, -0.38, 0.8);
    tree(b, -0.36, 0.02, 0.7);
    bench(b, -0.07, -0.02, HP);
    bench(b, 0.1, 0.29, Math.PI);
    lamp(b, -0.08, 0.28, 0.17);
    lamp(b, -0.24, -0.38, 0.17);
    // flower beds
    const cols = [C.red, C.yellow, 0xf0f0f0, C.purple, 0xf07aa0];
    for (const [fx, fz] of [[-0.02, -0.38], [0.36, 0.08]]) {
      b.cyl(C.soil, 0.06, 0.065, 0.012, fx, 0, fz, 10);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9, rr = i === 0 ? 0 : 0.036;
        b.sph(cols[i % 5], 0.012, fx + Math.cos(a) * rr, 0.02, fz + Math.sin(a) * rr, { ws: 5, hs: 4 });
      }
    }
    bush(b, 0.02, 0.38, 0.9, 0, C.leaf);
    bush(b, 0.3, 0.1, 0.7);
    // small fountain at the plaza
    b.cyl(C.stoneLight, 0.04, 0.045, 0.02, -0.16, 0.004, 0.2, 10);
    b.cyl(C.water, 0.032, 0.032, 0.004, -0.16, 0.022, 0.2, 10, { k: 'glossy' });
    b.cyl(C.stoneLight, 0.008, 0.01, 0.045, -0.16, 0.02, 0.2, 6);
    b.sph(C.stoneLight, 0.012, -0.16, 0.07, 0.2, { ws: 6, hs: 4 });
  },

  lab(b) {
    plot(b, C.paved);
    b.box(C.grass, 0.3, 0.005, 0.16, -0.26, 0, 0.36);
    const mx = -0.14, mz = -0.1, W = 0.52, D = 0.42;
    b.box(C.white, W, 0.22, D, mx, 0, mz, { k: 'smooth' });
    b.box(C.concrete, W + 0.01, 0.025, D + 0.01, mx, 0, mz, { k: 'smooth' });
    b.box(C.blue, W + 0.006, 0.014, D + 0.006, mx, 0.2, mz, { k: 'smooth' });
    facade(b, 0, D / 2 + 0.001, 5, 1, 0.5, 0.07, 0, 0.075, 0.08, mx, mz);
    facade(b, 3, W / 2 + 0.001, 4, 1, 0.4, 0.07, 0, 0.075, 0.08, mx, mz);
    facade(b, 2, D / 2 + 0.001, 5, 1, 0.5, 0.07, 0, 0.075, 0.08, mx, mz);
    // glass upper storey
    b.box(C.concreteDark, 0.3, 0.16, 0.22, mx, 0.22, mz, { k: 'smooth' });
    b.box(C.glass, W - 0.06, 0.17, D - 0.06, mx, 0.22, mz, { k: 'glass' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(C.white, 0.016, 0.17, 0.016, mx + sx * (W / 2 - 0.03), 0.22, mz + sz * (D / 2 - 0.03), { k: 'smooth' });
    for (let i = 1; i < 4; i++) for (const sz of [-1, 1]) b.box(C.white, 0.008, 0.17, 0.008, mx - (W / 2 - 0.03) + i * (W - 0.06) / 4, 0.22, mz + sz * (D / 2 - 0.03), { k: 'smooth' });
    for (let i = 1; i < 3; i++) for (const sx of [-1, 1]) b.box(C.white, 0.008, 0.17, 0.008, mx + sx * (W / 2 - 0.03), 0.22, mz - (D / 2 - 0.03) + i * (D - 0.06) / 3, { k: 'smooth' });
    b.box(C.white, W - 0.02, 0.02, D - 0.02, mx, 0.39, mz, { k: 'smooth' });
    acUnit(b, mx + 0.1, 0.41, mz + 0.06, 0.09);
    b.box(C.steel, 0.12, 0.03, 0.05, mx - 0.02, 0.41, mz + 0.1, { k: 'metal' });
    // entrance
    b.box(C.glassBlue, 0.1, 0.12, 0.014, mx + 0.0, 0.0, mz + D / 2 + 0.006, { k: 'glossy' });
    b.box(C.blue, 0.16, 0.012, 0.07, mx, 0.13, mz + D / 2 + 0.035, { k: 'smooth' });
    // dome
    const dx = 0.28, dz = 0.18;
    b.cyl(C.white, 0.15, 0.15, 0.2, dx, 0, dz, 16, { k: 'smooth' });
    b.cyl(C.blue, 0.153, 0.153, 0.014, dx, 0.17, dz, 16, { k: 'smooth' });
    b.dome(C.white, 0.15, dx, 0.2, dz, { ws: 10, hs: 4, flat: true, k: 'smooth' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI - HP + 0.3;
      b.box(C.glassDark, 0.04, 0.06, 0.012, dx + Math.sin(a) * 0.15, 0.07, dz + Math.cos(a) * 0.15, { ry: a, k: 'window' });
    }
    b.cyl(C.steel, 0.02, 0.02, 0.02, dx, 0.345, dz, 8, { k: 'metal' });
    // antenna mast with dish
    const ax = mx - 0.17, az = mz - 0.13;
    b.box(C.concrete, 0.06, 0.03, 0.06, ax, 0.41, az, { k: 'smooth' });
    b.beam(C.steel, 0.012, [ax, 0.44, az], [ax, 0.82, az], { k: 'metal' });
    for (const [y, w] of [[0.56, 0.07], [0.66, 0.05], [0.75, 0.035]]) b.beam(C.steel, 0.006, [ax - w, y, az], [ax + w, y, az], { k: 'metal' });
    b.sph(0xff4030, 0.01, ax, 0.825, az, { ws: 6, hs: 4, k: 'glow' });
    b.lathe(C.white, [[0, 0], [0.03, 0.006], [0.055, 0.025], [0.05, 0.027], [0.03, 0.012], [0, 0.008]], mx + 0.16, 0.47, mz - 0.1, 12, { rx: 0.9, ry: 0.6, k: 'smooth' });
    b.beam(C.steel, 0.008, [mx + 0.16, 0.41, mz - 0.1], [mx + 0.16, 0.48, mz - 0.1], { k: 'metal' });
    // gas tanks
    for (const z of [-0.36, -0.27]) {
      b.hcyl(C.white, 0.035, 0.14, 0.3, 0.05, z, 0, 10, { k: 'smooth' });
      b.sph(C.white, 0.035, 0.23, 0.05, z, { ws: 8, hs: 6, k: 'smooth' });
      b.sph(C.white, 0.035, 0.37, 0.05, z, { ws: 8, hs: 6, k: 'smooth' });
      b.box(C.steelDark, 0.02, 0.02, 0.05, 0.26, 0, z);
      b.box(C.steelDark, 0.02, 0.02, 0.05, 0.34, 0, z);
    }
    b.beam(C.steel, 0.01, [0.3, 0.085, -0.36], [0.3, 0.085, -0.1], { round: true, k: 'metal' });
    b.beam(C.steel, 0.01, [0.3, 0.085, -0.1], [0.12, 0.085, -0.1], { round: true, k: 'metal' });
    tree(b, -0.34, 0.36, 0.7);
    lamp(b, 0.02, 0.38, 0.15);
  },

  datacenter(b) {
    plot(b, C.asphalt);
    const W = 0.78, D = 0.58, H = 0.36, cz = -0.06;
    b.push(0, 0, cz);
    b.box(C.graphite, W, H, D, 0, 0, 0, { k: 'smooth' });
    b.box(C.concreteDark, W + 0.02, 0.03, D + 0.02, 0, 0, 0);
    b.box(C.iron, W + 0.02, 0.02, D + 0.02, 0, H, 0, { k: 'smooth' });
    // ribs
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.box(C.steelDark, 0.016, H - 0.03, 0.012, -W / 2 + 0.02 + i * (W - 0.04) / 6, 0.03, s * (D / 2 + 0.004), { k: 'smooth' });
    for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) b.box(C.steelDark, 0.012, H - 0.03, 0.016, s * (W / 2 + 0.004), 0.03, -D / 2 + 0.02 + i * (D - 0.04) / 4, { k: 'smooth' });
    // LED strips
    for (const y of [0.1, 0.2, 0.3]) {
      for (const s of [-1, 1]) {
        b.box(0, W - 0.02, 0.012, 0.006, 0, y, s * (D / 2 + 0.011), { k: 'led' });
        b.box(0, 0.006, 0.012, D - 0.02, s * (W / 2 + 0.011), y, 0, { k: 'led' });
      }
    }
    // roof equipment
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) acUnit(b, -0.24 + i * 0.17, H + 0.02, -0.14 + j * 0.2, 0.13);
    b.hcyl(C.steel, 0.014, 0.5, -0.07, H + 0.035, 0.24, 0, 8, { k: 'metal' });
    b.hcyl(C.steel, 0.014, 0.5, -0.07, H + 0.035, -0.25, 0, 8, { k: 'metal' });
    b.box(C.steelDark, 0.1, 0.09, 0.3, 0.3, H + 0.02, 0, { k: 'metal' });
    for (const z of [-0.09, 0, 0.09]) b.box(0, 0.006, 0.05, 0.03, 0.352, H + 0.04, z, { k: 'led' });
    b.beam(C.steel, 0.008, [0.3, H + 0.11, -0.12], [0.3, H + 0.26, -0.12], { k: 'metal' });
    b.sph(0xff4030, 0.008, 0.3, H + 0.265, -0.12, { ws: 5, hs: 4, k: 'glow' });
    // entrance
    b.box(C.concrete, 0.15, 0.15, 0.06, 0.26, 0, D / 2 + 0.03, { k: 'smooth' });
    b.box(C.iron, 0.06, 0.11, 0.008, 0.26, 0, D / 2 + 0.062, { k: 'smooth' });
    b.box(0, 0.008, 0.11, 0.006, 0.3, 0.0, D / 2 + 0.063, { k: 'led' });
    b.box(0, 0.08, 0.008, 0.006, 0.26, 0.125, D / 2 + 0.063, { k: 'led' });
    b.pop();
    // generators + fence
    for (const x of [-0.3, -0.14]) {
      b.box(C.pineDark, 0.13, 0.08, 0.08, x, 0.01, 0.34, { k: 'smooth' });
      b.box(C.concreteDark, 0.15, 0.012, 0.1, x, 0, 0.34);
      b.cyl(C.steelDark, 0.01, 0.01, 0.05, x + 0.04, 0.09, 0.34, 6, { k: 'metal' });
      b.box(C.iron, 0.05, 0.04, 0.004, x - 0.02, 0.03, 0.381);
    }
    const F = 0.445;
    for (const [x1, z1, x2, z2] of [[-F, F, 0.1, F], [-F, -F, -F, F], [F, -F, F, F], [-F, -F, F, -F]]) {
      const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.15);
      for (let i = 0; i <= n; i++) b.box(C.steel, 0.008, 0.08, 0.008, x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, { k: 'metal' });
      for (const y of [0.03, 0.055, 0.078]) b.beam(C.steel, 0.003, [x1, y, z1], [x2, y, z2], { k: 'metal' });
    }
    for (const x of [0.14, 0.38]) b.cyl(C.yellow, 0.01, 0.01, 0.04, x, 0, 0.43, 6);
  },

  /* ============================ ECONOMY ============================ */
  market(b) {
    plot(b, C.paved);
    const stall = (x, z, ry, c1, c2, goods) => {
      b.push(x, 0, z, ry);
      b.box(C.wood, 0.27, 0.07, 0.1, 0, 0, 0.02);
      b.box(C.woodLight, 0.29, 0.01, 0.12, 0, 0.07, 0.02);
      for (const px of [-0.135, 0.135]) {
        b.box(C.woodDark, 0.014, 0.25, 0.014, px, 0, -0.08);
        b.box(C.woodDark, 0.014, 0.18, 0.014, px, 0, 0.11);
      }
      const a = Math.atan2(0.075, 0.2);
      b.push(0, 0.222, 0.02, 0, a);
      for (let i = 0; i < 6; i++) b.box(i % 2 ? c2 : c1, 0.05, 0.01, 0.24, -0.125 + i * 0.05, 0, 0, { c: true });
      b.pop();
      for (let i = 0; i < 6; i++) b.box(i % 2 ? c2 : c1, 0.05, 0.03, 0.006, -0.125 + i * 0.05, 0.152, 0.132);
      goods.forEach((g, i) => {
        const gx = -0.1 + i * 0.066;
        if (i % 2) b.box(C.woodDark, 0.05, 0.016, 0.06, gx, 0.08, 0.02);
        b.sph(g, 0.02, gx, 0.098, 0.02, { ws: 6, hs: 4, s: [1.1, 0.7, 1.2] });
      });
      b.box(C.woodDark, 0.25, 0.1, 0.012, 0, 0.07, -0.084);
      b.pop();
    };
    stall(-0.24, -0.27, 0, C.red, C.cream, [C.red, C.orange, C.green, C.yellow]);
    stall(0.22, -0.27, 0, C.blue, C.cream, [C.fish, C.purple, C.canvas, C.leafLight]);
    stall(-0.3, 0.16, HP, C.green, C.yellow, [C.tile, C.wheat, C.berry, C.cream]);
    // well in the middle
    b.cyl(C.stone, 0.055, 0.06, 0.055, 0.03, 0, 0.06, 10);
    b.cyl(C.waterDeep, 0.042, 0.042, 0.004, 0.03, 0.053, 0.06, 10, { k: 'glossy' });
    b.beam(C.wood, 0.01, [-0.025, 0, 0.06], [-0.025, 0.15, 0.06]);
    b.beam(C.wood, 0.01, [0.085, 0, 0.06], [0.085, 0.15, 0.06]);
    b.hcyl(C.woodDark, 0.01, 0.12, 0.03, 0.12, 0.06, 0, 6);
    b.gable(C.tile, 0.16, 0.045, 0.11, 0.03, 0.145, 0.06);
    // amphorae, crates, sacks
    amphora(b, 0.3, 0.2, 1.2, C.tile);
    amphora(b, 0.37, 0.24, 1.0, C.mud);
    amphora(b, 0.32, 0.28, 0.9, C.tileDark);
    crate(b, 0.24, 0, 0.38, 0.07, 0.2);
    crate(b, 0.32, 0, 0.39, 0.06, -0.2);
    crate(b, 0.27, 0.07, 0.385, 0.05, 0.5);
    b.sph(C.orange, 0.022, 0.27, 0.125, 0.385, { ws: 6, hs: 4, s: [1, 0.6, 1] });
    sack(b, 0.02, 0.38);
    sack(b, 0.08, 0.36, 0.9);
    sack(b, -0.04, 0.34, 0.85);
    barrel(b, 0.4, 0.06);
    barrel(b, 0.0, -0.4, 0.9);
    // cart
    b.push(-0.06, 0, 0.26, 0.5);
    b.box(C.wood, 0.11, 0.03, 0.07, 0, 0.03, 0);
    b.hcyl(C.woodDark, 0.03, 0.085, 0, 0.03, 0, HP, 10);
    b.beam(C.woodDark, 0.007, [0.05, 0.04, 0.02], [0.13, 0.02, 0.02]);
    b.sph(C.green, 0.03, 0, 0.065, 0, { ws: 6, hs: 4, s: [1.4, 0.6, 0.9] });
    b.pop();
  },

  smithy(b) {
    plot(b, C.dirtDark);
    b.box(C.pavedDark, 0.7, 0.004, 0.5, -0.06, 0, -0.14);
    b.push(-0.06, 0, -0.14);
    const W = 0.64, D = 0.44, H = 0.25;
    b.box(C.stone, W, H, 0.06, 0, 0, -D / 2 + 0.03);
    b.box(C.stone, 0.06, H, D - 0.1, -W / 2 + 0.03, 0, -0.05);
    b.box(C.stone, 0.06, H, D - 0.1, W / 2 - 0.03, 0, -0.05);
    b.box(C.stoneDark, W + 0.01, 0.04, 0.07, 0, 0, -D / 2 + 0.03);
    b.box(C.black, W - 0.1, 0.004, D - 0.08, 0, 0.004, 0);
    for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) {
      b.box(C.timber, 0.035, H, 0.035, x, 0, D / 2 - 0.02);
      b.beam(C.timber, 0.02, [x, 0.17, D / 2 - 0.02], [x - Math.sign(x) * 0.07, H - 0.01, D / 2 - 0.02]);
    }
    b.box(C.timber, W, 0.03, 0.035, 0, H - 0.03, D / 2 - 0.02);
    for (const s of [-1, 1]) b.gable(C.stone, 0.06, 0.15, D, s * (W / 2 - 0.03), H, 0);
    b.roof(C.slate, W, D, 0.15, 0, H, 0, { over: 0.03, t: 0.022 });
    // forge
    b.box(C.stoneDark, 0.2, 0.11, 0.15, -0.14, 0, -0.1);
    b.box(0xff7a20, 0.15, 0.015, 0.1, -0.14, 0.108, -0.1, { k: 'glow' });
    b.box(0xff9a30, 0.1, 0.04, 0.012, -0.14, 0.04, -0.022, { k: 'glow' });
    b.taper(C.stoneDark, 0.1, 0.2, 0.1, -0.14, 0.19, -0.12);
    b.box(C.hideDark, 0.07, 0.05, 0.1, 0.02, 0.05, -0.1);
    b.box(C.woodDark, 0.08, 0.008, 0.06, 0.02, 0.1, -0.1, { rz: 0.2 });
    // tool wall
    b.box(C.wood, 0.012, 0.012, 0.2, W / 2 - 0.066, 0.17, -0.05);
    for (let i = 0; i < 4; i++) {
      b.box(C.woodLight, 0.008, 0.07, 0.008, W / 2 - 0.07, 0.1, -0.12 + i * 0.045);
      b.box(C.iron, 0.012, 0.02, 0.026, W / 2 - 0.07, 0.085, -0.12 + i * 0.045, { k: 'metal' });
    }
    chimney(b, C.stoneDark, 0.12, 0.6, -0.14, 0, -0.15, true);
    b.pop();
    // anvil on stump
    b.push(0.04, 0, 0.26, 0.3);
    b.cyl(C.log, 0.045, 0.05, 0.06, 0, 0, 0, 8);
    b.box(C.iron, 0.05, 0.016, 0.035, 0, 0.06, 0, { k: 'metal' });
    b.box(C.iron, 0.028, 0.022, 0.024, 0, 0.076, 0, { k: 'metal' });
    b.box(C.steelDark, 0.085, 0.02, 0.04, 0, 0.098, 0, { k: 'metal' });
    b.cone(C.steelDark, 0.018, 0.05, 0.042, 0.108, 0, 6, { rz: -HP, k: 'metal' });
    b.box(0xff8a30, 0.06, 0.006, 0.012, -0.01, 0.118, 0, { k: 'glow', ry: 0.4 });
    b.beam(C.woodLight, 0.008, [-0.02, 0.12, 0.03], [-0.05, 0.15, 0.09]);
    b.box(C.iron, 0.024, 0.02, 0.02, -0.02, 0.11, 0.03, { k: 'metal' });
    b.pop();
    // quench trough, grindstone, coal, props
    b.box(C.woodDark, 0.14, 0.05, 0.07, -0.22, 0, 0.26);
    b.box(C.waterDeep, 0.12, 0.004, 0.05, -0.22, 0.048, 0.26, { k: 'glossy' });
    b.push(0.28, 0, 0.26);
    b.cyl(C.stoneLight, 0.045, 0.045, 0.02, 0, 0.065, 0, 12, { rx: HP, c: true });
    b.beam(C.wood, 0.012, [-0.05, 0, 0.025], [0, 0.07, 0.025]);
    b.beam(C.wood, 0.012, [0.05, 0, 0.025], [0, 0.07, 0.025]);
    b.beam(C.wood, 0.012, [-0.05, 0, -0.025], [0, 0.07, -0.025]);
    b.beam(C.wood, 0.012, [0.05, 0, -0.025], [0, 0.07, -0.025]);
    b.pop();
    b.rock(C.coal, 0.07, 0.36, 0, 0.0, [0.9, 0.7, 1]);
    barrel(b, -0.38, 0.2);
    b.box(C.steel, 0.1, 0.008, 0.012, 0.18, 0.0, 0.4, { k: 'metal', ry: 0.4 });
    b.box(C.steel, 0.1, 0.008, 0.012, 0.2, 0.008, 0.4, { k: 'metal', ry: -0.3 });
    for (let i = 0; i < 3; i++) b.torus(C.iron, 0.014, 0.004, -0.36 + i * 0.01, 0.008 + i * 0.006, 0.36, { rx: HP, ts: 4, rs: 8, arc: 4.6, k: 'metal' });
    // shield + sword rack
    b.beam(C.wood, 0.01, [-0.14, 0, 0.4], [-0.14, 0.1, 0.4]);
    b.beam(C.wood, 0.01, [-0.02, 0, 0.4], [-0.02, 0.1, 0.4]);
    b.beam(C.wood, 0.01, [-0.15, 0.09, 0.4], [-0.01, 0.09, 0.4]);
    for (const x of [-0.11, -0.08, -0.05]) b.box(C.steel, 0.008, 0.1, 0.004, x, 0.01, 0.41, { k: 'metal', rx: 0.15 });
  },

  bank(b) {
    plot(b, C.paved);
    b.box(C.marbleDark, 0.84, 0.08, 0.74, 0, 0, -0.07, { k: 'smooth' });
    for (let k = 0; k < 3; k++) b.box(C.marble, 0.5, 0.027, 0.05 * (3 - k), 0, k * 0.027, 0.3 + 0.025 * (3 - k), { k: 'smooth' });
    for (const s of [-1, 1]) b.box(C.marbleDark, 0.07, 0.1, 0.15, s * 0.29, 0, 0.375, { k: 'smooth' });
    const y = 0.08;
    b.box(C.marble, 0.72, 0.36, 0.54, 0, y, -0.12, { k: 'smooth' });
    b.box(C.marbleDark, 0.73, 0.04, 0.55, 0, y, -0.12, { k: 'smooth' });
    for (let i = 0; i < 6; i++) column(b, -0.3 + i * 0.12, y, 0.24, 0.33, 0.026, C.marble, 'smooth');
    b.box(C.marble, 0.74, 0.05, 0.74, 0, y + 0.33, -0.07 + 0.03, { k: 'smooth' });
    b.box(C.gold, 0.4, 0.02, 0.006, 0, y + 0.345, 0.331, { k: 'metal' });
    b.box(C.marbleDark, 0.76, 0.016, 0.76, 0, y + 0.38, -0.04, { k: 'smooth' });
    b.gable(C.marble, 0.2, 0.1, 0.74, 0, y + 0.396, 0.23, { ry: HP, k: 'smooth' });
    b.cyl(C.gold, 0.03, 0.03, 0.008, 0, y + 0.43, 0.331, 12, { rx: HP, k: 'metal' });
    b.box(C.marble, 0.66, 0.05, 0.46, 0, y + 0.396, -0.13, { k: 'smooth' });
    // dome
    b.cyl(C.marble, 0.16, 0.17, 0.07, 0, y + 0.446, -0.13, 16, { k: 'smooth' });
    b.dome(C.gold, 0.155, 0, y + 0.516, -0.13, { ws: 16, hs: 6, s: [1, 0.75, 1], k: 'metal' });
    b.cyl(C.gold, 0.018, 0.022, 0.03, 0, y + 0.63, -0.13, 8, { k: 'metal' });
    b.sph(C.gold, 0.016, 0, y + 0.675, -0.13, { ws: 7, hs: 5, k: 'metal' });
    // door + windows
    b.box(C.bronze, 0.1, 0.2, 0.012, 0, y, 0.152, { k: 'metal' });
    b.box(C.gold, 0.12, 0.014, 0.014, 0, y + 0.2, 0.153, { k: 'metal' });
    for (const x of [-0.24, -0.12, 0.12, 0.24]) b.win(0.05, 0.12, x, y + 0.1, 0.151);
    facade(b, 1, 0.361, 4, 1, 0.48, y + 0.1, 0, 0.05, 0.14, 0, -0.12);
    facade(b, 3, 0.361, 4, 1, 0.48, y + 0.1, 0, 0.05, 0.14, 0, -0.12);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box(C.marbleDark, 0.014, 0.36, 0.03, s * 0.365, y, -0.36 + i * 0.12, { k: 'smooth' });
    for (const s of [-1, 1]) {
      b.sph(C.gold, 0.018, s * 0.29, 0.118, 0.375, { ws: 7, hs: 5, k: 'metal' });
      lamp(b, s * 0.4, 0.4, 0.15);
    }
  },

  factory(b) {
    plot(b, C.dirtDark);
    b.box(C.pavedDark, 0.92, 0.004, 0.2, 0, 0, 0.36);
    const W = 0.84, D = 0.46, H = 0.28, cz = 0.02;
    b.push(0, 0, cz);
    b.box(C.brick, W, H, D, 0, 0, 0);
    b.box(C.brickDark, W + 0.012, 0.04, D + 0.012, 0, 0, 0);
    b.box(C.brickLight, W + 0.012, 0.02, D + 0.012, 0, H - 0.02, 0);
    for (let i = 0; i < 4; i++) {
      const x = -0.315 + i * 0.21;
      b.wedge(C.slate, D, 0.11, 0.21, x, H, 0, { ry: HP });
      b.box(C.glassDark, 0.008, 0.075, D - 0.06, x - 0.105, H + 0.015, 0, { k: 'window' });
      b.box(C.brickDark, 0.006, 0.11, 0.012, x - 0.102, H, D / 2 - 0.006);
    }
    facade(b, 0, D / 2 + 0.001, 6, 1, 0.6, 0.1, 0, 0.055, 0.1, 0.1, 0);
    facade(b, 0, D / 2 + 0.003, 6, 1, 0.6, 0.086, 0, 0.07, 0.012, 0.1, 0, 'matte', C.stoneLight, 0.016);
    facade(b, 1, W / 2 + 0.001, 3, 1, 0.4, 0.1, 0, 0.055, 0.1);
    facade(b, 3, W / 2 + 0.001, 3, 1, 0.4, 0.1, 0, 0.055, 0.1);
    b.box(C.woodDark, 0.13, 0.17, 0.012, -0.31, 0, D / 2 + 0.002);
    b.box(C.stoneLight, 0.15, 0.02, 0.016, -0.31, 0.17, D / 2 + 0.003);
    b.box(C.timber, 0.006, 0.17, 0.014, -0.31, 0, D / 2 + 0.003);
    b.pop();
    // boiler house + chimneys
    b.box(C.brickDark, 0.24, 0.2, 0.2, 0.28, 0, -0.33);
    b.box(C.slateDark, 0.26, 0.02, 0.22, 0.28, 0.2, -0.33);
    b.win(0.05, 0.07, 0.28, 0.08, -0.229);
    for (const [x, z, h] of [[-0.3, -0.34, 1.02], [-0.08, -0.34, 0.94]]) {
      b.box(C.brickDark, 0.11, 0.12, 0.11, x, 0, z);
      b.box(C.brickLight, 0.12, 0.016, 0.12, x, 0.12, z);
      b.cyl(C.brick, 0.028, 0.045, h - 0.136, x, 0.136, z, 10);
      b.cyl(C.brickDark, 0.034, 0.032, 0.03, x, h - 0.04, z, 10);
      b.cyl(C.brickLight, 0.036, 0.037, 0.014, x, 0.56, z, 10);
      b.smokeAt(x, h + 0.02, z);
    }
    b.beam(C.steelDark, 0.03, [0.16, 0.12, -0.33], [-0.04, 0.12, -0.33], { round: true, k: 'metal', seg: 8 });
    // yard
    crate(b, -0.12, 0, 0.33, 0.07, 0.1);
    crate(b, -0.04, 0, 0.35, 0.06, -0.2);
    crate(b, -0.09, 0.07, 0.335, 0.05, 0.4);
    barrel(b, 0.06, 0.32); barrel(b, 0.12, 0.34); barrel(b, 0.09, 0.39);
    b.rock(C.coal, 0.07, 0.36, 0, 0.36, [1, 0.7, 0.9]);
    // wagon
    b.push(-0.32, 0, 0.36);
    b.box(C.wood, 0.14, 0.035, 0.08, 0, 0.03, 0);
    b.box(C.woodLight, 0.12, 0.03, 0.06, 0, 0.065, 0);
    for (const x of [-0.045, 0.045]) b.hcyl(C.iron, 0.025, 0.095, x, 0.025, 0, HP, 10);
    b.pop();
    lamp(b, 0.24, 0.4, 0.15);
  },

  telegraph(b) {
    plot(b, C.grass);
    b.box(C.paved, 0.14, 0.004, 0.3, -0.12, 0, 0.3);
    b.push(-0.1, 0, -0.1);
    house(b, { w: 0.46, d: 0.36, h: 0.24, rh: 0.14, wall: C.brick, roof: C.slate, over: 0.03 });
    b.box(C.stone, 0.47, 0.035, 0.37, 0, 0, 0);
    b.box(C.brickLight, 0.47, 0.014, 0.37, 0, 0.226, 0);
    b.box(C.woodDark, 0.07, 0.15, 0.012, -0.02, 0, 0.182);
    b.box(C.slateDark, 0.12, 0.012, 0.06, -0.02, 0.16, 0.2);
    b.box(C.navy, 0.2, 0.035, 0.008, -0.02, 0.18, 0.185);
    b.box(C.gold, 0.16, 0.012, 0.004, -0.02, 0.191, 0.19, { k: 'metal' });
    b.win(0.06, 0.08, -0.15, 0.08, 0.181);
    b.win(0.06, 0.08, 0.13, 0.08, 0.181);
    b.box(C.stoneLight, 0.075, 0.012, 0.016, -0.15, 0.068, 0.183);
    b.box(C.stoneLight, 0.075, 0.012, 0.016, 0.13, 0.068, 0.183);
    facade(b, 1, 0.231, 2, 1, 0.26, 0.08, 0, 0.06, 0.08);
    facade(b, 3, 0.231, 2, 1, 0.26, 0.08, 0, 0.06, 0.08);
    b.win(0.04, 0.05, 0.231, 0.27, 0, HP);
    chimney(b, C.brickDark, 0.05, 0.14, -0.15, 0.3, -0.06);
    b.box(C.stone, 0.12, 0.014, 0.05, -0.02, 0, 0.205);
    // antenna mast on roof
    b.box(C.steelDark, 0.04, 0.02, 0.04, 0.08, 0.38, 0, { k: 'metal' });
    b.beam(C.steelDark, 0.012, [0.08, 0.36, 0], [0.08, 0.8, 0], { k: 'metal' });
    for (const [y, w] of [[0.55, 0.07], [0.65, 0.055], [0.74, 0.04]]) {
      b.beam(C.steelDark, 0.006, [0.08 - w, y, 0], [0.08 + w, y, 0], { k: 'metal' });
      b.beam(C.steelDark, 0.006, [0.08, y, -w * 0.6], [0.08, y, w * 0.6], { k: 'metal' });
    }
    b.sph(C.gold, 0.012, 0.08, 0.805, 0, { ws: 6, hs: 4, k: 'metal' });
    b.beam(C.iron, 0.003, [0.08, 0.7, 0], [-0.22, 0.26, 0.17]);
    b.beam(C.iron, 0.003, [0.08, 0.7, 0], [0.22, 0.26, 0.17]);
    b.beam(C.iron, 0.003, [0.08, 0.7, 0], [0.08, 0.3, -0.17]);
    b.pop();
    // telegraph poles + wires
    const poles = [[0.34, 0.34], [0.34, -0.1], [0.34, -0.42]];
    for (const [x, z] of poles) {
      b.cyl(C.woodDark, 0.01, 0.014, 0.52, x, 0, z, 6);
      for (const y of [0.46, 0.4]) {
        b.box(C.wood, 0.16, 0.012, 0.012, x, y, z);
        for (const dx of [-0.065, -0.025, 0.025, 0.065]) b.cyl(C.white, 0.005, 0.006, 0.016, x + dx, y + 0.012, z, 5, { k: 'smooth' });
      }
    }
    for (let i = 0; i < poles.length - 1; i++) {
      const [x, z1] = poles[i], z2 = poles[i + 1][1], zm = (z1 + z2) / 2;
      for (const y of [0.485, 0.425]) for (const dx of [-0.065, 0.065]) {
        b.beam(C.black, 0.003, [x + dx, y, z1], [x + dx, y - 0.03, zm]);
        b.beam(C.black, 0.003, [x + dx, y - 0.03, zm], [x + dx, y, z2]);
      }
    }
    b.beam(C.black, 0.003, [0.275, 0.425, -0.1], [0.13, 0.3, -0.1]);
    // props
    b.box(C.red, 0.035, 0.05, 0.03, -0.26, 0.05, 0.3);
    b.box(C.iron, 0.01, 0.05, 0.01, -0.26, 0, 0.3);
    bench(b, 0.1, 0.14, 0);
    b.hcyl(C.wood, 0.035, 0.04, 0.12, 0.035, 0.36, 0.4, 10);
    b.hcyl(C.copper, 0.028, 0.03, 0.12, 0.035, 0.36, 0.4, 10, { k: 'metal' });
    tree(b, -0.36, -0.36, 0.9);
    bush(b, -0.38, 0.1, 0.9);
  },

  /* ==================== DEFENSE / INFRASTRUCTURE ==================== */
  barracks(b) {
    plot(b, C.dirt);
    const r = b.rand;
    const P = 0.425, n = 16;
    const stake = (x, z) => {
      const h = 0.14 + r() * 0.03;
      b.cyl(C.log, 0.024, 0.026, h, x, 0, z, 5, { ry: r() * 3 });
      b.cone(C.woodLight, 0.024, 0.04, x, h, z, 5);
    };
    for (let i = 0; i <= n; i++) {
      const t = -P + (2 * P * i) / n;
      stake(t, -P);
      if (Math.abs(t) > 0.1) stake(t, P);
      if (i > 0 && i < n) { stake(-P, t); stake(P, t); }
    }
    for (const s of [-1, 1]) {
      b.beam(C.woodDark, 0.012, [s * P, 0.09, -P + 0.02], [s * P, 0.09, P - 0.02]);
      b.box(C.woodDark, 0.04, 0.26, 0.04, s * 0.11, 0, P);
    }
    b.beam(C.woodDark, 0.012, [-P, 0.09, -P + 0.027], [P, 0.09, -P + 0.027]);
    b.box(C.wood, 0.28, 0.035, 0.04, 0, 0.24, P);
    b.box(C.red, 0.07, 0.07, 0.006, 0, 0.165, P + 0.022);
    // barracks hall
    b.push(-0.1, 0, -0.2);
    house(b, { w: 0.5, d: 0.24, h: 0.15, rh: 0.12, wall: C.wood, roof: C.thatchDark, over: 0.03, t: 0.028 });
    for (let i = 0; i < 9; i++) b.box(C.woodDark, 0.006, 0.15, 0.006, -0.22 + i * 0.055, 0, 0.121);
    b.box(C.timber, 0.07, 0.11, 0.012, 0, 0, 0.122);
    b.box(C.black, 0.05, 0.04, 0.012, -0.15, 0.07, 0.122);
    b.box(C.black, 0.05, 0.04, 0.012, 0.15, 0.07, 0.122);
    b.box(C.red, 0.04, 0.06, 0.006, 0, 0.13, 0.126);
    b.pop();
    // watchtower
    b.push(0.29, 0, -0.27);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.beam(C.woodDark, 0.018, [sx * 0.08, 0, sz * 0.08], [sx * 0.06, 0.3, sz * 0.06]);
      b.beam(C.woodDark, 0.012, [sx * 0.07, 0.3, sz * 0.07], [sx * 0.07, 0.45, sz * 0.07]);
    }
    b.beam(C.wood, 0.01, [-0.075, 0.04, 0.075], [0.065, 0.26, 0.065]);
    b.beam(C.wood, 0.01, [0.075, 0.04, 0.075], [-0.065, 0.26, 0.065]);
    b.beam(C.wood, 0.01, [0.075, 0.04, -0.075], [0.065, 0.26, 0.065]);
    b.box(C.wood, 0.18, 0.016, 0.18, 0, 0.3, 0);
    for (const s of [-1, 1]) {
      b.box(C.woodLight, 0.18, 0.05, 0.01, 0, 0.316, s * 0.085);
      b.box(C.woodLight, 0.01, 0.05, 0.18, s * 0.085, 0.316, 0);
    }
    b.pyr(C.thatchDark, 0.23, 0.1, 0.23, 0, 0.45, 0);
    b.beam(C.woodLight, 0.008, [-0.1, 0, 0.11], [-0.1, 0.3, 0.092]);
    b.beam(C.woodLight, 0.008, [-0.05, 0, 0.11], [-0.05, 0.3, 0.092]);
    for (let i = 1; i < 7; i++) b.beam(C.woodLight, 0.006, [-0.1, i * 0.042, 0.11 - i * 0.0025], [-0.05, i * 0.042, 0.11 - i * 0.0025]);
    b.pop();
    // banner
    b.beam(C.woodDark, 0.012, [0.3, 0, 0.12], [0.3, 0.52, 0.12]);
    b.box(C.red, 0.1, 0.14, 0.006, 0.245, 0.36, 0.12);
    b.box(C.gold, 0.1, 0.014, 0.008, 0.245, 0.43, 0.12, { k: 'metal' });
    b.pyr(C.red, 0.1, -0.03, 0.006, 0.245, 0.36, 0.12);
    b.cone(C.steel, 0.012, 0.04, 0.3, 0.52, 0.12, 5, { k: 'metal' });
    // training dummy
    b.push(-0.26, 0, 0.18, 0.4);
    b.beam(C.woodDark, 0.014, [0, 0, 0], [0, 0.17, 0]);
    b.beam(C.woodDark, 0.012, [-0.07, 0.13, 0], [0.07, 0.13, 0]);
    b.cyl(C.thatch, 0.03, 0.026, 0.08, 0, 0.06, 0, 7);
    b.sph(C.canvas, 0.024, 0, 0.17, 0, { ws: 7, hs: 5 });
    b.cyl(C.wood, 0.03, 0.03, 0.008, 0.07, 0.13, 0.012, 8, { rx: HP, c: true });
    b.pop();
    // archery target
    b.push(-0.05, 0, 0.24, -0.3);
    b.cyl(C.thatch, 0.05, 0.05, 0.016, 0, 0.09, 0, 12, { rx: HP, c: true });
    b.cyl(C.white, 0.036, 0.036, 0.018, 0, 0.09, 0, 12, { rx: HP, c: true });
    b.cyl(C.red, 0.018, 0.018, 0.02, 0, 0.09, 0, 10, { rx: HP, c: true });
    b.beam(C.wood, 0.01, [-0.04, 0, -0.03], [0, 0.1, -0.008]);
    b.beam(C.wood, 0.01, [0.04, 0, -0.03], [0, 0.1, -0.008]);
    b.beam(C.wood, 0.01, [0, 0, 0.02], [0, 0.05, 0]);
    b.pop();
    // weapon rack
    b.push(0.1, 0, 0.02);
    b.beam(C.wood, 0.012, [-0.07, 0, 0], [-0.07, 0.11, 0]);
    b.beam(C.wood, 0.012, [0.07, 0, 0], [0.07, 0.11, 0]);
    b.beam(C.wood, 0.01, [-0.08, 0.1, 0], [0.08, 0.1, 0]);
    for (let i = 0; i < 4; i++) {
      b.beam(C.woodLight, 0.007, [-0.05 + i * 0.033, 0, 0.05], [-0.05 + i * 0.033, 0.23, -0.02]);
      b.cone(C.steel, 0.008, 0.03, -0.05 + i * 0.033, 0.23, -0.02, 4, { rx: -0.3, k: 'metal' });
    }
    b.pop();
    b.cyl(C.wood, 0.035, 0.035, 0.012, 0.22, 0.05, 0.3, 10, { rx: HP - 0.3, c: true });
    b.sph(C.steel, 0.012, 0.22, 0.052, 0.308, { ws: 6, hs: 4, k: 'metal' });
    barrel(b, 0.36, 0.3);
    firePit(b, 0.08, 0.3, 0.6, false);
  },

  castle(b) {
    plot(b, C.grass);
    b.box(C.dirt, 0.74, 0.004, 0.74, 0, 0, 0);
    const R = 0.35, WH = 0.3;
    // curtain walls
    b.box(C.stone, 0.7, WH, 0.07, 0, 0, -R);
    b.box(C.stone, 0.07, WH, 0.7, -R, 0, 0);
    b.box(C.stone, 0.07, WH, 0.7, R, 0, 0);
    b.box(C.stone, 0.24, WH, 0.07, -0.21, 0, R);
    b.box(C.stone, 0.24, WH, 0.07, 0.21, 0, R);
    b.box(C.stoneDark, 0.72, 0.04, 0.09, 0, 0, -R);
    b.box(C.stoneDark, 0.09, 0.04, 0.72, -R, 0, 0);
    b.box(C.stoneDark, 0.09, 0.04, 0.72, R, 0, 0);
    merlonsLine(b, C.stone, -0.22, -R - 0.022, 0.22, -R - 0.022, 6, WH, 0.05, 0.045, 0.026);
    merlonsLine(b, C.stone, -R - 0.022, -0.22, -R - 0.022, 0.22, 6, WH, 0.05, 0.045, 0.026);
    merlonsLine(b, C.stone, R + 0.022, -0.22, R + 0.022, 0.22, 6, WH, 0.05, 0.045, 0.026);
    merlonsLine(b, C.stone, -0.25, R + 0.022, -0.17, R + 0.022, 2, WH, 0.05, 0.045, 0.026);
    merlonsLine(b, C.stone, 0.17, R + 0.022, 0.25, R + 0.022, 2, WH, 0.05, 0.045, 0.026);
    // corner towers
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * R, z = sz * R, back = sz < 0;
      const h = back ? 0.5 : 0.42;
      b.cyl(C.stoneLight, 0.085, 0.095, h, x, 0, z, 10);
      b.cyl(C.stone, 0.1, 0.088, 0.045, x, h - 0.03, z, 10);
      merlonsRing(b, C.stoneLight, x, h + 0.015, z, 0.086, 6, 0.045, 0.04, 0.024);
      if (back) b.cone(C.navy, 0.085, 0.16, x, h + 0.015, z, 10);
      b.box(C.black, 0.014, 0.06, 0.014, x + sx * 0.0, h * 0.55, z + sz * 0.088, 0);
      b.box(C.black, 0.014, 0.06, 0.014, x + sx * 0.088, h * 0.55, z);
    }
    // gatehouse
    b.box(C.stoneLight, 0.2, 0.4, 0.11, 0, 0, R);
    b.box(C.stone, 0.22, 0.03, 0.13, 0, 0.4, R);
    merlonsLine(b, C.stoneLight, -0.085, R + 0.05, 0.085, R + 0.05, 3, 0.43, 0.045, 0.04, 0.026);
    merlonsLine(b, C.stoneLight, -0.085, R - 0.05, 0.085, R - 0.05, 3, 0.43, 0.045, 0.04, 0.026);
    b.box(C.timber, 0.09, 0.13, 0.012, 0, 0, R + 0.056);
    b.cyl(C.timber, 0.045, 0.045, 0.012, 0, 0.13, R + 0.056, 10, { rx: HP, c: true });
    for (const x of [-0.03, 0, 0.03]) b.box(C.iron, 0.005, 0.16, 0.004, x, 0, R + 0.064);
    for (const y of [0.04, 0.09]) b.box(C.iron, 0.09, 0.005, 0.004, 0, y, R + 0.064);
    b.win(0.03, 0.05, 0, 0.27, R + 0.056);
    for (const s of [-1, 1]) b.box(C.red, 0.04, 0.1, 0.006, s * 0.065, 0.24, R + 0.058);
    b.box(C.wood, 0.1, 0.01, 0.07, 0, 0, R + 0.075);
    // keep
    const kz = -0.06;
    b.box(C.stoneLight, 0.3, 0.62, 0.3, 0, 0, kz);
    b.box(C.stone, 0.32, 0.06, 0.32, 0, 0, kz);
    b.box(C.stone, 0.34, 0.05, 0.34, 0, 0.6, kz);
    for (const s of [-1, 1]) {
      merlonsLine(b, C.stoneLight, -0.145, kz + s * 0.157, 0.145, kz + s * 0.157, 4, 0.65, 0.05, 0.045, 0.026);
      merlonsLine(b, C.stoneLight, s * 0.157, kz - 0.1, s * 0.157, kz + 0.1, 2, 0.65, 0.05, 0.045, 0.026);
    }
    b.win(0.035, 0.07, -0.07, 0.42, kz + 0.151);
    b.win(0.035, 0.07, 0.07, 0.42, kz + 0.151);
    b.win(0.035, 0.07, 0, 0.26, kz + 0.151);
    b.win(0.035, 0.07, 0.151, 0.4, kz, HP);
    b.win(0.035, 0.07, -0.151, 0.4, kz, HP);
    b.box(C.timber, 0.06, 0.1, 0.012, 0, 0.06, kz + 0.151);
    b.box(C.stone, 0.1, 0.06, 0.08, 0, 0, kz + 0.19);
    b.box(C.asphalt, 0.28, 0.006, 0.28, 0, 0.65, kz);
    b.beam(C.woodDark, 0.012, [0, 0.65, kz], [0, 0.95, kz]);
    b.box(C.red, 0.12, 0.07, 0.006, 0.066, 0.87, kz);
    b.box(C.gold, 0.03, 0.03, 0.008, 0.05, 0.89, kz, { k: 'metal' });
    // courtyard props
    barrel(b, 0.22, 0.2);
    crate(b, -0.22, 0, 0.2, 0.06, 0.3);
    b.box(C.thatch, 0.08, 0.04, 0.06, -0.23, 0, -0.22);
  },

  coalplant(b) {
    plot(b, C.asphalt);
    // boiler hall
    b.push(-0.2, 0, -0.2);
    b.box(C.concrete, 0.44, 0.38, 0.4, 0, 0, 0, { k: 'smooth' });
    b.box(C.concreteDark, 0.45, 0.04, 0.41, 0, 0, 0);
    b.box(C.steelDark, 0.46, 0.02, 0.42, 0, 0.38, 0, { k: 'metal' });
    b.box(C.concreteDark, 0.26, 0.12, 0.3, -0.06, 0.4, -0.02, { k: 'smooth' });
    b.box(C.steelDark, 0.28, 0.016, 0.32, -0.06, 0.52, -0.02, { k: 'metal' });
    facade(b, 0, 0.201, 4, 1, 0.4, 0.1, 0, 0.05, 0.2);
    facade(b, 3, 0.221, 4, 1, 0.36, 0.1, 0, 0.05, 0.2);
    facade(b, 0, 0.151, 3, 1, 0.24, 0.43, 0, 0.05, 0.05, -0.06, -0.02);
    for (const x of [0.1, 0.16]) b.cyl(C.steel, 0.02, 0.02, 0.05, x, 0.4, 0.1, 8, { k: 'metal' });
    b.box(C.iron, 0.1, 0.12, 0.012, -0.12, 0, 0.202, { k: 'smooth' });
    b.pop();
    // tall stack
    const sx = -0.02, sz = -0.39;
    b.cyl(C.concreteDark, 0.045, 0.05, 0.06, sx, 0, sz, 10);
    b.cyl(C.concrete, 0.028, 0.042, 1.0, sx, 0.06, sz, 12, { k: 'smooth' });
    for (const y of [0.82, 0.94]) b.cyl(C.red, 0.0305 + (1.06 - y) * 0.013, 0.031 + (1.06 - y) * 0.014 + 0.0006, 0.05, sx, y, sz, 12, { k: 'smooth' });
    b.cyl(C.iron, 0.031, 0.03, 0.016, sx, 1.05, sz, 12);
    b.smokeAt(sx, 1.09, sz);
    // cooling towers
    const prof = [[0.155, 0], [0.132, 0.1], [0.114, 0.2], [0.103, 0.3], [0.1, 0.37], [0.104, 0.44], [0.114, 0.52], [0.1, 0.52], [0.092, 0.46], [0, 0.46]];
    for (const [x, z] of [[0.28, -0.2], [0.28, 0.14]]) {
      b.lathe(C.offwhite, prof, x, 0.02, z, 16, { k: 'smooth' });
      b.cyl(C.concreteDark, 0.15, 0.16, 0.025, x, 0, z, 16);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        b.box(C.black, 0.03, 0.03, 0.008, x + Math.sin(a) * 0.152, 0.028, z + Math.cos(a) * 0.152, a);
      }
      b.torus(C.concrete, 0.115, 0.006, x, 0.54, z, { rx: HP, ts: 4, rs: 16, k: 'smooth' });
      b.smokeAt(x, 0.56, z);
    }
    // coal yard + conveyor
    b.rock(C.coal, 0.13, -0.28, 0, 0.3, [1.1, 0.65, 0.9]);
    b.rock(C.coal, 0.08, -0.12, 0, 0.36, [1, 0.6, 1]);
    b.beam(C.steelDark, 0.03, [-0.26, 0.09, 0.26], [-0.26, 0.3, 0.0], { k: 'metal' });
    b.beam(C.iron, 0.034, [-0.26, 0.105, 0.24], [-0.26, 0.31, -0.01]);
    b.beam(C.steel, 0.01, [-0.26, 0, 0.14], [-0.26, 0.18, 0.14], { k: 'metal' });
    b.box(C.steelDark, 0.06, 0.05, 0.05, -0.26, 0.28, 0.01, { k: 'metal' });
    // transformer yard
    for (let i = 0; i < 3; i++) {
      const x = 0.0 + i * 0.07;
      b.box(C.steel, 0.045, 0.06, 0.05, x, 0, 0.38, { k: 'metal' });
      b.cyl(C.white, 0.005, 0.007, 0.03, x - 0.01, 0.06, 0.38, 5, { k: 'smooth' });
      b.cyl(C.white, 0.005, 0.007, 0.03, x + 0.01, 0.06, 0.38, 5, { k: 'smooth' });
    }
    b.beam(C.steelDark, 0.01, [-0.05, 0, 0.42], [-0.05, 0.2, 0.42], { k: 'metal' });
    b.beam(C.steelDark, 0.01, [0.19, 0, 0.42], [0.19, 0.2, 0.42], { k: 'metal' });
    b.beam(C.steelDark, 0.008, [-0.08, 0.19, 0.42], [0.22, 0.19, 0.42], { k: 'metal' });
    for (const x of [-0.01, 0.07, 0.14]) b.beam(C.black, 0.003, [x, 0.19, 0.42], [x, 0.09, 0.38]);
    b.hcyl(C.steel, 0.02, 0.26, 0.11, 0.06, -0.2, 0, 8, { k: 'metal' });
    b.hcyl(C.steel, 0.02, 0.2, 0.06, 0.06, 0.06, 0.6, 8, { k: 'metal' });
  },

  solar(b) {
    plot(b, C.grassDry);
    b.box(C.gravel, 0.86, 0.004, 0.86, 0, 0, 0);
    const a = 0.5;
    const table = (x, z, w = 0.38) => {
      b.push(x, 0.115, z, 0, a);
      b.box(C.steel, w + 0.012, 0.012, 0.212, 0, 0, 0, { c: true, k: 'metal' });
      b.box(C.panel, w, 0.008, 0.2, 0, 0.008, 0, { c: true, k: 'glossy' });
      const n = Math.round(w / 0.095);
      for (let i = 1; i < n; i++) b.box(C.panelLine, 0.004, 0.002, 0.2, -w / 2 + (i * w) / n, 0.013, 0, { c: true, k: 'glossy' });
      b.box(C.panelLine, w, 0.002, 0.004, 0, 0.013, 0, { c: true, k: 'glossy' });
      b.pop();
      for (const dx of [-w / 2 + 0.05, w / 2 - 0.05]) {
        b.beam(C.steelDark, 0.012, [x + dx, 0, z + 0.07], [x + dx, 0.075, z + 0.07], { k: 'metal' });
        b.beam(C.steelDark, 0.012, [x + dx, 0, z - 0.07], [x + dx, 0.15, z - 0.07], { k: 'metal' });
        b.beam(C.steelDark, 0.008, [x + dx, 0.02, z + 0.07], [x + dx, 0.14, z - 0.07], { k: 'metal' });
      }
    };
    for (const z of [-0.3, -0.04]) { table(-0.215, z); table(0.215, z); }
    table(-0.215, 0.22);
    table(0.1, 0.22, 0.19);
    // inverter cabinet
    b.box(C.concrete, 0.18, 0.012, 0.14, 0.32, 0, 0.3);
    b.box(C.offwhite, 0.15, 0.13, 0.1, 0.32, 0.012, 0.3, { k: 'smooth' });
    b.box(C.steel, 0.16, 0.012, 0.11, 0.32, 0.142, 0.3, { k: 'metal' });
    for (let i = 0; i < 3; i++) b.box(C.steelDark, 0.05, 0.006, 0.004, 0.29, 0.09 + i * 0.014, 0.351);
    b.box(C.yellow, 0.03, 0.03, 0.004, 0.36, 0.08, 0.351);
    b.box(0, 0.012, 0.008, 0.004, 0.29, 0.06, 0.351, { k: 'led' });
    b.box(C.steelDark, 0.5, 0.012, 0.014, 0.0, 0, 0.36);
    b.box(C.steelDark, 0.014, 0.012, 0.7, 0.0, 0, 0.02);
    b.beam(C.steelDark, 0.008, [0.4, 0.154, 0.3], [0.4, 0.3, 0.3], { k: 'metal' });
    b.box(C.steel, 0.02, 0.015, 0.03, 0.4, 0.29, 0.3, { k: 'metal' });
  },

  fusion(b) {
    plot(b, C.concrete, 'smooth');
    b.cyl(C.concreteDark, 0.44, 0.45, 0.03, 0, 0, 0, 24, { k: 'smooth' });
    b.cyl(C.offwhite, 0.4, 0.42, 0.02, 0, 0.03, 0, 24, { k: 'smooth' });
    const y = 0.05;
    // tokamak torus housing
    b.torus(C.white, 0.27, 0.095, 0, y + 0.085, 0, { rx: HP, ts: 10, rs: 28, k: 'smooth', s: [1, 1, 0.92] });
    for (let i = 0; i < 10; i++) {
      const an = (i / 10) * TAU;
      b.torus(C.steelDark, 0.1, 0.016, Math.cos(an) * 0.27, y + 0.085, Math.sin(an) * 0.27, { ry: -an + HP, ts: 5, rs: 14, k: 'metal', s: [1, 0.95, 1] });
    }
    b.torus(0, 0.27, 0.012, 0, y + 0.176, 0, { rx: HP, ts: 4, rs: 28, k: 'cyan' });
    b.torus(0, 0.368, 0.008, 0, y + 0.085, 0, { rx: HP, ts: 4, rs: 32, k: 'cyan' });
    // central dome + core
    b.cyl(C.offwhite, 0.15, 0.16, 0.12, 0, y, 0, 20, { k: 'smooth' });
    b.cyl(C.steelDark, 0.155, 0.155, 0.014, 0, y + 0.12, 0, 20, { k: 'metal' });
    b.dome(C.white, 0.15, 0, y + 0.134, 0, { ws: 20, hs: 6, k: 'smooth', s: [1, 0.8, 1] });
    for (let i = 0; i < 6; i++) b.torus(C.steel, 0.152, 0.006, 0, y + 0.134, 0, { ry: (i / 6) * Math.PI, arc: Math.PI, s: [1, 0.8, 1], ts: 4, rs: 10, k: 'metal' });
    b.cyl(C.steelDark, 0.06, 0.07, 0.03, 0, y + 0.245, 0, 12, { k: 'metal' });
    b.sph(0, 0.055, 0, y + 0.3, 0, { ws: 12, hs: 8, k: 'cyan' });
    b.sph(C.glass, 0.068, 0, y + 0.3, 0, { ws: 12, hs: 8, k: 'glass' });
    b.cyl(C.steel, 0.012, 0.02, 0.07, 0, y + 0.36, 0, 8, { k: 'metal' });
    b.sph(0, 0.014, 0, y + 0.44, 0, { ws: 6, hs: 5, k: 'cyan' });
    // rotating containment ring
    const s = new Builder(5);
    s.push(0, 0, 0, 0, 0.14, 0);
    s.torus(C.steel, 0.14, 0.012, 0, 0, 0, { rx: HP, ts: 6, rs: 28, k: 'metal' });
    s.torus(0, 0.14, 0.005, 0, 0.012, 0, { rx: HP, ts: 4, rs: 28, k: 'cyan' });
    for (let i = 0; i < 4; i++) {
      const an = (i / 4) * TAU;
      s.box(C.white, 0.04, 0.035, 0.05, Math.cos(an) * 0.14, -0.0175, Math.sin(an) * 0.14, { ry: -an, k: 'smooth' });
    }
    s.pop();
    b.addSub(s, 0, y + 0.3, 0, { type: 'spin', axis: 'y', speed: 0.8 });
    // pylons holding nothing but looking important
    for (let i = 0; i < 4; i++) {
      const an = (i / 4) * TAU + Math.PI / 4;
      const px = Math.cos(an) * 0.39, pz = Math.sin(an) * 0.39;
      b.taper(C.offwhite, 0.035, 0.07, 0.24, px, y, pz, { ry: -an, k: 'smooth' });
      b.box(0, 0.012, 0.16, 0.012, Math.cos(an) * 0.365, y + 0.04, Math.sin(an) * 0.365, { ry: -an, k: 'cyan' });
      b.beam(C.steel, 0.014, [px, y + 0.22, pz], [Math.cos(an) * 0.13, y + 0.2, Math.sin(an) * 0.13], { round: true, k: 'metal' });
    }
    // control block + coolant pipes
    b.box(C.white, 0.16, 0.1, 0.1, 0, y, 0.39, { k: 'smooth' });
    b.box(C.steelDark, 0.17, 0.012, 0.11, 0, y + 0.1, 0.39, { k: 'metal' });
    b.win(0.11, 0.035, 0, y + 0.04, 0.436);
    b.box(0, 0.15, 0.008, 0.004, 0, y + 0.085, 0.442, { k: 'cyan' });
    b.cyl(C.steel, 0.04, 0.04, 0.15, -0.07, y, -0.4, 10, { k: 'metal' });
    b.cyl(C.steel, 0.04, 0.04, 0.15, 0.07, y, -0.4, 10, { k: 'metal' });
    b.dome(C.steel, 0.04, -0.07, y + 0.15, -0.4, { ws: 10, hs: 4, k: 'metal' });
    b.dome(C.steel, 0.04, 0.07, y + 0.15, -0.4, { ws: 10, hs: 4, k: 'metal' });
  },

  spacecenter(b) {
    plot(b, C.concrete);
    b.box(C.asphalt, 0.2, 0.004, 0.46, 0, 0, 0.23);
    for (let i = 0; i < 5; i++) b.box(C.yellow, 0.012, 0.005, 0.04, 0, 0, 0.14 + i * 0.07);
    // launch pad (center of tile)
    b.cyl(C.concreteDark, 0.2, 0.22, 0.04, 0, 0, 0, 8, { ry: Math.PI / 8 });
    b.cyl(C.concrete, 0.17, 0.18, 0.02, 0, 0.04, 0, 8, { ry: Math.PI / 8 });
    b.cyl(C.black, 0.07, 0.07, 0.004, 0, 0.06, 0, 12);
    b.torus(C.yellow, 0.12, 0.006, 0, 0.061, 0, { rx: HP, ts: 4, rs: 20, s: [1, 1, 0.3] });
    b.box(C.black, 0.07, 0.03, 0.22, 0, 0.012, -0.16);
    for (let i = 0; i < 4; i++) {
      const an = (i / 4) * TAU + Math.PI / 4;
      b.box(C.steelDark, 0.03, 0.05, 0.03, Math.cos(an) * 0.1, 0.06, Math.sin(an) * 0.1, { k: 'metal', ry: -an });
    }
    b.extra.pad = [0, 0.06 + G, 0];
    // gantry tower
    const gx = -0.24, gz = 0, gs = 0.045, gh = 1.2;
    b.box(C.concreteDark, 0.14, 0.04, 0.14, gx, 0, gz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.beam(C.red, 0.014, [gx + sx * gs, 0.04, gz + sz * gs], [gx + sx * gs, gh, gz + sz * gs], { k: 'metal' });
    for (let i = 0; i < 8; i++) {
      const y0 = 0.04 + i * 0.145, y1 = y0 + 0.145;
      b.box(i % 2 ? C.white : C.red, gs * 2 + 0.014, 0.01, gs * 2 + 0.014, gx, y1 - 0.01, gz, { k: 'metal' });
      const d = i % 2 ? 1 : -1;
      b.beam(C.steel, 0.007, [gx - gs * d, y0, gz + gs], [gx + gs * d, y1, gz + gs], { k: 'metal' });
      b.beam(C.steel, 0.007, [gx - gs * d, y0, gz - gs], [gx + gs * d, y1, gz - gs], { k: 'metal' });
      b.beam(C.steel, 0.007, [gx - gs, y0, gz - gs * d], [gx - gs, y1, gz + gs * d], { k: 'metal' });
    }
    for (const y of [0.5, 0.85, 1.1]) {
      b.box(C.steel, 0.13, 0.016, 0.03, gx + gs + 0.065, y, gz, { k: 'metal' });
      b.box(C.yellow, 0.02, 0.03, 0.04, gx + gs + 0.125, y - 0.007, gz, { k: 'metal' });
    }
    b.beam(C.steelDark, 0.008, [gx, gh, gz], [gx, gh + 0.22, gz], { k: 'metal' });
    b.sph(0xff4030, 0.01, gx, gh + 0.225, gz, { ws: 6, hs: 4, k: 'glow' });
    b.beam(C.steel, 0.012, [gx, gh, gz], [gx + 0.14, gh + 0.03, gz], { k: 'metal' });
    b.beam(C.black, 0.003, [gx + 0.13, gh + 0.03, gz], [gx + 0.13, gh - 0.1, gz]);
    // control building
    b.push(0.26, 0, -0.33);
    b.box(C.white, 0.36, 0.13, 0.2, 0, 0, 0, { k: 'smooth' });
    b.box(C.concreteDark, 0.37, 0.02, 0.21, 0, 0, 0);
    b.box(C.steelDark, 0.38, 0.014, 0.22, 0, 0.13, 0, { k: 'metal' });
    b.win(0.3, 0.045, 0, 0.06, 0.101);
    b.win(0.045, 0.045, -0.181, 0.06, 0, HP);
    b.box(C.white, 0.14, 0.07, 0.12, 0.08, 0.144, 0, { k: 'smooth' });
    b.win(0.11, 0.035, 0.08, 0.165, 0.061);
    b.box(C.blue, 0.362, 0.016, 0.006, 0, 0.11, 0.101, { k: 'smooth' });
    b.beam(C.steel, 0.006, [-0.12, 0.144, 0], [-0.12, 0.3, 0], { k: 'metal' });
    b.pop();
    // radar dish (spin)
    const rx = -0.3, rz = -0.32;
    b.cyl(C.concreteDark, 0.07, 0.08, 0.03, rx, 0, rz, 10);
    b.cyl(C.white, 0.03, 0.045, 0.14, rx, 0.03, rz, 10, { k: 'smooth' });
    const s = new Builder(9);
    s.cyl(C.steelDark, 0.04, 0.04, 0.025, 0, 0, 0, 10, { k: 'metal' });
    s.box(C.steel, 0.03, 0.06, 0.03, 0, 0.02, -0.01, { k: 'metal' });
    s.push(0, 0.085, 0.0, 0, 0.85);
    s.lathe(C.white, [[0, 0], [0.04, 0.006], [0.08, 0.026], [0.115, 0.06], [0.108, 0.062], [0.075, 0.034], [0.04, 0.015], [0, 0.009]], 0, 0, 0, 16, { k: 'smooth' });
    for (let i = 0; i < 3; i++) {
      const an = (i / 3) * TAU;
      s.beam(C.steel, 0.005, [Math.cos(an) * 0.08, 0.03, Math.sin(an) * 0.08], [0, 0.12, 0], { k: 'metal' });
    }
    s.sph(C.steelDark, 0.012, 0, 0.12, 0, { ws: 6, hs: 4, k: 'metal' });
    s.pop();
    b.addSub(s, rx, 0.17, rz, { type: 'spin', axis: 'y', speed: 0.6 });
    // fuel tanks
    for (const [x, z, c] of [[0.32, 0.3, C.white], [0.32, 0.12, C.offwhite]]) {
      b.sph(c, 0.075, x, 0.115, z, { ws: 12, hs: 8, k: 'smooth' });
      b.cyl(C.steelDark, 0.078, 0.078, 0.01, x, 0.11, z, 12, { k: 'metal' });
      for (let i = 0; i < 4; i++) {
        const an = (i / 4) * TAU + 0.78;
        b.beam(C.steelDark, 0.01, [x + Math.cos(an) * 0.07, 0, z + Math.sin(an) * 0.07], [x + Math.cos(an) * 0.06, 0.1, z + Math.sin(an) * 0.06], { k: 'metal' });
      }
      b.cyl(C.steel, 0.012, 0.012, 0.02, x, 0.188, z, 6, { k: 'metal' });
    }
    b.beam(C.steel, 0.012, [0.32, 0.03, 0.12], [0.14, 0.03, 0.06], { round: true, k: 'metal' });
    b.hcyl(C.blue, 0.03, 0.14, -0.3, 0.045, 0.34, 0, 10, { k: 'smooth' });
    b.hcyl(C.blue, 0.03, 0.14, -0.3, 0.045, 0.26, 0, 10, { k: 'smooth' });
    for (const z of [0.34, 0.26]) for (const x of [-0.35, -0.25]) b.box(C.steelDark, 0.015, 0.02, 0.05, x, 0, z);
    // lightning masts + floodlight
    for (const [x, z] of [[0.2, 0.42], [-0.12, -0.4]]) {
      b.beam(C.steel, 0.008, [x, 0, z], [x, 0.5, z], { k: 'metal' });
      b.box(C.glassDark, 0.04, 0.02, 0.012, x, 0.44, z, { k: 'window' });
    }
  },

  /* ============================= WONDERS ============================= */
  stonehenge(b) {
    plot(b, C.grass);
    const r = b.rand;
    b.cyl(C.grassDark, 0.44, 0.44, 0.004, 0, 0, 0, 20);
    b.cyl(C.grass, 0.39, 0.39, 0.006, 0, 0, 0, 20);
    b.cyl(C.grassDry, 0.2, 0.2, 0.008, 0, 0, 0, 14);
    const n = 12, R = 0.35, H = 0.26;
    const stones = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.26;
      const missing = i === 7;
      const h = missing ? 0 : H + (i === 8 ? -0.1 : 0);
      stones.push({ a, h });
      if (missing) continue;
      const c = [C.stone, C.stoneLight, C.stoneDark][i % 3];
      b.taper(c, 0.07 + r() * 0.01, 0.085 + r() * 0.012, h, Math.sin(a) * R, 0, Math.cos(a) * R, { ry: a + (r() - 0.5) * 0.15, s: [1, 1, 0.6], rz: (r() - 0.5) * 0.05 });
    }
    for (let i = 0; i < n; i++) {
      const s0 = stones[i], s1 = stones[(i + 1) % n];
      if (s0.h < H || s1.h < H || i === 2) continue;
      const am = s0.a + TAU / n / 2;
      b.box(i % 2 ? C.stoneLight : C.stone, 0.2, 0.045, 0.06, Math.sin(am) * R * 0.985, H, Math.cos(am) * R * 0.985, { ry: am + (r() - 0.5) * 0.06 });
    }
    // inner trilithon horseshoe (open toward front)
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i - 2) * 0.82;
      const cx = Math.sin(a) * 0.185, cz = Math.cos(a) * 0.185;
      const h = 0.3 + (i === 2 ? 0.06 : i % 2 ? 0 : 0.03);
      const tx = Math.cos(a), tz = -Math.sin(a);
      if (i === 4) {
        b.taper(C.stone, 0.055, 0.07, h, cx - tx * 0.055, 0, cz - tz * 0.055, { ry: a, s: [1, 1, 0.65] });
        b.box(C.stoneDark, 0.07, 0.045, h * 0.9, cx + tx * 0.1, 0, cz + tz * 0.1 + 0.03, { ry: a + 0.9 });
        continue;
      }
      for (const s of [-1, 1]) b.taper(s > 0 ? C.stone : C.stoneLight, 0.055, 0.07, h, cx + s * tx * 0.055, 0, cz + s * tz * 0.055, { ry: a, s: [1, 1, 0.65] });
      b.box(C.stoneDark, 0.19, 0.05, 0.06, cx, h, cz, { ry: a });
    }
    b.box(C.stoneLight, 0.14, 0.03, 0.07, 0, 0.004, 0.02, 0.2);
    b.box(C.stone, 0.07, 0.04, 0.16, 0.02, 0, 0.42 - 0.08, 0.1);
    b.rock(C.stoneDark, 0.04, -0.4, 0, 0.4, [1, 0.7, 1]);
    b.rock(C.stone, 0.03, 0.41, 0, -0.41, [1, 0.7, 1]);
    b.dome(C.moss, 0.03, Math.sin(0.26) * R, H - 0.004, Math.cos(0.26) * R, { ws: 6, hs: 3, s: [1, 0.4, 0.7] });
  },

  pyramid(b) {
    plot(b, C.sand);
    b.box(C.sandDark, 0.82, 0.014, 0.82, -0.02, 0, -0.04);
    const cx = -0.03, cz = -0.06, n = 13, base = 0.74, lh = 0.044;
    for (let i = 0; i < n; i++) {
      const w = base * (1 - i / (n + 0.6));
      b.box(i % 2 ? C.sandstone : shade(C.sandstone, 0.93), w, lh, w, cx, 0.014 + i * lh, cz);
    }
    const top = 0.014 + n * lh;
    b.pyr(C.gold, 0.085, 0.075, 0.085, cx, top, cz, { k: 'metal' });
    // entrance + causeway
    b.box(C.sandDark, 0.12, 0.11, 0.05, cx, 0.014, cz + base / 2 - 0.01);
    b.box(C.black, 0.05, 0.07, 0.012, cx, 0.014, cz + base / 2 + 0.012);
    b.box(C.sandstone, 0.15, 0.02, 0.06, cx, 0.124, cz + base / 2 - 0.01);
    b.box(C.sandDark, 0.1, 0.008, 0.12, cx, 0.006, 0.39);
    // obelisks
    for (const s of [-1, 1]) {
      const x = cx + s * 0.12, z = 0.4;
      b.box(C.sandDark, 0.05, 0.02, 0.05, x, 0, z);
      b.taper(C.sandstone, 0.022, 0.036, 0.2, x, 0.02, z);
      b.pyr(C.gold, 0.022, 0.03, 0.022, x, 0.22, z, { k: 'metal' });
    }
    // sphinx
    b.push(0.34, 0, 0.3, -0.5);
    b.box(C.sandDark, 0.08, 0.016, 0.16, 0, 0, 0);
    b.box(C.sandstone, 0.055, 0.045, 0.12, 0, 0.016, -0.01);
    b.box(C.sandstone, 0.05, 0.02, 0.06, 0, 0.016, 0.07);
    b.box(C.sandstone, 0.04, 0.05, 0.04, 0, 0.055, 0.04);
    b.box(C.gold, 0.055, 0.045, 0.02, 0, 0.065, 0.03, { k: 'metal' });
    b.pop();
    // palms + small tomb
    for (const [x, z, s] of [[-0.37, 0.36, 1], [-0.3, 0.4, 0.75], [0.37, -0.36, 0.9]]) {
      b.beam(C.log, 0.02 * s, [x, 0, z], [x + 0.015, 0.2 * s, z], { round: true });
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * TAU;
        b.beam(C.leaf, 0.016 * s, [x + 0.015, 0.2 * s, z], [x + 0.015 + Math.cos(an) * 0.06 * s, 0.17 * s, z + Math.sin(an) * 0.06 * s]);
      }
    }
    b.box(C.sandstone, 0.1, 0.035, 0.07, 0.38, 0, 0.0);
    b.box(C.sandDark, 0.08, 0.02, 0.05, 0.38, 0.035, 0.0);
    b.rock(C.sandDark, 0.04, -0.42, 0, 0.2, [1, 0.6, 1]);
  },

  greatlibrary(b) {
    plot(b, C.paved);
    b.box(C.marbleDark, 0.9, 0.1, 0.7, 0, 0, -0.1, { k: 'smooth' });
    for (let k = 0; k < 4; k++) b.box(C.marble, 0.56, 0.025, 0.05 * (4 - k), 0, k * 0.025, 0.25 + 0.025 * (4 - k), { k: 'smooth' });
    for (const s of [-1, 1]) {
      b.box(C.marbleDark, 0.09, 0.1, 0.2, s * 0.325, 0, 0.35, { k: 'smooth' });
      statue(b, s * 0.325, 0.1, 0.38, 1.1);
      b.cyl(C.bronze, 0.012, 0.018, 0.05, s * 0.415, 0, 0.4, 6, { k: 'metal' });
      b.cyl(C.bronze, 0.03, 0.014, 0.022, s * 0.415, 0.05, 0.4, 8, { k: 'metal' });
      b.sph(0xffa040, 0.022, s * 0.415, 0.074, 0.4, { ws: 7, hs: 5, k: 'glow', s: [1, 0.8, 1] });
    }
    const y = 0.1;
    // main hall with full peristyle
    b.box(C.marble, 0.7, 0.3, 0.52, 0, y, -0.12, { k: 'smooth' });
    for (let i = 0; i < 8; i++) column(b, -0.4 + i * (0.8 / 7), y, 0.2, 0.3, 0.024, C.marble, 'smooth');
    for (const s of [-1, 1]) for (let i = 1; i < 6; i++) column(b, s * 0.4, y, 0.2 - i * 0.115, 0.3, 0.024, C.marble, 'smooth');
    for (let i = 1; i < 7; i++) column(b, -0.4 + i * (0.8 / 7), y, -0.4, 0.3, 0.024, C.marble, 'smooth');
    b.box(C.marble, 0.88, 0.05, 0.68, 0, y + 0.3, -0.1, { k: 'smooth' });
    b.box(C.gold, 0.884, 0.01, 0.684, 0, y + 0.335, -0.1, { k: 'metal' });
    b.box(C.marbleDark, 0.9, 0.016, 0.7, 0, y + 0.35, -0.1, { k: 'smooth' });
    b.box(C.bronze, 0.1, 0.2, 0.012, 0, y, 0.142, { k: 'metal' });
    b.box(C.gold, 0.13, 0.016, 0.014, 0, y + 0.2, 0.143, { k: 'metal' });
    for (const x of [-0.26, -0.14, 0.14, 0.26]) b.win(0.045, 0.14, x, y + 0.08, 0.141);
    facade(b, 1, 0.351, 4, 1, 0.46, y + 0.08, 0, 0.045, 0.14, 0, -0.12);
    facade(b, 3, 0.351, 4, 1, 0.46, y + 0.08, 0, 0.045, 0.14, 0, -0.12);
    // upper hall (clerestory) with pediment roof
    const uy = y + 0.366;
    b.box(C.marble, 0.52, 0.15, 0.4, 0, uy, -0.12, { k: 'smooth' });
    facade(b, 0, 0.201, 5, 1, 0.48, uy + 0.035, 0, 0.05, 0.08, 0, -0.12);
    facade(b, 2, 0.201, 5, 1, 0.48, uy + 0.035, 0, 0.05, 0.08, 0, -0.12);
    facade(b, 1, 0.261, 4, 1, 0.36, uy + 0.035, 0, 0.05, 0.08, 0, -0.12);
    facade(b, 3, 0.261, 4, 1, 0.36, uy + 0.035, 0, 0.05, 0.08, 0, -0.12);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(C.marbleDark, 0.02, 0.15, 0.016, -0.25 + i * 0.1, uy, -0.12 + s * 0.203, { k: 'smooth' });
    b.box(C.marble, 0.56, 0.03, 0.44, 0, uy + 0.15, -0.12, { k: 'smooth' });
    b.gable(C.marble, 0.44, 0.1, 0.56, 0, uy + 0.18, -0.12, { ry: HP, k: 'smooth' });
    b.roof(C.copper, 0.44, 0.56, 0.1, 0, uy + 0.18, -0.12, { ry: HP, over: 0.015, t: 0.016, k: 'metal' });
    b.gable(C.navy, 0.008, 0.07, 0.4, 0, uy + 0.19, 0.101, HP);
    b.cyl(C.gold, 0.022, 0.022, 0.008, 0, uy + 0.215, 0.106, 10, { rx: HP, c: true, k: 'metal' });
    for (const z of [0.1, -0.34]) b.cone(C.gold, 0.018, 0.05, 0, uy + 0.295, z, 6, { k: 'metal' });
    // terrace statues + urns
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) statue(b, sx * 0.39, y + 0.366, -0.1 + sz * 0.3, 0.9, sz > 0 ? C.gold : C.bronze);
    for (const s of [-1, 1]) {
      b.cyl(C.tile, 0.02, 0.012, 0.03, s * 0.2, 0.1, 0.22, 6);
      b.sph(C.leaf, 0.025, s * 0.2, 0.145, 0.22, { ws: 6, hs: 4 });
    }
  },

  cathedral(b) {
    plot(b, C.paved);
    const NW = 0.24, NH = 0.44, z0 = -0.3, z1 = 0.22, nz = (z0 + z1) / 2, ND = z1 - z0;
    // nave
    b.box(C.stoneLight, NW, NH, ND, 0, 0, nz);
    b.push(0, NH, nz, HP);
    b.gable(C.stoneLight, ND, 0.2, NW, 0, 0, 0);
    b.roof(C.slate, ND, NW, 0.2, 0, 0, 0, { over: 0.02, t: 0.018 });
    b.pop();
    // aisles + buttresses + windows
    for (const s of [-1, 1]) {
      b.box(C.stone, 0.1, 0.2, ND - 0.06, s * 0.17, 0, nz - 0.01);
      b.wedge(C.slateDark, ND - 0.04, 0.07, 0.12, s * 0.175, 0.2, nz - 0.01, { ry: s > 0 ? HP : -HP });
      for (let i = 0; i < 5; i++) {
        const z = z0 + 0.05 + i * 0.1;
        b.win(0.03, 0.11, s * (NW / 2 + 0.001), 0.3, z + 0.05, HP);
        b.win(0.03, 0.08, s * 0.221, 0.07, z + 0.05, HP);
        if (i === 2) continue;
        b.box(C.stoneDark, 0.05, 0.3, 0.03, s * 0.245, 0, z);
        b.pyr(C.slate, 0.05, 0.07, 0.03, s * 0.245, 0.3, z);
        b.beam(C.stone, 0.016, [s * 0.245, 0.27, z], [s * 0.12, 0.4, z]);
      }
    }
    // transept
    const tz = -0.1;
    b.box(C.stoneLight, 0.6, 0.4, 0.14, 0, 0, tz);
    b.gable(C.stoneLight, 0.6, 0.17, 0.14, 0, 0.4, tz);
    b.roof(C.slate, 0.6, 0.14, 0.17, 0, 0.4, tz, { over: 0.016, t: 0.018 });
    for (const s of [-1, 1]) {
      b.win(0.06, 0.2, s * 0.301, 0.12, tz, HP);
      b.cyl(C.glassDark, 0.03, 0.03, 0.012, s * 0.301, 0.42, tz, 10, { rz: HP, c: true, k: 'window' });
      b.box(C.stoneDark, 0.03, 0.42, 0.03, s * 0.3, 0, tz + 0.075);
      b.box(C.stoneDark, 0.03, 0.42, 0.03, s * 0.3, 0, tz - 0.075);
      b.pyr(C.slate, 0.03, 0.06, 0.03, s * 0.3, 0.42, tz + 0.075);
      b.pyr(C.slate, 0.03, 0.06, 0.03, s * 0.3, 0.42, tz - 0.075);
    }
    // crossing fleche
    b.taper(C.slateDark, 0.04, 0.06, 0.08, 0, 0.6, tz);
    b.pyr(C.slate, 0.05, 0.3, 0.05, 0, 0.68, tz);
    b.sph(C.gold, 0.01, 0, 0.985, tz, { ws: 6, hs: 4, k: 'metal' });
    // apse
    b.cyl(C.stoneLight, 0.12, 0.12, NH, 0, 0, z0, 10);
    b.cone(C.slate, 0.135, 0.18, 0, NH, z0, 10);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i - 2) * 0.55;
      b.box(C.glassDark, 0.03, 0.14, 0.012, Math.sin(a) * 0.12, 0.2, z0 + Math.cos(a) * 0.12, { ry: a, k: 'window' });
      const a2 = a + 0.275;
      b.box(C.stoneDark, 0.025, 0.34, 0.03, Math.sin(a2) * 0.13, 0, z0 + Math.cos(a2) * 0.13, a2);
    }
    // west front: twin towers
    const fz = 0.28;
    for (const s of [-1, 1]) {
      const x = s * 0.15;
      b.box(C.stoneLight, 0.16, 0.74, 0.16, x, 0, fz);
      b.box(C.stone, 0.175, 0.05, 0.175, x, 0, fz);
      for (const yy of [0.3, 0.5]) b.box(C.stone, 0.172, 0.016, 0.172, x, yy, fz);
      b.box(C.stone, 0.18, 0.02, 0.18, x, 0.74, fz);
      for (const f of [0, 1, 2, 3]) {
        facade(b, f, 0.081, 2, 1, 0.1, 0.56, 0, 0.028, 0.13, x, fz, 'matte', C.black);
      }
      b.win(0.035, 0.12, x, 0.34, fz + 0.081);
      b.win(0.035, 0.1, x, 0.1, fz + 0.081);
      b.pyr(C.slate, 0.15, 0.4, 0.15, x, 0.76, fz);
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) b.pyr(C.stone, 0.035, 0.1, 0.035, x + cx * 0.07, 0.76, fz + cz * 0.07);
      b.sph(C.gold, 0.012, x, 1.165, fz, { ws: 6, hs: 4, k: 'metal' });
      b.box(C.gold, 0.006, 0.05, 0.006, x, 1.17, fz, { k: 'metal' });
      b.box(C.gold, 0.028, 0.006, 0.006, x, 1.2, fz, { k: 'metal' });
    }
    // center front wall, rose window, portal
    b.box(C.stoneLight, 0.16, 0.52, 0.1, 0, 0, fz + 0.01);
    b.gable(C.stoneLight, 0.1, 0.12, 0.16, 0, 0.52, fz + 0.01, HP);
    b.cyl(C.glassDark, 0.052, 0.052, 0.012, 0, 0.38, fz + 0.062, 14, { rx: HP, c: true, k: 'window' });
    b.torus(C.stone, 0.055, 0.009, 0, 0.38, fz + 0.064, { ts: 5, rs: 16 });
    for (let i = 0; i < 4; i++) b.box(C.stone, 0.11, 0.006, 0.006, 0, 0.38, fz + 0.068, { c: true, rz: i * Math.PI / 4 });
    b.box(C.timber, 0.07, 0.14, 0.012, 0, 0, fz + 0.062);
    b.gable(C.stone, 0.03, 0.07, 0.11, 0, 0.14, fz + 0.065, HP);
    b.gable(C.timber, 0.034, 0.045, 0.07, 0, 0.14, fz + 0.065, HP);
    b.win(0.05, 0.05, 0, 0.56, fz + 0.062);
    b.box(C.stone, 0.26, 0.014, 0.06, 0, 0, fz + 0.11);
    b.box(C.stone, 0.2, 0.014, 0.04, 0, 0.014, fz + 0.1);
    lamp(b, -0.38, 0.4, 0.14);
    lamp(b, 0.38, 0.4, 0.14);
  },

  observatory(b) {
    plot(b, C.grass);
    b.cyl(C.stoneDark, 0.43, 0.45, 0.04, 0, 0, 0, 12);
    b.cyl(C.stone, 0.4, 0.42, 0.03, 0, 0.04, 0, 12);
    const y = 0.07, cx = -0.05, cz = -0.06, R = 0.29, H = 0.32;
    b.cyl(C.white, R, R, H, cx, y, cz, 20, { k: 'smooth' });
    b.cyl(C.stoneLight, R + 0.012, R + 0.016, 0.04, cx, y, cz, 20);
    b.cyl(C.stoneLight, R + 0.014, R + 0.006, 0.024, cx, y + H - 0.01, cz, 20);
    b.torus(C.bronze, R + 0.02, 0.005, cx, y + H + 0.045, cz, { rx: HP, ts: 4, rs: 24, k: 'metal' });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      b.box(C.bronze, 0.006, 0.04, 0.006, cx + Math.sin(a) * (R + 0.02), y + H + 0.008, cz + Math.cos(a) * (R + 0.02), { k: 'metal' });
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.31;
      if (Math.abs(a - TAU) < 0.4 || a < 0.2) continue;
      b.box(C.glassDark, 0.045, 0.1, 0.012, cx + Math.sin(a) * R, y + 0.13, cz + Math.cos(a) * R, { ry: a, k: 'window' });
      b.box(C.stoneLight, 0.02, H, 0.014, cx + Math.sin(a + 0.314) * (R + 0.002), y, cz + Math.cos(a + 0.314) * (R + 0.002), a + 0.314);
    }
    // dome with slit
    const dy = y + H + 0.012;
    b.dome(C.steel, R - 0.012, cx, dy, cz, { ws: 24, hs: 8, k: 'metal' });
    b.cyl(C.steelDark, R - 0.004, R - 0.004, 0.014, cx, dy - 0.004, cz, 24, { k: 'metal' });
    b.torus(C.black, R - 0.03, 0.036, cx, dy, cz, { ry: -HP, arc: Math.PI * 0.62, ts: 4, rs: 14, s: [1, 1, 1.6] });
    for (const s of [-1, 1]) b.torus(C.steelDark, R - 0.008, 0.007, cx + s * 0.062, dy, cz, { ry: -HP, arc: Math.PI * 0.66, ts: 4, rs: 14, k: 'metal' });
    for (let i = 1; i < 6; i++) b.torus(C.steelDark, R - 0.011, 0.003, cx, dy, cz, { ry: -HP + i * (Math.PI / 6), arc: Math.PI, ts: 3, rs: 14, k: 'metal' });
    // telescope
    const ta = 0.9;
    const p0 = [cx, dy + 0.05, cz + 0.04], dir = [0, Math.sin(ta), Math.cos(ta)];
    const at = (t) => [p0[0] + dir[0] * t, p0[1] + dir[1] * t, p0[2] + dir[2] * t];
    b.beam(C.white, 0.085, at(0), at(0.34), { round: true, seg: 12, k: 'smooth' });
    b.beam(C.steelDark, 0.095, at(0.3), at(0.345), { round: true, seg: 12, k: 'metal' });
    b.beam(C.glassBlue, 0.07, at(0.343), at(0.349), { round: true, seg: 12, k: 'glossy' });
    b.beam(C.steelDark, 0.092, at(0.12), at(0.15), { round: true, seg: 12, k: 'metal' });
    b.beam(C.white, 0.03, at(0.16).map((v, i) => v + (i === 1 ? 0.05 : 0)), at(0.3).map((v, i) => v + (i === 1 ? 0.05 : 0)), { round: true, k: 'smooth' });
    // entrance
    b.box(C.white, 0.14, 0.2, 0.08, cx, y, cz + R + 0.02, { k: 'smooth' });
    b.gable(C.stoneLight, 0.1, 0.05, 0.16, cx, y + 0.2, cz + R + 0.02, HP);
    b.box(C.woodDark, 0.07, 0.13, 0.012, cx, y, cz + R + 0.061);
    b.box(C.stone, 0.16, 0.035, 0.06, cx, 0.035, cz + R + 0.09);
    b.box(C.stone, 0.16, 0.035, 0.05, cx, 0, 0.4);
    // annex with small dome
    b.push(0.32, y, 0.2);
    b.box(C.white, 0.16, 0.15, 0.2, 0, 0, 0, { k: 'smooth' });
    b.box(C.stoneLight, 0.175, 0.016, 0.215, 0, 0.15, 0);
    b.win(0.05, 0.06, 0, 0.05, 0.101);
    b.win(0.05, 0.06, 0.081, 0.05, 0, HP);
    b.cyl(C.white, 0.06, 0.06, 0.03, 0, 0.166, -0.02, 12, { k: 'smooth' });
    b.dome(C.steel, 0.06, 0, 0.196, -0.02, { ws: 12, hs: 5, k: 'metal' });
    b.box(C.black, 0.02, 0.05, 0.05, 0, 0.2, 0.02, { rx: 0.5 });
    b.pop();
    // instruments on terrace
    b.cyl(C.stoneLight, 0.03, 0.035, 0.05, 0.3, y, -0.24, 8);
    b.torus(C.gold, 0.035, 0.004, 0.3, y + 0.09, -0.24, { ts: 4, rs: 12, k: 'metal', ry: 0.5 });
    b.torus(C.gold, 0.035, 0.004, 0.3, y + 0.09, -0.24, { ts: 4, rs: 12, k: 'metal', rx: HP });
    b.torus(C.gold, 0.035, 0.004, 0.3, y + 0.09, -0.24, { ts: 4, rs: 12, k: 'metal', ry: 2.0, rx: 0.4 });
    b.sph(C.gold, 0.01, 0.3, y + 0.09, -0.24, { ws: 6, hs: 4, k: 'metal' });
    tree(b, -0.4, 0.36, 0.5, 'pine');
  },

  expo(b) {
    plot(b, C.paved);
    b.box(C.stoneLight, 0.9, 0.03, 0.44, 0, 0, -0.08, { k: 'smooth' });
    b.box(C.stoneLight, 0.36, 0.03, 0.68, 0, 0, -0.06, { k: 'smooth' });
    const y = 0.03, IR = C.offwhite, nz = -0.08, NW = 0.86, ND = 0.38, WH = 0.22, VR = ND / 2;
    // interior: floor carpet, trees, exhibits
    b.box(C.redDark, 0.8, 0.004, 0.1, 0, y, nz);
    b.push(0, y, 0);
    tree(b, -0.26, nz, 0.9); tree(b, 0.26, nz, 0.9);
    b.pop();
    b.cyl(C.stoneLight, 0.05, 0.055, 0.03, 0, y, nz, 10);
    b.cyl(C.glass, 0.01, 0.03, 0.16, 0, y + 0.03, nz, 8, { k: 'glass' });
    b.box(C.bronze, 0.05, 0.07, 0.05, -0.1, y, nz - 0.1, { k: 'metal' });
    b.box(C.steelDark, 0.06, 0.05, 0.04, 0.12, y, nz + 0.1, { k: 'metal' });
    // nave: glass walls + barrel vault
    b.box(C.glass, NW, WH, ND, 0, y, nz, { k: 'glass' });
    b.vault(C.glass, VR, NW, 0, y + WH, nz, false, { k: 'glass', seg: 14 });
    // transept: taller
    const TW = 0.3, TD = 0.62, TH = 0.36, TR = TW / 2, tzc = -0.06;
    b.box(C.glass, TW, TH, TD, 0, y, tzc, { k: 'glass' });
    b.vault(C.glass, TR, TD, 0, y + TH, tzc, true, { k: 'glass', seg: 14 });
    // iron frame: nave
    for (let i = 0; i <= 8; i++) {
      const x = -NW / 2 + (i * NW) / 8;
      if (Math.abs(x) < TW / 2 - 0.01) continue;
      b.torus(IR, VR + 0.002, 0.007, x, y + WH, nz, { ry: HP, arc: Math.PI, ts: 4, rs: 12, k: 'smooth' });
      for (const s of [-1, 1]) b.box(IR, 0.012, WH, 0.012, x, y, nz + s * (ND / 2 + 0.002), { k: 'smooth' });
    }
    for (const s of [-1, 1]) {
      for (const yy of [0, WH / 2, WH]) b.box(IR, NW + 0.012, 0.012, 0.012, 0, y + yy - 0.006, nz + s * (ND / 2 + 0.002), { k: 'smooth' });
      for (const yy of [0.02, WH * 0.5, WH - 0.02]) b.box(IR, 0.012, 0.01, ND, s * (NW / 2 + 0.002), y + yy, nz, { k: 'smooth' });
      b.box(IR, 0.012, WH + VR, 0.012, s * (NW / 2 + 0.002), y, nz, { k: 'smooth' });
    }
    b.box(IR, NW + 0.012, 0.012, 0.016, 0, y + WH + VR - 0.004, nz, { k: 'smooth' });
    // iron frame: transept
    for (let i = 0; i <= 6; i++) {
      const z = tzc - TD / 2 + (i * TD) / 6;
      b.torus(IR, TR + 0.002, 0.007, 0, y + TH, z, { arc: Math.PI, ts: 4, rs: 12, k: 'smooth' });
      for (const s of [-1, 1]) b.box(IR, 0.012, TH, 0.012, s * (TW / 2 + 0.002), y, z, { k: 'smooth' });
    }
    for (const s of [-1, 1]) for (const yy of [WH + VR * 0.2, TH]) b.box(IR, 0.012, 0.012, TD + 0.012, s * (TW / 2 + 0.002), y + yy - 0.006, tzc, { k: 'smooth' });
    b.box(IR, 0.016, 0.012, TD + 0.012, 0, y + TH + TR - 0.004, tzc, { k: 'smooth' });
    // transept front: fan window + entrance
    const fz = tzc + TD / 2;
    b.cyl(C.glassDark, TR - 0.02, TR - 0.02, 0.01, 0, y + TH, fz + 0.004, 14, { rx: HP, c: true, k: 'window', s: [1, 1, 1] });
    b.box(IR, TW, 0.016, 0.02, 0, y + TH - 0.016, fz + 0.004, { k: 'smooth' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * Math.PI;
      b.beam(IR, 0.007, [0, y + TH, fz + 0.011], [Math.cos(a) * (TR - 0.01), y + TH + Math.sin(a) * (TR - 0.01), fz + 0.011], { k: 'smooth' });
    }
    b.box(C.stoneLight, TW + 0.02, y + TH - 0.016, 0.012, 0, 0, fz + 0.008 - 0.012, { k: 'glass' });
    b.box(C.white, 0.14, 0.18, 0.03, 0, y, fz + 0.012, { k: 'smooth' });
    b.win(0.1, 0.14, 0, y, fz + 0.024);
    b.gable(C.white, 0.03, 0.04, 0.16, 0, y + 0.18, fz + 0.012, { ry: HP, k: 'smooth' });
    b.box(C.stoneLight, 0.2, 0.015, 0.05, 0, 0, fz + 0.045, { k: 'smooth' });
    // flags
    const fc = [C.red, C.blue, C.yellow, C.green];
    [[-0.42, nz], [-0.24, nz], [0.2, nz], [0.38, nz]].forEach(([x, z], i) => flag(b, x, y + WH + VR - 0.004 + (Math.abs(x) > 0.4 ? -0.0 : 0), z, 0.14, fc[i], 0.07, 0.007));
    flag(b, 0, y + TH + TR, fz - 0.02, 0.17, C.red, 0.09, 0.008);
    flag(b, 0, y + TH + TR, tzc - TD / 2 + 0.02, 0.14, C.blue, 0.07, 0.007);
    // front plaza: fountain, lamps, hedges
    b.cyl(C.stoneLight, 0.06, 0.065, 0.025, -0.3, 0, 0.32, 12);
    b.cyl(C.water, 0.05, 0.05, 0.004, -0.3, 0.024, 0.32, 12, { k: 'glossy' });
    b.cone(C.glass, 0.012, 0.09, -0.3, 0.024, 0.32, 6, { k: 'glass' });
    b.cyl(C.stoneLight, 0.06, 0.065, 0.025, 0.3, 0, 0.32, 12);
    b.cyl(C.water, 0.05, 0.05, 0.004, 0.3, 0.024, 0.32, 12, { k: 'glossy' });
    b.cone(C.glass, 0.012, 0.09, 0.3, 0.024, 0.32, 6, { k: 'glass' });
    for (const s of [-1, 1]) {
      b.box(C.leafDark, 0.2, 0.03, 0.03, s * 0.3, 0, 0.42);
      lamp(b, s * 0.17, 0.4, 0.14);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Ruins & rocket                                                      */
/* ------------------------------------------------------------------ */
function buildRuins(b) {
  const r = b.rand;
  b.cyl(C.dirt, 0.4, 0.42, 0.01, 0, 0, 0, 12);
  b.push(0, 0.01, 0);
  b.box(C.stoneDark, 0.6, 0.025, 0.46, 0, 0, -0.04, 0.12);
  b.box(C.stone, 0.5, 0.025, 0.36, 0.01, 0.025, -0.05, 0.12);
  b.box(C.stoneLight, 0.16, 0.012, 0.12, 0.1, 0.05, 0.02, 0.5);
  // columns
  const cols = [[-0.22, -0.18, 0.3, true], [-0.06, -0.2, 0.2, false], [0.12, -0.2, 0.34, true], [0.26, -0.14, 0.11, false], [-0.24, 0.06, 0.13, false], [0.24, 0.08, 0.24, false]];
  for (const [x, z, h, cap] of cols) {
    b.box(C.stone, 0.085, 0.02, 0.085, x, 0.05, z, r() * 0.3);
    b.cyl(C.stoneLight, 0.03, 0.034, h, x, 0.07, z, 8);
    if (cap) b.box(C.stoneLight, 0.085, 0.022, 0.085, x, 0.07 + h, z, r() * 0.2);
    else b.cyl(C.stone, 0.022, 0.03, 0.02, x, 0.07 + h, z, 5, { ry: r() * 3, rz: 0.2 });
    if (r() > 0.4) b.dome(C.moss, 0.03, x + 0.01, 0.07 + h + (cap ? 0.02 : 0.012), z, { ws: 6, hs: 3, s: [1.1, 0.4, 1] });
  }
  // lintel across two capped columns (broken, leaning)
  b.box(C.stone, 0.2, 0.04, 0.07, -0.13, 0.392, -0.185, { rz: 0.0 });
  b.box(C.stoneLight, 0.14, 0.04, 0.07, 0.05, 0.25, -0.2, { rz: -0.9 });
  // fallen column drums
  b.hcyl(C.stoneLight, 0.032, 0.13, 0.02, 0.092, 0.14, 0.5, 8);
  b.hcyl(C.stone, 0.032, 0.09, 0.15, 0.034, 0.23, 0.75, 8);
  b.hcyl(C.stoneLight, 0.03, 0.07, -0.12, 0.034, 0.3, -0.4, 8);
  // blocks
  b.box(C.stone, 0.1, 0.06, 0.07, -0.3, 0, 0.27, 0.4);
  b.box(C.stoneDark, 0.08, 0.05, 0.06, 0.34, 0, 0.26, -0.3);
  b.box(C.stoneLight, 0.07, 0.045, 0.05, 0.36, 0, -0.3, 0.7);
  b.box(C.stone, 0.09, 0.05, 0.06, -0.36, 0, -0.26, { ry: 0.2, rz: 0.15 });
  b.rock(C.stoneDark, 0.05, -0.02, 0, 0.36, [1, 0.7, 1]);
  b.rock(C.stone, 0.035, 0.26, 0, 0.36, [1, 0.7, 1]);
  b.rock(C.stoneDark, 0.04, -0.38, 0, 0.1, [1, 0.7, 1]);
  // moss + vegetation
  b.dome(C.moss, 0.07, -0.1, 0.05, 0.0, { ws: 7, hs: 3, s: [1.3, 0.2, 1] });
  b.dome(C.moss, 0.05, 0.2, 0.05, -0.08, { ws: 7, hs: 3, s: [1.2, 0.25, 1] });
  b.dome(C.moss, 0.04, -0.3, 0.06, 0.27, { ws: 6, hs: 3, s: [1.2, 0.3, 1] });
  b.dome(C.grassDark, 0.06, 0.3, 0, 0.16, { ws: 6, hs: 3, s: [1, 0.4, 1] });
  bush(b, -0.34, -0.06, 0.8, 0, C.moss);
  bush(b, 0.1, 0.36, 0.7, 0, C.leafDark);
  for (const [x, z] of [[-0.18, 0.34], [0.38, 0.02], [-0.4, -0.34], [0.2, -0.36]]) {
    b.cone(C.grassDark, 0.012, 0.05, x, 0, z, 4);
    b.cone(C.grass, 0.01, 0.04, x + 0.015, 0, z + 0.008, 4);
  }
  b.beam(C.leafDark, 0.008, [0.12, 0.07, -0.168], [0.13, 0.3, -0.17]);
  b.beam(C.moss, 0.008, [0.105, 0.07, -0.168], [0.1, 0.2, -0.168]);
  b.pop();
}

function buildRocket(b) {
  const W = { k: 'smooth' }, Mt = { k: 'metal' };
  // launch stool legs + engines
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    b.cone(C.iron, 0.03, 0.06, Math.cos(a) * 0.035, 0, Math.sin(a) * 0.035, 8, { k: 'metal' });
  }
  b.cone(C.steelDark, 0.034, 0.07, 0, 0, 0, 10, Mt);
  b.cyl(C.steelDark, 0.08, 0.07, 0.03, 0, 0.055, 0, 14, Mt);
  // first stage
  b.cyl(C.white, 0.08, 0.08, 0.62, 0, 0.085, 0, 16, W);
  b.cyl(C.black, 0.0815, 0.0815, 0.03, 0, 0.1, 0, 16, W);
  b.cyl(C.red, 0.0815, 0.0815, 0.04, 0, 0.42, 0, 16, W);
  b.cyl(C.black, 0.0815, 0.0815, 0.012, 0, 0.6, 0, 16, W);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    b.box(C.black, 0.014, 0.18, 0.003, Math.sin(a) * 0.081, 0.2, Math.cos(a) * 0.081, { ry: a, k: 'smooth' });
  }
  // interstage
  b.cyl(C.steelDark, 0.066, 0.08, 0.05, 0, 0.705, 0, 16, Mt);
  // second stage
  b.cyl(C.white, 0.066, 0.066, 0.36, 0, 0.755, 0, 16, W);
  b.cyl(C.blue, 0.0672, 0.0672, 0.03, 0, 0.98, 0, 16, W);
  b.cyl(C.black, 0.0672, 0.0672, 0.01, 0, 1.08, 0, 16, W);
  // crew section + fairing
  b.cyl(C.offwhite, 0.074, 0.066, 0.04, 0, 1.115, 0, 16, W);
  b.cyl(C.white, 0.074, 0.074, 0.14, 0, 1.155, 0, 16, W);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.cyl(C.glassDark, 0.011, 0.011, 0.006, Math.sin(a) * 0.074, 1.235, Math.cos(a) * 0.074, 8, { rx: HP, ry: a, c: true, k: 'window' });
  }
  b.lathe(C.white, [[0.074, 0], [0.07, 0.07], [0.056, 0.14], [0.035, 0.2], [0.014, 0.245], [0, 0.255]], 0, 1.295, 0, 16, W);
  b.cyl(C.red, 0.0585, 0.0715, 0.02, 0, 1.36, 0, 16, W);
  b.beam(C.steel, 0.008, [0, 1.54, 0], [0, 1.6, 0], Mt);
  // fins
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    b.push(0, 0, 0, a);
    b.wedge(C.red, 0.012, 0.2, 0.075, 0, 0.07, 0.08 + 0.0375, { k: 'smooth' });
    b.pop();
  }
  // boosters
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const x = Math.sin(a) * 0.112, z = Math.cos(a) * 0.112;
    b.cone(C.steelDark, 0.026, 0.05, x, 0.01, z, 8, Mt);
    b.cyl(C.offwhite, 0.032, 0.032, 0.42, x, 0.05, z, 10, W);
    b.cone(C.red, 0.032, 0.09, x, 0.47, z, 10, W);
    b.cyl(C.black, 0.0328, 0.0328, 0.016, x, 0.14, z, 10, W);
    b.box(C.steelDark, 0.016, 0.014, 0.03, Math.sin(a) * 0.09, 0.4, Math.cos(a) * 0.09, { ry: a, k: 'metal' });
    b.box(C.steelDark, 0.016, 0.014, 0.03, Math.sin(a) * 0.09, 0.12, Math.cos(a) * 0.09, { ry: a, k: 'metal' });
  }
}

/* ------------------------------------------------------------------ */
/* Blueprint cache + instancing                                        */
/* ------------------------------------------------------------------ */
const CACHE = new Map();

function blueprint(key, fn) {
  let bp = CACHE.get(key);
  if (!bp) {
    const b = new Builder(hashStr(key));
    fn(b);
    bp = b.finish();
    CACHE.set(key, bp);
  }
  return bp;
}

function mkMesh(m) {
  const mesh = new THREE.Mesh(m.geo, MATS[m.k] || MATS.matte);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function instantiate(bp, name) {
  const g = new THREE.Group();
  g.name = name;
  for (const m of bp.meshes) g.add(mkMesh(m));
  g.userData.smoke = bp.smoke.map((v) => v.clone());
  g.userData.spin = [];
  for (const s of bp.subs) {
    let obj;
    if (s.meshes.length === 1) obj = mkMesh(s.meshes[0]);
    else {
      obj = new THREE.Group();
      for (const m of s.meshes) obj.add(mkMesh(m));
    }
    obj.position.set(s.pos[0], s.pos[1], s.pos[2]);
    g.add(obj);
    if (s.type === 'spin') g.userData.spin.push({ obj, axis: s.axis, speed: s.speed });
    else if (s.type === 'fire') g.userData.fire = obj;
  }
  if (bp.extra.pad) g.userData.pad = new THREE.Vector3(bp.extra.pad[0], bp.extra.pad[1], bp.extra.pad[2]);
  return g;
}

function fallback(b) {
  b.box(0x888888, 0.6, 0.4, 0.6, 0, 0, 0);
}

export const MODEL_IDS = Object.keys(BUILDERS);

export function createBuildingModel(id) {
  try {
    const fn = Object.prototype.hasOwnProperty.call(BUILDERS, id) ? BUILDERS[id] : null;
    if (fn) return instantiate(blueprint(id, fn), id);
  } catch (err) {
    if (typeof console !== 'undefined') console.warn('[models] failed to build', id, err);
  }
  return instantiate(blueprint('_fallback', fallback), String(id));
}

export function createRuins() {
  return instantiate(blueprint('_ruins', buildRuins), 'ruins');
}

export function createRocket() {
  return instantiate(blueprint('_rocket', buildRocket), 'rocket');
}
