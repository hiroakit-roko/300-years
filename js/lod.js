// 遠くの物の軽量化：画面で1画素に満たない凹凸をまとめた「軽い形」を、元の形から自動で作って差し替える。寄れば元の形に戻る。
// まず平らな所の余分な面を畳み（js/lodwork.js、別スレッド）、残った1画素未満の凹凸をます目にそろえて捨てる。同じ場所の頂点は必ず同じ所へ動くので、すき間は開かない。
import * as THREE from 'three';
import { HI } from './detail.js';

/** 段ごとの、使い始める距離と、ます目の大きさ（1マス=1） */
const STEP = [[0, 0], [3.6, 0.0021], [7, 0.0042], [11, 0.0066], [16, 0.0098], [24, 0.0148]]   /* どの距離でも、Retina の画素でおよそ1.5画素ぶん */, WIDE = HI ? 1 : 1.7;   /* スマホは画素がずっと細かく、画面も小さいので、もう少し広く畳んでも見分けられない */
const MIN_TRI = 160, KEEP = 0.8;   /* これより面の少ない形・あまり減らない形は、そのまま使う */
const cache = new WeakMap(), queue = [], v = new THREE.Vector3();

/** 形を軽くする。減らないなら元の形をそのまま返す */
export function lighten(g, cell) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, inv = 1 / cell; if (n < MIN_TRI * 3) return g;
  const N = g.attributes.normal, C = g.attributes.color, D = g.attributes.dl, V = P.count, cellOf = new Int32Array(V), cells = new Map(), rx = [], ry = [], rz = [], rn = [];
  for (let i = 0; i < V; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = (Math.round(x * inv) + 4096) * 67108864 + (Math.round(y * inv) + 4096) * 8192 + Math.round(z * inv) + 4096; let c = cells.get(k);
    if (c === undefined) { cells.set(k, c = rx.length); rx.push(0); ry.push(0); rz.push(0); rn.push(0); } cellOf[i] = c; rx[c] += x; ry[c] += y; rz[c] += z; rn[c]++;
  }
  const ids = new Map(), src = [], idx = [], seen = new Set(), q = (a, m) => Math.round(a * m), nc = rx.length;
  const vert = (i) => {   /* 同じます・同じ向き・同じ色・同じ質感なら、頂点を共有する */
    let h = 0; if (N) h = (q(N.getX(i), 2) + 2) * 25 + (q(N.getY(i), 2) + 2) * 5 + q(N.getZ(i), 2) + 2; if (C) h = h * 512 + q(C.getX(i), 7) * 64 + q(C.getY(i), 7) * 8 + q(C.getZ(i), 7); if (D) h = h * 32 + (q(D.getW(i), 1) & 31);
    const k = h * nc + cellOf[i]; let o = ids.get(k); if (o === undefined) { ids.set(k, o = src.length); src.push(i); } return o;
  };
  const groups = g.groups.length > 1 ? g.groups : [{ start: 0, count: n, materialIndex: 0 }], out = [];
  for (const gr of groups) { const s0 = idx.length; for (let t = gr.start, e = Math.min(n, gr.start + gr.count); t < e; t += 3) {
    const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2, A = cellOf[a], B = cellOf[b], E = cellOf[c]; if (A === B || B === E || A === E) continue;
    const m = Math.min(A, B, E), k = m === A ? [A, B, E] : m === B ? [B, E, A] : [E, A, B], key = (k[0] * nc + k[1]) * nc + k[2]; if (seen.has(key)) continue; seen.add(key); idx.push(vert(a), vert(b), vert(c));
  } out.push([s0, idx.length - s0, gr.materialIndex]); }
  if (idx.length > n * KEEP) return g;
  const o = new THREE.BufferGeometry();
  for (const name in g.attributes) { const s = g.attributes[name]; if (s.isInstancedBufferAttribute || s.isInterleavedBufferAttribute) return g; const w = s.itemSize, a = new s.array.constructor(src.length * w); for (let i = 0; i < src.length; i++) for (let j = 0; j < w; j++) a[i * w + j] = s.array[src[i] * w + j]; o.setAttribute(name, new THREE.BufferAttribute(a, w, s.normalized)); }
  const p = o.attributes.position; for (let i = 0; i < src.length; i++) { const c = cellOf[src[i]]; p.setXYZ(i, rx[c] / rn[c], ry[c] / rn[c], rz[c] / rn[c]); }
  o.setIndex(idx); if (g.groups.length > 1) for (const [s, c, m] of out) o.addGroup(s, c, m);
  if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere.clone(); o.userData.lodOf = g.userData?.lodOf || g; return o;
}
const usable = (m) => m.isMesh && m.geometry && ((m.geometry.userData.lodOf || m.geometry).userData.far || !m.geometry.morphAttributes.position || m.geometry.userData.soft) && m.geometry.attributes.position && m.geometry.attributes.position.usage === THREE.StaticDrawUsage && m.geometry.drawRange.count === Infinity && !m.userData.noLod;

/** メッシュ1つを段 L の形にする。まだ作っていなければ順番待ちに入れ、できるまで今の形のまま */
function put(m, L) {
  const full = m.geometry.userData.lodOf || m.geometry, far = full.userData.far; if (far) { const g = L > 1 ? far : full; if (m.geometry !== g) m.geometry = g; return; }   /* 変形する面は、あらかじめ用意した形へ */ if (!L) { if (m.geometry !== full) m.geometry = full; return; }
  if ((full.index ? full.index.count : full.attributes.position.count) < MIN_TRI * 3) return;
  let c = cache.get(full); if (!c) cache.set(full, c = []);
  if (c[L]) { if (m.geometry !== c[L]) m.geometry = c[L]; return; }
  if (c[-L]) return; c[-L] = 1; const plain = L > (HI ? 1 : 0) && full.userData.plain, from = plain || full; if (plain) cache.set(plain, c);   /* 離れたら、鋲や細い輪のような小さな飾りを除いた形から畳む */
  if (m.isSkinnedMesh) { if (worker()) queue.push([full, L, STEP[L][1] * WIDE * (m.userData.tall ? 1 : 0.5), m]); return; }   /* 骨で動く人は、いまの姿勢での実寸で量る（目を引くので細かさは倍） */
  const s = Math.cbrt(Math.abs(m.matrixWorld.determinant())) || 1;
  let k = m.userData.instK || 1; if (!m.userData.instK && m.isInstancedMesh && m.count) { const M = new THREE.Matrix4(); m.getMatrixAt(0, M); k = Math.cbrt(Math.abs(M.determinant())) || 1; }
  queue.push([from, L, STEP[L][1] * WIDE / (s * k)]);
}

/** 別スレッドで余分な面を畳む。使えない環境では、ます目の方だけで作る */
let W = null, busy = 0; const wait = new Map(), CREW = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) - 2 >> 1));
function worker() {
  if (W !== null) return W; const fail = () => { W = false; busy = 0; for (const f of wait.values()) f(null); wait.clear(); };
  try { W = Array.from({ length: CREW }, () => { const w = new Worker(new URL('./lodwork.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { busy--; const f = wait.get(data.id); wait.delete(data.id); f?.(data.r); }; w.onerror = fail; return w; }); } catch { W = false; } return W;
}
/** 骨で動く形の頂点を、いまの姿勢の位置と向きに置く。骨ごとの座標のままだと、離れた部位どうしが同じ場所に見えてしまう */
function posed(m, A) {
  const g = m.geometry.userData.lodOf || m.geometry, S = m.skeleton, X = g.attributes.skinIndex, Y = g.attributes.skinWeight, P = A.position.a, N = A.normal?.a, n = P.length / 3, W = new THREE.Matrix4().multiplyMatrices(m.matrixWorld, m.bindMatrixInverse), B = S.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(W, b.matrixWorld).multiply(S.boneInverses[i]).multiply(m.bindMatrix).elements)   /* 大きく作って縮めて置く人物もあるので、置いたあとの実寸で量る */, p = new Float32Array(n * 3), q = N && new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
    for (let k = 0; k < 4; k++) { const w = Y.getComponent(i, k); if (!w) continue; const M = B[X.getComponent(i, k)]; if (!M) continue; a += w * (M[0] * x + M[4] * y + M[8] * z + M[12]); b += w * (M[1] * x + M[5] * y + M[9] * z + M[13]); c += w * (M[2] * x + M[6] * y + M[10] * z + M[14]); if (N) { const u = N[i * 3], v = N[i * 3 + 1], t = N[i * 3 + 2]; d += w * (M[0] * u + M[4] * v + M[8] * t); e += w * (M[1] * u + M[5] * v + M[9] * t); f += w * (M[2] * u + M[6] * v + M[10] * t); } }
    p[i * 3] = a; p[i * 3 + 1] = b; p[i * 3 + 2] = c; if (N) { const L = Math.hypot(d, e, f) || 1; q[i * 3] = d / L; q[i * 3 + 1] = e / L; q[i * 3 + 2] = f / L; } }
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < p.length; i += 3) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; } if (!(hi - lo > (m.userData.tall || 0.08))) return false;   /* 現れる途中で縮んでいる */
  A.position = { a: p, w: 3 }; if (N) A.normal = { a: q, w: 3 }; return true;
}
/** 影だけに使う形。影には色も向きも要らないので、位置だけで畳むと、同じずれでも面がずっと少なくなる。DARK=許すずれ（影の1画素 0.0215 の4分の1未満） */
const DARK = 0.005, shade = new WeakMap(), plainDark = (m) => m.castShadow && !m.customDepthMaterial && (!Object.hasOwn(m, 'onBeforeShadow') || m.onBeforeShadow.fine) && ![].concat(m.material).some((q) => q.alphaTest > 0 || q.alphaMap || q.transparent);
function dark(m, L) {
  const full = m.geometry.userData.lodOf || m.geometry, g = full.userData.far || full.userData.plain || full; if (L < 2 && full.morphAttributes.position) return null;   /* 寄って見る柔らかい布は、揺れごと影にする */
  const c = shade.get(g); if (c) return c === 1 ? null : c; if ((g.index ? g.index.count : g.attributes.position.count) < MIN_TRI * 3 || !plainDark(m)) return null;
  shade.set(g, 1); let k = 1; if (!m.isSkinnedMesh) { k = Math.cbrt(Math.abs(m.matrixWorld.determinant())) || 1; if (m.isInstancedMesh && m.count) { const M = new THREE.Matrix4(); m.getMatrixAt(0, M); k *= m.userData.instK || Math.cbrt(Math.abs(M.determinant())) || 1; } } late.push([g, DARK / k, m.isSkinnedMesh ? m : null]); return null;
}
const late = [];
function askDark([g, eps, skin]) {
  const P = g.attributes.position; if (P.isInterleavedBufferAttribute || P.normalized) return; const A = { position: { a: Float32Array.from(P.array), w: 3 } }; if (skin && !posed(skin, A)) { shade.delete(g); return; }
  if (skin) for (const k of ['skinIndex', 'skinWeight']) A[k] = { a: Float32Array.from(g.attributes[k].array), w: 4 };   /* 動きの違う所はつながない */
  const n = g.index ? g.index.count : P.count, I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = g.index ? g.index.array[i] : i;
  busy++; wait.set(++wid, (r) => { if (!r || r.idx.length > n * 0.8) return; const o = build({ attributes: Object.fromEntries(['position', 'skinIndex', 'skinWeight'].filter((k) => g.attributes[k]).map((k) => [k, g.attributes[k]])), groups: g.groups, boundingSphere: g.boundingSphere, computeBoundingSphere() { g.computeBoundingSphere(); this.boundingSphere = g.boundingSphere; } }, r); o.userData = {}; shade.set(g, o); });
  W[wid % CREW].postMessage({ id: wid, A, I, G: g.groups.length > 1 ? g.groups.map((q) => [q.start, q.count, q.materialIndex]) : [[0, n, 0]], eps }, [I.buffer]);
}
/** 影を描く間だけ、影用の形に差し替える */
export function lightShadows(R, lod) {
  const S = R.shadowMap, f = S.render; S.render = function (lights, scene, cam) {
    if (!lights.some((l) => l.shadow && (l.shadow.autoUpdate || l.shadow.needsUpdate)) || scene !== lod.scene) return f.call(this, lights, scene, cam);
    const was = []; const one = (m, L) => { if (!m.visible || !usable(m) || !m.castShadow) return; const g = dark(m, L); if (g) { was.push(m, m.geometry); m.geometry = g; } };
    for (const r of lod.roots) if (r.visible) r.traverseVisible((m) => { if (m.isMesh && m.layers.mask) one(m, r.userData.lodL || 0); }); for (const m of lod.inst) one(m, lod.iL || 0);
    try { f.call(this, lights, scene, cam); } finally { for (let i = 0; i < was.length; i += 2) was[i].geometry = was[i + 1]; }
  };
}
let wid = 0; const ready = [];
function ask(g, l, cell, skin) {
  const c = cache.get(g), n = g.index ? g.index.count : g.attributes.position.count, A = {}, done = (r) => ready.push([g, l, cell, r, skin]);
  for (const k in g.attributes) { const s = g.attributes[k]; if (s.isInstancedBufferAttribute || s.isInterleavedBufferAttribute) { c[l] = g; return; } let a = s.array; if (s.normalized) { a = new Float32Array(s.count * s.itemSize); for (let i = 0; i < s.count; i++) for (let j = 0; j < s.itemSize; j++) a[i * s.itemSize + j] = s.getComponent(i, j); } A[k] = { a, w: s.itemSize }; }
  if (skin && !posed(skin, A)) { c[-l] = 0; return; }   /* あとで、もう一度作る */
  const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = g.index ? g.index.array[i] : i; const G = g.groups.length > 1 ? g.groups.map((q) => [q.start, q.count, q.materialIndex]) : [[0, n, 0]];
  busy++; wait.set(++wid, done); W[wid % CREW].postMessage({ id: wid, A, I, G, eps: cell * 0.33 }, [I.buffer]);
}
/** 畳んだ結果から形を組む */
function build(g, r) {
  const o = new THREE.BufferGeometry(), { src, idx, groups } = r; for (const k in g.attributes) { const s = g.attributes[k], w = s.itemSize, a = new s.array.constructor(src.length * w); for (let i = 0; i < src.length; i++) for (let j = 0; j < w; j++) a[i * w + j] = s.array[src[i] * w + j]; o.setAttribute(k, new THREE.BufferAttribute(a, w, s.normalized)); }
  o.setIndex(new THREE.BufferAttribute(src.length < 65536 ? Uint16Array.from(idx) : idx, 1)); if (g.groups.length > 1) for (const [s, c, m] of groups) o.addGroup(s, c, m); if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere.clone(); o.userData.lodOf = g.userData?.lodOf || g; return o;
}

export class Lod {
  constructor(camera) { this.camera = camera; this.at = 0; this.on = true; this.roots = []; this.inst = []; }
  /** 段の決め方：近づくときと離れるときで境目をずらし、行き来でちらつかせない */
  level(d, was = 0) { let L = 0; for (let i = 1; i < STEP.length; i++) if (d > STEP[i][0] * (was >= i ? 0.93 : 1.03)) L = i; return L; }
  /** roots: 物ごとの Group の並び（毎フレーム少しずつ見て回る）。inst: まとめて描いている木など */
  update(roots, inst, target) {
    const cp = this.camera.position, n = roots.length; this.roots = roots; this.inst = inst;
    for (let k = Math.min(n, Math.max(12, n / 12 | 0)); k > 0; k--) { const r = roots[this.at++ % n]; if (!r || !r.visible) continue; v.setFromMatrixPosition(r.matrixWorld); if (r.scale.y < 0.99 && !r.userData.lodAny) continue;   /* 建築の途中で伸びている建物は触らない */ const L = this.on ? this.level(cp.distanceTo(v), r.userData.lodL) : 0; r.userData.lodL = L; r.traverse((m) => { if (usable(m)) put(m, L); }); }
    const L = this.on ? this.level(cp.distanceTo(target) * 0.9, this.iL) : 0; this.iL = L; for (const m of inst) if (usable(m)) put(m, L);
    const w = worker(); if (w) for (const t0 = performance.now(); queue.length && busy < CREW * 4 && performance.now() - t0 < 1.5;) { const [g, l, cell, skin] = queue.shift(); ask(g, l, cell, skin); }
    if (w && !queue.length) for (const t0 = performance.now(); late.length && busy < CREW * 2 && performance.now() - t0 < 1;) askDark(late.shift());
    for (const t0 = performance.now(), from = w ? ready : queue; from.length && performance.now() - t0 < 2.5;) {
      const [g, l, cell, r, skin] = from.shift(), c = cache.get(g), n = g.index ? g.index.count : g.attributes.position.count; if (!r) { c[l] = skin ? g : lighten(g, cell); continue; }
      const a = r.idx.length < n * 0.92 ? build(g, r) : g, b = skin ? a : lighten(a, cell); b.userData.lodOf = b === g ? undefined : g; c[l] = b;
    }
  }
}
