// 災害：選択肢はなく、場所で被害が決まる（DOM 非依存。状態は s.dis に持つ。モデルは calamity.js）
//   竜巻   領土を横切り、通り道の建物を壊す。森を通るたびに弱まる（5マスほどで消える）
//   地震   震源のまわりの建物が、近いほど大きく傷む
//   洪水   水辺から2マスまでが水に浸かり、建物が止まって傷む（橋・漁場・港は平気）
//   隕石   落ちたマスの建物は消え、まわりは傷んで燃える
//   疫病   家から隣の家へうつる。井戸のそば・病院のそばにはうつらない。主人公がそばにいれば早く治る
//   干ばつ 水辺から離れた畑と採集場の産出が落ちる
//   吹雪   冬だけ。雪雲の下の建物は産出が落ち、兵は傷む
import { BUILDINGS as B, TERRAIN as T, FEAT, DIFFS, CRISES } from './data.js';
import { recalc, log, terrR, inTerr, season, heroOf, panicHit, canalNear } from './sim.js';
import { hurtBld, hurtUnit, ignite, watered, bldMaxHp, unitMaxHp } from './battle.js';

const rnd = Math.random;
/** 描画・音のための出来事（main が毎フレーム取り出す） */
export const events = [];
export const DIS = {
  tornado: { name: '竜巻', icon: '🌪️' },
  quake: { name: '地震', icon: '🫨' },
  flood: { name: '洪水', icon: '🌊' },
  meteor: { name: '隕石', icon: '☄️' },
  plague: { name: '疫病', icon: '🤒' },
  drought: { name: '干ばつ', icon: '🏜️' },
  blizzard: { name: '吹雪', icon: '🌨️' },
  panic: { name: '恐慌', icon: '📉' },   /* 時代の危機でだけ起きる */
};
// 最初の災害までと、次までの間隔（秒）
export const DIS_TIME = { first: 260, every: [120, 200] };

const tileB = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? null : s.b[y * s.w + x]);
const isHouse = (b) => b && B[b.id].housing && !B[b.id].fixed;
export const waterNear = (s, x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.terrain[ny * s.w + nx] === T.WATER && !s.b[ny * s.w + nx]) return Math.max(Math.abs(dx), Math.abs(dy)); } return 0; };
function eachB(s, fn) { for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b) fn(b, i % s.w, (i / s.w) | 0, i); } }
/** 火のそば（焚き火・発電所から 2 マス以内）は吹雪でも凍らない */
export const WARM_R = 2;
const HEAT = { campfire: 1, coalplant: 1, fusion: 1 };
export function warm(s, x, y) { for (let dy = -WARM_R; dy <= WARM_R; dy++) for (let dx = -WARM_R; dx <= WARM_R; dx++) { const b = tileB(s, x + dx, y + dy); if (b && HEAT[b.id] && Math.hypot(dx, dy) <= WARM_R + 0.3) return true; } return false; }
/** 避難所が届いているか */
export const SHELTER_R = 3;
export function sheltered(s, x, y) { for (let dy = -SHELTER_R; dy <= SHELTER_R; dy++) for (let dx = -SHELTER_R; dx <= SHELTER_R; dx++) { const b = tileB(s, x + dx, y + dy); if (b && B[b.id].shelter && Math.hypot(dx, dy) <= SHELTER_R + 0.5) return true; } return false; }
function losePop(s, n) { n = Math.min(Math.max(0, s.pop - 4), n); s.pop -= n; return n; }

// ---------- 起こす ----------
const START = {
  tornado(s) {
    // 領土の外から入り、集落の近くをかすめて反対側へ抜ける
    const a = rnd() * 6.283, R = terrR(s) + 4, off = (rnd() - 0.5) * terrR(s) * 0.9;
    const sx = s.cx + 0.5 + Math.cos(a) * R - Math.sin(a) * off, sy = s.cy + 0.5 + Math.sin(a) * R + Math.cos(a) * off;
    return { x: sx, y: sy, vx: -Math.cos(a), vy: -Math.sin(a), sp: 0.5 + rnd() * 0.2, warn: 5, life: (2 * R) / 0.55 + 5, hitAt: 0, wob: rnd() * 6 };
  },
  quake(s) {
    const a = rnd() * 6.283, d = rnd() * terrR(s) * 0.7;
    return { x: Math.max(0, Math.min(s.w - 1, Math.round(s.cx + Math.cos(a) * d))), y: Math.max(0, Math.min(s.h - 1, Math.round(s.cy + Math.sin(a) * d))), r: 4 + Math.min(3, s.era * 0.4), life: 7, a: rnd() * 3.14, jolt: 0 };
  },
  flood(s) {
    // 領土の中の水辺を1つ選び、その水域のまわりを浸す
    const c = [];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.terrain[y * s.w + x] === T.WATER && !s.b[y * s.w + x] && inTerr(s, x, y)) c.push([x, y]);
    if (!c.length) return null;
    const [wx, wy] = c[Math.floor(rnd() * c.length)], tiles = [];
    for (let y = wy - 6; y <= wy + 6; y++) for (let x = wx - 6; x <= wx + 6; x++) {
      if (x < 0 || y < 0 || x >= s.w || y >= s.h || Math.hypot(x - wx, y - wy) > 6.2) continue;
      const t = s.terrain[y * s.w + x];
      if (t === T.WATER || t === T.MOUNTAIN) continue;
      const d = waterNear(s, x, y, 2);
      if (d && !leveed(s, x, y)) tiles.push([x, y, d]);
    }
    return tiles.length ? { x: wx, y: wy, tiles, life: 30, rise: 0 } : null;
  },
  meteor(s) {
    // 水や山の上には落とさない
    let x = s.cx, y = s.cy;
    for (let n = 0; n < 30; n++) { const a = rnd() * 6.283, d = rnd() * terrR(s) * 0.85; x = Math.round(s.cx + Math.cos(a) * d); y = Math.round(s.cy + Math.sin(a) * d); x = Math.max(0, Math.min(s.w - 1, x)); y = Math.max(0, Math.min(s.h - 1, y)); const tt = s.terrain[y * s.w + x]; if (tt !== T.WATER && tt !== T.MOUNTAIN && (x !== s.cx || y !== s.cy)) break; }
    return { x, y, fall: 2.4, life: 2.4 + 60, a: rnd() * 6.283 };
  },
  plague(s) {
    const c = [];
    eachB(s, (b, x, y, i) => { if (isHouse(b) && !watered(s, x, y)) c.push(i); });
    if (c.length < 4) return null;
    return { sick: { [c[Math.floor(rnd() * c.length)]]: 16 }, done: {}, life: 90, tickAt: 0, dead: 0, x: 0, y: 0 };
  },
  drought(s) {
    const tiles = [];
    eachB(s, (b, x, y) => { if ((b.id === 'farm' || b.id === 'gatherer') && !waterNear(s, x, y, 2) && !canalNear(s, x, y, 2)) tiles.push([x, y]); });
    return tiles.length >= 2 ? { tiles, life: 45, x: s.cx, y: s.cy } : null;
  },
  blizzard(s) {
    const a = rnd() * 6.283, R = terrR(s) * 0.6;
    return { x: s.cx + 0.5 + Math.cos(a) * R, y: s.cy + 0.5 + Math.sin(a) * R, vx: -Math.cos(a) * 0.12, vy: -Math.sin(a) * 0.12, r: 4, life: 28, hitAt: 0 };
  },
};
/** 建てる場所の危なさ（表示用）：洪水で浸かるマスか（1=水辺の隣, 2=その外） */
export function floodRisk(s, def, x, y) { return def.bridge || def.road || def.levee || def.canal || def.wall || def.need === T.WATER || s.terrain[y * s.w + x] === T.WATER || leveed(s, x, y) ? 0 : waterNear(s, x, y, 2); }
/** となりに堤防があるか */
export function leveed(s, x, y) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const b = tileB(s, x + dx, y + dy); if (b && B[b.id].levee) return true; } return false; }
/** いま起こせる災害と重み */
function pool(s) {
  const se = season(s), w = { quake: 2, meteor: 0.7 + s.era * 0.1 };
  w.tornado = se === 1 || se === 2 ? 3 : 1;
  w.flood = se === 0 || s.rainy ? 3 : 1;
  if (s.era >= 1) w.plague = (s.st.hospitals ? 0.5 : 2.5);
  if (se === 1) w.drought = 3;
  if (se === 3) { w.blizzard = 4; w.tornado = 0; w.flood = 0.3; }
  return w;
}
/** 災害を起こす（k を省くと重みで選ぶ）。起こせなければ null */
export function start(s, k) {
  s.dis ||= [];
  if (!k) {
    const w = pool(s);
    for (const d of s.dis) delete w[d.k];
    if (s.lastDis) w[s.lastDis] = (w[s.lastDis] || 0) * 0.3;
    let tot = 0; for (const id in w) tot += w[id];
    let x = rnd() * tot; k = Object.keys(w)[0];
    for (const id in w) { x -= w[id]; if (x <= 0) { k = id; break; } }
  }
  const d = START[k]?.(s);
  if (!d) return null;
  d.k = k; d.uid = (s.uid = (s.uid || 1) + 1); d.t = 0;
  s.dis.push(d); s.lastDis = k;
  log(s, DIS[k].icon, `${DIS[k].name}が起きた`, 'bad');
  events.push({ t: 'start', k, d });
  return d;
}

// ---------- 進める ----------
const hurtAround = (s, x, y, r, frac, fall) => {
  let n = 0;
  for (let ty = Math.floor(y - r); ty <= Math.ceil(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.ceil(x + r); tx++) {
    const b = tileB(s, tx, ty);
    if (!b || B[b.id].fixed) continue;
    const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
    if (d > r) continue;
    const k = fall ? 1 - (d / r) * fall : 1;
    hurtBld(s, ty * s.w + tx, bldMaxHp(B[b.id]) * frac * k * (B[b.id].road ? 0 : 1));
    n++;
  }
  return n;
};
const STEP = {
  tornado(s, d, dt) {
    if (d.t < d.warn) return;
    d.wob += dt;
    const sx = Math.sin(d.wob * 0.9) * 0.35;
    d.x += (d.vx - d.vy * sx) * d.sp * dt; d.y += (d.vy + d.vx * sx) * d.sp * dt;
    d.hitAt -= dt;
    if (d.hitAt > 0) return;
    d.hitAt = 0.5;
    // 森は風よけになる：木をなぎ倒すたびに弱まり、力が尽きると消える
    { const fx = Math.floor(d.x), fy = Math.floor(d.y), fi = fy * s.w + fx;
      if (fx >= 0 && fy >= 0 && fx < s.w && fy < s.h && s.terrain[fi] === T.FOREST && !s.b[fi] && inTerr(s, fx, fy)) {   /* 領土の中の森だけが風よけになる */
        s.terrain[fi] = T.GRASS; s.mapVer++; d.pow = (d.pow ?? 1) - 0.14; d.felled = (d.felled || 0) + 1;
        events.push({ t: 'fell', k: 'tornado', x: fx, y: fy });
        if (d.pow <= 0.3) d.life = Math.min(d.life, d.t + 3);
      } }
    if (hurtAround(s, d.x, d.y, 1.15, 0.2 * (d.pow ?? 1), 0.5)) events.push({ t: 'hit', k: 'tornado', x: d.x, y: d.y });
    for (const u of s.units || []) if (!u.down && Math.hypot(u.x - d.x, u.y - d.y) < 1.1) hurtUnit(s, u, unitMaxHp(s, u) * 0.08 + 6 * (s.era + 1));
    const cx = Math.floor(d.x), cy = Math.floor(d.y), b = tileB(s, cx, cy);
    if (isHouse(b) && rnd() < 0.25 && !sheltered(s, cx, cy)) losePop(s, 1);
  },
  quake(s, d) {
    // 1.2秒で本震、4.2秒で余震
    const jolt = d.t >= 4.2 ? 2 : d.t >= 1.2 ? 1 : 0;
    if (jolt === d.jolt) return;
    d.jolt = jolt;
    const n = hurtAround(s, d.x + 0.5, d.y + 0.5, d.r, jolt === 1 ? 0.7 : 0.25, 0.9);
    if (jolt === 1) { let dead = 0; eachB(s, (b, x, y) => { if (isHouse(b) && Math.hypot(x - d.x, y - d.y) <= d.r * 0.5 && rnd() < 0.3 && !sheltered(s, x, y)) dead += losePop(s, 1); }); d.dead = dead; }
    events.push({ t: 'hit', k: 'quake', x: d.x, y: d.y, big: jolt === 1, n });
  },
  flood(s, d, dt) {
    d.rise = d.t < 4 ? d.t / 4 : d.t > d.life - 5 ? Math.max(0, (d.life - d.t) / 5) : 1;
    for (const [x, y, dist] of d.tiles) {
      const b = tileB(s, x, y);
      if (b && !b.flood && leveed(s, x, y)) continue;   /* 洪水の途中で堤防を置いても効く */
      if (!b || B[b.id].bridge || B[b.id].need === T.WATER || B[b.id].road || B[b.id].canal || B[b.id].wall) continue;   /* 壁・門は水に浸かっても平気 */
      const on = d.rise > (dist === 1 ? 0.3 : 0.75);
      if (on !== !!b.flood) { if (on) b.flood = 1; else delete b.flood; d.dirty = true; }
      if (on) hurtBld(s, y * s.w + x, bldMaxHp(B[b.id]) * (dist === 1 ? 0.035 : 0.012) * dt);
    }
    if (d.dirty) { d.dirty = false; recalc(s); }
  },
  meteor(s, d) {
    if (d.hit || d.t < d.fall) return;
    d.hit = true;
    const i = d.y * s.w + d.x, b = s.b[i];
    let dead = 0;
    if (b && !B[b.id].fixed) { if (isHouse(b) && !sheltered(s, d.x, d.y)) dead += losePop(s, Math.ceil(B[b.id].housing * 0.3)); hurtBld(s, i, 1e9); }
    hurtAround(s, d.x + 0.5, d.y + 0.5, 2.1, 0.6, 0.8);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (d.y + dy) * s.w + d.x + dx; if (s.b[j] && rnd() < 0.6) ignite(s, j); }
    for (const u of s.units || []) if (!u.down && Math.hypot(u.x - d.x - 0.5, u.y - d.y - 0.5) < 1.8) hurtUnit(s, u, 40 * Math.pow(s.era + 1, 1.8));
    if (s.terrain[i] === T.FOREST) { s.terrain[i] = T.GRASS; s.mapVer++; }
    /* 爪痕：落ちた跡に鉱脈が残る（となりの採石場が潤う） */
    if (s.terrain[i] === T.GRASS && !s.b[i] && s.feat[i] === FEAT.NONE) { s.feat[i] = FEAT.ORE; s.mapVer++; events.push({ t: 'scar', k: 'meteor', tiles: [[d.x, d.y]] }); log(s, '☄️', '隕石の跡に鉱脈が残った（となりの石切り場の産出が増える）', 'good'); }
    d.dead = dead;
    events.push({ t: 'hit', k: 'meteor', x: d.x, y: d.y });
  },
  plague(s, d, dt) {
    const hero = heroOf(s);
    let n = 0, sx = 0, sy = 0;
    for (const key of Object.keys(d.sick)) {
      const i = +key, b = s.b[i], x = i % s.w, y = (i / s.w) | 0;
      if (!isHouse(b)) { delete d.sick[key]; continue; }
      const cure = hero && Math.hypot(hero.x - x - 0.5, hero.y - y - 0.5) <= 2.2;   // 科学者がそばにいれば、早く治る
      d.sick[key] -= dt * (cure ? 3 : 1);
      if (cure && (d.cureAt = (d.cureAt || 0) - dt) <= 0) { d.cureAt = 0.8; events.push({ t: 'curing', k: 'plague', x, y }); }
      if (d.sick[key] <= 0) { delete d.sick[key]; d.done[key] = 1; events.push({ t: 'cured', k: 'plague', x, y }); continue; }
      n++; sx += x; sy += y;
    }
    if (n) { d.x = sx / n; d.y = sy / n; }
    d.tickAt -= dt;
    if (d.tickAt <= 0) {
      d.tickAt = 4;
      const hosp = [];
      eachB(s, (b, x, y) => { if (b.id === 'hospital' && b.eff > 0.5) hosp.push([x, y]); });
      for (const key of Object.keys(d.sick)) {
        const i = +key, x = i % s.w, y = (i / s.w) | 0;
        if (rnd() < 0.6 * (s.fx.guard ?? 1)) d.dead += losePop(s, 1);   /* 薬草・不屈・軍事文明（💀）は疫病の死者を減らす */
        const cure = hero && Math.hypot(hero.x - x - 0.5, hero.y - y - 0.5) <= 2.2;
        if (cure) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, j = ny * s.w + nx, nb = tileB(s, nx, ny);
          if ((!dx && !dy) || !isHouse(nb) || d.sick[j] || d.done[j]) continue;
          if (watered(s, nx, ny) || hosp.some(([hx, hy]) => Math.hypot(hx - nx, hy - ny) <= 4)) continue;   // 井戸・病院のそばにはうつらない
          if (rnd() < 0.33) { d.sick[j] = 16; events.push({ t: 'hit', k: 'plague', x: nx, y: ny }); }
        }
      }
    }
    if (!Object.keys(d.sick).length) d.life = Math.min(d.life, d.t);
  },
  panic(s, d) {
    const on = d.t < d.life - 0.5;
    for (const [x, y] of d.tiles) { const b = tileB(s, x, y); if (b && !!b.panic !== on) { if (on) b.panic = 1; else delete b.panic; d.dirty = true; } }
    if (d.dirty) { d.dirty = false; recalc(s); }
  },
  drought(s, d) {
    const on = d.t < d.life - 0.5;
    for (const [x, y] of d.tiles) { const b = tileB(s, x, y), dry = on && !canalNear(s, x, y, 2); if (b && !!b.dry !== dry) { if (dry) b.dry = 1; else delete b.dry; d.dirty = true; } }   /* 途中で水路を引けば、そこから潤う */
    if (d.dirty) { d.dirty = false; recalc(s); }
  },
  blizzard(s, d, dt) {
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.hitAt -= dt;
    if (d.hitAt > 0) return;
    d.hitAt = 1;
    const on = d.t < d.life - 1.2;
    let ch = false;
    eachB(s, (b, x, y) => { const c = on && Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) <= d.r && !warm(s, x, y); if (!!b.cold !== c) { if (c) b.cold = 1; else delete b.cold; ch = true; } if (c && b.fire) b.fire = Math.min(b.fire, 1); });
    for (const u of s.units || []) if (on && !u.down && u.type !== 'hero' && Math.hypot(u.x - d.x, u.y - d.y) <= d.r && !warm(s, Math.floor(u.x), Math.floor(u.y))) hurtUnit(s, u, 2 * Math.pow(s.era + 1, 1.6));
    if (ch) recalc(s);
  },
};
const SILT_MAX = 6;
function end(s, d) {
  // 残した印を外す
  let ch = false;
  for (const b of s.b) if (b && ((d.k === 'flood' && b.flood) || (d.k === 'drought' && b.dry) || (d.k === 'blizzard' && b.cold) || (d.k === 'panic' && b.panic))) { delete b[{ flood: 'flood', drought: 'dry', blizzard: 'cold', panic: 'panic' }[d.k]]; ch = true; }   /* 自分の印だけ外す（重なったほかの災害の印は残す） */
  /* 恵み：水が引いたあとの空き地は肥えた土になる（畑・採集場 +50%。ただし次の洪水でもまた浸かる） */
  if (d.k === 'flood') {
    const got = [];
    for (const [x, y] of d.tiles || []) { const i = y * s.w + x; if (got.length < SILT_MAX && s.terrain[i] === T.GRASS && !s.b[i] && s.feat[i] === FEAT.NONE && rnd() < 0.55) { s.feat[i] = FEAT.FERTILE; got.push([x, y]); } }
    if (got.length) { s.mapVer++; ch = true; events.push({ t: 'scar', k: 'flood', tiles: got }); log(s, '🌊', `水が引いた跡の ${got.length} マスが、肥えた土になった`, 'good'); }
  }
  if (ch) recalc(s);
  if (d.k === 'plague' && d.dead) log(s, DIS.plague.icon, `疫病がおさまった 👥-${d.dead}`, '');
  events.push({ t: 'end', k: d.k, d });
}

/** dt 秒ぶん災害を進める（ゲーム内の秒） */
/** 時代の危機のうち、盤面で起きるもの。sim.js が s.ordeal を立て、ここで起こして決着を付ける */
const countB = (s) => { let n = 0; for (const b of s.b) if (b && !B[b.id].road && !B[b.id].wall && !B[b.id].part && b.id !== 'site') n++; return n; };
function ordeal(s) {
  const o = s.ordeal;
  if (!o || o.done) return;
  const def = CRISES[o.i];
  if (o.want) {
    o.want = false;
    const ds = [];
    if (o.k === 'blizzard') ds.push({ k: 'blizzard', x: s.cx + 0.5, y: s.cy + 0.5, vx: 0, vy: 0, r: Math.max(terrR(s) + 3, ...(s.claims || []).map((c) => Math.hypot(c[0] - s.cx, c[1] - s.cy) + 5)), life: def.time, hitAt: 0, big: true });   /* 開拓地まで覆う */
    else if (o.k === 'plague') {
      const hosp = []; eachB(s, (b, x, y) => { if (b.id === 'hospital' && b.eff > 0.5) hosp.push([x, y]); });   /* 病院のそば（4マス）の家からは出ない */
      const c = []; eachB(s, (b, x, y, i) => { if (isHouse(b) && !watered(s, x, y) && !hosp.some(([hx, hy]) => Math.hypot(hx - x, hy - y) <= 4)) c.push(i); });
      if (c.length) { const sick = {}; for (let k = 0; k < Math.min(def.seeds, c.length); k++) sick[c.splice(Math.floor(rnd() * c.length), 1)[0]] = 16; ds.push({ k: 'plague', sick, done: {}, life: def.time, tickAt: 0, dead: 0, x: s.cx, y: s.cy, big: true }); }
    } else if (o.k === 'drought') {
      const tiles = []; eachB(s, (b, x, y) => { if ((b.id === 'farm' || b.id === 'gatherer') && !waterNear(s, x, y, 2) && !canalNear(s, x, y, 2)) tiles.push([x, y]); });
      if (tiles.length) ds.push({ k: 'drought', tiles, life: def.time, x: s.cx, y: s.cy, big: true });
    } else if (o.k === 'panic') {
      const tiles = []; eachB(s, (b, x, y) => { const def = B[b.id]; if (def.prod && def.prod.gold && !def.fixed) { if (panicHit(s, x, y)) tiles.push([x, y]); } });
      if (tiles.length) ds.push({ k: 'panic', tiles, life: def.time, x: s.cx, y: s.cy, big: true });
    } else if (o.k === 'storm') {
      for (const k of ['tornado', 'tornado', 'flood']) { const q = START[k](s); if (q) { q.k = k; q.big = true; ds.push(q); } }
      o.b0 = countB(s);
    }
    if (!ds.length) { o.done = 'ok'; o.val = 0; o.need = 0; return; }
    o.uids = [];
    for (const d of ds) { d.uid = (s.uid = (s.uid || 1) + 1); d.t = 0; s.dis.push(d); o.uids.push(d.uid); events.push({ t: 'start', k: d.k, d, big: true }); }
    o.total = Math.max(...ds.map((d) => d.life)); o.live = true;
    log(s, def.icon, `${def.name}が始まった`, 'bad');
  }
  const live = s.dis.filter((q) => o.uids.includes(q.uid));
  if (o.k === 'blizzard' || o.k === 'drought') { if (s.starving) o.starved = true; o.val = Math.floor(s.res.food); o.need = 0; o.ok = !o.starved; }
  else if (o.k === 'panic') { if (s.res.gold < 1) o.broke = true; o.val = Math.floor(s.res.gold); o.need = 0; o.ok = !o.broke; }
  else if (o.k === 'plague') { if (live[0]) o.dead = live[0].dead || 0; o.val = o.dead || 0; o.need = def.maxDead; o.ok = o.val <= o.need; }
  else { o.val = Math.max(0, o.b0 - countB(s), o.val || 0); o.need = def.maxLost; o.ok = o.val <= o.need; }
  o.left = Math.ceil(Math.max(0, ...live.map((d) => d.life - d.t)));
  if (!live.length) { o.done = o.ok ? 'ok' : 'fail'; o.live = false; }
}
export function step(s, dt) {
  s.dis ||= [];
  ordeal(s);
  s.disIn ??= DIS_TIME.first;
  s.disIn -= dt;
  if (s.disIn <= 0) {
    const diff = DIFFS[s.diff]?.crisis ?? 1;
    s.disIn = (DIS_TIME.every[0] + rnd() * (DIS_TIME.every[1] - DIS_TIME.every[0])) / Math.max(0.7, diff);
    /* 災害は時代ごとに 1 回まで。時代の災厄（大寒波・黒死病など）がある時代は、それが 1 回ぶん。
       戦いの最中・波の予告中・ロケットの組み立て中には起こさない（守りの判断をじゃましない） */
    const busy = (s.foes && s.foes.length) || (s.raid && s.raid.at - s.tick <= 25) || s.ship;
    if (busy) s.disIn = 6;
    else if (!CRISES[s.era] && s.disEra !== s.era && !s.dis.length) { s.disEra = s.era; start(s); }
  }
  for (const d of s.dis) {
    d.t += dt;
    STEP[d.k](s, d, dt);
    if (d.t >= d.life) { d.over = true; end(s, d); }
  }
  if (s.dis.some((d) => d.over)) s.dis = s.dis.filter((d) => !d.over);
}
/** 表示用：続いている災害（隕石の跡は除く） */
export const active = (s) => (s.dis || []).filter((d) => !(d.k === 'meteor' && d.hit));
