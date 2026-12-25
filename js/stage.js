// 街の情景：その場で演技する小さな場面（建設現場・踊り・祭り・露店など）を出し入れする（モデルは scenes.js）
import * as THREE from 'three';
import { room } from './spare.js';
import { soon, later, work } from './replay.js';
import { readyWar3 } from './war3.js';
import { createSite } from './construct.js';
import { eraKind } from './buildview.js';
import { SCENES as BASE, createScene as baseScene } from './scenes.js';
import { DISTRICT_SCENES, createDistrictScene } from './scenes4.js';   /* Astra 6.3 作：街の種類ごとの情景 */
import { createRibbonChild } from './ribbon.js';   /* Astra 6.3 作：娘と同じ赤いリボンの子 */
import { createScene3 } from './scenes3.js';   /* Astra 6.3 作：季節・火事・喜ぶ人・来訪者 */
import { createScene2 } from './scenes2.js';   /* Astra 6.3 作：等身のある人で作り直した情景 */
import { SEASONAL, createSeasonal } from './seasonal.js';
import { FIRESCENES, createFireScene } from './firescene.js';
import { CHEERS, createCheer } from './cheer.js';
import { VISITS, createVisit } from './visit.js';
import { SEASON_TICKS, BUILDINGS, FOES_OF_ERA } from './data.js';
// 季節の情景も同じ仕組みで扱う
const SCENES = { ...BASE, ...SEASONAL, ...FIRESCENES, ...CHEERS, ...VISITS, ...DISTRICT_SCENES };
const createScene = (id) => (DISTRICT_SCENES[id] ? createDistrictScene(id) : null) || createScene3(id) || (VISITS[id] ? createVisit(id) : CHEERS[id] ? createCheer(id) : FIRESCENES[id] ? createFireScene(id) : SEASONAL[id] ? createSeasonal(id) : createScene2(id) || baseScene(id));
const seasonOf = (s) => Math.floor(s.tick / SEASON_TICKS) % 4;
import { TERRAIN as T, FEAT } from './data.js';
import { inTerr, age } from './sim.js';
import { createElderPair, createElderGift } from './elder.js';   /* Astra 6.3 作：長老と孫、置いていく品 */
const ELDER_YEARS = [50, 100, 200];
import { createOffering } from './offering.js';   /* Astra 6.3 作：発射台に置かれていく花と灯り */
import { roads } from './roads.js';
import { route } from './haul.js';   /* 建物・水・山を避ける道筋 */
/** (x,z) から主人公のマスの手前まで、歩ける所を通る点の列。無ければ null（まっすぐ歩く） */
function walkPath(s, x, z, hero) {
  const from = Math.floor(z) * s.w + Math.floor(x), to = Math.floor(hero.y) * s.w + Math.floor(hero.x); if (from === to) return null;
  const p = route(s, from, to, 200); if (!p || p.length < 3) return null;
  return p.slice(1, -1).map((j) => [(j % s.w) + 0.5, ((j / s.w) | 0) + 0.5]);
}
/** 主人公のまわりで、現れる場所を探す：まず手前（カメラ側）、だめなら全周・少し近くも。草地か道だけ。無ければ null */
function spotNear(s, hero, r0) {
  for (let k = 0; k < 24; k++) { const a = k < 8 ? 0.5 + rnd() * 2.14 : rnd() * Math.PI * 2, r = k < 8 ? r0 : 1.8 + rnd() * (r0 - 1.2), x = hero.x + Math.cos(a) * r, z = hero.y + Math.sin(a) * r, tx = Math.floor(x), tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= s.w || tz >= s.h) continue; const i = tz * s.w + tx, b = s.b[i]; if (s.terrain[i] === T.GRASS && !b) return [x, z]; }
  return null;
}
/** 道筋の次の点へ dt*v だけ進む。道筋を歩き終えたら false */
function stepPath(o, path, dt, v) {
  while (path.length) { const [px, pz] = path[0], dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz); if (d <= Math.max(0.12, dt * v)) { o.x = px; o.z = pz; path.shift(); continue; } o.x += dx / d * dt * v; o.z += dz / d * dt * v; o.rot = Math.atan2(dx, dz); return true; }
  return false;
}

const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const SC = 1.35;   // 住民と同じくらいの見やすさに拡大

export class Stage {
  constructor(scene, lowEnd) {
    this.g = new THREE.Group();
    scene.add(this.g);
    this.list = [];
    this.k = lowEnd ? 0.5 : 1;
    this.t = 0; this.acc = 9; this.party = 0;
  }
  reset() {
    for (const a of this.list) this.g.remove(a.obj);
    this.list.length = 0; this.acc = 9; this.party = 0;
    if (this.rib) { this.g.remove(this.rib.obj); this.rib = null; } this.ribIn = undefined;
    if (this.offer) { this.g.remove(this.offer.obj); this.offer = null; }
    if (this.eld) { this.g.remove(this.eld.obj); this.eld = null; } for (const g of this.gifts || []) this.g.remove(g); this.gifts = []; this.giftsOf = null;
  }
  #add(id, x, z, opt = {}) {
    if (!SCENES[id]) return null;
    const a = { id, x, z, born: this.t, until: this.t + (opt.life ?? 40 + rnd() * 40), tile: opt.tile, key: opt.key, sc: opt.sc ?? SC, obj: new THREE.Group(), ph: rnd() * 10 }, ry = opt.rot ?? rnd() * 6.28;
    this.g.add(a.obj); this.list.push(a);
    /* 模型は、できしだい入れ替える（初めての情景は、数コマに分けて作る） */
    soon(() => createScene(id), (o) => { o.rotation.y = ry; o.scale.setScalar(0.01); this.g.remove(a.obj); a.obj = o; this.g.add(o); a.until += this.t - a.born; a.born = this.t; }, () => !a.dead && a.obj.parent === this.g);
    return a;
  }
  /** 行列の見物人：通り道の縁（道が続いていない側）に、道の方を向いて立たせる。1マスおき・左右交互に最大 max 組 */
  /** 石板に立ち寄る住民。(x, y) は石板の位置、(fx, fy) は石板の正面の向き（単位ベクトル）。同じ石板に先客がいれば出さない */
  visit(x, y, fx, fy, sec = 22) {
    const px = x + fx * 0.3, py = y + fy * 0.3;
    if (this.list.some((a) => a.key === 'visit' && !a.dead && Math.hypot(a.x - px, a.z - py) < 0.5)) return false;
    return !!this.#add(pick(['visit_child', 'visit_elder', 'visit_pair']), px, py, { life: sec, rot: Math.atan2(-fx, -fy), sc: 1.25, key: 'visit' });
  }
  watchers(tiles, isRoad, sec = 40, max = 8) {
    for (const a of this.list) if (a.key === 'parade' && !a.dead) a.until = this.t;
    let n = 0;
    tiles.forEach(([x, y], k) => {
      if (n >= max || k % 2) return;
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !isRoad(x + dx, y + dy));
      if (!sides.length) return;
      const [dx, dy] = sides[(k >> 1) % sides.length];
      if (this.#add(pick(['cheer_pair', 'cheer_family', 'cheer_kids', 'cheer_pair', 'gawk']), x + 0.5 + dx * 0.37, y + 0.5 + dy * 0.37, { life: sec, rot: Math.atan2(-dx, -dy), sc: 1.25, key: 'parade' })) n++;
    });
    return n;
  }
  /** 火事：燃えている建物のとなりの空き地に、消火する人々と野次馬を出す。火が消えたら片付く */
  fire(s, x, y) {
    const at = y * s.w + x;
    let n = this.list.filter((a) => a.fireAt === at && !a.dead).length;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      if (n >= 2) break;
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const j = ny * s.w + nx;
      if (s.b[j] || s.terrain[j] === T.WATER || s.terrain[j] === T.MOUNTAIN) continue;
      if (this.list.some((a) => a.key === 'fire' && !a.dead && Math.floor(a.x) === nx && Math.floor(a.z) === ny)) continue;
      const a = this.#add(n ? 'gawk' : s.era < 4 ? 'brigade' : 'pump', nx + 0.5, ny + 0.5, { life: 40, rot: Math.atan2(-dx, -dy), sc: 1.15, key: 'fire' });
      if (a) { a.fireAt = at; n++; }
    }
  }
  /** 船の見送り：発射台のまわりの空き地に、船の方を向いて手を振る人々を出す */
  sendoff(s, x, y, sec = 14, max = 14) {
    const c = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dy); if (d < 1.4 || d > 3.3) continue; const nx = Math.floor(x) + dx, ny = Math.floor(y) + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const j = ny * s.w + nx; if (s.b[j] || s.terrain[j] === T.WATER || s.terrain[j] === T.MOUNTAIN) continue; c.push([nx, ny, dx, dy]); }
    let n = 0;
    while (c.length && n < Math.ceil(max * this.k)) { const [nx, ny, dx, dy] = c.splice(Math.floor(rnd() * c.length), 1)[0]; if (this.#add(pick(['cheer_pair', 'cheer_family', 'cheer_kids']), nx + 0.5, ny + 0.5, { life: sec, rot: Math.atan2(-dx, -dy), sc: 1.6, key: 'parade' })) n++; }
    return n;
  }
  /** 建物を建てた瞬間に、足場と職人を数秒出す */
  construct(x, y, era) {
    this.#add(era >= 4 ? 'builders_modern' : 'builders_wood', x + 0.5, y + 0.5, { life: 4.5, rot: Math.floor(rnd() * 4) * (Math.PI / 2), sc: 1, key: 'build' });
  }
  /** 祝い事（時代が進んだ・災厄を退けた）: しばらく祭りが増える */
  celebrate(sec = 40) { this.party = Math.max(this.party, sec); this.acc = 9; }

  /** 発射台の足元に、花と灯りが少しずつ置かれていく（最後の工程のあいだ。12 まで） */
  offerAt(s, x, z) {
    if (this.offer) return; const obj = createOffering(s.era || 0); if (!obj) return;
    obj.scale.setScalar(1.5); obj.userData.setCount?.(0, true); this.g.add(obj); this.offer = { obj, x, z, n: 0, next: this.t + 2.5 };
  }
  #offering(s, ox, oz, dt) {
    const f = this.offer; if (!f) return;
    f.clock = (f.clock || 0) + dt; if (f.due == null) f.due = 2.5;   /* ゲームが止まっているあいだは増えない */
    if (f.n < 12 && f.clock > f.due) { f.due = f.clock + 2.2 + rnd() * 2.4; f.n++; f.obj.userData.setCount?.(f.n); this.onOffer?.(f.x, f.z, f.n); }
    f.obj.position.set(f.x + ox, 0, f.z + oz); f.obj.userData.animate?.(this.t);
  }
  /** 節目の年（50・100・200年）に、長老が孫の手を引いて主人公のもとへ来て、品を置いて帰る。品は集落の前に残る */
  #elder(dt, s, hero, ox, oz, night) {
    s.gifts ||= [];
    /* 残っている品：集落の手前の縁に並べる */
    this.gifts ||= [];
    if (this.gifts.length !== s.gifts.length || this.giftsOf !== s) { for (const g of this.gifts) this.g.remove(g); this.gifts = []; this.giftsOf = s;
      let x1 = s.w, x2 = 0, y2 = 0; for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && (b.id === 'center' || b.id === 'plaza')) { x1 = Math.min(x1, i % s.w); x2 = Math.max(x2, i % s.w); y2 = Math.max(y2, (i / s.w) | 0); } }
      s.gifts.forEach((gf, k) => { const o = createElderGift(k, gf.era); if (!o) return; o.userData.gx = x2 + 1.12; o.userData.gz = y2 + 0.86 - k * 0.3;   /* 集落の右わき（主人公の立つ正面を避ける）に、手前から順に */ o.scale.setScalar(1.15); this.g.add(o); this.gifts.push(o); }); }
    for (const o of this.gifts) { o.position.set(o.userData.gx + ox, 0, o.userData.gz + oz); o.userData.animate?.(this.t); }
    let e = this.eld;
    if (!e) {
      const k = s.gifts.length; if (k >= ELDER_YEARS.length || age(s) < ELDER_YEARS[k] || !hero || night > 0.3 || s.raid?.live || s.over || this.rib) return;
      this.eldIn = (this.eldIn || 0) - dt; if (this.eldIn > 0) return;
      const sp = spotNear(s, hero, 3.2); if (!sp) { this.eldIn = 4; return; } const [x, z] = sp;
      const obj = createElderPair(s.era || 0); if (!obj) return;
      obj.scale.setScalar(0.01); this.g.add(obj); obj.userData.setPose?.('walk');
      e = this.eld = { obj, x, z, st: 'come', t: 0, born: this.t, sc: 1.7, path: walkPath(s, x, z, hero) }; e.back = e.path ? [...e.path].reverse() : null; this.onCome?.(e, 'elder');
    }
    const o = e.obj, P = o.userData; e.t += dt;
    const hx = hero ? hero.x : e.x, hz = hero ? hero.y : e.z, dx = hx - e.x, dz = hz - e.z, d = Math.hypot(dx, dz) || 1;
    if (e.st === 'come') {
      if (!hero || e.t > 40 || s.raid?.live) { e.back = null; e.st = 'leave'; e.t = 0; e.ax = -dx / d; e.az = -dz / d; P.setPose?.('leave'); this.eldIn = 20; }
      else if (d <= 0.95) { e.st = 'give'; e.t = 0; P.setPose?.('give'); }
      else if (e.path?.length && d > 1.3 && stepPath(e, e.path, dt, 0.55)) o.rotation.y = e.rot;
      else { e.x += dx / d * dt * 0.55; e.z += dz / d * dt * 0.55; o.rotation.y = Math.atan2(dx, dz); }
    } else if (e.st === 'give') {
      o.rotation.y = Math.atan2(dx, dz);
      if (e.t > 2.6) { e.st = 'bow'; e.t = 0; P.setPose?.('bow'); s.gifts.push({ era: s.era || 0, year: Math.round(age(s)) }); this.onElder?.(e.x, e.z, s.gifts.length); }
    } else if (e.st === 'bow') {
      if (e.t > 2.4) { e.st = 'leave'; e.t = 0; e.ax = -dx / d; e.az = -dz / d; P.setPose?.('leave'); }
    } else {
      if (e.back?.length && stepPath(e, e.back, dt, 0.6)) o.rotation.y = e.rot; else { e.x += e.ax * dt * 0.6; e.z += e.az * dt * 0.6; o.rotation.y = Math.atan2(e.ax, e.az); }
      if (e.t > 6) { this.g.remove(o); this.eld = null; return; }
    }
    const grow = Math.min(1, (this.t - e.born) / 0.5), fade = e.st === 'leave' ? Math.max(0.01, Math.min(1, (6 - e.t) / 0.6)) : 1;
    o.scale.setScalar(Math.max(0.01, grow * fade) * e.sc);
    o.position.set(e.x + ox, 0, e.z + oz);
    P.animate?.(this.t, e.st === 'come' || e.st === 'leave');
  }
  /** 赤いリボンの子：昼、ときどき主人公のそばへ駆け寄り、手を振って駆けていく（言葉は出さない） */
  #ribbon(dt, s, hero, ox, oz, night) {
    let r = this.rib;
    if (!r) {
      this.ribIn = (this.ribIn ?? 50 + rnd() * 40) - dt;
      if (this.ribIn > 0 || !hero || night > 0.3 || s.raid?.live || s.over) return;
      this.ribIn = 150 + rnd() * 120;
      /* 手前（カメラ側）から来る：主人公や護衛の陰に入らないように */
      const sp = spotNear(s, hero, 3); if (!sp) { this.ribIn = 8; return; } const [x, z] = sp;
      const obj = createRibbonChild(s.era || 0); if (!obj) return;
      obj.scale.setScalar(0.01); this.g.add(obj);
      r = this.rib = { obj, x, z, st: 'come', t: 0, born: this.t, sc: 1.9, path: walkPath(s, x, z, hero) }; r.back = r.path ? [...r.path].reverse() : null; this.onCome?.(r, 'ribbon');
    }
    const o = r.obj, P = o.userData; r.t += dt;
    const hx = hero ? hero.x : r.x, hz = hero ? hero.y : r.z, dx = hx - r.x, dz = hz - r.z, d = Math.hypot(dx, dz) || 1;
    if (r.st === 'come') {
      if (!hero || d > 7 || r.t > 9 || s.raid?.live) { r.back = null; r.st = 'go'; r.t = 0; r.ax = -dx / d; r.az = -dz / d; }
      else if (d <= 0.85) { r.st = 'wave'; r.t = 0; P.setPose?.('wave'); this.onRibbon?.(r.x, r.z); }
      else { if (r.path?.length && d > 1.3 && stepPath(r, r.path, dt, 1.5)) o.rotation.y = r.rot; else { r.x += dx / d * dt * 1.5; r.z += dz / d * dt * 1.5; o.rotation.y = Math.atan2(dx, dz); } P.setPose?.('run'); }
    } else if (r.st === 'wave') {
      o.rotation.y = Math.atan2(dx, dz);
      if (r.t > 3.2 || d > 2.5) { r.st = 'go'; r.t = 0; const a = Math.atan2(-dz, -dx) + (rnd() - 0.5) * 1.6; r.ax = Math.cos(a); r.az = Math.sin(a); P.setPose?.('run'); }
    } else {
      if (r.back?.length && stepPath(r, r.back, dt, 1.7)) o.rotation.y = r.rot; else { r.x += r.ax * dt * 1.7; r.z += r.az * dt * 1.7; o.rotation.y = Math.atan2(r.ax, r.az); }
      if (r.t > 2.6) { this.g.remove(o); this.rib = null; return; }
    }
    const grow = Math.min(1, (this.t - r.born) / 0.4), fade = r.st === 'go' ? Math.max(0.01, Math.min(1, (2.6 - r.t) / 0.4)) : 1;
    o.scale.setScalar(Math.max(0.01, grow * fade) * r.sc);
    o.position.set(r.x + ox, 0, r.z + oz);
    P.animate?.(this.t, r.st !== 'wave');
  }
  #plan(s, night) {
    // 候補地：領内の、建物に隣接する空き地（草地）。水辺は別に集める
    const free = [], shore = [], fires = [], markets = [];
    const era = s.era;
    for (let i = 0; i < s.b.length; i++) {
      const x = i % s.w, y = (i / s.w) | 0, b = s.b[i];
      if (b) { if (b.id === 'campfire') fires.push(i); else if (b.id === 'market') markets.push(i); continue; }
      if (s.terrain[i] !== T.GRASS || s.feat[i] === FEAT.RUINS || !inTerr(s, x, y)) continue;
      let nb = 0, wet = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
        if (s.b[ny * s.w + nx]) nb++;
        if (s.terrain[ny * s.w + nx] === T.WATER) wet++;
      }
      if (this.blocked?.has(i)) continue;   /* 積み荷のあるマスには情景を出さない */
      if (nb) free.push(i);
      if (wet && nb) shore.push(i);
    }
    const used = new Set(this.list.map((a) => a.tile));
    const have = (id) => this.list.filter((a) => a.id === id && !a.dead).length;
    const ok = (id) => SCENES[id] && era >= SCENES[id].eraMin && era <= SCENES[id].eraMax;
    const put = (id, pool, max, opt) => {
      if (!ok(id) || have(id) >= Math.ceil(max * this.k)) return;
      const c = pool.filter((i) => !used.has(i));
      if (!c.length) return;
      if (!room()) { this.acc = 9; return; }   /* 残りは次のコマで */
      const i = pick(c);
      used.add(i);
      this.#add(id, (i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, { tile: i, ...opt });
    };
    const happy = s.st.happy >= 75, party = this.party > 0;
    if (this.rain > 0.5 && !party) return;   /* 雨の日は外の遊びや集まりを出さない */
    // 焚き火の踊り：夜か祝い事のとき、焚き火のタイルの上で輪になる
    if (ok('dance_fire') && (night > 0.3 || party)) {
      for (const i of fires) if (!used.has(i) && have('dance_fire') < 3) { used.add(i); this.#add('dance_fire', (i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, { tile: i, life: 25 + rnd() * 15, sc: 1.1 }); }
    }
    if (party || happy) { put('festival', free, party ? 3 : 1, { life: party ? this.party : 40 }); put('parade', free, party ? 3 : 1, { life: party ? this.party : 40 }); }
    // 街の情景：街になった建物（b.dist）のとなりの空き地に、その街らしい人々を出す（昼だけ・街の種類ごとに2つまで）
    if (night < 0.3) { const near = { know: [[], [], []], gold: [[], [], []], craft: [[], [], []] };
      /* 見やすい順：道に面した空き地 → 建物の手前（カメラ側）→ そのほかのとなり */
      for (const i of free) { const x = i % s.w, y = (i / s.w) | 0; let k = null, front = false; const road = roads(s).near[i] <= 1.4;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const b = s.b[ny * s.w + nx]; if (!b) continue;
          if (b.dist && near[b.dist.k] && (!k || k === b.dist.k)) { k = b.dist.k; if (dy < 0) front = true; } }
        if (k) near[k][road ? 0 : front ? 1 : 2].push(i); }
      /* 手前（カメラ側）が森だと木に隠れるので、空いている所を先に使う */
      const clear = (i) => { const x = i % s.w, y = (i / s.w) | 0; for (const dx of [-1, 0, 1]) { const nx = x + dx, ny = y + 1; if (nx >= 0 && nx < s.w && ny < s.h && s.terrain[ny * s.w + nx] === T.FOREST) return false; } return true; };
      for (const id in DISTRICT_SCENES) { const n3 = near[DISTRICT_SCENES[id].district], raw = n3 && (n3[0].length ? n3[0] : n3[1].length ? n3[1] : n3[2]), open = raw && raw.filter(clear), pool = open?.length ? open : raw; if (pool?.length) put(id, pool, 2, { life: 35 + rnd() * 25, sc: 1.3 }); } }
    if (markets.length) put('market_stall', free.filter((i) => markets.some((m) => Math.abs((m % s.w) - (i % s.w)) <= 2 && Math.abs(((m / s.w) | 0) - ((i / s.w) | 0)) <= 2)), Math.min(3, markets.length));
    // 季節の情景：その季節のものから、昼に2〜3か所
    if (night < 0.3) { const se = seasonOf(s); for (const id in SEASONAL) if (SEASONAL[id].season === se) put(id, id === 'splash' ? (shore.length ? shore : free) : free, 1, { life: 30 + rnd() * 20 }); }
    else if (seasonOf(s) === 3) put('warmfire', free, 2, { life: 30 });
    if (night < 0.3) { put('children_play', free, 2); put('storyteller', free, 1); put('picnic', free, 2); put('fishing', shore, 2); }
    else put('stargazer', free, 2);
  }

  update(dt, sp, s, ox, oz, night = 0, rain = 0) {
    if (!s || !s.st) return;
    this.rain = rain;
    const mv = Math.min(sp, 3);
    if (this.kitEra !== s.era) { const e = this.kitEra = s.era; for (const f of [() => createSite('site_' + eraKind(e)), () => createRibbonChild(e || 0), () => createElderPair(e || 0), () => createElderGift(s.gifts?.length || 0, e || 0)]) later(() => f() || true);
      for (const id of new Set([...(FOES_OF_ERA[e || 0] || []), ...Object.values(BUILDINGS).filter((b) => b.gar && b.era === (e || 0)).map((b) => b.gar), 'banner', 'rubble'])) later(() => readyWar3(id)); }   /* この時代に出てくる大きな模型を、合間に作っておく */
    this.t += dt; work();
    this.acc += dt * Math.max(mv, 0.2);
    if (this.party > 0) this.party -= dt * Math.max(mv, 0.3);
    if (this.acc > 2.5) { this.acc = 0; this.#plan(s, night); }
    const hero = s.units?.find((u) => u.type === 'hero' && !u.down);
    this.#ribbon(dt * Math.max(mv, 0.2), s, hero, ox, oz, night);
    this.#elder(dt * Math.max(mv, 0.2), s, hero, ox, oz, night);
    this.#offering(s, ox, oz, sp > 0 ? dt : 0);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i], o = a.obj;
      if (a.key === 'fire' && !a.dead && !s.b[a.fireAt]?.fire) a.until = Math.min(a.until, this.t + 1.2);
      /* 雨が降りだしたら、外の遊びや集まりは少しずつ引き上げる */
      if (!a.dead && !a.key && rain > 0.5 && !(this.party > 0) && a.until > this.t + 6) a.until = this.t + 1 + (i % 5);
      // 主人公の立ち位置に重なる情景は、場所をゆずって片付ける（工事・消火・行列の見物は除く）
      if (!a.dead && !a.key && hero && Math.hypot(a.x - hero.x, a.z - hero.y) < 0.75) a.until = Math.min(a.until, this.t);
      // 場所に建物が建った・時間切れ・時代遅れになったら片付ける
      if (!a.dead && (this.t > a.until || (a.key !== 'build' && a.tile != null && a.id !== 'dance_fire' && s.b[a.tile]) || (a.id === 'dance_fire' && s.b[a.tile]?.id !== 'campfire') || s.era > SCENES[a.id].eraMax || (SCENES[a.id].season != null && SCENES[a.id].season !== seasonOf(s)))) a.dead = this.t;
      if (a.dead) {
        const k = 1 - (this.t - a.dead) / 0.4;
        if (k <= 0) { this.g.remove(o); this.list.splice(i, 1); continue; }
        o.scale.setScalar(Math.max(0.01, k) * a.sc);
      } else {
        const age = this.t - a.born;
        o.scale.setScalar(Math.min(1, Math.max(0.01, age / 0.4)) * a.sc);
      }
      o.position.set(a.x + ox, 0, a.z + oz);
      const f = o.userData.animate;
      if (f) f(this.t * (a.key === 'build' ? 1 : Math.max(Math.min(mv, 1.5), 0.3)) + a.ph);
    }
  }
}
