// 盤面の上に浮く札：倒れた兵が戻るまでの残り時間と、鉱脈の印。どの距離から見ても同じくらいの大きさで読める
import * as THREE from 'three';
import { BUILDINGS as B, UNITS, VEIN } from './data.js';

const TAU = Math.PI * 2, W = 168, H = 208, FONT = 'system-ui, -apple-system, "Hiragino Sans", sans-serif', OUT = (k) => 1 - (1 - k) ** 3, BACK = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export function sprite(w, h, order) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); sp.renderOrder = order; sp.userData.g = c.getContext('2d'); return sp;
}
/** 距離に応じた大きさ：遠くで小さくなりすぎず、近くで大きくなりすぎない */
export const fit = (cam, p, k, lo, hi) => Math.max(lo, Math.min(hi, cam.position.distanceTo(p) * k));

/** 残り時間の札。輪が満ちると戻る。兵の印は下から色づいていく */
function paint(g, icon, k, sec, pulse) {
  const x = W / 2, y = 82, r = 62; g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = '#10151f'; g.beginPath(); g.arc(x, y, r + 11, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - 15, y + r + 4); g.lineTo(x, H - 4); g.lineTo(x + 15, y + r + 4); g.fill(); g.restore();
  const bg = g.createRadialGradient(x, y - 26, 8, x, y, r); bg.addColorStop(0, '#3a4660'); bg.addColorStop(1, '#161c28'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  /* 目盛りの輪 */
  g.lineWidth = 11; g.strokeStyle = '#2b3446'; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.stroke();
  const gr = g.createLinearGradient(0, y + r, 0, y - r); gr.addColorStop(0, '#ff9d3c'); gr.addColorStop(0.55, '#ffd166'); gr.addColorStop(1, '#fff3c4'); g.strokeStyle = gr; g.lineCap = 'round'; if (pulse) { g.shadowColor = '#ffd166'; g.shadowBlur = 16 * pulse; }
  g.beginPath(); g.arc(x, y, r + 3, -TAU / 4, -TAU / 4 + TAU * Math.max(0.004, k)); g.stroke(); g.shadowBlur = 0;
  const a = -TAU / 4 + TAU * k; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + (r + 3) * Math.cos(a), y + (r + 3) * Math.sin(a), 7.5, 0, TAU); g.fill();
  /* 兵の印 */
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `62px ${FONT}`; const Y = y - 12;
  g.save(); g.globalAlpha = 0.5; g.filter = 'grayscale(1)'; g.fillText(icon, x, Y); g.restore();
  g.save(); g.beginPath(); g.rect(0, Y + 36 - 72 * k, W, 90); g.clip(); g.fillText(icon, x, Y); g.restore();
  /* 残り秒 */
  const s = `${sec}`; g.font = `800 35px ${FONT}`; const w1 = g.measureText(s).width; g.font = `700 20px ${FONT}`; const w2 = g.measureText('秒').width, tw = w1 + w2 + 3, bw = tw + 24, by = y + 32;
  g.fillStyle = '#0b0f17'; g.beginPath(); g.roundRect(x - bw / 2, by, bw, 41, 20.5); g.fill(); g.strokeStyle = '#ffd16699'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 35px ${FONT}`; g.fillText(s, x - tw / 2, by + 33); g.fillStyle = '#ffdf94'; g.font = `700 20px ${FONT}`; g.fillText('秒', x - tw / 2 + w1 + 3, by + 32);
}
function paintDone(g, icon) {
  const x = W / 2, y = 82, r = 62; g.clearRect(0, 0, W, H); const bg = g.createRadialGradient(x, y - 20, 6, x, y, r + 10); bg.addColorStop(0, '#fffbe4'); bg.addColorStop(1, '#ffc64a'); g.shadowColor = '#ffd166'; g.shadowBlur = 12; g.fillStyle = bg; g.beginPath(); g.arc(x, y, r + 8, 0, TAU); g.fill(); g.shadowBlur = 0;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `66px ${FONT}`; g.fillText(icon, x, y - 8); g.font = `800 27px ${FONT}`; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#3a2408'; g.strokeText('復帰', x, y + 42); g.fillStyle = '#fff'; g.fillText('復帰', x, y + 42);
}
export class ReviveView {
  constructor(scene) { this.scene = scene; this.on = new Map(); this.pool = []; this.t = 0; }
  clear() { for (const q of this.on.values()) { q.sp.visible = false; this.pool.push(q.sp); } this.on.clear(); }
  /** topOf(i)：建物 i のてっぺんの高さ */
  update(dt, s, ox, oz, cam, topOf) {
    if (!s) return; this.t += dt; const want = new Map();
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i], u = b && B[b.id].gar; if (u && b.rt > 0) want.set(i, { left: b.rt, all: b.rt0 || 30, icon: UNITS[u].icon, x: (i % s.w) + 0.5, z: ((i / s.w) | 0) + 0.5, i }); }
    const h = (s.units || []).find((u) => u.type === 'hero'); if (h && h.down > 0) want.set('hero', { left: h.down, all: 40, icon: UNITS.hero.icon, x: s.cx, z: s.cy, i: s.cy * s.w + s.cx });
    for (const [k, w] of want) { let q = this.on.get(k); if (!q || q.end != null) { if (q) this.#drop(k); q = { sp: this.pool.pop() || this.#make(), v: w.left, born: 0, key: '' }; this.on.set(k, q); } q.w = w; }
    for (const [k, q] of this.on) {
      const w = q.w, sp = q.sp; q.born += dt;
      if (!want.has(k) && q.end == null) { const b = k === 'hero' ? h && !h.down : s.b[k] && B[s.b[k].id].gar; if (!b) { this.#drop(k); continue; } q.end = 0; paintDone(sp.userData.g, w.icon); sp.material.map.needsUpdate = true; }
      if (q.end != null) { q.end += dt / 1.5; if (q.end >= 1) { this.#drop(k); continue; } }
      else {
        q.v = q.v > w.left + 1.6 || q.v < w.left - 0.2 ? w.left : Math.max(w.left - 0.98, q.v - (q.v > w.left - 0.98 ? dt * Math.max(1, (q.v - w.left + 1) * 1.6) * 0.9 : 0));   /* 1 秒きざみの残りを、輪ではなめらかに見せる */
        const sec = Math.max(1, Math.ceil(w.left)), kk = 1 - Math.max(0, q.v) / w.all, soon = sec <= 5, key = sec + ':' + Math.round(kk * 120) + (soon ? ':' + Math.round(this.t * 12) : ''); if (key !== q.key) { q.key = key; paint(sp.userData.g, w.icon, Math.max(0, Math.min(1, kk)), sec, soon ? 0.6 + 0.4 * Math.sin(this.t * 9) : 0); sp.material.map.needsUpdate = true; }
      }
      const inn = q.born < 0.4 ? BACK(q.born / 0.4) : 1, z = q.end != null ? 1 + 0.35 * OUT(Math.min(1, q.end * 3)) : inn * (w.left <= 5 ? 1.05 + 0.05 * Math.sin(this.t * 9) : 1);
      sp.position.set(w.x + ox, topOf(w.i) + 0.12 + 0.02 * Math.sin(this.t * 2 + w.x) + (q.end != null ? 0.5 * OUT(q.end) : 0), w.z + oz); const S = fit(cam, sp.position, 0.052, 0.5, 1.7) * z; sp.scale.set(S * W / H, S, 1); sp.material.opacity = q.end != null ? 1 - Math.max(0, q.end - 0.6) / 0.4 : Math.min(1, q.born * 5); sp.visible = true;
    }
  }
  #make() { const sp = sprite(W, H, 9); sp.center.set(0.5, 0); this.scene.add(sp); return sp; }
  #drop(k) { const q = this.on.get(k); q.sp.visible = false; this.pool.push(q.sp); this.on.delete(k); }
}

/** 鉱脈の印。want(種類, x, y) が真のものだけ出す */
export class VeinView {
  constructor(scene) { this.scene = scene; this.list = []; this.mats = {}; this.t = 0; this.next = 0; this.want = () => false; }
  #mat(f) {
    if (this.mats[f]) return this.mats[f]; const sp = sprite(128, 150, 8), g = sp.userData.g, col = VEIN[f].color || '#e8d3a2'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9; g.shadowOffsetY = 3; const bg = g.createRadialGradient(64, 44, 6, 64, 62, 54); bg.addColorStop(0, `color-mix(in srgb, ${col} 72%, #10141c)`); bg.addColorStop(1, `color-mix(in srgb, ${col} 38%, #10141c)`); g.fillStyle = bg; g.beginPath(); g.moveTo(64, 144); g.lineTo(46, 106); g.lineTo(82, 106); g.fill(); g.beginPath(); g.arc(64, 62, 50, 0, TAU); g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 6; g.strokeStyle = '#fff6e0'; g.beginPath(); g.arc(64, 62, 47, 0, TAU); g.stroke(); g.font = `54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(VEIN[f].icon, 64, 66); sp.material.map.needsUpdate = true; return (this.mats[f] = sp.material);
  }
  /** spots：[x, y, 種類, てっぺんの高さ] */
  set(spots, ox, oz) { for (const q of this.list) this.scene.remove(q.sp); this.list = spots.map(([x, y, f, h]) => { const sp = new THREE.Sprite(this.#mat(f)); sp.center.set(0.5, 0); sp.renderOrder = 8; sp.position.set(x + 0.5 + ox, h + 0.12, y + 0.5 + oz); sp.visible = false; this.scene.add(sp); return { sp, x, y, f, k: 0, y0: h + 0.12 }; }); this.next = 0; }
  update(dt, s, cam) {
    this.t += dt; if (this.t > this.next && s) { this.next = this.t + 0.2; for (const q of this.list) q.on = (!s.seen || !!s.seen[q.y * s.w + q.x]) && !!this.want(q.f, q.x, q.y); }
    for (const q of this.list) { q.k += ((q.on ? 1 : 0) - q.k) * Math.min(1, dt * 9); q.sp.visible = q.k > 0.03; if (!q.sp.visible) continue; const S = fit(cam, q.sp.position, 0.036, 0.38, 1.1) * q.k; q.sp.scale.set(S * 128 / 150, S, 1); q.sp.position.y = q.y0 + 0.03 * Math.sin(this.t * 2.2 + q.x); }
  }
}
