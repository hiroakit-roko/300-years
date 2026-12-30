// どこに建てるといいか：マスごとの点・理由・おすすめの3か所（画面は main.js）。計算だけで、DOM は使わない
import { BUILDINGS as B, TERRAIN as T, FEAT, SEASONS, VEIN } from './data.js';
import * as S from './sim.js';
import * as Bt from './battle.js';
import * as Dz from './disaster.js';

const pct = (v) => `${v < 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)}%`;
export const LV = ['よくない', 'ふつう', 'よい', 'とてもよい'];
/** 建物の案内のしかた。gain 自分の産出・住める人数 / tower 塔 / cover まわりを守る / claim 開拓地 / joy まわりを良くする / any どこでも同じ */
export function kindOf(d) {
  if (!d || d.bridge || d.wall || d.gate || d.canal || d.levee) return null;
  if (d.claim) return 'claim'; if (d.tw) return 'tower'; if (d.well || d.shelter) return 'cover';
  if (d.prod || d.housing || d.store) return 'gain';
  if (S.auraOf(d) || d.cat === 'wonder') return 'joy';
  return 'any';
}
/** この建物が何で良くなるか（建物を持っているあいだ、上の帯に出す短い言葉） */
export function wants(d) {
  const k = kindOf(d), o = [];
  if (k === 'claim') return ['広がる土地が多く、鉱脈（鉄・金）や肥えた土地が入る所'];
  if (k === 'tower') return ['守れる建物が多い所', '⛰️ 山のとなり（射程が伸びる）', '🌲 森のとなりは射程が縮む'];
  if (k === 'cover') return ['範囲に家や建物が多く入る所'];
  if (k === 'any') return ['場所による差はない。守りたい方角の手前へ'];
  if (d.adj) { const a = d.adj, n = a.t === T.FOREST ? '🌲 森' : a.t === T.WATER ? '🌊 水辺' : a.t != null ? '⛰️ 山' : a.b ? `${B[a.b].icon} ${B[a.b].name}` : '🏠 家'; o.push(`${n}のとなり（最大+${Math.round(a.max * 100)}%）`); }
  if (d.housing) o.push('🔥 焚き火・神殿・市場の近く', '🌊🌲 水辺や森のとなり');
  if (d.id === 'farm' || d.id === 'gatherer') o.push('🌼 肥えた土地');
  if (S.wantsCalm(d)) o.push('🌿 市場や工場から離れた緑のそば');
  if (d.happy > 0) o.push('🏠 家が多い所');
  if (S.SUPPLY.to[d.id]) o.push(`📦 ${S.SUPPLY.to[d.id].slice(0, 2).map((q) => B[q].name).join('・')}のとなり`);
  if (o.length < 3 && k === 'gain') o.push('🛣️ 集落や道の近く');
  if (d.pollution > 0) o.push('💨 家や畑から離す');
  return o.slice(0, 3);
}
/** 季節の増減は場所の良し悪しではないので除く */
const seasonK = (s, d) => (d.id === 'farm' || d.id === 'gatherer' ? SEASONS[S.season(s)].food : 1);
/** マス (x,y) の良い点と悪い点。[{icon,name,v}]（v は「+15%」などの言葉） */
export function facts(s, id, x, y) {
  const d = B[id], k = kindOf(d), good = [], bad = [];
  if (!k) return { good, bad, gain: 0, kind: null };
  if (k === 'tower') {
    const r = Bt.towerRange(s, d, x, y), c = cover(s, x, y, r.r, towersOf(s));
    good.push({ icon: '🏠', name: '射程に入る自分の建物', v: `${c.n}軒` }); if (c.fresh) good.push({ icon: '🆕', name: 'うち、まだ塔が届いていない', v: `${c.fresh}軒` });
    if (r.mt) good.push({ icon: '⛰️', name: '高い所', v: `射程+${(r.mt * 0.8).toFixed(1)}` }); if (r.wl) good.push({ icon: '🧱', name: '壁の上', v: `射程+${(r.wl * Bt.WALL_REACH).toFixed(1)}` }); if (r.br) good.push({ icon: '🌉', name: '橋のたもと', v: `射程+${Bt.BRIDGE_REACH}` });
    if (r.fo) bad.push({ icon: '🌲', name: '森が見通しをさえぎる', v: `射程−${(r.fo * 0.3).toFixed(1)}` });
    { const n = Bt.crossWith(s, d, x, y); if (n) good.push({ icon: '✖️', name: 'ほかの塔と射程が重なる', v: '敵の足が止まる' }); }
    return { good, bad, gain: 0, kind: k, r: r.r };
  }
  if (k === 'cover') { const n = guarded(s, d, x, y); good.push({ icon: '🏠', name: '範囲に入る建物', v: `${n.n}軒` }); if (n.n !== n.fresh) bad.push({ icon: d.icon, name: 'もう守られている', v: `${n.n - n.fresh}軒` }); return { good, bad, gain: 0, kind: k }; }
  if (k === 'claim') return { good, bad, gain: 0, kind: k };
  const si = S.siteInfo(s, d, x, y), gain = d.prod || d.housing || d.store ? si.m / seasonK(s, d) - 1 : 0;
  if (k === 'gain') for (const q of S.siteBonuses(s, id, x, y)) good.push({ icon: q.icon, name: q.name, v: pct(q.add) });
  if (si.led) good.push({ icon: '🧑‍🔬', name: '航がそばにいる', v: '+10%' });
  if (si.shade) bad.push({ icon: '🏢', name: '高い建物の日陰', v: pct(-S.SHADE.cut) });
  { const c = S.crowdOf(s, d, x, y); if (c.n) bad.push({ icon: d.icon, name: '同じ建物が近すぎる', v: pct(c.mult - 1) }); }
  { const a = S.auraAt(s, d, x, y); if (d.housing && a.bad) bad.push({ icon: '🔊', name: '石切り場や工場が近い', v: pct(-0.2 * Math.min(3, a.bad)) }); else if (d.cat === 'food' && d.workers && a.smoke) bad.push({ icon: '💨', name: '煙をかぶる', v: pct(-0.15 * Math.min(3, a.smoke)) }); }
  if (S.calmOf(s, d, x, y) === 'noisy') bad.push({ icon: '🔊', name: '市場や工場がとなり', v: '静けさなし' });
  const au = S.auraPreview(s, id, x, y), up = au.filter((q) => q.d > 0), dn = au.filter((q) => q.d < 0);
  if (up.length) good.push({ icon: '🟢', name: '良くなるまわりの建物', v: `${up.length}軒` });
  if (dn.length) bad.push({ icon: '🔴', name: '悪くなるまわりの建物', v: `${dn.length}軒` });
  if (d.happy > 0 && !d.fixed && d.cat !== 'wonder') { const a = S.audience(s, x, y); if (a.n) good.push({ icon: '😊', name: `家${a.n}軒に届く・幸福の効き目`, v: pct(a.mult - 1) }); }
  if (Dz.floodRisk(s, d, x, y)) bad.push({ icon: '🌊', name: '洪水で水につかることがある', v: '堤防で防ぐ' });
  if (S.viewHits(s, id, x, y)) bad.push({ icon: '👁️', name: '近くの家の眺めをふさぐ', v: `${S.viewHits(s, id, x, y)}軒` });
  if (S.shadeHits(s, id, x, y)) bad.push({ icon: '🌥️', name: '北の畑や家を日陰にする', v: `${S.shadeHits(s, id, x, y)}軒` });
  if (d.power < 0 && !S.wired(s, x, y)) bad.push({ icon: '🔌', name: '電気が届かない', v: '働かない' });
  if (d.gar && Bt.restNear(s, x, y)) good.push({ icon: '🔥', name: '焚き火などのそば', v: '兵の戻り半分' });
  return { good, bad, gain, kind: k, up: up.reduce((a, q) => a + q.d, 0) + dn.reduce((a, q) => a + q.d, 0) };
}
/** 塔の射程に入る建物の数と、まだどの塔も届いていない数 */
function cover(s, x, y, r, M) {
  let n = 0, fresh = 0;
  for (let yy = Math.max(0, Math.floor(y - r)); yy <= Math.min(s.h - 1, y + r); yy++) for (let xx = Math.max(0, Math.floor(x - r)); xx <= Math.min(s.w - 1, x + r); xx++) {
    const b = s.b[yy * s.w + xx]; if (!b || Math.hypot(xx - x, yy - y) > r) continue; const d = B[b.id === 'site' ? b.of : b.id]; if (!d || d.bridge || d.wall || d.canal || d.part || d.tw) continue;
    n++; if (!M.some((t) => Math.hypot(t.x - xx, t.y - yy) <= t.r)) fresh++;
  }
  return { n, fresh };
}
/** いまある塔（工事中も）の場所と射程 */
const towersOf = (s) => s.b.flatMap((b, i) => { const d = b && B[b.id === 'site' ? b.of : b.id], x = i % s.w, y = (i / s.w) | 0; return d?.tw ? [{ x, y, r: Bt.towerRange(s, d, x, y).r }] : []; });
/** 井戸・避難所の範囲に入る建物の数 */
function guarded(s, d, x, y) {
  const r = d.shelter ? Dz.SHELTER_R : Bt.WELL_R; let n = 0, fresh = 0;
  for (let yy = Math.max(0, y - r); yy <= Math.min(s.h - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(s.w - 1, x + r); xx++) { const b = s.b[yy * s.w + xx]; if (!b) continue; const q = B[b.id === 'site' ? b.of : b.id]; if (!q || q.bridge || q.wall || q.canal || q.part || (d.shelter && !q.housing)) continue; n++; if (!(d.shelter ? Dz.sheltered(s, xx, yy) : Bt.watered(s, xx, yy))) fresh++; }
  return { n, fresh };
}
/** 開拓地：増える領土・鉱脈・肥えた土地 */
export function claimGain(s, d, x, y) {
  let land = 0, fert = 0; const ore = {};
  for (let yy = y - d.claim; yy <= y + d.claim; yy++) for (let xx = x - d.claim; xx <= x + d.claim; xx++) { if (xx < 0 || yy < 0 || xx >= s.w || yy >= s.h || Math.hypot(xx - x, yy - y) > d.claim + 0.01 || S.inTerr(s, xx, yy)) continue; const i = yy * s.w + xx; if (s.seen && !s.seen[i]) continue; if (s.terrain[i] !== T.MOUNTAIN && s.terrain[i] !== T.WATER) land++; const f = s.feat[i]; if (f === FEAT.FERTILE) fert++; else if (VEIN[f]) ore[f] = (ore[f] || 0) + 1; }
  return { land, fert, ore };
}
/** 建てられるマスに点と段（0 よくない〜3 とてもよい）をつけ、おすすめを3つまで選ぶ */
export function survey(s, id) {
  const d = B[id], kind = kindOf(d), list = [], out = { kind, list, best: [], flat: false, why: null };
  if (!kind) return out;
  const why = {}, M = kind === 'tower' ? towersOf(s) : null;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!S.inTerr(s, x, y) && !d.claim) continue;
    const c = S.canPlace(s, id, x, y);
    if (!c.ok && c.why !== 'cost' && c.why !== 'work') { why[c.why] = c; continue; }   /* 資源や人手が足りないだけなら、場所は見せておく */
    if (!c.ok) why[c.why] = c;
    let v = 0, tag = '';
    if (kind === 'tower') { const r = Bt.towerRange(s, d, x, y).r, q = cover(s, x, y, r, M), far = Math.hypot(x - s.cx - 0.5, y - s.cy - 0.5); v = q.n * 0.4 + q.fresh + (r - d.tw.r) * 1.6 + Math.min(4, far) * 0.25; tag = `建物${q.n}軒を守る`; }
    else if (kind === 'cover') { const q = guarded(s, d, x, y); v = q.fresh; tag = `${q.fresh}軒を守る`; }
    else if (kind === 'claim') { const q = claimGain(s, d, x, y), o = Object.keys(q.ore); v = q.land * 0.3 + q.fert * 0.6 + o.reduce((a, f) => a + (+f === FEAT.IRON ? 9 : 5), 0); tag = o.length ? o.map((f) => VEIN[f].icon + VEIN[f].name).join('') : `領土+${q.land}`; }
    else if (kind === 'any') v = 0;
    else {
      const gain = d.prod || d.housing || d.store ? c.m / seasonK(s, d) - 1 : 0, up = S.auraPreview(s, id, x, y).reduce((a, q) => a + q.d, 0), joy = d.happy > 0 ? (S.audience(s, x, y).mult - 1) : 0;
      v = gain + up * 0.8 + joy - S.shadeHits(s, id, x, y) * 0.1 - S.viewHits(s, id, x, y) * 0.08 - (d.power < 0 && !S.wired(s, x, y) ? 0.7 : 0);
      tag = gain > 0.004 ? pct(gain) : up > 0.004 ? 'まわりが良くなる' : joy > 0.004 ? '家に届く' : '';
      if (Dz.floodRisk(s, d, x, y)) v -= 0.03;
    }
    list.push({ x, y, v, tag });
  }
  if (!list.length) { out.why = why.cap || why.homecap || why.unique || why.need || why.lock || null; return out; }
  if (why.work || why.cost) out.short = why.work || why.cost;
  let hi = -1e9, lo = 1e9; for (const q of list) { hi = Math.max(hi, q.v); lo = Math.min(lo, q.v); }
  out.flat = kind === 'any' || hi - lo < 0.02;
  const pc = kind === 'gain' || kind === 'joy';
  for (const q of list) {
    const k = hi > lo ? (q.v - lo) / (hi - lo) : 0;
    q.lv = out.flat ? 1 : pc ? (q.v < -0.04 ? 0 : q.v >= Math.max(0.08, hi * 0.8) ? 3 : q.v >= Math.max(0.04, hi * 0.45) ? 2 : 1) : k > 0.8 ? 3 : k > 0.5 ? 2 : 1;
  }
  if (!out.flat && hi > 0.02) for (const q of list.slice().sort((a, b) => b.v - a.v || Math.hypot(a.x - s.cx, a.y - s.cy) - Math.hypot(b.x - s.cx, b.y - s.cy))) {
    if (q.lv < 2) break; if (out.best.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 1.9)) continue;
    out.best.push(q); if (out.best.length >= 3) break;
  }
  return out;
}
