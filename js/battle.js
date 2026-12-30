// 侵攻と防衛：主人公・兵の移動、敵の進軍、塔の射撃（DOM 非依存。状態は s.units / s.foes / s.raid に持つ）
import { BUILDINGS as B, TERRAIN as T, UNITS, UNIT_OF_ERA, FOES, FOES_OF_ERA, CAMP, RAID, WAVES, WAVE_KEY, BOSS, FORT, GATE, BOUNTY, MEND, CENTER_GUN, FOE_AIM, DIFFS, RES_KEYS, GAR_RESPAWN, ROLE, ROLE_OF, CRISES, SHIP, WILD, LUCK, FEAT } from './data.js';
import { byRoad, decked, ROAD } from './roads.js';
import { SKILL, cast, ail, slowed } from './skills.js';
import { skillOf, recalc, log, terrR, inTerr, canAfford, season, windOf, ironHit, boostBy, explore as exploreRuin } from './sim.js';

import { muster, squads, command, snatch, struck, crowed, rushK } from './tactics.js';
const rnd = Math.random;
/** 味方の一撃：ゆるやかなばらつきと、ときどきのクリティカル。[倍率, クリティカルか] */
const blow = (add = 0) => { const c = rnd() < LUCK.crit + add; return [(LUCK.lo + rnd() * (LUCK.hi - LUCK.lo)) * (c ? LUCK.mul : 1), c]; };
/** 敵の一撃：ばらつきだけ */
const sway = () => 1 + (rnd() * 2 - 1) * LUCK.foe;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** 描画・音のための出来事（main が毎フレーム取り出す）: {t:'shot'|'hit'|'die'|'raze'|'warn'|'start'|'end'|'loot'|'down', ...} */
export const events = [];

const heroHp = (era) => Math.round(UNITS.hero.hp * Math.pow(era + 1, 1.7));
const heroDmg = (era) => UNITS.hero.dmg * Math.pow(era + 1, 1.9);
/** 塔の射程。山ぎわは高台として +0.8（最大2つ）、まわりの森は見通しをさえぎり -0.3（最大4つ） */
export const WALL_REACH = 0.5;
/** 守りの値（🛡️）は塔の威力になる：最大 +60% に向かって、上がるほど伸びがゆるむ */
export const defBoost = (s) => 1 + Math.min(0.1, Math.max(0, s.st.defense || 0) / 400);   /* 守りの値 40 で +10%（そこが上限） */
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
  const own = s.b[y * s.w + x], add = own && B[own.id] === def ? boostBy(own, 'rng') : 0;   /* 射程の強化 */
  return { r: Math.max(1.5, def.tw.r + add + mt * 0.8 - fo * 0.3 + wl * WALL_REACH + br * BRIDGE_REACH), mt, fo, wl, br, add };
}
/** 主人公は、その時代の部族の戦士たち（TRIBE人）と1つの部隊として動く。強さは時代の兵に合わせて上がる */
export const TRIBE = 3;
/** 部隊の強さ：その時代の兵の何体ぶんか（見た目の護衛は TRIBE 人のまま） */
export const BAND = 1;
export const tribeOf = (s) => UNITS[UNIT_OF_ERA[s.era]];
const bandDef = () => UNITS.hero;   /* 護衛の強さは時代で変わらない（見た目だけが新しくなる） */
/** 古い時代の兵は、時代が進むごとに鍛え直されて強くなる（新しい時代の兵には及ばない） */
export const VET = 1;   /* 兵の強さは表のまま。時代が進んでも勝手には強くならない */
let UNIT_ERA = null;
export function vet(s, type) {
  if (type === 'hero') return 1;
  if (!UNIT_ERA) { UNIT_ERA = {}; for (const k in B) { const d = B[k]; if (d.gar && !(UNIT_ERA[d.gar] <= d.era)) UNIT_ERA[d.gar] = d.era; } }
  return Math.pow(VET, Math.max(0, s.era - (UNIT_ERA[type] ?? s.era)));
}
export const unitMaxHp = (s, u) => (u.type === 'hero' ? UNITS.hero.hp : Math.round(UNITS[u.type].hp * (1 + (u.home != null ? boostBy(s.b[u.home], 'hp') : 0))));
/** 兵の攻撃力（古い時代の兵の鍛え直しを含む） */
export const unitDmg = (s, type) => UNITS[type].dmg * vet(s, type) * ironHit(s, type);
export const drilled = (s, u) => 1 + (u.home != null ? boostBy(s.b[u.home], 'atk') : 0);   /* 小屋の攻撃の強化 */
let centerHp = 900;   /* 集落の耐久は難しさで変わる（init と step で合わせる） */
export const bldMaxHp = (def) => (def.fixed && !def.part ? centerHp : def.hp || 150);
const passable = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.terrain[y * s.w + x] !== T.MOUNTAIN && (s.terrain[y * s.w + x] !== T.WATER || !!(s.b[y * s.w + x] && B[s.b[y * s.w + x].id].bridge) || decked(s, y * s.w + x));
/** 道の近く（1.5 マス以内）では、味方だけが速く歩ける。敵は速くならない */
const onRoad = (s, o) => !FOES[o.type] && !o.fly && byRoad(s, o.x, o.y);
/** 上を歩けて、敵が壊しにこない敷きもの（橋・水路） */
const walkOn = (d) => !!(d.bridge || d.canal);

/** 小屋 i の兵が立つ場所：まず南どなり、だめなら、まわりの歩けるマス（近い順） */
export function musterAt(s, i) {
  const x = i % s.w, y = (i / s.w) | 0;
  for (const [dx, dy, ox, oy] of [[0, 1, 0.5, 1.05], [1, 0, 1.05, 0.5], [-1, 0, -0.05, 0.5], [0, -1, 0.5, -0.05], [1, 1, 1.05, 1.05], [-1, 1, -0.05, 1.05], [1, -1, 1.05, -0.05], [-1, -1, -0.05, -0.05]]) if (passable(s, x + dx, y + dy)) return [x + ox, y + oy];
  return [x + 0.5, y + 0.5];
}
/** 新規開始・古いセーブの読み込み時に、戦いの状態を用意する */
export function init(s) {
  s.uid ||= 1;
  s.units ||= [];
  s.foes ||= [];
  s.raid ||= { n: 0 };
  s.raid.n ||= 0; s.raid.live = !!s.foes.length;
  s.raid.w ??= 0; s.raid.at ??= (s.tick || 0) + RAID.first; s.raid.q ||= [];
  /* 敵の砦：4つの侵入口に1つずつ。壊しても建て直される（s.camps に常に4件） */
  if (!s.camps || !s.camps.some((c) => c.fort)) s.camps = (s.gates || []).map((g) => ({ uid: s.uid++, x: g.x, y: g.y, gate: g.k, fort: true, spot: 1, tier: 0, era: 0, hp: FORT.hp[0], max: FORT.hp[0], born: s.tick || 0, gcd: 0 }));
  if (s.raid.sup) { const c = s.camps.find((q) => q.gate === s.raid.sup.gate); if (c && c.ruin) c.cut = [s.raid.w + 1, s.raid.w + 1 + Math.max(0, s.raid.sup.left)]; delete s.raid.sup; }   /* 1か所ずつしか壊せなかったころのセーブ */
  if (!s.raid.plan) s.raid.plan = planWave(s, s.raid.w + 1);
  if (!s.units.some((u) => u.type === 'hero')) {
    const h = { uid: s.uid++, type: 'hero', x: s.cx + 0.5, y: s.cy + 1.45, hp: 1 }; s.units.push(h); h.hp = unitMaxHp(s, h);
  }
  if (!s.caches) spawnCaches(s);
  s.wild ||= []; { let k = 0; while (k++ < 14 && spawnWild(s, true)); }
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
  for (const u of s.units) { if (u.down) continue; const x = Math.floor(u.x), y = Math.floor(u.y); if (s.feat[y * s.w + x] === 3 /* FEAT.RUINS */ && exploreRuin(s, x, y, true)) events.push({ t: 'ruin', x, y }); }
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

// ---------- 野の動物 ----------
const openAt = (s, x, y) => { const X = Math.floor(x), Y = Math.floor(y); return passable(s, X, Y) && !s.b[Y * s.w + X]; };
/** 動物を1頭（群れは2〜3頭）出す。集落からは少し離れた野や森。出せたら true */
function spawnWild(s, first) {
  const lack = [];
  for (const k in WILD) { const d = WILD[k], n = s.wild.filter((o) => o.type === k && !o.dead).length, cap = s.era > 4 ? Math.ceil(d.n / 2) : d.n; if (s.era >= d.era[0] && s.era <= d.era[1] && n < cap) lack.push([k, cap - n]); }
  if (!lack.length) return false;
  const [type, room] = lack[Math.floor(rnd() * lack.length)], d = WILD[type];
  for (let g = 0; g < 60; g++) {
    const x = 1.5 + rnd() * (s.w - 3), y = 1.5 + rnd() * (s.h - 3), q = Math.hypot(x - s.cx, y - s.cy);
    if (q < (type === 'mammoth' ? 8 : 4.5) || (first && g < 40 && q > 13) || !openAt(s, x, y) || s.camps?.some((c) => Math.hypot(c.x - x, c.y - y) < 3)) continue;
    const pack = Math.min(room, type === 'deer' ? 2 + Math.floor(rnd() * 2) : 1);
    for (let k = 0; k < pack; k++) { const ax = x + (k ? (rnd() - 0.5) * 1.6 : 0), ay = y + (k ? (rnd() - 0.5) * 1.6 : 0); if (openAt(s, ax, ay)) s.wild.push({ uid: s.uid++, type, x: ax, y: ay, hp: d.hp, max: d.hp, a: rnd() * 6.28, wait: rnd() * 4, cd: 0, act: 'idle' }); }
    return true;
  }
  return false;
}
/** 動物に傷を与える。u は狩っている兵。逃げるか、怒って向かってくる。倒すと肉が手に入る */
function hurtWild(s, o, dmg, u) {
  if (o.dead) return 0;
  const d = WILD[o.type]; o.hp -= dmg; s.wildN = s.tick;
  if (o.hp <= 0) {
    o.dead = true; s.hunts = (s.hunts || 0) + 1;
    const n = Math.round(d.meat * (1 + s.era * 0.5)); s.res.food += n;
    events.push({ t: 'hunt', x: o.x, y: o.y, type: o.type, n });
    return dmg;
  }
  if (d.mad && u) { o.mad = d.mad; o.foe = u.uid; o.run = 0; } else scare(o, u);
  for (const q of s.wild) if (q !== o && !q.dead && q.type === o.type && !q.mad && Math.hypot(q.x - o.x, q.y - o.y) < 3) scare(q, u);   /* 群れごと驚く */
  return dmg;
}
const scare = (o, u) => { if (o.run > 0 || o.tired > 0) return; o.run = 1.6 + rnd() * 0.8; o.go = null; o.away = u ? Math.atan2(o.x - u.x, o.y - u.y) + (rnd() - 0.5) : rnd() * 6.28; };
function wilds(s, dt) {
  s.wild ||= [];
  s.wildIn = (s.wildIn ?? 18) - dt; if (s.wildIn <= 0) { s.wildIn = 22 + rnd() * 16; spawnWild(s); }
  for (const o of s.wild) {
    if (o.dead) continue;
    const d = WILD[o.type], was = o.hot; o.hot = false;
    o.cd = Math.max(0, o.cd - dt); o.act = 'idle';
    if (o.tired > 0) o.tired -= dt;
    if (o.mad > 0) {   /* 怒り：殴った相手を追って突く */
      o.mad -= dt; const u = s.units.find((q) => q.uid === o.foe && !q.down && !q.dead);
      if (!u || Math.hypot(u.x - o.x, u.y - o.y) > 6) { o.mad = 0; continue; }
      const q = Math.hypot(u.x - o.x, u.y - o.y), reach = 0.45 + d.size * 0.35;
      o.a = Math.atan2(u.x - o.x, u.y - o.y);
      if (q > reach) { o.act = 'walk'; walk(s, o, u.x, u.y, d.flee, dt); continue; }
      o.act = 'attack'; o.hot = true; if (!was) o.cd = Math.max(o.cd, WIND);
      if (o.cd <= 0) { o.cd = d.cd; u.sore = 5; const dmg = hurtUnit(s, u, d.dmg * sway()); events.push({ t: 'shot', kind: 'melee', x: o.x, y: o.y, tx: u.x, ty: u.y, h: 0.12, foe: true, by: o.uid, to: u.uid, dmg }); }
      continue;
    }
    if (o.run > 0) {   /* 逃げる：行き止まりなら向きを変える。走りきると、しばらく疲れて歩く */
      o.run -= dt; o.act = 'walk'; const X = o.x + Math.sin(o.away) * 0.6, Y = o.y + Math.cos(o.away) * 0.6;
      if (!openAt(s, X, Y)) o.away += 1.1 + rnd(); else walk(s, o, X, Y, d.flee, dt);
      if (o.run <= 0) { o.tired = 4 + rnd() * 2; o.wait = 1.5 + rnd(); }
      continue;
    }
    if (o.go) {
      o.act = 'walk'; let q = Math.atan2(o.go[0] - o.x, o.go[1] - o.y) - o.a; q = Math.atan2(Math.sin(q), Math.cos(q));
      if (Math.abs(q) > 0.3 && !o.aim) { o.a += Math.sign(q) * Math.min(Math.abs(q), 4.5 * dt); continue; }   /* 体を行き先へ向けてから歩き出す（横向きに滑らない） */
      o.aim = true; if (walk(s, o, o.go[0], o.go[1], d.sp, dt)) { o.go = null; o.aim = false; o.wait = 2 + rnd() * 6; } continue;
    }
    o.wait -= dt;
    if (o.wait <= 0) { o.wait = 1 + rnd() * 3; const a = rnd() * 6.28, r = 0.8 + rnd() * 2.4, X = o.x + Math.cos(a) * r, Y = o.y + Math.sin(a) * r; if (openAt(s, X, Y) && openAt(s, (X + o.x) / 2, (Y + o.y) / 2) && Math.hypot(X - s.cx, Y - s.cy) > 3) { o.go = [X, Y]; o.aim = false; } }
    if (s.b[Math.floor(o.y) * s.w + Math.floor(o.x)]) scare(o, null);   /* 足もとに建物が建ったら退く */
  }
  if (s.wild.some((o) => o.dead || s.era > WILD[o.type].era[1])) s.wild = s.wild.filter((o) => !o.dead && s.era <= WILD[o.type].era[1]);
}

// ---------- 兵 ----------
/** 打ち合いの前の振りかぶり（秒）。届いてすぐには当たらず、構えてから一撃が出る */
export const WIND = 0.3;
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
    { const [mx, my] = musterAt(s, i); s.units.push({ uid: s.uid++, type: d.gar, x: mx, y: my, hp: unitMaxHp(s, { type: d.gar, home: i }), home: i }); }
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
function findPath(s, x0, y0, x1, y1, near) {
  const sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1), W = s.w;
  if (!passable(s, sx, sy)) return [];
  const N = W * s.h, dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const heap = [], start = sy * W + sx, goal = gy * W + gx;
  const push = (i, d) => { heap.push([d, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  dist[start] = 0; prev[start] = start; push(start, 0);
  /* near：届かない場所を押されたとき、わずかに近づくために山や川の裏へ大回りしないよう、歩く長さも勘定に入れる */
  let best = start, bd = Math.hypot(sx - gx, sy - gy); const w = near ? 0.6 : 0;
  while (heap.length) {
    const [d0, i] = pop();
    if (done[i]) continue;
    done[i] = 1;
    const x = i % W, y = (i / W) | 0, dg = Math.hypot(x - gx, y - gy);
    if (i === goal) { best = i; break; }
    if (dg + w * d0 < bd) { bd = dg + w * d0; best = i; }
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
/** 兵の道のり。飛ぶ兵（戦闘機・無人機）は、山も川も壁も越えてまっすぐ行く */
const flyer = (u) => !!UNITS[u.type]?.fly;
const route = (s, u, x, y, near) => (flyer(u) ? [[Math.max(0.2, Math.min(s.w - 0.2, x)), Math.max(0.2, Math.min(s.h - 0.2, y))]] : findPath(s, u.x, u.y, x, y, near));
/** 選んだ兵に移動を命じる（複数なら少しずつ散らして並べる） */
export function order(s, uids, x, y) {
  const list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  list.forEach((u, k) => {
    const ring = Math.ceil(Math.sqrt(k + 1)) - 1, a = k * 2.4;
    const tx = x + Math.cos(a) * ring * 0.32, ty = y + Math.sin(a) * ring * 0.32;
    const ok = flyer(u) || passable(s, Math.floor(tx), Math.floor(ty)); u.path = route(s, u, ok ? tx : x, ok ? ty : y, true);
    u.hold = false; u.post = null; u.pat = null; u.idle = 0; u.tgt = null; u.explore = false; u.drill = 0; u.back = false;
  });
  return list.filter((u) => u.path && u.path.length).length;   /* 1体も動けないなら 0（行けない場所） */
}
/** 自動探索の入り切り：いちばん近い未踏の場所へ歩き続ける。体力が半分を切るか、行ける未踏がなくなると集落へ戻ってやめる */
export function explore(s, uids, on) {
  const list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  for (const u of list) { u.explore = on; u.tgt = null; u.post = null; u.pat = null; u.path = null; }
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
  if (target.camp && !fortOpen(s, target.camp)) return 0;
  let list = s.units.filter((u) => uids.includes(u.uid) && !u.down);
  if (target.foe != null) { const f = s.foes.find((q) => q.uid === target.foe); if (f && FOES[f.type].fly) list = list.filter((u) => roleOf(u.type === 'hero' ? UNIT_OF_ERA[s.era] : u.type) === 'ranged'); }
  if (target.wild != null && !s.wild.some((o) => o.uid === target.wild && !o.dead)) return 0;
  for (const u of list) { u.tgt = target.wild != null ? { w: target.wild } : target.foe != null ? { f: target.foe } : { cx: target.camp.x, cy: target.camp.y }; u.path = null; u.rp = 0; u.post = null; u.pat = null; u.idle = 0; u.explore = false; u.back = false; u.from = target.wild != null ? [s.wild.find((o) => o.uid === target.wild).x, s.wild.find((o) => o.uid === target.wild).y] : null; }   /* 命じたら探索はやめる（倒したあと、ひとりでに歩き出さない） */
  return list.length;
}

// ---------- 敵の進路（集落までの距離の場） ----------
const FIELD = new WeakMap();
const tileCost = (s, i) => {
  const b = s.b[i];
  if (!b) return 1;
  const d = B[b.id];
  return d.bridge ? 0.6 : d.canal ? 1.5 : d.fixed ? 1 : d.wall ? 6 + bldMaxHp(d) / 40 : d.tw ? 9 : 4;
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
/** 狙いを定めた建物への距離の場（同じ刻みのあいだは使い回す） */
const MARKS = new WeakMap();
function fieldTo(s, to) {
  let m = MARKS.get(s); if (!m || m.tick !== s.tick) MARKS.set(s, m = { tick: s.tick, f: {} });
  if (!m.f[to]) { const keep = FIELD2.get(s); m.f[to] = field(s, to); if (keep) FIELD2.set(s, keep); else FIELD2.delete(s); }
  return m.f[to];
}

// ---------- 敵の拠点 ----------
// 拠点は領土の外にできて、壊されるまで敵を送り続ける。放っておくほど強くなる（lv）。
const wealth = (s) => { let a = 0, n = 0; for (const r of RES_KEYS) if (r !== 'know') { a += Math.min(1, s.res[r] / Math.max(1, s.st.store)); n++; } return a / n; };
/** 波の基準時代：4波ごとに1つ上がる（時代を進めなくても敵は強くなる） */
export const waveEra = (n) => Math.min(7, Math.floor(n / 4));
export const fortMaxHp = (b) => FORT.hp[b];
export const campMaxHp = fortMaxHp;
export const campLv = () => 0;
/** 拠点の自動射撃の強さ（集落は時代で変わる）。威力は仮の倍率こみ */
export function gunOf(s, id) { const g = id === 'center' ? { r: CENTER_GUN.r, cd: CENTER_GUN.cd, dmg: CENTER_GUN.dmg[s.era], shot: CENTER_GUN.shot[s.era] } : B[id].gun; return { ...g }; }
/** 敵を1体出す。強さは基準時代 b（＝波の番号、つまり経過時間）だけで決まる。こちらの時代が進んでも敵は強くならない（時代を進める意味がなくなるため） */
function mkFoe(s, id, x, y, b, o = {}) {
  const d = FOES[id], K = 1 + 0.1 * b, diff = DIFFS[s.diff]?.foeHp ?? 1;
  const hp = (o.hp ?? d.hp) * K * diff * (o.k || 1);
  const f = { uid: s.uid++, type: id, camp: -1, x, y, hp, max: hp, ad: (o.dmg ?? d.dmg) * K, ab: (o.bd ?? d.bd) * K, wb: b, cd: rnd() + (o.wait || 0), lx: (rnd() - 0.5) * 0.5, ly: (rnd() - 0.5) * 0.5, loot: 0 };
  if (o.boss) f.boss = true; if (o.gate) f.gate = o.gate; if (o.ship) f.ship = true;
  s.foes.push(f);
  return f;
}
/** 方角 g の列を半分にする。減った数を返す */
const halve = (cols, g) => { const l = cols[g]; if (!l) return 0; cols[g] = l.slice(0, Math.ceil(l.length / 2)); return l.length - cols[g].length; };
/** n 番目（1始まり）の波の中身を決める。砦を壊された方角は、列が半分になる */
function planWave(s, n) {
  /* 組み立てを始めたあとは、最後の 3 編成（宇宙の敵）が順に来る。半分の方角は宇宙センターを狙う */
  const fin = s.ship && s.ship.building ? ((s.ship.fk = (s.ship.fk ?? -1) + 1), s.ship.fk % SHIP.final.rows.length) : -1;
  const row = WAVES[(fin >= 0 ? SHIP.final.rows[fin] : Math.min(n, WAVES.length)) - 1], b = fin >= 0 ? 7 : waveEra(n), lists = row[1].split('/'), cols = {}, boss = BOSS[fin >= 0 ? SHIP.final.rows[fin] : Math.min(n, WAVES.length)];
  [...row[0]].forEach((g, i) => { cols[g] = [...lists[i]].map((ch) => (ch === 'B' ? (boss ? { id: boss.id, boss: 1 } : { id: 'raider' }) : { id: WAVE_KEY[ch] })); });
  /* 壊された砦の方角は、決まった番号の波まで半分（何か所でも同時に効く。同じ波を何度決め直しても数は減らない） */
  let cut = 0;
  for (const c of s.camps || []) if (c.cut && n >= c.cut[0] && n <= c.cut[1]) cut += halve(cols, c.gate);
  /* 砦の強さも、その波の基準時代に合わせる（残りの体力の割合は保つ） */
  for (const c of s.camps || []) if (c.fort && c.era !== b) { const k = c.max ? c.hp / c.max : 1; c.era = b; c.max = fortMaxHp(b); c.hp = c.ruin ? 0 : c.max * k; if (c.tier !== CAMP.tier[b]) { c.tier = CAMP.tier[b]; c.uid = s.uid++; } }
  const toShip = fin >= 0 ? Object.keys(cols).filter((g, i) => (i + s.ship.fk) % 2 === 0) : [];
  return { n, b, cols, cut, toShip, k: fin >= 0 ? SHIP.final.hp[fin] : 1, fin: fin >= 0 };
}
/** 砦と波を進める */
function waves(s, dt) {
  const r = s.raid;
  if (!r.plan) r.plan = planWave(s, r.w + 1);
  /* 砦は、近づいた兵を撃つ */
  for (const c of s.camps) {
    if (!c.fort || c.ruin) continue;
    c.gcd = Math.max(0, (c.gcd || 0) - dt);
    const u = nearest(s.units, c.x + 0.5, c.y + 0.5, FORT.r);
    c.alert = !!u;
    if (u && c.gcd <= 0) { c.gcd = FORT.cd; const dmg = hurtUnit(s, u, FORT.dmg[c.era] * sway()); events.push({ t: 'shot', kind: c.era >= 4 ? 'bullet' : 'arrow', x: c.x + 0.5, y: c.y + 0.5, tx: u.x, ty: u.y, h: 0.5, foe: true, to: u.uid, dmg }); }
  }
  /* 列に並んだ敵を、順に出す */
  for (const q of r.q) q.w -= dt;
  while (r.q.length && r.q.some((q) => q.w <= 0)) {
    const k = r.q.findIndex((q) => q.w <= 0), q = r.q.splice(k, 1)[0], g = s.camps.find((c) => c.gate === q.g);
    if (!g) continue;
    const bs = q.boss ? BOSS[Math.min(q.n, WAVES.length)] : null;
    mkFoe(s, q.id, g.x + 0.5 + (rnd() - 0.5) * 0.9, g.y + 0.5 + (rnd() - 0.5) * 0.9, q.b, bs ? { hp: bs.hp, dmg: bs.dmg, bd: bs.bd, boss: true, gate: q.g, ship: q.ship, k: q.k } : { gate: q.g, ship: q.ship, k: q.k }).sq = q.sq;
  }
  /* 半分の波が出おわったら、壊された砦は同じ方角の別の場所に建て直される */
  for (const c of s.camps) if (c.ruin && r.w >= (c.cut?.[1] ?? 0) && !r.q.some((q) => q.g === c.gate)) {
    const to = fortSite(s, c, true); if (to) shiftFort(s, c, to);
    c.ruin = false; c.cut = null; c.hp = c.max; c.gcd = FORT.cd; events.push({ t: 'fortUp', x: c.x, y: c.y, gate: c.gate });
    log(s, '🏴', `${GATE[c.gate].name}の砦が${to ? '、別の場所に' : ''}建て直された。${GATE[c.gate].name}からの敵が元の数に戻る`, 'bad');
  }
  /* 波を退けた：出おわって、敵が残っていない。報酬（資材）と修復は 1 波につき 1 回 */
  if (r.w > 0 && (r.done || 0) < r.w && !r.q.length && !s.foes.some((f) => !f.dead)) {
    r.done = r.w; r.paid = 0;
    const wb = waveEra(r.w), st = BOUNTY.clear(wb); s.res.stone += st;
    let mended = 0;
    for (const bb of s.b) if (bb && bb.hp != null) { const def = B[bb.id], mx = bldMaxHp(def); bb.hp += def.fixed ? MEND.center : mx * MEND.other; mended++; if (bb.hp >= mx) delete bb.hp; }
    events.push({ t: 'waveEnd', wave: r.w, stone: st, mended });
    log(s, '🛡️', `第${r.w}波を退けた。報酬 🪨資材+${st}${mended ? '、傷んだ建物が少し直った' : ''}`, 'good');
  }
  /* 組み立てを予約したら、まだ予告していない次の波から最終編成に切り替える */
  if (s.ship && s.ship.building && r.plan && !r.plan.fin && s.tick < r.at - RAID.warn) r.plan = planWave(s, r.w + 1);
  if (s.tick < r.at) return;
  /* 領土が近づきすぎた砦は、襲撃の始まりに、離れた場所へ移る（味方がそばで攻めているあいだは移らない） */
  for (const c of s.camps) if (!c.ruin && fortNear(s, c) && !s.units.some((u) => !u.down && Math.hypot(u.x - c.x - 0.5, u.y - c.y - 0.5) < FORT.r + 1.5)) {
    const to = fortSite(s, c, false); if (!to) continue;
    const x = c.x, y = c.y; shiftFort(s, c, to); events.push({ t: 'fortMove', x: c.x, y: c.y, fx: x, fy: y, gate: c.gate });
    log(s, '🏴', `${GATE[c.gate].name}の砦が、こちらの領土から離れた場所へ移った`, '');
  }
  /* 出撃：予定した砦すべてから、同時に */
  const p = r.plan || planWave(s, r.w + 1), sq = muster(s, p); let n = 0;   /* 列ごとの作戦は、出るときに決まる（tactics.js） */
  for (const g in p.cols) p.cols[g].forEach((e, k) => { r.q.push({ g, id: e.id, boss: e.boss, b: p.b, n: p.n, w: k * RAID.gap, ship: (p.toShip || []).includes(g), k: p.k || 1, sq: sq[g] }); n++; });
  r.w = p.n; r.at += RAID.every;
  log(s, '⚔️', `第${p.n}波：${Object.keys(p.cols).map((g) => GATE[g].name).join('・')}の砦から敵が出た（${n}体）`, 'bad');
  events.push({ t: 'wave', n, wave: p.n, gates: Object.keys(p.cols).map((g) => s.camps.find((c) => c.gate === g)).filter(Boolean).map((c) => ({ x: c.x, y: c.y })), boss: Object.values(p.cols).some((c) => c.some((e) => e.boss)) });
  r.plan = planWave(s, r.w + 1);
}
/** 砦を攻められるか。壊れている砦のほかは、いつでも、何か所でも攻められる */
export const fortOpen = (s, c) => !!c && !c.ruin;
/** (x,y) から領土の縁までのマス数（領土の中なら負） */
const terrGap = (s, x, y) => { let d = Math.hypot(x - s.cx, y - s.cy) - terrR(s); for (const c of s.claims || []) d = Math.min(d, Math.hypot(x - c[0], y - c[1]) - c[2]); return d; };
/** 砦が領土に近すぎるか（砦の矢が領土の中まで届く近さ） */
export const fortNear = (s, c) => terrGap(s, c.x, c.y) < FORT.near;
/** 砦 c の移り先：同じ方角で、領土からほどよく離れ、集落まで歩いて届く草地。away：いまの場所のすぐそばは選ばない。無ければ null */
export function fortSite(s, c, away) {
  const d = field(s), now = terrGap(s, c.x, c.y), g = GATE[c.gate], good = []; let best = null, bv = away ? 2.5 : now + 1.5;
  const ok = (x, y) => {
    for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) { const i = (y + yy) * s.w + x + xx, in3 = Math.abs(xx) < 2 && Math.abs(yy) < 2; if (s.b[i] || s.feat[i] === FEAT.WONDER || (in3 && (s.terrain[i] !== T.GRASS || s.feat[i] === FEAT.RUINS || d[i] >= 1e9))) return false; }
    return s.camps.every((o) => Math.hypot(o.x - x, o.y - y) >= (o === c ? (away ? 4 : 1) : 6)) && !s.units.some((u) => !u.down && Math.hypot(u.x - x, u.y - y) < 5) && !(s.caches || []).some((q) => Math.hypot(q.x - x, q.y - y) < 2);
  };
  for (const wide of [false, true]) {   /* まず同じ方角の扇の中。無ければ、その側の半分まで広げる */
    for (let y = 2; y < s.h - 2; y++) for (let x = 2; x < s.w - 2; x++) {
      const dx = x - s.cx, dy = y - s.cy, on = dx * g.dx + dy * g.dy, off = Math.abs(dx * g.dy) + Math.abs(dy * g.dx); if (on <= 0 || (!wide && on < off)) continue;
      const gap = terrGap(s, x, y); if (gap <= bv && gap < FORT.far) continue; if (!ok(x, y)) continue;
      if (gap >= FORT.far && gap <= FORT.far + 5) good.push([x, y]); if (gap > bv) { bv = gap; best = [x, y]; }
    }
    if (good.length) return good[Math.floor(rnd() * good.length)]; if (best) return best;
  }
  return null;
}
function shiftFort(s, c, [x, y]) {
  const g = (s.gates || []).find((q) => q.k === c.gate); c.x = x; c.y = y; if (g) { g.x = x; g.y = y; }
  c.uid = s.uid++; c.alert = false; s.mapVer = (s.mapVer || 0) + 1; recalc(s);   /* 砦のまわりは領土にならないので、領土も数え直す */
}
function hurtCamp(s, c, dmg) {
  if (!fortOpen(s, c)) return;
  c.hp -= dmg; c.hit = s.tick;
  if (c.hp > 0) return;
  c.hp = 0; c.ruin = true;
  const gold = 15 + 10 * c.era;   /* 砦を壊した報酬は小さい。ねらいは、その方角の波を弱めること */
  s.res.gold += gold;
  s.raid.n++; s.raidsWon = (s.raidsWon || 0) + 1;
  /* その方角の次の2波は、出てくる敵が半分になる。予告の前なら、次の波から */
  { const soon = s.tick < s.raid.at - RAID.warn, n = s.raid.w + (soon ? 1 : 2); c.cut = [n, n + FORT.sup - 1]; if (soon && s.raid.plan) s.raid.plan.cut += halve(s.raid.plan.cols, c.gate); }
  log(s, '🛡️', `${GATE[c.gate].name}の砦を壊した 💰金+${gold}。${GATE[c.gate].name}から来る敵は、次の${FORT.sup}波のあいだ半分になる`, 'good');
  events.push({ t: 'campDown', x: c.x, y: c.y, tier: c.tier, gold, gate: c.gate });
}
/** 表示用：それぞれの拠点から集落まで、敵が歩く道すじ（マスの並び） */
const ROUTES = new WeakMap();
export function foeRoutes(s) {
  /* 盤面（建物の並び・拠点）が変わったときだけ引き直す。マウスを動かすたびに全マップを計算しない */
  let sig = s.mapVer * 31 + (s.raid?.plan?.n || 0) * 7 + (s.foes?.length ? 3 : 0); for (const c of s.camps || []) sig = (sig * 33 + c.x * 131 + c.y) | 0; for (let i = 0; i < s.b.length; i++) if (s.b[i]) { const id = s.b[i].id; sig = (sig * 33 + i) | 0; for (let k = 0; k < id.length; k++) sig = (sig * 31 + id.charCodeAt(k)) | 0; }
  const c0 = ROUTES.get(s); if (c0 && c0.sig === sig) return c0.out;
  FIELD.delete(s); FIELD2.delete(s);   /* 建てた直後でも、いまの配置で引き直す */
  const d = field(s), out = [], plan = s.raid && s.raid.plan;
  for (const c of s.camps || []) {
    if (plan && !plan.cols[c.gate] && !s.foes.some((f) => f.gate === c.gate)) continue;   /* 次の波で出る砦と、いま敵が来ている砦だけ */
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
/** 表示用：次の波（番号・残り秒・砦ごとの中身）と、いまいる敵の数 */
export function raidInfo(s) {
  const r = s.raid; if (!r || !r.plan) return null;
  const p = r.plan, left = Math.max(0, Math.ceil(r.at - s.tick));
  const main = (s.camps || []).find((c) => c.gate === Object.keys(p.cols)[0]) || { x: s.cx, y: s.cy };
  return { n: p.n, b: p.b, left, warn: left <= RAID.warn, x: main.x, y: main.y, cols: p.cols, cut: p.cut, toShip: p.toShip || [], fin: !!p.fin, camps: s.camps || [], foes: s.foes.length + r.q.length, live: s.foes.length > 0 };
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
/** 範囲攻撃の巻き添え：当たった敵 f のまわり r マスの地上の敵を、近い順に max 体まで */
function splashOf(s, f, r, max) {
  const out = [];
  for (const o of s.foes) { if (o === f || o.dead || FOES[o.type].fly) continue; const q = Math.hypot(o.x - f.x, o.y - f.y); if (q <= r) out.push([q, o]); }
  return out.sort((a, c) => a[0] - c[0]).slice(0, max).map((e) => e[1]);
}
/** 塔が撃つ相手を選ぶ。飛ぶ敵は対空の塔だけ。優先の種別（prio）→ 集落にいちばん近づいた敵（先頭）の順。dense は地上の敵がいちばん固まっているところ */
function pickFoe(s, x, y, r, tw, fd) {
  let best = null, bs = 1e18;
  for (const f of s.foes) {
    if (f.dead) continue;
    const fly = !!FOES[f.type].fly; if (fly && !tw.air) continue;
    if (Math.hypot(f.x - x, f.y - y) > r) continue;
    const kind = f.boss ? 'boss' : FOES[f.type].kind;
    let rank = tw.prio ? tw.prio.indexOf(kind) : -1; if (rank < 0) rank = 9;
    if (tw.dense) rank = 9 - Math.min(9, splashOf(s, f, tw.splash, 9).length);
    const lead = fly || !fd ? Math.hypot(f.x - s.cx - 0.5, f.y - s.cy - 0.5) : Math.min(1e6, fd[Math.floor(f.y) * s.w + Math.floor(f.x)] ?? 1e6);
    const sc = rank * 1e7 + lead;
    if (sc < bs) { bs = sc; best = f; }
  }
  return best;
}
/** 近接の兵と主人公の部隊が、となりの地上の敵を引きつける（足止め）。近接は ROLE.melee.hold 体、主人公の部隊は 1 体。隊長は 2 体ぶん */
export const HOLD_R = 0.9;
function holds(s) {
  const used = new Map();
  for (const f of s.foes) {
    if (f.holder == null) continue;
    const u = s.units.find((q) => q.uid === f.holder);
    if (f.dead || !u || u.down || u.dead || (u.path && u.path.length) || Math.hypot(u.x - f.x, u.y - f.y) > HOLD_R + 0.6) { f.holder = null; continue; }
    used.set(u.uid, (used.get(u.uid) || 0) + (f.boss ? 2 : 1));
  }
  for (const u of s.units) {
    if (u.down || u.dead || (u.path && u.path.length)) continue;
    let free = (u.type === 'hero' ? 1 : roleOf(u.type) === 'melee' ? ROLE.melee.hold : 0) - (used.get(u.uid) || 0);
    if (free <= 0) continue;
    const near = [];
    for (const f of s.foes) { if (f.dead || f.holder != null || FOES[f.type].fly) continue; const q = Math.hypot(f.x - u.x, f.y - u.y); if (q <= HOLD_R) near.push([q, f]); }
    near.sort((a, c) => a[0] - c[0]);
    for (const [, f] of near) { const need = f.boss ? 2 : 1; if (free < need) continue; f.holder = u.uid; free -= need; }
  }
}
export function hurtUnit(s, u, dmg) {
  if (roleOf(u.type) === 'melee') dmg *= ROLE.melee.guard;
  else if (covered(s, u)) dmg *= ROLE.ranged.cover;
  if (u.brace > 0) dmg *= 0.5;   /* 槍ぶすま */
  u.hp -= dmg;
  if (u.hp > 0) return dmg;
  if (u.type === 'hero') { u.down = 40; u.hp = 0; u.path = null; u.tgt = null; u.explore = false; u.post = null; u.pat = null;   /* 倒れたら命令も消す（起き上がってから、ひとりで敵陣へ戻らない） */
    events.push({ t: 'down', x: u.x, y: u.y }); log(s, '🧑‍🔬', '航が倒れた。しばらくすると集落で起き上がる', 'bad'); }
  else { u.dead = true; events.push({ t: 'die', x: u.x, y: u.y, foe: false }); const hb = u.home != null && s.b[u.home]; if (hb && B[hb.id].gar) hb.rt = hb.rt0 = Math.round(GAR_RESPAWN * (restNear(s, u.home % s.w, (u.home / s.w) | 0) ? 0.5 : 1)); }
  return dmg;
}
function hurtFoe(s, f, dmg, shot) {
  if (f.dead) return 0;
  if (!f.boss && FOES[f.type].kind === 'heavy' && (shot === 'arrow' || shot === 'bullet')) dmg *= FOE_AIM.heavy.armor;   /* 重装：矢と銃弾が効きにくい */
  f.hp -= dmg;
  if (f.hp > 0) struck(s, f, events);
  else {
    f.dead = true; struck(s, f, events); s.raid.killed = (s.raid.killed || 0) + 1; events.push({ t: 'die', x: f.x, y: f.y, foe: true, type: f.type });
    { const r = s.raid, wb = f.wb ?? 0, g = Math.min(f.boss ? BOUNTY.boss : FOES[f.type].kind === 'siege' ? BOUNTY.siege : BOUNTY.kill, Math.max(0, BOUNTY.cap(wb) - (r.paid || 0))); if (g > 0) { r.paid = (r.paid || 0) + g; s.res.gold += g; s.bounty = (s.bounty || 0) + g; } }
  }
  return dmg;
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
const burnable = (def) => !def.bridge && !def.canal && !def.wall && !def.tw && !def.fixed && !def.well && !def.levee && def.cat !== 'wonder' && (def.era < 5 || def.cat === 'house');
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
  log(s, '⚡', '建物に雷が落ちて、火が出た', 'bad');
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
    if (c.length >= 4 && ignite(s, c[Math.floor(rnd() * c.length)])) log(s, '🔥', '火事が起きた。となりの建物へ燃え移る', 'bad');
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
      else if (s.terrain[j] !== T.MOUNTAIN && (!s.b[j] || B[s.b[j].id].canal)) open++;   // 住民が消火に入れる側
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
/** 敵が建物を叩きはじめた知らせ（20秒に1回まで） */
function alarm(s, i) {
  if (s.tick - (s.raid.alarmAt ?? -1e9) < 20) return;
  const q = s.b[i]; if (!q) return;
  s.raid.alarmAt = s.tick;
  const d = B[q.id].part ? B.center : B[q.id];
  log(s, '🚨', `敵に攻撃されている！ ${d.icon}${d.name}が襲われている`, 'bad');
  events.push({ t: 'alarm', i, x: i % s.w, y: (i / s.w) | 0 });
}
export function hurtBld(s, i, dmg, burn) {
  if (s.b[i] && B[s.b[i].id].part) i = s.cy * s.w + s.cx;   /* 集落の端を叩かれたら、集落そのものが傷む */
  const b = s.b[i];
  if (!b) return;
  if (b.id === 'spacecenter' && s.ship) return;   /* 組み立てを始めた宇宙センターは壊れない。敵がそばにいるあいだ、作業が遅くなる */
  const def = B[b.id];
  b.hp = (b.hp ?? bldMaxHp(def)) - dmg;
  b.hit = s.tick;
  if (b.hp > 0) return;
  if (def.fixed) { b.hp = 0; if (!s.over) { s.over = 'lose'; s.lostBy = 'center'; events.push({ t: 'breach', x: s.cx, y: s.cy }); log(s, '🏕️', '集落の耐久が 0 になった', 'bad'); } return; }   /* 集落の耐久が 0 になったら、そこで終わり */
  s.b[i] = null;
  if (!burn && def.housing && s.pop > 3) s.pop = Math.max(3, s.pop - Math.ceil(def.housing * 0.5));   /* 家を壊されると、住んでいた人の半分を失う */
  events.push({ t: 'raze', x: i % s.w, y: (i / s.w) | 0, id: b.id, burn: !!burn });
  log(s, '🔥', `${def.name} が${burn ? '焼け落ちた' : '壊された'}`, 'bad');
  recalc(s);
  FIELD.delete(s); FIELD2.delete(s); MARKS.delete(s);
  if (!burn) crowed(s, i % s.w, (i / s.w) | 0, events);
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
/** ひとりでに敵を追ってよい広さ：持ち場（最後に命じられて止まった場所）から、気づく距離＋これだけ。命じていないのに敵を次々に追って、敵陣まで行かないように */
const LEASH = 1.5, HUNT_R = 7;   /* HUNT_R：狩りの命令で、押した所から獲物を追う限り */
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
const isRes = (d) => d.cat === 'food' || d.cat === 'material' || d.cat === 'economy' || !!d.store;
/** 敵の種別 kind が、建物 q（マス i）を狙うか。狙うなら優先の段（小さいほど先）、狙わないなら null */
function aimRank(s, kind, q, i) {
  const d = B[q.id];
  if (walkOn(d) || d.fixed || d.part || d.bridge || d.site) return null;
  const wall = !!(d.wall || d.gate), tower = !!d.tw || q.id === 'castle';
  if (kind === 'siege') return wall ? 0 : tower ? 1 : d.claim ? 2 : null;       /* 攻城：壁と門 → 塔と城 → 開拓地 */
  if (wall) return null;                                                            /* 壁は、道をふさがれたときだけ壊す */
  if (kind === 'air') return d.tw ? 0 : null;                                       /* 飛行：塔だけ */
  if (kind === 'fast') return d.claim || isRes(d) ? 0 : null;                       /* 高速：開拓地と資源の建物だけ */
  if (kind === 'heavy') return d.claim ? 0 : d.housing ? 1 : 2;                     /* 重装：開拓地 → 家 → そのほか */
  return 0;                                                                         /* 群れ：近い建物 */
}
/** 敵 f が、いま見えている建物のうちどれを襲うか（なければ -1）。見える距離と優先は種別で変わる（data.js の FOE_AIM） */
function pickAim(s, f, def, kind) {
  const A = FOE_AIM[kind]; if (!A || !A.sight) return -1;
  const R = Math.ceil(Math.max(A.sight, A.claim || 0)), cx = Math.floor(f.x), cy = Math.floor(f.y);
  let bt = -1, br = 1e9, bv = 1e9;
  for (let yy = Math.max(0, cy - R); yy <= Math.min(s.h - 1, cy + R); yy++) for (let xx = Math.max(0, cx - R); xx <= Math.min(s.w - 1, cx + R); xx++) {
    const i = yy * s.w + xx, q = s.b[i]; if (!q) continue;
    const rank = aimRank(s, kind, q, i); if (rank == null) continue;
    const dist = Math.hypot(xx + 0.5 - f.x, yy + 0.5 - f.y);
    if (dist > (B[q.id].claim ? (A.claim || A.sight) : A.sight) + 0.01) continue;
    const v = kind === 'fast' ? Math.hypot(xx - s.cx, yy - s.cy) : dist;   /* 高速は、いちばん奥（集落に近い）を狙って抜ける */
    if (rank > br || (rank === br && v >= bv)) continue;
    if (!def.fly && !clearTo(s, f.x, f.y, xx, yy)) continue;
    bt = i; br = rank; bv = v;
  }
  return bt;
}
/** 敵 f が建物 d を殴るときの威力。攻城は壁・門・塔・城にだけ本来の力、ほかの建物には弱い */
const foeBd = (f, def, d) => { const ab = f.ab ?? def.bd; return def.kind === 'siege' && !f.boss && !(d.wall || d.gate || d.tw || d.gar === 'knight') ? ab * FOE_AIM.siege.soft / def.bd : ab; };
/** (x,y) から建物のマス (tx,ty) まで、山・水・ほかの建物にさえぎられずに歩けるか */
function clearTo(s, x, y, tx, ty) {
  const ex = tx + 0.5, ey = ty + 0.5, n = Math.ceil(Math.hypot(ex - x, ey - y) / 0.25);
  for (let k = 1; k < n; k++) { const gx = Math.floor(x + (ex - x) * k / n), gy = Math.floor(y + (ey - y) * k / n); if (gx === tx && gy === ty) break; if (!passable(s, gx, gy)) return false; const q = s.b[gy * s.w + gx]; if (q && !walkOn(B[q.id])) return false; }
  return true;
}
/** そこに立てるか（山・水・建物でない） */
function standAt(s, x, y) { const X = Math.floor(x), Y = Math.floor(y); if (!passable(s, X, Y)) return false; const q = s.b[Y * s.w + X]; return !q || walkOn(B[q.id]); }
function walk(s, o, tx, ty, sp, dt) {
  const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
  if (d < 1e-4) return true;
  const st = sp * rushK(o) * Math.min(o.pin > 0 ? CROSS.slow : 1, slowed(o)) * (onRoad(s, o) ? ROAD.speed : 1) * dt;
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
/** 時空船の組み立て：始めるたびに、二つの砦から大軍が船へ向かう（段階ごとに増える） */
function shipRaid(s) {
  if (!s.shipRaid || !s.shipRaid.want) return;
  s.shipRaid.want = false;
  const forts = [...s.camps].sort(() => rnd() - 0.5).slice(0, 2), gates = forts.map((c) => ({ x: c.x, y: c.y }));
  const wb = waveEra(s.raid.w), kinds = FOES_OF_ERA[wb].filter((q) => q !== 'ram'), per = SHIP.raid.n + s.shipRaid.stage * SHIP.raid.perStage;
  let n = 0;
  for (const c of forts) for (let k = 0; k < per; k++) { mkFoe(s, kinds[k % kinds.length], c.x + 0.5 + (rnd() - 0.5) * 1.6, c.y + 0.5 + (rnd() - 0.5) * 1.6, wb, { k: SHIP.raid.hp, wait: k * 0.3, ship: true, gate: c.gate }); n++; }
  s.shipRaid.gates = gates; s.shipRaid.until = s.tick + 12;
  if (n) events.push({ t: 'horde', gates, n, ship: true });
}
export function step(s, dt) {
  if (!s.units) init(s);
  centerHp = DIFFS[s.diff]?.centerHp ?? 900;
  s.garT = (s.garT || 0) + dt; if (s.garT >= 1) { s.garT -= 1; garrisons(s); }
  const r = s.raid, hero = s.units.find((u) => u.type === 'hero');
  waves(s, dt);
  const live = s.foes.some((f) => !f.rout && inTerr(s, Math.floor(f.x), Math.floor(f.y)));   /* 領土に踏み込まれている間が「戦い」 */
  if (live !== !!r.live) { r.live = live; events.push({ t: live ? 'start' : 'end', win: true }); }

  pickCaches(s);
  const weak = s.unpaid ? 0.8 : 1;   /* 維持費が払えないと、守りの威力が 2 割落ちる */
  const lead = (x, y) => (hero && !hero.down && Math.hypot(hero.x - x, hero.y - y) <= 2.5 ? 1.1 : 1);   /* 主人公のそばの塔と兵は +10% */
  const calm = !s.foes.length;
  wilds(s, dt);

  // 主人公と兵
  for (const u of s.units) {
    const def = u.type === 'hero' ? bandDef(s) : vet(s, u.type) * ironHit(s, u.type) === 1 ? UNITS[u.type] : { ...UNITS[u.type], dmg: unitDmg(s, u.type) }, max = unitMaxHp(s, u);
    if (u.down) { u.down -= dt; if (u.down <= 0) { u.down = 0; u.tgt = null; u.path = null; u.explore = false; u.post = null; u.hp = max * 0.5; u.x = s.cx + 0.5; u.y = s.cy + 1.45; events.push({ t: 'up', x: u.x, y: u.y }); } continue; }
    if (u.sore > 0) u.sore -= dt; else if (calm && u.hp < max) u.hp = Math.min(max, u.hp + max * 0.03 * dt);
    /* 衛生兵：まわりの傷ついた味方を治す */
    if (def.heal) for (const o of s.units) { if (o === u || o.down || o.dead) continue; const om = unitMaxHp(s, o); if (o.hp < om && Math.hypot(o.x - u.x, o.y - u.y) <= 1.8) o.hp = Math.min(om, o.hp + def.heal * dt); }
    u.cd = Math.max(0, (u.cd || 0) - dt); u.fly = flyer(u); if (u.skT > 0) u.skT -= dt; if (u.brace > 0) u.brace -= dt;
    u.act = 'idle'; const hot = u.hot; u.hot = false;
    // 指示された的：届くまで道をたどって追い、届いたらそれだけを攻める
    let tf = null, tc = null, tw = null;
    if (u.tgt) {
      if (u.tgt.f != null) tf = s.foes.find((q) => q.uid === u.tgt.f && !q.dead) || null; else if (u.tgt.w != null) tw = s.wild.find((q) => q.uid === u.tgt.w && !q.dead) || null; else { tc = s.camps.find((c) => c.x === u.tgt.cx && c.y === u.tgt.cy) || null; if (!fortOpen(s, tc)) tc = null; }
      /* 逃げだした敵は深追いしない。獲物も、遠くへ逃げたらあきらめて戻る */
      if (tf && tf.rout) tf = null;
      if (tw && u.from && Math.hypot(tw.x - u.from[0], tw.y - u.from[1]) > HUNT_R) { tw = null; u.tgt = null; u.path = route(s, u, u.from[0], u.from[1], true); u.post = null; }
      else if (!tf && !tc && !tw) { u.tgt = null; u.path = null; u.post = [u.x, u.y]; }
      else {
        const o = tf || tw, gx = o ? o.x : tc.x + 0.5, gy = o ? o.y : tc.y + 0.5;
        if (Math.hypot(gx - u.x, gy - u.y) <= def.r + (covered(s, u) || highGround(s, u) ? ROLE.ranged.reach : 0) + (tc ? 0.45 : tw ? WILD[tw.type].size * 0.2 : 0)) u.path = null;
        else { u.rp = (u.rp || 0) - dt; if (u.rp <= 0) { u.rp = 0.7; u.path = route(s, u, gx, gy, !tc); } }
      }
    }
    // 自動探索：道がなく、近くに敵もいなければ、次の未踏の場所へ
    if (u.explore && !u.tgt) {
      u.post = null;
      if (u.hp < max * 0.5) { u.explore = false; u.path = route(s, u, s.cx + 0.5, s.cy + 1.5); events.push({ t: 'exploreEnd', why: 'hurt' }); }
      else if (!(u.path && u.path.length) && !nearest(s.foes, u.x, u.y, 3)) {
        const g = nearestUnseen(s, u.x, u.y);
        if (g) u.path = route(s, u, g[0], g[1]);
        else { u.explore = false; u.path = route(s, u, s.cx + 0.5, s.cy + 1.5); events.push({ t: 'exploreEnd', why: 'done' }); }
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
    const air = roleOf(u.type === 'hero' ? UNIT_OF_ERA[s.era] : u.type) === 'ranged', flies = (o) => !!FOES[o.type].fly, R0 = Math.max(3, def.r + 0.8 + cov);
    if (tf && flies(tf) && !air) { tf = null; u.tgt = null; }   /* 飛ぶ敵には手が出ない */
    /* 命令がないときは、持ち場のまわりの敵だけを相手にする（逃げる敵は、届くところにいるあいだだけ撃つ） */
    if (!u.tgt) u.post ||= [u.x, u.y];
    const far = (o) => Math.hypot(o.x - u.post[0], o.y - u.post[1]) > R0 + LEASH || (o.rout && Math.hypot(o.x - u.x, o.y - u.y) > def.r + cov);
    let f = tf || tw || (tc ? null : (air && nearest(s.foes, u.x, u.y, R0, (o) => !flies(o) || far(o))) || nearest(s.foes, u.x, u.y, R0, (o) => (!air && flies(o)) || far(o)));
    let camp = tc;
    if (camp) f = { x: camp.x + 0.5, y: camp.y + 0.5 };
    if (!f) {
      if (u.back) { u.back = false; if (u.post && Math.hypot(u.post[0] - u.x, u.post[1] - u.y) > 0.6) { u.pat = null; u.path = route(s, u, u.post[0], u.post[1], true); continue; } }   /* 追い払ったら、持ち場へ戻る */
      // 平時の見回り：兵は持ち場（最後に止まった場所）のまわりを、ときどき歩いて回る
      if (!calm || u.type === 'hero') { u.pat = null; continue; }
      u.post ||= [u.x, u.y];
      if (u.pat) { u.act = 'walk'; if (walk(s, u, u.pat[0], u.pat[1], def.sp * 0.45, dt)) { u.pat = null; u.idle = 0; u.wait = 4 + rnd() * 7; if (u.home != null && rnd() < 0.55) u.drill = 1.8 + rnd() * 1.6; } continue; }
      /* 稽古：小屋の兵は、見回りの合間に小屋へ向かって素振りや的当てをする */
      if (u.drill > 0) { u.drill -= dt; const hx = (u.home % s.w) + 0.5, hy = ((u.home / s.w) | 0) + 0.5; if (Math.hypot(hx - u.x, hy - u.y) < 3) { u.a = Math.atan2(hx - u.x, hy - u.y); u.act = 'attack'; continue; } u.drill = 0; }
      u.idle = (u.idle || 0) + dt;
      if (u.idle > (u.wait ?? 3 + rnd() * 6)) {
        const a = rnd() * 6.283, r = 0.6 + rnd() * 1.1, tx = u.post[0] + Math.cos(a) * r, ty = u.post[1] + Math.sin(a) * r;
        const free = (x, y) => u.fly || passable(s, Math.floor(x), Math.floor(y)) && !(s.b[Math.floor(y) * s.w + Math.floor(x)] && !walkOn(B[s.b[Math.floor(y) * s.w + Math.floor(x)].id]));
        if (free(tx, ty) && free((tx + u.x) / 2, (ty + u.y) / 2)) u.pat = [tx, ty]; else u.idle = 0;
      }
      continue;
    }
    u.pat = null;
    const d = Math.hypot(f.x - u.x, f.y - u.y);
    u.a = Math.atan2(f.x - u.x, f.y - u.y);
    if (d > def.r + cov + (camp ? 0.45 : tw ? WILD[tw.type].size * 0.2 : 0)) { u.act = 'walk'; if (!u.tgt) u.back = true; walk(s, u, f.x, f.y, def.sp, dt); continue; }
    u.act = 'attack'; u.hot = true; u.skGo = !tw && !camp && !(u.skT > 0) && skillOf(s, u);   /* 次の一撃は技（画面が溜めを見せる） */ if (!hot) u.cd = Math.max(u.cd, Math.min(WIND, def.cd * 0.6));
    if (u.cd <= 0) {
      u.cd = def.cd; let done = 0, sp = null, sk = null;
      const [hit, crit] = blow(), dmg = (u.type === 'hero' ? def.dmg : def.dmg * drilled(s, u) * lead(u.x, u.y)) * weak * hit;   /* 主人公の部隊は、率いている部族が戦う */
      const role = roleOf(u.type);
      if (tw) done = hurtWild(s, tw, dmg, u);
      else if (camp) hurtCamp(s, camp, done = dmg * (role === 'siege' ? ROLE.siege.camp : role === 'mounted' ? ROLE.mounted.vs : 1));
      else {
        const K = !(u.skT > 0) && skillOf(s, u) ? SKILL[u.type] : null, reach = def.r + cov;
        done = hurtFoe(s, f, dmg * (K ? K.k : 1) * (role === 'mounted' && FOES[f.type].kind === 'siege' ? ROLE.mounted.vs : 1), def.shot);
        if (role === 'siege') { let hit = 0; for (const o of splashOf(s, f, ROLE.siege.blast, ROLE.siege.max)) { (sp ||= []).push([o.uid, hurtFoe(s, o, dmg * ROLE.siege.splash, def.shot)]); hit++; } if (hit) events.push({ t: 'blast', x: f.x, y: f.y }); }
        if (K) { const more = cast(s, u, f, dmg, { reach, hurt: (o, n) => hurtFoe(s, o, n, def.shot), open: (x, y) => standAt(s, x, y) }); if (more.length) (sp ||= []).push(...more); u.skT = K.cd; u.skGo = false; sk = u.type; }
      }
      events.push({ t: 'shot', kind: (u.type === 'hero' ? tribeOf(s).shot : def.shot) || 'melee', x: u.x, y: u.y, tx: f.x, ty: f.y, h: 0.12, camp: !!camp, by: u.uid, to: camp ? null : f.uid, dmg: done, crit, sp, sk, fly: f.fly });
      if (sk) events.push({ t: 'skill', k: sk, uid: u.uid, x: u.x, y: u.y, tx: f.x, ty: f.y });
    }
  }

  // 敵
  holds(s);
  const fd0 = s.foes.length ? field(s) : null;
  /* 船を狙う敵は、集落ではなく宇宙センターへ向かう */
  const sci = s.foes.some((f) => f.ship && !f.dead) ? s.b.findIndex((q) => q && q.id === 'spacecenter') : -1, fdS = sci >= 0 ? field(s, sci) : null;
  const strike1 = (f, def, u) => { f.cd = def.cd; const dmg = hurtUnit(s, u, (f.ad ?? def.dmg) * sway()); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: u.x, ty: u.y, h: 0.12, foe: true, by: f.uid, to: u.uid, dmg }); };
  let tws = null;
  const H = { events, walk, path: (x0, y0, x1, y1) => findPath(s, x0, y0, x1, y1), open: (x, y) => standAt(s, x, y), hurt: (f, n) => hurtFoe(s, f, n, 'fire'),
    towers: () => (tws ||= s.b.reduce((a, q, i) => (q && B[q.id].tw && a.push(i), a), [])), range: (i) => towerRange(s, B[s.b[i].id], i % s.w, (i / s.w) | 0).r,
    duel: (f, def, u) => { f.a = Math.atan2(u.x - f.x, u.y - f.y); f.act = 'attack'; const hot = f.wasHot; f.hot = true; if (!hot) f.cd = Math.max(f.cd, Math.min(WIND, def.cd * 0.6)); if (f.cd <= 0) strike1(f, def, u); } };
  if (s.foes.length) squads(s, dt, H);
  for (const f of s.foes) {
    if (f.dead) continue;
    if (ail(f, dt, H)) continue;
    if (f.mark != null && !s.b[f.mark]) { f.mark = null; f.thief = 0; }
    const def = FOES[f.type], here = Math.floor(f.y) * s.w + Math.floor(f.x);
    const toShip = !!(f.ship && fdS && (def.fly || fdS[here] < 1e8)), mk = !toShip && f.mark != null && !(f.go || f.rout) ? fieldTo(s, f.mark) : null, aimed = !!mk && (def.fly || mk[here] < 1e8), fd = toShip ? fdS : aimed ? mk : fd0;   /* 歩いて届かないなら集落へ */
    if (f.rush > 0) f.rush -= dt;
    f.drill = 0; f.hop = 0; f.wasHot = f.hot;
    f.fly = def.fly;
    f.cd = Math.max(0, f.cd - dt);
    f.act = 'walk'; const hot = f.hot; f.hot = false;
    const set = () => { f.act = 'attack'; f.hot = true; if (!hot) f.cd = Math.max(f.cd, Math.min(WIND, def.cd * 0.6)); };   /* 構えてから打つ */
    if (f.rout && (f.rt || 0) < 0) { f.rt += dt; f.act = 'idle'; continue; }   /* 逃げ出す前の、ひと呼吸 */
    if (f.rout) { const dx = f.x - s.cx - 0.5, dy = f.y - s.cy - 0.5, d = Math.hypot(dx, dy) || 1; f.fly = true; walk(s, f, f.x + dx / d * 3, f.y + dy / d * 3, def.sp * 1.5, dt); f.fly = def.fly; f.rt = (f.rt || 0) + dt; if (f.rt > 7 || f.x < 0.5 || f.y < 0.5 || f.x > s.w - 0.5 || f.y > s.h - 0.5) f.dead = true; continue; }
    // 近くの兵を優先して襲う（引き上げているあいだと、一騎打ちのあいだは作戦どおりに動く）
    if (f.go) f.holder = null;
    if (f.holder != null) {
      const u = s.units.find((q) => q.uid === f.holder);
      if (u) {
        f.a = Math.atan2(u.x - f.x, u.y - f.y); set();
        if (f.cd <= 0) { f.cd = def.cd; const dmg = hurtUnit(s, u, (f.ad ?? def.dmg) * sway()); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: u.x, ty: u.y, h: 0.12, foe: true, by: f.uid, to: u.uid, dmg }); }
        continue;
      }
      f.holder = null;
    }
    if (command(s, f, def, dt, H)) continue;
    if (def.r > 1 && !def.fly && f.cd <= 0) { const u = nearest(s.units, f.x, f.y, def.r); if (u) { f.cd = def.cd; const dmg = hurtUnit(s, u, (f.ad ?? def.dmg) * sway()); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: u.x, ty: u.y, h: 0.12, foe: true, by: f.uid, to: u.uid, dmg }); } }
    const cx = Math.floor(f.x), cy = Math.floor(f.y), kind = f.boss ? 'boss' : def.kind;
    /* 目についた建物を襲う：何を狙うかは種別で決まる。いちど決めたら、壊すか無くなるまで変えない */
    if (!toShip && !aimed && !f.noaim && kind !== 'boss') {
      let bt = f.aim ?? -1;
      if (bt >= 0 && (!s.b[bt] || aimRank(s, kind, s.b[bt], bt) == null)) bt = -1;
      if (bt < 0) { f.aimT = (f.aimT || 0) - dt; if (f.aimT <= 0) { f.aimT = 0.25; bt = pickAim(s, f, def, kind); } }
      f.aim = bt >= 0 ? bt : null;
      if (bt >= 0) { const px = (bt % s.w) + 0.5, py = ((bt / s.w) | 0) + 0.5, d2 = Math.hypot(px - f.x, py - f.y);
        f.a = Math.atan2(px - f.x, py - f.y);
        if (d2 <= Math.max(0.95, def.r)) { set(); if (f.cd <= 0) { f.cd = def.cd; alarm(s, bt); hurtBld(s, bt, foeBd(f, def, B[s.b[bt].id])); events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: px, ty: py, h: def.fly ? 0.3 : 0.12, foe: true, bld: true, by: f.uid, tile: bt }); } }
        else { const fl = f.fly; f.fly = true; walk(s, f, px, py, def.sp, dt); f.fly = fl; }
        continue; }
    }
    let tx = toShip ? sci % s.w : aimed ? f.mark % s.w : s.cx, ty = toShip ? (sci / s.w) | 0 : aimed ? (f.mark / s.w) | 0 : s.cy;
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
    const block = tb && !walkOn(B[tb.id]) && (!def.fly || atCenter || atShip || (aimed && ti === f.mark));
    if (block && Math.hypot(px - f.x, py - f.y) <= Math.max(0.95, def.r)) {
      set();
      f.a = Math.atan2(px - f.x, py - f.y);
      if (f.thief && ti === f.mark) { f.act = 'attack'; f.drill = 1; snatch(s, f, ti, dt, H); continue; }   /* 盗む者は、壊さずにつかんで逃げる */
      if (f.cd <= 0) {
        f.cd = def.cd;
        if (atCenter) { const cb = s.b[ti]; if (cb && (cb.hp ?? 1) > 0) { if (cb.hp == null) events.push({ t: 'siege', x: s.cx, y: s.cy }); alarm(s, ti); hurtBld(s, ti, f.ab ?? def.bd); } else loot(s, f); }   /* まず集落の守り（HP）を削り、破ってから奪う */
        else if (!atShip) { alarm(s, ti); hurtBld(s, ti, foeBd(f, def, B[tb.id])); }   /* 宇宙センターは壊さない：取り囲んで組み立てを止める */
        events.push({ t: 'shot', kind: def.shot || 'melee', x: f.x, y: f.y, tx: px, ty: py, h: def.fly ? 0.3 : 0.12, foe: true, bld: true, by: f.uid, tile: ti });
      }
    } else walk(s, f, px, py, def.sp, dt);
  }

  // 拠点の自動射撃：集落・開拓地・城は、近づいた地上の敵を自分で撃つ（操作はいらない。飛ぶ敵は撃てない）
  if (s.foes.length) {
    for (let i = 0; i < s.b.length; i++) {
      const q = s.b[i]; if (!q || !B[q.id].gun || q.out) continue;
      q.gcd = Math.max(0, (q.gcd || 0) - dt); if (q.gcd > 0) continue;
      const g = gunOf(s, q.id), gx = (i % s.w) + 0.5, gy = ((i / s.w) | 0) + 0.5;
      const f = pickFoe(s, gx, gy, g.r, g, fd0);
      if (!f) continue;
      q.gcd = g.cd; const [hit, crit] = blow(), dmg = hurtFoe(s, f, g.dmg * weak * hit, g.shot);
      events.push({ t: 'shot', kind: g.shot, x: gx, y: gy, tx: f.x, ty: f.y, h: 0.7, gun: true, to: f.uid, dmg, crit, fly: f.fly });
    }
  }
  // 塔
  if (s.foes.length) {
    const tw = towers(s), cds = TOWERS.get(s).cd;
    for (const f of s.foes) { if (f.pin > 0) f.pin -= dt; if (f.twT != null) f.twT += dt; }
    for (const i of tw) {
      const b = s.b[i];
      if (!b || !B[b.id].tw) continue;   /* 一覧は1刻みごとに作り直すので、その間に改築・破壊で塔でなくなったものは飛ばす */
      const def = B[b.id], x = (i % s.w) + 0.5, y = ((i / s.w) | 0) + 0.5;
      const cd = (cds.get(i) || 0) - dt;
      if (cd > 0) { cds.set(i, cd); continue; }
      const f = pickFoe(s, x, y, towerRange(s, def, i % s.w, (i / s.w) | 0).r, def.tw, fd0);
      if (!f) { cds.set(i, 0); continue; }
      const [hit, crit] = blow(boostBy(b, 'crit')), k = hit * (1 + boostBy(b, 'dmg')) * weak * lead(x, y) * (def.power < 0 ? (b.nowire ? 0.3 : Math.max(0.3, s.st.pr)) : 1) * defBoost(s);   /* 電気の届かない機銃塔は 3 割 */
      cds.set(i, def.tw.cd / (lead(x, y) > 1 ? 1.15 : 1));
      let sp = null; if (def.tw.splash) for (const o of splashOf(s, f, def.tw.splash, 3)) (sp ||= []).push([o.uid, hurtFoe(s, o, def.tw.dmg * k * 0.4, def.tw.shot)]);
      const dmg = hurtFoe(s, f, def.tw.dmg * k, def.tw.shot);
      events.push({ t: 'shot', kind: def.tw.shot, x, y, tx: f.x, ty: f.y, h: 0.6, tower: i, fly: f.fly, to: f.uid, dmg, crit, sp });
      /* 十字砲火：別の塔が続けて同じ敵を撃つと、足が止まる */
      if (!f.dead && f.hp > 0 && f.twI != null && f.twI !== i && f.twT <= CROSS.within) { events.push({ t: 'cross', x: f.x, y: f.y, first: !(f.pin > 0), tw: [f.twI, i], kind: def.tw.shot }); f.pin = CROSS.hold; }
      f.twI = i; f.twT = 0;
    }
  } else if (s.tick % 5 === 0) {
    // 平時は建物が少しずつ直る
    /* 建物は勝手には直らない：波を退けたときにだけ直る（waves） */
  }
  fires(s, dt);
  if (s.foes.some((f) => f.dead)) s.foes = s.foes.filter((f) => !f.dead);
  if (s.units.some((u) => u.dead)) { s.units = s.units.filter((u) => !u.dead); recalc(s); }
}
