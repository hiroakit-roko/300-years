// 荷を運ぶ人：生産の建物から、いちばん近い倉庫か集落へ荷を担いで歩き、空手で戻る（見た目だけ。資源の計算は変えない）
// 模型は porter.js（Astra 6.3 作）
import * as THREE from 'three';
import { BUILDINGS as B } from './data.js';
import { createPorter } from './porter.js';

const rnd = Math.random;
const KIND = (def) => (!def.prod || def.fixed ? null : def.prod.wood ? 'wood' : def.prod.stone ? 'stone' : def.prod.food ? 'food' : def.prod.gold ? 'goods' : null);
export const HAUL = { max: 14, reach: 10, sc: 1.45, heavy: 0.4, light: 0.62 };

export class Haul {
  constructor(scene, lowEnd) { this.g = new THREE.Group(); scene.add(this.g); this.list = []; this.k = lowEnd ? 0.5 : 1; this.t = 0; this.acc = 0; }
  reset() { for (const a of this.list) this.g.remove(a.obj); this.list.length = 0; this.acc = 0; }
  #spawn(s) {
    const src = [], dst = [];
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || b.site) continue; const def = B[b.id];
      if (def.store || b.id === 'center') dst.push(i);
      else if (KIND(def) && b.ok !== false && !b.flood && !b.out) src.push(i); }
    if (!src.length || !dst.length) return;
    const busy = new Set(this.list.map((a) => a.from));
    for (let n = 0; n < 6; n++) {
      const i = src[Math.floor(rnd() * src.length)]; if (busy.has(i)) continue;
      const x = (i % s.w) + 0.5, z = ((i / s.w) | 0) + 0.5; let best = -1, bd = HAUL.reach;
      for (const j of dst) { const d = Math.hypot((j % s.w) + 0.5 - x, ((j / s.w) | 0) + 0.5 - z); if (d < bd) { bd = d; best = j; } }
      if (best < 0 || bd < 1.6) continue;
      const obj = createPorter(KIND(B[s.b[i].id]), s.era || 0); if (!obj) return;
      obj.userData.setLoaded?.(true); obj.scale.setScalar(0.01); this.g.add(obj);
      this.list.push({ obj, from: i, x, z, hx: x, hz: z, tx: (best % s.w) + 0.5, tz: ((best / s.w) | 0) + 0.5, back: false, born: this.t, ph: rnd() * 9 });
      return;
    }
  }
  update(dt, sp, s, ox, oz, night = 0, rain = 0) {
    if (!s || !s.b) return;
    const mv = Math.min(sp, 3); this.t += dt; this.acc += dt * Math.max(mv, 0.2);
    const rest = night > 0.4 || s.raid?.live || s.over;   /* 夜と侵攻中は新しく出さない（歩いている人は運び終える） */
    if (this.acc > 1.1) { this.acc = 0; if (!rest && this.list.length < Math.ceil(HAUL.max * this.k * (rain > 0.6 ? 0.5 : 1))) this.#spawn(s); }
    for (let k = this.list.length - 1; k >= 0; k--) {
      const a = this.list[k], o = a.obj;
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), step = (a.back ? HAUL.light : HAUL.heavy) * dt * mv;
      if (a.dead) { const f = 1 - (this.t - a.dead) / 0.35; if (f <= 0) { this.g.remove(o); this.list.splice(k, 1); continue; } o.scale.setScalar(Math.max(0.01, f) * HAUL.sc); }
      else {
        if (d <= Math.max(step, 0.3)) {
          if (a.back) a.dead = this.t;
          else { a.back = true; a.tx = a.hx; a.tz = a.hz; o.userData.setLoaded?.(false); this.onDrop?.(a.x, a.z); }
        } else { a.x += dx / d * step; a.z += dz / d * step; o.rotation.y = Math.atan2(dx, dz); }
        o.scale.setScalar(Math.min(1, Math.max(0.01, (this.t - a.born) / 0.35)) * HAUL.sc);
      }
      o.position.set(a.x + ox, 0, a.z + oz);
      o.userData.animate?.(this.t + a.ph, mv > 0 && !a.dead);
    }
  }
}
