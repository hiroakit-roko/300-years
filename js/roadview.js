// 道の見た目：開拓地どうしを結ぶ曲がった道（js/roads.js の線）を、地面に沿った帯・木の橋・道ばたの小物で描く。
// 時代で変わる：踏み固めた土 → 石畳 → 切石の舗装 → 街灯のあるアスファルト。
import * as THREE from 'three';
import { TERRAIN as T } from './data.js';
import { roads } from './roads.js';
import { WINDOW_MAT } from './models.js';

const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
export const roadKind = (era) => (era < 2 ? 'dirt' : era < 4 ? 'cobble' : era < 5 ? 'sett' : 'asphalt');
const WIDTH = { dirt: 0.62, cobble: 0.6, sett: 0.6, asphalt: 0.62 }, LONG = 1.7;
const TEX = {};
/** 色と凹凸の絵。縦（道の向き）に継ぎ目なくくり返す */
function texture(kind) {
  if (TEX[kind]) return TEX[kind];
  const W = 384, H = 1088, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const a = mk(), b = mk(), g = a.getContext('2d'), k = b.getContext('2d');
  let z = 7; const R = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
  k.fillStyle = '#777'; k.fillRect(0, 0, W, H);
  const both = (y, r, f) => { f(y); if (y < r) f(y + H); if (y > H - r) f(y - H); };   /* 上下の端をまたぐものは両方に描く */
  const blob = (c, x, y, rx, ry, rot, fill) => both(y, Math.max(rx, ry) + 2, (Y) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, Y, rx, ry, rot, 0, 6.3); c.fill(); });
  const grit = (n, lo, hi, al) => { for (let i = 0; i < n; i++) { const v = lo + R() * (hi - lo), x = R() * W, y = R() * H, r = 0.6 + R() * 1.6; g.fillStyle = `rgba(${v},${v * 0.92},${v * 0.8},${al})`; g.fillRect(x, y, r, r); k.fillStyle = `rgba(${v},${v},${v},.35)`; k.fillRect(x, y, r, r); } };
  if (kind === 'dirt') {
    g.fillStyle = '#8f7149'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) { const v = R(); blob(g, R() * W, R() * H, 10 + R() * 34, 14 + R() * 60, (R() - 0.5) * 0.5, v < 0.5 ? 'rgba(110,83,50,.10)' : 'rgba(186,154,106,.10)'); }
    /* 二本のわだちと、あいだに残る草 */
    for (const cx of [0.32, 0.68]) for (let p = 0; p < 3; p++) for (let y = -8; y < H; y += 5) { const x = cx * W + Math.sin((y / H) * 6.283 * 2 + p) * 5; blob(g, x + (R() - 0.5) * 8, y, 13 - p * 3, 7, 0, 'rgba(82,60,36,.13)'); blob(k, x, y, 15 - p * 3, 7, 0, 'rgba(20,20,20,.07)'); }
    for (const e of [-1, 1]) for (const cx of [0.32, 0.68]) for (let y = 0; y < H; y += 6) blob(g, cx * W + e * 21 + Math.sin((y / H) * 12.566) * 5 + (R() - 0.5) * 6, y, 4, 6, 0, 'rgba(196,166,118,.22)');
    grit(5200, 70, 215, 0.4);
    for (let i = 0; i < 330; i++) { const x = W * (0.5 + (R() - 0.5) * 0.17), y = R() * H, l = 7 + R() * 13, an = -1.57 + (R() - 0.5) * 1.6; both(y, 22, (Y) => { g.strokeStyle = `rgba(${84 + R() * 40},${116 + R() * 42},${48 + R() * 20},.75)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, Y); g.lineTo(x + Math.cos(an) * l, Y + Math.sin(an) * l); g.stroke(); }); }
    for (let i = 0; i < 130; i++) { const x = R() * W, y = R() * H, r = 2.5 + R() * 6, v = 120 + R() * 80; blob(g, x + 1.5, y + 2, r, r * 0.8, R() * 3, 'rgba(50,38,24,.5)'); blob(g, x, y, r, r * 0.8, R() * 3, `rgb(${v},${v * 0.95},${v * 0.86})`); blob(g, x - r * 0.25, y - r * 0.3, r * 0.45, r * 0.3, 0, 'rgba(255,250,235,.3)'); blob(k, x, y, r, r * 0.8, 0, '#ddd'); }
  } else if (kind === 'cobble' || kind === 'sett') {
    const set = kind === 'sett'; g.fillStyle = set ? '#4f4a42' : '#5b4c36'; g.fillRect(0, 0, W, H); k.fillStyle = '#222'; k.fillRect(0, 0, W, H); grit(2600, 50, 130, 0.35);
    const rows = set ? 34 : 24, rh = H / rows, stone = (x0, x1, y0, y1, r, edge) => {
      const v = (set ? 128 : 134) + R() * 52, w = R() * 14, jag = () => (R() - 0.5) * (set ? 2 : 6);
      const P = [[x0 + r, y0 + jag()], [x1 - r, y0 + jag()], [x1 + jag() * 0.5, y0 + r], [x1 + jag() * 0.5, y1 - r], [x1 - r, y1 + jag()], [x0 + r, y1 + jag()], [x0 + jag() * 0.5, y1 - r], [x0 + jag() * 0.5, y0 + r]];
      for (const c of [g, k]) both((y0 + y1) / 2, rh * 1.4, (Y) => { const o = Y - (y0 + y1) / 2; c.beginPath(); const q = P.length; for (let i = 0; i < q; i++) { const p = P[i], n = P[(i + 1) % q]; if (!i) c.moveTo((p[0] + P[q - 1][0]) / 2, (p[1] + P[q - 1][1]) / 2 + o); c.quadraticCurveTo(p[0], p[1] + o, (p[0] + n[0]) / 2, (p[1] + n[1]) / 2 + o); } c.closePath();
        if (c === g) { const gr = g.createLinearGradient(x0, y0 + o, x1, y1 + o); gr.addColorStop(0, `rgb(${v + 26},${v + 20 - w * 0.4},${v + 8 - w})`); gr.addColorStop(0.55, `rgb(${v},${v - 5 - w * 0.4},${v - 14 - w})`); gr.addColorStop(1, `rgb(${v - 36},${v - 40},${v - 48 - w})`); g.fillStyle = gr; } else k.fillStyle = edge ? '#fff' : `rgb(${190 + R() * 40},0,0)`; if (c === k) k.fillStyle = edge ? '#fff' : '#ccc'; c.fill(); });
      for (let i = 0; i < 5; i++) blob(g, x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 1 + R() * 3, 1 + R() * 2, R() * 3, R() < 0.5 ? 'rgba(40,36,30,.22)' : 'rgba(255,250,236,.18)');
    };
    for (let r = 0; r < rows; r++) { let x = W * 0.13 + (r % 2 ? 0 : -8) + R() * 6; const y = r * rh; while (x < W * 0.86) { const w = (set ? 34 : 26) + R() * (set ? 8 : 24), e = Math.min(W * 0.87, x + w); if (e - x > 12) stone(x + 2, e - 2, y + 2.5, y + rh - 2.5, set ? 4 : 8, false); x += w; } }
    for (const e of [0.05, 0.87]) { const n = 13, hh = H / n; for (let i = 0; i < n; i++) stone(W * e + (R() - 0.5) * 5, W * (e + 0.085) + (R() - 0.5) * 5, i * hh + 3, (i + 1) * hh - 3, 7, true); }
    if (!set) for (let i = 0; i < 260; i++) { const x = R() < 0.5 ? W * (0.05 + R() * 0.12) : W * (0.83 + R() * 0.12), y = R() * H; blob(g, x, y, 2 + R() * 5, 2 + R() * 3, R() * 3, 'rgba(94,118,58,.4)'); }
  } else {
    g.fillStyle = '#45474b'; g.fillRect(0, 0, W, H); grit(16000, 40, 130, 0.35);
    for (const cx of [0.34, 0.66]) for (let y = 0; y < H; y += 12) blob(g, cx * W, y, 26, 10, 0, 'rgba(24,25,28,.10)');
    for (let i = 0; i < 9; i++) { let x = W * (0.18 + R() * 0.64), y = R() * H; g.strokeStyle = 'rgba(18,18,20,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 9; q++) { x += (R() - 0.5) * 22; y += 6 + R() * 12; g.lineTo(x, Math.min(H, y)); } g.stroke(); }
    g.fillStyle = 'rgba(236,236,226,.88)'; for (const x of [0.145, 0.845]) g.fillRect(W * x, 0, 5, H);
    g.fillStyle = 'rgba(240,196,74,.9)'; for (let i = 0; i < 4; i++) g.fillRect(W * 0.5 - 3, i * (H / 4) + 40, 6, H / 4 - 110);
    for (const x of [0.05, 0.88]) { g.fillStyle = '#a9a8a2'; g.fillRect(W * x, 0, W * 0.07, H); k.fillStyle = '#fff'; k.fillRect(W * x, 0, W * 0.07, H); for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(50,50,48,.7)'; g.fillRect(W * x, (i * H) / 12, W * 0.07, 2.5); } }
    grit(2500, 90, 200, 0.18);
  }
  /* 縁：土の道は草に溶け、舗装は縁石の外だけ土がにじむ。輪郭は少しぎざぎざ */
  const im = g.getImageData(0, 0, W, H), D = im.data, soft = kind === 'dirt';
  for (let y = 0; y < H; y++) { const t = (y / H) * 6.28318, wob = (o) => (Math.sin(t * 3 + o) * 0.35 + Math.sin(t * 7 + o * 2.3) * 0.3 + Math.sin(t * 17 + o * 1.7) * 0.2 + Math.sin(t * 41 + o) * 0.15), l = soft ? 0.1 + wob(1) * 0.05 : 0.035 + wob(1) * 0.012, r = soft ? 0.1 + wob(4) * 0.05 : 0.035 + wob(4) * 0.012;
    for (let x = 0; x < W; x++) { const u = x / W, e = Math.min(u - l, 1 - r - u) / (soft ? 0.075 : 0.022), n = (h2(x >> 1, y >> 1) - 0.5) * (soft ? 0.8 : 0.4), q = Math.max(0, Math.min(1, e + n * (1 - Math.abs(Math.min(1, Math.max(0, e)) * 2 - 1)))); D[(y * W + x) * 4 + 3] = 255 * q; } }
  g.putImageData(im, 0, 0);
  const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return (TEX[kind] = { map: tx(a, true), bump: tx(b, false) });
}

const WOOD = ['#8b6a45', '#7a5a38', '#98754d', '#6d4f31'], GREY = ['#a5a49c', '#98978f', '#b0afa8', '#8f8e88'];
export class RoadView {
  /** wrap: 地面用の材質に、領土の外の暗さと積雪を足す関数 / ground(x,y): 地面の高さ */
  constructor(scene, wrap, ground) { this.g = new THREE.Group(); scene.add(this.g); this.wrap = wrap; this.ground = ground; this.mats = {}; this.list = new Map(); this.kind = null; }
  clear() { for (const r of this.list.values()) this.#drop(r); this.list.clear(); }
  #drop(r) { this.g.remove(r.g); r.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
  #mat(kind) { if (this.mats[kind]) return this.mats[kind]; const t = texture(kind); return (this.mats[kind] = this.wrap(new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: kind === 'asphalt' ? 0.5 : 1.6, roughness: kind === 'asphalt' ? 0.82 : 0.95, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); }
  #plain(name, o) { return (this.mats[name] ||= this.wrap(new THREE.MeshStandardMaterial(o))); }
  /** 道の網に合わせて描き直す。新しい道は、近いほうから伸びていく。変わったら true */
  sync(s, ox, oz, instant) {
    this.g.position.set(ox, 0, oz);
    const net = roads(s), kind = roadKind(s.era), re = kind !== this.kind || s.mapVer !== this.ver; let ch = false;
    if (re) { this.clear(); this.kind = kind; this.ver = s.mapVer; }
    const keep = new Set(net.edges.map((e) => e.key));
    for (const [k, r] of this.list) if (!keep.has(k)) { this.#drop(r); this.list.delete(k); ch = true; }
    for (const e of net.edges) if (!this.list.has(e.key)) { const r = this.#make(s, e, kind); r.t = instant || re ? 9 : 0; this.#grow(r); this.list.set(e.key, r); this.g.add(r.g); ch = true; }
    return ch;
  }
  #grow(r) { const k = Math.min(1, r.t / 2.6), q = k * k * (3 - 2 * k); r.road.geometry.setDrawRange(0, Math.floor(r.segs * q) * r.per); for (const o of r.bits) o.count = Math.floor(o.userData.n * q); }
  update(dt) { for (const r of this.list.values()) if (r.t < 2.7) { r.t += dt; this.#grow(r); } }
  #make(s, e, kind) {
    const g = new THREE.Group(), W = WIDTH[kind], hx = s.cx, hz = s.cy, P = e.pts, n = P.length, C = 7, pos = [], col = [], uv = [], idx = [], bits = [];
    const side = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    let len = 0; const at = [0]; for (let i = 1; i < n; i++) at.push((len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])));
    /* 橋になるところ（水・水路の上）は、岸へ少しかぶせる */
    const deck = e.wet.map((_, i) => { for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) if (e.wet[k]) return true; return false; });
    const fade = (i) => { const c = Math.hypot(P[i][0] - hx, P[i][1] - hz); return Math.max(0, Math.min(1, (c - 0.85) / 0.3, (len - at[i] - 0.28) / 0.2, at[i] / 0.15 + 0.25)) * (e.wet[i] ? 0 : 1); };
    for (let i = 0; i < n; i++) { const al = fade(i), tone = 0.92 + h2(Math.round(P[i][0] * 2), Math.round(P[i][1] * 2)) * 0.12;
      for (let c = 0; c < C; c++) { const u = c / (C - 1), o = (u - 0.5) * W, x = P[i][0] + side[i][0] * o, z = P[i][1] + side[i][1] * o, crown = 1 - Math.abs(u - 0.5) * 2; pos.push(x, this.ground(x, z) + 0.012 + Math.min(1, crown * 1.6) * 0.016, z); col.push(tone, tone, tone, al); uv.push(u, at[i] / LONG); } }
    for (let i = 0; i < n - 1; i++) for (let c = 0; c < C - 1; c++) { const a = i * C + c, b = a + C; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, this.#mat(kind)); road.receiveShadow = true; road.userData.own = true; g.add(road);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), eu = new THREE.Euler(), cl = new THREE.Color();
    const inst = (gm, mt, L) => { if (!L.length) return; const im = new THREE.InstancedMesh(gm, mt, L.length); L.forEach((t, k) => { eu.set(t.rx || 0, t.r || 0, t.rz || 0, 'YXZ'); q.setFromEuler(eu); m.compose(v.set(t.x, t.y, t.z), q, sc.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1)); im.setMatrixAt(k, m); if (t.c) im.setColorAt(k, cl.set(t.c)); }); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.userData.n = L.length; g.add(im); bits.push(im); };
    const G = RoadView.geo ||= { box: new THREE.BoxGeometry(1, 1, 1), peb: new THREE.IcosahedronGeometry(1, 1), post: new THREE.CylinderGeometry(0.8, 1, 1, 9), mile: milestone(), tuft: tuft(), lamp: new THREE.SphereGeometry(1, 12, 8), cyl: new THREE.CylinderGeometry(1, 1, 1, 8) };
    const wood = this.#plain('wood', { color: '#fff', roughness: 0.9 }), stone = this.#plain('stone', { color: '#fff', roughness: 0.95 }), leaf = this.#plain('tuft', { color: '#fff', roughness: 0.9 });
    /* 木の橋：渡し板・桁・杭・手すり。産業の時代からは石と鉄の色 */
    const planks = [], posts = [], rails = [], tone = kind === 'asphalt' || kind === 'sett' ? GREY : WOOD; let nx = 0, lastPost = null;
    for (let i = 0; i < n; i++) { if (!deck[i]) { lastPost = null; continue; } const [x, z] = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], r = Math.atan2(b[0] - a[0], b[1] - a[1]), top = 0.045;
      while (nx <= at[i] + 0.125) { if (nx >= at[i]) { const k = (nx - at[i]) / Math.max(0.01, (at[Math.min(n - 1, i + 1)] - at[i]) || 0.12), px = x + (b[0] - x) * k, pz = z + (b[1] - z) * k, h = h2(nx * 31, i); planks.push({ x: px, y: top + (h - 0.5) * 0.007, z: pz, r: r + (h - 0.5) * 0.07, rz: (h - 0.5) * 0.02, sx: 0.5 + (h2(i, nx * 7) - 0.5) * 0.05, sy: 0.022, sz: 0.052, c: tone[Math.floor(h * 4)] }); } nx += 0.062; }
      if (!lastPost || at[i] - lastPost.at > 0.52) { const pair = [-1, 1].map((d) => { const px = x + side[i][0] * 0.25 * d, pz = z + side[i][1] * 0.25 * d; posts.push({ x: px, y: -0.09, z: pz, sx: 0.021, sy: 0.56, sz: 0.021, c: tone[3] }); posts.push({ x: px, y: 0.196, z: pz, sx: 0.027, sy: 0.016, sz: 0.027, c: tone[0] }); return [px, pz]; });
        if (lastPost) for (const d of [0, 1]) for (const [y, w] of [[0.165, 0.011], [0.1, 0.008], [0.018, 0.02]]) { const [x0, z0] = lastPost.pair[d], [x1, z1] = pair[d], l = Math.hypot(x1 - x0, z1 - z0); rails.push({ x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, r: Math.atan2(x1 - x0, z1 - z0), sx: w, sy: w, sz: l, c: tone[2] }); }
        lastPost = { at: at[i], pair }; } }
    inst(G.box, wood, planks); inst(G.post, wood, posts); inst(G.box, wood, rails);
    /* 道ばた：小石・草の株・里程標（産業の時代からは街灯） */
    const peb = [], tufts = [], miles = [], poles = [], lamps = [], busy = (x, z) => { const i = Math.floor(z) * s.w + Math.floor(x); return s.b[i] || s.terrain[i] === T.WATER || s.terrain[i] === T.MOUNTAIN; };
    for (let i = 3; i < n - 3; i++) { if (deck[i] || fade(i) < 0.9) continue; const put = (o) => [P[i][0] + side[i][0] * o, P[i][1] + side[i][1] * o];
      for (let k = 0; k < 3; k++) { const h = h2(i * 3 + k, n), sd = h2(i, k * 7) < 0.5 ? -1 : 1, [x, z] = put(sd * W * (0.44 + h * 0.14)); if (busy(x, z)) continue; if (h < 0.42) { const r = 0.008 + h * 0.035, v2 = 0.5 + h * 0.6; peb.push({ x, y: this.ground(x, z) + r * 0.4, z, r: h * 40, sx: r * 1.2, sy: r * 0.7, sz: r, c: `rgb(${Math.round(190 * v2)},${Math.round(182 * v2)},${Math.round(164 * v2)})` }); } else if (kind !== 'asphalt' ? h < 0.72 : h < 0.5) tufts.push({ x, y: this.ground(x, z), z, r: h * 30, sx: 0.7 + h * 0.6, sy: 0.6 + h * 0.7, sz: 0.7 + h * 0.6, c: h < 0.55 ? '#7fa24a' : '#93ad55' }); }
      if (i % 26 === 13) { const sd = i % 52 === 13 ? 1 : -1, [x, z] = put(sd * W * 0.62), r = Math.atan2(side[i][0], side[i][1]); if (busy(x, z)) continue; const y = this.ground(x, z);
        if (kind === 'asphalt' || kind === 'sett') { const arm = kind === 'asphalt' ? 0.13 : 0, ax = x - side[i][0] * sd * arm, az = z - side[i][1] * sd * arm; poles.push({ x, y: y + 0.2, z, sx: 0.009, sy: 0.4, sz: 0.009, c: '#3b4046' }, { x, y: y + 0.02, z, sx: 0.02, sy: 0.04, sz: 0.02, c: '#2f3338' }, { x: (x + ax) / 2, y: y + 0.4, z: (z + az) / 2, r: r + Math.PI / 2, rz: Math.PI / 2, sx: 0.007, sy: arm + 0.01, sz: 0.007, c: '#3b4046' }, { x: ax, y: y + (arm ? 0.402 : 0.455), z: az, sx: 0.026, sy: 0.012, sz: 0.026, c: '#2f3338' }); lamps.push({ x: ax, y: y + (arm ? 0.386 : 0.425), z: az, sx: 0.019, sy: arm ? 0.011 : 0.024, sz: 0.019 }); }
        else miles.push({ x, y, z, r: r + (h2(i, 3) - 0.5) * 0.3, rz: (h2(i, 9) - 0.5) * 0.12, c: '#b9b2a2' }); } }
    inst(G.peb, stone, peb); inst(G.tuft, leaf, tufts); inst(G.mile, stone, miles); inst(G.cyl, wood, poles); inst(G.lamp, WINDOW_MAT, lamps);
    return { g, road, bits, segs: n - 1, per: (C - 1) * 6, t: 0 };
  }
}
/** 里程標：頭の丸い石柱と、台石 */
function milestone() {
  const sh = new THREE.Shape(); sh.moveTo(-0.034, 0); sh.lineTo(-0.036, 0.1); sh.absarc(0, 0.1, 0.036, Math.PI, 0, true); sh.lineTo(0.034, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -0.015); return g;
}
/** 草の株：細い葉を 9 枚、外へしならせる */
function tuft() {
  const p = [], nn = [], idx = []; for (let k = 0; k < 9; k++) { const a = k * 2.4, l = 0.05 + (k % 3) * 0.014, c = Math.cos(a), d = Math.sin(a), b = p.length / 3; for (const [t, w] of [[0, 0.005], [0.5, 0.004], [1, 0]]) { const o = 0.004 + t * t * l * 0.6, y = t * l * (1.1 - t * 0.25); p.push(c * o - d * w, y, d * o + c * w, c * o + d * w, y, d * o - c * w); nn.push(c * 0.3, 0.95, d * 0.3, c * 0.3, 0.95, d * 0.3); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(idx); return g;
}
