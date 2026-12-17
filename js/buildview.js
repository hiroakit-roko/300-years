// 建設の描画：集落の中心から敷地へ歩く職人を置いて動かすだけ（モデルは Astra の construct.js）
import * as THREE from 'three';
import { createBuilder } from './construct.js';
import { createBuilder2 } from './people4.js';   /* Astra 6.3 作 */
const builder2 = (id) => createBuilder2(id) || createBuilder(id);

export const eraKind = (era) => (era < 1 ? 'primitive' : era < 2 ? 'classical' : era < 4 ? 'medieval' : era < 5 ? 'industrial' : era < 6 ? 'modern' : 'future');

export class BuildView {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.crews = new Map(); this.t = 0; }
  clear() { for (const c of this.crews.values()) for (const m of c.men) this.g.remove(m); this.crews.clear(); for (const c of this.back || []) for (const m of c.men) this.g.remove(m); this.back = []; }
  /** 建ち上がったあと、職人が集落へ歩いて帰る */
  leave(s, x, y, n = 1) {
    this.back ||= []; if (this.back.length > 8) return;
    const kind = 'builder_' + eraKind(s.era), men = [];
    for (let k = 0; k < n; k++) { const m = builder2(kind); m.scale.setScalar(1.9); this.g.add(m); men.push(m); }
    this.back.push({ men, f: 0, x, y });
  }
  update(dt, s, ox, oz) {
    this.t += dt;
    if (!s) return;
    const seen = new Set(), kind = 'builder_' + eraKind(s.era);
    for (let i = 0; i < s.b.length; i++) {
      const b = s.b[i];
      if (!b || b.id !== 'site' || b.wait || !(b.walk > 0) || !b.walk0) continue;
      seen.add(i);
      let c = this.crews.get(i);
      if (!c) {
        // 高い建物ほど人数が多い（1〜3人）。少しずつ間をあけて一列で歩く
        const n = b.need > 30 ? 3 : b.need > 12 ? 2 : 1, men = [];
        for (let k = 0; k < n; k++) { const m = builder2(kind); m.scale.setScalar(1.9); this.g.add(m); men.push(m); }
        c = { men, f: 0, x: i % s.w, y: (i / s.w) | 0 }; this.crews.set(i, c);
      }
      const want = 1 - Math.max(0, b.walk) / b.walk0;
      c.f += (want - c.f) * Math.min(1, dt * 1.2);
      const fr = b.from || [s.cx, s.cy], ax = fr[0] + 0.5, az = fr[1] + 0.9, bx = c.x + 0.5, bz = c.y + 0.5, len = Math.hypot(bx - ax, bz - az) || 1;
      c.men.forEach((m, k) => {
        const f = Math.max(0, Math.min(1, c.f - (k * 0.45) / len)), side = (k % 2 ? 0.16 : -0.16) * (k ? 1 : 0);
        m.position.set(ax + (bx - ax) * f + ((bz - az) / len) * side + ox, 0, az + (bz - az) * f - ((bx - ax) / len) * side + oz);
        m.rotation.y = Math.atan2(bx - ax, bz - az);
        m.userData.animate(this.t + k * 0.37, f > 0 && f < 1);
      });
    }
    for (let n = (this.back ||= []).length - 1; n >= 0; n--) {
      const c = this.back[n], ax = c.x + 0.5, az = c.y + 0.5, bx = s.cx + 0.5, bz = s.cy + 0.9, len = Math.hypot(bx - ax, bz - az) || 1;
      c.f += (dt * 1.5) / len;
      c.men.forEach((m, k) => { const f = Math.max(0, Math.min(1, c.f - (k * 0.45) / len)); m.position.set(ax + (bx - ax) * f + ox, 0, az + (bz - az) * f + oz); m.rotation.y = Math.atan2(bx - ax, bz - az); m.userData.animate(this.t + k * 0.37, f > 0 && f < 1); });
      if (c.f - (c.men.length * 0.45) / len >= 1) { for (const m of c.men) this.g.remove(m); this.back.splice(n, 1); }
    }
    for (const [i, c] of this.crews) if (!seen.has(i)) { for (const m of c.men) this.g.remove(m); this.crews.delete(i); }
  }
}
