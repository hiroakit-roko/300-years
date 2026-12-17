// 災害の描画：状態（s.dis）を読んで、Astra のモデル（calamity.js）を置いて動かすだけ
import * as THREE from 'three';
import { createCalamity } from './calamity.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// 隕石が落ちる場所の印（赤い輪が縮んでいく）
const AIM_GEO = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
const UP = new THREE.Vector3(0, 1, 0);

export class DisasterView {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.objs = new Map();     // 災害の uid → { k, parts… }
    this.scars = [];           // 終わったあとに残す跡（地割れ・クレーター）
    this.t = 0;
  }
  #make(id) { const m = createCalamity(id); this.g.add(m); return m; }
  #drop(o) { for (const m of o.all) this.g.remove(m); }
  clear() { for (const o of this.objs.values()) this.#drop(o); this.objs.clear(); for (const c of this.scars) this.g.remove(c.m); this.scars = []; }

  update(dt, s, ox, oz) {
    this.t += dt;
    const t = this.t, seen = new Set(), list = (s && s.dis) || [];
    for (const d of list) {
      seen.add(d.uid);
      let o = this.objs.get(d.uid);
      if (!o) { o = { k: d.k, all: [], tiles: new Map() }; this.objs.set(d.uid, o); }
      const add = (id) => { const m = this.#make(id); o.all.push(m); return m; };
      const left = d.life - d.t;
      if (d.k === 'tornado') {
        o.m ||= add('tornado');
        o.m.position.set(d.x + ox, 0, d.y + oz);
        o.m.userData.animate(t, clamp(d.t / d.warn) * clamp(left / 3));
      } else if (d.k === 'blizzard') {
        o.m ||= add('blizzard');
        o.m.position.set(d.x + ox, 0, d.y + oz);
        o.m.userData.animate(t, clamp(d.t / 3) * clamp(left / 3));
      } else if (d.k === 'quake') {
        if (!o.m) { o.m = add('fissure'); o.m.position.set(d.x + 0.5 + ox, 0.07, d.y + 0.5 + oz); o.m.rotation.y = d.a; o.m.scale.set(1.2 + d.r * 0.12, 1, 1.2 + d.r * 0.12); o.m.traverse((q) => { if (q.material) q.renderOrder = 2; }); }
        o.m.userData.animate(t, clamp((d.t - 1.2) / 1.6));
      } else if (d.k === 'meteor') {
        if (!d.hit) {
          if (!o.m) {
            o.m = add('meteor');
            o.aim = new THREE.Mesh(AIM_GEO, new THREE.MeshBasicMaterial({ color: '#ff5a3c', transparent: true, opacity: 0.85, depthWrite: false })); o.aim.renderOrder = 3;
            o.aim.position.set(d.x + 0.5 + ox, 0.04, d.y + 0.5 + oz); this.g.add(o.aim); o.all.push(o.aim);
            o.dir = new THREE.Vector3(Math.cos(d.a) * 0.55, 1, Math.sin(d.a) * 0.55).normalize();   // 落ちてくる向きの逆（尾の向き）
            o.m.quaternion.setFromUnitVectors(UP, o.dir);
          }
          const k = clamp(1 - d.t / d.fall), dist = k * 26;
          o.m.position.set(d.x + 0.5 + ox + o.dir.x * dist, 0.2 + o.dir.y * dist, d.y + 0.5 + oz + o.dir.z * dist);
          o.m.userData.animate(t);
          o.aim.scale.setScalar(0.5 + k * 1.8); o.aim.material.opacity = 0.5 + 0.4 * Math.sin(t * 14);
        } else {
          if (o.m) { this.g.remove(o.m); this.g.remove(o.aim); o.all = []; o.m = null; }
          if (!o.c) { o.c = add('crater'); o.c.position.set(d.x + 0.5 + ox, 0, d.y + 0.5 + oz); o.c.rotation.y = d.a; }
          o.c.userData.animate(t, clamp(1 - (d.t - d.fall) / 40) * clamp(left / 4));
          o.c.scale.setScalar(clamp(left / 4));
        }
      } else if (d.k === 'flood' || d.k === 'drought') {
        if (!o.built) {
          o.built = true;
          for (const [x, y, dist] of d.tiles) { const m = add(d.k); m.position.set(x + 0.5 + ox, 0, y + 0.5 + oz); m.rotation.y = d.k === 'drought' ? ((x * 7 + y * 3) % 4) * Math.PI / 2 : 0; m.userData.dist = dist || 1; m.userData.ph = (x * 13 + y * 7) % 10; }
        }
        for (const m of o.all) {
          const lv = d.k === 'flood' ? clamp((d.rise - (m.userData.dist === 1 ? 0 : 0.35)) / 0.65) : clamp(d.t / 4) * clamp(left / 4);
          m.visible = lv > 0.01; if (m.visible) m.userData.animate(t + m.userData.ph, lv);
        }
      } else if (d.k === 'plague') {
        for (const key of Object.keys(d.sick)) {
          if (o.tiles.has(key)) continue;
          const i = +key, m = add('miasma'); m.position.set((i % s.w) + 0.5 + ox, 0, ((i / s.w) | 0) + 0.5 + oz); m.userData.k = 0; o.tiles.set(key, m);
        }
        for (const [key, m] of o.tiles) {
          m.userData.k += ((d.sick[key] ? 1 : 0) - m.userData.k) * Math.min(1, dt * 2);
          m.visible = m.userData.k > 0.02; if (m.visible) m.userData.animate(t, m.userData.k);
        }
      }
    }
    for (const [uid, o] of this.objs) {
      if (seen.has(uid)) continue;
      // 地割れは跡としてしばらく残し、閉じていく
      if (o.k === 'quake' && o.m) { this.scars.push({ m: o.m, left: 40 }); o.all = []; }
      this.#drop(o); this.objs.delete(uid);
    }
    for (const c of this.scars) { c.left -= dt; c.m.userData.animate(t, clamp(c.left / 12)); if (c.left <= 0) this.g.remove(c.m); }
    if (this.scars.length && this.scars[0].left <= 0) this.scars = this.scars.filter((c) => c.left > 0);
  }
}
