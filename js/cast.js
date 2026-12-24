// 物語の登場人物。航（主人公）・美咲（妻）・陽菜（娘）。
// 顔は「頭の形の関数」を彫って作り、目・まぶた・眉・口を別々に動かして表情をつける。
// 頭：あごの下〜頭頂がおよそ 1。+Z が正面。体：メートル単位。
import * as THREE from 'three';
import { ready } from './human.js';
import { createHuman, eraBeard } from './wardrobe.js';

const { sin, cos, PI, exp, abs, min, max, hypot, sqrt, sign } = Math, TAU = PI * 2;
const sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const LOOKS = {
  wataru: { w: 0.365, h: 0.5, d: 0.415, jaw: 0.24, square: 0.17, chin: 0.04, nose: 1, cheek: 0.012, eyeR: 0.082, eyeX: 0.15, eyeY: 0.005, skin: '#efbf9b', blush: '#de9478', lip: '#b56a58', hair: '#2e2420', iris: '#7a4a26', brow: 1, lash: 0 },
  misaki: { w: 0.352, h: 0.475, d: 0.405, jaw: 0.3, square: 0.1, chin: 0.016, nose: 0.3, cheek: 0.024, eyeR: 0.105, eyeX: 0.157, eyeY: -0.03, skin: '#f9d3b8', blush: '#f08f84', lip: '#dc6f72', hair: '#5a3826', iris: '#8a5a32', brow: 0.3, lash: 1, big: 1.5 },
  hina: { w: 0.4, h: 0.455, d: 0.415, jaw: 0.2, square: 0.2, chin: 0.0, nose: 0.14, cheek: 0.045, eyeR: 0.124, eyeX: 0.176, eyeY: -0.075, skin: '#fcd8bd', blush: '#f58a80', lip: '#e07a76', hair: '#4c3025', iris: '#7d4e2a', brow: 0.2, lash: 1, big: 1.58 },
};

/** 頭の形：単位ベクトル d の向きの、皮膚の点 */
function skull(L, d, out = V(), age = 0) {
  let x = d.x * L.w, y = d.y * L.h, z = d.z > 0 ? Math.pow(d.z, 0.88) * L.d : d.z * (L.d + 0.03);
  const low = sm(0.02, -0.5, y), f = sm(0.0, 0.5, d.z);
  x *= (1 - L.jaw * Math.pow(low, 1.25) - 0.05 * sm(0.12, 0.5, y)) * (1 + L.square * exp(-(((y + 0.34) / 0.12) ** 2)));
  if (z < 0) z *= 1 - 0.42 * low; else z *= 1 - 0.09 * low;
  const g = (cx, cy, sx, sy) => exp(-(((abs(x) - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
  const N = L.nose;
  z += f * (0.016 * L.brow * g(0.12, 0.1, 0.12, 0.035) - 0.05 * g(L.eyeX, L.eyeY, 0.085, 0.066)
    + N * (0.036 * g(0, 0.0, 0.03, 0.1) + 0.082 * g(0, -0.105, 0.036, 0.055) + 0.032 * g(0.036, -0.128, 0.022, 0.024)) + (1 - N) * 0.035 * g(0, -0.115, 0.034, 0.034)
    + L.cheek * g(0.2, -0.14, 0.1, 0.09) + 0.02 * g(0, -0.245, 0.11, 0.06) + L.chin * g(0, -0.41, 0.085, 0.055)
    - 0.012 * g(0, -0.33, 0.07, 0.022) - age * 0.03 * g(0.21, -0.2, 0.06, 0.09) - age * 0.014 * g(0.125, -0.17, 0.018, 0.06));
  x += sign(x) * L.cheek * 0.8 * g(0.27, -0.13, 0.1, 0.1) * sm(-0.2, 0.3, d.z);
  return out.set(x, y, z);
}

// ---------- 面の部品 ----------
export class Shape {
  p = []; c = []; i = []; col = new THREE.Color();
  v(x, y, z, c) { this.col.set(c); this.p.push(x, y, z); this.c.push(this.col.r, this.col.g, this.col.b); return this.p.length / 3 - 1; }
  /** 輪の列をつないで筒にする。closed=false なら帯 */
  loft(rings, color, closed = true, capA = true, capB = true) {
    const n = rings[0].length, base = this.p.length / 3, C = typeof color === 'function' ? color : () => color;
    rings.forEach((r, k) => r.forEach((q, j) => this.v(q.x, q.y, q.z, C(k / (rings.length - 1), j / n, q))));
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < (closed ? n : n - 1); j++) { const a = base + k * n + j, b = base + k * n + (j + 1) % n; this.i.push(a, b, b + n, a, b + n, a + n); }
    const cap = (k, flip) => { const m = V(); rings[k].forEach((q) => m.add(q)); m.divideScalar(n); const o = this.v(m.x, m.y, m.z, C(k ? 1 : 0, 0, m)); for (let j = 0; j < n; j++) { const a = base + k * n + j, b = base + k * n + (j + 1) % n; flip ? this.i.push(o, b, a) : this.i.push(o, a, b); } };
    if (closed && capA) cap(0, true); if (closed && capB) cap(rings.length - 1, false);
    return this;
  }
  /** 曲線に沿った筒。w,t は 0〜1 の位置での幅と厚み */
  tube(pts, w, t, color, n = 7, up = V(0, 0, 1), seg = 0) {
    const cv = new THREE.CatmullRomCurve3(pts), S = seg || max(4, pts.length * 3), rings = [], tan = V(), side = V(), nor = V();
    const W = typeof w === 'function' ? w : () => w, T = typeof t === 'function' ? t : () => t;
    for (let k = 0; k <= S; k++) { const u = k / S, o = cv.getPoint(u); cv.getTangent(u, tan); side.crossVectors(up, tan); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); nor.crossVectors(tan, side).normalize();
      const r = []; for (let j = 0; j < n; j++) { const a = (j / n) * TAU; r.push(o.clone().addScaledVector(side, cos(a) * W(u)).addScaledVector(nor, sin(a) * T(u))); } rings.push(r); }
    return this.loft(rings, color);
  }
  /** y の断面 [y, 横, 奥行き, zずれ, xずれ, 角ばり] を積む */
  stack(secs, color, n = 20, a0 = 0, a1 = TAU, capA = true, capB = true) {
    const closed = a1 - a0 > TAU - 1e-4, m = closed ? n : n + 1;
    return this.loft(secs.map(([y, rx, rz = rx, dz = 0, dx = 0, sq = 1]) => Array.from({ length: m }, (_, j) => { const a = a0 + (a1 - a0) * j / n, s = sin(a), c = cos(a); return V(dx + sign(s) * Math.pow(abs(s), sq) * rx, y, dz + sign(c) * Math.pow(abs(c), sq) * rz); })), color, closed, capA, capB);
  }
  ball(x, y, z, rx, ry, rz, color, n = 12, m = 8) { const R = []; for (let k = 0; k <= m; k++) { const f = -PI / 2 + PI * max(0.02, min(0.98, k / m)); R.push(Array.from({ length: n }, (_, j) => V(x + sin(j / n * TAU) * cos(f) * rx, y + sin(f) * ry, z + cos(j / n * TAU) * cos(f) * rz))); } return this.loft(R, color); }
  box(x, y, z, w, h, d, color, r = 0.2) { const b = min(w, h, d) * r * 0.5; const q = (yy, k) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([sx, sz]) => { const X = w / 2 * k, Z = d / 2 * k; const A = V(x + sx * X, yy, z + sz * (Z - b)), B = V(x + sx * (X - b), yy, z + sz * Z); return sx * sz > 0 ? [B, A] : [A, B]; }); return this.loft([q(y - h / 2, 1 - 2 * b / max(w, d)), q(y - h / 2 + b, 1), q(y + h / 2 - b, 1), q(y + h / 2, 1 - 2 * b / max(w, d))], color); }
  geo(flat = false) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
  }
}

// ---------- 頭 ----------
/** 皮膚。q は細かさ（1 = 接写、0.3 = 盤面） */
function skinShape(L, q, age) {
  const S = new Shape(), nu = max(14, Math.round(104 * q)), nv = max(11, Math.round(80 * q)), d = V(), o = V(), base = new THREE.Color(L.skin), bl = new THREE.Color(L.blush), c = new THREE.Color();
  const rings = [];
  for (let k = 0; k <= nv; k++) { const f = -PI / 2 + PI * max(0.004, min(0.996, k / nv)), r = []; for (let j = 0; j < nu; j++) { let a = (j / nu) * TAU; a -= 0.42 * sin(a); d.set(sin(a) * cos(f), sin(f), cos(a) * cos(f)); r.push(skull(L, d, o, age).clone()); } rings.push(r); }
  return S.loft(rings, (_, __, p) => {
    const g = (cx, cy, s) => exp(-((abs(p.x) - cx) ** 2 + (p.y - cy) ** 2) / (s * s)) * (p.z > 0 ? 1 : 0);
    c.copy(base).lerp(bl, (L.big ? 0.62 : 0.45) * g(L.big ? 0.225 : 0.2, L.big ? -0.155 : -0.12, L.big ? 0.078 : 0.09) + (L.big ? 0.16 : 0.4) * g(0, -0.12, 0.045) + 0.12 * g(L.eyeX, L.eyeY, 0.12));
    const dk = 1 - 0.1 * g(L.eyeX, L.eyeY - 0.06, 0.05) * (0.5 + age * 2) - 0.12 * age * g(0.125, -0.17, 0.03); return c.multiplyScalar(dk);
  });
}
/** 顔の表面の奥行き（x,y → z）。口や眉を貼るのに使う */
function surface(L, age) {
  const N = 72, H = new Float32Array(N * N).fill(-9), d = V(), o = V();
  for (let a = -1.35; a <= 1.35; a += 0.012) for (let f = -1.35; f <= 1.2; f += 0.012) { d.set(sin(a) * cos(f), sin(f), cos(a) * cos(f)); skull(L, d, o, age); const i = Math.round((o.x + 0.45) / 0.9 * (N - 1)), j = Math.round((o.y + 0.55) / 1.1 * (N - 1)), k = j * N + i; if (i >= 0 && i < N && j >= 0 && j < N && o.z > H[k]) H[k] = o.z; }
  return (x, y) => { const u = max(0, min(N - 1.01, (x + 0.45) / 0.9 * (N - 1))), v = max(0, min(N - 1.01, (y + 0.55) / 1.1 * (N - 1))), i = u | 0, j = v | 0, s = u - i, t = v - j, h = (a, b) => H[b * N + a] > -8 ? H[b * N + a] : 0; return mix(mix(h(i, j), h(i + 1, j), s), mix(h(i, j + 1), h(i + 1, j + 1), s), t); };
}

const jitter = (col, k, amt = 0.045) => new THREE.Color(col).offsetHSL((rnd(k) - 0.5) * 0.008, 0, (rnd(k + 9) - 0.5) * amt);
/** 髪の束：根元 a から先 b へ、外へふくらむ弧 */
function lock(S, L, a, b, lift, w, color, k = 0, n = 6, dip = 0) {
  const A = V(...a), B = V(...b), m1 = A.clone().lerp(B, 0.33), m2 = A.clone().lerp(B, 0.7), out = (p, l) => { const e = V(p.x / L.w, p.y / L.h, p.z / L.d), r = e.length(); if (r < 1) p.multiplyScalar(1 / max(r, 0.5)); return p.addScaledVector(e.normalize(), l); };
  out(m1, lift); out(m2, lift * 0.75); m2.y -= dip;
  const mid = A.clone().add(B).multiplyScalar(0.5).normalize(), c0 = jitter(color, k), c1 = c0.clone().offsetHSL(0, 0.02, 0.055), c = new THREE.Color();
  S.tube([A, m1, m2, B], (u) => w * (0.55 + 0.45 * sin(min(1, u * 1.6) * PI / 2)) * (1 - Math.pow(u, 3.2) * 0.93), (u) => w * 0.42 * (1 - Math.pow(u, 3) * 0.9), (u, j) => c.copy(c0).lerp(c1, sin(u * PI) * (0.5 + 0.5 * sin(j * TAU))).clone(), n, mid, n > 6 && L.big ? 16 : n > 5 ? 9 : 5);
}
/** 頭皮をおおう髪の土台。line(経度) は生え際の高さ */
function cap(S, L, line, thick, color, q) {
  const nu = max(16, Math.round(64 * q)), nv = max(10, Math.round(40 * q)), rings = [], d = V(), o = V();
  for (let k = 0; k <= nv; k++) { const f = mix(-0.75, PI / 2 * 0.996, k / nv), r = []; for (let j = 0; j < nu; j++) { const a = j / nu * TAU; d.set(sin(a) * cos(f), sin(f), cos(a) * cos(f)); skull(L, d, o); const e = sm(-0.02, 0.07, o.y - line(a > PI ? TAU - a : a)); r.push(o.clone().addScaledVector(d, e * thick - (1 - e) * 0.03)); } rings.push(r); }
  const c0 = new THREE.Color(color), c1 = c0.clone().offsetHSL(0, 0, 0.03); S.loft(rings, (u, j) => (Math.floor(j * 40) % 2 ? c0 : c1), true, false, true);
}

/** 航の髪とひげ。era 0〜7 で白くなり、生え際が上がる */
export const AGES = [
  { hair: '#2e2420', gray: 0, beard: 0, age: 0, recede: 0 }, { hair: '#382b26', gray: 0.05, beard: 0.25, age: 0.1, recede: 0 },
  { hair: '#4b4043', gray: 0.2, beard: 0.5, age: 0.25, recede: 0.02 }, { hair: '#7e7b80', gray: 0.5, beard: 0.7, age: 0.45, recede: 0.05 },
  { hair: '#b0aeac', gray: 0.7, beard: 0.6, age: 0.6, recede: 0.08 }, { hair: '#d4d2ce', gray: 0.85, beard: 0.35, age: 0.75, recede: 0.11 },
  { hair: '#d8d5cf', gray: 1, beard: 1, age: 0.9, recede: 0.14 }, { hair: '#dad7d1', gray: 1, beard: 1, age: 1, recede: 0.15 },
];
function wataruHair(S, L, era, q) {
  const A = AGES[era], h = L === LOOKS.wataru || L.hair === LOOKS.wataru.hair ? A.hair : L.hair, rc = A.recede, n = q > 0.6 ? 7 : 5, few = q < 0.6;
  cap(S, L, (a) => { const f = cos(a); return f > 0.55 ? 0.27 + rc : f > -0.1 ? mix(0.02, 0.27 + rc, sm(0.1, 0.55, f)) : mix(-0.27, 0.02, sm(-0.75, -0.1, f)); }, 0.05, h, q);
  let k = 1; const P = 0.13, step = few ? 2 : 1;
  /* 前髪：左の分け目から右へ流し、額にかかる */
  for (let i = 0; i < 11; i += step) { const u = i / 10, x = mix(P - 0.02, -0.33, u); lock(S, L, [P - 0.05 * u, 0.5 - rc * 0.3, 0.2 - 0.18 * u], [x - 0.05, 0.25 + rc - 0.13 * u * u + 0.03 * rnd(k), 0.41 - 0.2 * u * u], 0.1 + 0.03 * rnd(k + 3), few ? 0.085 : 0.062, h, k++, n); }
  for (let i = 0; i < 9; i += step) { const u = i / 8; lock(S, L, [P - 0.03, 0.51, 0.12 - 0.3 * u], [-0.37 + 0.02 * rnd(k), 0.14 - 0.06 * rnd(k + 1), 0.24 - 0.42 * u], 0.1 + 0.03 * rnd(k), few ? 0.09 : 0.068, h, k++, n); }
  /* 分け目の反対側 */
  for (let i = 0; i < 8; i += step) { const u = i / 7; lock(S, L, [P + 0.01, 0.49, 0.22 - 0.4 * u], [0.36 + 0.015 * rnd(k), 0.13 - 0.05 * rnd(k + 1), 0.27 - 0.46 * u], 0.07 + 0.02 * rnd(k), few ? 0.085 : 0.062, h, k++, n); }
  /* 横と後ろ */
  for (const s of [-1, 1]) for (let i = 0; i < 6; i += step) { const u = i / 5; lock(S, L, [s * 0.33, 0.2, 0.16 - 0.34 * u], [s * (0.36 - 0.06 * u), -0.06 - 0.13 * u, 0.13 - 0.42 * u], 0.035, few ? 0.075 : 0.055, h, k++, n); }
  for (let i = 0; i < 13; i += step) { const u = i / 12 * 2 - 1; lock(S, L, [u * 0.22, 0.4, -0.27], [u * 0.25, -0.3 - 0.04 * rnd(k), -0.29 + 0.1 * abs(u)], 0.055, few ? 0.1 : 0.07, h, k++, n); }
  /* つむじのはね */
  if (!few) for (let i = 0; i < 5; i++) lock(S, L, [0.02 + 0.05 * i - 0.1, 0.49, -0.16], [0.06 * i - 0.13, 0.6 - 0.02 * i, -0.33 + 0.03 * i], 0.05, 0.035, h, k++, n);
  /* ひげ：顎の輪郭に沿う厚みの面を作り、その上に毛束を流す。短いうちは肌に近い色の無精ひげ */
  if (A.beard) { const b = A.beard, bh = new THREE.Color(L.skin).lerp(new THREE.Color(h), 0.62 + 0.38 * min(1, b * 1.8)), W = 1.62;
    const at = (a, v, o = 0) => { const q = abs(a), up = mix(-0.66, -0.47, sm(0.12, 0.42, q)) + 0.52 * sm(0.75, 1.5, q), lo = mix(-1.4, -0.62, sm(0.35, 1.5, q)), f = mix(up, lo, v), c = cos(f), p = skull(L, V(sin(a) * c, sin(f), cos(a) * c), V(), A.age), n = V(p.x, p.y * 0.8, p.z).normalize(), mid = Math.pow(max(0, cos(a)), 1.6);
      p.addScaledVector(n, o + (0.006 + 0.04 * b) * sin(PI * min(1, 0.06 + v * 0.8)) * (1 - 0.45 * sm(0.9, 1.6, q))); p.y -= 0.26 * b * mid * v * v; p.z += 0.09 * b * mid * v; p.x *= 1 - 0.3 * b * mid * v * v; return p; };
    S.loft(Array.from({ length: 9 }, (_, r) => Array.from({ length: 41 }, (_, i) => at((i / 20 - 1) * W, r / 8))), (u, j) => bh.clone().multiplyScalar(0.9 + 0.08 * sin(j * 2.1)), false);
    const m = few ? 11 : 31; for (let row = 0; row < 3; row++) for (let i = 0; i < m; i++) { const a = ((i + (row % 2) * 0.5) / (m - 0.5) * 2 - 1) * W * 0.97, v0 = 0.05 + row * 0.27 + (few ? 0 : 0.07 * (rnd(k + 5) - 0.5)), p = at(a, v0, few ? 0.001 : -0.022), e = at(a * 0.97, min(1.08, v0 + 0.36 + 0.06 * rnd(k)), 0.006 + 0.008 * b); lock(S, L, [p.x, p.y, p.z], [e.x, e.y, e.z], 0.004 + 0.006 * b, (few ? 0.05 : 0.026) * (0.8 + 0.3 * b), bh, k++, 5); }
    if (!few) for (let i = 0; i < 64; i++) { const a = (i / 63 * 2 - 1) * W * 0.96, p = at(a, 0.02 + 0.05 * rnd(k), -0.012), e = at(a * 0.985, 0.2 + 0.14 * rnd(k + 2), 0.004 + 0.008 * b); lock(S, L, [p.x, p.y + 0.012 * rnd(k + 4), p.z], [e.x, e.y, e.z], 0.003, 0.0105, bh, k++, 5); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const f = (x, y) => { const p = skull(L, V(x / L.w, y / L.h, sqrt(max(0, 1 - (x / L.w) ** 2 - (y / L.h) ** 2))), V(), A.age); return [p.x, p.y, p.z + 0.008 + 0.012 * b]; }; lock(S, L, f(s * (0.012 + 0.026 * i), -0.19 - 0.006 * i), f(s * (0.07 + 0.026 * i), -0.232 - 0.03 * b - 0.012 * i), 0.006, 0.019 + 0.007 * b, bh, k++, 5); } }
}
function misakiHair(S, L) {
  const h = L.hair; cap(S, L, (a) => { const f = cos(a); return f > 0.5 ? 0.33 : mix(-0.35, 0.33, sm(-0.2, 0.5, f)); }, 0.06, h, 1); let k = 40;
  for (let i = 0; i < 10; i++) { const u = i / 9; lock(S, L, [-0.06, 0.5, 0.24 - 0.12 * u], [0.12 + 0.24 * u, 0.17 - 0.22 * u, 0.42 - 0.2 * u], 0.08, 0.06, h, k++, 7); }
  for (let i = 0; i < 6; i++) { const u = i / 5; lock(S, L, [-0.07, 0.5, 0.22 - 0.1 * u], [-0.17 - 0.2 * u, 0.2 - 0.2 * u, 0.38 - 0.18 * u], 0.06, 0.058, h, k++, 7); }
  /* 肩まで流れる長い髪 */
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 8; lock(S, L, [s * 0.16, 0.47, 0.15 - 0.4 * u], [s * (0.33 - 0.08 * u), -0.72 - 0.12 * rnd(k), 0.02 - 0.3 * u], 0.12, 0.068, h, k++, 7); }
  for (let i = 0; i < 11; i++) { const u = i / 10 * 2 - 1; lock(S, L, [u * 0.2, 0.42, -0.26], [u * 0.3, -0.8 + 0.05 * rnd(k), -0.32], 0.13, 0.085, h, k++, 7); }
}
function hinaHair(S, L) {
  const h = L.hair; cap(S, L, (a) => { const f = cos(a); return f > 0.45 ? 0.2 : mix(-0.3, 0.2, sm(-0.1, 0.45, f)); }, 0.065, h, 1); let k = 80;
  for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1; lock(S, L, [u * 0.1, 0.49, 0.2], [u * 0.33, 0.115 - 0.05 * u * u + 0.02 * rnd(k), 0.43 - 0.17 * u * u], 0.085, 0.058, h, k++, 7); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const u = i / 7; lock(S, L, [s * 0.18, 0.45, 0.16 - 0.38 * u], [s * (0.4 - 0.1 * u), -0.32 - 0.04 * rnd(k), 0.2 - 0.45 * u], 0.12, 0.075, h, k++, 7); }
  for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; lock(S, L, [u * 0.2, 0.42, -0.26], [u * 0.3, -0.37, -0.28], 0.11, 0.09, h, k++, 7); }
  /* 赤いリボンの髪留め */
  const R = '#e2383f', x = 0.335, y = 0.34, z = 0.3; for (const s of [-1, 1]) S.tube([V(x + 0.02, y, z + 0.03), V(x + 0.05 - s * 0.03, y + s * 0.07 + 0.02, z + 0.06), V(x + 0.05 - s * 0.05, y + s * 0.13 + 0.02, z + 0.03)], (u) => 0.02 + 0.05 * u, 0.02, R, 7, V(0.7, 0, 0.7)); S.ball(x + 0.035, y, z + 0.055, 0.035, 0.035, 0.035, '#c02530', 8, 6);
}

let eyeTex = {};
function irisTexture(col, big = 1) {
  const key = col + big; if (eyeTex[key]) return eyeTex[key]; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const wg = g.createRadialGradient(128, 128, 20, 128, 128, 128); wg.addColorStop(0, '#fffdf8'); wg.addColorStop(0.6, '#f6f0ea'); wg.addColorStop(1, '#d9bfb4'); g.fillStyle = wg; g.fillRect(0, 0, 256, 256);
  const C = new THREE.Color(col), hx = (k) => '#' + C.clone().offsetHSL(0, 0, k).getHexString(), R = 58 * big, ig = g.createRadialGradient(128, 142, 6, 128, 128, R); ig.addColorStop(0, hx(big > 1 ? 0.26 : 0.2)); ig.addColorStop(0.65, hx(big > 1 ? 0.06 : 0.02)); ig.addColorStop(1, hx(-0.17)); g.fillStyle = ig; g.beginPath(); g.arc(128, 128, R, 0, 7); g.fill();
  g.strokeStyle = hx(0.12); g.globalAlpha = 0.35; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; g.beginPath(); g.moveTo(128 + cos(a) * 26, 128 + sin(a) * 26); g.lineTo(128 + cos(a) * 50 * big, 128 + sin(a) * 50 * big); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#0c0a0c'; g.beginPath(); g.arc(128, 128, 27 * (big > 1 ? 1.22 : 1), 0, 7); g.fill(); if (big > 1) { g.globalAlpha = 0.32; g.fillStyle = '#ffe2b8'; g.beginPath(); g.ellipse(128, 170, 34, 17, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (eyeTex[key] = t);
}
const M = (o) => new THREE.MeshStandardMaterial(o);
const skinM = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9a78') });
const clothM = () => M({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });

function glassesShape(L, surf, q = 1) {
  const S = new Shape(), c = '#1c1b22', z = surf(0, 0.03) + 0.075, w = 0.122, h = 0.098, r = q > 0.6 ? 0.0115 : 0.017, n = q > 0.6 ? 36 : 12;
  for (const s of [-1, 1]) { const cx = s * (L.eyeX + 0.004), cy = L.eyeY - 0.008, pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, X = sign(cos(a)) * Math.pow(abs(cos(a)), 0.62) * w, Y = sign(sin(a)) * Math.pow(abs(sin(a)), 0.62) * h; pts.push(V(cx + X, cy + Y * (Y > 0 ? 1.02 : 1), z - 0.055 * Math.pow(abs(cx + X) / 0.3, 2))); }
    const rings = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], t = b.clone().sub(a).normalize(), o = V().crossVectors(t, V(0, 0, 1)).normalize(); const R = r * (p.y > cy + 0.04 ? 1.5 : 1); return Array.from({ length: q > 0.6 ? 8 : 4 }, (_, j) => p.clone().addScaledVector(o, cos(j / (q > 0.6 ? 8 : 4) * TAU) * R).add(V(0, 0, sin(j / (q > 0.6 ? 8 : 4) * TAU) * r))); });
    S.loft([...rings, rings[0]], c, true, false, false);
    const ex = s * (L.eyeX + w), ez = z - 0.055 * Math.pow((L.eyeX + w) / 0.3, 2); S.tube([V(ex, cy + 0.045, ez), V(s * (L.w + 0.018), cy + 0.05, ez - 0.13), V(s * (L.w + 0.022), cy + 0.045, 0.0), V(s * (L.w + 0.01), cy - 0.02, -0.08)], r * 1.15, r * 0.9, c, q > 0.6 ? 7 : 4, V(1, 0, 0)); }
  S.tube([V(-0.04, L.eyeY + 0.03, z - 0.005), V(0, L.eyeY + 0.042, z + 0.008), V(0.04, L.eyeY + 0.03, z - 0.005)], r, r, c, q > 0.6 ? 7 : 4, V(0, 0, 1)); return S;
}
function earShape(S, L, age) { for (const s of [-1, 1]) { const x = s * (L.w - 0.012), c = new THREE.Color(L.skin).lerp(new THREE.Color(L.blush), 0.35), pts = [V(x, -0.09, 0.03), V(x + s * 0.035, -0.03, -0.005), V(x + s * 0.055, 0.05, -0.035), V(x + s * 0.035, 0.085, -0.005), V(x, 0.055, 0.035)]; S.tube(pts, 0.026, 0.02, '#' + c.getHexString(), 7, V(1, 0, 0)); S.ball(x + s * 0.012, -0.01, 0.0, 0.022, 0.06, 0.035, L.skin, 10, 6); } }

/** 接写用の頭。userData.face に表情（blink 0〜1, lookX/Y, brow 上下, sad, smile, open）を入れて update() */
export function createHead(who, { era = 0, glasses = who === 'wataru', look = null } = {}) {
  const L = { ...LOOKS[who], ...look }, A = who === 'wataru' ? { ...AGES[era], ...(look ? { hair: L.hair } : {}) } : { hair: L.hair, age: 0 }, g = new THREE.Group(), H = new THREE.Group(); H.position.y = 0.46; g.add(H);
  const add = (geo, mat, par = H) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
  const sk = skinM(), S = skinShape(L, 1, A.age); earShape(S, L, A.age); add(S.geo(), sk);
  const surf = surface(L, A.age), hs = new Shape(); (who === 'wataru' ? wataruHair(hs, L, era, 1) : who === 'misaki' ? misakiHair(hs, L) : hinaHair(hs, L));
  add(hs.geo(), M({ vertexColors: true, roughness: 0.52, side: THREE.DoubleSide }));
  /* 目：球の眼球に、上下のまぶたの殻をかぶせて回す */
  const eyes = [], ez = surf(L.eyeX, L.eyeY) - L.eyeR * 0.52;
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * L.eyeX, L.eyeY, ez); e.scale.set(1.08, 1, 0.92); H.add(e);
    const bg = new THREE.SphereGeometry(L.eyeR, 32, 24); { const p = bg.attributes.position, uv = bg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / L.eyeR * 0.5, 0.5 + p.getY(i) / L.eyeR * 0.5); }
    const ball = add(bg, new THREE.MeshPhysicalMaterial({ map: irisTexture(L.iris, L.big), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }), e); ball.castShadow = false;
    const gl = add(new THREE.SphereGeometry(L.eyeR * (L.big ? 0.17 : 0.13), 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), e); gl.position.set(L.eyeR * 0.28, L.eyeR * 0.32, L.eyeR * 0.88); gl.castShadow = false;
    const lidG = (up) => { const q = new THREE.SphereGeometry(L.eyeR * 1.055, 28, 14, 0, TAU, 0, PI / 2); if (!up) q.rotateX(PI); return q; };
    const lm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(L.skin).lerp(new THREE.Color(L.blush), L.big ? 0.12 : 0.28), roughness: 0.6, side: THREE.DoubleSide });
    const up = new THREE.Group(), lo = new THREE.Group(); e.add(up, lo); add(lidG(true), lm, up).castShadow = false; add(lidG(false), lm, lo).castShadow = false;
    /* まつげの線 */
    const ls = new Shape(), lp = []; for (let i = 0; i <= 14; i++) { const a = -1.25 + 2.5 * i / 14; lp.push(V(sin(a) * L.eyeR * 1.06, 0, cos(a) * L.eyeR * 1.06)); } ls.tube(lp, (u) => (0.006 + 0.009 * L.lash) * (0.45 + 0.55 * sin(u * PI)), (u) => 0.007 + 0.007 * L.lash, '#2a1c1a', 6, V(0, 1, 0), 18);
    if (L.lash) for (let i = 0; i < 3; i++) { const a = s * (0.85 + i * 0.17); ls.tube([V(sin(a) * L.eyeR * 1.05, 0, cos(a) * L.eyeR * 1.05), V(sin(a) * L.eyeR * 1.13, 0.004 + 0.003 * i, cos(a) * L.eyeR * 1.12), V(sin(a) * L.eyeR * 1.2, 0.012 + 0.005 * i, cos(a) * L.eyeR * 1.17)], (u) => 0.006 * (1 - u * 0.9), 0.005, '#2a1c1a', 5, V(0, 1, 0), 5); }
    add(ls.geo(), M({ vertexColors: true, roughness: 0.7 }), up).castShadow = false;
    eyes.push({ s, e, ball, up, lo, gl });
  }
  /* 眉 */
  const brows = [-1, 1].map((s) => { const b = new THREE.Group(), q = new Shape(), y = L.eyeY + (who === 'wataru' ? 0.122 : L.eyeR + 0.065); b.position.set(s * L.eyeX, y, 0); const pt = (x, dy) => V(s * x, dy, surf(s * (L.eyeX + x), y + dy) + 0.012); q.tube(L.big ? [pt(-0.062, 0.0), pt(-0.02, 0.014), pt(0.035, 0.016), pt(0.088, -0.008)] : [pt(-0.092, 0.004), pt(-0.03, 0.015), pt(0.045, 0.016), pt(0.112, who === 'wataru' ? -0.026 : -0.014)], (u) => (0.009 + 0.012 * L.brow) * (0.75 + 0.6 * u) * (1 - 0.75 * u * u), 0.011, new THREE.Color(A.hair).multiplyScalar(era > 3 ? 0.92 : 0.85), 7, V(0, 0, 1)); add(q.geo(), M({ vertexColors: true, roughness: 0.75 }), b).castShadow = false; H.add(b); return { b, s, y }; });
  /* 口：毎回、表情から形を作り直す。上唇・下唇・口の中 */
  const MN = 18, mk = (n) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array((MN + 1) * n * 3), 3)); const ix = []; for (let k = 0; k < n - 1; k++) for (let i = 0; i < MN; i++) { const a = k * (MN + 1) + i, b = a + MN + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } q.setIndex(ix); return q; };
  const lipG = [mk(4), mk(4)], inG = mk(3), lipM = new THREE.MeshPhysicalMaterial({ color: L.lip, roughness: 0.5, side: THREE.DoubleSide });
  const inner = add(inG, new THREE.MeshBasicMaterial({ color: L.big ? '#a23f3f' : '#3a1518', side: THREE.DoubleSide })); inner.castShadow = false; const lips = lipG.map((q) => { const m = add(q, lipM); m.castShadow = false; return m; });
  const my = who === 'hina' ? -0.235 : -0.245, mw = who === 'wataru' ? 0.098 : who === 'misaki' ? 0.068 : 0.06;
  if (glasses) {
    add(glassesShape(L, surf).geo(), M({ vertexColors: true, roughness: 0.3, metalness: 0.2 }));
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU, X = sign(cos(a)) * Math.pow(abs(cos(a)), 0.62) * 0.118, Y = sign(sin(a)) * Math.pow(abs(sin(a)), 0.62) * 0.094; i ? sh.lineTo(X, Y) : sh.moveTo(X, Y); } const m = add(new THREE.ShapeGeometry(sh), new THREE.MeshPhysicalMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.045, roughness: 0.05, metalness: 0, depthWrite: false })); m.castShadow = false; m.receiveShadow = false; m.position.set(s * (L.eyeX + 0.004), L.eyeY - 0.008, surf(0, 0.03) + 0.075 - 0.055 * (L.eyeX / 0.3) ** 2); m.rotation.y = s * 0.17; (g.userData.lens ||= []).push(m); }
  }
  const face = (g.userData.face = { blink: 0, lookX: 0, lookY: 0, brow: 0, sad: 0, angry: 0, smile: who === 'wataru' ? 0.08 : 0.3, open: 0, wide: 0, auto: true });
  let next = 1.5, bt = 9, key = '';
  g.userData.update = (t = 0, dt = 0) => {
    if (face.auto) { next -= dt; bt += dt; if (next < 0) { next = 2.2 + Math.random() * 3.2; bt = 0; } }
    const b = max(face.blink, face.auto ? max(0, 1 - abs(bt - 0.08) / 0.08) : 0), w = face.wide;
    for (const q of eyes) { q.ball.rotation.set(-face.lookY * 0.5, face.lookX * 0.55 + (L.big ? q.s * 0.13 : 0), 0); q.gl.position.x = L.eyeR * (0.28 + face.lookX * 0.32); q.gl.position.y = L.eyeR * (0.32 + face.lookY * 0.3); q.gl.visible = b < 0.55;
      q.up.rotation.x = mix((L.big ? -0.7 : -0.6) - 0.28 * w + 0.12 * face.smile * 0.5 + face.lookY * -0.16, 0.42, b); q.up.rotation.z = q.s * (-0.1 * face.sad + 0.13 * face.angry); q.lo.rotation.x = mix((L.big ? 0.78 : 0.62) - 0.32 * max(0, face.smile) + 0.1 * w, 0.42, b); }
    for (const q of brows) { q.b.position.y = q.y + 0.045 * face.brow + 0.012 * face.sad; q.b.rotation.z = q.s * (-0.3 * face.sad + 0.3 * face.angry); }
    const kk = face.smile.toFixed(2) + face.open.toFixed(2) + face.sad.toFixed(2); if (kk === key) return; key = kk;
    const W = mw * (1 + 0.22 * face.smile - 0.18 * face.open), op = 0.075 * face.open, P = (geo, k, i, x, y, dz) => geo.attributes.position.setXYZ(k * (MN + 1) + i, x, y, surf(x, y) + dz);
    for (let i = 0; i <= MN; i++) { const u = i / MN * 2 - 1, e = sqrt(max(0, 1 - u * u)), x = u * W, c = (0.045 * face.smile - 0.022 * face.sad) * u * u - 0.012 * face.smile, up = my + c + op * 0.45 * e, lo = my + c - op * e, cup = 0.005 * exp(-(u * u) / 0.02), tu = (who === 'wataru' ? 0.011 : 0.016) * e, tl = (who === 'wataru' ? 0.015 : 0.02) * e;
      P(lipG[0], 0, i, x, up + tu - cup + 0.001, 0.0); P(lipG[0], 1, i, x, up + tu * 0.6 - cup, 0.011 * e); P(lipG[0], 2, i, x, up + tu * 0.2, 0.012 * e); P(lipG[0], 3, i, x, up - 0.002, 0.0);
      P(lipG[1], 0, i, x, lo + 0.001, 0.0); P(lipG[1], 1, i, x, lo - tl * 0.3, 0.013 * e); P(lipG[1], 2, i, x, lo - tl * 0.75, 0.011 * e); P(lipG[1], 3, i, x, lo - tl, 0.0);
      P(inG, 0, i, x, up, 0.004); P(inG, 1, i, x, (up + lo) / 2, 0.003); P(inG, 2, i, x, lo, 0.004); }
    for (const q of [...lipG, inG]) { q.attributes.position.needsUpdate = true; q.computeVertexNormals(); q.computeBoundingSphere(); }
  };
  g.userData.update(0, 0); return g;
}

// ---------- 体 ----------
const BODY = {
  wataru: { H: 1.76, head: 0.27, sh: 0.188, chest: 0.168, waist: 0.14, hipW: 0.15, arm: 0.285, fore: 0.255, thigh: 0.45, shin: 0.43, hand: 1, coat: '#f3f0e8', shirt: '#7fa6c4', pants: '#39404f', shoe: '#33261f', tie: '#1f6f70' },
  misaki: { H: 1.62, head: 0.262, sh: 0.152, chest: 0.14, waist: 0.112, hipW: 0.148, arm: 0.26, fore: 0.235, thigh: 0.42, shin: 0.4, hand: 0.86, shirt: '#e9d9c3', pants: '#51698c', shoe: '#c9a98a' },
  hina: { H: 1.1, head: 0.25, sh: 0.104, chest: 0.104, waist: 0.1, hipW: 0.108, arm: 0.165, fore: 0.15, thigh: 0.235, shin: 0.235, hand: 0.68, shirt: '#ffd36b', pants: '#e8697b', shoe: '#ffffff' },
};
// ---------- 手 ----------
// 骨（太さの変わる線分）をなめらかに溶け合わせた距離の場から、ひと続きの皮膚の面を取り出す（surface nets）
const handCache = new Map();
function skinFromBones(bones, h, smooth) {   /* bones: [ax,ay,az, bx,by,bz, ra, rb] */
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const b of bones) for (let i = 0; i < 3; i++) { const r = max(b[6], b[7]) + h * 2.5; lo[i] = min(lo[i], b[i] - r, b[i + 3] - r); hi[i] = max(hi[i], b[i] + r, b[i + 3] + r); }
  const B = bones.map((b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return [b[0], b[1], b[2], x, y, z, 1 / max(1e-9, x * x + y * y + z * z), b[6], b[7] - b[6]]; });
  const f = (x, y, z) => { let s = 0, m = 1e9; for (const b of B) { const px = x - b[0], py = y - b[1], pz = z - b[2], u = max(0, min(1, (px * b[3] + py * b[4] + pz * b[5]) * b[6])), d = Math.hypot(px - b[3] * u, py - b[4] * u, pz - b[5] * u) - b[7] - b[8] * u; if (d < m) m = d; if (d < smooth * 7) s += exp(-d / smooth); } return s > 0 ? -smooth * Math.log(s) : m; };
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k); for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const pos = [], nor = [], ix = [], vid = new Int32Array(X * Y * Z).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { let q = 0; for (let v = 0; v < 8; v++) { c[v] = F[id(i + (v & 1), j + ((v >> 1) & 1), k + (v >> 2))]; if (c[v] < 0) q++; } if (!q || q === 8) continue; let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const u = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * u; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * u; z += (a >> 2) + ((b >> 2) - (a >> 2)) * u; m++; }
    const px = lo[0] + (i + x / m) * h, py = lo[1] + (j + y / m) * h, pz = lo[2] + (k + z / m) * h, e = h * 0.4, N = V(f(px + e, py, pz) - f(px - e, py, pz), f(px, py + e, pz) - f(px, py - e, pz), f(px, py, pz + e) - f(px, py, pz - e)).normalize(); vid[id(i, j, k)] = pos.length / 3; pos.push(px, py, pz); nor.push(N.x, N.y, N.z); }
  const quad = (a, b, c2, d, flip) => { if (flip) ix.push(a, c2, b, a, d, c2); else ix.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s); }
  return { pos, nor, ix };
}
/** 骨から手を作る。nails: [[中心, 外向き]…]。mirror で左右を反転 */
function handMesh(bones, nails, h, smooth, skin, mirror) {
  const g = new THREE.BufferGeometry(), { pos, nor, ix } = skinFromBones(bones, h, smooth), base = new THREE.Color(skin), red = base.clone().lerp(new THREE.Color('#d9705a'), 0.3), nail = base.clone().lerp(new THREE.Color('#ffe4dc'), 0.62), c = new THREE.Color(), col = [];
  for (let i = 0; i < pos.length; i += 3) { c.copy(base); let w = 0, n = 0; for (const [q, d, r] of nails) { const x = pos[i] - q[0], y = pos[i + 1] - q[1], z = pos[i + 2] - q[2], l = Math.hypot(x, y, z), up = nor[i] * d[0] + nor[i + 1] * d[1] + nor[i + 2] * d[2]; w = max(w, exp(-((l / (r * 2)) ** 2))); n = max(n, sm(r, r * 0.8, l) * sm(0.45, 0.75, up)); } c.lerp(red, w * 0.8).lerp(nail, n); col.push(c.r, c.g, c.b); }
  if (mirror) { for (let i = 0; i < pos.length; i += 3) { pos[i] *= -1; nor[i] *= -1; } for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
/** 力を抜いた手。原点は手首、-Y が指先。手のひらは体の側、親指は前 */
function handGeo(s, k, skin) {
  const key = [s, k, skin].join(); if (handCache.has(key)) return handCache.get(key).clone();
  const P = (x, y, z) => [-z * k, y * k, x * k], bones = [], nails = [], put = (a, b, ra, rb) => bones.push([...P(...a), ...P(...b), ra * k, rb * k]), fat = k < 0.8 ? 1.12 : 1;
  put([0, 0.02, 0], [0, -0.012, 0], 0.0205, 0.021);
  [[0.027, -0.086, 0.071, 0.3], [0.0095, -0.091, 0.079, 0.36], [-0.0085, -0.087, 0.073, 0.42], [-0.025, -0.077, 0.057, 0.5]].forEach(([x, y, l, curl]) => { put([x * 0.5, -0.012, 0], [x, y, -0.001], 0.0145, 0.0115); let p = [x, y, 0], a = curl * 0.5; [0.46, 0.3, 0.24].forEach((q, j) => { const n = [p[0] * (1 + 0.02 * j), p[1] - cos(a) * l * q, p[2] + sin(a) * l * q]; put(p, n, (0.0098 - j * 0.0008) * fat, (0.009 - j * 0.0009) * fat); if (j === 2) nails.push([P(n[0], n[1] - sin(a) * 0.004, n[2] - cos(a) * 0.006), P(0, -sin(a), -cos(a)).map((v) => v / k), 0.0062 * k]); p = n; a += curl; }); });
  put([0.012, -0.02, 0.004], [0.034, -0.05, 0.011], 0.0155, 0.0135); put([0.034, -0.05, 0.011], [0.046, -0.074, 0.017], 0.0118 * fat, 0.0105 * fat); put([0.046, -0.074, 0.017], [0.05, -0.096, 0.021], 0.0104 * fat, 0.0084 * fat); nails.push([P(0.057, -0.096, 0.018), P(0.92, 0, -0.38).map((v) => v / k), 0.007 * k]);
  const g = handMesh(bones, nails, 0.0042 * k, 0.0026 * k, skin, s < 0); handCache.set(key, g); return g.clone();
}
/** 写真を両手で持つ手。写真の面に沿った座標（手前が +z）。親指だけを手前にかけ、ほかの指は裏から支える */
export function photoHands(skin = LOOKS.wataru.skin) {
  const W = [-0.118, -0.128, -0.006], K = [[-0.095, -0.04, -0.019], [-0.098, -0.056, -0.023], [-0.096, -0.072, -0.025], [-0.089, -0.086, -0.025]], M = [[-0.079, -0.016, -0.024], [-0.078, -0.035, -0.029], [-0.075, -0.056, -0.03], [-0.071, -0.075, -0.029]], T = [[-0.05, -0.006, -0.0125], [-0.046, -0.028, -0.013], [-0.046, -0.051, -0.013], [-0.048, -0.072, -0.012]], bones = [];
  bones.push([-0.131, -0.155, -0.006, ...W, 0.0215, 0.021]); K.forEach((q, i) => { bones.push([W[0] + (i - 1.5) * 0.002, W[1] + 0.012, -0.008, ...q, 0.0165, 0.012], [...q, ...M[i], 0.0105 - (i === 3 ? 0.0012 : 0), 0.0095 - (i === 3 ? 0.0012 : 0)], [...M[i], ...T[i], 0.0092 - (i === 3 ? 0.001 : 0), 0.0078]); });
  bones.push([-0.108, -0.108, 0.0, -0.086, -0.071, 0.009, 0.0185, 0.0145], [-0.086, -0.071, 0.009, -0.071, -0.047, 0.0135, 0.0125, 0.0112], [-0.071, -0.047, 0.0135, -0.057, -0.026, 0.0108, 0.0112, 0.0086]);
  const nails = [[[-0.056, -0.0255, 0.0195], [0.05, 0.1, 0.99], 0.0078]], g = new THREE.Group(), m = skinM(); m.vertexColors = true;
  for (const mir of [false, true]) { const q = new THREE.Mesh(handMesh(bones, nails, 0.0024, 0.0026, skin, mir), m); q.castShadow = q.receiveShadow = true; g.add(q); }
  g.userData.wrist = V(...W); return g;
}
/** 全身。戻り値の userData：rig（関節）, face, pose(名前), reach(左右, 世界座標), update(t, dt) */
/** 時代ごとの航の作り方（createHuman に渡す引数） */
export const wataruArgs = (opt = {}) => { const A = AGES[opt.era || 0], rc = A.recede; return ['wataru', { outfit: 'doctor', glasses: 1, ...opt, age: A.age, beard: eraBeard(A.beard), look: { ...(opt.era ? { hair: A.hair } : {}), stubble: 0.08 + 0.12 * (A.beard > 0 ? 1 : 0), hairOpt: { skip: (d) => rc > 0.01 && d.z > 0.25 && d.y > 0.78 - rc * 2.2 && d.y < 0.93 && rnd(d.x * 91 + d.z * 37) < rc * 4 } } }]; };
export function createPerson(who, opt = {}) {
  if (ready()) {   /* 細かな人体（models/people.bin）が読めていれば、そちらで作る。以下の軽い人物は、読めないときの控え */
    if (who !== 'wataru') return createHuman(who, { outfit: who === 'hina' ? 'girl' : 'knit', ...opt });
    return createHuman(...wataruArgs(opt));
  }
  const { era = 0, coat = who === 'wataru' && !opt.fur, worn = 0 } = opt, fur = !!opt.fur, B = { ...BODY[who], ...opt.colors }, L = { ...LOOKS[who], ...opt.look }, g = new THREE.Group(), rig = {}, cm = clothM(), sk = skinM(); sk.vertexColors = true;
  const J = (n, p, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); rig[n] = o; o.name = n; return o; }, add = (geo, mat, p) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const hy = B.thigh + B.shin + 0.075 * (who === 'hina' ? 0.7 : 1), torso = B.H - hy - B.head * 1.02 - (who === 'hina' ? 0.02 : 0.055), dress = who === 'hina' || !!opt.fur, cr = sqrt(B.H / 1.76);
  const root = J('root', g), hips = J('hips', root, 0, hy, 0), spine = J('spine', hips, 0, torso * 0.18, 0), chest = J('chest', spine, 0, torso * 0.3, 0), neck = J('neck', chest, 0, torso * 0.5, -0.012), head = J('head', neck, 0, 0.045 * cr, 0.012);
  /* 首・胴（シャツ） */
  { const S = new Shape(), n = 0.047 * cr * (who === 'wataru' ? 1.12 : 0.9); S.stack([[-0.05, n * 1.35, n * 1.25, 0], [0.01, n * 1.02, n], [0.09 * cr + 0.03, n * 0.95, n, 0.012]], L.skin, 18); add(S.geo(), sk, neck); }
  { const S = new Shape(), w = B.waist * (who === 'misaki' ? 1.12 : 1), c = B.chest, t = torso, y0 = -t * 0.48; const hk = who === 'misaki' ? 1.1 : 0.9; S.stack([[y0 - (who === 'misaki' ? 0.05 : 0.02), B.hipW * hk * 0.98, B.hipW * hk * 0.8, 0, 0, 0.85], [y0, B.hipW * hk, B.hipW * hk * 0.8, 0, 0, 0.85], [y0 + t * 0.2, w, w * 0.72, 0, 0, 0.85], [0, c * 0.99, c * 0.7, 0.004, 0, 0.82], [t * 0.2, c * 1.05, c * 0.72, 0.004, 0, 0.8], [t * 0.33, c * 1.05, c * 0.64, -0.002, 0, 0.82], [t * 0.41, c * 0.84, c * 0.54, -0.004, 0, 0.9], [t * 0.47, c * 0.56, c * 0.44, -0.006], [t * 0.52, 0.056 * cr, 0.054 * cr, -0.01]], B.shirt, 28); add(S.geo(), cm, chest); }
  if (!dress) { const S = new Shape(), w = B.hipW; S.stack([...(who === 'misaki' ? [] : [[0.12, B.waist * 1.0, B.waist * 0.78, 0, 0, 0.85]]), [who === 'misaki' ? 0.0 : 0.04, w * 1.0, w * 0.77, 0, 0, 0.85], [-0.05, w * 1.03, w * 0.82, 0, 0, 0.85], [-0.1, w * 0.86, w * 0.68, 0, 0, 0.9]], B.pants, 28); if (who === 'wataru') S.stack([[0.095, B.waist * 1.06, B.waist * 0.84, 0, 0, 0.85], [0.125, B.waist * 1.05, B.waist * 0.82, 0, 0, 0.85]], '#4a3324', 28, 0, TAU, false, false); add(S.geo(), cm, hips); }
  /* 襟 */
  if (who === 'wataru' && !fur) { const S = new Shape(), y = torso * 0.47; for (const s of [-1, 1]) S.loft([[V(s * 0.052, y + 0.05, 0.0), V(s * 0.012, y + 0.028, 0.062), V(s * 0.004, y + 0.012, 0.075)], [V(s * 0.078, y + 0.012, 0.01), V(s * 0.05, y - 0.02, 0.082), V(s * 0.022, y - 0.04, 0.1)]], '#a9c4d8', false); const z = B.chest * 0.72 + 0.016; S.loft([[V(-0.013, y + 0.02, 0.075), V(0.013, y + 0.02, 0.075)], [V(-0.018, y - 0.012, 0.093), V(0.018, y - 0.012, 0.093)], [V(-0.012, y - 0.03, 0.1), V(0.012, y - 0.03, 0.1)], [V(-0.02, y - 0.12, z + 0.012), V(0.02, y - 0.12, z + 0.012)], [V(-0.03, y - 0.27, z + 0.006), V(0.03, y - 0.27, z + 0.006)], [V(0, y - 0.31, z), V(0.001, y - 0.31, z)]], B.tie, false); add(S.geo(), cm, chest); }
  if (fur) { const S = new Shape(), c = B.chest, y = torso * 0.47, q = (i) => 1 + 0.07 * sin(i * 12.9); S.stack([[y - 0.17, c * 1.3, c * 0.98, 0], [y - 0.1, c * 1.32, c * 1.0, 0], [y - 0.02, c * 1.02, c * 0.84, 0], [y + 0.03, c * 0.6, c * 0.6, -0.006], [y + 0.015, c * 0.42, c * 0.46, -0.004]], (u, j) => new THREE.Color(B.pelt || '#8a6a48').multiplyScalar(0.82 + 0.3 * abs(sin(j * 2.3 + u * 9))), 30, 0, TAU, false, false); add(S.geo(), cm, chest); const N = new Shape(); for (let i = 0; i < 9; i++) { const a = -1 + i * 0.25; N.ball(sin(a) * c * 1.0, y - 0.05 - 0.05 * cos(a), cos(a) * c * 1.02, 0.014, 0.014, 0.014, i % 3 ? '#efe6d2' : '#c8553a', 8, 6); } add(N.geo(), cm, chest); }
  if (who === 'misaki' && !fur) { const S = new Shape(), y = torso * 0.47; S.stack([[y - 0.03, 0.088, 0.075, 0], [y + 0.0, 0.082, 0.072, 0], [y + 0.022, 0.066, 0.06, -0.004]], '#dcc7ab', 22, 0, TAU, false, false); add(S.geo(), cm, chest); }
  /* 腰から下 */
  const legs = [-1, 1].map((s) => {
    const n = s < 0 ? 'R' : 'L', x = s * B.hipW * 0.56, th = J('thigh' + n, hips, x, -0.02, 0), kn = J('knee' + n, th, 0, -B.thigh, 0), ft = J('foot' + n, kn, 0, -B.shin, 0), r = B.hipW * 0.52, bare = dress;
    { const S = new Shape(); S.stack([[0.06, r * 0.96, r * 1.05], [-B.thigh * 0.3, r * 0.92, r * 0.98], [-B.thigh * 0.8, r * 0.7, r * 0.74], [-B.thigh, r * 0.68, r * 0.72, 0.004], [-B.thigh - 0.04, r * 0.6, r * 0.66]], bare ? L.skin : B.pants, 16); add(S.geo(), bare ? sk : cm, th); }
    { const S = new Shape(); S.stack([[0.035, r * 0.64, r * 0.68, 0.004], [-B.shin * 0.3, r * 0.68, r * 0.74, -0.008], [-B.shin * 0.75, r * 0.56, r * 0.62, -0.004], [-B.shin * 0.97, r * 0.6, r * 0.7, 0]], bare ? L.skin : B.pants, 16); if (bare && !fur) S.stack([[-B.shin * 0.62, r * 0.64, r * 0.69], [-B.shin * 0.99, r * 0.52, r * 0.56]], '#ffffff', 14); add(S.geo(), bare ? sk : cm, kn); }
    { const S = new Shape(), k = cr, R = []; for (let i = 0; i <= 8; i++) { const u = i / 8, w = 0.046 * k * (0.78 + 0.3 * sin(u * PI * 0.95)) * (u > 0.9 ? 0.72 : 1), h = mix(0.085, 0.045, sm(0.15, 0.85, u)) * k * (u > 0.9 ? 0.7 : 1), z = mix(-0.075, 0.185, u) * k; R.push(Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU; return V(cos(a) * w, -0.075 * k + max(0, h * 0.5 + sin(a) * h * 0.6), z); })); } S.loft(R, (u, j, p) => (p.y < -0.066 * k ? '#1c1512' : B.shoe)); add(S.geo(), M({ vertexColors: true, roughness: 0.55 }), ft); }
    return th;
  });
  if (dress) { const S = new Shape(); S.stack([[0.1, B.waist * 1.03, B.waist * 0.78], [0.03, B.hipW * 1.12, B.hipW * 0.95], [-0.08, B.hipW * 1.45, B.hipW * 1.3], [-0.17, B.hipW * 1.72, B.hipW * 1.58]], (u, j) => (u > 0.9 && !fur ? '#ffffff' : fur ? new THREE.Color(B.pants).multiplyScalar(0.84 + 0.26 * abs(sin(j * 1.9 + u * 7))) : B.pants), 32, 0, TAU, false, false); rig.skirt = add(S.geo(), cm, hips); }
  /* 白衣：前が開いた上着。すそは左右の脚に合わせて動く */
  if (coat) {
    const col = new THREE.Color(B.coat).lerp(new THREE.Color('#b59d78'), worn * 0.55), dark = col.clone().multiplyScalar(0.86), c = B.chest, t = torso, S = new Shape(), secs = [[-t * 0.62, B.waist * 1.16, B.waist * 0.92], [-t * 0.42, B.waist * 1.2, B.waist * 0.95], [-t * 0.2, B.waist * 1.2, B.waist * 0.95], [0, c * 1.12, c * 0.86, 0.004], [t * 0.2, c * 1.17, c * 0.87, 0.004], [t * 0.33, c * 1.16, c * 0.78, -0.002], [t * 0.415, c * 0.93, c * 0.66, -0.004], [t * 0.475, c * 0.68, c * 0.56, -0.006], [t * 0.525, 0.076, 0.072, -0.012]].map((q) => [...q, ...Array(4 - q.length).fill(0), 0, 0.82].slice(0, 6));
    S.stack(secs, () => col, 40, 0.3, TAU - 0.3, false, false); add(S.geo(), cm, chest);
    const Lp = new Shape(), at = (y, a, o) => { let k = 0; while (k < secs.length - 2 && secs[k + 1][0] < y) k++; const p = secs[k], q = secs[k + 1], u = max(0, min(1, (y - p[0]) / (q[0] - p[0]))), rx = mix(p[1], q[1], u) + o, rz = mix(p[2], q[2], u) + o, S1 = sin(a), C1 = cos(a); return V(sign(S1) * Math.pow(abs(S1), 0.82) * rx, y, sign(C1) * Math.pow(abs(C1), 0.82) * rz + mix(p[3], q[3], u)); };
    for (const s of [-1, 1]) { const R = []; for (let i = 0; i <= 10; i++) { const u = i / 10, y = mix(-t * 0.12, t * 0.5, u), wd = (u < 0.72 ? mix(0.05, 0.52, u / 0.72) : mix(0.36, 0.6, (u - 0.72) / 0.28)); R.push([0, 0.35, 0.7, 1].map((v) => at(y, s * (0.29 + wd * v), 0.007 + 0.006 * sin(v * PI)))); } Lp.loft(R, dark.clone().lerp(col, 0.5), false);
      Lp.loft([0, 1].map((k) => [0, 1, 2, 3].map((j) => at(-t * 0.3 - k * 0.12, s * (0.75 + j * 0.2), 0.006 + (k ? 0 : 0.004)))), dark, false); }
    Lp.loft([0, 1].map((k) => [0, 1, 2, 3].map((j) => at(t * 0.17 - k * 0.1, 0.62 + j * 0.14, 0.007))), dark, false);   /* 胸ポケット */
    { const p = at(t * 0.17, 0.8, 0.012); Lp.tube([p.clone().add(V(0, -0.05, 0.004)), p.clone().add(V(0, 0.028, 0.004))], 0.005, 0.005, '#c8a24a', 6, V(1, 0, 0), 3); }
    add(Lp.geo(), cm, chest);
    /* すそ：腰に固定した上端から、太ももの回転へなめらかに移る（SkinnedMesh） */
    const K = new Shape(), nY = 12, y1 = t * 0.12, y2 = -B.thigh * 1.02, nx = 40, idx = [], wt = []; const rings = [];
    for (let i = 0; i <= nY; i++) { const u = i / nY, y = mix(y1, y2, u), rx = mix(B.waist * 1.235, B.hipW * 1.42, sm(0, 0.9, u)), rz = mix(B.waist * 0.975, B.hipW * 1.2, sm(0, 0.9, u)); rings.push(Array.from({ length: nx + 1 }, (_, j) => { const g0 = 0.3 + 0.1 * u, a = g0 + (TAU - 2 * g0) * j / nx, fold = 1 + 0.03 * u * sin(a * 7), r = worn * u * u * 0.045 * rnd(j * 3 + 7); return V(sin(a) * rx * fold, y + r, cos(a) * rz * fold); })); }
    K.loft(rings, (u, j, p) => col.clone().multiplyScalar(1 - 0.08 * u * worn - (worn && u > 0.93 ? 0.18 * worn : 0)), false);
    rings.forEach((r, i) => r.forEach((p) => { const k = sm(0.12, 0.75, i / nY) * 0.95, side = sm(-0.1, 0.1, p.x); const w = 1 - sm(0, 0.34, i / nY); idx.push(0, 1, 2, 3); wt.push((1 - k) * (1 - w), k * (1 - side) * (1 - w), k * side * (1 - w), w); }));
    const kg = K.geo(); kg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); kg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    const bh = new THREE.Bone(), br = new THREE.Bone(), bl = new THREE.Bone(), bc = new THREE.Bone(); bh.add(br, bl, bc); bc.position.y = t * 0.18; br.position.copy(legs[0].position); bl.position.copy(legs[1].position); const sm1 = new THREE.SkinnedMesh(kg, cm); sm1.castShadow = sm1.receiveShadow = true; sm1.frustumCulled = false; sm1.add(bh); hips.add(sm1); sm1.updateMatrixWorld(true); sm1.bind(new THREE.Skeleton([bh, br, bl, bc])); rig.coat = { br, bl, bc };
  }
  /* 腕 */
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'R' : 'L', up = J('arm' + n, chest, s * B.sh, torso * 0.3, -0.004), fo = J('fore' + n, up, 0, -B.arm, 0), ha = J('hand' + n, fo, 0, -B.fore, 0), r = 0.05 * cr * (coat ? 1.18 : dress ? 0.86 : 0.94), c = coat ? new THREE.Color(B.coat).lerp(new THREE.Color('#b59d78'), worn * 0.5) : fur ? L.skin : B.shirt;
    { const S = new Shape(); S.stack([[0.036 * cr, r * 0.3, r * 0.45, 0, -s * r * 0.55], [0.024 * cr, r * 0.72, r * 0.86, 0, -s * r * 0.32], [0.0, r * 0.98, r * 1.06, 0, -s * r * 0.12], [-0.04, r * 1.08, r * 1.12], [-B.arm * 0.5, r * 0.98, r * 1.02], [-B.arm, r * 0.9, r * 0.95], [-B.arm - r * 0.4, r * 0.8, r * 0.84], [-B.arm - r * 0.8, r * 0.45, r * 0.5]], c, 16); add(S.geo(), cm, up); }
    { const S = new Shape(); S.stack([[r * 0.8, r * 0.45, r * 0.5], [r * 0.4, r * 0.8, r * 0.84], [0, r * 0.9, r * 0.95], [-B.fore * 0.45, r * 0.84, r * 0.86], [-B.fore * 0.93, r * 0.74, r * 0.7], [-B.fore * 0.96, r * 0.6, r * 0.56]], c, 16); if (coat) S.stack([[-B.fore * 0.9, r * 0.62, r * 0.6], [-B.fore * 0.99, r * 0.6, r * 0.56]], '#a9c4d8', 14); add(S.geo(), cm, fo); }
    add(handGeo(s, B.hand, L.skin), sk, ha);
  }
  const hd = createHead(who, { era, glasses: opt.glasses, look: opt.look }); hd.scale.setScalar(B.head); hd.position.y = 0; head.add(hd); rig.H = hd;
  const face = hd.userData.face, A = who === 'wataru' ? AGES[era].age : 0, tmp = V(), P = {};
  /** 二本の骨で、手を目標（世界座標）へ届かせる */
  const lead = V(0, -1, 0); g.userData.reach = (side, target, pole = V(side === 'L' ? 1 : -1, -0.8, -0.4), handRot) => {
    g.updateMatrixWorld(true); const up = rig['arm' + side], fo = rig['fore' + side], T = chest.worldToLocal(tmp.copy(target)).sub(up.position), l1 = B.arm, l2 = B.fore + 0.045 * B.hand, d = min(T.length(), (l1 + l2) * 0.999), dir = T.clone().normalize(), a = Math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), el = dir.clone().multiplyScalar(cos(a) * l1).addScaledVector(pl, sin(a) * l1);
    up.quaternion.setFromUnitVectors(lead, el.clone().normalize()); const f = dir.clone().multiplyScalar(d).sub(el).applyQuaternion(up.quaternion.clone().invert()).normalize(); fo.quaternion.setFromUnitVectors(lead, f); if (handRot) rig['hand' + side].rotation.set(...handRot);
  };
  const set = (o, x = 0, y = 0, z = 0) => o.rotation.set(x, y, z);
  Object.assign(P, {
    stand(t) { root.position.y = 0; set(hips); set(spine, 0.03 + 0.22 * A, 0, 0); set(chest, 0.012 * sin(t * 1.5) + 0.16 * A, 0, 0); set(neck, 0.02 + 0.1 * A); set(head, -0.04 - 0.4 * A); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['arm' + n], -0.02 - 0.3 * A + 0.015 * sin(t * 1.5), 0, s * 0.12); set(rig['fore' + n], -0.22, 0, 0); set(rig['hand' + n]); set(rig['thigh' + n], 0, 0, s * 0.02); set(rig['knee' + n], 0.02); set(rig['foot' + n], 0, s * 0.18); } },
    walk(t, k = 1) { P.stand(t); const w = t * 6.2 * k, S = sin(w); root.position.y = 0.022 * abs(cos(w)) - 0.018; set(hips, 0, S * 0.09, 0); set(spine, 0.06 + 0.22 * A, -S * 0.12, 0); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L', q = S * s; set(rig['thigh' + n], -0.46 * q * k ** 0.5, 0, s * 0.02); set(rig['knee' + n], 0.08 + 0.75 * max(0, cos(w) * s) * k ** 0.5); set(rig['foot' + n], 0.12 * q); set(rig['arm' + n], 0.42 * q, 0, s * 0.1); set(rig['fore' + n], -0.3 - 0.15 * max(0, -q)); } },
    sit(t) { P.stand(t); root.position.y = -hy + B.shin + 0.11; for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['thigh' + n], -1.5, 0, s * 0.1); set(rig['knee' + n], 1.45); set(rig['foot' + n], 0, s * 0.1); set(rig['arm' + n], -0.5, 0, s * 0.1); set(rig['fore' + n], -0.85); } set(spine, 0.1 + 0.1 * A); },
    ground(t) { P.stand(t); root.position.y = -hy + 0.14; set(spine, 0.2); set(chest, 0.12); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['thigh' + n], -2.05, 0, s * 0.14); set(rig['knee' + n], 1.85); set(rig['foot' + n], 0.15, 0, 0); set(rig['arm' + n], -1.05, 0, s * -0.02); set(rig['fore' + n], -0.75); } },
    lie(t) { P.stand(t); root.position.y = -hy + 0.17; root.position.z = 0; set(hips, -PI / 2); set(spine, 0.02 + 0.02 * sin(t * 1.6)); set(neck, 0.1); set(head, 0.12, 0.5, 0); set(rig.armL, 0.1, 0, 0.9); set(rig.foreL, -0.4); set(rig.armR, -0.1, 0, -0.7); set(rig.foreR, -0.9); set(rig.thighL, -0.05, 0, 0.12); set(rig.thighR, -0.3, 0, -0.1); set(rig.kneeR, 0.5); },
    kneel(t) { P.stand(t); root.position.y = -hy + B.shin * 0.98 + 0.03; set(rig.thighR, 0.12); set(rig.kneeR, 1.7); set(rig.footR, 0.9); set(rig.thighL, -1.5); set(rig.kneeL, 1.5); set(spine, 0.18); },
  });
  let cur = 'stand', arg; g.userData = { rig, face, who, pose: (n, a) => { cur = n; arg = a; }, reach: g.userData.reach, P, height: B.H,
    update(t, dt, after) { P[cur](t, arg); after?.(rig, t); if (rig.coat) { const { br, bl, bc } = rig.coat, q = cur === 'sit' || cur === 'ground' ? 0.8 : 0.72; br.rotation.set(rig.thighR.rotation.x * q, 0, rig.thighR.rotation.z); bl.rotation.set(rig.thighL.rotation.x * q, 0, rig.thighL.rotation.z); bc.rotation.set(spine.rotation.x + chest.rotation.x * 0.8, spine.rotation.y + chest.rotation.y, spine.rotation.z + chest.rotation.z); } if (rig.skirt) { const a = -(rig.thighL.rotation.x + rig.thighR.rotation.x) / 2; rig.skirt.rotation.x = -min(1.1, max(0, a)) * 0.75; } hd.userData.update(t, dt); } };
  g.userData.update(0, 0); return g;
}

/** 盤面の小さな主人公のための、軽い頭。{pos:[x,y,z...], col:[r,g,b...]} を三角形で返す（あごの下 0〜頭頂 1） */
export function headTriangles(era, q = 0.3, hq = q) {
  const L = LOOKS.wataru, A = AGES[era], out = { pos: [], col: [], ends: [] }, put = (S) => { for (const i of S.i) { out.pos.push(S.p[i * 3], S.p[i * 3 + 1] + 0.46, S.p[i * 3 + 2]); out.col.push(S.c[i * 3], S.c[i * 3 + 1], S.c[i * 3 + 2]); } out.ends.push(out.pos.length / 3); };
  const S = skinShape(L, q, A.age), surf = surface(L, A.age); earShape(S, L, A.age); put(S);
  const h = new Shape(); wataruHair(h, L, era, hq); put(h); put(glassesShape(L, surf, hq));
  const fine = hq > 0.9, f = new Shape(), R = L.eyeR, z = surf(L.eyeX, L.eyeY) + 0.036; for (const s of [-1, 1]) { const x = s * L.eyeX; f.ball(x, L.eyeY, z - 0.034, R * 1.05, R * 0.95, R * 0.62, '#fbf7f2', fine ? 24 : 10, fine ? 14 : 6); f.ball(x, L.eyeY, z, R * 0.52, R * 0.58, R * 0.34, '#2b1c14', fine ? 20 : 8, fine ? 12 : 5); f.ball(x + 0.022, L.eyeY + 0.03, z + 0.024, 0.014, 0.014, 0.012, '#ffffff', fine ? 10 : 5, fine ? 7 : 4); const Y = L.eyeY + 0.135, pt = (a, d) => V(s * (L.eyeX + a), Y + d, surf(s * (L.eyeX + a), Y + d) + 0.014); if (fine) { /* 眉は細い毛の束を寄せて描き、上まぶたに縁をつける */ const b0 = new THREE.Color(A.hair).multiplyScalar(0.8); f.tube([pt(-0.092, -0.004), pt(-0.02, 0.016), pt(0.05, 0.012), pt(0.115, -0.024)], (u) => 0.021 * sin(PI * (0.16 + 0.8 * u)) ** 0.7, 0.012, b0, 12, V(0, 0, 1), 18); for (let i = 0; i < 13; i++) { const u = i / 12, a = mix(-0.09, 0.095, u), y = 0.018 * sin(PI * (0.1 + 0.72 * u)) - 0.012 * u * u; f.tube([pt(a, y - 0.013), pt(a + 0.012, y + 0.002), pt(a + 0.032, y + 0.012 - 0.016 * u)], (v) => 0.0055 * (1 - 0.8 * v), 0.012, jitter(b0, i + 3, 0.09), 5, V(0, 0, 1), 5); }
      f.tube(Array.from({ length: 9 }, (_, i) => { const a = mix(-1.12, 1.12, i / 8); return V(x + sin(a) * R * 1.02 * s, L.eyeY + cos(a) * R * 0.86 + 0.004, z - 0.034 + R * 0.62 * sqrt(max(0, 1 - (sin(a) * 0.86) ** 2 - (cos(a) * 0.82) ** 2)) + 0.004); }), (u) => 0.012 * sin(PI * (0.08 + 0.84 * u)), 0.009, '#2a1d18', 8, V(0, 0, 1), 18); }
    else f.tube([pt(-0.09, 0), pt(0, 0.018), pt(0.11, -0.022)], 0.022, 0.014, new THREE.Color(A.hair).multiplyScalar(0.8), 5, V(0, 0, 1), 4); }
  const m = (x, y) => V(x, y, surf(x, y) + 0.008); f.tube([m(-0.08, -0.238), m(0, -0.25), m(0.08, -0.238)], fine ? (u) => 0.013 * sin(PI * (0.1 + 0.8 * u)) : 0.011, 0.008, '#a5553f', fine ? 9 : 4, V(0, 0, 1), fine ? 16 : 4); put(f); return out;
}
