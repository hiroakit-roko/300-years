// 災害の描画：状態（s.dis）を読んで、Astra のモデル（calamity.js）を置いて動かすだけ
import * as THREE from 'three';
import { createCalamity, edgeMask } from './calamity.js';
import { createRubble } from './rubble.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TERRAIN as T } from './data.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// 隕石が落ちる場所の印（赤い輪が縮んでいく）
const AIM_GEO = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
const UP = new THREE.Vector3(0, 1, 0);

export class DisasterView {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.objs = new Map();     // 災害の uid → { k, parts… }
    this.scars = [];           // 終わったあとに残す跡（地割れ・クレーター）
    this.rub = [];             // がれき
    this.t = 0;
  }
  #make(id) { const m = createCalamity(id); this.g.add(m); return m; }
  #drop(o) { for (const m of o.all) { this.g.remove(m); if (m.userData.own) m.geometry.dispose(); } }
  /** 洪水(0)と干ばつ(1)の濃さを、1マス1点の絵に書く（縁を崩すのに使う） */
  #paint(s, ox, oz, i, ch, lv) {
    let q = this.mask;
    if (!q || q.w !== s.w || q.h !== s.h) {
      q?.tex.dispose();
      const px = new Uint8Array(s.w * s.h * 4), tex = new THREE.DataTexture(px, s.w, s.h);
      tex.magFilter = tex.minFilter = THREE.LinearFilter; q = this.mask = { w: s.w, h: s.h, px, tex, next: new Uint8Array(px.length) };
      edgeMask.uMask.value = tex; edgeMask.uMaskOn.value = 1;
    }
    edgeMask.uMaskAt.value.set(ox, oz, s.w, s.h);
    const k = i * 4 + ch; q.next[k] = Math.max(q.next[k], Math.round(lv * 255)); q.used = true;
  }
  #commit() {
    const q = this.mask; if (!q || (!q.used && !q.was)) return;
    if (q.next.some((v, i) => v !== q.px[i])) { q.px.set(q.next); q.tex.needsUpdate = true; }
    q.next.fill(0); q.was = q.used; q.used = false;
  }
  /** 壊れた建物の跡にがれきを残す（era で見た目が変わる。90秒で沈んで消える。同じマスに建て直すとすぐ消える） */
  rubble(x, y, era, ox, oz) {
    const kind = era < 2 ? 'wood' : era < 4 ? 'stone' : 'modern';
    const m = createRubble(`rubble_${kind}_${(x * 7 + y * 13) % 2 ? 'a' : 'b'}`);
    m.position.set(x + 0.5 + ox, 0, y + 0.5 + oz); m.rotation.y = ((x * 3 + y * 5) % 4) * Math.PI / 2;
    this.g.add(m); this.rub.push({ m, x, y, left: 90 });
    if (this.rub.length > 60) { const o = this.rub.shift(); this.g.remove(o.m); }
  }
  clear() { for (const r of this.rub) this.g.remove(r.m); this.rub = []; for (const o of this.objs.values()) this.#drop(o); this.objs.clear(); for (const c of this.scars) this.g.remove(c.m); this.scars = []; }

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
        o.m.userData.animate(t, clamp(d.t / d.warn) * clamp(left / 3) * (0.55 + 0.45 * (d.pow ?? 1)));
      } else if (d.k === 'blizzard') {
        o.m ||= add('blizzard');
        if (d.big && !o.big) { o.big = true; o.m.scale.set(1.9, 1.5, 1.9); }   /* 大寒波：領土を覆う大きな吹雪 */
        o.m.position.set(d.x + ox, 0, d.y + oz);
        o.m.userData.animate(t, clamp(d.t / 3) * clamp(left / 3));
      } else if (d.k === 'quake') {
        if (!o.m) { o.m = add('fissure'); o.m.position.set(d.x + 0.5 + ox, 0.07, d.y + 0.5 + oz); o.m.rotation.y = d.a; o.m.scale.set(1.2 + d.r * 0.12, 1, 1.2 + d.r * 0.12); o.m.traverse((q) => { if (q.material) q.renderOrder = 2; }); }
        o.m.userData.animate(t, clamp((d.t - 1.2) / 1.6));
      } else if (d.k === 'meteor') {
        if (!d.hit) {
          if (!o.m) {
            o.m = add('meteor'); o.m.traverse((q) => { q.renderOrder = 41; });   /* 未探索の霧（40）より手前に描く */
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
          for (const [x, y, dist] of d.tiles) { const m = add(d.k); m.position.set(x + 0.5 + ox, 0, y + 0.5 + oz); const bn = m.children.find((c) => c.name === 'bones'); if (bn) bn.rotation.y = ((x * 7 + y * 3) % 4) * Math.PI / 2; m.userData.at = y * s.w + x; m.userData.dist = dist || 1; if ((x * 5 + y * 3 + ((x * y) % 3)) % 4) { const q = m.children.find((c) => c.name === 'flotsam' || c.name === 'bones'); if (q) m.remove(q); }   /* 流木や頭骨は、ところどころに */ m.userData.ph = (x * 13 + y * 7) % 10; }
          if (d.k === 'drought') {   /* 畑は建物の下に隠れるので、まわりの8マスの地面もひび割れさせる。1枚にまとめて描く */
            const own = new Set(d.tiles.map(([x, y]) => y * s.w + x)), near = new Set(); for (const [x, y] of d.tiles) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v, i = Y * s.w + X; if (X >= 0 && Y >= 0 && X < s.w && Y < s.h && !own.has(i) && !(u && v && (X * 7 + Y * 11) % 3) && s.terrain[i] !== T.WATER && s.terrain[i] !== T.MOUNTAIN) near.add(i); }
            o.near = [...near]; const e = o.all[0]?.children.find((c) => c.name === 'earth');
            if (e && near.size) { const g = o.near.map((i) => e.geometry.clone().translate((i % s.w) + 0.5 + ox, 0, ((i / s.w) | 0) + 0.5 + oz)), m = new THREE.Mesh(mergeGeometries(g), e.material); g.forEach((q) => q.dispose()); m.receiveShadow = true; m.renderOrder = e.renderOrder; m.userData.own = true; this.g.add(m); o.spread = m; o.all.push(m); }
          }
        }
        if (o.near) for (const i of o.near) this.#paint(s, ox, oz, i, 1, clamp(d.t / 4) * clamp(left / 4));
        for (const m of o.all) {
          if (m === o.spread) { m.visible = d.t > 0.1; continue; }
          const lv = d.k === 'flood' ? clamp((d.rise - (m.userData.dist === 1 ? 0 : 0.35)) / 0.65) : clamp(d.t / 4) * clamp(left / 4);
          this.#paint(s, ox, oz, m.userData.at, d.k === 'flood' ? 0 : 1, lv); m.visible = lv > 0.01; if (m.visible) m.userData.animate(t + m.userData.ph, lv);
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
    this.#commit(); edgeMask.uFlow.value = t % 1000;
    for (const [uid, o] of this.objs) {
      if (seen.has(uid)) continue;
      // 地割れは跡としてしばらく残し、閉じていく
      if (o.k === 'quake' && o.m) { this.scars.push({ m: o.m, left: 40 }); o.all = []; }
      this.#drop(o); this.objs.delete(uid);
    }
    for (const r of this.rub) {
      r.left -= dt;
      if (s && s.b[r.y * s.w + r.x]) r.left = Math.min(r.left, 0.6);   /* 建て直された */
      r.m.userData.animate(t, clamp((r.left - 60) / 30));
      r.m.position.y = -0.35 * (1 - clamp(r.left / 4));
      if (r.left <= 0) this.g.remove(r.m);
    }
    if (this.rub.length && this.rub.some((r) => r.left <= 0)) this.rub = this.rub.filter((r) => r.left > 0);
    for (const c of this.scars) { c.left -= dt; c.m.userData.animate(t, clamp(c.left / 12)); if (c.left <= 0) this.g.remove(c.m); }
    if (this.scars.length && this.scars[0].left <= 0) this.scars = this.scars.filter((c) => c.left > 0);
  }
}
