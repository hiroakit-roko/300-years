// 映画の場面の先読み。いまの場面を映しながら、次からの舞台を少しずつ作り、描く支度まで済ませておく。
// 場面が替わったときには描くだけになっているので、画面が止まらない。
import * as THREE from 'three';

/** 舞台の作り手 gen（細切れに進む）を包む。呼べば舞台を返す（途中なら残りを一気に作る）。step() は一歩だけ進めて、出来たら true */
export const staged = (gen) => { let g = null, o = null; const f = () => { if (!o) { g ||= gen(); let r; do r = g.next(); while (!r.done); o = r.value; } return o; }; f.step = () => { if (o) return true; const r = (g ||= gen()).next(); f.hold = r.value?.then ? r.value : null; if (r.done) o = r.value; return !!r.done; };   /* hold：続ける前に待つ約束 */ f.made = () => o; return f; };

const shown = (m, top) => { for (let q = m; q && q !== top; q = q.parent) if (!q.visible) return false; return true; };
const sent = new WeakMap(), BIG = 9e5;   /* 面 → 送るためだけの仮の面。元の面があるあいだ持っておく */
/** 大きな面の頂点の列を、一列ずつ送る。同じ列を持つ仮の面を「0枚だけ描く」と、列だけが送られる */
function* sendSteps(r, list, target, cam, gap) {   /* gap：約 1MB 送るたびに返す印。続けて送ると詰まって待たされるので、映画の途中では次のコマへ回す */
  let mesh = null, sc = null, sum = 0;
  for (const { geometry: g } of list) { if (!g || sent.has(g)) continue; const cols = [...Object.values(g.attributes), g.index].filter((a) => a?.isBufferAttribute && !a.isInstancedBufferAttribute && a.array); if (cols.reduce((n, a) => n + a.array.byteLength, 0) < BIG) continue; const keep = []; sent.set(g, keep);
    for (const a of cols) { const t = new THREE.BufferGeometry(); if (a === g.index) { t.setAttribute('position', g.attributes.position); t.setIndex(a); } else t.setAttribute('position', a); t.setDrawRange(0, 0); t.boundingSphere = new THREE.Sphere(); keep.push(t);
      if (!mesh) { mesh = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); mesh.frustumCulled = false; sc = new THREE.Scene(); sc.add(mesh); } mesh.geometry = t; const o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(target); try { r.render(sc, cam); } finally { r.setRenderTarget(o); r.autoClear = ac; } sum += a.array.byteLength; if (sum > 9e5) { sum = 0; yield gap; } else yield; } }
}
/** 骨で動く面の外枠。three.js は全部の点を骨まで計算して求める（髪は十数万点）ので、間引いた点から少し広めに求めておく */
const _p = new THREE.Vector3(), _b = new THREE.Box3();
function bound(m) {
  if (!m.isSkinnedMesh || m.boundingSphere) return; const n = m.geometry?.attributes?.position?.count || 0; if (n < 6000) return;
  const k = Math.ceil(n / 3000), at = (f) => { for (let i = 0; i < n; i += k) f(m.getVertexPosition(i, _p)); }; _b.makeEmpty(); at((q) => _b.expandByPoint(q)); const s = _b.getBoundingSphere(new THREE.Sphere()); let d = 0; at((q) => { d = Math.max(d, q.distanceTo(s.center)); }); s.radius = d * 1.04 + 0.02; m.boundingSphere = s;
}
/** scene を描く支度。シェーダーは裏で組み立てさせ、面は数枚ずつ小さく描いて送る。隠してある物も、灯りを全部ともした姿も済ませる */
export function* rehearse(r, scene, target, cam, gap) {
  const rest = 'rest';
  const list = [], lights = [], hidden = []; scene.traverse((m) => { if (m.isMesh || m.isSprite || m.isPoints || m.isLine) list.push(m); if (m.isLight) lights.push([m, shown(m, scene)]); if (!m.visible) hidden.push(m); });
  const looks = lights.some(([, on]) => !on) ? [false, true] : [false], vp = target.viewport.clone(), sc = target.scissor.clone();
  /** all：灯りを全部ともすか。only：描く面 */
  const on = (all, only, f) => { const t = r.getRenderTarget(), ac = r.autoClear, bg = scene.background, L0 = lights.map(([l]) => l.visible), H = hidden.filter((m) => !m.isLight && !m.visible), M = list.map((m) => [m.layers.mask, m.frustumCulled]);
    for (const m of H) m.visible = true; lights.forEach(([l, was]) => { l.visible = all || was; }); for (const m of list) m.layers.mask = 0; for (const m of only) { m.layers.mask = 1; m.frustumCulled = false; }
    target.viewport.set(0, 0, 48, 27); target.scissor.set(0, 0, 48, 27); target.scissorTest = true; r.setRenderTarget(target); r.autoClear = true;
    try { return f(); } finally { target.viewport.copy(vp); target.scissor.copy(sc); target.scissorTest = false; r.setRenderTarget(t); r.autoClear = ac; scene.background = bg; for (const m of H) m.visible = false; lights.forEach(([l], i) => { l.visible = L0[i]; }); list.forEach((m, i) => { m.layers.mask = M[i][0]; m.frustumCulled = M[i][1]; }); } };
  const seen = new Set(), kinds = []; for (const m of list) { const k = [].concat(m.material).map((q) => q.uuid).join() + !!m.isSkinnedMesh + !!m.isInstancedMesh + !!m.instanceColor + !!m.receiveShadow + Object.keys(m.geometry?.attributes || {}) + Object.entries(m.geometry?.morphAttributes || {}).map(([n, l]) => n + l.length); if (!seen.has(k)) { seen.add(k); kinds.push(m); } }
  let ok = 0, want = 0; for (const all of looks) for (const m of kinds) { want++; const kids = m.children; m.children = []; try { on(all, [], () => r.compileAsync(m, cam, scene)).then(() => ok++, () => ok++); } finally { m.children = kids; } yield; }
  for (let i = 0; i < 600 && ok < want; i++) yield rest;
  /* 絵（瞳など）と、頂点の多い面は、描く前に一つずつ送っておく */
  const pics = new Set(); for (const m of list) for (const q of [].concat(m.material)) for (const k in q) { const t = q[k]; if (t?.isTexture && t.image && !t.isRenderTargetTexture && !t.isCubeTexture) pics.add(t); } for (const t of pics) { r.initTexture(t); yield; }
  yield* sendSteps(r, list, target, cam, gap);
  for (const all of looks) for (let i = 0; i < list.length;) { const part = []; let v = 0; while (i < list.length && part.length < 3) { const g = list[i].geometry, w = (g?.attributes?.position?.count || 0) * (1 + 2 * (g?.morphAttributes?.position?.length || 0)); if (part.length && v + w > 40000) break; if (g && !g.boundingSphere) g.computeBoundingSphere(); v += w; bound(list[i]); part.push(list[i++]); }   /* 表情の動きを持つ面は、そのぶん重く数える */ on(all, part, () => r.render(scene, cam)); yield; }
}

/** 映画 film の、これから出てくる舞台を順に用意する */
export class Ahead {
  constructor(r, target, film) { this.r = r; this.film = film; this.cam = new THREE.PerspectiveCamera(46, 1.78, 0.05, 1500); this.cam.position.set(0, 2, 6); this.cam.lookAt(0, 1.4, 0); this.cam.updateMatrixWorld(); this.made = new Set(); this.pause = 0; this.g = this.#run(target); }
  *#run(target) {
    for (const set of new Set(this.film.map((q) => q.set))) { if (!set.step || set.made()) continue; while (!set.step()) yield; const o = set(); this.made.add(o); yield;
      if (!target) continue; const G = rehearse(this.r, o.scene, target, this.cam, 'rest'); for (;;) { if (this.now === o) break; /* もう本番が始まっていれば、あとは本番に任せる */ const q = G.next(); if (q.done) break; yield q.value; } }
  }
  /** 毎コマ呼ぶ。ms：このコマで使ってよい時間 */
  step(now, ms) { if (!this.g || this.pause-- > 0) return; this.now = now; this.pause = 0; const t0 = performance.now(); try { do { const q = this.g.next(); if (q.done) { this.g = null; return; } if (q.value === 'rest') return; } while (performance.now() - t0 < ms); if (performance.now() - t0 > 10) this.pause = 3; /* 重い一歩のあとは、間をあける */ } catch (e) { console.warn('ahead', e); this.g = null; } }
}
