// 映画の場面の先読み。いまの場面を映しながら、次からの舞台を少しずつ作り、描く支度まで済ませておく。
// 場面が替わったときには描くだけになっているので、画面が止まらない。
import * as THREE from 'three';

/** 舞台の作り手 gen（細切れに進む）を包む。呼べば舞台を返す（途中なら残りを一気に作る）。step() は一歩だけ進めて、出来たら true */
export const staged = (gen) => { let g = null, o = null; const f = () => { if (!o) { g ||= gen(); let r; do r = g.next(); while (!r.done); o = r.value; } return o; }; f.step = () => { if (o) return true; const r = (g ||= gen()).next(); if (r.done) o = r.value; return !!r.done; }; f.made = () => o; return f; };

const shown = (m, top) => { for (let q = m; q && q !== top; q = q.parent) if (!q.visible) return false; return true; };
/** scene を描く支度。シェーダーは裏で組み立てさせ、面は数枚ずつ小さく描いて送る。隠してある物も、灯りを全部ともした姿も済ませる */
export function* rehearse(r, scene, target, cam, rest = 'rest') {
  const list = [], lights = [], hidden = []; scene.traverse((m) => { if (m.isMesh || m.isSprite || m.isPoints || m.isLine) list.push(m); if (m.isLight) lights.push([m, shown(m, scene)]); if (!m.visible) hidden.push(m); });
  const looks = lights.some(([, on]) => !on) ? [false, true] : [false], vp = target.viewport.clone(), sc = target.scissor.clone();
  /** all：灯りを全部ともすか。only：描く面 */
  const on = (all, only, f) => { const t = r.getRenderTarget(), ac = r.autoClear, bg = scene.background, L0 = lights.map(([l]) => l.visible), H = hidden.filter((m) => !m.isLight && !m.visible), M = list.map((m) => [m.layers.mask, m.frustumCulled]);
    for (const m of H) m.visible = true; lights.forEach(([l, was]) => { l.visible = all || was; }); for (const m of list) m.layers.mask = 0; for (const m of only) { m.layers.mask = 1; m.frustumCulled = false; }
    target.viewport.set(0, 0, 48, 27); target.scissor.set(0, 0, 48, 27); target.scissorTest = true; r.setRenderTarget(target); r.autoClear = true;
    try { return f(); } finally { target.viewport.copy(vp); target.scissor.copy(sc); target.scissorTest = false; r.setRenderTarget(t); r.autoClear = ac; scene.background = bg; for (const m of H) m.visible = false; lights.forEach(([l], i) => { l.visible = L0[i]; }); list.forEach((m, i) => { m.layers.mask = M[i][0]; m.frustumCulled = M[i][1]; }); } };
  const seen = new Set(), kinds = []; for (const m of list) { const k = [].concat(m.material).map((q) => q.uuid).join() + !!m.isSkinnedMesh + !!m.isInstancedMesh + !!m.instanceColor + !!m.receiveShadow + !!m.geometry?.morphAttributes?.position; if (!seen.has(k)) { seen.add(k); kinds.push(m); } }
  let ok = 0, want = 0; for (const all of looks) for (const m of kinds) { want++; const kids = m.children; m.children = []; try { on(all, [], () => r.compileAsync(m, cam, scene)).then(() => ok++, () => ok++); } finally { m.children = kids; } yield; }
  for (let i = 0; i < 600 && ok < want; i++) yield rest;
  for (const all of looks) for (let i = 0; i < list.length;) { const part = []; let v = 0; while (i < list.length && part.length < 3) { const g = list[i].geometry, w = (g?.attributes?.position?.count || 0) * (1 + 2 * (g?.morphAttributes?.position?.length || 0)); if (part.length && v + w > 40000) break; if (g && !g.boundingSphere) g.computeBoundingSphere(); v += w; part.push(list[i++]); }   /* 表情の動きを持つ面は、そのぶん重く数える */ on(all, part, () => r.render(scene, cam)); yield; }
}

/** 映画 film の、これから出てくる舞台を順に用意する */
export class Ahead {
  constructor(r, target, film) { this.r = r; this.film = film; this.cam = new THREE.PerspectiveCamera(46, 1.78, 0.05, 1500); this.cam.position.set(0, 2, 6); this.cam.lookAt(0, 1.4, 0); this.cam.updateMatrixWorld(); this.made = new Set(); this.pause = 0; this.g = this.#run(target); }
  *#run(target) {
    for (const set of new Set(this.film.map((q) => q.set))) { if (!set.step || set.made()) continue; while (!set.step()) yield; const o = set(); this.made.add(o); yield;
      if (!target) continue; const G = rehearse(this.r, o.scene, target, this.cam); for (;;) { if (this.now === o) break; /* もう本番が始まっていれば、あとは本番に任せる */ const q = G.next(); if (q.done) break; yield q.value; } }
  }
  /** 毎コマ呼ぶ。ms：このコマで使ってよい時間 */
  step(now, ms) { if (!this.g || this.pause-- > 0) return; this.now = now; this.pause = 0; const t0 = performance.now(); try { do { const q = this.g.next(); if (q.done) { this.g = null; return; } if (q.value === 'rest') return; } while (performance.now() - t0 < ms); if (performance.now() - t0 > 10) this.pause = 3; /* 重い一歩のあとは、間をあける */ } catch (e) { console.warn('ahead', e); this.g = null; } }
}
