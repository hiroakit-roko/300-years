// 部品を動かして見せる模型（人・動物・車）を、骨つきの1つの形にまとめる。部品ごとに1回ずつだった描画が、材質ごとに1回で済む。見た目と動きは同じ。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lighten } from './lod.js';
import { HI } from './detail.js';

/** 細かさの段：[使い始める距離, ます目]。1画素に満たない凹凸だけをまとめる */
export const BAND = HI ? [[0, 0], [11, 0.0066], [24, 0.0148]] : [[0, 0]];
const FIELD = [[0, 0]];   /* 盤面用：元の形のまままとめ、遠くの軽い形は兵と同じく lod.js が作る */
const slim = new WeakMap();
/** 形 g の軽い形（cell は g の座標でのます目）。一度だけ作る */
export const slimOf = (g, cell) => { if (!cell) return g; let c = slim.get(g); if (!c) slim.set(g, c = {}); const k = Math.round(cell * 2e4); return (c[k] ||= lighten(g, cell)); };
/** 段ごとの形を1つの面の並びにつなぐ。R[段]=[始まり,数] */
export function stack(list) { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (!g) return null; let at = 0; g.userData.R = list.map((q) => { const n = q.index.count, o = [at, n]; at += n; return o; }); return g; }
const P = new THREE.Vector3();
/** 描く直前に、カメラからの距離に合う段だけを描く。影は dark 段（影の1画素より細かい凹凸は、影に出ない）。at=中心（なければ物の位置）、r=大きさ */
export function banded(m, r, dark, at = null) {
  const R = m.geometry.userData.R; if (!R || R.length < 2) return m; const use = (g, L) => g.setDrawRange(R[L][0], R[L][1]);
  m.onBeforeRender = (_r, _s, cam, g) => { const d = cam.position.distanceTo(at || P.setFromMatrixPosition(m.matrixWorld)) - r; let L = 0; for (let i = 1; i < BAND.length; i++) if (d > BAND[i][0]) L = i; use(g, L); };
  m.onBeforeShadow = (_r, _o, _c, _s, g) => use(g, Math.min(dark, R.length - 1)); return m;
}
const cache = new Map();
const plain = (m) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && !Array.isArray(m.material) && !m.material.isShaderMaterial && !m.material.transparent && !m.geometry.morphAttributes.position && !Object.hasOwn(m, 'onBeforeRender');

/** 部品 m の形に、骨の番号 n を付けた写し */
function part(m, n, flip, cell, det) {
  const q = slimOf(m.geometry, cell / (Math.cbrt(Math.abs(det)) || 1)).clone(), c = q.attributes.position.count; q.clearGroups(); q.userData = {}; q.morphAttributes = {}; q.morphTargetsRelative = false;
  if (!q.index) q.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: c }, (_, i) => i), 1));
  if (flip) { const I = q.index; for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, t); } }
  const X = new Uint16Array(c * 4), Y = new Float32Array(c * 4); for (let i = 0; i < c; i++) { X[i * 4] = n; Y[i * 4] = 1; }
  q.setAttribute('skinIndex', new THREE.BufferAttribute(X, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(Y, 4)); return q;
}

/** a の部品をまとめる（少しずつ進める）。出たり消えたりする部品のある模型は、そのまま返す */
export function* rig(a, still = false, B = BAND) {
  const all = []; a.traverse((m) => { if (m.isMesh) all.push(m); }); if (all.length < 3) return a;
  const box = new THREE.Box3(), was = all.map((m) => [m.geometry, m.material]), inv = new THREE.Matrix4();
  for (let i = 0; i < 9; i++) { a.userData.animate?.(i * 0.37, !(still && i % 3 === 2)); a.updateMatrixWorld(true); let ok = true; a.traverse((o) => { if (!o.visible) ok = false; }); all.forEach((m, j) => { if (m.geometry !== was[j][0] || m.material !== was[j][1]) ok = false; }); if (!ok) return a; box.expandByObject(a); }
  const by = new Map(); for (const m of all) { if (!plain(m)) continue; const k = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, ...Object.keys(m.geometry.attributes).sort().map((n) => n + m.geometry.attributes[n].itemSize + m.geometry.attributes[n].array.constructor.name + m.geometry.attributes[n].normalized)].join(); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  const det = new Map(all.map((m) => [m, m.matrixWorld.determinant()]));   /* 途中で大きさが変わっても、はじめの寸法で作る */
  const tall = Math.min(0.08, (box.max.y - box.min.y) * 0.5), ball = box.applyMatrix4(inv.copy(a.matrixWorld).invert()).getBoundingSphere(new THREE.Sphere()); ball.radius *= 1.15;
  for (const L of by.values()) {
    if (L.length < 2) continue; const flip = L.map((m) => det.get(m) < 0), key = L.map((m, i) => m.geometry.uuid + (flip[i] ? '-' : '+')).join() + B.length; let g = cache.get(key);
    if (!g) { const A = []; for (const [, cell] of B) { const Q = []; for (let i = 0; i < L.length; i++) { Q.push(part(L[i], i, flip[i], cell, det.get(L[i]))); yield; } A.push(mergeGeometries(Q)); yield; } if (A.some((q) => !q) || !(g = stack(A))) continue; cache.set(key, g); }
    const s = new THREE.SkinnedMesh(g, L[0].material), M = L[0]; s.castShadow = M.castShadow; s.receiveShadow = M.receiveShadow; s.renderOrder = M.renderOrder; s.boundingSphere = ball.clone(); s.userData.tall = tall; banded(s, 0.5, 1);
    a.add(s); s.updateMatrixWorld(true); s.bind(new THREE.Skeleton(L, L.map(() => new THREE.Matrix4())), new THREE.Matrix4()); for (const m of L) m.layers.disableAll();   /* 元の部品は、位置と向きだけを受け持つ骨になる */
  }
  return a;
}

/** 盤面の住民や車を、描く手の空いたときに少しずつまとめる。できるまでは部品のまま動く。sc=大きさ */
const todo = [], left = (a) => a.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.layers.mask) delete m.userData.noLod; });   /* まとめなかった部品は、いつもの軽い形（lod.js）に任せる */
export function fuse(a, sc) {
  const was = a.scale.x; a.scale.setScalar(sc); a.traverse((m) => { if (m.isMesh) m.userData.noLod = true; });
  const it = rig(a, true, FIELD), r = it.next(); a.scale.setScalar(was); if (r.done) left(a); else todo.push([it, a]);
}
export function fuseStep(ms = 1) { for (const t0 = performance.now(); todo.length && performance.now() - t0 < ms;) if (todo[0][0].next().done) left(todo.shift()[1]); }
