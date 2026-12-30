// 戦闘の見ばえ：火花・破片・斬撃の残光・発砲炎・爆発の輪・弾の尾・焦げ跡・傷の数字。
// どれも使い回しの入れ物から出す（同時に出る数に上限があり、描く回数は増えない）。
import * as THREE from 'three';
const { random, sin, cos, PI, max, min } = Math;
const R = (a, b) => a + random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const glow = (o = {}) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false, fog: false, ...o });

function radial(stops, n = 64) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), f = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [k, q] of stops) f.addColorStop(k, q); g.fillStyle = f; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** 閃光の絵：中心の丸い光と、放射状の光条 */
function starTex() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.translate(n / 2, n / 2);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 34); f.addColorStop(0, '#fff'); f.addColorStop(0.35, '#ffffffcc'); f.addColorStop(1, '#ffffff00'); g.fillStyle = f; g.fillRect(-64, -64, 128, 128);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2 + (i % 2) * 0.2, l = i % 3 ? 40 : 62; g.save(); g.rotate(a); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, '#fff'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -4.5); g.lineTo(l, 0); g.lineTo(0, 4.5); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 斬撃の三日月：中心角 span の弧。先（振り抜いた側）ほど濃く太く、根もとへ消えていく */
function crescent(span) {
  const n = 26, pos = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, a = (k - 0.5) * span, w = 0.3 * sin(min(1, k * 1.08) * PI) ** 0.7 * (0.35 + 0.65 * k), al = k ** 1.7;
    for (const [r, q] of [[1, 1], [1 - w, 0]]) { pos.push(sin(a) * r, 0, cos(a) * r); col.push(1, 1, 1, al * (q ? 1 : 0.1)); }
    if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}
/** 弾の尾：後ろ（-Z）へ細く消える、十字に組んだ 2 枚の帯。長さ 1 */
function tailGeo() {
  const pos = [], col = [], idx = [];
  for (const [x, y] of [[1, 0], [0, 1]]) { const b = pos.length / 3; pos.push(-x, -y, 0, x, y, 0, -x * 0.25, -y * 0.25, -1, x * 0.25, y * 0.25, -1); col.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

/** 飛び散る粒：1 回の描画で全部を描く */
class Bits {
  constructor(g, n, geo, mat, kind) {
    this.n = n; this.kind = kind; this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = kind === 'spark' ? 5 : 0; g.add(this.m);
    this.m.setColorAt(0, new THREE.Color('#fff')); this.list = []; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
  }
  add(x, y, z, vx, vy, vz, life, size, color, g = 5) { if (this.list.length >= this.n) this.list.shift(); this.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, c: new THREE.Color(color), g, a: random() * 6, w: R(-14, 14) }); }
  step(dt) {
    const L = this.list, spark = this.kind === 'spark'; let k = 0;
    for (let i = 0; i < L.length; i++) {
      const o = L[i]; o.t += dt; if (o.t >= o.life) continue; L[k] = o;
      o.vy -= o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.y < 0.03) { o.y = 0.03; if (spark) o.life = min(o.life, o.t + 0.05); else { o.vy = Math.abs(o.vy) * 0.32; o.vx *= 0.55; o.vz *= 0.55; o.w *= 0.4; } }
      const f = 1 - o.t / o.life, sp = Math.hypot(o.vx, o.vy, o.vz);
      if (spark) { this.v.set(o.vx, o.vy, o.vz).normalize(); this.q.setFromUnitVectors(Z, this.v); this.s.set(o.size * f, o.size * f, o.size * 1.5 + sp * 0.05 * f); }
      else { o.a += o.w * dt; this.v.set(sin(o.a * 0.7), 1, cos(o.a)).normalize(); this.q.setFromAxisAngle(this.v, o.a); this.s.setScalar(o.size * min(1, f * 3)); }
      this.M.compose(this.p.set(o.x, o.y, o.z), this.q, this.s); this.m.setMatrixAt(k, this.M); this.m.setColorAt(k, o.c); k++;
    }
    L.length = k; this.m.count = k; this.m.visible = k > 0;
    if (k) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
  }
}
/** 決まった数の入れ物を順に使い回す */
class Ring {
  constructor(g, n, make) { this.g = g; this.n = n; this.make = make; this.a = []; this.i = 0; }
  next() { let m = this.a.find((q) => !q.visible); if (!m) { if (this.a.length < this.n) { m = this.make(); this.g.add(m); this.a.push(m); } else { m = this.a[this.i = (this.i + 1) % this.n]; } } m.visible = true; m.userData.t = 0; return m; }
  step(dt, f) { for (const m of this.a) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.life; if (k >= 1) { m.visible = false; continue; } if (u.t >= 0) f(m, k, u); } }
}
const TAIL = { arrow: ['#fffbe8', 0.015, 1.15, 0.9], bolt: ['#e6f3ff', 0.017, 1.05, 0.9], bullet: ['#ffe27a', 0.02, 0.8, 1], ball: ['#ffb35a', 0.075, 0.8, 0.8], rocket: ['#ffcf7a', 0.055, 0.75, 0.95] };

export class Fray {
  constructor(scene) {
    const g = (this.g = new THREE.Group()); scene.add(g);
    this.star = starTex(); this.soft = radial([[0, '#ffffff'], [0.3, '#ffffffcc'], [1, '#ffffff00']]);
    this.sparks = new Bits(g, 360, new THREE.BoxGeometry(1, 1, 1), glow({ transparent: false, depthWrite: true }), 'spark');
    this.chunks = new Bits(g, 220, new THREE.DodecahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, flatShading: true }), 'chunk'); this.chunks.m.castShadow = true;
    const arcs = {}; this.arcs = new Ring(g, 26, () => new THREE.Mesh(crescent(2.4), glow({ vertexColors: true, side: THREE.DoubleSide, opacity: 0.9 }))); this.arcGeo = (s) => (arcs[s] ||= crescent(s));
    this.flashes = new Ring(g, 34, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })));
    const ringG = new THREE.RingGeometry(0.8, 1, 40).rotateX(-PI / 2); this.rings = new Ring(g, 14, () => { const m = new THREE.Mesh(ringG, glow()); m.renderOrder = 3; return m; });
    const disc = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2); this.marks = new Ring(g, 18, () => { const m = new THREE.Mesh(disc, glow({ map: this.soft, color: '#1a1410', toneMapped: true, fog: true })); m.renderOrder = 1; return m; });
    this.puffs = new Ring(g, 46, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft, transparent: true, depthWrite: false })));
    const tg = tailGeo(); this.tails = new Ring(g, 60, () => { const m = new THREE.Mesh(tg, glow({ vertexColors: true, side: THREE.DoubleSide })); m.renderOrder = 4; return m; });
    this.nums = new Ring(g, 30, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 10; return m; }); this.numTex = new Map();
    this.crits = new Ring(g, 6, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 11; return m; });
  }
  reset() { this.sparks.list.length = this.chunks.list.length = 0; for (const r of [this.arcs, this.flashes, this.rings, this.marks, this.puffs, this.tails, this.nums, this.crits]) for (const m of r.a) m.visible = false; }

  /** 火花：(x,y,z) から向き (dx,dz) の側へ散る */
  spark(x, y, z, dx, dz, n = 8, color = '#ffe08a', pow = 1) { for (let i = 0; i < n; i++) { const a = R(-1.1, 1.1), c = cos(a), s = sin(a), v = R(1.2, 3.6) * pow; this.sparks.add(x, y, z, (dx * c - dz * s) * v, R(0.4, 2.8) * pow, (dx * s + dz * c) * v, R(0.16, 0.42), R(0.007, 0.014), i % 3 ? color : '#ffffff', 7); } }
  /** 破片：木くず・石くず・土くれ */
  chunk(x, y, z, n, colors, pow = 1, size = 0.05) { for (let i = 0; i < n; i++) { const a = random() * PI * 2, v = R(0.4, 1.7) * pow; this.chunks.add(x + cos(a) * 0.06, y, z + sin(a) * 0.06, cos(a) * v, R(1.0, 3.0) * pow, sin(a) * v, R(0.7, 1.4), size * R(0.5, 1.25), colors[(random() * colors.length) | 0], 7.5); } }
  /** 斬撃の残光。rot は打ち手の向き、arc は swing.js の ARC（傾き・向き・広さ） */
  slash(x, y, z, rot, arc, r = 0.5, color = '#ffffff') { const m = this.arcs.next(), [tilt, dir, span] = arc; m.geometry = this.arcGeo(span); m.position.set(x, y, z); m.rotation.set(0, 0, 0); m.quaternion.setFromAxisAngle(UP, rot).multiply(new THREE.Quaternion().setFromAxisAngle(Z, tilt * dir)); m.scale.set(-dir * r, r, r); m.material.color.set(color); m.userData.life = 0.2; m.userData.r = r; m.userData.d = -dir; }
  /** 突きの一閃：前へ伸びる光の筋 */
  lunge(x, y, z, rot, r = 0.5, color = '#ffffff') { const m = this.tails.next(); m.userData.hold = false; m.position.set(x + sin(rot) * r, y, z + cos(rot) * r); m.rotation.set(0, rot, 0); m.scale.set(0.045, 0.045, r * 1.25); m.material.color.set(color); m.material.opacity = 1; Object.assign(m.userData, { life: 0.17, o: 1, w: 0.045 }); }
  flash(x, y, z, size = 0.4, color = '#ffe3a0', life = 0.12, soft = false) { const m = this.flashes.next(); m.material.map = soft ? this.soft : this.star; m.material.color.set(color); m.material.rotation = random() * 6; m.position.set(x, y, z); m.userData.life = life; m.userData.s = size; m.scale.setScalar(size); }
  ring(x, z, r = 0.8, color = '#ffe6b0', life = 0.4) { const m = this.rings.next(); m.position.set(x, 0.05, z); m.material.color.set(color); m.userData.life = life; m.userData.r = r; m.scale.setScalar(0.05); }
  mark(x, z, r = 0.45, life = 9) { const m = this.marks.next(); m.position.set(x, 0.026 + random() * 0.004, z); m.scale.setScalar(r); m.userData.life = life; }
  puff(x, y, z, size = 0.2, color = '#d8cdb8', life = 0.7, up = 0.35, op = 0.55) { const m = this.puffs.next(); m.position.set(x, y, z); m.material.color.set(color); Object.assign(m.userData, { life, s: size, up, op, vx: R(-0.15, 0.15), vz: R(-0.15, 0.15) }); m.scale.setScalar(size); }
  /** 弾の尾。飛んでいるあいだ hold、着いたら tailEnd で消える */
  tail(kind) { const d = TAIL[kind]; if (!d) return null; const m = this.tails.next(); m.material.color.set(d[0]); m.material.opacity = d[3]; Object.assign(m.userData, { life: 1e9, hold: true, o: d[3], w: d[1], len: d[2] }); m.scale.set(d[1], d[1], 0.01); return m; }
  tailTo(m, obj, gone, zf = 1) { if (!m || !m.userData.hold) return; m.position.copy(obj.position); m.quaternion.copy(obj.quaternion); m.scale.set(m.userData.w * zf, m.userData.w * zf, max(0.01, min(gone, m.userData.len))); }
  tailEnd(m) { if (m && m.userData.hold) { m.userData.hold = false; m.userData.t = 0; m.userData.life = 0.16; } }
  /** 爆発：閃光・輪・土くれ・黒煙・焦げ跡 */
  boom(x, z, k = 1, y = 0.12) {
    this.flash(x, y + 0.15, z, 1.5 * k, '#ffdf9a', 0.16); this.flash(x, y + 0.12, z, 1.05 * k, '#ff8a2a', 0.34, true);
    this.ring(x, z, 0.95 * k, '#ffd9a0', 0.38); this.mark(x, z, 0.5 * k);
    this.spark(x, y, z, 1, 0, 7, '#ffb04a', 1.2); this.spark(x, y, z, -1, 0, 7, '#ffb04a', 1.2);
    this.chunk(x, y, z, Math.round(11 * k), ['#5b4a38', '#7a6448', '#3c342b', '#8d7a5e'], 1.05, 0.055 * k);
    for (let i = 0; i < 5; i++) this.puff(x + R(-0.18, 0.18) * k, y + R(0, 0.2), z + R(-0.18, 0.18) * k, R(0.28, 0.5) * k, i % 2 ? '#4b4540' : '#8a7f72', R(0.7, 1.3), R(0.3, 0.7), 0.6);
  }
  /** 傷の数字。big は大きな一撃、cls: hit 敵へ / hurt 味方へ / gain 手に入れた */
  num(x, y, z, txt, cls = 'hit', big = 1) {
    const key = cls + txt; let q = this.numTex.get(key);
    if (!q) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), font = '900 54px system-ui, "Hiragino Sans", sans-serif'; g.font = font; c.width = Math.ceil(g.measureText(txt).width) + 22; c.height = 72;
      const h = c.getContext('2d'); h.font = font; h.textAlign = 'center'; h.textBaseline = 'middle'; h.lineJoin = 'round'; h.lineWidth = 11; h.strokeStyle = cls === 'hurt' ? '#3a0505' : '#1b120a'; h.strokeText(txt, c.width / 2, 38);
      const f = h.createLinearGradient(0, 12, 0, 62); for (const [k, v] of cls === 'hurt' ? [[0, '#ffb0a0'], [1, '#ff4a3a']] : cls === 'gain' ? [[0, '#ffffff'], [1, '#aef08a']] : cls === 'skill' ? [[0, '#ffffff'], [1, '#8fd0ff']] : [[0, '#ffffff'], [1, '#ffd25a']]) f.addColorStop(k, v); h.fillStyle = f; h.fillText(txt, c.width / 2, 38);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; q = { t, r: c.width / c.height }; this.numTex.set(key, q);
      if (this.numTex.size > 160) { const [k0, v0] = this.numTex.entries().next().value; v0.t.dispose(); this.numTex.delete(k0); }
    }
    /* 続けて出る数字は、まだ見えている数字を避けて左右へずらす（51 と 19 が 519 に見えないように）。見下ろす画面なので、上下は高さと奥行きの両方で見る */
    const wd = 0.2 * big * q.r, up = y - z * 0.8, free = (d) => !this.nums.a.some((o) => o.visible && o.userData.t < o.userData.life * 0.8 && Math.abs(o.position.x - x - d) < (wd + o.userData.s * o.userData.r) * 0.55 && Math.abs(o.position.y - o.position.z * 0.8 - up) < 0.2 * big);
    const side = [0, 1, -1, 2, -2].map((d) => d * wd * 1.15).find(free) ?? 0;
    const m = this.nums.next(); m.material.map = q.t; m.material.needsUpdate = true; m.position.set(x + side, y, z); Object.assign(m.userData, { life: cls === 'gain' ? 1.7 : cls === 'skill' ? 1.1 : 0.85, r: q.r, s: 0.2 * big, vx: Math.sign(side) * 0.08 + R(-0.04, 0.04), vy: cls === 'gain' || cls === 'skill' ? 0.5 : 1.0 });
  }
  /** クリティカルの吹き出し：小さなギザギザの星に、数字と「!」だけ */
  crit(x, y, z, txt, big = 1) {
    const key = 'crit' + txt; let q = this.numTex.get(key);
    if (!q) {
      const W = 320, H = 232, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.lineJoin = 'miter'; g.miterLimit = 6; g.translate(W / 2, H / 2);
      const N = 17, burst = (k, dy = 0) => { g.beginPath(); for (let i = 0; i < N * 2; i++) { const a = (i / N) * PI - PI / 2 + sin(i * 5.3) * 0.05, r = (i % 2 ? 0.7 + 0.03 * sin(i * 2.1) : 0.93 + 0.07 * sin(i * 3.7)) * k; g.lineTo(cos(a) * r * W * 0.47, sin(a) * r * H * 0.47 + dy); } g.closePath(); };
      burst(1, 5); g.fillStyle = '#2a0a05b0'; g.fill();
      burst(0.98); g.fillStyle = '#c4200e'; g.fill();
      const f = g.createRadialGradient(0, 0, 10, 0, 0, W * 0.44); for (const [k, v] of [[0, '#fffbe0'], [0.5, '#ffe45a'], [1, '#ff9a1a']]) f.addColorStop(k, v); burst(0.87); g.fillStyle = f; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#ffffffd0'; burst(0.8); g.stroke();
      g.rotate(-0.07); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const put = (t, px, yy, lw, fill, st, max) => { g.font = `900 ${px}px system-ui, "Hiragino Sans", sans-serif`; const w = g.measureText(t).width; if (w > max) g.font = `900 ${px * max / w}px system-ui, "Hiragino Sans", sans-serif`; g.lineWidth = lw; g.strokeStyle = st; g.strokeText(t, 0, yy); g.fillStyle = fill; g.fillText(t, 0, yy); };
      put(txt + '!', 104, 4, 15, '#e02410', '#ffffff', 196);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; q = { t, r: W / H }; this.numTex.set(key, q);
    }
    const m = this.crits.next(); m.material.map = q.t; m.material.needsUpdate = true; m.position.set(x, y, z); Object.assign(m.userData, { life: 1.05, r: q.r, s: 0.38 * big, a: R(-0.14, 0.14) });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; this.sparks.add(x, y, z, cos(a) * 1.5, R(0.4, 1.8), sin(a) * 1.5, R(0.3, 0.5), 0.022, i % 2 ? '#fff2a0' : '#ffb02a', 4); }
  }
  update(dt, zf = 1) {
    this.sparks.step(dt); this.chunks.step(dt);
    this.arcs.step(dt, (m, k, u) => { const e = 1 - (1 - k) ** 3, r = u.r * (0.82 + 0.3 * e); m.scale.set(u.d * r, r, r); m.material.opacity = 0.95 * (1 - k) ** 1.3; });
    this.flashes.step(dt, (m, k, u) => { m.scale.setScalar(u.s * (0.6 + 0.6 * k)); m.material.opacity = (1 - k) ** 0.8; });
    this.rings.step(dt, (m, k, u) => { m.scale.setScalar(u.r * (1 - (1 - k) ** 3)); m.material.opacity = 0.8 * (1 - k) ** 1.4; });
    this.marks.step(dt, (m, k) => { m.material.opacity = 0.6 * min(1, (1 - k) * 3); });
    this.puffs.step(dt, (m, k, u) => { m.position.x += u.vx * dt; m.position.z += u.vz * dt; m.position.y += u.up * dt; m.scale.setScalar(u.s * (0.7 + 1.5 * k)); m.material.opacity = u.op * (1 - k) ** 1.2 * min(1, k * 10); });
    this.tails.step(dt, (m, k, u) => { if (!u.hold) m.material.opacity = u.o * (1 - k); });
    /* はじけるように開き、少し行きすぎて戻り、細かく震えてから、ふくらんで消える */
    this.crits.step(dt, (m, k, u) => { const o = min(1, k / 0.1), back = 1 + 2.4 * (o - 1) ** 3 + 1.4 * (o - 1) ** 2, out = max(0, (k - 0.78) / 0.22), h = u.s * max(0.05, back) * (1 + 0.12 * out) * zf; m.position.y += dt * 0.12; m.scale.set(h * u.r, h, 1); m.material.rotation = u.a + 0.09 * sin(u.t * 46) * max(0, 1 - k / 0.35); m.material.opacity = 1 - out; });
    this.nums.step(dt, (m, k, u) => { m.position.x += u.vx * dt; m.position.y += u.vy * dt * (1 - k); const pop = k < 0.14 ? 0.5 + 0.9 * (k / 0.14) : 1.4 - 0.4 * min(1, (k - 0.14) / 0.12), h = u.s * pop * zf; m.scale.set(h * u.r, h, 1); m.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; });
  }
}
