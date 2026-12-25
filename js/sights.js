// 自然の名所の姿と、その上に浮く印。領土の外では色が沈み、取り込むと色づく（#terrify の働き）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HI } from './detail.js';
import { treeGeo, rockGeo } from './nature.js';
import { sprite, fit } from './badges.js';
import { WONDERS } from './lands.js';
import { inTerr } from './sim.js';

const { sin, cos, PI, min, max, abs, hypot, floor } = Math, TAU = PI * 2;
const hs = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return v - floor(v); };
const C = (h) => new THREE.Color(h), ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wob = (x, y, z) => 0.5 + 0.25 * sin(x * 7.1 + sin(z * 5.3) * 1.7) + 0.25 * sin(z * 8.3 + y * 6.7 + sin(x * 4.9));
/** 位置・向き・色だけの形にそろえる。col(x, y, z, 上向き, out) で塗る */
function tint(g, col) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, n = g.attributes.normal, K = new Float32Array(p.count * 3), c = C(0); for (let i = 0; i < p.count; i++) { col(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), c); c.toArray(K, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(K, 3)); return g;
}
const stone = (a, b, moss = null) => { const A = C(a), B = C(b), M = moss && C(moss); return (x, y, z, up, c) => { const n = wob(x * 3, y * 3, z * 3); c.copy(A).lerp(B, n).multiplyScalar(0.72 + 0.34 * ss(0, 0.25, y) + 0.12 * up); if (M) c.lerp(M, 0.75 * ss(0.5, 0.85, up) * ss(0.35, 0.65, n)); }; };
const rock = (seed, x, z, r, h, col, y = 0) => tint(rockGeo(seed, HI && r > 0.06 ? 2 : 1, 1).scale(r, h, r).rotateY(seed * 2.4).translate(x, y + h * 0.45, z), col);
const join = (L) => mergeGeometries(L);

const BUILD = {
  giant() {
    const col = stone('#8b8577', '#6b675c', '#6f8f45'), L = []; for (let k = 0; k < 9; k++) { const a = k * 2.4 + 0.4, r = 0.3 + 0.13 * hs(k); L.push(rock(k + 2, r * cos(a), r * sin(a), 0.045 + 0.04 * hs(k, 2), 0.04 + 0.03 * hs(k, 3), col)); }
    /* 幹に巻いた綱と、下がる白い紙 */
    L.push(tint(new THREE.TorusGeometry(0.105, 0.021, 8, HI ? 28 : 16).rotateX(PI / 2).translate(0, 0.33, 0), (x, y, z, up, c) => c.set('#e4c982').multiplyScalar(0.78 + 0.3 * abs(sin(Math.atan2(z, x) * 9)))));
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; for (let j = 0; j < 2; j++) L.push(tint(new THREE.BoxGeometry(0.03, 0.045, 0.004).translate(j ? 0.012 : -0.006, 0.285 - j * 0.04, 0.128).rotateY(a), (x, y, z, up, c) => c.set('#fbfaf3'))); }
    return { solid: join(L), tree: ['wide', 0.43, [0.27, 0.5, 0.36]], motes: ['#e8ffa0', 16, 0.62, 0.35, 1.3] };
  },
  spring() {
    const N = HI ? 48 : 26, R = [0, 0.13, 0.22, 0.29, 0.34, 0.4, 0.47], K = ['#0b4f9a', '#1283bd', '#2fc0bd', '#8fd16a', '#f0c63c', '#d9742a', '#8d5a3a'].map(C), P = [], Q = [], I = [];
    R.forEach((r, j) => { for (let i = 0; i < N; i++) { const a = i / N * TAU, q = r * (1 + 0.09 * sin(a * 3 + 1) + 0.05 * sin(a * 7 + j)); P.push(q * cos(a), 0.026 - 0.018 * ss(0.3, 0.47, r), q * sin(a)); const k = 0.92 + 0.16 * hs(i, j); Q.push(K[j].r * k, K[j].g * k, K[j].b * k); if (j) { const b = (i + 1) % N, u = (j - 1) * N, v = j * N; I.push(u + i, u + b, v + i, u + b, v + b, v + i); } } });
    const pool = new THREE.BufferGeometry(); pool.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pool.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); pool.setIndex(I); pool.computeVertexNormals();
    const col = stone('#cfc2a6', '#a08a6c'), L = []; for (let k = 0; k < 17; k++) { const a = k / 17 * TAU + 0.2 * hs(k), r = 0.46 + 0.05 * hs(k, 1); L.push(rock(k + 11, r * cos(a), r * sin(a), 0.05 + 0.045 * hs(k, 2), 0.05 + 0.07 * hs(k, 3) ** 2, col)); }
    return { solid: join(L), pool, steam: 7 };
  },
  stones() {
    const L = []; for (const [k, x, z, s, ry] of [[0, -0.27, 0.05, 0.82, 0.16], [1, 0.03, -0.04, 1, 0], [2, 0.32, 0.07, 0.72, -0.2]]) {
      const g = new THREE.BoxGeometry(1, 1, 1, HI ? 16 : 8, HI ? 30 : 16, HI ? 14 : 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = p.getZ(i) * 2; const a = Math.atan2(w, u), m = max(abs(u), abs(w)), q = m / (abs(cos(a)) ** 3.2 + abs(sin(a)) ** 3.2) ** (1 / 3.2), inn = v > 0.001 && v < 0.999 ? 1 : m; u = cos(a) * q; w = sin(a) * q;
        const W = 0.105 * (v < 0.36 ? 1.12 - 0.3 * ss(0.2, 0.36, v) : 0.86 + 0.1 * ss(0.36, 0.46, v) - 0.1 * ss(0.72, 0.95, v)) * (1 - 0.2 * ss(0.94, 1, v)), D = 0.1 * (v < 0.36 ? 1 : 1.06) * (1 - 0.25 * ss(0.92, 1, v)), f = ss(0.35, 0.8, w) * inn, au = abs(u);
        let z0 = w * D; z0 += f * (0.048 * Math.exp(-((u / 0.2) ** 2)) * ss(0.74, 0.55, v) * ss(0.5, 0.545, v) + 0.034 * ss(0.71, 0.745, v) * ss(0.83, 0.77, v) - 0.03 * Math.exp(-(((au - 0.48) / 0.24) ** 2) - (((v - 0.68) / 0.042) ** 2)) + 0.02 * Math.exp(-((u / 0.42) ** 2)) * (Math.exp(-(((v - 0.475) / 0.014) ** 2)) + Math.exp(-(((v - 0.44) / 0.014) ** 2))) + 0.026 * Math.exp(-((u / 0.5) ** 2) - (((v - 0.385) / 0.03) ** 2)));
        const ear = ss(0.86, 1, au) * Math.exp(-((w / 0.35) ** 2)) * ss(0.48, 0.52, v) * ss(0.78, 0.74, v); p.setXYZ(i, u * W * (1 + 0.2 * ear) + 0.004 * (wob(u * 2 + k, v * 7, w * 2) - 0.5), v * 0.86, z0 + 0.004 * (wob(w * 2, v * 9 + k, u * 3) - 0.5) - 0.03 * ss(0.5, 1, v) * (1 - f));
      }
      g.computeVertexNormals(); L.push(tint(g.scale(s, s, s).rotateX(-0.04).rotateY(ry).translate(x, -0.02, z), stone('#928c80', '#6d6a63', '#7d9350')));
    }
    const col = stone('#8f897c', '#6f6b62', '#6f8f45'); for (let k = 0; k < 11; k++) L.push(rock(k + 31, -0.5 + k * 0.1, 0.1 + 0.16 * hs(k), 0.06 + 0.03 * hs(k, 4), 0.045 + 0.02 * hs(k, 5), col));
    return { solid: join(L), motes: ['#9fe0ff', 12, 0.5, 0.2, 0.9] };
  },
  meadow() {
    const P = [], K = [], I = [], add = (v, c) => { P.push(...v); K.push(...c); return P.length / 3 - 1; }; { const G = [0.12, 0.3, 0.06], w = 0.008, a = add([-w, 0, 0], G), b = add([w, 0, 0], G), d = add([0, 0.96, 0], G); I.push(a, b, d); } const y = 1; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = 0.42, o = add([0, y - 0.03, 0], [0.95, 0.66, 0.12]), p = add([0.3 * cos(a - b), y + 0.05, 0.3 * sin(a - b)], [1, 1, 1]), q = add([0.42 * cos(a), y + 0.02, 0.42 * sin(a)], [1, 1, 1]), r = add([0.3 * cos(a + b), y + 0.05, 0.3 * sin(a + b)], [1, 1, 1]); I.push(o, q, p, o, r, q); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); f.setIndex(I); f.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const col = stone('#a49d8d', '#837c6e', '#7d9f4a'), L = []; for (let k = 0; k < 6; k++) { const a = k * 1.9; L.push(rock(k + 51, 0.36 * cos(a), 0.36 * sin(a), 0.05 + 0.03 * hs(k), 0.04 + 0.03 * hs(k, 1), col)); }
    return { solid: join(L), flower: f, tree: ['cherry', 0.215, [0.95, 0.42, 0.88]], motes: ['#ffd0e6', 14, 0.6, 0.15, 0.9] };
  },
  star() {
    const L = [], N = HI ? 44 : 24, M = HI ? 12 : 8, g = new THREE.CylinderGeometry(1, 1, 1, N, M, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = p.getY(i) + 0.5, r = 0.17 + 0.34 * (1 - t), k = 1 + 0.07 * sin(a * 5) + 0.05 * sin(a * 11 + 1) + 0.05 * (hs(i, 4) - 0.5); p.setXYZ(i, r * k * cos(a), 0.012 + 0.135 * Math.exp(-(((r - 0.33) / 0.075) ** 2)) * (0.75 + 0.45 * hs(floor(a * 6), 3) * abs(sin(a * 6))), r * k * sin(a)); }
    g.computeVertexNormals(); const A = C('#4b3f3a'), B = C('#8a6a4c'), D = C('#2a2430'); L.push(tint(g, (x, y, z, up, c) => { const r = hypot(x, z); c.copy(B).lerp(A, wob(x * 4, y, z * 4)).lerp(D, ss(0.36, 0.2, r)); }));
    L.push(tint(new THREE.CircleGeometry(0.2, N).rotateX(-PI / 2).translate(0, 0.013, 0), (x, y, z, up, c) => c.copy(D)));
    L.push(tint(rockGeo(5, HI ? 4 : 2, 1).scale(0.15, 0.15, 0.13).rotateZ(0.4).translate(0, 0.13, 0), stone('#2b2835', '#4d4760'))); for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 0.3 + 0.2 * hs(k); L.push(rock(k + 71, r * cos(a), r * sin(a), 0.03 + 0.035 * hs(k, 1), 0.03 + 0.03 * hs(k, 2), stone('#3a3542', '#5c4d4a'))); }
    const G = []; for (let k = 0; k < 13; k++) { const a = k * 2.4 + 0.5, r = 0.12 + 0.11 * hs(k, 6), h = 0.09 + 0.17 * hs(k, 7) * (1 - r * 2); G.push(tint(new THREE.CylinderGeometry(0.004, 0.019, h, 6).translate(0, h / 2, 0).rotateZ(-0.5 * cos(a)).rotateX(0.5 * sin(a)).translate(r * cos(a), 0.02, r * sin(a)), (x, y, z, up, c) => c.set(k % 3 ? '#a58bff' : '#6fe3ff'))); }
    return { solid: join(L), glow: join(G), motes: ['#b9a4ff', 18, 0.4, 0.15, 1.1] };
  },
  arch() {
    const N = HI ? 56 : 28, S = HI ? 20 : 12, g = new THREE.CylinderGeometry(1, 1, 1, S, N, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), t = p.getY(i) + 0.5, w = PI * (1 - t), foot = abs(t - 0.5) * 2, cx = 0.4 * cos(w) * (1 + 0.1 * foot), cy = 0.78 * sin(w) ** 0.72, nx = cos(w) * 0.8, ny = sin(w), l = hypot(nx, ny), y0 = cy, lay = 0.5 + 0.5 * sin(y0 * 46 + 2 * sin(t * 9)), r = (0.115 + 0.095 * foot ** 2) * (1 + 0.42 * (wob(t * 5, cos(a) * 0.5, sin(a) * 0.4) - 0.5) + 0.1 * (lay - 0.5) * ss(0.2, 0.9, foot)); const q = r * cos(a); p.setXYZ(i, cx + q * nx / l, cy + q * ny / l - 0.02, r * 1.25 * sin(a) + 0.03 * sin(t * 7)); }
    { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; } g.computeVertexNormals(); const K = ['#c9764a', '#e0a06a', '#b05a36', '#ecc79a'].map(C), M = C('#7f9a4c'), lay = (x, y, z, up, c) => { const h = y * 9 + 1.6 * wob(x * 2, y * 2, z * 2), k = floor(h) & 3, f = h - floor(h); c.copy(K[k]).lerp(K[(k + 1) & 3], ss(0.7, 1, f)).multiplyScalar(0.8 + 0.25 * ss(0, 0.3, y)); c.lerp(M, 0.8 * ss(0.72, 0.92, up) * ss(0.4, 0.6, wob(x * 5, 1, z * 5))); };
    const L = [tint(g, lay)]; for (let k = 0; k < 15; k++) { const s = k % 2 ? 1 : -1, a = k * 2.4, r = 0.1 + 0.1 * hs(k); L.push(rock(k + 91, s * 0.43 + r * cos(a), r * 1.3 * sin(a), 0.05 + 0.05 * hs(k, 1), 0.05 + 0.07 * hs(k, 2), lay)); }
    return { solid: join(L), motes: ['#fff0c0', 10, 0.5, 0.25, 0.9] };
  },
};

let soft; const softTex = () => { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return (soft = new THREE.CanvasTexture(c)); };
const parts = {};
export class SightView {
  /** wrap：盤面の材質にする関数、mats：木の材質 */
  constructor(scene, wrap, mats) {
    this.scene = scene; this.trees = mats; this.list = []; this.key = null; this.t = 0; this.next = 0; this.tags = {}; this.on = new THREE.Group(); scene.add(this.on);
    this.m = { solid: wrap(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), pool: wrap(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.05, emissive: '#0a2c33', emissiveIntensity: 0.5 })), glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: '#6a4cff', emissiveIntensity: 1.5 }), flower: wrap(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })) };
  }
  #make(k, x, y) {
    const D = (parts[k] ||= BUILD[k]()), g = new THREE.Group(), put = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; }, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s3 = new THREE.Vector3(), c = C(0), u = g.userData;
    put(D.solid, this.m.solid); if (D.pool) put(D.pool, this.m.pool, false); if (D.glow) put(D.glow, this.m.glow, false);
    if (D.tree) { const [kd, S, [h, sa, l]] = D.tree, G = treeGeo(kd, HI ? 0 : 2), T = this.trees(), off = kd === 'cherry' ? [-0.12, -0.1] : [0, 0]; for (const [geo, mat] of [[G.wood, T.bark], [G.leaf, kd === 'cherry' ? T.leaf3 : T.leaf2]]) { const im = new THREE.InstancedMesh(geo, mat, 1); im.setMatrixAt(0, M4.compose(v.set(off[0], 0, off[1]), q.setFromAxisAngle(up, 0.6), s3.setScalar(S))); if (geo === G.leaf) im.setColorAt(0, c.setHSL(h, sa, l)); im.castShadow = im.receiveShadow = true; im.userData.noLod = true; g.add(im); } }
    if (D.flower) { const N = HI ? 300 : 130, im = new THREE.InstancedMesh(D.flower, this.m.flower, N), F = ['#ff7fb2', '#ffd24a', '#b48bff', '#ffffff', '#ff6a5e']; for (let i = 0; i < N; i++) { const r = 0.53 * Math.sqrt((i + 0.5) / N), a = i * 2.39996, h = 0.05 + 0.05 * hs(i, 1), z = 0.048 + 0.03 * hs(i, 2), X = r * cos(a), Z = r * sin(a); im.setMatrixAt(i, M4.compose(v.set(X, 0, Z), q.setFromAxisAngle(up, i), s3.set(z, h, z))); im.setColorAt(i, c.set(F[floor((sin(X * 6) + sin(Z * 7 + 1) + 2) * 1.24 + hs(i, 3) * 0.9) % 5])); } im.receiveShadow = true; im.userData.noLod = true; g.add(im); }
    if (D.motes) { const [col, n, r, y0, y1] = D.motes, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i * 2.4, R = r * Math.sqrt(hs(i, 8) * 0.9 + 0.1); P.set([R * cos(a), y0 + (y1 - y0) * hs(i, 9), R * sin(a)], i * 3); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); u.motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTex(), color: col, size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); g.add(u.motes); }
    if (D.steam) { u.steam = Array.from({ length: D.steam }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: '#f4f8fa', transparent: true, depthWrite: false, opacity: 0 })); sp.userData.i = i; g.add(sp); return sp; }); }
    g.rotation.y = D.tree || D.steam ? hs(x, y) * TAU : (hs(x, y) - 0.5) * 0.7; return g;
  }
  #tag(k) {
    if (this.tags[k]) return this.tags[k]; const sp = sprite(128, 150, 8), g = sp.userData.g, bg = g.createRadialGradient(64, 40, 6, 64, 62, 54); bg.addColorStop(0, '#8a5fd0'); bg.addColorStop(1, '#2a1d4a'); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9; g.shadowOffsetY = 3; g.fillStyle = bg; g.beginPath(); g.arc(64, 62, 50, 0, TAU); g.fill(); g.beginPath(); g.moveTo(50, 106); g.lineTo(64, 144); g.lineTo(78, 106); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0; g.lineWidth = 6; g.strokeStyle = '#ffe9a8'; g.beginPath(); g.arc(64, 62, 47, 0, TAU); g.stroke(); g.font = '54px system-ui, -apple-system, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(WONDERS[k].icon, 64, 66); sp.material.map.needsUpdate = true; return (this.tags[k] = sp.material);
  }
  set(s, ox, oz) {
    const key = (s.wonders || []).map((q) => q.k + q.x + ',' + q.y).join() + '|' + ox + ',' + oz; if (key === this.key) return; this.key = key;
    for (const q of this.list) { this.on.remove(q.g, q.sp); q.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isPoints) { o.geometry.dispose(); o.material.dispose(); } if (o.isSprite) o.material.dispose(); }); }
    this.list = (s.wonders || []).map((w) => { const g = this.#make(w.k, w.x, w.y), sp = new THREE.Sprite(this.#tag(w.k)), top = { giant: 2.15, spring: 0.55, stones: 1, meadow: 1.15, star: 0.55, arch: 0.95 }[w.k]; g.position.set(w.x + 0.5 + ox, 0, w.y + 0.5 + oz); g.visible = false; sp.center.set(0.5, 0); sp.renderOrder = 8; sp.position.set(g.position.x, top, g.position.z); sp.visible = false; this.on.add(g, sp); return { w, g, sp, top, k: 0 }; }); this.next = 0;
  }
  update(dt, s, cam) {
    if (!s || !this.list.length) return; this.t += dt; const t = this.t;
    if (t > this.next) { this.next = t + 0.25; for (const q of this.list) { q.g.visible = !s.seen || !!s.seen[q.w.y * s.w + q.w.x]; q.tag = q.g.visible && !inTerr(s, q.w.x, q.w.y); } }
    for (const q of this.list) {
      q.k += ((q.tag ? 1 : 0) - q.k) * min(1, dt * 6); q.sp.visible = q.k > 0.03; if (q.sp.visible) { const S = fit(cam, q.sp.position, 0.038, 0.4, 1.2) * q.k; q.sp.scale.set(S * 128 / 150, S, 1); q.sp.position.y = q.top + 0.04 * sin(t * 2 + q.w.x); }
      if (!q.g.visible || cam.position.distanceTo(q.g.position) > 26) continue; const { motes, steam } = q.g.userData;
      if (motes) { motes.rotation.y = t * 0.16; motes.position.y = 0.05 * sin(t * 0.9); motes.material.opacity = 0.55 + 0.3 * sin(t * 1.7); }
      if (steam) for (const sp of steam) { const i = sp.userData.i, f = (t * 0.16 + i / steam.length) % 1, a = i * 2.4; sp.position.set(0.2 * cos(a) + 0.14 * f * sin(t * 0.4 + i), 0.06 + 0.85 * f, 0.2 * sin(a)); sp.scale.setScalar(0.22 + 0.5 * f); sp.material.opacity = 0.34 * ss(0, 0.2, f) * (1 - f); }
    }
  }
}
