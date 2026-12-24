// 発明の場面の先読み。研究が始まったら、舞台・人・材質・面を、盤面を描く合間に少しずつ用意しておく。
// 研究が終わったときには、もう描くだけになっているので、画面が止まらない。
import * as THREE from 'three';
import { inventPlan, eraSteps, lastSteps } from './films.js';
import { rehearse } from './ahead.js';
import { inventSteps } from './sets.js';

export class Prep {
  constructor(view, cin) { this.view = view; this.cin = cin; this.id = null; this.o = null; this.cam = new THREE.PerspectiveCamera(46, 1.78, 0.05, 1500); this.cam.position.set(-1, 1.75, 5); this.cam.lookAt(0.7, 0, -7); this.rest = 0; }
  drop() { if (this.o) this.o.scene.clear(); this.g = this.o = this.id = null; this.done = false; }
  /** この技術の場面を用意する（同じものなら何もしない） */
  want(id) { if (this.id === id) return; this.drop(); this.id = id; if (id) { const { ids, era } = inventPlan(id); this.g = this.#steps(ids, era); this.rest = 20; } }
  /** 次の時代へ渡る映画の舞台。発明の用意がなく、窓が開いて盤面が止まっている間だけ進める */
  era(e, last = false) { const k = last ? 'last' + e : e; if (this.eraN === k) return; this.eraN = k; this.eg = e < 8 ? this.#eraSteps(e, last) : null; }   /* last：寿命の結末の舞台 */
  eraReady(e) { return this.eraN === e && !this.eg; }
  *#eraSteps(e, last) { const o = yield* (last ? lastSteps : eraSteps)(e); yield; const { r, post } = this.cin; if (post.a) for (const q of rehearse(r, o.scene, post.a, this.cam)) { if (q) this.idle = true; yield; } }
  eraStep() {
    if (!this.eg || this.g || this.cin.active) return; this.idle = false; const t0 = performance.now(); let dt = 0;
    try { do { if (this.eg.next().done) { this.eg = null; return; } dt = performance.now() - t0; } while (dt < 14 && !this.idle); } catch (e) { console.warn('prep', e); this.eg = null; }
  }
  waiting(id) { return this.id === id && !this.done; }
  /** 用意できた舞台を渡す。違う技術や途中なら null（その場で作る） */
  take(id) { if (this.id === id && this.done) { const o = this.o; this.o = null; this.drop(); return o; } this.drop(); return null; }
  *#steps(ids, era) {
    this.o = yield* inventSteps(ids, era); const { scene } = this.o, r = this.view.renderer, post = this.cin.post; yield;
    if (!post.a) return;   /* まだ一度も映画の画面を使っていない */
    /* 描く先を本番と同じにして、少しずつ小さく描く。シェーダーは裏で組み立てさせ、面は数枚ずつ GPU へ送る */
    const on = (f) => { const t = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(post.a); r.autoClear = true; try { return f(); } finally { r.setRenderTarget(t); r.autoClear = ac; } };
    const list = []; scene.traverse((m) => { if (m.isMesh || m.isSprite || m.isPoints || m.isLine) list.push({ m, mask: m.layers.mask, cull: m.frustumCulled }); });
    /* 材質の違うものから1つずつ組み立てる */
    const seen = new Set(), lights = []; scene.traverse((m) => { if (m.isLight) lights.push(m); }); let ready = 0, want = 0;
    for (const { m } of list) { const k = [].concat(m.material).map((q) => q.uuid).join() + !!m.isSkinnedMesh + !!m.isInstancedMesh + !!m.receiveShadow + !!m.geometry?.morphAttributes?.position; if (seen.has(k)) continue; seen.add(k); want++; on(() => r.compileAsync(m, this.cam, scene)).then(() => ready++, () => ready++); yield; }
    for (let i = 0; i < 400 && ready < want; i++) { this.idle = true; yield; }
    const vp = post.a.viewport.clone(), draw = (S) => { for (const q of list) { q.m.layers.mask = 0; } for (const q of S) { q.m.layers.mask = 1; q.m.frustumCulled = false; } post.a.viewport.set(0, 0, 48, 27); try { on(() => r.render(scene, this.cam)); } finally { post.a.viewport.copy(vp); for (const q of list) { q.m.layers.mask = q.mask; q.m.frustumCulled = q.cull; } } };
    for (let i = 0; i < list.length; i += 3) { draw(list.slice(i, i + 3)); yield; }
  }
  /** 毎コマ呼ぶ。quiet=窓が開いていて盤面が止まっている、hurry=研究はもう終わっていて待っている */
  step(quiet, hurry) {
    if (!this.g || this.cin.active) return; if (!quiet && !hurry && this.rest-- > 0) return;
    const t0 = performance.now(), cap = hurry ? 14 : quiet ? 20 : 4; this.idle = false; let dt = 0;
    try { do { const r = this.g.next(); if (r.done) { this.g = null; this.done = true; return; } dt = performance.now() - t0; } while (dt < cap && !this.idle); } catch (e) { console.warn('prep', e); this.g = null; this.done = false; this.o = null; this.id = null; return; }
    (this.log ||= []).push(Math.round(dt)); if (dt > 12) this.rest = Math.min(30, Math.round(dt / 3));   /* 重い一歩のあとは、間をあける */
  }
}
