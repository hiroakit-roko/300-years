// 街のにぎわい：住民・動物・乗り物・船・鳥や飛行機を動かす（モデルは life.js）
import { bounce } from './leap.js';
import { room, spend } from './spare.js';
import { mark, settle, heroStep } from './crossfade.js';
import * as THREE from 'three';
import { ACTORS, createActor } from './life.js';
import { createScene } from './scenes.js';
import { PARADES, createParade } from './parade.js';
import { TERRAIN as T, BUILDINGS as B } from './data.js';
import { inTerr } from './sim.js';

import { createActor2, warm2, createHeroScene2, createHeroKeepsake2 } from './life2.js';   /* Astra 6.3 作：等身と丸みのある住民・動物・主人公 */
import { fuse, fuseStep } from './rig.js';
import { free } from './haul.js';
import { createActor3, warm3 } from './life3.js';   /* Astra 6.3 作：乗り物・船・鳥・飛行機 */
import { soon } from './replay.js';
import { createParade2 } from './people4.js';   /* Astra 6.3 作：行列と職人 */
const parade2 = (id) => createParade2(id) || createParade(id);
import { createHeroWalk3, createHeroScene3 } from './hero3.js';
import { createRainGear } from './raingear.js';
const freeGear = (a) => a.gear?.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });   /* 雨具の雨粒の束を放す */
import { roads as network } from './roads.js';
import { route } from './haul.js';   /* 建物・水・山を避ける道筋 */   /* Astra 6.3 作：葉・笠・傘 */
/** 住民や乗り物の形を、合間に部品ごとに作っておく。hot=いま街に出したい種類（1つできれば出せる）、cool=残りの色ちがい */
const hot = [], cool = [], made = new Map();
function ready(id) {
  if (made.get(id)) return true; if (made.has(id)) return false; made.set(id, false); const v = Math.floor(Math.random() * 4), it = (k) => (function* () { yield* warm2(id, k); yield* warm3(id, k); })();
  hot.push([id, it(v)]); for (let i = 1; i < 4; i++) cool.push([id, it((v + i) % 4)]); return false;
}
function warm() {
  while (hot.length && room()) spend(() => { if (hot[0][1].next().done) made.set(hot.shift()[0], true); });
  if (!hot.length && cool.length) for (const t = performance.now(); cool.length && performance.now() - t < 2;) if (cool[0][1].next().done) cool.shift();
}
const actor = (id) => createActor2(id) || createActor3(id) || createActor(id);

const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const WATER_Y = -0.085;
const SCALE = { person: 1.45, land: 1.3, farm: 1.3, animal: 1.4, water: 1.25, air: 1.5 };

export class Ambient {
  constructor(scene, lowEnd) {
    this.g = new THREE.Group();
    scene.add(this.g);
    this.list = [];
    this.k = lowEnd ? 0.5 : 1;
    this.acc = 0;
    this.t = 0;
  }

  reset() {
    for (const a of this.list) { free(this.g, a.obj); freeGear(a); }
    this.list.length = 0;
    this.acc = 9;
  }

  // ---------- 出現数の管理 ----------
  #pool(kind, era, filter) {
    const out = [];
    for (const id in ACTORS) {
      const m = ACTORS[id];
      if (m.kind !== kind || era < m.eraMin || era > m.eraMax || (filter && !filter(id))) continue;
      for (let i = 0; i < (m.weight || 1); i++) out.push(id);
    }
    return out;
  }

  #census(s) {
    const blds = [], farms = [], water = [], wild = [], roads = network(s).tiles;
    for (let i = 0; i < s.b.length; i++) {
      const x = i % s.w, y = (i / s.w) | 0, t = s.terrain[i];
      if (s.b[i]) { if (!B[s.b[i].id].bridge && !B[s.b[i].id].wall && !B[s.b[i].id].canal) blds.push(i);   /* 水路のふちは歩かせない */ if (s.b[i].id === 'farm') farms.push(i); }
      else if (t === T.WATER) water.push(i);
      else if (t !== T.MOUNTAIN && Math.hypot(x - s.cx, y - s.cy) < 6 + s.era * 2 + 5) wild.push(i);
    }
    this.cen = { blds, farms, water, wild, roads };
    const k = this.k, era = s.era;
    /* 夜は人通りが減る：歩く人は3分の1、荷車は半分以下、畑は無人 */
    const nt = Math.max(0, Math.min(1, ((this.night || 0) - 0.25) / 0.5)), rn = Math.max(0, Math.min(1, ((this.rain || 0) - 0.4) / 0.4)), dayP = (1 - 0.66 * nt) * (1 - 0.5 * rn),   /* 雨の日は半分が軒先へ */ dayL = 1 - 0.6 * nt, dayF = 1 - nt;
    return {
      person: blds.length > 1 ? Math.round(Math.min(64, Math.max(3, s.pop / 4)) * k * dayP) : 0,
      land: era >= 1 && blds.length >= 8 ? Math.round(Math.min(18, blds.length / 10 + roads.length / 8) * k * dayL) : 0,
      farm: Math.round(Math.min(14, farms.length * 1.5) * k * dayF),
      animal: wild.length > 20 && blds.length > 3 ? Math.round(2 * k) : 0,   /* 犬だけ。鹿や猪・マンモスは、狩れる動物として battle.js が持つ */
      water: water.length > 6 ? Math.round(Math.min(8, 1 + era / 2 + (s.st.counts.port || 0) + (s.st.counts.fisher || 0) / 2) * k) : 0,
      air: Math.round((5 + Math.min(4, Math.max(0, era - 2))) * k),
    };
  }

  /** 隊商：集落からいちばん遠い道の端に荷車の列を出し、しばらく道を進ませる */
  /** 行列の通り道：集落からいちばん遠い道の端から、集落までの道のタイル（なければ空） */
  route(s) {
    const c = this.cen;
    if (!c || c.roads.length < 4) return [];
    const rd = this.#roadDist(s);
    let far = null, fd = 2;
    for (const r of c.roads) if (rd[r] > fd) { fd = rd[r]; far = r; }
    if (far == null) return [];
    const route = [far];
    for (let i = far, guard = 0; rd[i] > 2 && guard < 400; guard++) {
      const x = i % s.w, y = (i / s.w) | 0;
      const nx = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (y + dy) * s.w + x + dx).find((j) => rd[j] && rd[j] === rd[i] - 1);
      if (nx == null) break;
      route.push(nx); i = nx;
    }
    return route;
  }
  /** 祝いの行列：いちばん遠い道から集落まで、神輿や楽隊がゆっくり練り歩く */
  /** 日暮れ：鳥の群れが V 字で街の上を渡っていく（n 羽。渡りきると消える） */
  flock(s, n = 7) {
    if (this.list.some((a) => a.flock && !a.dead)) return 0;
    const ang = rnd() * 6.28, dx = Math.sin(ang), dz = Math.cos(ang), alt = 2.6 + rnd() * 0.8, sp = 1.25;
    // 集落の上を通る線の、手前 16 マスから出す
    const x0 = s.cx + 0.5 - dx * 16 + (rnd() - 0.5) * 4, z0 = s.cy + 0.5 - dz * 16 + (rnd() - 0.5) * 4;
    let made = 0;
    for (let k = 0; k < n; k++) {
      const len = this.list.length;
      this.#spawn(s, 'air');
      const a = this.list[len];
      if (!a) continue;
      if (a.id !== 'bird') { free(this.g, a.obj); a.id = 'bird'; a.obj = actor('bird'); a.obj.scale.setScalar(0.01); this.g.add(a.obj); fuse(a.obj, a.sc); }
      // V 字：先頭の後ろへ、左右交互に下がって並ぶ
      const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
      a.dx = dx; a.dz = dz; a.rot = ang; a.speed = sp; a.alt = alt + row * 0.04; a.ph = k * 0.7;
      a.x = x0 - dx * row * 0.55 + dz * side * row * 0.4; a.z = z0 - dz * row * 0.55 - dx * side * row * 0.4;
      if (!made) this.lastFlock = a;
      a.flock = true; a.until = this.t + 34; a.sc = (a.sc || 1) * 2.2;
      made++;
    }
    return made;
  }
  parade(s) {
    const c = this.cen;
    if (!c || c.roads.length < 4) return 0;
    if (this.list.some((a) => a.parade && !a.dead)) return 0;
    const route = this.route(s), far = route[0];
    if (far == null) return 0;
    this.lastRoute = route;
    const ids = Object.keys(PARADES).filter((id) => s.era >= PARADES[id].eraMin && s.era <= PARADES[id].eraMax);
    const lead = s.era >= 5 ? 'float' : s.era >= 4 ? 'band' : 'mikoshi';
    const order = [ids.includes(lead) ? lead : ids[0], ...ids.filter((id) => id !== lead)].slice(0, 4);
    let made = 0;
    order.forEach((id, k) => {
      const n = this.list.length;
      this.#spawn(s, 'person');   // 原始時代は乗り物がいないので、住民の枠を借りる
      const a = this.list[n];
      if (!a) return;
      a.slot = 'land';
      const old = a.obj; old.visible = false;   /* 模型は、できしだい入れ替える */
      a.parade = id; a.speed = 0.2; a.sc = 1.25;
      soon(() => parade2(id), (o) => { free(this.g, old); a.obj = o; o.scale.setScalar(0.01); this.g.add(o); fuse(o, a.sc); }, () => a.obj === old && old.parent === this.g);
      a.road = true; a.rt = far; a.prev = null; a.off = 0; a.go = false; a.wait = k * 2.6; a.until = this.t + 40 + route.length * 6;   // 道の長さぶん歩ききれるだけ
      { const p = network(s).at.get(far); a.x = p.x; a.z = p.y; }
      if (!made) this.lastParade = a;
      made++;
    });
    return made;
  }
  caravan(s) {
    const c = this.cen;
    if (!c || c.roads.length < 3 || s.era < 1) return;
    const rd = this.#roadDist(s);
    let far = null, fd = 1;
    for (const r of c.roads) if (rd[r] > fd) { fd = rd[r]; far = r; }
    if (far == null) return;
    for (let k = 0; k < 3; k++) {
      const n = this.list.length;
      this.#spawn(s, 'land');
      const a = this.list[n];
      if (!a) continue;
      a.road = true; a.rt = far; a.prev = null; a.off = 0; a.go = false; a.wait = k * 1.3; a.until = this.t + 40;
      { const p = network(s).at.get(far); a.x = p.x; a.z = p.y; }
      this.lastCaravan = a;
    }
  }
  #spawn(s, slot, hero) {
    const era = s.era, c = this.cen, DOMESTIC = ['sheep', 'cow', 'chicken', 'horse'];
    let id, a = { slot, wait: rnd() * 2, go: false, rot: rnd() * 6.28 };
    if (slot === 'person' || slot === 'land') {
      id = pick(this.#pool(slot, era));
      /* 夜明けと雨上がり：家から出てくる */
      const out = slot === 'person' && !hero && this.t < (this.outUntil || 0), homes = out ? c.blds.filter((j) => B[s.b[j].id].housing) : null;
      const i = pick(homes && homes.length ? homes : c.blds);
      if (out) a.wait = rnd() * 0.6;
      a.cx = (i % s.w) + (rnd() < 0.5 ? 0 : 1); a.cz = ((i / s.w) | 0) + (rnd() < 0.5 ? 0 : 1);
      a.x = a.cx; a.z = a.cz;
      a.off = slot === 'person' ? (rnd() - 0.5) * 0.1 : 0;
      // 道があれば、乗り物は道を走り、人の半分は道の端を歩く
      if (!hero && !(homes && homes.length) && (slot === 'land' ? c.roads.length >= 5 : c.roads.length >= 3 && rnd() < 0.5)) {
        const r = pick(c.roads);
        a.road = true; a.rt = r; a.off = 0;
        { const p = network(s).at.get(r); a.x = p.x; a.z = p.y; }
      }
    } else if (slot === 'farm') {
      id = pick(this.#pool('animal', era, (q) => DOMESTIC.includes(q)));
      const i = pick(c.farms);
      a.home = i; a.x = (i % s.w) + 0.5; a.z = ((i / s.w) | 0) + 0.5;
    } else if (slot === 'animal') {
      id = pick(this.#pool('animal', era, (q) => q === 'dog'));
      const i = pick(c.wild);
      a.x = (i % s.w) + rnd(); a.z = ((i / s.w) | 0) + rnd();
    } else if (slot === 'water') {
      id = pick(this.#pool('water', era));
      const i = pick(c.water);
      a.x = (i % s.w) + 0.5; a.z = ((i / s.w) | 0) + 0.5;
    } else {
      const birds = this.list.filter((q) => q.slot === 'air' && ACTORS[q.id].eraMin === 0).length;
      id = pick(this.#pool('air', era, (q) => (birds < 4 ? ACTORS[q].eraMin === 0 : ACTORS[q].eraMin > 0)));
      if (!id) id = pick(this.#pool('air', era));
      const ang = rnd() * 6.28, big = ACTORS[id]?.eraMin > 0;
      a.dx = Math.sin(ang); a.dz = Math.cos(ang);
      a.x = s.w / 2 - a.dx * (s.w * 0.7) + (rnd() - 0.5) * 20; a.z = s.h / 2 - a.dz * (s.w * 0.7) + (rnd() - 0.5) * 14;
      a.alt = big ? 5 + rnd() * 4 : 1.6 + rnd() * 1.6;
      a.go = true; a.rot = ang; a.ph = rnd() * 6;
    }
    if (hero) { id = 'scientist'; a.hero = true; }
    if (!id || (!hero && !ready(id))) return;   /* 形ができるまでは、まだ出さない */
    a.id = id;
    a.speed = (ACTORS[id].speed || 0.4) * (0.85 + rnd() * 0.3) * (slot === 'person' ? 0.86 : id === 'dog' ? 0.75 : 1);
    a.obj = actor(id);
    if (hero) {
      // 主人公：歩くときは歩行モデル、立ち止まると手帳を出して見回す
      const g = new THREE.Group();
      a.walk = createHeroWalk3(s.era || 0) || a.obj; a.pose = (createHeroScene3(s.era || 0) || createHeroScene2() || createScene('hero'));
      g.add(a.walk, a.pose);
      a.obj = g;
    }
    a.sc = SCALE[slot] || 1;
    if (hero) {
      // 主人公：頭上に目印
      a.mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
      a.mark.position.y = 0.36;
      a.obj.add(a.mark);
      a.sc *= 1.15;
    }
    a.obj.scale.setScalar(0.01);
    a.born = this.t;
    this.g.add(a.obj);
    if (!hero) fuse(a.obj, a.sc);
    this.list.push(a);
  }

  // ---------- 経路 ----------
  #edgeOk(s, ax, az, bx, bz) {
    const ok = (x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.terrain[y * s.w + x] !== T.WATER && s.terrain[y * s.w + x] !== T.MOUNTAIN;
    if (az === bz) { const x = Math.min(ax, bx); return ok(x, az - 1) && ok(x, az); }
    const z = Math.min(az, bz);
    return ok(ax - 1, z) && ok(ax, z);
  }
  #nextCorner(s, a) {
    const dx = Math.sign(a.gx - a.cx), dz = Math.sign(a.gz - a.cz);
    if (!dx && !dz) return false;
    const opts = [];
    if (dx && this.#edgeOk(s, a.cx, a.cz, a.cx + dx, a.cz)) opts.push([dx, 0]);
    if (dz && this.#edgeOk(s, a.cx, a.cz, a.cx, a.cz + dz)) opts.push([0, dz]);
    if (!opts.length) return false;
    const o = a.pref && opts.find((q) => q[0] === a.pref[0] && q[1] === a.pref[1] && rnd() < 0.85) || pick(opts);
    a.pref = o;
    a.tx = a.cx + o[0]; a.tz = a.cz + o[1];
    return true;
  }

  /** 集落から道づたいの歩数（1=集落。道でないマスは 0） */
  #roadDist(s) { return network(s).step; }
  /** 道の上を隣の道タイルへ進む（右側通行。行き止まりでは引き返す） */
  #nextRoad(s, a) {
    const x = a.rt % s.w, y = (a.rt / s.w) | 0, opts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * s.w + nx;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || !network(s).step[j]) continue;
      opts.push([dx, dy, j]);
    }
    if (!opts.length) return false;
    const fwd = opts.filter((o) => o[2] !== a.prev);
    // 隊商は道のりで集落に近づく道を選び、着いたら荷を下ろして待つ
    const cd = a.until && this.#roadDist(s);
    if (cd && cd[a.rt] === 1) { a.until = Math.min(a.until, this.t + 8); if (a.parade && !a.arrived) { a.arrived = true; this.onArrive?.(a); } return false; }
    const o = (cd && opts.filter((q) => cd[q[2]] > 0).sort((p, q) => cd[p[2]] - cd[q[2]])[0]) || (a.pref && fwd.find((q) => q[0] === a.pref[0] && q[1] === a.pref[1] && rnd() < 0.7)) || (fwd.length ? pick(fwd) : opts[0]);
    a.pref = o; a.prev = a.rt; a.rt = o[2];
    /* 曲がった線の上を、右側に寄って進む */
    const side = a.slot === 'land' ? 0.08 : 0.17, p = network(s).at.get(o[2]) || { x: (o[2] % s.w) + 0.5, y: ((o[2] / s.w) | 0) + 0.5 };
    a.tx = p.x - o[1] * side; a.tz = p.y + o[0] * side;
    return true;
  }

  #think(s, a) {
    const c = this.cen;
    if (a.road) {
      if (!network(s).step[a.rt]) { a.dead = this.t; return; }   /* 道が引き直されて、足もとから消えた */
      if (this.#nextRoad(s, a)) a.go = true; else a.wait = 2 + rnd() * 3;
      return;
    }
    if (a.slot === 'person' || a.slot === 'land') {
      for (let k = 0; k < 6; k++) {
        const i = pick(c.blds), x = i % s.w, y = (i / s.w) | 0;
        if (Math.abs(x - a.cx) + Math.abs(y - a.cz) > (a.slot === 'land' ? 22 : 12)) continue;
        a.gx = x + (rnd() < 0.5 ? 0 : 1); a.gz = y + (rnd() < 0.5 ? 0 : 1);
        if (this.#nextCorner(s, a)) { a.go = true; return; }
      }
      a.wait = 1 + rnd() * 2;
    } else if (a.slot === 'water') {
      for (let k = 0; k < 8; k++) {
        const i = pick(c.water), tx = (i % s.w) + 0.5, tz = ((i / s.w) | 0) + 0.5, d = Math.hypot(tx - a.x, tz - a.z);
        if (d < 1 || d > 12) continue;
        let ok = true;
        for (let q = 0.5; q < d && ok; q += 0.5) {
          const x = Math.floor(a.x + ((tx - a.x) * q) / d), z = Math.floor(a.z + ((tz - a.z) * q) / d);
          ok = s.terrain[z * s.w + x] === T.WATER;
        }
        if (ok) { a.tx = tx; a.tz = tz; a.go = true; return; }
      }
      a.wait = 2 + rnd() * 3;
    } else {
      // 動物：近くの空き地へ
      for (let k = 0; k < 6; k++) {
        const bx = a.home != null ? (a.home % s.w) + 0.5 : a.x, bz = a.home != null ? ((a.home / s.w) | 0) + 0.5 : a.z;
        const r = a.home != null ? 1.4 : 3.5;
        const tx = bx + (rnd() - 0.5) * 2 * r, tz = bz + (rnd() - 0.5) * 2 * r, x = Math.floor(tx), z = Math.floor(tz);
        if (x < 0 || z < 0 || x >= s.w || z >= s.h) continue;
        const i = z * s.w + x, t = s.terrain[i];
        if (t === T.WATER || t === T.MOUNTAIN || (s.b[i] && i !== a.home)) continue;
        a.tx = tx; a.tz = tz; a.go = true;
        return;
      }
      a.wait = 1 + rnd() * 3;
    }
  }

  // ---------- 毎フレーム ----------
  /** 建ち上がった建物のそばの人が寄ってきて、しばらく跳ねて喜ぶ */
  cheerAt(x, z, r = 3.5, sec = 3.5) {
    let n = 0;
    for (const a of this.list) { if (a.dead || a.slot !== 'person' || a.hero || a.parade || a.homing || a.flee > this.t) continue; const d = Math.hypot(a.x - x, a.z - z); if (d > r || n >= 8) continue; n++; a.cheer = this.t + sec + Math.random(); const an = Math.atan2(a.z - z, a.x - x); a.tx = x + Math.cos(an) * 0.75; a.tz = z + Math.sin(an) * 0.75; a.go = true; a.road = false; a.pref = null; }
    return n;
  }
  /** 夜と雨：いちばん近い家（なければ建物）の戸口へ歩いて帰らせる。8マス以内に無ければ false */
  #goHome(s, a) {
    let best = -1, bd = 8;
    for (const i of this.cen.blds) { const b = s.b[i]; if (!b || !B[b.id].housing) continue; const d = Math.hypot((i % s.w) + 0.5 - a.x, ((i / s.w) | 0) + 0.5 - a.z); if (d < bd) { bd = d; best = i; } }
    if (best < 0) return false;
    a.tx = (best % s.w) + 0.5; a.tz = ((best / s.w) | 0) + 0.5; a.go = true; a.road = false; a.homing = true; a.wait = 0; a.path = null; a.chat = 0; a.pal = null;
    /* 建物や水を突っ切らず、歩ける所を通って戸口まで */
    { const from = Math.max(0, Math.min(s.h - 1, Math.floor(a.z))) * s.w + Math.max(0, Math.min(s.w - 1, Math.floor(a.x))), p = from !== best && route(s, from, best, 200);
      if (p && p.length >= 2) { const pts = p.slice(1).map((j) => [(j % s.w) + 0.5, ((j / s.w) | 0) + 0.5]); const L = pts.length - 1, q = L > 0 ? pts[L - 1] : [a.x, a.z]; pts[L] = [(pts[L][0] + q[0]) / 2, (pts[L][1] + q[1]) / 2]; a.path = pts; [a.tx, a.tz] = pts.shift(); } }
    a.until = this.t + 30;   /* 着かないまま時間が過ぎたら片付ける */
    return true;
  }
  update(dt, sp, s, ox, oz, night = 0, rain = 0) {
    if (!s || !s.st) return; fuseStep(); warm();
    /* 夜が明けた・雨が上がった：しばらくは家から人が出てくる */
    { const shut = night > 0.4 || rain > 0.6; if (this.shut && !shut) this.outUntil = this.t + 14; this.shut = shut; }
    this.night = night; this.rain = rain;
    /* 道ですれ違った2人が、ときどき立ち止まって話す（昼・晴れ・平時だけ） */
    this.chatAcc = (this.chatAcc || 0) + dt * Math.min(sp, 3);
    if (this.chatAcc > 0.6) { this.chatAcc = 0;
      if (night < 0.3 && rain < 0.4 && !s.raid?.live) { const ps = this.list.filter((a) => a.slot === 'person' && !a.hero && !a.dead && a.go && a.road && !a.homing && !a.parade && !(a.flee > this.t) && !(a.cheer > this.t) && !(a.chat > this.t) && !(a.chatCd > this.t));
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const a = ps[i], b = ps[j]; if (a.chat > this.t || b.chat > this.t || Math.hypot(a.x - b.x, a.z - b.z) > 0.55 || Math.random() > 0.5) continue;
          const sec = 3 + Math.random() * 3; a.chat = b.chat = this.t + sec; a.chatCd = b.chatCd = this.t + sec + 25 + Math.random() * 20; a.pal = b; b.pal = a; this.onChat?.((a.x + b.x) / 2, (a.z + b.z) / 2); } } }
    if (!s || !s.st) return;
    this.t += dt;
    this.acc += dt;
    if (this.acc > 0.7) {
      this.acc = 0;
      const want = this.#census(s), have = {};
      for (const a of this.list) if (!a.homing) have[a.slot] = (have[a.slot] || 0) + 1;   /* 帰る途中の人は数えない */
      for (const slot in want) {
        let n = Math.min(3, want[slot] - (have[slot] || 0));
        while (n-- > 0) { if (!room()) { this.acc = 1; break; } spend(() => this.#spawn(s, slot)); }   /* 残りは次のコマで */
      }
      // 時代遅れ・過剰・居場所を失ったものを退場
      for (const a of this.list) {
        const m = ACTORS[a.id];
        const tile = Math.floor(a.z) * s.w + Math.floor(a.x);
        if (a.dead || a.hero) continue;
        if (a.until) { if (this.t > a.until) a.dead = this.t; continue; }
        if (s.era > m.eraMax + (a.slot === 'person' ? 1 : 0) || (have[a.slot] || 0) > want[a.slot] + (this.night > 0.4 || this.rain > 0.6 ? 0 : 2) && rnd() < (this.night > 0.4 ? 0.35 : 0.2)) { have[a.slot]--; if (!(a.slot === 'person' && (this.night > 0.4 || this.rain > 0.6) && this.#goHome(s, a))) a.dead = this.t; }
        else if ((a.slot === 'animal' && s.b[tile]) || (a.slot === 'farm' && (!s.b[a.home] || s.b[a.home].id !== 'farm')) || (a.slot === 'water' && s.terrain[tile] !== T.WATER)) a.dead = this.t;
      }
    }
    const mv = Math.min(sp, 3);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i], o = a.obj;
      if (a.dead) {
        const k = 1 - (this.t - a.dead) / 0.4;
        if (k <= 0) { free(this.g, o); freeGear(a); this.list.splice(i, 1); continue; }
        o.scale.setScalar(k * a.sc);
      } else {
        const age = this.t - a.born;
        if (age < 0.4) o.scale.setScalar(Math.max(0.01, age / 0.4) * a.sc);
        else if (o.scale.x !== a.sc) o.scale.setScalar(a.sc);
      }
      let y = 0;
      // 危ないもの（竜巻・落ちてくる隕石・地震）が近いと、反対へ走って逃げる
      if (this.dangers && !a.dead && !a.hero && (a.slot === 'person' || a.slot === 'land' || a.slot === 'animal')) {
        for (const [qx, qz, qr] of this.dangers) {
          const ex = a.x - qx, ez = a.z - qz, ed = Math.hypot(ex, ez);
          if (ed > qr) continue;
          const k = 2.2 / Math.max(ed, 0.05);
          a.tx = Math.max(1, Math.min(s.w - 1, Math.round(a.x + ex * k))); a.tz = Math.max(1, Math.min(s.h - 1, Math.round(a.z + ez * k)));
          /* 近くに避難所があれば、そこへ走る */
          if (a.slot === 'person' && this.shelters) { let bd = 6.5; for (const [hx, hz] of this.shelters) { const hd = Math.hypot(hx - a.x, hz - a.z); if (hd < bd) { bd = hd; a.tx = hx; a.tz = hz + 0.45; } } }
          a.go = true; a.road = false; a.pref = null; a.flee = this.t + 1.2; a.homing = false; a.until = 0; a.path = null; a.chat = 0; a.pal = null;
          break;
        }
      }
      if (a.slot === 'air') {
        a.x += a.dx * a.speed * dt * Math.max(mv, 0.3); a.z += a.dz * a.speed * dt * Math.max(mv, 0.3);
        y = a.alt + Math.sin(this.t * 0.6 + a.ph) * 0.25;
        if (Math.hypot(a.x - s.w / 2, a.z - s.h / 2) > s.w * 0.95) { a.x = s.w / 2 - a.dx * s.w * 0.9 + (rnd() - 0.5) * 16; a.z = s.h / 2 - a.dz * s.w * 0.9 + (rnd() - 0.5) * 12; }
      } else if (!a.go) {
        a.wait -= dt * Math.max(mv, 0.2);
        if (a.wait <= 0 && mv > 0) this.#think(s, a);
      } else if (a.chat > this.t && a.pal && !a.pal.dead) {
        /* 立ち話：相手のほうを向いて、うなずく */
        let df = Math.atan2(a.pal.x - a.x, a.pal.z - a.z) - a.rot; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI;
        a.rot += df * Math.min(1, dt * 7); y += Math.max(0, Math.sin(this.t * 5 + i * 2)) * 0.012;
      } else {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), step = a.speed * dt * mv * (a.flee > this.t ? 2.8 : a.slot === 'person' && !a.hero && this.rain > 0.6 ? 1.6 : 1);   /* 雨の中は小走り */
        const wet = a.slot === 'water';
        if (d <= (wet ? step : Math.max(step, 0.035)) || d < 1e-4) {
          if (wet) { a.x = a.tx; a.z = a.tz; }   /* 陸の者は、角でぴたりと合わせず、そのまま次へ曲がっていく */
          if (a.homing && !a.dead && a.path?.length) { [a.tx, a.tz] = a.path.shift(); }
          else if (a.homing) { if (!a.dead) { a.dead = this.t; this.onHome?.(a.x, a.z); } }   /* 家に着いた：戸口で消える（消えかけの人を数え直さない） */
          else if (a.road) {
            if (rnd() < (a.slot === 'land' ? 0.04 : 0.12) || !network(s).step[a.rt] || !this.#nextRoad(s, a)) { a.go = false; a.wait = 1 + rnd() * 3; }
          } else if (a.slot === 'person' || a.slot === 'land') {
            a.cx = a.tx; a.cz = a.tz;
            if (!this.#nextCorner(s, a)) { a.go = false; a.pref = null; a.wait = a.slot === 'land' ? 1 + rnd() * 3 : 1 + rnd() * 5 + (a.hero ? 5 : 0); }
          } else { a.go = false; a.wait = (a.slot === 'water' ? 2 : 1) + rnd() * 5; }
        } else {
          const want = Math.atan2(dx, dz);
          let df = want - a.rot;
          while (df > Math.PI) df -= 2 * Math.PI;
          while (df < -Math.PI) df += 2 * Math.PI;
          const tr = dt * (a.flee > this.t ? 12 : 6.5) * Math.max(mv, 0.5);   /* 向きを変える速さの上限（ラジアン/秒）：真後ろへも半秒かけて回る */
          a.rot += Math.max(-tr, Math.min(tr, df * Math.min(1, dt * (a.slot === 'water' ? 2 : 9) * Math.max(mv, 0.5))));
          if (wet) { a.x += (dx / d) * step; a.z += (dz / d) * step; }
          else { /* 体の向いているほうへ進む。まだ横を向いているうちは、ほとんど進まずに回る（横滑りしない） */
            const left = want - a.rot, k = a.turn = Math.max(0.06, Math.cos(left)) ** 1.5; a.x += Math.sin(a.rot) * step * k; a.z += Math.cos(a.rot) * step * k; }
        }
      }
      if (a.slot === 'water') y = WATER_Y + Math.sin(this.t * 1.4 + a.x * 2) * 0.012;
      if (a.cheer > this.t && !a.dead) y += bounce(this.t, 0.2, Math.floor(a.cheer * 7)) * 0.42;   /* 建ち上がりを喜んで跳ねる */
      // 道の右側を歩く
      const off = a.off || 0;
      o.position.set(a.x + ox + Math.cos(a.rot) * off, y, a.z + oz - Math.sin(a.rot) * off);
      o.rotation.y = a.rot;
      if (a.mark) {
        a.mark.position.y = 0.36 + Math.sin(this.t * 3) * 0.02; a.mark.rotation.y = this.t * 2;
        const moving = a.go && mv > 0;
        { const now = heroStep(a, moving, a.pose, this.t, dt); a.walk.visible = now === a.walk; a.pose.visible = now === a.pose; }
      }
      const f = o.userData.animate;
      if (f) { const on = a.go && mv > 0 && !(a.chat > this.t);
        a.gp = (a.gp ?? rnd() * 9) + dt * (a.go ? Math.max(mv, 0.4) * (a.flee > this.t ? 1.7 : 1) : 1);   /* 歩調は積み上げる。「時刻×速さ」だと、速さが変わった瞬間に脚が飛ぶ */
        if (on) o.userData.pace?.set(a.speed * Math.max(0.4, a.turn ?? 1) * (a.flee > this.t ? 1.65 : 1) / a.sc, dt);
        mark(o, on, a.gp); f(a.gp, on); settle(o, dt); }
      /* 雨具：降りだすと、歩いている人が葉・笠・傘を出す */
      if (a.slot === 'person' && !a.hero && !a.mark) {
        const wet = this.rain > 0.45;
        if (wet && a.gear === undefined) { a.gear = createRainGear(s.era || 0, a.id) || null; if (a.gear) { o.add(a.gear); a.gk = 0; a.gear.userData.setShown?.(0); } }
        if (a.gear) { a.gk = Math.max(0, Math.min(1, a.gk + (wet ? dt : -dt) * 1.6)); a.gear.userData.setShown?.(a.gk); a.gear.visible = a.gk > 0.01; if (a.gear.visible) a.gear.userData.animate?.(this.t + i, a.go && mv > 0); }
      }
    }
  }
}
