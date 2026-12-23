// 未踏の地に眠る物資の山の描画（モデルは Astra の cache.js）。見たことのある場所のものだけ出す
import * as THREE from 'three';
import { createCache } from './cache.js';
import { seen } from './fog.js';
import { room, spend } from './spare.js';

export class CacheView {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.m = new Map(); this.t = 0; }
  clear() { for (const o of this.m.values()) this.g.remove(o); this.m.clear(); }
  update(dt, s, ox, oz) {
    this.t += dt;
    if (!s || !s.caches) return;
    const live = new Set();
    for (const c of s.caches) {
      live.add(c.id);
      let o = this.m.get(c.id);
      if (!o) { if (!room()) continue; o = spend(() => createCache('cache_' + c.k)); o.scale.setScalar(1.25); o.rotation.y = (c.id * 2.4) % 6.28; this.g.add(o); this.m.set(c.id, o); }
      o.visible = seen(s, c.x, c.y);
      if (!o.visible) continue;
      o.position.set(c.x + ox, 0, c.y + oz);
      o.userData.animate?.(this.t + c.id);
    }
    for (const [id, o] of this.m) if (!live.has(id)) { this.g.remove(o); this.m.delete(id); }
  }
}
