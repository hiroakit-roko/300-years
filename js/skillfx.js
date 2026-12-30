// 兵の技の見ばえ：溜めの光と体の動き（pose）、当たった瞬間の専用の演出（hit）、効いているあいだの印（星・氷の輪・炎・盾の膜）。
// 入れ物は使い回し。粒・爆発・煙は fray.js のものを借りる。技を一度も使わなければ何も作らない。
import * as THREE from 'three';
import { SKILL } from './skills.js';
const { sin, cos, PI, min, max, random, hypot, atan2, abs } = Math, TAU = PI * 2;
const R = (a, b) => a + random() * (b - a), sat = (k) => max(0, min(1, k)), io = (k) => k * k * (3 - 2 * k), out3 = (k) => 1 - (1 - k) ** 3;
/** 技の色：[芯, 色, 影] */
export const HUE = {
  warrior: ['#fff3c0', '#ffb32e', '#c8541a'], archer: ['#f0fbff', '#6fd0ff', '#2f7fe0'], spearman: ['#f2f8ff', '#7fb4ff', '#3a62d8'], swordsman: ['#ffffff', '#8fe6ff', '#2f9cf0'],
  crossbow: ['#fffbe0', '#ffd84a', '#e08a10'], knight: ['#fff6d8', '#ffc84a', '#e0561a'], musketeer: ['#fff6d0', '#ffc45a', '#e07a1a'], cannon: ['#fff0b0', '#ff8a2a', '#e0301a'],
  rifleman: ['#eaffd8', '#a8f06a', '#4aa82a'], tank: ['#fff4c8', '#ffa03a', '#e0401a'], fighter: ['#fff2d0', '#ff9a4a', '#e0301a'], missile: ['#fff0e0', '#ff7a5a', '#d82a4a'],
  skydrone: ['#f4eaff', '#b48aff', '#5a3af0'], mech: ['#eaffff', '#4af0ff', '#1a7af0'],
};
/** 近接の技で使う型（swing.js） */
export const MOVE = { warrior: 'leap', spearman: 'poke', swordsman: 'slash', knight: 'thrust' };
/** 溜めにかける秒数 */
export const CHARGE = 0.62;
/** 技のときの体の動き。p：-1 溜めはじめ → 0 命中 → 1 戻り。返り値は使い回し：y 浮き / f 前へ / spin 回る / pitch 前へ傾く / roll 横に回る / q つぶれ */
const P = { y: 0, f: 0, spin: 0, pitch: 0, roll: 0, q: 1 };
export function pose(k, p, t) {
  P.y = P.f = P.spin = P.pitch = P.roll = 0; P.q = 1;
  const load = p < 0 ? io(sat((1 + p) / 0.6)) : 0, go = p < 0 ? sat(1 + p / 0.22) ** 2 : 1, back = p < 0 ? 0 : io(sat(p)), kick = p < 0 ? 0 : (1 - p) ** 3, air = p > -0.5 && p < 0 ? sin(((p + 0.5) / 0.5) * PI) : 0, buzz = load * sin(t * 70) * 0.012;
  switch (k) {
    case 'warrior': P.y = air * 0.5; P.f = -0.06 * load * (1 - go) + 0.16 * go * (1 - back); P.q = p < -0.5 ? 1 - 0.14 * load : p < 0 ? 1.06 : 1 - 0.16 * kick; break;
    case 'swordsman': { const s = sat((p + 0.34) / 0.86); P.spin = -0.5 * load * (1 - s) + TAU * 2 * out3(s); P.y = sin(s * PI) * 0.09; P.q = 1 - 0.08 * load * (1 - go); break; }
    case 'spearman': P.f = -0.12 * load * (1 - go) + 0.24 * go * (1 - back); P.q = 1 - 0.07 * load; break;
    case 'knight': P.f = -0.3 * load * (1 - go) + 0.62 * go * (1 - back); P.pitch = -0.42 * load * (1 - go) + 0.12 * kick; P.y = 0.07 * load * (1 - go); break;
    case 'archer': P.y = air * 0.34; P.f = -0.16 * kick; P.pitch = -0.16 * load * (1 - back); break;
    case 'crossbow': P.f = buzz - 0.2 * kick; P.pitch = 0.08 * load - 0.22 * kick; P.q = 1 - 0.1 * load; break;
    case 'musketeer': P.f = p < 0 ? 0 : -0.1 * abs(sin(min(1, p * 1.25) * PI * 3)) * (1 - p); P.pitch = P.f; break;
    case 'rifleman': P.f = p < 0 ? 0 : -0.05 * (0.5 + 0.5 * sin(t * 60)) * (1 - p * 0.6); P.q = 1 - 0.1 * load; break;
    case 'cannon': case 'tank': P.f = buzz - 0.34 * kick; P.pitch = -0.2 * kick; P.y = 0.07 * kick * (p < 0.2 ? p * 5 : 1); break;
    case 'missile': P.f = buzz - 0.18 * kick; P.pitch = -0.12 * load * (1 - back) - 0.08 * kick; break;
    case 'fighter': P.y = 0.38 * load * (1 - go) - 0.2 * go * (1 - back); P.f = -0.2 * load * (1 - go) + 0.85 * go * (1 - back); P.pitch = -0.3 * load * (1 - go) + 0.5 * go * (1 - back); P.roll = TAU * io(sat((p + 0.25) / 1.1)); break;
    case 'skydrone': P.y = 0.22 * load * (1 - back); P.spin = TAU * 2 * io(sat((p + 1) / 1.7)); break;
    case 'mech': P.y = air * 0.75; P.f = 0.2 * go * (1 - back); P.q = p < -0.5 ? 1 - 0.12 * load : p < 0 ? 1.05 : 1 - 0.14 * kick; P.pitch = 0.16 * kick; break;
  }
  return P;
}

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
/** 衝撃波：外の縁が鋭く、内へ淡く、放射の筋が入る輪 */
const waveTex = () => canvas(256, 256, (g, n) => { g.translate(n / 2, n / 2); const f = g.createRadialGradient(0, 0, 50, 0, 0, 126); for (const [k, a] of [[0, 0], [0.45, 0.1], [0.78, 0.5], [0.9, 1], [0.95, 0.9], [1, 0]]) f.addColorStop(k, `rgba(255,255,255,${a})`); g.fillStyle = f; g.fillRect(-n / 2, -n / 2, n, n); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 54; i++) { const a = i / 54 * TAU + R(-0.04, 0.04), r = R(56, 104); g.lineWidth = R(1, 4); g.strokeStyle = `rgba(0,0,0,${R(0.3, 0.8)})`; g.beginPath(); g.moveTo(cos(a) * 40, sin(a) * 40); g.lineTo(cos(a) * r, sin(a) * r); g.stroke(); } });
/** 地割れ：中心から枝分かれして走る、ぎざぎざの線 */
const crackTex = () => canvas(256, 256, (g, n) => { g.translate(n / 2, n / 2); g.lineCap = 'round'; const run = (x, y, a, l, w) => { let k = 0; while (k < l) { const d = R(6, 14), b = a + R(-0.6, 0.6), X = x + cos(b) * d, Y = y + sin(b) * d; if (hypot(X, Y) > 120) return; g.lineWidth = max(0.8, w * (1 - k / l)); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; k += d; if (random() < 0.24 && w > 2) run(x, y, a + R(-1.1, 1.1), (l - k) * 0.6, w * 0.6); } }; g.shadowColor = '#fff'; g.shadowBlur = 7; g.strokeStyle = '#fff'; for (let i = 0; i < 9; i++) run(0, 0, i / 9 * TAU + R(-0.2, 0.2), R(80, 124), R(4, 7)); });
/** 盾の膜：六角の格子 */
const hexTex = () => { const t = canvas(256, 256, (g, n) => { g.lineWidth = 5; g.strokeStyle = '#ffffff'; const s = n / 6; for (let y = -1; y < 9; y++) for (let x = -1; x < 5; x++) { const cx = x * s * 1.5 * 1.3333, cy = y * s * 0.8660 * 2 * 0.77 + (x % 2 ? s * 0.6667 : 0); g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(cx + cos(i * PI / 3) * s * 0.74, cy + sin(i * PI / 3) * s * 0.74); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t; };
const softTex = () => canvas(64, 64, (g, n) => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, '#fff'); f.addColorStop(0.25, '#ffffffd0'); f.addColorStop(1, '#ffffff00'); g.fillStyle = f; g.fillRect(0, 0, n, n); });
const starTex = () => canvas(64, 64, (g) => { g.translate(32, 32); g.shadowColor = '#ffd84a'; g.shadowBlur = 8; g.fillStyle = '#fffbe0'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? 11 : 25; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); });
/** 一周する斬撃：尾へ細く薄くなる帯 */
function hoop() { const n = 56, pos = [], col = [], idx = []; for (let i = 0; i <= n; i++) { const k = i / n, a = k * TAU * 0.97, w = 0.34 * k ** 0.8 * min(1, (1 - k) * 14), al = k ** 1.6; for (const [r, q] of [[1, 1], [1 - w, 0.06]]) { pos.push(sin(a) * r, 0, cos(a) * r); col.push(1, 1, 1, al * q); } if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g; }
/** 光の筋（長さ1、手前から先へ。先が濃い）：十字に組む */
function streakGeo() { const pos = [], col = [], idx = []; for (const [x, y] of [[1, 0], [0, 1]]) { const b = pos.length / 3; pos.push(0, 0, 0, x, y, 0.72, -x, -y, 0.72, 0, 0, 1); col.push(1, 1, 1, 0, 1, 1, 1, 0.9, 1, 1, 1, 0.9, 1, 1, 1, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g; }
/** 光柱：上へ消える筒 */
function pillarGeo() { const g = new THREE.CylinderGeometry(1, 0.8, 1, 20, 6, true).translate(0, 0.5, 0), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(1, 1, 1, (1 - p.getY(i)) ** 1.5); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return g; }
const add = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });

class Pool {
  constructor(g, n, make, order) { this.g = g; this.n = n; this.make = make; this.order = order; this.a = []; this.i = 0; }
  get(life, delay = 0) { let m = this.a.find((q) => !q.userData.on); if (!m) { if (this.a.length < this.n) { m = this.make(); m.renderOrder = this.order; this.g.add(m); this.a.push(m); } else m = this.a[this.i = (this.i + 1) % this.n]; } m.visible = false; m.userData = { on: true, t: -delay, life }; return m; }
  step(dt, f) { for (const m of this.a) { const u = m.userData; if (!u.on) continue; u.t += dt; if (u.t < 0) continue; const k = u.t / u.life; if (k >= 1) { u.on = m.visible = false; continue; } m.visible = true; f(m, k, u, dt); } }
  clear() { for (const m of this.a) m.userData.on = m.visible = false; }
}

export class SkillFx {
  constructor(g, fray, quake) { this.g = g; this.fx = fray; this.quake = quake; this.later = []; this.t = 0; this.names = new Map(); this.fires = []; }
  /** 使う前に部品を作る。最初の一発で画面が止まらないように、見えない大きさで1度ずつ描かせる */
  warm() {
    if (this.on) return; this.on = true; const g = this.g, flat = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), wave = waveTex(), crack = crackTex(), soft = softTex(), star = starTex(), hex = hexTex(), H = hoop(), S = streakGeo(), L = pillarGeo(), D = new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, PI * 0.5);
    this.waves = new Pool(g, 14, () => new THREE.Mesh(flat, add({ map: wave })), 3); this.cracks = new Pool(g, 8, () => new THREE.Mesh(flat, add({ map: crack })), 2);
    this.hoops = new Pool(g, 8, () => new THREE.Mesh(H, add({ vertexColors: true })), 5); this.streaks = new Pool(g, 44, () => new THREE.Mesh(S, add({ vertexColors: true })), 5);
    this.pillars = new Pool(g, 8, () => new THREE.Mesh(L, add({ vertexColors: true })), 4); this.domes = new Pool(g, 6, () => new THREE.Mesh(D, add({ map: hex })), 4);
    this.glows = new Pool(g, 120, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending })), 6);
    this.zaps = new Pool(g, 18, () => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 4 * 3), 3)); const ix = []; for (const o of [0, 18]) for (let i = 0; i < 8; i++) { const q = o + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } b.setIndex(ix); const m = new THREE.Mesh(b, add()); m.frustumCulled = false; return m; }, 6);
    this.starTex = star; this.stars = new Pool(g, 60, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false })), 9);
    this.frost = new Pool(g, 24, () => new THREE.Mesh(flat, add({ map: wave, color: '#7fd4ff' })), 3);
    this.titles = new Pool(g, 8, () => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })), 12);
    for (const p of [this.waves, this.cracks, this.hoops, this.streaks, this.pillars, this.domes, this.glows, this.zaps, this.stars, this.frost]) { const m = p.get(0.1); m.scale.setScalar(1e-4); m.userData.warm = true; }
    for (const k in SKILL) this.#name(k);
  }
  reset() { this.later.length = this.fires.length = 0; if (this.on) for (const p of this.pools()) p.clear(); }
  pools() { return [this.waves, this.cracks, this.hoops, this.streaks, this.pillars, this.domes, this.glows, this.zaps, this.stars, this.frost, this.titles]; }
  after(s, f) { this.later.push({ t: s, f }); }

  // ---- 部品 ----
  wave(x, z, r, c, life = 0.5, delay = 0, y = 0.06) { const m = this.waves.get(life, delay); m.position.set(x, y, z); m.rotation.y = random() * 6; m.material.color.set(c); m.userData.r = r; }
  crack(x, z, r, c, life = 1.6) { const m = this.cracks.get(life); m.position.set(x, 0.045, z); m.rotation.y = random() * 6; m.material.color.set(c); m.scale.set(r, 1, r); }
  pillar(x, z, r, h, c, life = 0.42, delay = 0) { const m = this.pillars.get(life, delay); m.position.set(x, 0, z); m.material.color.set(c); m.userData.r = r; m.userData.h = h; }
  hoop(x, y, z, r, c, tilt, rot, life = 0.4, delay = 0) { const m = this.hoops.get(life, delay); m.position.set(x, y, z); m.rotation.set(tilt, rot, tilt * 0.6, 'YXZ'); m.material.color.set(c); m.userData.r = r; m.userData.a = rot; }
  /** a から b へ走る光 */
  streak(ax, ay, az, bx, by, bz, w, c, life = 0.2, delay = 0) { const m = this.streaks.get(life, delay), d = max(0.01, hypot(bx - ax, by - ay, bz - az)); m.position.set(ax, ay, az); m.lookAt(this.g.localToWorld(new THREE.Vector3(bx, by, bz))); m.material.color.set(c); m.userData.d = d; m.userData.w = w; }
  glow(x, y, z, vx, vy, vz, s, c, life = 0.5, g = 0, delay = 0) { const m = this.glows.get(life, delay); m.position.set(x, y, z); m.material.color.set(c); Object.assign(m.userData, { vx, vy, vz, s, g }); }
  /** 稲妻 */
  zap(ax, ay, az, bx, by, bz, c, w = 0.022, life = 0.2, delay = 0) {
    const m = this.zaps.get(life, delay), p = m.geometry.attributes.position, d = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / d, nz = (bx - ax) / d; m.position.set(0, 0, 0);
    for (let i = 0; i < 9; i++) { const k = i / 8, j = i && i < 8 ? R(-0.14, 0.14) * min(1, d) : 0, up = i && i < 8 ? R(-0.1, 0.14) * min(1, d) : 0, x = ax + (bx - ax) * k + nx * j, y = ay + (by - ay) * k + up, z = az + (bz - az) * k + nz * j, q = w * (1 - 0.5 * k); p.setXYZ(i * 2, x + nx * q, y, z + nz * q); p.setXYZ(i * 2 + 1, x - nx * q, y, z - nz * q); p.setXYZ(18 + i * 2, x, y + q, z); p.setXYZ(19 + i * 2, x, y - q, z); }
    p.needsUpdate = true; m.material.color.set(c);
  }
  dome(x, z, r, c, life, uid = null) { const m = this.domes.get(life); m.position.set(x, 0, z); m.material.color.set(c); m.userData.r = r; m.userData.uid = uid; }
  /** 燃え残る炎（battle の傷とは別の、地面の見ばえ） */
  fire(x, z, r, sec, n = 6) { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.4) / n); this.fires.push({ x: x + cos(a) * q, z: z + sin(a) * q, t: 0, life: sec * R(0.7, 1), s: R(0.24, 0.42), seed: random() * 3 }); } if (this.fires.length > 48) this.fires.splice(0, this.fires.length - 48); }
  embers(x, y, z, n, c, pow = 1) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = R(0.3, 1.5) * pow; this.glow(x, y, z, cos(a) * v, R(0.8, 2.6) * pow, sin(a) * v, R(0.05, 0.11), c[i % c.length], R(0.4, 0.9), 3.2); } }
  /** 技の名：斜めの筆帯に、色の縁の文字。すばやく滑りこむ */
  #name(k) {
    let q = this.names.get(k); if (q) return q; const [a, b, d] = HUE[k], txt = SKILL[k].name, W = 64 + txt.length * 62, H = 104;
    const t = canvas(W, H, (g) => {
      const band = g.createLinearGradient(0, 0, W, 0); band.addColorStop(0, '#0a0c1400'); band.addColorStop(0.16, '#0a0c14d8'); band.addColorStop(0.8, '#0a0c14c0'); band.addColorStop(1, '#0a0c1400'); g.fillStyle = band; g.beginPath(); g.moveTo(26, 28); g.lineTo(W - 4, 18); g.lineTo(W - 26, 82); g.lineTo(2, 88); g.fill();
      const ln = g.createLinearGradient(0, 0, W, 0); ln.addColorStop(0, b + '00'); ln.addColorStop(0.3, b); ln.addColorStop(1, b + '00'); g.strokeStyle = ln; g.lineWidth = 3.5; g.beginPath(); g.moveTo(6, 89); g.lineTo(W - 24, 83); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(26, 25); g.lineTo(W - 4, 16); g.stroke();
      g.setTransform(1, 0, -0.18, 1, 10, 0); g.font = '900 54px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.shadowColor = b; g.shadowBlur = 16; g.lineWidth = 9; g.strokeStyle = d; g.strokeText(txt, W / 2, H / 2 + 2); g.shadowBlur = 0; g.lineWidth = 4; g.strokeStyle = '#140a08'; g.strokeText(txt, W / 2, H / 2 + 2);
      const f = g.createLinearGradient(0, 24, 0, 84); f.addColorStop(0, '#ffffff'); f.addColorStop(0.45, a); f.addColorStop(1, b); g.fillStyle = f; g.fillText(txt, W / 2, H / 2 + 2);
    }); q = { t, r: W / H }; this.names.set(k, q); return q;
  }
  title(k, x, y, z, s) { this.warm(); const q = this.#name(k), m = this.titles.get(1.15); m.material.map = q.t; m.material.needsUpdate = true; m.position.set(x, y, z); m.userData.r = q.r; m.userData.s = s; }

  // ---- 溜め：毎コマ呼ぶ。k は 0→1 ----
  charge(type, x, y, z, k, dt, zf, e) {
    this.warm(); const [a, b] = HUE[type]; e.chT = (e.chT || 0) - dt;
    if (!e.chOn) { e.chOn = true; const m = this.waves.get(CHARGE); m.position.set(x, 0.06, z); m.material.color.set(b); m.userData.r = 0.75 * zf; m.userData.inn = true; }
    if (e.chT > 0) return; e.chT = 0.035;
    for (let i = 0; i < 2; i++) { const q = random() * TAU, r = R(0.3, 0.55) * zf, L = 0.22; this.glow(x + cos(q) * r, y + R(-0.2, 0.3) * zf, z + sin(q) * r, -cos(q) * r / L, 0.1 / L, -sin(q) * r / L, R(0.05, 0.09) * zf, i ? a : b, L); }
    this.glow(x, y, z, 0, 0, 0, (0.18 + 0.4 * k) * zf, b, 0.09);
  }

  // ---- 撃った・振った瞬間。o = { x, z 打ち手, tx, tz 的, ty 的の高さ, hx, hz 向き, rot, up 手もとの高さ, zf, sp: [[x,y,z]...], uid } ----
  strike(k, o) {
    this.warm(); const { x, z, tx, tz, ty, hx, hz, rot, up, zf, sp } = o, [a, b, d] = HUE[k], fx = this.fx, sx = x + hx * 0.36 * zf, sz = z + hz * 0.36 * zf;
    switch (k) {
      case 'warrior':
        this.wave(tx, tz, 1.15, b, 0.5); this.wave(tx, tz, 0.7, a, 0.32, 0.05); this.crack(tx, tz, 0.95, d, 1.8); this.pillar(tx, tz, 0.26, 1.3, b, 0.34); fx.flash(tx, ty, tz, 1.3 * zf, a, 0.16); fx.slash(x, 0.3 * zf, z, rot, [1.5, 1, 2.6], 0.72 * zf, a);
        fx.chunk(tx, 0.06, tz, 14, ['#6b573f', '#8a7355', '#4a3d2e'], 1.15, 0.06); for (let i = 0; i < 7; i++) fx.puff(tx + cos(i) * 0.25, 0.08, tz + sin(i) * 0.25, 0.26, '#d9c9a6', 0.7, 0.2, 0.55); this.quake(tx, tz, 0.24); break;
      case 'swordsman':
        for (const [h, r, c, t, dl] of [[0.3, 1.18, b, 0.06, 0], [0.42, 1.0, a, -0.16, 0.07], [0.2, 1.3, d, 0.12, 0.12]]) this.hoop(x, h * zf, z, r * Math.max(1, zf * 0.85), c, t, rot + dl * 20, 0.42, dl);
        this.wave(x, z, 1.35, b, 0.45); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; fx.spark(x + cos(q) * 0.7, 0.3 * zf, z + sin(q) * 0.7, -sin(q), cos(q), 2, a, 1); if (i % 2) fx.puff(x + cos(q) * 0.7, 0.07, z + sin(q) * 0.7, 0.2, '#e6dcc4', 0.55, 0.15, 0.5); } this.quake(x, z, 0.12); break;
      case 'spearman':
        for (const [q, dl] of [[0, 0], [0.2, 0.05], [-0.2, 0.09], [0.09, 0.13], [-0.1, 0.17]]) { const A = rot + q, l = 1.15 * zf; this.streak(x + sin(A) * 0.15, up, z + cos(A) * 0.15, x + sin(A) * l, up * 0.9, z + cos(A) * l, 0.055 * zf, q ? b : a, 0.2, dl); }
        this.dome(x, z, 0.56 * zf, b, 4, o.uid); this.wave(x, z, 0.8, b, 0.45); fx.flash(tx, ty, tz, 0.8 * zf, a, 0.14); this.quake(x, z, 0.08); break;
      case 'knight':
        for (let i = 0; i < 9; i++) { const w = R(-0.3, 0.3), h = R(0.1, 0.62) * zf, l = R(0.8, 1.7); this.streak(x - hx * l + hz * w, h, z - hz * l - hx * w, x + hx * 0.5 + hz * w, h, z + hz * 0.5 - hx * w, 0.02 * zf, i % 2 ? b : a, 0.3, i * 0.012); }
        this.streak(x - hx * 0.2, up, z - hz * 0.2, tx + hx * 0.7, ty, tz + hz * 0.7, 0.13 * zf, a, 0.26); this.wave(tx, tz, 1.2, b, 0.48); this.pillar(tx, tz, 0.2, 0.9, b, 0.28); fx.flash(tx, ty, tz, 1.3 * zf, a, 0.16); fx.spark(tx, ty, tz, hx, hz, 16, b, 1.5);
        for (let i = 0; i < 9; i++) fx.puff(x - hx * i * 0.13 + R(-0.1, 0.1), 0.08, z - hz * i * 0.13 + R(-0.1, 0.1), 0.24, '#dccfb2', 0.8, 0.2, 0.55); this.quake(tx, tz, 0.22); break;
      case 'archer': fx.flash(sx, up, sz, 0.7 * zf, b, 0.16); this.wave(x, z, 0.6, b, 0.35); this.streak(sx, up, sz, tx, ty, tz, 0.04 * zf, b, 0.3); break;
      case 'crossbow': {
        let far = hypot(tx - x, tz - z); for (const [px, , pz] of sp) far = max(far, hypot(px - x, pz - z)); far += 1.1;
        this.streak(sx, up, sz, x + hx * far, ty, z + hz * far, 0.1 * zf, b, 0.38); this.streak(sx, up, sz, x + hx * far, ty, z + hz * far, 0.04 * zf, a, 0.3); fx.flash(sx, up, sz, 1.1 * zf, b, 0.16);
        for (let i = 1; i <= 4; i++) this.hoop(x + hx * far * i / 5, up, z + hz * far * i / 5, (0.12 + 0.05 * i) * zf, a, PI / 2, rot, 0.34, i * 0.03); this.quake(x, z, 0.1); break; }
      case 'musketeer': [[tx, ty, tz], ...sp].forEach(([px, py, pz], i) => this.after(i * 0.11, () => { fx.flash(sx, up, sz, 0.75 * zf, b, 0.1); this.streak(sx, up, sz, px, py, pz, 0.045 * zf, a, 0.17); fx.puff(sx, up, sz, 0.26, '#e6e2da', 0.8, 0.35, 0.6); fx.flash(px, py, pz, 0.6 * zf, b, 0.12); fx.spark(px, py, pz, -hx, -hz, 7, b); })); break;
      case 'rifleman':
        for (let i = 0; i < 16; i++) this.after(i * 0.032, () => { const w = R(-0.55, 0.55), l = hypot(tx - x, tz - z) + R(-0.4, 0.7), px = x + hx * l + hz * w, pz = z + hz * l - hx * w; this.streak(sx, up, sz, px, 0.06, pz, 0.02 * zf, i % 3 ? b : a, 0.12); fx.flash(sx, up, sz, 0.42 * zf, b, 0.06); fx.spark(px, 0.05, pz, -hx, -hz, 3, b, 0.7); if (i % 3 === 0) fx.puff(px, 0.06, pz, 0.15, '#d8c9a6', 0.5, 0.3, 0.55); });
        this.wave(tx, tz, 1.3, b, 0.6, 0.1); break;
      case 'cannon': case 'tank': { const K = k === 'tank' ? 1.25 : 1; fx.flash(sx, up, sz, 1.5 * K * zf, a, 0.14); fx.flash(sx, up, sz, 1.1 * K * zf, b, 0.3, true); this.streak(sx, up, sz, sx + hx * 1.1 * K, up, sz + hz * 1.1 * K, 0.17 * K * zf, b, 0.16); this.wave(x, z, 0.95 * K, a, 0.4); for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; fx.puff(sx + hz * 0.1 * s * i * 0.3, up, sz - hx * 0.1 * s * i * 0.3, 0.3, i % 3 ? '#cfc9c0' : '#8a8178', 1, 0.3, 0.55); } this.quake(x, z, 0.16 * K); break; }
      case 'fighter': for (let i = 0; i < 6; i++) { const w = R(-0.4, 0.4); this.streak(x - hx * 1.1 + hz * w, up + R(-0.1, 0.2), z - hz * 1.1 - hx * w, x + hx * 0.6 + hz * w, up, z + hz * 0.6 - hx * w, 0.016 * zf, a, 0.28, i * 0.02); } fx.flash(sx, up, sz, 0.8 * zf, b, 0.14); break;
      case 'missile': this.wave(x, z, 1.0, b, 0.45); for (let i = 0; i < 9; i++) fx.puff(x + R(-0.25, 0.25), 0.12, z + R(-0.25, 0.25), 0.36, i % 2 ? '#d8d2c8' : '#a39a90', 1.1, 0.25, 0.6);
        [[tx, ty, tz], ...sp].forEach((p, i) => { for (let j = 0; j < 2; j++) this.comet(sx, up + 0.1, sz, p[0] + (j ? R(-0.35, 0.35) : 0), 0.08, p[2] + (j ? R(-0.35, 0.35) : 0), b, 0.5 + j * 0.12 + i * 0.05, 1.1 + 0.25 * j, i * 0.05 + j * 0.09, j ? 0.45 : 0.62); }); this.quake(x, z, 0.12); break;
      case 'skydrone': fx.flash(sx, up, sz, 1.0 * zf, b, 0.2); this.dome(tx, tz, 1.5, b, 0.6); this.wave(tx, tz, 1.6, a, 0.5); for (const [px, py, pz] of [[tx, ty, tz], ...sp]) for (let j = 0; j < 4; j++) this.zap(x, up, z, px, py, pz, j % 2 ? a : b, 0.02 * zf, 0.14, j * 0.09); break;
      case 'mech':
        this.wave(tx, tz, 1.75, b, 0.6); this.wave(tx, tz, 1.35, a, 0.48, 0.09); this.wave(tx, tz, 1.9, d, 0.7, 0.18); this.crack(tx, tz, 1.5, b, 2.2); this.pillar(tx, tz, 0.32, 1.9, b, 0.44); fx.flash(tx, ty, tz, 1.9 * zf, a, 0.18);
        for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + R(-0.2, 0.2), r = R(1.0, 1.6); this.zap(tx, 0.12, tz, tx + cos(q) * r, 0.05, tz + sin(q) * r, i % 2 ? a : b, 0.026, 0.24, R(0, 0.14)); } fx.chunk(tx, 0.06, tz, 16, ['#6b6a66', '#8d8a82', '#4a4a4c'], 1.3, 0.065); this.quake(tx, tz, 0.34); break;
    }
  }
  /** 弾の技が着いたとき */
  land(k, x, y, z, hx, hz, zf, sp) {
    const [a, b, d] = HUE[k], fx = this.fx; if (!this.on) return;
    switch (k) {
      case 'archer': fx.flash(x, y, z, 0.9 * zf, b, 0.18); this.wave(x, z, 0.75, b, 0.5); fx.chunk(x, 0.1, z, 12, ['#dff6ff', '#9fdcff', '#6fb8f0'], 0.8, 0.05); this.crack(x, z, 0.55, b, 2.6); for (let i = 0; i < 6; i++) fx.puff(x + R(-0.2, 0.2), 0.08, z + R(-0.2, 0.2), 0.22, '#cfeeff', 0.9, 0.12, 0.55); break;
      case 'crossbow': fx.flash(x, y, z, 1.0 * zf, a, 0.16); fx.spark(x, y, z, hx, hz, 14, b, 1.5); for (const [px, py, pz] of sp) { fx.flash(px, py, pz, 0.8 * zf, b, 0.16); fx.spark(px, py, pz, hx, hz, 8, b, 1.3); } break;
      case 'cannon': this.pillar(x, z, 0.26, 1.5, b, 0.42); this.wave(x, z, 1.7, b, 0.55); this.embers(x, 0.15, z, 26, [a, b, d], 1.15); this.fire(x, z, 1.25, 4, 13); fx.flash(x, 0.4, z, 2.0, b, 0.4, true); break;
      case 'tank': fx.boom(x, z, 1.5); this.wave(x, z, 1.7, b, 0.5); this.wave(x, z, 1.2, a, 0.36, 0.05); this.pillar(x, z, 0.26, 1.4, b, 0.34); this.crack(x, z, 1.25, d, 1.8); this.embers(x, 0.15, z, 14, [a, b], 1.2); this.quake(x, z, 0.3); break;
      case 'fighter': for (let i = 0; i < 5; i++) { const l = (i - 1.6) * 0.42, w = R(-0.3, 0.3); this.after(i * 0.075, () => { const px = x + hx * l + hz * w, pz = z + hz * l - hx * w; fx.boom(px, pz, 0.95); this.wave(px, pz, 0.9, b, 0.4); this.embers(px, 0.12, pz, 5, [a, b], 1); this.quake(px, pz, 0.12); }); } break;
      default:
    }
  }
  comet(ax, ay, az, bx, by, bz, c, life, h, delay, k) { this.later.push({ t: delay, life, n: 0, step: (u, dt) => { const x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = ay + (by - ay) * u + sin(u * PI) * h; this.glow(x, y, z, 0, 0, 0, 0.24, c, 0.07); this.glow(x, y, z, R(-0.1, 0.1), R(-0.1, 0.1), R(-0.1, 0.1), 0.13, '#ffd9a0', 0.3); }, end: () => { this.fx.boom(bx, bz, k); this.wave(bx, bz, 0.8, c, 0.36); this.quake(bx, bz, 0.07); } }); }

  // ---- 効いているあいだの印：毎コマ、対象ごとに呼ぶ ----
  /** 気絶：頭の上を星が回り、ときどき光る */
  dizzy(x, y, z, seed, zf) { for (let i = 0; i < 3; i++) { const a = this.t * 5.2 + i * TAU / 3 + seed, m = this.#tick(this.stars); if (!m) return; m.position.set(x + cos(a) * 0.17 * zf, y + 0.03 * sin(a * 2), z + sin(a) * 0.17 * zf); const s = (0.13 + 0.03 * sin(a)) * zf; m.scale.set(s, s, 1); m.material.rotation = a; m.material.opacity = 1; } }
  /** 足止め：足もとに氷の輪が渦を巻く */
  chill(x, z, seed, zf, k) { const m = this.#tick(this.frost); if (!m) return; const s = 0.42 * zf * (0.9 + 0.1 * sin(this.t * 5 + seed)); m.position.set(x, 0.07, z); m.rotation.y = -this.t * 2.6 + seed; m.scale.set(s, 1, s); m.material.opacity = 0.9 * min(1, k * 3); }
  /** 1コマだけ出す部品 */
  #tick(p) { this.warm(); const m = p.get(0.001); if (m) { m.visible = true; m.userData.hold = this.t; } return m; }

  update(dt, zf, at, blaze) {
    this.t += dt; if (!this.on) return;
    for (const p of [this.stars, this.frost]) for (const m of p.a) if (m.userData.on && m.userData.hold !== this.t) { if (m.userData.warm && m.userData.hold == null) { m.visible = true; m.userData.hold = this.t - 1; m.userData.warm = false; continue; } m.userData.on = m.visible = false; }
    for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]; q.t -= dt; if (q.t > 0) continue; if (q.life) { const u = -q.t / q.life; if (u < 1) { q.step(u, dt); continue; } q.end(); } this.later.splice(i, 1); if (q.f) q.f(); }
    const warm = (f) => (m, k, u, d) => { if (!u.warm) f(m, k, u, d); };
    this.waves.step(dt, warm((m, k, u) => { const r = u.inn ? u.r * (1.15 - io(k)) : u.r * out3(k); m.scale.set(max(0.01, r), 1, max(0.01, r)); m.material.opacity = u.inn ? 0.85 * io(k) : (1 - k) ** 1.2; }));
    this.cracks.step(dt, warm((m, k) => { m.material.opacity = k < 0.12 ? 1 : 0.85 * (1 - (k - 0.12) / 0.88) ** 1.6; }));
    this.pillars.step(dt, warm((m, k, u) => { const r = u.r * (1.25 - 0.9 * k); m.scale.set(r, u.h * out3(min(1, k * 3)), r); m.material.opacity = 0.85 * (1 - k) ** 1.1; }));
    this.hoops.step(dt, warm((m, k, u) => { m.rotation.y = u.a + 7.5 * out3(k); const r = u.r * (0.7 + 0.35 * out3(k)); m.scale.set(r, r, r); m.material.opacity = (1 - k) ** 0.9; }));
    this.streaks.step(dt, warm((m, k, u) => { const h = 1 - out3(k); m.scale.set(u.w * (0.4 + 0.6 * h), u.w * (0.4 + 0.6 * h), u.d); m.material.opacity = (1 - k) ** 1.1; }));
    this.glows.step(dt, warm((m, k, u, d) => { u.vy -= u.g * d; m.position.x += u.vx * d; m.position.y = max(0.03, m.position.y + u.vy * d); m.position.z += u.vz * d; const s = u.s * (1 - 0.6 * k); m.scale.set(s, s, 1); m.material.opacity = (1 - k) ** 0.7; }));
    this.zaps.step(dt, warm((m, k) => { m.scale.setScalar(1); m.material.opacity = random() < 0.25 ? 0.35 : 1 - k * 0.5; }));
    this.domes.step(dt, warm((m, k, u) => { if (u.uid != null) { const p = at(u.uid); if (!p) { u.on = m.visible = false; return; } m.position.set(p.x, 0, p.z); } const long = u.uid != null, e = min(1, u.t / 0.18), r = long ? u.r * (1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2) : u.r * out3(k); m.scale.set(r, r * 0.95, r); m.rotation.y = this.t * 0.5; m.material.opacity = long ? (0.42 + 0.12 * sin(this.t * 6)) * min(1, (1 - k) * 8) : 0.8 * (1 - k); }));
    this.titles.step(dt, (m, k, u) => { const i = out3(min(1, k / 0.14)), h = u.s * (1.5 - 0.5 * i), o = k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28; m.center.set(0.5 + 0.35 * (1 - i) - 0.05 * k, 0.5); m.scale.set(h * u.r, h, 1); m.material.opacity = min(1, k * 14) * o; });
    for (let i = this.fires.length - 1; i >= 0; i--) { const q = this.fires[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { this.fires.splice(i, 1); continue; } blaze.put(q.x, 0.02, q.z, q.s, q.s * 1.7, q.seed, min(1, k * 8) * min(1, (1 - k) * 3)); }
  }
}
