// 遠くの物の軽量化：画面で1画素に満たない凹凸をまとめた「軽い形」を、元の形から自動で作って差し替える。寄れば元の形に戻る。
// 位置をます目にそろえ、つぶれた面を捨てる。同じ場所の頂点は必ず同じ所へ動くので、すき間は開かない。
import * as THREE from 'three';

/** 段ごとの、使い始める距離と、ます目の大きさ（1マス=1） */
const STEP = [[0, 0], [9, 0.0042], [14.5, 0.0075], [24, 0.0135]];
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
  if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere.clone(); o.userData.lodOf = g; return o;
}
const usable = (m) => m.isMesh && !m.isSkinnedMesh && m.geometry && (!m.geometry.morphAttributes.position || m.geometry.userData.soft) && m.geometry.attributes.position && m.geometry.attributes.position.usage === THREE.StaticDrawUsage && m.geometry.drawRange.count === Infinity && !m.userData.noLod;

/** メッシュ1つを段 L の形にする。まだ作っていなければ順番待ちに入れ、できるまで今の形のまま */
function put(m, L) {
  const full = m.geometry.userData.lodOf || m.geometry; if (!L) { if (m.geometry !== full) m.geometry = full; return; }
  if ((full.index ? full.index.count : full.attributes.position.count) < MIN_TRI * 3) return;
  let c = cache.get(full); if (!c) cache.set(full, c = []);
  if (c[L]) { if (m.geometry !== c[L]) m.geometry = c[L]; return; }
  if (c[-L]) return; c[-L] = 1;
  const s = Math.cbrt(Math.abs(m.matrixWorld.determinant())) || 1; let k = 1; if (m.isInstancedMesh && m.count) { const M = new THREE.Matrix4(); m.getMatrixAt(0, M); k = Math.cbrt(Math.abs(M.determinant())) || 1; }
  queue.push([full, L, STEP[L][1] / (s * k)]);
}

export class Lod {
  constructor(camera) { this.camera = camera; this.at = 0; this.on = true; }
  /** 段の決め方：近づくときと離れるときで境目をずらし、行き来でちらつかせない */
  level(d, was = 0) { let L = 0; for (let i = 1; i < STEP.length; i++) if (d > STEP[i][0] * (was >= i ? 0.93 : 1.03)) L = i; return L; }
  /** roots: 物ごとの Group の並び（毎フレーム少しずつ見て回る）。inst: まとめて描いている木など */
  update(roots, inst, target) {
    const cp = this.camera.position, n = roots.length;
    for (let k = Math.min(n, Math.max(12, n / 12 | 0)); k > 0; k--) { const r = roots[this.at++ % n]; if (!r || !r.visible) continue; v.setFromMatrixPosition(r.matrixWorld); if (r.scale.y < 0.99 && !r.userData.lodAny) continue;   /* 建築の途中で伸びている建物は触らない */ const L = this.on ? this.level(cp.distanceTo(v), r.userData.lodL) : 0; r.userData.lodL = L; r.traverse((m) => { if (usable(m)) put(m, L); }); }
    const L = this.on ? this.level(cp.distanceTo(target) * 0.9, this.iL) : 0; this.iL = L; for (const m of inst) if (usable(m)) put(m, L);
    for (const t0 = performance.now(); queue.length && performance.now() - t0 < 2.5;) { const [g, l, cell] = queue.shift(), c = cache.get(g); c[l] = lighten(g, cell); }
  }
}
