// 兵の技（DOM非依存）。小屋ごとに1つ覚えさせると、その小屋の兵が、溜まるたびに自分で使う。
// 最序盤の戦士・弓兵のほかは、決まった鉱脈を石切り場で掘っているあいだだけ覚えられる（覚えたあとは、掘れなくなっても忘れない）。
import { UNITS, FOES, FEAT, VEIN } from './data.js';

const { IRON, COAL, GOLD, CRYSTAL } = FEAT;
/** 技：ore 覚えるのに要る鉱脈 / cd 使ってから次までの秒数 / k 的に与える傷の倍率 / tip 効き目 */
export const SKILL = {
  warrior: { icon: '🔨', name: '殴打', cd: 6, k: 1.5, tip: '1.5 倍の一撃で、敵を 1 秒気絶させる' },
  archer: { icon: '🦵', name: '足狙い', cd: 6, k: 1.3, tip: '1.3 倍の矢で、敵の足を 3 秒のあいだ半分の速さにする' },
  spearman: { icon: '🔱', name: '槍ぶすま', cd: 9, k: 1.5, ore: IRON, tip: '1.5 倍の突き。そのまま 4 秒構え、受ける傷を半分にする' },
  swordsman: { icon: '🌀', name: '回転斬り', cd: 6, k: 1.3, ore: IRON, tip: 'まわり 1.3 マスの敵 5 体までをまとめて斬る' },
  crossbow: { icon: '🎯', name: '貫き矢', cd: 6, k: 1.5, ore: IRON, tip: '一直線にならんだ敵を 3 体まで貫く。的には 1.5 倍' },
  knight: { icon: '🐎', name: '槍突撃', cd: 7, k: 2.2, ore: IRON, tip: '2.2 倍の一撃で、敵を押し返す' },
  musketeer: { icon: '💨', name: '早込め', cd: 7, k: 1.2, ore: COAL, tip: '続けて撃ち、届く敵 3 体に当てる' },
  cannon: { icon: '🔥', name: '焼夷弾', cd: 8, k: 1, ore: COAL, tip: '当たったまわりの敵 5 体までを 4 秒燃やす' },
  rifleman: { icon: '🫨', name: '制圧射撃', cd: 7, k: 1.3, ore: COAL, tip: '的とまわりの敵 4 体を 3 秒のあいだ遅くする' },
  tank: { icon: '💥', name: '榴弾', cd: 8, k: 2, ore: COAL, tip: '2 倍の砲撃。まわりの敵も巻きこみ、押し返す' },
  fighter: { icon: '💣', name: '急降下爆撃', cd: 8, k: 1.5, ore: GOLD, tip: '1.5 倍の一撃。地上の敵なら、まわりの 5 体までも巻きこむ' },
  missile: { icon: '🎆', name: '多弾頭', cd: 9, k: 1, ore: GOLD, tip: '届く敵 5 体までに、弾を分けて落とす' },
  skydrone: { icon: '📡', name: '電磁妨害', cd: 9, k: 1.3, ore: CRYSTAL, tip: '的とまわりの敵 3 体を 1.2 秒動けなくする' },
  mech: { icon: '🌊', name: '衝撃波', cd: 8, k: 1.2, ore: CRYSTAL, tip: '的のまわり 1.6 マスの敵 6 体までに当て、0.8 秒動けなくする' },
};
export const oreName = (f) => `${VEIN[f].icon} ${VEIN[f].name}`;
/** この鉱脈で覚えられる技の一覧（鉱脈の説明に使う） */
export const taught = (f) => Object.keys(SKILL).filter((t) => SKILL[t].ore === +f).map((t) => `${UNITS[t].name}の${SKILL[t].name}`);
/** 気絶から覚めたあと、次に気絶するまでの秒数（続けて動きを止められないように） */
const WAKE = 3;

export function stun(f, sec) {
  if (f.dead || f.stun > 0 || f.tough > 0) return false;
  f.stun = f.boss ? sec * 0.5 : sec; return true;
}
export function slow(f, sec, k) { if (f.dead) return; f.slow = Math.max(f.slow || 0, sec); f.slowK = f.boss ? (1 + k) / 2 : k; }
export const slowed = (o) => (o.slow > 0 ? o.slowK : 1);
function push(f, u, d, H) {
  if (f.dead) return; if (f.boss || FOES[f.type].kind === 'siege') d *= 0.5;
  const dx = f.x - u.x, dy = f.y - u.y, q = Math.hypot(dx, dy) || 1;
  for (const k of [1, 0.5]) { const x = f.x + dx / q * d * k, y = f.y + dy / q * d * k; if (f.fly || (H.open(x, y) && H.open((x + f.x) / 2, (y + f.y) / 2))) { f.x = x; f.y = y; f.holder = null; return; } }
}
/** 技を使う。的のほかに当てた敵を [uid, 傷] で返す。H：hurt(敵, 傷) / open(x, y) / reach 届く距離 */
export function cast(s, u, f, dmg, H) {
  const sp = [], fly = (o) => !!FOES[o.type].fly, hit = (o, k) => sp.push([o.uid, H.hurt(o, dmg * k)]);
  const near = (x, y, r, max, sky) => s.foes.filter((o) => o !== f && !o.dead && !o.rout && (sky || !fly(o)) && Math.hypot(o.x - x, o.y - y) <= r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, max);
  switch (u.type) {
    case 'warrior': stun(f, 1); break;
    case 'archer': slow(f, 3, 0.5); break;
    case 'spearman': u.brace = 4; break;
    case 'swordsman': for (const o of near(u.x, u.y, 1.3, 4)) hit(o, 1); break;
    case 'knight': push(f, u, 0.8, H); break;
    case 'crossbow': { const L = Math.hypot(f.x - u.x, f.y - u.y) || 1, ax = (f.x - u.x) / L, ay = (f.y - u.y) / L; for (const o of near(u.x, u.y, H.reach + 1, 99, true).filter((o) => { const px = o.x - u.x, py = o.y - u.y; return px * ax + py * ay > 0 && Math.abs(px * ay - py * ax) < 0.45; }).slice(0, 2)) hit(o, 1); break; }
    case 'musketeer': for (const o of near(u.x, u.y, H.reach, 2, true)) hit(o, 0.9); break;
    case 'cannon': for (const o of [f, ...near(f.x, f.y, 1.5, 4)]) if (!o.dead) { o.burn = 4; o.burnD = dmg * 0.2; } break;
    case 'rifleman': slow(f, 3, 0.6); for (const o of near(f.x, f.y, 1.3, 3, true)) { hit(o, 0.5); slow(o, 3, 0.6); } break;
    case 'tank': for (const o of near(f.x, f.y, 1.2, 3)) { hit(o, 0.8); push(o, u, 0.6, H); } push(f, u, 0.6, H); break;
    case 'fighter': if (!fly(f)) for (const o of near(f.x, f.y, 1.4, 4)) hit(o, 1); break;
    case 'missile': for (const o of near(u.x, u.y, H.reach, 4)) hit(o, 0.6); break;
    case 'skydrone': stun(f, 1.2); for (const o of near(f.x, f.y, 1.5, 2, true)) { hit(o, 0.5); stun(o, 1.2); } break;
    case 'mech': stun(f, 0.8); for (const o of near(f.x, f.y, 1.6, 5)) { hit(o, 1); stun(o, 0.8); } break;
  }
  return sp;
}
/** 敵にかかった効き目を進める。気絶していて動けなければ true */
export function ail(f, dt, H) {
  if (f.slow > 0) f.slow -= dt;
  if (f.tough > 0) f.tough -= dt;
  if (f.burn > 0) { f.burn -= dt; f.burnT = (f.burnT || 0) + dt; if (f.burnT >= 1) { f.burnT -= 1; const n = H.hurt(f, f.burnD); H.events.push({ t: 'scorch', uid: f.uid, x: f.x, y: f.y, dmg: n }); if (f.dead) return true; } }
  if (!(f.stun > 0)) return false;
  f.stun -= dt; if (f.stun <= 0) { f.stun = 0; f.tough = WAKE; }
  f.act = 'idle'; f.hot = false; return true;
}
