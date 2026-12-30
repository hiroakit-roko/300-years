// 視界：見えているのは領土・開拓地・塔・主人公と兵のまわりだけ。一度見た場所は覚えている（薄暗く残る）
import * as THREE from 'three';
import { BUILDINGS as B, FEAT } from './data.js';
import { terrR } from './sim.js';

const VIS = new WeakMap();
/** 初めて見つけたもの（遺跡・敵の拠点）。画面側が読んで空にする */
export const found = [];
export const SIGHT = { terr: 2.5, claim: 2, tower: 5, hero: 5.5, unit: 4 };
function stamp(s, v, cx, cy, r) {
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(s.w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(s.h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) { const i = y * s.w + x; v[i] = 1; if (!s.seen[i]) { s.seen[i] = 1; if (s.fogInit && s.feat[i] === FEAT.RUINS) found.push({ t: 'ruin', x, y }); else if (s.fogInit && s.feat[i] === FEAT.WONDER) found.push({ t: 'sight', x, y }); } }
}
/** 視界を計算し直す */
export function update(s) {
  if (!s.seen || s.seen.length !== s.w * s.h) s.seen = new Array(s.w * s.h).fill(0);
  /* 敵の砦のまわりは、はじめから見えている（どこから来るかは隠さない） */
  if (!s.fogInit) for (const g of s.gates || []) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = at(s, g.x + dx, g.y + dy); if (i >= 0) s.seen[i] = 1; }
  let v = VIS.get(s);
  if (!v) { v = new Uint8Array(s.w * s.h); VIS.set(s, v); } else v.fill(0);
  stamp(s, v, s.cx + 0.5, s.cy + 0.5, terrR(s) + SIGHT.terr);
  for (const c of s.claims || []) stamp(s, v, c[0] + 0.5, c[1] + 0.5, c[2] + SIGHT.claim);
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && B[b.id].tw) stamp(s, v, (i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, SIGHT.tower); }
  for (const u of s.units || []) if (!u.down) stamp(s, v, u.x, u.y, u.type === 'hero' ? SIGHT.hero : SIGHT.unit);
  for (const id in s.raid?.sq || {}) { const q = s.raid.sq[id]; if (q.at && q.ph !== 'free' && q.ph !== 'march') stamp(s, v, q.at[0], q.at[1], 2.4); }   /* 立ち止まって口上を述べている敵は、たいまつの明かりで見える */
  for (const c of s.camps || []) if (!c.dead && !c.spot && s.seen[c.y * s.w + c.x]) { c.spot = 1; if (s.fogInit) found.push({ t: 'camp', x: c.x, y: c.y }); }
  for (const c of s.caches || []) if (!c.spot && s.seen[Math.floor(c.y) * s.w + Math.floor(c.x)]) { c.spot = 1; if (s.fogInit) found.push({ t: 'cache', x: c.x, y: c.y }); }
  s.fogInit = 1;
  return v;
}
const at = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : Math.floor(y) * s.w + Math.floor(x));
/** いま見えているか／見たことがあるか（座標はマス単位） */
export function visible(s, x, y) { const v = VIS.get(s), i = at(s, x, y); return !v || (i >= 0 && !!v[i]); }
export function seen(s, x, y) { const i = at(s, x, y); return !s.seen || (i >= 0 && !!s.seen[i]); }

/** 霧の覆い：地図の上にかぶせる暗い板。見えた場所からなめらかに晴れる */
export class FogView {
  constructor(scene) { this.scene = scene; this.mesh = null; }
  #build(s, ox, oz) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.tex.dispose(); }
    const P = 3;   /* 地図の外側も少し覆う */
    this.w = s.w + P * 2; this.h = s.h + P * 2; this.P = P;
    this.data = new Uint8Array(this.w * this.h * 4); this.cur = new Float32Array(this.w * this.h).fill(1);
    for (let i = 0; i < this.w * this.h; i++) { this.data[i * 4] = 4; this.data[i * 4 + 1] = 6; this.data[i * 4 + 2] = 11; this.data[i * 4 + 3] = 255; }
    this.tex = new THREE.DataTexture(this.data, this.w, this.h, THREE.RGBAFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w + 120, this.h + 120).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    /* 行0を北に。板は地図よりずっと広く、外側は端の色（黒）を引きのばす */
    { const a = this.mesh.geometry.attributes.uv.array; for (let k = 0; k < a.length; k += 2) { a[k] = (a[k] - 0.5) * ((this.w + 120) / this.w) + 0.5; a[k + 1] = (0.5 - a[k + 1]) * ((this.h + 120) / this.h) + 0.5; } }
    this.mesh.position.set(s.w / 2 + ox, 0.05, s.h / 2 + oz); this.mesh.renderOrder = 40;
    this.scene.add(this.mesh); this.key = s;
  }
  update(dt, s, ox, oz) {
    if (!s) return;
    if (this.key !== s || this.w !== s.w + 6) { this.#build(s, ox, oz); dt = 99; }
    const v = VIS.get(s); if (!v) return;
    const k = Math.min(1, dt * 2.2), P = this.P;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const mx = x - P, my = y - P, j = y * this.w + x;
      const tg = mx < 0 || my < 0 || mx >= s.w || my >= s.h ? 0.96 : v[my * s.w + mx] ? 0 : s.seen[my * s.w + mx] ? 0.58 : 0.96;
      const c = this.cur[j] + (tg - this.cur[j]) * k; this.cur[j] = c; this.data[j * 4 + 3] = c * 255;
    }
    this.tex.needsUpdate = true;
  }
}
