// 荷を運ぶ人：生産の建物から、いちばん近い倉庫か集落へ荷を担いで歩き、空手で戻る（見た目だけ。資源の計算は変えない）
// 模型は porter.js（Astra 6.3 作）
import * as THREE from 'three';
import { mark, settle } from './crossfade.js';
import { room, spend } from './spare.js';
import { BUILDINGS as B, TERRAIN as T } from './data.js';
import { decked, isRoad } from './roads.js';
import { createPorter } from './porter.js';
import { slice } from './replay.js';
import { createStockpile } from './stockpile.js';
import { createIdler, IDLE_KINDS } from './idle.js';   /* Astra 6.3 作：止まった職場の前で手持ちぶさたの働き手 */   /* Astra 6.3 作：蓄えに応じて高くなる積み荷 */

const rnd = Math.random;
const KIND = (def) => (!def.prod || def.fixed ? null : def.prod.wood ? 'wood' : def.prod.stone ? 'stone' : def.prod.food ? 'food' : def.prod.gold ? 'goods' : null);
export const HAUL = { max: 14, reach: 10, sc: 1.45, heavy: 0.32, light: 0.5 };

/** 歩ける所だけを通る道筋（マスの列）。建物・水・山は避け、道と橋は通れる。見つからなければ null */
export function route(s, from, to, limit = 260) {
  const pass = (i) => { const b = s.b[i]; if (b) return !!(B[b.id].bridge || b.id === 'gate'); const tt = s.terrain[i]; return (tt !== T.WATER || decked(s, i)) && tt !== T.MOUNTAIN; };
  const toCenter = s.b[to]?.id === 'center';   /* 集落は2×2：どのマスに着いてもよい */
  const prev = new Map([[from, -1]]), q = [from];
  for (let h = 0; h < q.length && h < limit; h++) {
    const i = q[h], x = i % s.w, y = (i / s.w) | 0;
    /* 道のマスを先に調べる：同じ歩数なら道を通る */
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < s.w && ny < s.h).map(([nx, ny]) => ny * s.w + nx).sort((a, b2) => isRoad(s, b2) - isRoad(s, a));
    for (const j of nb) { if (prev.has(j)) continue; if (j === to || (toCenter && s.b[j]?.id === 'plaza')) { const out = [j]; let c = i; while (c !== -1) { out.push(c); c = prev.get(c); } return out.reverse(); } if (!pass(j)) continue; prev.set(j, i); q.push(j); }
  }
  return null;
}

/** 取り除くときに、骨と実体の束が持つ描画用の領域を放す（形と材質は使い回しなので放さない） */
export function free(g, obj) { g.remove(obj); obj.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose(); else if (o.isInstancedMesh) o.dispose(); }); }
export class Haul {
  constructor(scene, lowEnd) { this.g = new THREE.Group(); scene.add(this.g); this.list = []; this.piles = new Map(); this.idle = new Map(); this.pacc = 9; this.k = lowEnd ? 0.5 : 1; this.t = 0; this.acc = 0; }
  reset() { for (const a of this.list) free(this.g, a.obj); this.list.length = 0; this.acc = 0; for (const p of this.piles.values()) free(this.g, p.obj); this.piles.clear(); for (const p of this.idle.values()) free(this.g, p.obj); this.idle.clear(); }
  /** 止まった職場（人手・電気・領土の外など）の戸口に、手持ちぶさたの働き手を出す。動きだせば消える */
  #idlers(s) {
    const want = new Set();
    for (let i = 0; i < s.b.length && want.size < 16; i++) { const b = s.b[i]; if (!b || b.id === 'site') continue; const def = B[b.id]; if (!def.workers || def.tw || def.gar) continue;
      if (b.out || b.nowire || b.flood || (b.eff !== undefined && b.eff < 0.5)) want.add(i); }
    for (const [i, p] of this.idle) if (!want.has(i) || p.era !== (s.era || 0)) { p.gone = true; }
    for (const i of want) { if (this.idle.has(i)) continue; if (!room()) { this.pacc = 9; break; } const x = i % s.w, y = (i / s.w) | 0, h = (x * 37 + y * 91) % 97 / 97;
      const obj = spend(() => createIdler(IDLE_KINDS[(x * 3 + y * 5) % IDLE_KINDS.length], s.era || 0)); if (!obj) continue;
      obj.scale.setScalar(HAUL.sc); obj.rotation.y = (h - 0.5) * 1.2; this.g.add(obj); this.idle.set(i, { obj, era: s.era || 0, x: x + 0.22 + h * 0.56, z: y + 0.93, ph: h * 9, k: 0 }); }
  }
  /** 積み荷：倉庫と集落のとなりの空き地（手前を優先）に置き、蓄えの割合で高さを変える */
  #piles(s) {
    const want = new Map(), cap = Math.max(1, s.st?.store || 1), lv = { wood: Math.min(1, (s.res.wood || 0) / cap), stone: Math.min(1, (s.res.stone || 0) / cap), food: Math.min(1, (s.res.food || 0) / cap), goods: Math.min(1, (s.res.gold || 0) / cap) };
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || b.site || !(B[b.id].store || b.id === 'center')) continue; const x = i % s.w, y = (i / s.w) | 0;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || s.b[j] || s.terrain[j] !== T.GRASS || want.has(j)) continue; want.set(j, { x: nx + 0.5 - dx * 0.26, z: ny + 0.5 - dy * 0.26, rot: dx ? Math.PI / 2 : 0 }); break; } }
    for (const [j, p] of this.piles) if (!want.has(j) || p.era !== (s.era || 0)) { free(this.g, p.obj); this.piles.delete(j); }
    for (const [j, w] of want) { let p = this.piles.get(j); if (!p) { if (!room()) { this.pacc = 9; break; } const obj = spend(() => createStockpile(s.era || 0)); if (!obj) continue; obj.rotation.y = w.rot; this.g.add(obj); obj.userData.setLevels?.(lv, true); p = { obj, era: s.era || 0, ...w }; this.piles.set(j, p); } else p.obj.userData.setLevels?.(lv); }
  }
  #spawn(s) {
    const src = [], dst = [];
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || b.site) continue; const def = B[b.id];
      if (def.store || b.id === 'center') dst.push(i);
      else if (KIND(def) && b.ok !== false && !b.flood && !b.out && !b.nowire && (b.eff === undefined || b.eff >= 0.5)) src.push(i); }
    if (!src.length || !dst.length) return;
    const busy = new Set(this.list.map((a) => a.from));
    for (let n = 0; n < 6; n++) {
      const i = src[Math.floor(rnd() * src.length)]; if (busy.has(i)) continue;
      const x = (i % s.w) + 0.5, z = ((i / s.w) | 0) + 0.5; let best = -1, bd = HAUL.reach;
      for (const j of dst) { const d = Math.hypot((j % s.w) + 0.5 - x, ((j / s.w) | 0) + 0.5 - z); if (d < bd) { bd = d; best = j; } }
      if (best < 0 || bd < 1.6) continue;
      const path = route(s, i, best); if (!path || path.length < 3) continue;
      const obj = room() ? spend(() => slice(5, () => createPorter(KIND(B[s.b[i].id]), s.era || 0))) : undefined; if (obj === undefined) { this.acc = 9; return; } if (!obj) return;   /* 作りかけなら、次のコマで続き */
      obj.userData.setLoaded?.(true); obj.scale.setScalar(0.01); this.g.add(obj);
      /* 出発は職場の戸口（道筋の2マス目との境）、終点は倉庫の手前 */
      const pts = path.map((j) => [(j % s.w) + 0.5, ((j / s.w) | 0) + 0.5]); pts[0] = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]; const L = pts.length - 1; pts[L] = [(pts[L][0] + pts[L - 1][0]) / 2, (pts[L][1] + pts[L - 1][1]) / 2];
      this.list.push({ obj, gp: rnd() * 9, kind: KIND(B[s.b[i].id]), from: i, to: best, x: pts[0][0], z: pts[0][1], pts, at: 1, tx: pts[1][0], tz: pts[1][1], back: false, born: this.t, ph: rnd() * 9 });
      return;
    }
  }
  update(dt, sp, s, ox, oz, night = 0, rain = 0) {
    if (!s || !s.b) return;
    const mv = Math.min(sp, 3); this.t += dt; this.acc += dt * Math.max(mv, 0.2);
    const rest = night > 0.4 || s.raid?.live || s.over;   /* 夜と侵攻中は新しく出さない（歩いている人は運び終える） */
    if (this.acc > 1.1) { this.acc = 0; if (!rest && this.list.length < Math.ceil(HAUL.max * this.k * (rain > 0.6 ? 0.5 : 1))) this.#spawn(s); }
    this.pacc += dt; if (this.pacc > 1.5) { this.pacc = 0; this.#piles(s); this.#idlers(s); }
    for (const [i, p] of this.idle) { /* 一瞬で出入りしないように、伸び縮みさせる */ p.k = Math.max(0, Math.min(1, p.k + dt / (p.gone ? -0.35 : 0.35))); if (p.gone && !p.k) { free(this.g, p.obj); this.idle.delete(i); continue; } p.obj.scale.setScalar(HAUL.sc * Math.max(0.01, p.k * p.k * (3 - 2 * p.k))); p.obj.position.set(p.x + ox, 0, p.z + oz); p.obj.userData.animate?.(this.t + p.ph); }
    for (const p of this.piles.values()) { p.obj.position.set(p.x + ox, 0, p.z + oz); p.obj.userData.animate?.(this.t, 1); }
    for (let k = this.list.length - 1; k >= 0; k--) {
      const a = this.list[k], o = a.obj;
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), step = (a.back && !a.full ? HAUL.light : HAUL.heavy) * dt * mv;
      if (a.dead) { const f = 1 - (this.t - a.dead) / 0.35; if (f <= 0) { free(this.g, o); this.list.splice(k, 1); continue; } o.scale.setScalar(Math.max(0.01, f) * HAUL.sc); }
      else {
        if (a.pause > this.t) { o.rotation.y = a.r0 + Math.sin((a.pause - this.t) * 9) * 0.45; }
        else if (d <= Math.max(step, 0.05)) {
          a.at += a.back ? -1 : 1;
          if (a.at >= a.pts.length) { a.back = true; a.at = a.pts.length - 2;
            /* 倉庫がいっぱいなら下ろせない：首を振って、荷を担いだまま重い足どりで戻る */
            if (s.full?.[{ wood: 'wood', stone: 'stone', food: 'food', goods: 'gold' }[a.kind]]) { a.full = true; a.pause = this.t + 1.6; a.r0 = o.rotation.y; this.onFull?.(a.x, a.z, a.kind, a.to); }
            else { mark(o, 'true1'); o.userData.setLoaded?.(false); this.onDrop?.(a.x, a.z, a.kind); } }
          if (a.at < 0) a.dead = this.t; else { a.tx = a.pts[a.at][0]; a.tz = a.pts[a.at][1]; }
        } else { let df = Math.atan2(dx, dz) - o.rotation.y; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; o.rotation.y += Math.max(-dt * 6 * Math.max(mv, 0.5), Math.min(dt * 6 * Math.max(mv, 0.5), df * Math.min(1, dt * 8 * Math.max(mv, 0.5))));
          const k = a.turn = Math.max(0.06, Math.cos(Math.atan2(dx, dz) - o.rotation.y)) ** 1.5; a.x += Math.sin(o.rotation.y) * step * k; a.z += Math.cos(o.rotation.y) * step * k; }   /* 体の向いているほうへ進む（角で横滑りしない） */
        o.scale.setScalar(Math.min(1, Math.max(0.01, (this.t - a.born) / 0.35)) * HAUL.sc);
      }
      o.position.set(a.x + ox, 0, a.z + oz);
      const on = mv > 0 && !a.dead && !(a.pause > this.t); mark(o, on + (a.back && !a.full ? '1' : '0')); { const light = a.back && !a.full; o.userData.pace?.set((light ? HAUL.light : HAUL.heavy) * Math.max(0.4, a.turn ?? 1) / HAUL.sc); a.gp += dt * (on ? mv : 1); } o.userData.animate?.(a.gp, on); settle(o, dt);
    }
  }
}
