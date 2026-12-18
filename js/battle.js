// 侵攻と防衛：主人公・兵の移動、敵の進軍、塔の射撃（DOM 非依存。状態は s.units / s.foes / s.raid に持つ）
import { BUILDINGS as B, TERRAIN as T, UNITS, UNIT_OF_ERA, FOES, FOES_OF_ERA, CAMP, DIFFS, RES_KEYS, GAR_RESPAWN, ROLE, ROLE_OF, CRISES, SHIP } from './data.js';
import { recalc, log, terrR, inTerr, canAfford, season, windOf } from './sim.js';

const rnd = Math.random;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** 描画・音のための出来事（main が毎フレーム取り出す）: {t:'shot'|'hit'|'die'|'raze'|'warn'|'start'|'end'|'loot'|'down', ...} */
export const events = [];

const heroHp = (era) => Math.round(UNITS.hero.hp * Math.pow(era + 1, 1.7));
const heroDmg = (era) => UNITS.hero.dmg * Math.pow(era + 1, 1.9);
/** 塔の射程。山ぎわは高台として +0.8（最大2つ）、まわりの森は見通しをさえぎり -0.3（最大4つ） */
export const WALL_REACH = 0.5;
/** 守りの値（🛡️）は塔の威力になる：最大 +60% に向かって、上がるほど伸びがゆるむ */
export const defBoost = (s) => 1 + 0.6 * (1 - Math.exp(-Math.max(0, s.st.defense || 0) / 60));   /* 上がるほど伸びがゆるむ（守り 20 で +17%、60 で +38%、150 で +55%） */
export const BRIDGE_REACH = 0.8;
export function towerRange(s, def, x, y) {
  let mt = 0, fo = 0, wl = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
    const t = s.terrain[ny * s.w + nx];
    if (t === T.MOUNTAIN) mt++; else if (t === T.FOREST && !s.b[ny * s.w + nx]) fo++;
    const nb = s.b[ny * s.w + nx]; if (nb && (B[nb.id].wall || B[nb.id].gate)) wl++;   /* 壁の上から撃つ：となりの壁・門ごとに射程が伸びる */
  }
  mt = Math.min(2, mt); fo = Math.min(4, fo); wl = Math.min(2, wl);
  /* 橋のたもと：渡ってくる敵を見通せるので遠くまで届く */
  let br = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = s.b[(y + dy) * s.w + x + dx]; if (x + dx >= 0 && x + dx < s.w && nb && nb.id === 'bridge') br = 1; }
  return { r: Math.max(1.5, def.tw.r + mt * 0.8 - fo * 0.3 + wl * WALL_REACH + br * BRIDGE_REACH), mt, fo, wl, br };
}
/** 主人公は、その時代の部族の戦士たち（TRIBE人）と1つの部隊として動く。強さは時代の兵に合わせて上がる */
export const TRIBE = 3;
/** 部隊の強さ：その時代の兵の何体ぶんか（見た目の護衛は TRIBE 人のまま） */
export const BAND = 2;
export const tribeOf = (s) => UNITS[UNIT_OF_ERA[s.era]];
const bandDef = (s) => { const t = tribeOf(s); return { ...UNITS.hero, dmg: t.dmg * BAND, r: t.r, cd: t.cd, shot: t.shot, sp: Math.max(UNITS.hero.sp, t.sp) }; };
/** 古い時代の兵は、時代が進むごとに鍛え直されて強くなる（新しい時代の兵には及ばない） */
export const VET = 1.6;
let UNIT_ERA = null;
export function vet(s, type) {
  if (type === 'hero') return 1;
  if (!UNIT_ERA) { UNIT_ERA = {}; for (const k in B) { const d = B[k]; if (d.gar && !(UNIT_ERA[d.gar] <= d.era)) UNIT_ERA[d.gar] = d.era; } }
  return Math.pow(VET, Math.max(0, s.era - (UNIT_ERA[type] ?? s.era)));
}
export const unitMaxHp = (s, u) => (u.type === 'hero' ? heroHp(s.era) + tribeOf(s).hp * BAND : Math.round(UNITS[u.type].hp * vet(s, u.type)));
/** 兵の攻撃力（古い時代の兵の鍛え直しを含む） */
export const unitDmg = (s, type) => UNITS[type].dmg * vet(s, type);
export const bldMaxHp = (def) => def.hp || 60 * (def.era + 1) * (def.era + 1);
const passable = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.terrain[y * s.w + x] !== T.MOUNTAIN && (s.terrain[y * s.w + x] !== T.WATER || !!(s.b[y * s.w + x] && B[s.b[y * s.w + x].id].bridge));
const onRoad = (s, x, y) => { const b = s.b[Math.floor(y) * s.w + Math.floor(x)]; return b && B[b.id].road; };
/** 上を歩けて、敵が壊しにこない敷きもの（道・水路） */
const walkOn = (d) => !!(d.road || d.canal);

/** 新規開始・古いセーブの読み込み時に、戦いの状態を用意する */
export function init(s) {
  s.uid ||= 1;
  s.units ||= [];
  s.foes ||= [];
  s.raid ||= { n: 0 };
  delete s.raid.plan; s.raid.n ||= 0; s.raid.live = !!s.foes.length;
  s.camps ||= [];
  s.campIn ??= Math.max(20, CAMP.first - (s.tick || 0));
  if (!s.units.some((u) => u.type === 'hero')) {
    const h = { uid: s.uid++, type: 'hero', x: s.cx + 0.5, y: s.cy + 1.45, hp: 1 }; s.units.push(h); h.hp = unitMaxHp(s, h);
  }
  if (!s.caches) spawnCaches(s);
  recalc(s);
}
/** 未踏の地に眠る物資の山：兵が近づくと拾える。量は拾ったときの時代で増える */
export const CACHE = { food: { icon: '🍖', n: 60 }, wood: { icon: '🪵', n: 50 }, stone: { icon: '🪨', n: 40 }, gold: { icon: '💰', n: 30 }, know: { icon: '💡', n: 20 } };
export const cacheAmount = (s, k) => Math.round(CACHE[k].n * (1 + s.era) * (1 + s.era * 0.5));
function spawnCaches(s) {
  s.caches = [];
  const R = terrR(s) + 2.5, kinds = ['food', 'wood', 'stone', 'food', 'know', 'gold', 'wood', 'stone', 'stone', 'know', 'gold', 'food', 'stone', 'know'];
  let guard = 0;
  while (s.caches.length < kinds.length && guard++ < 6000) {
    const x = 1 + Math.floor(rnd() * (s.w - 2)), y = 1 + Math.floor(rnd() * (s.h - 2)), i = y * s.w + x;
    if (s.terrain[i] !== T.GRASS || s.feat[i] || s.b[i] || Math.hypot(x - s.cx, y - s.cy) < R) continue;
    if (s.caches.some((c) => Math.hypot(c.x - x - 0.5, c.y - y - 0.5) < 3.5)) continue;
    s.caches.push({ id: s.caches.length + 1, k: kinds[s.caches.length], x: x + 0.5, y: y + 0.5 });
  }
}
function pickCaches(s) {
  if (!s.caches || !s.caches.length) return;
  for (const u of s.units) {
    if (u.down) continue;
    for (let n = s.caches.length - 1; n >= 0; n--) {
      const c = s.caches[n];
      if (Math.hypot(c.x - u.x, c.y - u.y) > 0.7) continue;
      const a = cacheAmount(s, c.k); s.res[c.k] += a; s.caches.splice(n, 1);
      events.push({ t: 'cache', x: c.x, y: c.y, k: c.k, a });
      log(s, CACHE[c.k].icon, `物資を見つけた ${CACHE[c.k].icon}+${a}`, 'good');
    }
  }
}

// ---------- 兵 ----------
/** 兵の小屋：建っている小屋1つにつき兵が1体。倒れたら小屋でしばらくして戻る。小屋がなくなれば兵も去る（1秒ごと） */
function garrisons(s) {
  const at = new Map(); let changed = false;
  for (const u of s.units) if (u.home != null && !u.dead) at.set(u.home, u);
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i]; if (!b) continue;
    const d = B[b.id]; if (!d.gar) continue;
    const u = at.get(i);
    if (u) { at.delete(i); if (u.type !== d.gar) { u.type = d.gar; u.hp = unitMaxHp(s, u); } continue; }
    if (b.rt > 0) { b.rt -= 1; if (b.rt > 0) continue; }
    const x = i % s.w, y = (i / s.w) | 0, first = b.rt === undefined;
    s.units.push({ uid: s.uid++, type: d.gar, x: x + 0.5, y: y + 1.05, hp: unitMaxHp(s, { type: d.gar }), home: i });
    b.rt = 0; changed = true; events.push({ t: 'muster', x, y, type: d.gar, first });
  }
  for (const u of at.values()) { u.dead = true; changed = true; }   /* 小屋が壊れた・撤去された */
  if (changed) recalc(s);
}
/** 小屋 i の兵のようす：{ unit, wait }（wait は戻るまでの秒数） */
export function garrisonOf(s, i) { const b = s.b[i]; if (!b || !B[b.id].gar) return null; return { unit: s.units.find((u) => u.home === i && !u.dead) || null, wait: Math.ceil(b.rt || 0), type: B[b.id].gar }; }
export const army = (s) => s.units.filter((u) => u.type !== 'hero');
/** 兵の小屋のそば（2マス以内）に焚き火・神殿・病院があると、倒れた兵が半分の時間で戻る */
const REST = { campfire: 1, temple: 1, hospital: 1 };
export function restNear(s, x, y) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && REST[b.id]) return true; }
  return false;
}
/** 時代が進んだら兵の装備を新しくし、全員を回復する */
export function onEra(s) {
  for (const u of s.units) {
    u.hp = unitMaxHp(s, u);
  }
}
/** まっすぐ歩けるか：線分の上と、その左右すこし外側が通れる（角をかすめない） */
function clearLine(s, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
  if (d < 1e-6) return true;
  const n = Math.ceil(d / 0.2), px = (-dy / d) * 0.22, py = (dx / d) * 0.22;
  for (let k = 1; k <= n; k++) {
    const x = x0 + (dx * k) / n, y = y0 + (dy * k) / n;
    if (!passable(s, Math.floor(x), Math.floor(y)) || !passable(s, Math.floor(x + px), Math.floor(y + py)) || !passable(s, Math.floor(x - px), Math.floor(y - py))) return false;
  }
  return true;
}
/** 経路。水と山は通れない。届かなければ一番近いところまで。
 *  8方向（斜めは角を切らない）で最短を探し、見通せる角まで一直線に結び直すので、斜めにもまっすぐ歩く */
const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
function findPath(s, x0, y0, x1, y1) {
  const sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1), W = s.w;
  if (!passable(s, sx, sy)) return [];
  const N = W * s.h, dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const heap = [], start = sy * W + sx, goal = gy * W + gx;
  const push = (i, d) => { heap.push([d, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  dist[start] = 0; prev[start] = start; push(start, 0);
  let best = start, bd = Math.hypot(sx - gx, sy - gy);
  while (heap.length) {
    const [d0, i] = pop();
    if (done[i]) continue;
    done[i] = 1;
    const x = i % W, y = (i / W) | 0, dg = Math.hypot(x - gx, y - gy);
    if (dg < bd) { bd = dg; best = i; }
    if (i === goal) break;
    for (const [dx, dy, c] of D8) {
      const nx = x + dx, ny = y + dy;
      if (!passable(s, nx, ny)) continue;
      if (dx && dy && (!passable(s, x + dx, y) || !passable(s, x, y + dy))) continue;   /* 斜めは、両どなりが空いているときだけ */
      const j = ny * W + nx, nd = d0 + c;
      if (nd < dist[j] - 1e-6) { dist[j] = nd; prev[j] = i; push(j, nd); }
    }
  }
  const raw = [];
  for (let i = best; prev[i] !== i; i = prev[i]) raw.push([(i % W) + 0.5, ((i / W) | 0) + 0.5]);
  raw.reverse();
  // 目的地のタイルに届いたときは、押した地点そのものを終点にする
  if (best === goal) { if (raw.length) raw[raw.length - 1] = [x1, y1]; else raw.push([x1, y1]); }
  // 見通せるいちばん先の点へ結び直す
  const out = [];
  let cx = x0, cy = y0, k = 0;
  while (k < raw.length) {
    let far = k;
    for (let m = raw.length - 1; m > k; m--) if (clearLine(s, cx, cy, raw[m][0], raw[m][1])) { far = m; break; }
    out.push(raw[far]); cx = raw[far][0]; cy = raw[far][1]; k = far + 1;
  }
  return out;
}
/** 選んだ兵に移動を命じる（複数なら少しずつ散らして並べる） */
export function order(s, uids, x, y) {
  const list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  list.forEach((u, k) => {
    const ring = Math.ceil(Math.sqrt(k + 1)) - 1, a = k * 2.4;
    const tx = x + Math.cos(a) * ring * 0.32, ty = y + Math.sin(a) * ring * 0.32;
    u.path = findPath(s, u.x, u.y, passable(s, Math.floor(tx), Math.floor(ty)) ? tx : x, passable(s, Math.floor(tx), Math.floor(ty)) ? ty : y);
    u.hold = false; u.post = null; u.pat = null; u.idle = 0; u.tgt = null; u.explore = false; u.drill = 0;
  });
  return list.length;
}
/** 自動探索の入り切り：いちばん近い未踏の場所へ歩き続ける。体力が半分を切るか、行ける未踏がなくなると集落へ戻ってやめる */
export function explore(s, uids, on) {
  const list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  for (const u of list) { u.explore = on; u.tgt = null; u.post = null; u.pat = null; if (!on) u.path = null; }
  return list.length;
}
/** いちばん近い、歩いて行ける未踏のマス（なければ null） */
function nearestUnseen(s, x0, y0) {
  if (!s.seen) return null;
  const W = s.w, sx = Math.floor(x0), sy = Math.floor(y0), seenQ = new Uint8Array(W * s.h), q = [sy * W + sx];
  seenQ[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    if (!s.seen[i]) return [x + 0.5, y + 0.5];
    for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (passable(s, nx, ny) && !seenQ[j]) { seenQ[j] = 1; q.push(j); } }
  }
  return null;
}
/** 攻撃の指示：敵（foe の uid）か敵の拠点（camp）を狙わせる。倒すまで追う */
export function attack(s, uids, target) {
  const list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  for (const u of list) { u.tgt = target.foe != null ? { f: target.foe } : { cx: target.camp.x, cy: target.camp.y }; u.path = null; u.rp = 0; u.post = null; u.pat = null; u.idle = 0; }
  return list.length;
}

// ---------- 敵の進路（集落までの距離の場） ----------
const FIELD = new WeakMap();
const tileCost = (s, i) => {
  const b = s.b[i];
  if (!b) return 1;
  const d = B[b.id];
  return d.road ? 0.6 : d.canal ? 1.5 : d.fixed ? 1 : d.wall ? 6 + bldMaxHp(d) / 40 : d.tw ? 9 : 4;
};
const FIELD2 = new WeakMap();
function field(s, to = -1) {
  const C = to < 0 ? FIELD : FIELD2;
  let f = C.get(s);
  if (f && f.tick === s.tick && f.to === to) return f.d;
  const d = new Float32Array(s.w * s.h).fill(1e9), q = [to < 0 ? s.cy * s.w + s.cx : to];
  d[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy, j = ny * s.w + nx;
      if (!passable(s, nx, ny)) continue;
      const nd = d[i] + tileCost(s, j);
      if (nd < d[j] - 1e-6) { d[j] = nd; q.push(j); }
    }
  }
  C.set(s, { tick: s.tick, d, to });
  return d;
}

// ---------- 敵の拠点 ----------
// 拠点は領土の外にできて、壊されるまで敵を送り続ける。放っておくほど強くなる（lv）。
const wealth = (s) => { let a = 0, n = 0; for (const r of RES_KEYS) if (r !== 'know') { a += Math.min(1, s.res[r] / Math.max(1, s.st.store)); n++; } return a / n; };
export const campMaxHp = (era) => CAMP.hpEra[era] ?? Math.round(CAMP.hp * Math.pow(era + 1, 2.3));
export const campLv = (s, c) => Math.min(CAMP.maxLv, Math.floor((s.tick - c.born) / CAMP.grow));
const campCap = (s) => CAMP.max[s.era] + (s.diff === 2 ? 1 : 0);
function newCamp(s) {
  const d = field(s);
  for (let k = 0; k < 80; k++) {
    const a = rnd() * 6.283, R = terrR(s) + 2.5 + rnd() * (4.5 + (s.claims?.length ? 5 : 0)), x = Math.round(s.cx + Math.cos(a) * R), y = Math.round(s.cy + Math.sin(a) * R);
    if (x < 1 || y < 1 || x >= s.w - 1 || y >= s.h - 1) continue;
    const i = y * s.w + x;
    if (!passable(s, x, y) || s.b[i] || s.terrain[i] === T.WATER || d[i] > 1e8 || inTerr(s, x, y)) continue;
    if (s.camps.some((c) => Math.hypot(c.x - x, c.y - y) < 6)) continue;
    const max = campMaxHp(s.era);
    const c = { uid: s.uid++, x, y, tier: CAMP.tier[s.era], era: s.era, hp: max, max, born: s.tick, cd: s.camps.length || s.raid.n ? CAMP.wave * 0.5 : 8, guard: 0 };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * s.w + x + dx; if (s.terrain[j] === T.FOREST && !s.b[j]) { s.terrain[j] = T.GRASS; s.mapVer++; } }   /* 森を切り開いて陣取る */
    s.camps.push(c);
    events.push({ t: 'camp', x, y });
    log(s, '☠️', '敵の拠点ができた', 'bad');
    return c;
  }
  return null;
}
function spawnFoe(s, c, lv, slow) {
  const kinds = FOES_OF_ERA[s.era];
  let id = kinds[Math.floor(rnd() * kinds.length)];
  if (id === 'ram' && (lv < 2 || s.foes.filter((f) => f.type === 'ram').length >= 2)) id = kinds[0];
  if (!s.raid.n && !lv && s.era === 0) id = kinds[0];   // 最初の拠点は狼だけ
  const def = FOES[id], k = 1 + lv * CAMP.lvHp + Math.min(6, s.raid.n) * 0.03;
  s.foes.push({ uid: s.uid++, type: id, camp: c.uid, x: c.x + 0.5 + (rnd() - 0.5) * 0.9, y: c.y + 0.5 + (rnd() - 0.5) * 0.9, hp: def.hp * k, max: def.hp * k, cd: rnd() + (slow || 0), lx: (rnd() - 0.5) * 0.5, ly: (rnd() - 0.5) * 0.5, loot: 0 });
}
function camps(s, dt) {
  s.campIn -= dt;
  if (s.campIn <= 0) {
    if (s.camps.length < campCap(s) && newCamp(s)) s.campIn = CAMP.every[0] + rnd() * (CAMP.every[1] - CAMP.every[0]);
    else s.campIn = 20;
  }
  const diff = [0.7, 1, 1.35][s.diff] ?? 1, rich = wealth(s) > 0.6 ? 1 : 0;
  for (const c of s.camps) {
    const lv = campLv(s, c), mine = s.foes.filter((f) => f.camp === c.uid).length;
    c.guard = Math.max(0, c.guard - dt);
    // 兵が近づくと、守りの敵が飛び出してくる
    const near = s.units.some((u) => !u.down && Math.hypot(u.x - c.x - 0.5, u.y - c.y - 0.5) <= 3.2);
    c.alert = near;
    if (near && c.guard <= 0 && mine < CAMP.alive) { c.guard = CAMP.guardEvery; const n = Math.max(1, Math.round((1 + lv * 0.6 + s.era * 0.25) * diff)); for (let k = 0; k < n; k++) spawnFoe(s, c, lv); events.push({ t: 'wave', x: c.x, y: c.y, n, guard: true }); }
    c.cd -= dt;
    if (c.cd > 0) continue;
    c.cd = CAMP.wave * (0.85 + rnd() * 0.3);
    const n = Math.min(CAMP.alive - mine, Math.max(1, Math.round((CAMP.squad[0] + lv * CAMP.squad[1] + s.era * CAMP.squad[2] + rich) * diff)));
    if (n <= 0) continue;
    for (let k = 0; k < n; k++) spawnFoe(s, c, lv, k * 0.25);
    events.push({ t: 'wave', x: c.x, y: c.y, n });
  }
}
function hurtCamp(s, c, dmg) {
  if (c.dead) return;
  c.hp -= dmg; c.hit = s.tick;
  if (c.hp > 0) return;
  c.dead = true;
  const lv = campLv(s, c), gold = Math.round(CAMP.gold * Math.pow(c.era + 1, 2.2) * (1 + lv * 0.35));
  s.res.gold += gold;
  s.raid.n++; s.raidsWon = (s.raidsWon || 0) + 1;
  // 拠点を失った敵は逃げ散る
  for (const f of s.foes) if (f.camp === c.uid) { f.rout = true; }
  log(s, '🛡️', `敵の拠点を壊した 💰+${gold}`, 'good');
  events.push({ t: 'campDown', x: c.x, y: c.y, tier: c.tier, gold });
  s.campIn = Math.max(s.campIn, CAMP.every[0] * 0.6);
}
/** 表示用：それぞれの拠点から集落まで、敵が歩く道すじ（マスの並び） */
const ROUTES = new WeakMap();
export function foeRoutes(s) {
  /* 盤面（建物の並び・拠点）が変わったときだけ引き直す。マウスを動かすたびに全マップを計算しない */
  let sig = s.mapVer * 31; for (const c of s.camps || []) sig = (sig * 33 + c.x * 131 + c.y) | 0; for (let i = 0; i < s.b.length; i++) if (s.b[i]) { const id = s.b[i].id; sig = (sig * 33 + i) | 0; for (let k = 0; k < id.length; k++) sig = (sig * 31 + id.charCodeAt(k)) | 0; }
  const c0 = ROUTES.get(s); if (c0 && c0.sig === sig) return c0.out;
  FIELD.delete(s); FIELD2.delete(s);   /* 建てた直後でも、いまの配置で引き直す */
  const d = field(s), out = [];
  for (const c of s.camps || []) {
    let x = c.x, y = c.y;
    for (let k = 0; k < 90 && !(x === s.cx && y === s.cy); k++) {
      let bi = -1, bv = d[y * s.w + x];
      for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const v = d[ny * s.w + nx]; if (v < bv) { bv = v; bi = ny * s.w + nx; } }
      if (bi < 0) break;
      x = bi % s.w; y = (bi / s.w) | 0;
      const b = s.b[bi];
      out.push([x, y, !!(b && !walkOn(B[b.id]))]);   /* 3つめ：建物にぶつかるマス（壊しにくる） */
    }
  }
  ROUTES.set(s, { sig, out });
  return out;
}
/** 表示用：拠点と敵の数、集落にいちばん近い拠点 */
export function raidInfo(s) {
  const cs = s.camps || [];
  if (!cs.length && !s.foes?.length) return null;
  let near = null, bd = 1e9;
  for (const c of cs) { const d = Math.hypot(c.x - s.cx, c.y - s.cy); if (d < bd) { bd = d; near = c; } }
  const f = s.foes[0];
  return { camps: cs, foes: s.foes.length, live: s.foes.length > 0, x: near ? near.x : Math.floor(f.x), y: near ? near.y : Math.floor(f.y), near };
}

// ---------- 戦い ----------
/** 兵の役割（data.js の ROLE）：近接は打たれ強い／騎馬・車両は飛び道具の敵に強い／攻城は拠点に強く、まわりも巻き込む */
export const roleOf = (type) => ROLE_OF[type] || null;
/** 飛び道具の兵は、壁・門のとなり（斜めも）にいると物陰から撃つ：射程 +1、受ける傷 6 割 */
export function covered(s, u) {
  if (roleOf(u.type) !== 'ranged') return false;
  const x = Math.floor(u.x), y = Math.floor(u.y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const nb = s.b[ny * s.w + nx]; if (nb && B[nb.id].wall) return true; }
  return false;
}
/** 飛び道具の兵は、山のとなり（斜めも）にいると高台から撃つ：射程 +1（物陰とは重ならず、どちらか一方） */
export function highGround(s, u) {
  if (roleOf(u.type) !== 'ranged') return false;
  const x = Math.floor(u.x), y = Math.floor(u.y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; if (s.terrain[ny * s.w + nx] === T.MOUNTAIN) return true; }
  return false;
}
export function hurtUnit(s, u, dmg) {
  if (roleOf(u.type) === 'melee') dmg *= ROLE.melee.guard;
  else if (covered(s, u)) dmg *= ROLE.ranged.cover;
  u.hp -= dmg;
  if (u.hp > 0) return;
  if (u.type === 'hero') { u.down = 40; u.hp = 0; u.path = null; events.push({ t: 'down', x: u.x, y: u.y }); log(s, '🧑‍🔬', '主人公が倒れた', 'bad'); }
  else { u.dead = true; events.push({ t: 'die', x: u.x, y: u.y, foe: false }); const hb = u.home != null && s.b[u.home]; if (hb && B[hb.id].gar) hb.rt = Math.round(GAR_RESPAWN * (restNear(s, u.home % s.w, (u.home / s.w) | 0) ? 0.5 : 1)); }
}
function hurtFoe(s, f, dmg) {
  if (f.dead) return;
  f.hp -= dmg;
  if (f.hp <= 0) { f.dead = true; s.raid.killed = (s.raid.killed || 0) + 1; events.push({ t: 'die', x: f.x, y: f.y, foe: true }); }
}
/**
 * 火事。建物がくっついて建っていると燃え移る。道・壁・水は火を止める。
 * 水辺の建物はすぐ消え、主人公や兵が近くにいれば消し止める。夏は起きやすく、冬は起きにくい。
 */
// 現代以降の施設（鉄とコンクリート）は燃えない。住宅はどの時代でも燃える
/** 十字砲火：2 つの塔が within 秒のうちに同じ敵を撃つと、その敵は hold 秒のあいだ足が slow 倍になる */
export const CROSS = { within: 1.6, hold: 2.2, slow: 0.45 };
/** 置こうとしている塔と射程が重なる、ほかの塔の数（十字砲火になる相手） */
export function crossWith(s, def, x, y) {
  if (!def.tw) return 0;
  const r = towerRange(s, def, x, y).r; let n = 0;
  for (let i = 0; i < s.b.length; i++) { const o = s.b[i], od = o && B[o.id === 'site' ? o.of : o.id]; if (!od || !od.tw) continue; const ox = i % s.w, oy = (i / s.w) | 0; if (ox === x && oy === y) continue; if (Math.hypot(ox - x, oy - y) <= r + towerRange(s, od, ox, oy).r - 1) n++; }
  return n;
}
/** 火と風：風下へは移りやすく、風上へは移りにくい。火の粉は風下へ 1 マス飛びこえる */
export const FIRE_WIND = { down: 2.2, up: 0.4, jump: 0.025 };
const burnable = (def) => !def.road && !def.canal && !def.wall && !def.tw && !def.fixed && !def.well && !def.levee && def.cat !== 'wonder' && (def.era < 5 || def.cat === 'house');
export const WELL_R = 2;
/** 井戸がまわり2マス以内にあるか */
export function watered(s, x, y) {
  for (let dy = -WELL_R; dy <= WELL_R; dy++) for (let dx = -WELL_R; dx <= WELL_R; dx++) { const nx = x + dx, ny = y + dy; if (dx * dx + dy * dy > 6.3 || nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && B[b.id].well) return true; }
  return false;
}
/** 火が移りうる、となりの建物の数（建設の判断用） */
export function fireRisk(s, def, x, y) {
  if (!burnable(def) || watered(s, x, y)) return 0;
  let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (b && burnable(B[b.id])) n++; }
  return n;
}
/** 落雷：井戸に守られていない建物のどれかに火がつく。雨の中なので短く燃える。火がついたマスを返す */
export function strike(s) {
  const c = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && !b.fire && burnable(B[b.id]) && !watered(s, i % s.w, (i / s.w) | 0)) c.push(i); }
  if (c.length < 4) return -1;
  const i = c[Math.floor(rnd() * c.length)], x = i % s.w, y = (i / s.w) | 0;
  // 3マス以内に塔があれば、塔が雷を引き受ける（火事にならない）
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const nx = x + dx, ny = y + dy; if (dx * dx + dy * dy > 10 || nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
    const b = s.b[ny * s.w + nx]; if (b && B[b.id].tw) { events.push({ t: 'rod', x: nx, y: ny }); return -1; }
  }
  if (!ignite(s, i)) return -1;
  s.b[i].fire = 7;
  log(s, '⚡', '落雷', 'bad');
  return i;
}
export function ignite(s, i) {
  const b = s.b[i];
  if (!b || b.fire || !burnable(B[b.id]) || s.tick - (b.burnt ?? -999) < 90) return false;
  b.fire = 14;
  events.push({ t: 'fire', x: i % s.w, y: (i / s.w) | 0 });
  return true;
}
function fires(s, dt) {
  const se = season(s);
  s.fireIn = (s.fireIn ?? 150 + rnd() * 150) - dt * [1, 2.5, 1, 0.4][se];
  if (s.fireIn <= 0) {
    s.fireIn = 140 + rnd() * 160;
    const c = []; for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && !b.fire && burnable(B[b.id]) && B[b.id].cat === 'house') c.push(i); }
    if (c.length >= 4 && ignite(s, c[Math.floor(rnd() * c.length)])) log(s, '🔥', '火事だ', 'bad');
  }
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i];
    if (!b || !b.fire) continue;
    const x = i % s.w, y = (i / s.w) | 0, wind = windOf(s);
    let wet = watered(s, x, y) ? 3 : s.rainy ? 2 : 1, open = 0;   // 雨の日は火が早く消える
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const j = ny * s.w + nx;
      if ((s.terrain[j] === T.WATER && !s.b[j]) || (s.b[j] && s.b[j].wet)) wet = Math.max(wet, 2.5);   /* 水辺・水の流れる水路のとなりは早く消える */
      else if (s.terrain[j] !== T.MOUNTAIN && (!s.b[j] || s.b[j].id === 'road' || B[s.b[j].id].canal)) open++;   // 住民が消火に入れる側
      else if (rnd() < 0.06 * dt * (dx === wind[0] && dy === wind[1] ? FIRE_WIND.down : dx === -wind[0] && dy === -wind[1] ? FIRE_WIND.up : 1) && !watered(s, nx, ny)) ignite(s, j);
    }
    /* 火の粉：風下へ 1 マス飛びこえて移る（あいだが空き地でも） */
    { const jx = x + wind[0] * 2, jy = y + wind[1] * 2; if (jx >= 0 && jy >= 0 && jx < s.w && jy < s.h && rnd() < FIRE_WIND.jump * dt * (s.rainy ? 0.3 : 1)) { const j = jy * s.w + jx, mid = (y + wind[1]) * s.w + x + wind[0], mb = s.b[mid]; if (s.b[j] && !s.b[j].fire && s.terrain[mid] !== T.MOUNTAIN && !(s.terrain[mid] === T.WATER) && !(mb && (mb.wet || B[mb.id].wall)) && !watered(s, jx, jy) && ignite(s, j)) events.push({ t: 'ember', x, y, tx: jx, ty: jy }); } }
    const help = s.units.some((u) => !u.down && Math.hypot(u.x - x - 0.5, u.y - y - 0.5) <= 1.8) ? 5 : 1;
    const room = open >= 2;   // 二方が空いていれば、住民の消火が間に合う
    b.fire -= dt * wet * help * (room ? 1.5 : 1);
    if (open) { b.spl = (b.spl || 0) + dt; if (b.spl > 1.1) { b.spl = 0; events.push({ t: 'splash', x, y }); } }
    if (b.fire <= 0) { delete b.fire; b.burnt = s.tick; if (help > 1 || wet > 1) events.push({ t: 'doused', x, y }); continue; }
    hurtBld(s, i, bldMaxHp(B[b.id]) * 0.1 * dt, true);
  }
}
export function hurtBld(s, i, dmg, burn) {
  if (s.b[i] && B[s.b[i].id].part) i = s.cy * s.w + s.cx;   /* 集落の端を叩かれたら、集落そのものが傷む */
  const b = s.b[i];
  if (!b) return;
  const def = B[b.id];
  b.hp = (b.hp ?? bldMaxHp(def)) - dmg;
  b.hit = s.tick;
  if (b.hp > 0) return;
  if (def.fixed) { if (!b.breach) { b.breach = 1; events.push({ t: 'breach', x: s.cx, y: s.cy }); log(s, '🏕️', '集落の守りが破られた。資源と人が奪われる', 'bad'); } b.hp = 0; return; }   /* 集落は壊れない：守りが破られ、略奪が始まる */
  s.b[i] = null;
  if (!burn && def.housing && s.pop > 3) s.pop = Math.max(3, s.pop - Math.ceil(def.housing * 0.5));   /* 家を壊されると、住んでいた人の半分を失う */
  events.push({ t: 'raze', x: i % s.w, y: (i / s.w) | 0, id: b.id, burn: !!burn });
  log(s, '🔥', `${def.name} が${burn ? '焼け落ちた' : '壊された'}`, 'bad');
  recalc(s);
  FIELD.delete(s); FIELD2.delete(s);
}
/** 集落に取りついた敵が資源と人をさらっていく */
function loot(s, f) {
  for (const r of RES_KEYS) if (r !== 'know') s.res[r] -= Math.min(s.res[r], Math.max(1, s.res[r] * 0.02));
  f.loot++;
  f.cd = Math.max(f.cd, CAMP.lootCd);                         // 奪うのには手間がかかる
  if (f.loot % CAMP.lootKill === 0 && s.pop > 0) s.pop -= 1;   // 追い払わないかぎり、人がさらわれ続ける
  events.push({ t: 'loot', x: s.cx, y: s.cy });
}
const nearCamp = (s, x, y, r) => { let best = null, bd = r; for (const c of s.camps) { if (c.dead) continue; const d = Math.hypot(c.x + 0.5 - x, c.y + 0.5 - y); if (d < bd) { bd = d; best = c; } } return best; };
const nearest = (list, x, y, r, skip) => {
  let best = null, bd = r;
  for (const o of list) {
    if (o.dead || o.down || (skip && skip(o))) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
};
/** 敵が建物に気づく距離（マス） */
export const SIGHT = 2.6;
/** (x,y) から建物のマス (tx,ty) まで、山・水・ほかの建物にさえぎられずに歩けるか */
function clearTo(s, x, y, tx, ty) {
  const ex = tx + 0.5, ey = ty + 0.5, n = Math.ceil(Math.hypot(ex - x, ey - y) / 0.25);
  for (let k = 1; k < n; k++) { const gx = Math.floor(x + (ex - x) * k / n), gy = Math.floor(y + (ey - y) * k / n); if (gx === tx && gy === ty) break; if (!passable(s, gx, gy)) return false; const q = s.b[gy * s.w + gx]; if (q && !walkOn(B[q.id])) return false; }
  return true;
}
function walk(s, o, tx, ty, sp, dt) {
  const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
  if (d < 1e-4) return true;
  const st = sp * (o.pin > 0 ? CROSS.slow : 1) * (onRoad(s, o.x, o.y) ? 1.6 : 1) * dt;
  o.a = Math.atan2(dx, dy);
  if (d <= st) { o.x = tx; o.y = ty; return true; }
  const nx = o.x + (dx / d) * st, ny = o.y + (dy / d) * st;
  if (!o.fly && !passable(s, Math.floor(nx), Math.floor(ny))) return true;
  o.x = nx; o.y = ny;
  return false;
}

const TOWERS = new WeakMap();
function towers(s) {
  let t = TOWERS.get(s);
  if (t && t.tick === s.tick) return t.list;
  const list = [];
  for (let i = 0; i < s.b.length; i++) if (s.b[i] && B[s.b[i].id].tw) list.push(i);
  const cd = t ? t.cd : new Map();
  TOWERS.set(s, { tick: s.tick, list, cd });
  return list;
}

/** dt 秒ぶん戦いを進める（ゲーム内の秒。1 tick = 1 秒） */
/** 大侵攻の入り口を二つ決める（集落から歩いて届く、領土の外の地点） */
function hordeGates(s) {
  const d = field(s), out = [], a0 = rnd() * 6.283;
  for (const da of [0, 1.7 + rnd() * 1.4]) {
    let best = null;
    for (let k = 0; k < 40 && !best; k++) {
      const a = a0 + da + (rnd() - 0.5) * (k < 10 ? 0.5 : 1.6), R = terrR(s) + 2.2 + Math.min(4, k * 0.12),   /* 領土のすぐ外：見えるところから来る */ x = Math.round(s.cx + Math.cos(a) * R), y = Math.round(s.cy + Math.sin(a) * R);
      if (x < 1 || y < 1 || x >= s.w - 1 || y >= s.h - 1) continue;
      const i = y * s.w + x;
      if (!passable(s, x, y) || s.b[i] || s.terrain[i] === T.WATER || d[i] > 1e8 || inTerr(s, x, y)) continue;
      best = { x, y };
    }
    if (best) out.push(best);
  }
  return out;
}
/** 大侵攻（時代の危機）：予告した入り口から大軍を出し、全滅させたか・時間切れかを見る */
function horde(s) {
  const c = s.crises && s.crises[0], def = c && CRISES[c.i];
  if (def && def.horde && !c.from && c.at - s.tick < 90) { c.from = hordeGates(s); if (c.from.length) events.push({ t: 'gates', gates: c.from }); }
  /* 時空船の組み立て：始めるたびに二方から大軍（段階ごとに増える） */
  if (s.shipRaid && s.shipRaid.want) {
    s.shipRaid.want = false;
    const gates = hordeGates(s), diff = [0.7, 1, 1.35][s.diff] ?? 1, kinds = FOES_OF_ERA[s.era].filter((q) => q !== 'ram'), per = Math.round((SHIP.raid.n + s.shipRaid.stage * SHIP.raid.perStage) * diff);
    let n = 0;
    for (const g of gates) for (let k = 0; k < per; k++) { const id = kinds[k % kinds.length], fd = FOES[id]; s.foes.push({ uid: s.uid++, type: id, camp: -1, ship: true, x: g.x + 0.5 + (rnd() - 0.5) * 1.6, y: g.y + 0.5 + (rnd() - 0.5) * 1.6, hp: fd.hp * SHIP.raid.hp, max: fd.hp * SHIP.raid.hp, cd: rnd() + k * 0.3, lx: (rnd() - 0.5) * 0.5, ly: (rnd() - 0.5) * 0.5, loot: 0 }); n++; }
    s.shipRaid.gates = gates; s.shipRaid.until = s.tick + 12;
    if (n) events.push({ t: 'horde', gates, n, ship: true });
  }
  const h = s.horde;
  if (!h || h.done) return;
  if (h.want) {
    h.want = false;
    const H = def.horde, gates = c.from && c.from.length ? c.from : hordeGates(s), diff = [0.7, 1, 1.35][s.diff] ?? 1, kinds = FOES_OF_ERA[s.era];
    const per = Math.max(3, Math.round((H.n + s.era * H.perEra) * diff));
    h.n = 0; h.until = s.tick + H.time; h.gates = gates;
    for (const g of gates) for (let k = 0; k < per; k++) {
      const id = k === per - 1 && kinds.includes('ram') ? 'ram' : kinds.filter((q) => q !== 'ram')[k % kinds.filter((q) => q !== 'ram').length], fd = FOES[id];
      s.foes.push({ uid: s.uid++, type: id, camp: -1, horde: true, x: g.x + 0.5 + (rnd() - 0.5) * 1.6, y: g.y + 0.5 + (rnd() - 0.5) * 1.6, hp: fd.hp * H.hp, max: fd.hp * H.hp, cd: rnd() + k * 0.3, lx: (rnd() - 0.5) * 0.5, ly: (rnd() - 0.5) * 0.5, loot: 0 });
      h.n++;
    }
    if (!h.n) { h.done = 'ok'; return; }
    events.push({ t: 'horde', gates, n: h.n });
  }
  h.left = s.foes.filter((f) => f.horde && !f.dead).length;
  if (!h.left) h.done = 'ok';
  else if (s.tick >= h.until) { h.done = 'fail'; for (const f of s.foes) if (f.horde) f.rout = true; }
}
export function step(s, dt) {
  if (!s.units) init(s);
  s.garT = (s.garT || 0) + dt; if (s.garT >= 1) { s.garT -= 1; garrisons(s); }
  const r = s.raid, hero = s.units.find((u) => u.type === 'hero');
  camps(s, dt);
  horde(s);
  const live = s.foes.some((f) => !f.rout && inTerr(s, Math.floor(f.x), Math.floor(f.y)));   /* 領土に踏み込まれている間が「戦い」 */
  if (live !== !!r.live) { r.live = live; events.push({ t: live ? 'start' : 'end', win: true }); }

  pickCaches(s);
  const weak = s.unpaid ? 0.5 : 1;
  const lead = (x, y) => (hero && !hero.down && Math.hypot(hero.x - x, hero.y - y) <= 2.5 ? 1.5 : 1);
  const calm = !s.foes.length;

  // 主人公と兵
  for (const u of s.units) {
    const def = u.type === 'hero' ? bandDef(s) : vet(s, u.type) === 1 ? UNITS[u.type] : { ...UNITS[u.type], dmg: unitDmg(s, u.type) }, max = unitMaxHp(s, u);
    if (u.down) { u.down -= dt; if (u.down <= 0) { u.down = 0; u.hp = max * 0.5; u.x = s.cx + 0.5; u.y = s.cy + 1.45; events.push({ t: 'up', x: u.x, y: u.y }); } continue; }
    if (calm && u.hp < max) u.hp = Math.min(max, u.hp + max * 0.03 * dt);
    /* 衛生兵：まわりの傷ついた味方を治す */
    if (def.heal) for (const o of s.units) { if (o === u || o.down || o.dead) continue; const om = unitMaxHp(s, o); if (o.hp < om && Math.hypot(o.x - u.x, o.y - u.y) <= 1.8) o.hp = Math.min(om, o.hp + def.heal * dt); }
    u.cd = Math.max(0, (u.cd || 0) - dt);
    u.act = 'idle';
    // 指示された的：届くまで道をたどって追い、届いたらそれだけを攻める
    let tf = null, tc = null;
    if (u.tgt) {
      if (u.tgt.f != null) tf = s.foes.find((q) => q.uid === u.tgt.f && !q.dead) || null; else tc = s.camps.find((c) => !c.dead && c.x === u.tgt.cx && c.y === u.tgt.cy) || null;
      if (!tf && !tc) { u.tgt = null; u.path = null; u.post = [u.x, u.y]; }
      else {
        const gx = tf ? tf.x : tc.x + 0.5, gy = tf ? tf.y : tc.y + 0.5;
        if (Math.hypot(gx - u.x, gy - u.y) <= def.r + (covered(s, u) || highGround(s, u) ? ROLE.ranged.reach : 0) + (tc ? 0.45 : 0)) u.path = null;
        else { u.rp = (u.rp || 0) - dt; if (u.rp <= 0) { u.rp = 0.7; u.path = findPath(s, u.x, u.y, gx, gy); } }
      }
    }
    // 自動探索：道がなく、近くに敵もいなければ、次の未踏の場所へ
    if (u.explore && !u.tgt) {
      if (u.hp < max * 0.5) { u.explore = false; u.path = findPath(s, u.x, u.y, s.cx + 0.5, s.cy + 1.5); events.push({ t: 'exploreEnd', why: 'hurt' }); }
      else if (!(u.path && u.path.length) && !nearest(s.foes, u.x, u.y, 3)) {
        const g = nearestUnseen(s, u.x, u.y);
        if (g) u.path = findPath(s, u.x, u.y, g[0], g[1]);
        else { u.explore = false; u.path = findPath(s, u.x, u.y, s.cx + 0.5, s.cy + 1.5); events.push({ t: 'exploreEnd', why: 'done' }); }
      }
      /* 歩いている途中でも、敵が近づいたら立ち止まって戦う */
      if (u.path && u.path.length && nearest(s.foes, u.x, u.y, Math.max(2, def.r + 0.5))) u.path = null;
    }
    if (u.path && u.path.length) {
      u.act = 'walk';
      if (walk(s, u, u.path[0][0], u.path[0][1], def.sp, dt)) u.path.shift();
      continue;
    }
    const cov = covered(s, u) || highGround(s, u) ? ROLE.ranged.reach : 0;
    let f = tf || (tc ? null : nearest(s.foes, u.x, u.y, Math.max(3, def.r + 0.8 + cov)));
    let camp = tc;
    if (camp) f = { x: camp.x + 0.5, y: camp.y + 0.5 };
    if (!f) { camp = nearCamp(s, u.x, u.y, Math.max(3, def.r + 0.8 + cov)); if (camp) f = { x: camp.x + 0.5, y: camp.y + 0.5 }; }
    if (!f) {
      // 平時の見回り：兵は持ち場（最後に止まった場所）のまわりを、ときどき歩いて回る
      if (!calm || u.type === 'hero') { u.pat = null; continue; }
      u.post ||= [u.x, u.y];
      if (u.pat) { u.act = 'walk'; if (walk(s, u, u.pat[0], u.pat[1], def.sp * 0.45, dt)) { u.pat = null; u.idle = 0; u.wait = 4 + rnd() * 7; if (u.home != null && rnd() < 0.55) u.drill = 1.8 + rnd() * 1.6; } continue; }
      /* 稽古：小屋の兵は、見回りの合間に小屋へ向かって素振りや的当てをする */
      if (u.drill > 0) { u.drill -= dt; const hx = (u.home % s.w) + 0.5, hy = ((u.home / s.w) | 0) + 0.5; if (Math.hypot(hx - u.x, hy - u.y) < 3) { u.a = Math.atan2(hx - u.x, hy - u.y); u.act = 'attack'; continue; } u.drill = 0; }
      u.idle = (u.idle || 0) + dt;
      if (u.idle > (u.wait ?? 3 + rnd() * 6)) {
        const a = rnd() * 6.283, r = 0.6 + rnd() * 1.1, tx = u.post[0] + Math.cos(a) * r, ty = u.post[1] + Math.sin(a) * r;
        const free = (x, y) => passable(s, Math.floor(x), Math.floor(y)) && !(s.b[Math.floor(y) * s.w + Math.floor(x)] && !walkOn(B[s.b[Math.floor(y) * s.w + Math.floor(x)].id]));
        if (free(tx, ty) && free((tx + u.x) / 2, (ty + u.y) / 2)) u.pat = [tx, ty]; else u.idle = 0;
      }
      continue;
    }
    u.pat = null;
    const d = Math.hypot(f.x - u.x, f.y - u.y);
    u.a = Math.atan2(f.x - u.x, f.y - u.y);
    if (d > def.r + cov + (camp ? 0.45 : 0)) { u.act = 'walk'; walk(s, u, f.x, f.y, def.sp, dt); continue; }
    u.act = 'attack';
    if (u.cd <= 0) {
      u.cd = def.cd;
      const dmg = (u.type === 'hero' ? def.dmg : def.dmg * lead(u.x, u.y)) * weak;   /* 主人公の部隊は、率いている部族が戦う */
      const role = roleOf(u.type);
      if (camp) hurtCamp(s, camp, dmg * (role === 'siege' ? ROLE.siege.camp : 1));
      else {
        hurtFoe(s, f, dmg * (role === 'mounted' && FOES[f.type].r > 1 ? ROLE.mounted.vsRanged : 1));
        if (role === 'siege') { let hit = 0; for (const o of s.foes) if (o !== f && !o.dead && Math.hypot(o.x - f.x, o.y - f.y) < ROLE.siege.blast) { hurtFoe(s, o, dmg * ROLE.siege.splash); hit++; } if (hit) events.push({ t: 'blast', x: f.x, y: f.y }); }
      }
      events.push({ t: 'shot', kind: def.shot || 'melee', x: u.x, y: u.y, tx: f.x, ty: f.y, h: 0.12, camp: !!camp });
    }
  }

  // 敵
  const fd0 = s.foes.length ? field(s) : null;
  /* 船を狙う敵は、集落ではなく宇宙センターへ向かう */
  const sci = s.foes.some((f) => f.ship && !f.dead) ? s.b.findIndex((q) => q && q.id === 'spacecenter') : -1, fdS = sci >= 0 ? field(s, sci) : null;
  for (const f of s.foes) {
    if (f.dead) continue;
    const toShip = !!(f.ship && fdS && (FOES[f.type].fly || fdS[Math.floor(f.y) * s.w + Math.floor(f.x)] < 1e8)), fd = toShip ? fdS : fd0;   /* 歩いて届かないなら集落へ */
    const def = FOES[f.type];
    f.fly = def.fly;
    f.cd = Math.max(0, f.cd - dt);
    f.act = 'walk';
    if (f.rout) { const dx = f.x - s.cx - 0.5, dy = f.y - s.cy - 0.5, d = Math.hypot(dx, dy) || 1; f.fly = true; walk(s, f, f.x + dx / d * 3, f.y + dy / d * 3, def.sp * 1.5, dt); f.fly = def.fly; f.rt = (f.rt || 0) + dt; if (f.rt > 7 || f.x < 0.5 || f.y < 0.5 || f.x > s.w - 0.5 || f.y > s.h - 0.5) f.dead = true; continue; }
    // 近くの兵を優先して襲う
    const u = nearest(s.units, f.x, f.y, Math.max(1.5, def.r));
    if (u) {
      const d = Math.hypot(u.x - f.x, u.y - f.y);
      f.a = Math.atan2(u.x - f.x, u.y - f.y);
      if (d > def.r) { walk(s, f, u.x, u.y, def.sp, dt); continue; }
      f.act = 'attack';
      if (f.cd <= 0) { f.cd = def.cd; hurtUnit(s, u, def.dmg); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: u.x, ty: u.y, h: def.fly ? 0.3 : 0.12, foe: true }); }
      continue;
    }
    // 開拓地が近くにあれば、寄り道して壊しにいく（領土を削りにくる）
    { let oc = null, od = 3.2;
      for (const c of s.claims || []) { const d = Math.hypot(c[0] + 0.5 - f.x, c[1] + 0.5 - f.y); if (d < od) { od = d; oc = c; } }
      if (oc) {
        const px = oc[0] + 0.5, py = oc[1] + 0.5;
        f.a = Math.atan2(px - f.x, py - f.y);
        if (od <= Math.max(0.95, def.r)) { f.act = 'attack'; if (f.cd <= 0) { f.cd = def.cd; hurtBld(s, oc[1] * s.w + oc[0], def.bd); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: px, ty: py, h: def.fly ? 0.3 : 0.12, foe: true, bld: true }); } }
        else { const fl = f.fly; f.fly = true; walk(s, f, px, py, def.sp, dt); f.fly = fl; }
        continue;
      } }
    const cx = Math.floor(f.x), cy = Math.floor(f.y);
    /* 目についた建物を先に壊す：まわり SIGHT マスの建物のうち、いちばん近いもの（道・水路・集落は除く。集落は最後） */
    if (!toShip) { let bt = -1, bd2 = SIGHT + 0.01;
      for (let yy = Math.max(0, cy - 3); yy <= Math.min(s.h - 1, cy + 3); yy++) for (let xx = Math.max(0, cx - 3); xx <= Math.min(s.w - 1, cx + 3); xx++) { const q = s.b[yy * s.w + xx]; if (!q || walkOn(B[q.id]) || B[q.id].fixed || B[q.id].part || B[q.id].bridge) continue; const d = Math.hypot(xx + 0.5 - f.x, yy + 0.5 - f.y); if (d < bd2 && (def.fly || clearTo(s, f.x, f.y, xx, yy))) { bd2 = d; bt = yy * s.w + xx; } }
      if (bt >= 0) { const px = (bt % s.w) + 0.5, py = ((bt / s.w) | 0) + 0.5;
        f.a = Math.atan2(px - f.x, py - f.y);
        if (bd2 <= Math.max(0.95, def.r)) { f.act = 'attack'; if (f.cd <= 0) { f.cd = def.cd; hurtBld(s, bt, def.bd); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: px, ty: py, h: def.fly ? 0.3 : 0.12, foe: true, bld: true }); } }
        else { const fl = f.fly; f.fly = true; walk(s, f, px, py, def.sp, dt); f.fly = fl; }
        continue; } }
    let tx = toShip ? sci % s.w : s.cx, ty = toShip ? (sci / s.w) | 0 : s.cy;
    if (!def.fly) {
      // 距離の場を下る
      let bi = -1, bv = fd[cy * s.w + cx] ?? 1e9;
      /* 斜めにも下る（両どなりが通れて、建物でふさがれていないときだけ。角は切らない） */
      const openT = (x, y) => passable(s, x, y) && !(s.b[y * s.w + x] && !walkOn(B[s.b[y * s.w + x].id]));
      for (const [dx, dy] of D8) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
        if (dx && dy && (!openT(cx + dx, cy) || !openT(cx, cy + dy) || !openT(nx, ny))) continue;
        const v = fd[ny * s.w + nx];
        if (v < bv) { bv = v; bi = ny * s.w + nx; }
      }
      if (bi >= 0) { tx = bi % s.w; ty = (bi / s.w) | 0; }
    }
    const ti = ty * s.w + tx, tb = s.b[ti], atCenter = tx === s.cx && ty === s.cy;
    const px = tx + 0.5 + (atCenter || (tb && !walkOn(B[tb.id])) ? 0 : f.lx), py = ty + 0.5 + (atCenter || (tb && !walkOn(B[tb.id])) ? 0 : f.ly);
    const atShip = toShip && ti === sci;
    const block = tb && !walkOn(B[tb.id]) && (!def.fly || atCenter || atShip);
    if (block && Math.hypot(px - f.x, py - f.y) <= Math.max(0.95, def.r)) {
      f.act = 'attack';
      f.a = Math.atan2(px - f.x, py - f.y);
      if (f.cd <= 0) {
        f.cd = def.cd;
        if (atCenter) { const cb = s.b[ti]; if (cb && (cb.hp ?? 1) > 0) { if (cb.hp == null) events.push({ t: 'siege', x: s.cx, y: s.cy }); hurtBld(s, ti, def.bd); } else loot(s, f); }   /* まず集落の守り（HP）を削り、破ってから奪う */
        else if (!atShip) hurtBld(s, ti, def.bd);   /* 宇宙センターは壊さない：取り囲んで組み立てを止める */
        events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: px, ty: py, h: def.fly ? 0.3 : 0.12, foe: true, bld: true });
      }
    } else walk(s, f, px, py, def.sp, dt);
  }

  // 塔
  if (s.foes.length) {
    const tw = towers(s), cds = TOWERS.get(s).cd;
    for (const f of s.foes) { if (f.pin > 0) f.pin -= dt; if (f.twT != null) f.twT += dt; }
    for (const i of tw) {
      const b = s.b[i];
      if (!b) continue;
      const def = B[b.id], x = (i % s.w) + 0.5, y = ((i / s.w) | 0) + 0.5;
      const cd = (cds.get(i) || 0) - dt;
      if (cd > 0) { cds.set(i, cd); continue; }
      const f = nearest(s.foes, x, y, towerRange(s, def, i % s.w, (i / s.w) | 0).r);
      if (!f) { cds.set(i, 0); continue; }
      const k = weak * lead(x, y) * (def.power < 0 ? (b.nowire ? 0.3 : Math.max(0.3, s.st.pr)) : 1) * defBoost(s);   /* 電気の届かない機銃塔は 3 割 */
      cds.set(i, def.tw.cd / (lead(x, y) > 1 ? 1.15 : 1));
      if (def.tw.splash) { for (const o of s.foes) if (Math.hypot(o.x - f.x, o.y - f.y) <= def.tw.splash) hurtFoe(s, o, def.tw.dmg * k * (o === f ? 1 : 0.6)); }
      else hurtFoe(s, f, def.tw.dmg * k);
      events.push({ t: 'shot', kind: def.tw.shot, x, y, tx: f.x, ty: f.y, h: 0.6, tower: i, fly: f.fly });
      /* 十字砲火：別の塔が続けて同じ敵を撃つと、足が止まる */
      if (!f.dead && f.hp > 0 && f.twI != null && f.twI !== i && f.twT <= CROSS.within) { events.push({ t: 'cross', x: f.x, y: f.y, first: !(f.pin > 0), tw: [f.twI, i], kind: def.tw.shot }); f.pin = CROSS.hold; }
      f.twI = i; f.twT = 0;
    }
  } else if (s.tick % 5 === 0) {
    // 平時は建物が少しずつ直る
    for (const b of s.b) if (b && b.hp != null) { const m = bldMaxHp(B[b.id]); b.hp += m * 0.01 * dt * 5; if (b.hp >= m) { delete b.hp; delete b.breach; } }
  }
  fires(s, dt);
  if (s.foes.some((f) => f.dead)) s.foes = s.foes.filter((f) => !f.dead);
  if (s.camps.some((c) => c.dead)) { s.camps = s.camps.filter((c) => !c.dead); FIELD.delete(s); FIELD2.delete(s); }
  if (s.units.some((u) => u.dead)) { s.units = s.units.filter((u) => !u.dead); recalc(s); }
}
