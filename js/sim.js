// シミュレーション本体（DOM非依存）
import { LANDS, WONDERS, landOf, carve, layWonders } from './lands.js';
import { SKILL } from './skills.js';
import { network, roads, isRoad, ROAD } from './roads.js';
import {
  RES, RES_KEYS, TERRAIN as T, FEAT, MAP_W, MAP_H, ERAS, eraTitle, SHIP, CATS, BUILDINGS as B, TECHS, PERKS, GOVS, RARITY,
  LEADERS, DIFFS, CRISES, STAT_ICON, WORK_ORDER, LIFE, STORY, STORE_BASE, RULES, UNITS, UNIT_CAP, SEASONS, SEASON_TICKS , ERA_PTS, TECH_RES, CAPS, VEIN, IRON, BOOST,
} from './data.js';

const rnd = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(rnd() * a.length)];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- マップ生成 ----------
function noiseField(r, w, h, step) {
  const gw = Math.ceil(w / step) + 2, gh = Math.ceil(h / step) + 2;
  const g = Array.from({ length: gw * gh }, () => r());
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / step, fy = y / step, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    out[y * w + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  return out;
}

function genMap(seed, land = 'plain') {
  const w = MAP_W, h = MAP_H, n = w * h, r = mulberry(seed);
  const n1 = noiseField(r, w, h, 8), n2 = noiseField(r, w, h, 3.5), m1 = noiseField(r, w, h, 6), m2 = noiseField(r, w, h, 2.5);
  const elev = new Array(n), moist = new Array(n);
  const cx0 = (w - 1) / 2, cy0 = (h - 1) / 2;
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0;
    const d = Math.hypot((x - cx0) / cx0, (y - cy0) / cy0);
    // 中心付近は平地寄り、端は海か山になりやすい
    elev[i] = 0.65 * n1[i] + 0.35 * n2[i] + (d < 0.25 ? 0 : (n1[i] - 0.5) * d * 0.6);
    moist[i] = 0.6 * m1[i] + 0.4 * m2[i];
  }
  const L = carve(land, seed, elev, moist, w, h, n2);   /* 風土の形（js/lands.js） */
  const se = [...elev].sort((a, b) => a - b);
  const wl = se[Math.floor(n * L.water)], ml = se[Math.floor(n * L.peak)];
  const dryland = [];
  for (let i = 0; i < n; i++) if (elev[i] > wl && elev[i] < ml) dryland.push(moist[i]);
  dryland.sort((a, b) => a - b);
  const fl = dryland[Math.floor(dryland.length * L.wood)];
  const terrain = new Array(n), feat = new Array(n).fill(0), hgt = new Array(n);
  for (let i = 0; i < n; i++) {
    terrain[i] = elev[i] <= wl ? T.WATER : elev[i] >= ml ? T.MOUNTAIN : moist[i] >= fl ? T.FOREST : T.GRASS;
    hgt[i] = Math.round(((elev[i] - wl) / (ml - wl)) * 100) / 100; // 0=水面 1=山のふもと
  }
  // 中心：マップ中央に近い草原
  let best = -1, bd = 1e9;
  for (let i = 0; i < n; i++) {
    if (terrain[i] !== T.GRASS) continue;
    const x = i % w, y = (i / w) | 0;
    const d = Math.hypot(x - cx0, y - cy0);
    if (d < bd) { bd = d; best = i; }
  }
  const cx = best % w, cy = (best / w) | 0;
  // 開始地点の近くに森・水・山を保証
  const ensure = (type, dx, dy) => {
    for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0; if (terrain[i] === type && Math.hypot(x - cx, y - cy) < 5) return; }
    for (let k = 0; k < 3; k++) {
      const x = clamp(cx + dx + (k % 2), 0, w - 1), y = clamp(cy + dy + (k >> 1), 0, h - 1);
      terrain[y * w + x] = type;
      hgt[y * w + x] = type === T.WATER ? -0.1 : type === T.MOUNTAIN ? 1.1 : hgt[y * w + x];
    }
  };
  ensure(T.FOREST, -3, -2); ensure(T.WATER, 3, 2); ensure(T.MOUNTAIN, -3, 3);
  // 森・山・水の隣に建てられる草地が必ずあるようにする
  const reach = (type) => {
    for (let i = 0; i < n; i++) {
      const x = i % w, y = (i / w) | 0;
      if (terrain[i] !== T.GRASS || Math.hypot(x - cx, y - cy) > 5) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && terrain[ny * w + nx] === type) return true;
      }
    }
    return false;
  };
  const force = (type, px, py, gx, gy) => {
    if (reach(type)) return;
    const a = (cy + py) * w + cx + px, b = (cy + gy) * w + cx + gx;
    terrain[a] = type; hgt[a] = type === T.WATER ? -0.1 : type === T.MOUNTAIN ? 1.1 : 0.5;
    terrain[b] = T.GRASS; hgt[b] = 0.5;
  };
  force(T.MOUNTAIN, -3, 2, -2, 2); force(T.FOREST, -3, -2, -2, -2); force(T.WATER, 3, 2, 2, 2);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const i = (cy + dy) * w + cx + dx;
    if (terrain[i] !== T.GRASS) { terrain[i] = T.GRASS; hgt[i] = clamp(hgt[i], 0.2, 0.8); }
  }
  /* はじめの領土に、建てられる土地が足りなければ、近い水と山から順に草地へ戻す（水と山は少し残す） */
  if (land !== 'plain') { const in6 = []; for (let i = 0; i < n; i++) { const d = Math.hypot(i % w - cx, ((i / w) | 0) - cy); if (d <= TERR_R) in6.push([d, i]); } in6.sort((a, b) => a[0] - b[0]);
    for (const [cap, t] of [[24, T.WATER], [14, T.MOUNTAIN]]) { let k = in6.filter(([, i]) => terrain[i] === t).length; for (const [, i] of in6) { if (k <= cap) break; if (terrain[i] === t) { terrain[i] = T.GRASS; hgt[i] = 0.5; k--; } } } }
  // 4つの侵入口：集落の東西南北に敵の砦が建つ。砦から集落まで、軸の上は必ず歩いて通れるようにする
  const gates = [];
  for (const [k, dx, dy] of [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]]) {
    const room = dx ? (dx > 0 ? w - 3 - cx : cx - 2) : (dy > 0 ? h - 3 - cy : cy - 2), dist = Math.max(6, Math.min(dx ? 13 : 12, room));
    const open = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (terrain[i] === T.WATER || terrain[i] === T.MOUNTAIN) { terrain[i] = T.GRASS; hgt[i] = 0.5; } };
    for (let q = 1; q <= dist; q++) open(cx + dx * q, cy + dy * q);
    const gx = cx + dx * dist, gy = cy + dy * dist;
    for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) { open(gx + xx, gy + yy); const i = (gy + yy) * w + gx + xx; if (terrain[i] === T.FOREST) terrain[i] = T.GRASS; }
    gates.push({ k, x: gx, y: gy });
  }
  /* 砦の場所は無作為：方角ごとに、集落から遠くて歩いて届く場所をいくつか候補にし、その1つに建てる。
     壊されたあとの建て直しも、この候補から選ぶ（js/battle.js）。候補が無い方角だけ、上で決めた軸の上の場所を使う */
  { const reach = new Uint8Array(n), q = [cy * w + cx]; reach[q[0]] = 1;
    for (let k = 0; k < q.length; k++) { const x = q[k] % w, y = (q[k] / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[j] || terrain[j] === T.WATER || terrain[j] === T.MOUNTAIN) continue; reach[j] = 1; q.push(j); } }
    const sect = (x, y) => (Math.abs(x - cx) > Math.abs(y - cy) ? (x > cx ? 'E' : 'W') : (y > cy ? 'S' : 'N'));
    const fits = (x, y) => { if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) return false; for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) if (!reach[(y + yy) * w + x + xx]) return false; return true; };
    for (const g of gates) {
      let list = [];
      for (const minD of [14, 12, 10]) { list = []; for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0; if (sect(x, y) === g.k && Math.hypot(x - cx, y - cy) >= minD && fits(x, y)) list.push([x, y]); } if (list.length >= 6) break; }
      for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
      const sites = []; for (const p of list) { if (sites.length >= 4) break; if (sites.every((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) >= 5)) sites.push(p); }
      if (!sites.length) continue;
      for (const [x, y] of sites) for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) { const i = (y + yy) * w + x + xx; if (terrain[i] === T.FOREST) terrain[i] = T.GRASS; }
      g.x = sites[0][0]; g.y = sites[0][1]; g.alts = sites;
    }
  }
  const atGate = (x, y) => gates.some((g) => [[g.x, g.y], ...(g.alts || [])].some(([ax, ay]) => Math.abs(ax - x) <= 1 && Math.abs(ay - y) <= 1));
  // 特殊タイル
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0, d = Math.hypot(x - cx, y - cy);
    if (terrain[i] === T.GRASS && d > TERR_R && m2[i] > 0.66 && !atGate(x, y)) feat[i] = FEAT.FERTILE;   /* 肥えた土地と鉱脈は、はじめの領土の外にだけある */
    if (terrain[i] === T.MOUNTAIN && d > TERR_R && r() < 0.3) feat[i] = FEAT.ORE;
  }
  /* 開拓地ひとつで届くあたり（集落から 7〜10 マス）に、肥えた土地と鉱脈が必ずあるようにする */
  { const ring = []; let fert = 0, ore = 0;
    for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0, d = Math.hypot(x - cx, y - cy); if (d < 7 || d > 10 || x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || atGate(x, y) || x === cx || y === cy) continue; if (feat[i] === FEAT.FERTILE) fert++; else if (feat[i] === FEAT.ORE) ore++; else ring.push(i); }
    for (let k = ring.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [ring[k], ring[j]] = [ring[j], ring[k]]; }
    for (const i of ring) { if (fert < 6 && terrain[i] === T.GRASS) { feat[i] = FEAT.FERTILE; fert++; } else if (ore < 2 && terrain[i] === T.MOUNTAIN) { feat[i] = FEAT.ORE; ore++; } }
    for (const i of ring) { if (ore >= 2) break; if (terrain[i] === T.GRASS && feat[i] === 0) { terrain[i] = T.MOUNTAIN; hgt[i] = 1.1; feat[i] = FEAT.ORE; ore++; } }
  }
  layVeins({ w, h, terrain, feat, hgt, cx, cy, gates }, seed);
  let ruins = 0, guard = 0;
  while (ruins < 9 && guard++ < 4000) {
    const i = Math.floor(r() * n), x = i % w, y = (i / w) | 0, d = Math.hypot(x - cx, y - cy);
    if (terrain[i] === T.GRASS && feat[i] === 0 && !atGate(x, y) && d > 5 + ruins * 1.6 && d < 9 + ruins * 2.2) { feat[i] = FEAT.RUINS; ruins++; }
  }
  /* 自然の名所：歩いて着ける草地に 3 つ */
  const walk = new Uint8Array(n), wq = [cy * w + cx]; walk[wq[0]] = 1; for (let k = 0; k < wq.length; k++) { const x = wq[k] % w, y = (wq[k] / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || walk[j] || terrain[j] === T.WATER || terrain[j] === T.MOUNTAIN) continue; walk[j] = 1; wq.push(j); } }
  const wonders = layWonders({ w, h, cx, cy }, land, mulberry((seed ^ 0x3a11d) >>> 0), (x, y) => { const i = y * w + x; return walk[i] && terrain[i] === T.GRASS && (feat[i] === 0 || feat[i] === FEAT.FERTILE) && x !== cx && y !== cy && !gates.some((g) => [[g.x, g.y], ...(g.alts || [])].some(([a, b]) => Math.hypot(a - x, b - y) < 3.6)); });
  for (const q of wonders) feat[q.y * w + q.x] = FEAT.WONDER;
  return { w, h, terrain, feat, hgt, cx, cy, gates, wonders };
}

// ---------- 効果（fx）の合成 ----------
const ADD_KEYS = ['happy', 'defAdd', 'terr', 'pollAdd', 'tax'];
function emptyFx() {
  return { rule: {}, mult: {}, res: {}, happy: 0, housing: 1, defense: 1, defAdd: 0, growth: 1, cost: 1, tech: 1, terr: 0, poll: 1, pollAdd: 0, power: 1, adj: 1, all: 1, wonder: 1, guard: 1, tax: 0, techOff: {} };
}
function addFx(a, f) {
  if (!f) return;
  for (const k in f) {
    if (k === 'rule') Object.assign(a.rule, f.rule);
    else if (k === 'mult' || k === 'res' || k === 'techOff') for (const j in f[k]) a[k][j] = (a[k][j] || 1) * f[k][j];
    else if (ADD_KEYS.includes(k)) a[k] += f[k];
    else a[k] *= f[k];
  }
}
const pct = (m) => (m >= 1 ? '+' : '') + Math.round((m - 1) * 100) + '%';
/** 効果をアイコン付きの短い表記にする */
export function fxChips(f) {
  const out = [];
  if (!f) return out;
  for (const k in f.mult || {}) {
    const ic = k.startsWith('cat:') ? CATS[k.slice(4)].icon : B[k].icon;
    out.push(ic + pct(f.mult[k]));
  }
  for (const k in f.rule || {}) out.push(RULES[k]);
  for (const k in f.res || {}) out.push(RES[k].icon + pct(f.res[k]));
  if (f.all) out.push('📦' + pct(f.all));
  if (f.happy) out.push('😊' + (f.happy > 0 ? '+' : '') + f.happy);
  if (f.housing) out.push('🏠' + pct(f.housing));
  if (f.defense) out.push('🛡️' + pct(f.defense));
  if (f.defAdd) out.push('🛡️+' + f.defAdd);
  if (f.growth) out.push('👶' + pct(f.growth));
  if (f.cost) out.push('🔨' + pct(f.cost));
  if (f.tech) out.push('🔬' + pct(f.tech));
  for (const k in f.techOff || {}) out.push(TECHS[k].icon + '💡' + pct(f.techOff[k]));
  if (f.wonder) out.push('🏆' + pct(f.wonder));
  if (f.terr) out.push('🚩+' + f.terr);
  if (f.poll) out.push('☁️' + pct(f.poll));
  if (f.pollAdd) out.push('☁️+' + f.pollAdd);
  if (f.power) out.push('⚡' + pct(f.power));
  if (f.adj) out.push('📐' + pct(f.adj));
  if (f.guard) out.push('💀' + pct(f.guard));
  if (f.tax) out.push('👥→💰');
  return out;
}
export function costChips(cost) {
  return Object.keys(cost).map((k) => ({ k, icon: RES[k].icon, n: cost[k] }));
}

/**
 * 鉱脈の種類を決め、鉄の山を 2 か所、はじめの領土のすぐ外（最初の開拓地ひとつで届くところ）に必ず置く。
 * o.b があれば（古いセーブ）、建物のあるマスは山に変えない
 */
export function layVeins(o, seed) {
  const { w, h, terrain, feat, hgt, cx, cy } = o, r = mulberry((seed ^ 0x5eed17) >>> 0), n = w * h, D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const dist = (x, y) => Math.hypot(x - cx, y - cy), inMap = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1, sites = (o.gates || []).flatMap((g) => [[g.x, g.y], ...(g.alts || [])]), clearOf = (x, y, d) => sites.every(([a, b]) => Math.hypot(a - x, b - y) > d);
  /* 山地ごとに同じ鉱脈がかたまるよう、5 マス四方の区画で種類を決める */
  const kinds = [FEAT.ORE, FEAT.GOLD, FEAT.CRYSTAL, FEAT.COAL], plot = new Map(), kindAt = (x, y) => { const k = Math.floor(x / 5) + ',' + Math.floor(y / 5); if (!plot.has(k)) { const v = r(); plot.set(k, dist(x, y) > 14 && v < 0.2 ? FEAT.IRON : kinds[Math.floor(r() * 4)]); } return plot.get(k); };
  for (let i = 0; i < n; i++) if (feat[i] === FEAT.ORE && terrain[i] === T.MOUNTAIN) feat[i] = kindAt(i % w, (i / w) | 0);
  const flood = () => { const seen = new Uint8Array(n), q = [cy * w + cx]; seen[q[0]] = 1; for (let k = 0; k < q.length; k++) { const x = q[k] % w, y = (q[k] / w) | 0; for (const [dx, dy] of D8.slice(0, 4)) { const nx = x + dx, ny = y + dy, j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || terrain[j] === T.WATER || terrain[j] === T.MOUNTAIN) continue; seen[j] = 1; q.push(j); } } return seen; };
  const land = (x, y) => inMap(x, y) && (terrain[y * w + x] === T.GRASS || terrain[y * w + x] === T.FOREST) && feat[y * w + x] !== FEAT.RUINS && feat[y * w + x] !== FEAT.WONDER;
  /* 開拓地を、はじめに建てられる範囲のどこかに置けば、鉱脈のとなりの空き地が領土に入るか */
  const inReach = (x, y, ok) => D8.some(([dx, dy]) => { const ax = x + dx, ay = y + dy; if (!land(ax, ay) || !ok[ay * w + ax] || !clearOf(ax, ay, 2.01)) return false; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const px = ax + a, py = ay + b; if (Math.hypot(a, b) <= 4 && land(px, py) && ok[py * w + px] && dist(px, py) <= TERR_R + CLAIM_REACH && clearOf(px, py, 2.01)) return true; } return false; });
  const got = []; let ok = flood();
  for (const far of [9, 6, 3]) {
    if (got.length >= 2) break; const c = [];
    for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0, d = dist(x, y); if (d < 7.6 || d > 10 || !inMap(x, y) || x === cx || y === cy || !clearOf(x, y, 3.2) || (o.b && o.b[i])) continue; if (terrain[i] !== T.MOUNTAIN && !land(x, y)) continue; c.push([r() + (terrain[i] === T.MOUNTAIN ? 1.2 : 0) - (feat[i] === FEAT.FERTILE ? 0.6 : 0) - Math.max(0, d - 9) * 0.5, x, y]); }
    for (const [, x, y] of c.sort((a, b) => b[0] - a[0])) {
      if (got.length >= 2) break; if (got.some(([a, b]) => Math.hypot(a - x, b - y) < far)) continue;
      const undo = [], put = (px, py, f) => { const j = py * w + px; undo.push([j, terrain[j], feat[j], hgt ? hgt[j] : 0]); terrain[j] = T.MOUNTAIN; if (hgt) hgt[j] = 1.1; feat[j] = f; };
      put(x, y, FEAT.IRON); let more = 2;
      for (const [dx, dy] of D8.slice(0, 4).sort(() => r() - 0.5)) { const px = x + dx, py = y + dy; if (more <= 0) break; if (dist(px, py) < 7.6 || !inMap(px, py) || px === cx || py === cy || !clearOf(px, py, 3.2) || (o.b && o.b[py * w + px])) continue; if (terrain[py * w + px] === T.MOUNTAIN || land(px, py)) { put(px, py, more === 2 ? FEAT.IRON : terrain[py * w + px] === T.MOUNTAIN ? feat[py * w + px] : 0); more--; } }
      const now = flood(), open = (o.gates || []).every((g) => !ok[g.y * w + g.x] || now[g.y * w + g.x]) && sites.every(([a, b]) => !ok[b * w + a] || now[b * w + a]);
      if (open && inReach(x, y, now)) { got.push([x, y]); ok = now; } else for (const [j, t, f, q] of undo.reverse()) { terrain[j] = t; feat[j] = f; if (hgt) hgt[j] = q; }
    }
  }
  /* 兵の技に要る鉱脈は、どの地図でも1か所は開拓地で届くところ（15マス以内）に置く */
  const bare = (i) => D8.some(([dx, dy]) => land(i % w + dx, ((i / w) | 0) + dy));
  for (const k of [FEAT.COAL, FEAT.GOLD, FEAT.CRYSTAL]) {
    const c = []; let has = false;
    for (let i = 0; i < n && !has; i++) { if (terrain[i] !== T.MOUNTAIN) continue; const d = dist(i % w, (i / w) | 0); if (d > 15 || d < 7.6 || !bare(i)) continue; if (feat[i] === k) has = true; else if (feat[i] === FEAT.ORE || feat[i] === 0) c.push(i); }
    if (has || !c.length) continue; feat[c[Math.floor(r() * c.length)]] = k;
  }
  return got;
}

// ---------- ゲーム開始 ----------
export function newGame(opt = {}) {
  const seed = opt.seed ?? Math.floor(rnd() * 1e9);
  const land = LANDS[opt.land] ? opt.land : 'plain', m = genMap(seed, land);
  const leader = LEADERS[opt.leader] ? opt.leader : 'chief';
  let nw = 0, nm = 0; for (let i = 0; i < m.terrain.length; i++) { const d = Math.hypot((i % m.w) - m.cx, ((i / m.w) | 0) - m.cy); if (d > 11) continue; if (m.terrain[i] === T.WATER) nw++; else if (m.terrain[i] === T.MOUNTAIN) nm++; }
  const s = {
    focus: nw >= nm ? 'water' : 'mountain',
    v: SAVE_V, seed, land, wonders: m.wonders, diff: opt.diff ?? 1, leader,
    w: m.w, h: m.h, terrain: m.terrain, feat: m.feat, hgt: m.hgt, cx: m.cx, cy: m.cy, gates: m.gates,
    b: new Array(m.w * m.h).fill(null), mapVer: 0,
    res: { food: 30, wood: 40, stone: 10, gold: 0, know: 20 },
    rate: { food: 0, wood: 0, stone: 0, gold: 0, know: 0 },
    pop: 4, growth: 0, era: 0, arms: 1, techs: {}, perks: [], year: ERAS[0].year, tick: 0,
    mods: [], nextEvent: 70, crises: [{ i: 0, at: CRISES[0].delay }], crisesWon: 0, crisesLost: 0,
    pend: [], log: [], seq: 0, over: null, peak: 4, ruins: 0, quest: null, questAt: 25, questsDone: 0,
  };
  for (const k in LEADERS[leader].start) s.res[k] += LEADERS[leader].start[k];
  s.b[s.cy * s.w + s.cx] = { id: 'center' };
  /* 集落は 2×2 マス：(cx,cy) が右下。残りの3マスは草地にして埋める */
  for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1]]) { const j = (s.cy + dy) * s.w + s.cx + dx; s.terrain[j] = T.GRASS; s.feat[j] = FEAT.NONE; if (s.hgt) s.hgt[j] = s.hgt[s.cy * s.w + s.cx]; s.b[j] = { id: 'plaza' }; }
  if (LEADERS[leader].perk) s.pend.push({ type: 'perk', opts: rollPerks(s) });
  recalc(s);
  return s;
}

export function log(s, icon, msg, kind = '') {
  s.log.push({ n: ++s.seq, t: s.tick, icon, msg, kind });
  if (s.log.length > 40) s.log.shift();
}

// ---------- 領土・隣接 ----------
/** 集落の領土の半径。時代が進んでも広がらない：広げる手段は開拓地だけ（広げるほど実入りは増えるが、守る場所も増える） */
export const TERR_R = 6;
/** 外の土地の実り：肥えた土地の畑・採集場と、鉱脈のとなりの石切り場は産出 +20% */
export const FRONTIER = 0.2;
export const terrR = () => TERR_R;
/** 開拓地が広げている領土の円 [x, y, r] */
/** 開拓地は、領土の縁からこのマス数だけ外まで建てられる（領土の円どうしは必ず重なるので、飛び地にはならない） */
export const CLAIM_REACH = 2;
export function claimsOf(s) {
  /* 集落の領土から、開拓地を順につないでいく。途中の開拓地を失うと、その先は領土でなくなる */
  const all = [], out = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && B[b.id].claim) all.push([i % s.w, (i / s.w) | 0, B[b.id].claim]); }
  const inside = (x, y) => nearTerr(s, x, y, out);
  for (let grew = true; grew;) { grew = false; for (let k = all.length - 1; k >= 0; k--) if (inside(all[k][0], all[k][1])) { out.push(all[k]); all.splice(k, 1); grew = true; } }
  return out;
}
/** 開拓地の数の上限（時代+1）。多く建てるほど、守る場所が増える */
export const outpostCap = (s) => 1 + s.era;
export function inTerr(s, x, y) {
  for (const g of s.gates || []) if (Math.hypot(g.x - x, g.y - y) <= 2.01) return false;   /* 敵の砦のまわりは、領土にならない */
  if (Math.hypot(x - s.cx, y - s.cy) <= terrR(s) + 0.01) return true;
  for (const c of s.claims || []) if (Math.hypot(x - c[0], y - c[1]) <= c[2] + 0.01) return true;
  return false;
}
/** 開拓地を建てられる範囲：領土と、その縁から CLAIM_REACH マス外まで */
export function nearTerr(s, x, y, claims = s.claims || []) {
  return Math.hypot(x - s.cx, y - s.cy) <= TERR_R + CLAIM_REACH + 0.01 || claims.some((c) => Math.hypot(x - c[0], y - c[1]) <= c[2] + CLAIM_REACH + 0.01);
}
function eachAdj(s, x, y, fn) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
    fn(ny * s.w + nx);
  }
}
/** 立地の評価: ok=隣接条件を満たす, m=隣接倍率 */
// ---------- 立地：周囲2マスの施設が、住居の収容力や生産に影響する ----------
export const AURA_R = 2;
const NOISY = { quarry: 1 };
/** +1: 住みやすくする施設（文化・市場・井戸など） / -1: 煙や騒音を出す施設 */
export const auraOf = (def) => (def.pollution > 0 || NOISY[def.id] ? -1 : def.happy > 0 || def.id === 'market' || def.id === 'well' ? 1 : 0);
const isHome = (def) => !!def.housing && !def.fixed;
/** 家の建設現場。住む人が自分たちで建てるので、働き手を取らず、人手不足でも遅れない */
const homeSite = (b) => b.id === 'site' && !!B[b.of] && isHome(B[b.of]);
/** 風：地図ごとに向きが決まっている。煙は風下へ WIND_LEN マス流れ、森（木が残るマス）と山で止まる */
export const WIND_LEN = 5;
const WINDS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const windOf = (s) => (s.wind ||= WINDS[(s.terrain[5] + s.terrain[77] * 2 + s.terrain[s.terrain.length - 9] * 3 + s.cx + s.cy) & 3]);
const windStop = (s, i) => s.terrain[i] === T.MOUNTAIN || (s.terrain[i] === T.FOREST && !s.b[i]);
/** 煙を出す (px,py) から見て、風下で煙をかぶるマス（AURA_R の外側ぶん） */
export function windTiles(s, px, py) {
  const [wx, wy] = windOf(s), out = [];
  for (const lat of [-1, 0, 1]) for (let k = 1; k <= WIND_LEN; k++) {
    const x = px + wx * k - wy * lat, y = py + wy * k + wx * lat;
    if (x < 0 || y < 0 || x >= s.w || y >= s.h || windStop(s, y * s.w + x)) break;
    if (k > AURA_R) out.push([x, y]);
  }
  return out;
}
/** (x,y) に風上から流れてくる煙の元の数。さえぎるのは、(x,y) と同じ列の風上にある森・山（windTiles と同じ決まり） */
function windSmoke(s, x, y) {
  const [wx, wy] = windOf(s);
  let n = 0;
  for (let k = 1; k <= WIND_LEN; k++) {
    const ux = x - wx * k, uy = y - wy * k;   /* 風上へさかのぼる */
    if (ux < 0 || uy < 0 || ux >= s.w || uy >= s.h) break;
    if (k > AURA_R) for (const lat of [-1, 0, 1]) { const sx = ux + wy * lat, sy = uy - wx * lat; if (sx < 0 || sy < 0 || sx >= s.w || sy >= s.h) continue; const nb = s.b[sy * s.w + sx]; if (nb && B[nb.id].pollution > 0 && nb.ok !== false && !nb.flood && !nb.out) n++; }   /* 止まっている工場は煙を出さない */
    if (windStop(s, uy * s.w + ux)) break;
  }
  return n;
}
/** (x,y) の周囲にある施設の内訳 */
function around(s, x, y) {
  const good = new Set();
  let bad = 0, smoke = 0, wonder = 0;
  for (let dy = -AURA_R; dy <= AURA_R; dy++) for (let dx = -AURA_R; dx <= AURA_R; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || (!dx && !dy)) continue;
    const nb = s.b[ny * s.w + nx];
    if (!nb) continue;
    const d = B[nb.id], a = auraOf(d);
    if (a > 0) good.add(nb.id); else if (a < 0) bad++;
    if (d.pollution > 0) smoke++;
    if (d.cat === 'wonder') wonder++;
  }
  { const ws = windSmoke(s, x, y); smoke += ws; bad += ws; }
  return { good: good.size, bad, smoke, wonder };
}
/** まわりの施設の内訳（建てる前の案内用） */
export const auraAt = (s, def, x, y) => around(s, x, y);
/** 立地による倍率（住居は収容力、それ以外は産出） */
function auraMult(s, def, x, y) {
  const a = around(s, x, y);
  if (isHome(def)) {
    // 水辺・森の隣は住み心地がよい
    let water = 0, forest = 0;
    eachAdj(s, x, y, (i) => { if (s.b[i]) return; if (s.terrain[i] === T.WATER) water = 1; else if (s.terrain[i] === T.FOREST) forest = 1; });
    return clamp(1 + 0.15 * Math.min(4, a.good) - 0.2 * Math.min(3, a.bad) + 0.1 * (water + forest), 0.4, 1.8);
  }
  let m = 0;
  if (def.cat === 'food' && def.workers) m -= 0.15 * Math.min(3, a.smoke);   // 煙のそばの畑や漁場は減産
  if (def.prod && def.cat !== 'wonder' && a.wonder) m += 0.1;                 // 名所のそばは活気づく
  return 1 + m;
}
/** id を (x,y) に置いたとき、効率が変わる周囲の建物 [{x,y,d}]（d: 変化量） */
export function auraPreview(s, id, x, y) {
  const out = [], i0 = y * s.w + x, old = s.b[i0];
  if (!auraOf(B[id]) && B[id].cat !== 'wonder') return out;
  const cand = [];
  for (let dy = -AURA_R; dy <= AURA_R; dy++) for (let dx = -AURA_R; dx <= AURA_R; dx++) cand.push([x + dx, y + dy]);
  if (B[id].pollution > 0) cand.push(...windTiles(s, x, y));
  for (const [nx, ny] of cand) {
    if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || (nx === x && ny === y)) continue;
    const nb = s.b[ny * s.w + nx];
    if (!nb) continue;
    const before = auraMult(s, B[nb.id], nx, ny);
    s.b[i0] = { id };
    const after = auraMult(s, B[nb.id], nx, ny);
    s.b[i0] = old;
    if (Math.abs(after - before) > 0.001) out.push({ x: nx, y: ny, d: after - before });
  }
  return out;
}
// ---------- 道：荷が届く建物 ----------
/* 道は開拓地どうしを自動で結ぶ（js/roads.js）。集落のまわりか、道のそばの建物には荷が早く届き、産出・収容が増える */
export const ROAD_HUB = (def) => def.id === 'market' || !!def.store;
/** 道の効き目：集落や中継点から道で近いほど大きい（6 マスまで +20%、20 マスより先は +5%） */
export const ROAD_NEAR = 6, ROAD_FAR = 20;
/** 大恐慌：集落そのものから道でこれより遠い（か、道がない）商いの建物が止まる。市場や貯蔵庫の中継は効かない */
export const PANIC_FAR = 10;
export const panicHit = (s, x, y) => { const rd = roadDist(s, x, y, true); return rd < 0 || rd > PANIC_FAR; };
export const roadBonus = (d) => 0.05 + 0.15 * Math.max(0, Math.min(1, 1 - (d - ROAD_NEAR) / (ROAD_FAR - ROAD_NEAR)));
const HUBS = new WeakMap();
/** 道のそばの市場・倉庫は荷の中継点：道のマスごとに、集落か中継点までの近いほうの歩数 */
function roadMap(s) {
  const net = network(s), d = Uint16Array.from(net.step), q = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || !ROAD_HUB(B[b.id])) continue; const j = roadBy(s, net.step, i % s.w, (i / s.w) | 0); if (j >= 0 && d[j] > 2) { d[j] = 2; q.push(j); } }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % s.w, y = (i / s.w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * s.w + nx; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } }
  HUBS.set(s, d);
  return d;
}
/** (x,y) から荷が届く範囲で、集落にいちばん近い道のマス（なければ -1） */
function roadBy(s, step, x, y) {
  let best = -1; const R = ROAD.reach;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const nx = x + dx, ny = y + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || Math.hypot(dx, dy) > R + 0.01 || step[j] < 2) continue; if (best < 0 || step[j] < step[best]) best = j; }
  return best;
}
/** (x,y) から集落（か中継点）まで、道で何マスか（荷が届かなければ -1）。集落のまわりは道がなくても届く */
export function roadDist(s, x, y, raw = false) {
  const c = Math.hypot(x + 0.5 - s.cx, y + 0.5 - s.cy);
  if (c <= ROAD.home) return Math.round(c);
  const d = raw ? roads(s).step : HUBS.get(s) || roadMap(s), j = roadBy(s, d, x, y);
  return j < 0 ? -1 : d[j] - 1;
}
export const roadLinked = (s, x, y) => roadDist(s, x, y, true) >= 0;
const usesRoad = (def) => !def.bridge && !def.wall && !def.tw && !def.fixed && (def.prod || def.housing || def.store);
export const heroOf = (s) => (s.units || []).find((u) => u.type === 'hero' && !u.down);
export const season = (s) => Math.floor(s.tick / SEASON_TICKS) % 4;
const nearB = (s, x, y, id, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.b[ny * s.w + nx]?.id === id && Math.hypot(dx, dy) <= r + 0.3) return true; } return false; };
/** 街区：同じ働きの建物が 3 軒以上つながると街になり、産出が上がる（3 軒 +15%、5 軒 +30%） */
export const DISTRICT = { know: { icon: '🎓', name: '学術街', color: '#6fa8ff' }, gold: { icon: '🏪', name: '市場通り', color: '#ffc94a' }, craft: { icon: '🏭', name: '工業区', color: '#c98a5a' } };
export const DISTRICT_AT = [[5, 0.2], [3, 0.1]];
export const districtKey = (def) => (!def || def.fixed || def.cat === 'wonder' || !def.prod || !def.workers ? null : def.cat === 'material' || def.pollution > 0 ? 'craft' : def.prod.know ? 'know' : def.prod.gold ? 'gold' : null);   /* 働き手のいる建物だけ。煙を出す建物は金を生んでも工業区 */
/** (x,y) に def があるとしたときの街区 { k, n, add }（街でなければ null） */
export function districtOf(s, def, x, y) {
  const k = districtKey(def);
  if (!k) return null;
  const seen = new Set([y * s.w + x]), q = [y * s.w + x];
  for (let h = 0; h < q.length && seen.size < 8; h++) {
    const i = q[h], cx = i % s.w, cy = (i / s.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, j = ny * s.w + nx;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || seen.has(j) || !s.b[j] || districtKey(B[s.b[j].id]) !== k || s.b[j].ok === false || s.b[j].flood || s.b[j].out) continue;   /* 止まっている建物は街に数えない */
      seen.add(j); q.push(j);
    }
  }
  const tier = DISTRICT_AT.find(([n]) => seen.size >= n);
  return tier ? { k, n: seen.size, add: tier[1] } : null;
}
/** 人の集まる場所：焚き火・神殿・公園などは、2 マス以内の家 1 軒ごとに効き目 +10%（5 軒まで） */
export const AUDIENCE = { r: 2, per: 0.1, max: 5 };
export function audience(s, x, y) {
  let n = 0;
  for (let dy = -AUDIENCE.r; dy <= AUDIENCE.r; dy++) for (let dx = -AUDIENCE.r; dx <= AUDIENCE.r; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && isHome(B[b.id])) n++; }
  n = Math.min(AUDIENCE.max, n);
  return { n, mult: 1 + n * AUDIENCE.per };
}
/** 水路沿いの家：水の流れる水路のとなりの家は、住める人数 +15% */
export const CANAL_HOME = 0.15;
export const CANAL_CRAFT = 0.15;
/** 日陰：背の高い建物の北側（画面の奥）は日が当たらない。畑・採集場・公園・低い家は効き目が落ちる */
export const SHADE = { cut: 0.12, tall: { apartment: 1, factory: 1, coalplant: 1, fusion: 1, depot: 1, spacecenter: 1, tower: 2, castle: 2, cathedral: 2, pyramid: 2 }, low: { farm: 1, gatherer: 1, park: 1, tent: 1, hut: 1, stonehouse: 1 } };
/** (x,y) が日陰か：南（y+1、高い建物なら y+2 も）に背の高い建物がある */
export function shadedAt(s, x, y) {
  for (let d = 1; d <= 2; d++) { const ny = y + d; if (ny >= s.h) break; const b = s.b[ny * s.w + x]; if (b && !b.site && (SHADE.tall[b.id] || 0) >= d) return true; }
  return false;
}
/** 背の高い建物 id を (x,y) に置いたとき、日陰に入る畑・家などの数 */
export function shadeHits(s, id, x, y) {
  let n = 0; for (let d = 1; d <= (SHADE.tall[id] || 0); d++) { const ny = y - d; if (ny < 0) break; const b = s.b[ny * s.w + x]; if (b && SHADE.low[b.id]) n++; }
  return n;
}
/** 眺め：家からまっすぐ（縦横4マス以内）に水辺か山が見えると住みやすい。あいだに背の高い建物があると見えない */
export const VIEW = { r: 4, home: 0.08 };
export function viewOf(s, x, y) {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let d = 1; d <= VIEW.r; d++) {
    const nx = x + dx * d, ny = y + dy * d; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) break; const i = ny * s.w + nx, b = s.b[i];
    if (b) { if (SHADE.tall[b.id] || SHADE.tall[b.of]) break; continue; }
    if (s.terrain[i] === T.WATER) return 'water'; if (s.terrain[i] === T.MOUNTAIN) return 'mount';
  }
  return null;
}
/** 置く前に地面へ示すマス：眺めの見通し（緑）、日陰に入る畑・家（赤）、眺めを失う家（赤）。[{x,y,d}] */
export function siteTiles(s, id, x, y) {
  const out = [], def = B[id]; if (!def) return out;
  if (isHome(def)) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const line = []; let hit = false;
    for (let d = 1; d <= VIEW.r; d++) { const nx = x + dx * d, ny = y + dy * d; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) break; const i = ny * s.w + nx, b = s.b[i]; if (b) { if (SHADE.tall[b.id] || SHADE.tall[b.of]) break; line.push({ x: nx, y: ny, d: 0.01 }); continue; } line.push({ x: nx, y: ny, d: 0.01 }); if (s.terrain[i] === T.WATER || s.terrain[i] === T.MOUNTAIN) { hit = true; break; } }
    if (hit) { out.push(...line); break; } }
  /* 直送の相手（緑）、橋（緑）、境内をさわがしくするとなり（赤） */
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (!b) continue;
    if (SUPPLY.to[id]?.includes(b.id) || SUPPLY.to[b.id]?.includes(id)) out.push({ x: nx, y: ny, d: 0.01 });
    else if (b.id === 'bridge' && (districtKey(def) === 'gold' || def.tw)) out.push({ x: nx, y: ny, d: 0.01 }); }
  { const k0 = districtKey(def), loud = k0 === 'gold' || k0 === 'craft';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (!b || b.id === 'site') continue; const k = districtKey(B[b.id]);
      if ((wantsCalm(def) && (k === 'gold' || k === 'craft')) || (loud && b.calm === 'calm')) out.push({ x: nx, y: ny, d: -0.01 }); } }
  const tall = SHADE.tall[id] || 0;
  for (let d = 1; d <= tall; d++) { const ny = y - d; if (ny < 0) break; const b = s.b[ny * s.w + x]; if (b && SHADE.low[b.id]) out.push({ x, y: ny, d: -0.01 }); }
  if (tall) { const i0 = y * s.w + x, keep = s.b[i0];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let d = 1; d <= VIEW.r; d++) { const nx = x + dx * d, ny = y + dy * d; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) break; const b = s.b[ny * s.w + nx]; if (b && b.view) { s.b[i0] = { id }; if (!viewOf(s, nx, ny)) out.push({ x: nx, y: ny, d: -0.01 }); s.b[i0] = keep; } } }
  return out;
}
/** 背の高い建物 id を (x,y) に置くと、眺めを失う家の数 */
export function viewHits(s, id, x, y) {
  if (!SHADE.tall[id]) return 0; const i0 = y * s.w + x, keep = s.b[i0]; let n = 0;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let d = 1; d <= VIEW.r; d++) {
    const nx = x + dx * d, ny = y + dy * d; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) break; const b = s.b[ny * s.w + nx];
    if (b && b.view) { s.b[i0] = { id }; if (!viewOf(s, nx, ny)) n++; s.b[i0] = keep; }
  }
  return n;
}
/** 境内の余白：学びと祈りの建物は、まわり8マスに商い・工業が無く、緑（空き地・森・公園）が3つ以上あると静かで +10% */
export const CALM = { bonus: 0.1, green: 3 };
export const wantsCalm = (def) => !!def && !def.fixed && def.cat !== 'wonder' && districtKey(def) === 'know';
/** 'calm'（静か）/ 'noisy'（となりに商い・工業）/ null（緑が足りない） */
export function calmOf(s, def, x, y) {
  if (!wantsCalm(def)) return null; let green = 0, noisy = false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const i = ny * s.w + nx, b = s.b[i];
    if (!b) { if (s.terrain[i] === T.GRASS || s.terrain[i] === T.FOREST) green++; continue; }
    const d = B[b.id === 'site' ? b.of : b.id], k = districtKey(d); if (k === 'gold' || k === 'craft') noisy = true; else if (b.id === 'park') green++; }
  return noisy ? 'noisy' : green >= CALM.green ? 'calm' : null;
}
/** 直送：使い手のとなり（4方向）に原料の建物があると、1つにつき +6%（2つまで）。同じ種類を固める「街」とは両立しにくい */
export const SUPPLY = { per: 0.06, max: 2, to: { market: ['farm', 'fisher', 'hunter', 'gatherer', 'port'], factory: ['quarry', 'woodcutter'] } };
/** (x,y) に id を置いたとき、となりにある原料の建物の数（0〜max） */
export function supplyOf(s, id, x, y) {
  const from = SUPPLY.to[id]; if (!from) return 0; let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && from.includes(b.id)) n++; }
  return Math.min(SUPPLY.max, n);
}
/** 原料の建物 id を (x,y) に置くと、直送が増える使い手の数 */
export function supplyTo(s, id, x, y) {
  let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && SUPPLY.to[b.id]?.includes(id) && supplyOf(s, b.id, nx, ny) < SUPPLY.max) n++; }
  return n;
}
/** 橋のたもと：橋のとなりの陸は人の行き来が集まる。商いの建物は +12%（塔は遠くまで届く：battle.js） */
export const BRIDGEHEAD = 0.12;
export function bridgeAt(s, x, y) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.b[ny * s.w + nx]?.id === 'bridge') return true; } return false; }
/** 道ばた：道から 1 マス以内の店・広場は、行き交う人で賑わう */
export const STREET = { busy: 0.15 };
export const streetKind = (def) => (!def || def.fixed || def.cat === 'wonder' || isHome(def) || districtKey(def) === 'know' ? null : districtKey(def) === 'gold' || (def.happy > 0 && !def.housing) ? 'busy' : null);
/** (x,y) に def を置いたときの道ばたの効き目 { kind:'busy', at:[x,y] } か null */
export function streetOf(s, def, x, y) {
  const k = streetKind(def); if (!k) return null;
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && isRoad(s, ny * s.w + nx)) return { kind: k, at: [nx, ny] }; }
  return null;
}

/** 水路の水を使い、下流を濁らせる建物：工業の建物（木を切るだけの伐採所は除く） */
export const usesCanal = (def) => !!def && def.id !== 'woodcutter' && districtKey(def) === 'craft';
/** 獲物の取り合い：狩猟小屋・漁場は、2 マス以内に同じ建物があるほど獲れる量が減る（1 軒ごとに ×0.8、下限 ×0.5） */
export const CROWD = { ids: ['hunter', 'fisher'], r: 2, per: 0.8, min: 0.5 };
export function crowdOf(s, def, x, y) {
  if (!CROWD.ids.includes(def.id)) return { n: 0, mult: 1 };
  let n = 0;
  for (let dy = -CROWD.r; dy <= CROWD.r; dy++) for (let dx = -CROWD.r; dx <= CROWD.r; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && (b.id === def.id || (b.id === 'site' && b.of === def.id))) n++; }
  return { n, mult: Math.max(CROWD.min, CROWD.per ** n) };
}
export function siteInfo(s, def, x, y) {
  let need = 0, bonus = 0, vein = 0, iron = 0, dig = null, nF = 0, nM = 0, nW = 0, nB = 0, nC = 0, nCw = 0;
  eachAdj(s, x, y, (i) => {
    const t = s.terrain[i], nb = s.b[i];
    if (t === T.FOREST && !nb) nF++; else if (t === T.MOUNTAIN) nM++; else if (t === T.WATER && !nb) nW++;
    if (nb && !B[nb.id].bridge && !B[nb.id].wall && !B[nb.id].canal) nB++;
    if (nb && nb.wet) { nCw++; if (!nb.dirty) { nW++; nC++; if (def.adj && def.adj.t === T.WATER) bonus++; } }   /* 濁った水は、畑にも家にも効かない */   /* 水の流れる水路は水辺と同じ（水辺の都にも効く） */
    if (def.need != null && t === def.need) need++;
    if (def.adj) {
      const a = def.adj;
      if (a.t != null ? t === a.t && !nb : nb && (a.b ? nb.id === a.b : B[nb.id].cat === a.cat)) bonus++;
    }
    { const v = VEIN[s.feat[i]]; if (v && v.for.includes(def.id)) { vein = vein === FEAT.IRON ? vein : s.feat[i]; if (def.id === 'quarry') { if (s.feat[i] === FEAT.IRON) iron = 1; if (v.dig) dig = v.dig; } } }
  });
  let m = 1;
  if (def.adj) m += Math.min(def.adj.max, def.adj.per * bonus) * (s.fx ? s.fx.adj : 1);
  if (vein) m += FRONTIER;   /* 鉱脈のとなり（いくつ接していても 1 回だけ） */
  if ((def.id === 'farm' || def.id === 'gatherer') && s.feat[y * s.w + x] === FEAT.FERTILE) m += FRONTIER;   /* 肥えた土地の畑・採集場 */
  m = isHome(def) ? auraMult(s, def, x, y) : Math.max(0.2, m + auraMult(s, def, x, y) - 1);
  if (nC && isHome(def)) m *= 1 + CANAL_HOME;   /* 水の流れる水路に面した家は、住める人数が増える */
  if (nCw && usesCanal(def)) m *= 1 + CANAL_CRAFT;   /* 工業は水路の水を使える（そのかわり下流を濁らせる） */
  const shade = !!SHADE.low[def.id] && shadedAt(s, x, y);
  if (shade) m *= 1 - SHADE.cut;
  const view = isHome(def) && !def.fixed ? viewOf(s, x, y) : null;
  if (view) m *= 1 + VIEW.home;
  const head = districtKey(def) === 'gold' && bridgeAt(s, x, y);
  if (head) m *= 1 + BRIDGEHEAD;
  const calm = calmOf(s, def, x, y);
  if (calm === 'calm') m *= 1 + CALM.bonus;
  const supply = supplyOf(s, def.id, x, y);
  if (supply) m *= 1 + SUPPLY.per * supply;
  const street = streetOf(s, def, x, y);
  if (street) m *= 1 + STREET[street.kind];
  if (def.id === 'farm' || def.id === 'gatherer') m *= SEASONS[season(s)].food;
  const rd = usesRoad(def) && roadLinked(s, x, y);
  const rdd = rd ? roadDist(s, x, y) : -1;
  const R = (s.fx && s.fx.rule) || {};
  if (rd) m *= 1 + roadBonus(rdd) * (R.caravan ? 2 : 1);   // 集落や市場・倉庫から道で近いほど効く
  /* 置き方の決まりを変える特性 */
  if (usesRoad(def)) {
    if (R.caravan && !rd) m *= 0.85;
    if (R.hermit && !rd && nF > 0) m *= 1.3;
    if (R.terrace && def.id === 'farm' && nM > 0) m *= 1.5;
    if (R.hearth && nearB(s, x, y, 'campfire', 2)) m *= 1.15;
    if (R.waterfront && def.housing && nW > 0) m *= 1.3;
    if (R.compact) m *= nB >= 4 ? 1.2 : nB === 0 ? 0.9 : 1;
  }
  const dist = districtOf(s, def, x, y);
  if (dist) m *= 1 + dist.add;
  m *= crowdOf(s, def, x, y).mult;   /* 同じ猟場・漁場を分け合う */
  const h = heroOf(s);
  const led = !!h && def.prod && Math.hypot(h.x - x - 0.5, h.y - y - 0.5) <= 1.6;
  if (led) m *= 1.1;
  return { ok: def.need == null || need > 0 || (def.id === 'quarry' && vein > 0), m, vein, iron, dig, rd, rdd, led, dist, street, shade, view, head, calm, supply };   /* 採石場は鉱脈のとなりなら山がなくても建つ */
}

/** 建ったときに見せるボーナスの一覧 [{icon, name, add}]。siteInfo の倍率のうち、上がる分だけを名前つきで返す */
export function siteBonuses(s, id, x, y) {
  const d = B[id], si = siteInfo(s, d, x, y), out = [], add = (icon, name, v) => { if (v > 0.004) out.push({ icon, name, add: v }); };
  if (d.fixed || d.claim || d.bridge || d.wall || d.canal || d.levee) return out;
  if (d.adj) {
    const a = d.adj; let n = 0;
    eachAdj(s, x, y, (i) => { const nb = s.b[i]; if (a.t != null ? (s.terrain[i] === a.t && !nb) || (a.t === T.WATER && nb && nb.wet && !nb.dirty) : nb && (a.b ? nb.id === a.b : B[nb.id].cat === a.cat)) n++; });
    const [ic, nm] = a.t === T.FOREST ? ['🌲', '森のとなり'] : a.t === T.WATER ? ['🌊', '水辺'] : a.t != null ? ['⛰️', '山のとなり'] : a.b ? [B[a.b].icon, `${B[a.b].name}のとなり`] : ['🏠', '家が近い'];
    add(ic, nm, Math.min(a.max, a.per * n) * (s.fx ? s.fx.adj : 1));
  }
  if (si.vein) add(VEIN[si.vein].icon, `${VEIN[si.vein].name}のとなり`, FRONTIER);
  if ((id === 'farm' || id === 'gatherer') && s.feat[y * s.w + x] === FEAT.FERTILE) add('🌼', '肥えた土地', FRONTIER);
  if (si.dist) add(DISTRICT[si.dist.k].icon, `${DISTRICT[si.dist.k].name}（${si.dist.n}軒）`, si.dist.add);
  if (si.street) add('🛣️', '道ばたのにぎわい', STREET[si.street.kind]);
  if (si.head) add('🌉', '橋のたもと', BRIDGEHEAD);
  if (si.supply) add('📦', '仕入れ先のとなり', SUPPLY.per * si.supply);
  if (si.view) add(si.view === 'water' ? '🌊' : '⛰️', '眺めがいい', VIEW.home);
  if (si.calm === 'calm') add('🌿', '静かな場所', CALM.bonus);
  { let c = 0, cw = 0; eachAdj(s, x, y, (i) => { const nb = s.b[i]; if (nb && nb.wet) { cw = 1; if (!nb.dirty) c = 1; } }); if (c && isHome(d)) add('💧', 'きれいな水路', CANAL_HOME); if (cw && usesCanal(d)) add('💧', '水路の水', CANAL_CRAFT); }
  add(isHome(d) ? '🏡' : '🏆', isHome(d) ? '住みよい場所' : '名所のそば', auraMult(s, d, x, y) - 1);
  if (si.rd) add('🛣️', '道が近い', roadBonus(si.rdd));
  return out.sort((a, b) => b.add - a.add);
}

/** 水路：水辺（か、水の来ている水路）にとなり合う水路に水が流れる。b.wet を付け直す */
export function canalFlow(s) {
  const q = [];
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i];
    if (!b || !B[b.id].canal) continue;
    delete b.wet;
    const x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.terrain[ny * s.w + nx] === T.WATER) { b.wet = 1; q.push(i); break; } }
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const nb = s.b[j]; if (nb && B[nb.id].canal && !nb.wet) { nb.wet = s.b[i].wet + 1; q.push(j); } }   /* wet = 水源からの段数（流れ込む順に見せる） */
  }
  /* 濁り：動いている工業の建物（工房・採石場・工場・発電所など）のとなりの水路から、下流（水源から遠い側）へ濁った水が流れる */
  const dq = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b) continue; if (B[b.id].canal) { delete b.dirty; continue; }
    if (!usesCanal(B[b.id]) || b.site || b.ok === false || b.flood || b.out) continue;
    eachAdj(s, i % s.w, (i / s.w) | 0, (j) => { const c = s.b[j]; if (c && c.wet && !c.dirty0) { c.dirty0 = 1; dq.push(j); } }); }
  for (const j of dq) { delete s.b[j].dirty0; s.b[j].dirty = 1; }
  for (let h = 0; h < dq.length; h++) { const i = dq[h], x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const nb = s.b[j]; if (nb && nb.wet > s.b[i].wet && !nb.dirty) { nb.dirty = 1; dq.push(j); } } }
}
/** (x,y) から r マス以内に水の流れる水路があるか */
export function canalNear(s, x, y, r) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const nb = s.b[ny * s.w + nx]; if (nb && nb.wet && !nb.dirty) return true; }
  return false;
}
/** 送電：電気は発電所から GRID_R マス以内に届く。発電所が集落か道のそばにあれば、道づたいに、集落のまわりと道のそば全部へ届く */
export const GRID_R = 6;
const GRID = new WeakMap();
function gridMap(s) {
  const plants = [];
  for (let i = 0; i < s.b.length; i++) if (s.b[i] && B[s.b[i].id].power > 0 && !s.b[i].flood && !s.b[i].out) plants.push(i);   /* 水に浸かった・領土の外の発電所は送れない */
  const g = { plants, line: plants.some((i) => roadLinked(s, i % s.w, (i / s.w) | 0)) };
  GRID.set(s, g);
  return g;
}
/** 電気の通っている道のマスの一覧（描画用） */
export const gridTiles = (s) => ((GRID.get(s) || gridMap(s)).line ? roads(s).tiles : []);
export function wired(s, x, y) {
  const g = GRID.get(s) || gridMap(s);
  if (!g.plants.length || (g.line && roadLinked(s, x, y))) return true;
  return g.plants.some((i) => Math.hypot((i % s.w) - x, ((i / s.w) | 0) - y) <= GRID_R);
}
// ---------- 集計 ----------
export function recalc(s) {
  const fx = emptyFx();
  addFx(fx, LEADERS[s.leader].fx);
  if (s.land) addFx(fx, landOf(s).fx);
  s.claims = claimsOf(s); for (const q of s.wonders || []) if (inTerr(s, q.x, q.y)) addFx(fx, WONDERS[q.k].fx);   /* 領土の中の、自然の名所 */
  for (const id in s.techs) addFx(fx, TECHS[id].fx);
  for (const id of s.perks) addFx(fx, PERKS[id].fx);
  if (s.gov && GOVS[s.gov]) addFx(fx, GOVS[s.gov].fx);
  const counts = {};
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i];
    if (!b) continue;
    counts[b.id] = (counts[b.id] || 0) + 1;
    if (b.of) counts[b.of] = (counts[b.of] || 0) + 1;   /* 建設中も数に入れる（1つだけの建物・上限・依頼） */
    addFx(fx, B[b.id].fx);
  }
  s.fx = fx;
  roadMap(s);
  canalFlow(s);
  gridMap(s);
  let housing = 0, jobs = 0, powerS = 0, powerD = 0;
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i];
    if (!b) continue;
    const def = B[b.id], si = siteInfo(s, def, i % s.w, (i / s.w) | 0);
    if (inTerr(s, i % s.w, (i / s.w) | 0) || (b.of && B[b.of].claim && nearTerr(s, i % s.w, (i / s.w) | 0))) delete b.out; else b.out = 1;   /* 開拓地の敷地は、領土の少し外でも止めない */
    b.ok = si.ok && !b.out && !b.flood; b.m = si.m * (1 + boostBy(b, 'out'));   /* 領土の外・水に浸かった建物は止まる */ b.rd = si.rd; b.rdd = si.rdd; b.led = si.led; if (si.dist) b.dist = si.dist; else delete b.dist; if (si.street) b.street = si.street; else delete b.street; if (si.shade) b.shade = 1; else delete b.shade; if (si.view) b.view = si.view; else delete b.view; if (si.head) b.head = 1; else delete b.head; if (si.calm) b.calm = si.calm; else delete b.calm; if (si.supply) b.supply = si.supply; else delete b.supply; if (si.vein) b.vein = si.vein; else delete b.vein; if (si.iron) b.iron = 1; else delete b.iron; if (si.dig) b.dig = si.dig; else delete b.dig;
    housing += Math.round((def.housing || 0) * (isHome(def) ? si.m : 1));
    jobs += def.workers || 0;
    if (def.power < 0) { if (wired(s, i % s.w, (i / s.w) | 0)) { delete b.nowire; powerD -= def.power; } else b.nowire = 1; }
  }
  // 労働配分: 分野ごとに 0=停止 1=通常 2=残業（人員2倍・産出1.5倍）。食料から順に人を割り当てる
  s.work ||= {};
  const need = {}, wrc = {}, out = {};
  jobs = 0;
  for (const b of s.b) if (b && B[b.id].workers && !homeSite(b)) need[B[b.id].cat] = (need[B[b.id].cat] || 0) + B[b.id].workers;
  const army = (s.units || []).filter((u) => u.type !== 'hero').length;   // 兵も働き手を1人ずつ使う
  let free = Math.max(0, s.pop - army);
  for (const c of WORK_ORDER) {
    const mode = s.work[c] ?? 1, j = (need[c] || 0) * mode;
    wrc[c] = j ? Math.min(1, free / j) : 1;
    out[c] = mode === 2 ? 1.5 : mode;
    free -= Math.min(free, j);
    jobs += j;
  }
  const wr = jobs ? Math.min(1, Math.max(0, s.pop - army) / jobs) : 1;
  const wOf = (def) => (def.workers ? wrc[def.cat] * out[def.cat] : 1);
  for (const b of s.b) {
    if (!b) continue;
    const def = B[b.id];
    if (def.power > 0 && b.ok) powerS += def.power * wOf(def) * fx.power * multOf(fx, def) * (b.cr ?? 1) * (b.vein ? 1 + FRONTIER : 1);
  }
  const pr = powerD ? Math.min(1, powerS / powerD) : 1;
  let amenity = 0, defense = 0, poll = 0, hospitals = 0;
  for (let bi = 0; bi < s.b.length; bi++) {
    const b = s.b[bi];
    if (!b) continue;
    const def = B[b.id];
    b.e0 = (b.ok ? 1 : 0) * wOf(def) * (def.power < 0 ? (b.nowire ? 0 : pr) : 1) * (b.dry ? 0.4 : 1) * (b.cold ? 0.3 : 1) * (b.panic ? 0.1 : 1);   /* 干ばつ・吹雪 */
    b.eff = b.e0 * (def.cons ? b.cr ?? 1 : 1);
    if (def.happy > 0 && !def.fixed && def.cat !== 'wonder') b.aud = audience(s, bi % s.w, (bi / s.w) | 0);   /* 家に囲まれた場所ほど人が集まる */
    amenity += (def.happy || 0) * b.eff * (b.street?.kind === 'busy' ? 1 + STREET.busy : 1) * (b.shade ? 1 - SHADE.cut : 1) * (b.aud ? b.aud.mult : 1) * (def.id === 'temple' ? fx.mult.temple || 1 : 1);
    defense += (def.defense || 0) * b.eff;
    if (def.pollution) poll += def.pollution > 0 ? def.pollution * b.eff : def.pollution;
    if (def.id === 'hospital' && b.eff > 0.5) hospitals++;
  }
  housing = Math.floor(housing * fx.housing);
  defense = Math.floor(defense * fx.defense + fx.defAdd);
  poll = Math.max(0, Math.round((poll * fx.poll + fx.pollAdd) * 10) / 10);
  const pop = Math.max(1, s.pop);
  let happy = 30 + 50 * Math.min(1.2, amenity / (pop * 0.75)) - Math.min(40, (poll / pop) * 40) + fx.happy;
  if (s.starving) happy -= 30;
  if (s.pop > housing) happy -= 15;
  for (const m of s.mods) if (m.k === 'happy') happy += m.add;
  happy = Math.round(clamp(happy, 0, 100));
  // 交通：道1マスで建物2軒ぶんをさばける。足りないと混雑して道の効果が落ちる
  let linked = 0; const roadN = roads(s).tiles.length;
  for (const b of s.b) if (b && b.rd) linked++;
  const flow = 1;   /* 混雑は廃止：道の効き目は距離で決まる（roadBonus） */
  const iron = s.b.reduce((n, b) => n + (b && b.iron && b.eff > 0.2 ? 1 : 0), 0);   /* 鉄の産地：鉄の山のとなりで動いている石切り場 */
  /* いま石切り場で掘れている鉱脈（兵の技を覚えるのに要る） */
  const mine = {}; s.b.forEach((b, i) => { if (b && b.id === 'quarry' && b.ok && b.eff > 0.2) { const got = new Set(); eachAdj(s, i % s.w, (i / s.w) | 0, (j) => { if (VEIN[s.feat[j]]) got.add(s.feat[j]); }); for (const f of got) mine[f] = (mine[f] || 0) + 1; } });
  let store = STORE_BASE[s.era], ucap = 0;
  const keep = {};
  for (const b of s.b) {
    if (!b) continue;
    const def = B[b.id];
    if (def.store) store += Math.round(def.store * b.m);
    if (UNIT_CAP[b.id]) ucap += UNIT_CAP[b.id];
    for (const r in def.keep || {}) keep[r] = (keep[r] || 0) + def.keep[r];
  }
  for (const u of s.units || []) for (const r in UNITS[u.type].keep || {}) keep[r] = (keep[r] || 0) + UNITS[u.type].keep[r];
  s.st = { iron, mine, army, free: Math.floor(s.pop) - army - jobs, flow, roadN, linked, store, ucap, keep, housing, jobs, powerS: Math.round(powerS), powerD, wr, wrc, need, pr, amenity, defense, poll, happy, hospitals, counts };
  return s.st;
}
const multOf = (fx, def) => (fx.mult[def.id] || 1) * (fx.mult['cat:' + def.cat] || 1);
function modOf(s, r) {
  let m = 1;
  for (const x of s.mods) if (x.k === r || x.k === 'all') m *= x.m;
  return m;
}
export function addMod(s, mod, dur) {
  s.mods.push({ ...mod, until: s.tick + dur });
}

/** 分野の労働モードを切り替える 0=停止 1=通常 2=残業 */
export function setWork(s, cat, mode) {
  s.work ||= {};
  s.work[cat] = mode;
  recalc(s);
}

/** 建物1つの現在の産出（表示用） */
/** 1 秒あたりの資源の出どころと使い道。{資源: {net, src: [[建物の id か 'tax'・'eat'・'keep'・'use:建物', 棟数, 量]]}} */
export function incomeOf(s) {
  const o = {}, add = (r, k, v, n = 0) => { if (Math.abs(v) < 1e-6 && !n) return; const e = (o[r] ||= { net: 0, map: {} }), q = (e.map[k] ||= [k, 0, 0]); q[1] += n; q[2] += v; e.net += v; };
  for (const b of s.b) { if (!b) continue; const d = B[b.id], out = outputOf(s, b); for (const r in out) add(r, b.id, out[r], 1); for (const r in d.cons || {}) add(r, 'use:' + b.id, -d.cons[r] * (b.eff || 0), 1); }
  if (s.fx.tax) add('gold', 'tax', s.pop * 0.004 * (s.fx.res.gold || 1));
  for (const r in s.st.keep) add(r, 'keep', -s.st.keep[r]);
  add('food', 'eat', -s.pop * 0.15);
  for (const r in o) { o[r].src = Object.values(o[r].map).sort((a, b) => b[2] - a[2]); delete o[r].map; }
  return o;
}
export function outputOf(s, b) {
  const def = B[b.id], out = {};
  if (!def.prod) return out;
  const hm = 0.85 + 0.3 * (s.st.happy / 100);   /* tick と同じ式 */
  const m = b.eff * b.m * multOf(s.fx, def) * s.fx.all * hm;
  for (const r in def.prod) out[r] = def.prod[r] * m * (s.fx.res[r] || 1) * modOf(s, r);
  for (const r in b.dig || {}) out[r] = (out[r] || 0) + b.dig[r] * m * (s.fx.res[r] || 1) * modOf(s, r);   /* 金の山のとなりの石切り場 */
  return out;
}

// ---------- コスト ----------
/** 鉄がなくて割高になっているか（鉄道ができると、よそから運べるので割高は消える） */
export const ironDear = (s, id) => IRON.need.includes(id) && !(s.st?.iron > 0) && !s.techs[IRON.free];
/** 鉄の産地があるときの、鉄の武器を持つ兵の攻撃の倍率 */
export const ironHit = (s, type) => (s.st?.iron > 0 && IRON.arms.includes(type) ? IRON.hit : 1);
export function costOf(s, id) {
  const def = B[id], out = {};
  /* def.more：同じ建物を建てるたびに高くなる（井戸：水を引くほど遠くなる） */
  const have = def.more ? s.b.reduce((n, b) => n + (b && (b.id === id || (b.id === 'site' && b.of === id)) ? 1 : 0), 0) : 0;
  const m = s.fx.cost * (def.cat === 'wonder' ? s.fx.wonder : 1) * (def.more ? Math.pow(def.more, have) : 1);
  for (const k in def.cost) out[k] = Math.max(1, Math.round(def.cost[k] * m * (k === 'stone' && ironDear(s, id) ? IRON.dear : 1)));
  return out;
}
/** 土地柄：水辺の多い土地は航海が、山の多い土地は鉄が、15% 安く研究できる（地図ごとに最短の道が変わる） */
export const FOCUS = { water: { tech: 'navigation', icon: '🌊', name: '水辺の多い土地' }, mountain: { tech: 'iron', icon: '⛰️', name: '山の多い土地' } };
export const focusOff = (s, id) => (s.focus && FOCUS[s.focus].tech === id ? 0.85 : 1);
/** 研究費。個別の割引（土地柄・体制）は合わせて 20% まで */
export const techCost = (s, id) => Math.round(TECHS[id].cost * s.fx.tech * Math.max(0.8, (s.fx.techOff[id] || 1) * focusOff(s, id)) * DIFFS[s.diff].tech);
export function canAfford(s, cost) {
  for (const k in cost) if (s.res[k] < cost[k]) return false;
  return true;
}
function pay(s, cost) { for (const k in cost) s.res[k] -= cost[k]; }

// ---------- 建設 ----------
/** その建物を動かすのに要る働き手（分野が残業なら2倍、停止なら0） */
export const workNeed = (s, id, from) => ((B[id].workers || 0) - (from ? B[from].workers || 0 : 0)) * (s.work?.[B[id].cat] ?? 1);
export const unlocked = (s, id) => !B[id].fixed && (!B[id].tech || !!s.techs[B[id].tech]);
/** why: 'terr' 'tile' 'need' 'unique' 'cost' 'lock' */
/** 家（集落を除く住居）の数の上限。時代ごとに増える。人口を増やすには、数ではなく改築で質を上げる */
/** セーブの版。ルールを変えたら上げる（古い「つづき」は出さない） */
export const SAVE_V = 6;
/**
 * 建物の数の上限。同じ建物の上限（max・時代ごとの表）と、塔・兵の小屋・壁の共有枠のうち、きついほうが効く。
 * 返り値：{ n: いまの数（建設中を含む）, cap: 上限, name: 何の枠か } / 上限がなければ null
 */
const CAP_NAME = { tw: '塔', gar: '兵の小屋', early: '戦士・弓兵の小屋', mounted: '機動の兵舎', siege: '攻城の兵舎', wall: '柵・城壁・門', gate: '門' };
export function capsOf(s, id) {
  const def = B[id], e = Math.min(s.era, 7), cnt = s.st.counts, out = [];
  const sum = (f) => { let n = 0; for (const k in cnt) if (B[k] && f(B[k], k)) n += cnt[k]; return n; };
  const grp = (key, f) => out.push({ n: sum(f), cap: CAPS[key][e], name: CAP_NAME[key] });
  if (CAPS.id[id]) out.push({ n: cnt[id] || 0, cap: Math.min(CAPS.id[id][e], def.max || 1e9), name: def.name });
  else if (def.max) out.push({ n: cnt[id] || 0, cap: def.max, name: def.name });
  if (def.tw) grp('tw', (d) => d.tw);
  if (def.gar) {
    grp('gar', (d) => d.gar);
    if (id === 'hut_warrior' || id === 'hut_archer') grp('early', (d, k) => k === 'hut_warrior' || k === 'hut_archer');
    if (def.role === 'mounted') grp('mounted', (d) => d.gar && d.role === 'mounted');
    if (def.role === 'siege') grp('siege', (d) => d.gar && d.role === 'siege');
  }
  if (def.wall) { grp('wall', (d) => d.wall); if (def.gate) grp('gate', (d) => d.gate); }
  return out;
}
/** いちばんきつい枠（残りが少ないもの） */
export function capOf(s, id) { const c = capsOf(s, id); if (!c.length) return null; return c.reduce((a, b) => (b.cap - b.n < a.cap - a.n ? b : a)); }
export const HOME_CAP = [6, 9, 13, 18, 24, 30, 38, 46];
export const homeCap = (s) => HOME_CAP[Math.min(s.era, HOME_CAP.length - 1)];
export function homeCount(s) { let n = 0; for (const b of s.b) if (b && !b.part) { const d = B[b.id === 'site' ? b.of : b.id]; if (d && d.housing && !d.fixed) n++; } return n; }
export function canPlace(s, id, x, y) {
  const def = B[id];
  if (!def || !unlocked(s, id)) return { ok: false, why: 'lock' };
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return { ok: false, why: 'tile' };
  const i = y * s.w + x, t = s.terrain[i];
  if (!inTerr(s, x, y) && !(def.claim && nearTerr(s, x, y))) return { ok: false, why: 'terr' };
  if ((s.gates || []).some((g) => Math.hypot(g.x - x, g.y - y) <= 2.01)) return { ok: false, why: 'gate' };   /* 敵の砦のまわりには建てられない */
  if (s.b[i] || (def.water ? t !== T.WATER : t === T.WATER) || t === T.MOUNTAIN || s.feat[i] === FEAT.RUINS || s.feat[i] === FEAT.WONDER) return { ok: false, why: 'tile' };
  if (def.claim && (s.st.counts[id] || 0) >= outpostCap(s)) return { ok: false, why: 'unique' };
  if (def.unique && s.st.counts[id]) return { ok: false, why: 'unique' };
  { const cp = capOf(s, id); if (cp && cp.n >= cp.cap) return { ok: false, why: 'cap', cap: cp }; }
  if (def.housing && !def.fixed && homeCount(s) >= homeCap(s)) return { ok: false, why: 'homecap' };
  const si = siteInfo(s, def, x, y);
  if (!si.ok) return { ok: false, why: 'need', m: si.m };
  { const w = workNeed(s, id); if (w > 0 && w > s.st.free) return { ok: false, why: 'work', m: si.m }; }   /* 家など働き手の要らない建物は、人手が足りなくても建てられる（人を増やす道をふさがない） */
  if (!canAfford(s, costOf(s, id))) return { ok: false, why: 'cost', m: si.m };
  return { ok: true, m: si.m };
}
export function place(s, id, x, y) {
  const c = canPlace(s, id, x, y);
  if (!c.ok) return c;
  const i = y * s.w + x;
  pay(s, costOf(s, id));
  if (s.terrain[i] === T.FOREST) { s.terrain[i] = T.GRASS; s.res.wood += Math.min(5, Math.floor((costOf(s, id).wood || 0) * 0.2)); s.mapVer++; }   /* 森を切って得る木はわずか（道を敷いて木を稼ぐことはできない） */
  if (s.feat[i] === FEAT.FERTILE) { if (id !== 'farm' && id !== 'gatherer') s.feat[i] = 0; s.mapVer++; }
  // すぐには建たない：職人が集落の中心から歩いて来て、時間をかけて建てる（道・橋・柵はその場で）
  if (s.instant || B[id].bridge) { s.b[i] = { id }; if (B[id].cat === 'wonder') log(s, B[id].icon, `${B[id].name}が建った`, 'good'); }
  else { const d = dispatch(s, id, x, y); s.b[i] = { id: 'site', of: id, t: 0, need: buildTime(s, id), walk: d.walk, walk0: d.walk, from: d.from, n: (s.siteN = (s.siteN || 0) + 1) }; if (crewBusy(s) > crewCap(s)) s.b[i].wait = 1; }
  recalc(s);
  return c;
}
/** 職人の歩く速さ（マス/秒）と、建てるのにかかる時間（秒）。高い建物ほど長い */
export const BUILDER_SPEED = 1.5;
export function buildTime(s, id) {
  const c = costOf(s, id); let sum = 0;
  for (const k in c) sum += c[k];
  return Math.round(Math.min(70, (B[id].wall ? 3 : 5) + Math.sqrt(sum) * 0.9) * (B[id].cat === 'wonder' ? 1.5 : 1));
}
/** 職人の出どころと着くまでの秒数：集落の中心か、建ち上がった開拓地のうち近いほうから出る。道でつながった敷地へは1.2倍速い */
export function dispatch(s, id, x, y) {
  let from = [s.cx, s.cy], bd = Math.hypot(x - s.cx, y - s.cy);
  for (const c of s.claims || []) { const d = Math.hypot(x - c[0], y - c[1]); if (d < bd) { bd = d; from = [c[0], c[1]]; } }
  for (const c of lodges(s)) { const d = Math.hypot(x - c[0], y - c[1]); if (d < bd) { bd = d; from = c; } }
  const road = roadLinked(s, x, y);
  return { from, road: !!road, walk: bd / (BUILDER_SPEED * (road ? ROAD.speed : 1)) };
}
/** 建設を1秒ぶん進める。建ち上がった敷地は s.built に [タイル番号, 建物ID] を積む（画面と音のため） */
/** 同時に動ける職人の組の数：時代と開拓地で増える。超えた敷地は順番待ち */
/** 建ち上がっている職人小屋の位置 */
export function lodges(s) { const out = []; for (let i = 0; i < s.b.length; i++) if (s.b[i] && s.b[i].id === 'lodge') out.push([i % s.w, (i / s.w) | 0]); return out; }
export const crewCap = (s) => 2 + s.era + (s.claims ? s.claims.length : 0) + lodges(s).length;
/** 待っている敷地を列の先頭へ。組がふさがっていれば、いちばん後に始めた敷地と入れ替える（進みは残る） */
export function rushSite(s, x, y) {
  const b = s.b[y * s.w + x];
  if (!b || b.id !== 'site' || !b.wait) return false;
  b.n = (s.siteLo = (s.siteLo || 0) - 1);
  if (crewBusy(s) >= crewCap(s)) {
    const act = s.b.filter((o) => o && o.id === 'site' && !o.wait).sort((p, q) => (q.n || 0) - (p.n || 0))[0];
    if (act) { act.wait = 1; act.walk = act.walk0 || 0; delete b.wait; }
  } else delete b.wait;
  return true;
}
/** 兵と塔の研究が、ほかの研究のおまけだったころのセーブ：もう使えていた兵と塔は、そのまま使えるようにする（値 2＝時代ポイントは付かない） */
/** なくした技術：[時代ポイント, 知識の費用] */
const GONE_TECH = { feudal: [2, 230], republic: [3, 210], market_eco: [3, 950] };
const OLD_ARMS = { crossbow: 'printing', gunpowder: 'banking', artillery: 'steam', rifling: 'electricity', machinegun: 'massprod', armor: 'science', aviation: 'computer', uav: 'computer', laser: 'internet', mecha: 'fusion' };
/** 古いセーブ：手で敷いた道をなくし、木を返す（道は開拓地どうしを自動で結ぶようになった） */
export function migrate(s) {
  if (!s.arms) { for (const k in OLD_ARMS) if (s.techs[OLD_ARMS[k]] && !s.techs[k]) s.techs[k] = 2; s.arms = 1; }
  /* なくした技術（封建制・共和制・自由市場）：研究ずみなら時代ポイントだけ残す。研究中・予約中なら費用を返す */
  for (const k of Object.keys(s.techs)) if (!TECHS[k]) { if (s.techs[k] !== 2) s.oldPts = (s.oldPts || 0) + (GONE_TECH[k]?.[0] || 0); delete s.techs[k]; }
  if (s.lab && !TECHS[s.lab.id]) { s.res.know += GONE_TECH[s.lab.id]?.[1] || 0; s.lab = null; }
  if (s.labQ) s.labQ = s.labQ.filter((q) => { if (TECHS[q.id]) return true; s.res.know += q.know; for (const k in q.rc) s.res[k] += q.rc[k]; return false; });
  if (!s.feat.includes(FEAT.IRON)) { layVeins(s, s.seed || 1); s.mapVer = (s.mapVer || 0) + 1; if (s.techs.bronze) spotIron(s); }   /* 鉄の山がなかったころのセーブ */
  let n = 0;
  for (let i = 0; i < s.b.length; i++) if (s.b[i] && (s.b[i].id === 'road' || s.b[i].of === 'road')) { s.b[i] = null; n++; }
  if (n) { s.res.wood += n * 2; log(s, '🛣️', `道は、開拓地どうしを自動で結ぶようになった。手で敷いた道のぶん 🪵木材+${n * 2}`, 'good'); }
  return n;
}
export const crewBusy = (s) => s.b.reduce((n, b) => n + (b && b.id === 'site' && !b.wait ? 1 : 0), 0);
function buildStep(s) {
  const rate = s.st?.wrc?.site ?? 1;
  let done = false;
  // 手の空いた組を、置いた順に待っている敷地へ回す
  { let free = crewCap(s) - crewBusy(s);
    if (free > 0) { const q = s.b.filter((b) => b && b.id === 'site' && b.wait).sort((a, b) => (a.n || 0) - (b.n || 0)); for (const b of q) { if (free-- <= 0) break; delete b.wait; (s.begun ||= []).push(s.b.indexOf(b)); } } }
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i];
    if (!b || b.id !== 'site') continue;
    if (b.wait) continue;
    if (b.walk > 0) { b.walk -= 1; continue; }
    b.t += homeSite(b) ? 1 : rate;
    if (b.t >= b.need) {
      s.b[i] = { id: b.of }; done = true;
      (s.built ||= []).push([i, b.of]);
      if (B[b.of].cat === 'wonder') log(s, B[b.of].icon, `${B[b.of].name}が建った`, 'good');
    }
  }
  if (done) recalc(s);
}
/** 表示用：建設の進み具合 0〜1 と、職人が向かっている途中か */
export function siteInfoOf(b) { return b && b.id === 'site' ? { wait: !!b.wait, of: b.of, p: Math.min(1, b.t / b.need), walking: b.walk > 0, walk: b.walk0 ? 1 - Math.max(0, b.walk) / b.walk0 : 1, left: Math.ceil(Math.max(0, b.walk) + b.need - b.t) } : null; }
export const PLANT_COST = { food: 15 };
/** 植林: 空いた草原を森にする */
export function canPlant(s, x, y) {
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false;
  const i = y * s.w + x;
  return inTerr(s, x, y) && !s.b[i] && s.terrain[i] === T.GRASS && s.feat[i] !== FEAT.RUINS && s.feat[i] !== FEAT.WONDER && canAfford(s, PLANT_COST);
}
export function plant(s, x, y) {
  if (!canPlant(s, x, y)) return false;
  pay(s, PLANT_COST);
  const i = y * s.w + x;
  s.terrain[i] = T.FOREST; s.feat[i] = 0; s.mapVer++;
  recalc(s);
  return true;
}
export function demolish(s, x, y) {
  const i = y * s.w + x, b = s.b[i];
  if (!b || B[b.id].fixed) return false;
  if (b.id === 'spacecenter' && s.ship) return false;   /* 組み立てを始めたら、宇宙センターは取り壊せない */
  const c = costOf(s, b.of || b.id);
  /* 建てるたびに高くなる建物は、今の値段にその1棟ぶんが含まれている。戻すのは払った額をもとにする */
  const paid = B[b.of || b.id].more || 1;
  for (const k in c) s.res[k] += Math.floor(c[k] / paid * (b.of ? 0.8 : 0.3));   /* 建設中にやめれば、ほとんど戻る */
  s.b[i] = null;
  if (s.feat[i] === FEAT.FERTILE) s.mapVer++;
  recalc(s);
  return true;
}
export function upgradeInfo(s, x, y) {
  const b = s.b[y * s.w + x];
  if (!b) return null;
  const to = B[b.id].up;
  if (!to || !unlocked(s, to)) return null;
  const cost = costOf(s, to);
  const work = workNeed(s, to, b.id);
  const full = capsOf(s, to).find((c) => c.n >= c.cap && !capsOf(s, b.id).some((q) => q.name === c.name)) || null;   /* 同じ枠の中の改築は数が増えない */
  return { to, cost, work, full, noWork: work > 0 && work > s.st.free, ok: !full && canAfford(s, cost) && (work <= 0 || work <= s.st.free) };
}
export function upgrade(s, x, y) {
  const u = upgradeInfo(s, x, y);
  if (!u || !u.ok) return false;
  pay(s, u.cost);
  const lv = s.b[y * s.w + x].lv;   /* 強化は改築しても引き継ぐ */
  s.b[y * s.w + x] = lv ? { id: u.to, lv } : { id: u.to };
  recalc(s);
  return true;
}
// ---------- 強化 ----------
export { BOOST };
/** この建物に付けられる強化の種類 */
export function boostKinds(id) {
  const d = B[id];
  if (d.tw) return ['dmg', 'rng', 'crit'];
  if (d.gar) return ['hp', 'atk'];
  return d.prod && d.workers && !d.fixed ? ['out'] : [];
}
/** 強化 k で上がっている量（1段 per ずつ） */
export const boostBy = (b, k) => (b?.lv?.[k] || 0) * BOOST.kinds[k].per;
/** 次の段の費用と条件。why: null | 'era' | 'iron' | 'print' | 'cost' */
export function boostInfo(s, i, k) {
  const b = s.b[i]; if (!b || !boostKinds(b.id).includes(k)) return null;
  const d = B[b.id], lv = b.lv?.[k] || 0; if (lv >= BOOST.max) return { k, lv, max: true, ok: false };
  let sum = 0; for (const r in d.cost) sum += d.cost[r];
  const up = Math.max(1, BOOST.floor / sum), cost = {}, add = (r, v) => { cost[r] = (cost[r] || 0) + v * s.fx.cost; };
  for (const r in d.cost) add(r, d.cost[r] * up * BOOST.cost[lv]);
  if (lv >= 1) add('stone', sum * up * BOOST.stone);
  if (lv >= 2) add('gold', sum * up * BOOST.gold);
  for (const r in cost) cost[r] = Math.max(1, Math.round(cost[r]));
  const era = lv === 0 ? 0 : lv === 1 ? Math.max(BOOST.era2, d.era) : Math.min(7, Math.max(BOOST.era3, d.era + 1)), study = d.cat === 'culture';
  const why = s.era < era ? 'era' : lv >= 1 && (study ? !s.techs.printing : !(s.st.iron > 0) && !s.techs[IRON.free]) ? (study ? 'print' : 'iron') : canAfford(s, cost) ? null : 'cost';
  return { k, lv, cost, era, why, ok: !why };
}
export function boost(s, i, k) {
  const q = boostInfo(s, i, k); if (!q || !q.ok) return false;
  const b = s.b[i], u = (s.units || []).find((v) => v.home === i && !v.dead), hp = u && B[b.id].gar ? UNITS[u.type].hp * BOOST.kinds.hp.per : 0;
  pay(s, q.cost); (b.lv ||= {})[k] = q.lv + 1; if (k === 'hp' && hp) u.hp = Math.min(u.hp + hp, Math.round(UNITS[u.type].hp * (1 + boostBy(b, 'hp'))));   /* 体力の上限が伸びたぶん、いまの体力も増える */
  recalc(s); return true;
}

// ---------- 兵の技 ----------
/** この小屋の技を、もう覚えているか。改築すると兵が替わるので、技は覚えなおす */
const knows = (b) => !!b && !!B[b.id]?.gar && b.sk === B[b.id].gar;
export const skillOf = (s, u) => u.home != null && !!SKILL[u.type] && knows(s.b[u.home]);
/** 技の費用と条件。why: null | 'ore'（鉱脈を掘っていない）| 'cost' */
export function skillInfo(s, i) {
  const b = s.b[i], d = b && B[b.id]; if (!d || !d.gar || !SKILL[d.gar]) return null;
  const S0 = SKILL[d.gar]; if (knows(b)) return { k: d.gar, done: true, ok: false };
  let sum = 0; for (const r in d.cost) sum += d.cost[r];
  const up = Math.max(1, BOOST.floor / sum), cost = {}; for (const r in d.cost) cost[r] = Math.max(1, Math.round(d.cost[r] * up * 0.35 * s.fx.cost));
  const why = S0.ore && !(s.st.mine?.[S0.ore] > 0) ? 'ore' : canAfford(s, cost) ? null : 'cost';
  return { k: d.gar, ore: S0.ore, cost, why, ok: !why };
}
export function learnSkill(s, i) {
  const q = skillInfo(s, i); if (!q || !q.ok) return false;
  pay(s, q.cost); s.b[i].sk = q.k; recalc(s); return true;
}

// ---------- 研究 ----------
/** 'done' | 'run'（研究中）| 'wait'（予約ずみ）| 'ok' | 'req'（前提不足）。時代では縛らない */
export function techState(s, id) {
  const t = TECHS[id];
  if (s.techs[id]) return 'done';
  if (s.lab && s.lab.id === id) return 'run';
  if (s.labQ && s.labQ.some((q) => q.id === id)) return 'wait';
  if (t.req && !t.req.every((r) => s.techs[r])) return 'req';
  return 'ok';
}
/** 知識が足りない技術を寿命で払うなら、何年かかるか（足りていれば 0） */
export function burnYears(s, id) {
  const c = techCost(s, id), miss = c - s.res.know;
  return miss <= 0 ? 0 : Math.max(1, Math.ceil((LIFE.burn * miss) / c));
}
/** 寿命で払って研究できるか */
export const canBurn = (s, id) => techState(s, id) === 'ok' && burnYears(s, id) > 0 && canAfford(s, techRes(s, id)) && yearsLeft(s) > burnYears(s, id) + 1;
/** 研究にかかる時間（ティック＝等速で 1 秒）。どの技術も、すぐには終わらない */
export const techTime = (s, id) => 5 + 2 * TECHS[id].era;
/** 研究を終える：効果が出て、ポイントがそろえば時代が進む */
function finishTech(s, id) {
  s.techs[id] = 1;
  log(s, TECHS[id].icon, `「${TECHS[id].name}」を研究した 🔬時代ポイント+${TECHS[id].pts}`, 'tech');
  recalc(s);
  if (id === 'bronze') spotIron(s);
  while (advance(s)) { /* ポイントがそろえば、時代は自動で進む */ }
}
/** いちばん近い鉄の山のありかを知らせ、地図に出す */
export function spotIron(s) {
  let best = null, bd = 1e9; for (let i = 0; i < s.feat.length; i++) { if (s.feat[i] !== FEAT.IRON || s.terrain[i] !== T.MOUNTAIN) continue; const x = i % s.w, y = (i / s.w) | 0, d = Math.hypot(x - s.cx, y - s.cy); if (d <= 11 && s.seen) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && y + b >= 0 && x + a < s.w && y + b < s.h) s.seen[(y + b) * s.w + x + a] = 1; if (d < bd) { bd = d; best = [x, y]; } }
  if (!best) return; const a = Math.atan2(best[1] - s.cy, best[0] - s.cx), dir = ['東', '南東', '南', '南西', '西', '北西', '北', '北東'][(Math.round(a / (Math.PI / 4)) + 8) % 8];
  s.ironAt = best; log(s, '🔩', `${dir}の${Math.round(bd)}マス先に鉄の山がある。🚩開拓地と⛏️石切り場で掘れる。鉄がないと、中世の兵舎と塔の資材が1.5倍かかる`, 'good');
}
/** 予約できるか：前提が、研究済みか・研究中か・先に予約ずみ */
export const canQueue = (s, id) => !s.techs[id] && !['run', 'wait'].includes(techState(s, id)) && (TECHS[id].req || []).every((r) => s.techs[r] || ['run', 'wait'].includes(techState(s, r)));
/**
 * 研究を始める。費用は始めるときに払い、techTime のあとに終わる。
 * 研究中に queue を付けて呼ぶと、費用を先に払って予約する（順に始まる）。
 * 返り値：'run'（始めた）| 'wait'（予約した）| 'busy'（研究中で、予約ではない）| false
 */
export function study(s, id, burn, queue) {
  const busy = !!s.lab;
  if (busy && !queue) return techState(s, id) === 'ok' ? 'busy' : false;
  if (busy ? !canQueue(s, id) : techState(s, id) !== 'ok') return false;
  const c = techCost(s, id), rc = techRes(s, id);
  if (burn && !busy) {
    if (!canBurn(s, id)) return false;
    const y = burnYears(s, id);
    s.burn = (s.burn || 0) + y; s.burnN = (s.burnN || 0) + 1; s.res.know = c;
    log(s, '⏳', `寿命を${y}年払って研究を始めた`, 'bad');
  }
  if (s.res.know < c || !canAfford(s, rc)) return false;
  s.res.know -= c; pay(s, rc);
  if (!busy) { s.lab = { id, t: 0, dur: techTime(s, id) }; return 'run'; }
  (s.labQ ||= []).push({ id, know: c, rc });
  return 'wait';
}
/** 予約を取り消す（払った費用は戻る）。これを前提にしている後ろの予約も一緒に取り消す */
export function unqueue(s, id) {
  const q = s.labQ || [], i = q.findIndex((e) => e.id === id);
  if (i < 0) return false;
  const [e] = q.splice(i, 1);
  s.res.know += e.know; for (const k in e.rc) s.res[k] += e.rc[k];
  for (const d of q.filter((x) => (TECHS[x.id].req || []).includes(id))) unqueue(s, d.id);
  return true;
}
/** 1 ティックぶん研究を進める。終わったら s.labDone に積み、予約があれば次を始める */
function labStep(s) {
  if (!s.lab) return;
  if (++s.lab.t < s.lab.dur) return;
  const id = s.lab.id; s.lab = null;
  finishTech(s, id); (s.labDone ||= []).push(id);
  const n = (s.labQ || []).shift();
  if (n) s.lab = { id: n.id, t: 0, dur: techTime(s, n.id) };
}
/** その場で研究を終える（試験と自動プレイ用。画面からは study を使う） */
export function research(s, id, burn) {
  if (techState(s, id) !== 'ok') return false;
  const c = techCost(s, id), rc = techRes(s, id);
  if (burn) {   /* 命を削る：足りない知識のぶん、残りの年が減る */
    if (!canBurn(s, id)) return false;
    const y = burnYears(s, id);
    s.burn = (s.burn || 0) + y; s.burnN = (s.burnN || 0) + 1; s.res.know = c;
    log(s, '⏳', `寿命を${y}年払って研究した`, 'bad');
  }
  if (s.res.know < c || !canAfford(s, rc)) return false;
  s.res.know -= c; pay(s, rc);
  finishTech(s, id);
  return true;
}
/** 研究に使う資源（知識とは別に払う） */
export function techRes(s, id) {
  const t = TECHS[id], c = techCost(s, id), out = {};
  for (const k in TECH_RES[t.era]) out[k] = Math.max(1, Math.round(c * TECH_RES[t.era][k]));
  return out;
}
export const techPts = (id) => TECHS[id].pts;
export const eraPts = (s) => (s.oldPts || 0) + Object.keys(s.techs).reduce((a, id) => a + (s.techs[id] === 2 ? 0 : techPts(id)), 0);
export const eraTechCount = (s, era) => Object.keys(s.techs).filter((id) => TECHS[id].era === era).length;

// ---------- 時代 ----------
export function advanceInfo(s) {
  if (s.era >= ERAS.length - 1) return null;
  const checks = [{ icon: '🔬', have: eraPts(s), need: ERA_PTS[s.era + 1] }];
  for (const c of checks) c.ok = c.have >= c.need;
  return { next: s.era + 1, checks, ok: checks.every((c) => c.ok) };
}
export function advance(s) {
  const a = advanceInfo(s);
  if (!a || !a.ok) return false;
  s.era = a.next; s.eraUp = (s.eraUp || 0) + 1;
  s.year = Math.max(s.year, ERAS[s.era].year);
  (s.eraAt ||= [0])[s.era] = Math.floor(age(s));
  log(s, ERAS[s.era].icon, `${eraTitle(s.era)}へ進んだ`, 'era');
  if (CRISES[s.era]) s.crises.push({ i: s.era, at: s.tick + CRISES[s.era].delay });
  { const gv = Object.keys(GOVS).filter((id) => GOVS[id].era === s.era); if (gv.length) s.pend.push({ type: 'gov', opts: gv }); }   /* 時代が進んだら、国家の体制を選び直す */
  recalc(s);
  return true;
}
export function launchInfo(s) {
  if (s.era < ERAS.length - 1) return null;
  const sh = s.ship, stage = sh ? sh.stage + (sh.building ? 0 : 1) : 0;
  const sc = s.b.find((b) => b && b.id === 'spacecenter');
  const checks = [{ icon: B.spacecenter.icon, name: B.spacecenter.name, have: sc && sc.eff >= 0.5 ? 1 : 0, need: 1 }];
  for (const t of SHIP.techs) checks.push({ icon: TECHS[t].icon, name: TECHS[t].name, have: s.techs[t] ? 1 : 0, need: 1 });
  for (const k in SHIP.stage) checks.push({ icon: RES[k].icon, name: RES[k].name, have: Math.floor(s.res[k]), need: SHIP.stage[k] * SHIP.stages.length });   /* 3 工程ぶんをまとめて払う */
  for (const c of checks) c.ok = c.have >= c.need;
  return { checks, stage: sh ? sh.stage : 0, building: !!(sh && sh.building), prog: sh ? sh.prog : 0, secs: SHIP.time * SHIP.stages.length, ok: !sh && checks.every((c) => c.ok) };
}
/** 移民船の次の工程を開始する */
export function launch(s) {
  const l = launchInfo(s);
  if (!l || !l.ok || s.over) return false;
  const all = {}; for (const k in SHIP.stage) all[k] = SHIP.stage[k] * SHIP.stages.length;
  pay(s, all);
  s.ship = { stage: 0, prog: 0, building: true, at: s.tick };   /* 予約は 1 回。ここからの波は、宇宙センターと集落の両方を狙う（battle.js の planWave） */
  log(s, SHIP.icon, `${SHIP.name}の組み立てを始めた。${SHIP.time * SHIP.stages.length}秒、宇宙センターを守り抜く`, 'era');
  return true;
}
export const shipFrac = (s) => (s.ship ? (s.ship.stage + s.ship.prog) / SHIP.stages.length : 0);
function tickShip(s) {
  const sh = s.ship;
  if (!sh || !sh.building) return;
  const sc = s.b.find((b) => b && b.id === 'spacecenter');
  /* 宇宙センターのそばに敵がいるあいだは、組み立てが遅くなる */
  const si = sc ? s.b.indexOf(sc) : -1, sx = si % s.w + 0.5, sy = ((si / s.w) | 0) + 0.5;
  sh.halt = !!sc && (s.foes || []).some((f) => !f.dead && !f.rout && Math.hypot(f.x - sx, f.y - sy) < SHIP.haltR);
  sh.prog = Math.min(1, sh.prog + (sc ? Math.min(1, sc.eff) : 0) * (sh.halt ? SHIP.slow : 1) / SHIP.time);   /* 敵がそばにいるあいだは、作業が 3 分の 1 の速さになる */
  if (sh.prog >= 1) {
    if (sh.stage >= SHIP.stages.length - 1) { sh.building = false; s.over = 'win'; log(s, '🚀', `${SHIP.name}が組み上がった`, 'era'); }
    else { sh.stage++; sh.prog = 0; log(s, SHIP.stages[sh.stage], `${SHIP.name}の組み立て：工程 ${sh.stage + 1}/${SHIP.stages.length} へ`, 'era'); }   /* 次の工程へ、そのまま進む */
  }
}

// ---------- 特性 ----------
function rollPerks(s, n = 3) {
  const pool = Object.keys(PERKS).filter((id) => !s.perks.includes(id) && PERKS[id].r !== 4);
  const out = [];
  while (out.length < n && pool.length) {
    let tot = 0;
    for (const id of pool) tot += RARITY[PERKS[id].r].w;
    let x = rnd() * tot, k = 0;
    for (; k < pool.length - 1; k++) { x -= RARITY[PERKS[pool[k]].r].w; if (x <= 0) break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

// ---------- 遺跡 ----------
/** 遺跡を調べる。領土の中は押すだけ。外は、主人公や兵が歩いて着いたとき（walked） */
export function explore(s, x, y, walked) {
  const i = y * s.w + x;
  if (s.feat[i] !== FEAT.RUINS || !(walked || inTerr(s, x, y))) return false;
  s.feat[i] = 0; s.mapVer++; s.ruins++;
  const k = (s.era + 1) * (s.era + 1), r = rnd();
  if (r < 0.2) { s.pend.push({ type: 'perk', opts: rollPerks(s) }); log(s, '🏺', '遺跡で遺物を見つけた', 'good'); }
  else if (r < 0.5) { const a = 25 * k; s.res.know += a; log(s, '🏺', `遺跡を調べた 💡知識+${a}`, 'good'); }
  else if (r < 0.75) { const a = 40 * k; s.res.wood += a; s.res.stone += a; log(s, '🏺', `遺跡を調べた 🪵木+${a} 🪨資材+${a}`, 'good'); }
  else { const a = 60 * k; s.res.food += a; if (s.era > 0) s.res.gold += a / 2; log(s, '🏺', `遺跡を調べた 🍖食料+${a}` + (s.era > 0 ? ` 💰金+${a / 2}` : ''), 'good'); }
  return true;
}

// ---------- 災厄 ----------
const DIR8 = ['➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '⬆️', '↗️'];
export function crisisInfo(s) {
  const c = s.crises[0];
  if (!c) return null;
  const def = CRISES[c.i], d = DIFFS[s.diff].crisis;
  if (def.horde) {
    const h = s.horde, live = !!(h && h.n), dirs = (c.from || []).map((g) => DIR8[(Math.round(Math.atan2(g.y - s.cy, g.x - s.cx) / (Math.PI / 4)) + 8) % 8]).join('');
    return { def, icon: '👹', horde: true, live, dirs, gates: c.from || [], need: live ? h.n : 0, val: live ? (h.left ?? h.n) : 0, ok: false, left: live ? Math.max(0, h.until - s.tick) : Math.max(0, c.at - s.tick), total: live ? def.horde.time : def.delay };
  }
  if (def.board && s.ordeal && s.ordeal.live) { const o = s.ordeal; return { def, icon: o.k === 'plague' ? '⚰️' : o.k === 'storm' ? '🏚️' : o.k === 'panic' ? '💰' : '🍖', board: true, live: true, need: o.need, val: o.val, ok: !!o.ok, left: o.left, total: o.total, less: o.k === 'plague' || o.k === 'storm' }; }
  if (def.board === 'storm') return { def, icon: '🌲', hint: '🌪️🌪️🌊', need: 0, val: 0, ok: false, left: Math.max(0, c.at - s.tick), total: def.delay };
  if (def.board === 'plague') return { def, icon: '⛲', hint: def.stat === 'hospital' ? '🏥⛲' : '⛲🧑‍🔬', need: 0, val: 0, ok: false, left: Math.max(0, c.at - s.tick), total: def.delay };   /* 予告のあいだ：備えになるもの（井戸と科学者） */
  /* 予告のあいだ：数の目標ではなく、備えになるものを出す */
  if (def.board === 'blizzard' || def.board === 'drought' || def.board === 'panic') return { def, icon: def.board === 'panic' ? '💰' : '🍖', hint: def.board === 'blizzard' ? '🔥♨️' : def.board === 'drought' ? '🌾💧' : '🛣️🏪', need: 0, val: 0, ok: false, left: Math.max(0, c.at - s.tick), total: def.delay };
  let need, val;
  switch (def.stat) {
    case 'food': need = Math.ceil((def.base + def.per * s.pop) * d); val = Math.floor(s.res.food); break;
    case 'defense': need = Math.ceil(def.base * d); val = s.st.defense; break;
    case 'happy': need = Math.round(def.base + (d - 1) * 20); val = s.st.happy; break;
    case 'gold': need = Math.ceil(def.base * d); val = Math.floor(s.res.gold); break;
    case 'hospital': need = Math.max(1, Math.ceil(s.pop * def.per * d)); val = s.st.hospitals; break;
    case 'clean': need = Math.round(def.base / d); val = s.st.poll; break;
  }
  const ok = def.stat === 'clean' ? val <= need : val >= need;
  return { def, icon: STAT_ICON[def.stat], need, val, ok, left: Math.max(0, c.at - s.tick), total: def.delay, less: def.stat === 'clean' };
}
function losePop(s, frac) {
  const n = Math.min(s.pop - 1, Math.max(1, Math.round(s.pop * frac * s.fx.guard)));
  s.pop -= n;
  return n;
}
function resolveCrisis(s) {
  /* 大侵攻は盤面で決着する：敵を出すのは battle.js。全滅させるか時間が切れるまで待つ */
  if (CRISES[s.crises[0].i].horde) {
    if (!s.horde) { s.horde = { want: true }; return; }
    if (!s.horde.done) return;
  }
  if (CRISES[s.crises[0].i].board) {   /* 大寒波・黒死病も盤面で決着する（起こすのは disaster.js） */
    if (!s.ordeal) { s.ordeal = { i: s.crises[0].i, k: CRISES[s.crises[0].i].board, want: true }; return; }
    if (!s.ordeal.done) return;
  }
  const ci = crisisInfo(s), def = ci.def;
  if (def.board) { ci.ok = s.ordeal.done === 'ok'; ci.val = s.ordeal.val; ci.need = s.ordeal.need; s.ordeal = null; }
  if (def.horde) { ci.ok = s.horde.done === 'ok'; ci.need = s.horde.n || 0; ci.val = ci.need - (s.horde.left || 0); s.horde = null; }
  s.crises.shift();
  const res = { type: 'crisis', i: CRISES.indexOf(def), ok: ci.ok, val: ci.val, need: ci.need, loss: [] };
  if (ci.ok) {
    s.crisesWon++;
    const a = 30 * (s.era + 1) * (s.era + 1);
    s.res.know += a; res.loss.push(`💡+${a}`);
    if (res.i >= 2) res.loss.push('🎁');
    log(s, def.icon, `${def.name}を乗り切った`, 'good');
  } else {
    s.crisesLost++;
    const f = def.fail;
    if (f.pop) res.loss.push(`👥-${losePop(s, f.pop)}`);
    if (f.loot) for (const k of ['food', 'wood', 'stone', 'gold']) { const a = Math.floor(s.res[k] * f.loot * s.fx.guard); s.res[k] -= a; if (a) res.loss.push(`${RES[k].icon}-${a}`); }
    if (f.goldLoss) { const a = Math.floor(s.res.gold * f.goldLoss * s.fx.guard); s.res.gold -= a; res.loss.push(`💰-${a}`); }
    if (f.sad) { addMod(s, { k: 'happy', add: -f.sad, icon: def.icon }, 90); res.loss.push(`😊-${f.sad}`); }
    if (f.famine) { addMod(s, { k: 'food', m: 0.5, icon: def.icon }, 120); res.loss.push('🍖-50%'); }
    log(s, def.icon, `${def.name}を乗り切れなかった（しばらく幸福が下がる）`, 'bad');
  }
  s.pend.push(res);
  if (res.ok && res.i >= 2) s.pend.push({ type: 'perk', opts: rollPerks(s) });
}

// ---------- イベント ----------
const k2 = (s) => (s.era + 1) * (s.era + 1);
const EVENTS = [
  { id: 'harvest', icon: '🌞', name: '豊作', w: 3, auto(s) { const a = Math.round(20 + s.pop * 1.5); s.res.food += a; return `🍖+${a}`; } },
  { id: 'vein', icon: '💎', name: '鉱脈', w: 2, min: 1, auto(s) { const a = 15 * k2(s); s.res.stone += a * 2; return `🪨+${a * 2}`; } },
  { id: 'merchant', desc: '旅の商人が来た。食料を金に、金を木と石に替えられる。', icon: '🐫', name: '商人', w: 3, min: 1, opts(s) {
    const f = Math.round(s.pop * 2), g = Math.round(s.pop * 0.8 * s.era), w = Math.round(g * 1.5);
    return [
      { label: '食料を売る', icon: '🍖', give: `🍖-${f}`, get: `💰+${g}`, can: s.res.food >= f, run() { s.res.food -= f; s.res.gold += g; } },
      { label: '木と石を買う', icon: '🪵', give: `💰-${g}`, get: `🪵+${w} 🪨+${w}`, can: s.res.gold >= g, run() { s.res.gold -= g; s.res.wood += w; s.res.stone += w; } },
      { label: '断る', icon: '👋', get: '', can: true, run() {} },
    ];
  } },
  { id: 'cave', desc: '領土のはずれに洞窟が見つかった。調べれば知識が手に入るかもしれないが、人を失うこともある。', icon: '🕳️', name: '洞窟', w: 2, max: 3, opts(s) {
    const a = 12 * k2(s);
    return [
      { label: '調べる', icon: '🔦', get: `65% 💡+${a}`, give: '35% 👥-2', can: true, run() { if (rnd() < 0.65) { s.res.know += a; return `💡+${a}`; } s.pop = Math.max(1, s.pop - 2); return '👥-2'; } },
      { label: '断る', icon: '👋', get: '', can: true, run() {} },
    ];
  } },
  { id: 'wanderers', desc: 'よその土地から人が流れて来た。食料を分ければ住民になる。', icon: '🧳', name: '流れ者', w: 3, opts(s) {
    const n = Math.ceil(s.pop * 0.12) + 1, f = n * 6;
    return [
      { label: '迎える', icon: '🤝', give: `🍖-${f}`, get: `👥+${n}`, can: s.res.food >= f, run() { s.res.food -= f; s.pop += n; } },
      { label: '断る', icon: '👋', get: '', can: true, run() {} },
    ];
  } },
  { id: 'genius', desc: '集落に飛び抜けて賢い子が生まれた。何をさせるか選ぶ。', icon: '✨', name: '天才', w: 2, opts(s) {
    const a = 15 * k2(s);
    return [
      { label: '学ばせる', icon: '📖', get: `💡+${a}`, can: true, run() { s.res.know += a; } },
      { label: '道具を作らせる', icon: '🔧', get: `🪵+${a * 2} 🪨+${a * 2}`, can: true, run() { s.res.wood += a * 2; s.res.stone += a * 2; } },
      { label: '絵を描かせる', icon: '🎨', get: '😊+4 ⏱60', can: true, run() { addMod(s, { k: 'happy', add: 4, icon: '🎨' }, 60); } },
    ];
  } },
  { id: 'festival', desc: '住民が祭りを開きたがっている。食料を出せば、しばらく幸福が上がる。', icon: '🎉', name: '祭り', w: 2, opts(s) {
    const f = Math.round(s.pop * 2);
    return [
      { label: '祭りを開く', icon: '🍻', give: `🍖-${f}`, get: '😊+5 ⏱60', can: s.res.food >= f, run() { s.res.food -= f; addMod(s, { k: 'happy', add: 5, icon: '🎉' }, 60); } },
      { label: '断る', icon: '👋', get: '', can: true, run() {} },
    ];
  } },
  { id: 'inventor', desc: '発明家が金を出してほしいと言っている。出せば知識になる。', icon: '🧑‍🔬', name: '発明家', w: 2, min: 3, opts(s) {
    const g = 40 * k2(s);
    return [
      { label: '金を出す', icon: '💰', give: `💰-${g}`, get: `💡+${g * 2}`, can: s.res.gold >= g, run() { s.res.gold -= g; s.res.know += g * 2; } },
      { label: '断る', icon: '👋', get: '', can: true, run() {} },
    ];
  } },
  { id: 'relic', icon: '🏺', name: '遺物', w: 0.6, min: 1, auto(s) { s.pend.push({ type: 'perk', opts: rollPerks(s) }); return ''; } },
];
const EV = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

function fireEvent(s) {
  const pool = EVENTS.filter((e) => (e.min ?? 0) <= s.era && (e.max ?? 9) >= s.era && (e.after ?? 0) <= s.tick && !(e.skip && e.skip(s)) && e.id !== s.lastEvent);
  let tot = 0;
  for (const e of pool) tot += e.w;
  let x = rnd() * tot, ev = pool[0];
  for (const e of pool) { x -= e.w; if (x <= 0) { ev = e; break; } }
  s.lastEvent = ev.id;
  if (ev.auto) log(s, ev.icon, `${ev.name} ${ev.auto(s)}`, ev.bad ? 'bad' : 'good');
  else s.pend.push({ type: 'event', id: ev.id });
}

/** 表示用: 現在の選択待ち */
export function pendingView(s) {
  const p = s.pend[0];
  if (!p) return null;
  if (p.type === 'perk') {
    return { type: 'perk', icon: '🎁', title: '', options: p.opts.map((id) => ({ icon: PERKS[id].icon, label: PERKS[id].name, chips: fxChips(PERKS[id].fx), fx: PERKS[id].fx, r: PERKS[id].r, can: true })) };
  }
  if (p.type === 'gov') return { type: 'perk', gov: true, icon: '🏛️', title: '国家の体制', options: p.opts.map((id) => ({ icon: GOVS[id].icon, label: GOVS[id].name, chips: fxChips(GOVS[id].fx), fx: GOVS[id].fx, r: 0, can: true })) };
  if (p.type === 'event') {
    const e = EV[p.id];
    return { type: 'event', icon: e.icon, title: e.name, desc: e.desc, bad: e.bad, options: e.opts(s).map((o) => ({ label: o.label, icon: o.icon, give: o.give, get: o.get, can: o.can })) };
  }
  const c = CRISES[p.i];
  return { type: 'crisis', icon: c.icon, title: c.name, desc: c.desc, ok: p.ok, stat: c.horde ? '👹' : c.board === 'plague' ? '⚰️' : c.board === 'storm' ? '🏚️' : STAT_ICON[c.stat], val: p.val, need: p.need, loss: p.loss, options: [{ icon: p.ok ? '✔' : '✖', can: true }] };
}
export function choose(s, idx) {
  const p = s.pend[0];
  if (!p) return false;
  if (p.type === 'perk') {
    const id = p.opts[idx];
    if (!id) return false;
    s.perks.push(id);
    log(s, PERKS[id].icon, `特性「${PERKS[id].name}」を得た`, 'good');
  } else if (p.type === 'gov') {
    const id = p.opts[idx];
    if (!id) return false;
    s.gov = id;
    log(s, GOVS[id].icon, `国家の体制を「${GOVS[id].name}」にした`, 'good');
  } else if (p.type === 'event') {
    const e = EV[p.id], o = e.opts(s)[idx];
    if (!o || !o.can) return false;
    const r = o.run();
    const txt = r || [o.give, o.get].filter(Boolean).join(' → ');
    if (txt) log(s, e.icon, `${e.name} ${txt}`, e.bad ? 'bad' : '');
  }
  s.pend.shift();
  recalc(s);
  return true;
}

// ---------- 依頼 ----------
const QUEST_RES = ['food', 'wood', 'stone', 'gold'];
function hasSite(s, id) {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = canPlace(s, id, x, y); if (c.ok || c.why === 'cost') return true; }
  return false;
}
function newQuest(s) {
  const st = s.st, kinds = ['build', 'build', 'pop', 'stock'];
  if (st.happy < 85) kinds.push('happy');
  if (s.era >= 1 && s.era <= 3) kinds.push('defense');
  const type = pick(kinds), q = { type };
  if (type === 'build') {
    const ids = Object.keys(B).filter((id) => unlocked(s, id) && !B[id].unique && !B[id].max && !B[id].site && B[id].cat !== 'house' && B[id].era >= s.era - 1 && hasSite(s, id));
    if (!ids.length) return null;
    q.id = pick(ids);
    q.need = (st.counts[q.id] || 0) + 1 + (rnd() < 0.4 ? 1 : 0);
  } else if (type === 'pop') q.need = Math.ceil(s.pop * 1.25) + 3;
  else if (type === 'stock') {
    q.id = pick(QUEST_RES.filter((r) => s.rate[r] > 0.05));
    if (!q.id) return null;
    q.need = Math.ceil((s.res[q.id] + s.rate[q.id] * 60 + 20) / 10) * 10;
  } else if (type === 'happy') q.need = Math.min(95, st.happy + 8);
  else q.need = st.defense + 6 * (s.era + 1);
  const amt = Math.round(25 * Math.pow(s.era + 1, 2.6) / 5) * 5, pool = ['food', 'wood', 'stone', 'know'];
  if (s.era >= 1) pool.push('gold');
  const r1 = pick(pool.filter((r) => r !== q.id));
  q.reward = { [r1]: r1 === 'know' ? Math.round(amt * 0.6) : amt };
  q.until = s.tick + 240;
  return q;
}
export function questInfo(s) {
  const q = s.quest;
  if (!q) return null;
  const have = q.type === 'build' ? s.st.counts[q.id] || 0 : q.type === 'pop' ? s.pop : q.type === 'stock' ? Math.floor(s.res[q.id]) : q.type === 'happy' ? s.st.happy : s.st.defense;
  const icon = q.type === 'build' ? B[q.id].icon : q.type === 'pop' ? '👥' : q.type === 'stock' ? RES[q.id].icon : q.type === 'happy' ? '😊' : '🛡️';
  return { icon, have, need: q.need, reward: Object.keys(q.reward).map((k) => `${RES[k].icon}+${q.reward[k]}`), tool: q.type === 'build' ? q.id : null };
}
function tickQuest(s) {
  if (!s.quest) { if (s.tick >= (s.questAt || 0)) s.quest = newQuest(s); return; }
  const qi = questInfo(s);
  if (qi.have < qi.need) {
    s.quest.until ??= s.tick + 60;
    if (s.tick > s.quest.until) { s.quest = null; s.questAt = s.tick + 5; } return; }
  for (const k in s.quest.reward) s.res[k] += s.quest.reward[k];
  s.questsDone = (s.questsDone || 0) + 1;
  log(s, '📜', `依頼を果たした ${qi.icon} 報酬 ${qi.reward.join(' ')}`, 'good');
  s.quest = null; s.questAt = s.tick + 12;
}

// ---------- 1ティック ----------
export function tick(s) {
  if (s.over || s.pend.length) return;
  labStep(s);
  if (s.over || s.pend.length) return;
  buildStep(s);
  const st = recalc(s), fx = s.fx;
  /* 自然の名所を、はじめて領土に取り込んだ */
  for (const q of s.wonders || []) if (!q.got && inTerr(s, q.x, q.y)) { q.got = 1; const W = WONDERS[q.k], a = 30 * (s.era + 1) * (s.era + 1); s.res.know += a; (s.claimed ||= []).push(q); log(s, W.icon, `${W.name}を領土に取り込んだ　${W.tip}　💡+${a}`, 'good'); }
  const before = { ...s.res };
  const hm = 0.85 + 0.3 * (st.happy / 100);   /* 幸福は産出を ±15% 動かす */
  // 収穫祭：秋の入りに食料が上限の7割以上あれば、秋のあいだ幸福+10。足りなければ冬の心配で-5
  if (s.tick > 0 && s.tick % SEASON_TICKS === 0 && season(s) === 2) {
    const rich = s.res.food >= st.store * 0.7;
    s.mods.push({ k: 'happy', add: rich ? 5 : -5, until: s.tick + SEASON_TICKS });
    s.feast = rich ? s.tick : 0;
    log(s, rich ? '🌾' : '🍂', rich ? '収穫祭：蓄えが十分。秋のあいだ 😊幸福+5' : '冬を前に蓄えが少ない。秋のあいだ 😟幸福-5', rich ? 'good' : 'bad');
  }
  // 隊商：45秒ごと、道でつながった商いの建物（金を生む建物）に金を落としていく。道が混んでいると減る
  if (s.tick > 0 && s.tick % 45 === 0) {
    const at = [];
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && b.rd && B[b.id].prod?.gold && !B[b.id].cons?.gold) at.push(i); }
    if (at.length) {
      const g = Math.round(Math.min(24, at.length * 4) * st.flow);   /* 隊商：商いの建物 1 軒につき金 4、最大 24 */
      s.res.gold += g; s.caravan = { n: s.tick, at: at.slice(0, 12), gold: g };
      log(s, '🐫', `隊商が着いた 💰金+${g}`, 'good');
    }
  }
  const demand = {}, cons = [];
  for (const b of s.b) {
    if (!b) continue;
    const def = B[b.id];
    if (!def.prod && !def.cons) continue;
    if (def.cons) { cons.push(b); for (const r in def.cons) demand[r] = (demand[r] || 0) + def.cons[r] * b.e0; continue; }
    const m = b.e0 * b.m * multOf(fx, def) * fx.all * hm;
    for (const r in def.prod) s.res[r] += def.prod[r] * m * (fx.res[r] || 1) * modOf(s, r);
    for (const r in b.dig || {}) s.res[r] += b.dig[r] * m * (fx.res[r] || 1) * modOf(s, r);
  }
  if (fx.tax) s.res.gold += s.pop * 0.004 * (fx.res.gold || 1);
  const ratio = {};
  for (const r in demand) ratio[r] = demand[r] > 0 ? Math.min(1, Math.max(0, s.res[r]) / demand[r]) : 1;
  for (const b of cons) {
    const def = B[b.id];
    let cr = 1;
    for (const r in def.cons) cr = Math.min(cr, ratio[r]);
    b.cr = cr;
    for (const r in def.cons) s.res[r] -= def.cons[r] * b.e0 * cr;
    if (def.prod) {
      const m = b.e0 * cr * b.m * multOf(fx, def) * fx.all * hm;
      for (const r in def.prod) s.res[r] += def.prod[r] * m * (fx.res[r] || 1) * modOf(s, r);
    }
  }
  // 維持費（塔・倉庫・兵）。金が払えないと塔と兵の力が半減する
  s.unpaid = false;
  for (const r in st.keep) { s.res[r] -= st.keep[r]; if (s.res[r] < 0 && r === 'gold') s.unpaid = true; }
  // 食料消費
  s.res.food -= s.pop * 0.15;
  s.starving = s.res.food < 0;
  if (s.starving) {
    s.res.food = 0; s.hungry = (s.hungry || 0) + 1;
    if (s.hungry === 1) { s.starved = 0; log(s, '🍖', '食料が尽きた。人が去りはじめる', 'bad'); }
    if (rnd() < 0.35) { const n = Math.max(1, Math.ceil(s.pop * 0.01)); s.pop -= n; s.starved = (s.starved || 0) + n; }
  }
  if (!s.starving && s.hungry) { if (s.hungry > 3) log(s, '🍖', `食べものが行きわたった${s.starved ? `（去った人 ${s.starved}人）` : ''}`, 'good'); s.hungry = 0; }
  s.full = {};
  for (const r of RES_KEYS) {
    if (s.res[r] < 0) s.res[r] = 0;
    (s.gross ||= {})[r] = s.res[r] - before[r];   // 上限で捨てる前の増減
    // 倉庫の上限を超えた分は捨てられる（知識は除く）
    if (r !== 'know' && s.res[r] > st.store) { s.res[r] = Math.max(st.store, Math.min(s.res[r], before[r])); s.full[r] = true; }
    s.rate[r] = s.res[r] - before[r];
  }
  // 人口
  if (!s.starving) {
    if (st.happy < 25) { if (rnd() < 0.3) s.pop -= Math.max(1, Math.ceil(s.pop * 0.01)); }
    else if (s.pop < st.housing) {
      s.growth += clamp(s.pop * 0.006, 0.1, 1.5) * (st.happy / 70) * fx.growth;
      if (s.growth >= 1) { const n = Math.min(Math.floor(s.growth), st.housing - s.pop); s.pop += n; s.growth -= Math.floor(s.growth); }
    } else if (s.pop > st.housing) {
      s.growth -= 0.08;
      if (s.growth <= -1) { s.pop--; s.growth = 0; }
    }
  }
  s.peak = Math.max(s.peak, s.pop);
  // 効果の期限
  s.mods = s.mods.filter((m) => m.until > s.tick);
  // 災厄・イベント
  if (s.crises[0] && s.tick >= s.crises[0].at) resolveCrisis(s);
  else if (s.tick >= s.nextEvent) { fireEvent(s); s.nextEvent = s.tick + 100 + Math.floor(rnd() * 80); }
  tickQuest(s);
  tickShip(s);
  s.year += ERAS[s.era].rate;
  s.tick++;
  if (s.pop <= 1) { s.pop = Math.max(0, s.pop); s.over = 'lose'; log(s, '💀', '人がいなくなった', 'bad'); }
  else if (!s.over && age(s) >= LIFE.years) { s.over = 'time'; log(s, '⏳', '300年が尽きた', 'bad'); }
  const yr = Math.floor(age(s));
  if (yr !== s.yr) { s.yr = yr; if (STORY.years[yr]) log(s, '💭', STORY.years[yr], 'story'); }
}

// ---------- スコア ----------
export function score(s) {
  const wonders = Object.keys(s.st.counts).filter((id) => B[id].cat === 'wonder').length;
  const parts = [
    { icon: '👥', v: s.peak * 2 },
    { icon: '🔬', v: Object.keys(s.techs).length * 30 },
    { icon: ERAS[s.era].icon, v: s.era * 200 },
    { icon: '🏆', v: wonders * 150 },
    { icon: '⚔️', v: s.crisesWon * 120 },
    { icon: '🛡️', v: (s.raidsWon || 0) * 60 },
    { icon: '📜', v: (s.questsDone || 0) * 40 },
  ];
  if (s.over === 'win') parts.push({ icon: '🚀', v: 2000 }, { icon: '⏳', v: yearsLeft(s) * 20 });
  const sum = parts.reduce((a, p) => a + p.v, 0);
  const total = Math.round(sum * DIFFS[s.diff].score);
  return { parts, total, lp: Math.floor(total / 150) };
}

/** 主人公が過ごした年数 */
export const age = (s) => s.tick / LIFE.ticksPerYear + (s.burn || 0);   /* 寿命で払った年も歳に数える */
export const yearsLeft = (s) => Math.max(0, Math.ceil(LIFE.years - age(s)));
export function yearText(y) {
  y = Math.round(y);
  return y < 0 ? `BC ${-y}` : `AD ${y}`;
}
