// 敵の作戦：波の部隊（砦ごとの列）が、立ち止まって口上を述べる・挟み撃ちにする・奪って逃げる、などの筋書き
// DOM 非依存。状態は s.raid.sq（部隊）と、敵 f の sq / go / rush / mark / bag … に持つ（そのままセーブできる）
import { FOES, BUILDINGS as B } from './data.js';
import { inTerr, log } from './sim.js';
import { FOE_LEN } from './foelen.js';

const rnd = Math.random, pick = (a) => a[Math.floor(rnd() * a.length)];
/** 札に出す作戦の名前と、プレイヤーへの手がかり */
export const PLAYS = {
  parley: { icon: '📣', name: '口上', tip: 'しゃべっているあいだに攻めると、突撃の勢いをそげる' },
  horn: { icon: '📯', name: '総攻撃', tip: '全部の方角がそろうのを待っている。そろう前に叩こう' },
  duel: { icon: '⚔️', name: '一騎打ち', tip: '航か兵を1〜2体、隊長の前へ。倒せば手下は逃げ出す' },
  pincer: { icon: '🔱', name: '挟み撃ち', tip: '半分が横へ回りこむ。薄いほうの守りを固めよう' },
  mark: { icon: '🎯', name: '狙い撃ち', tip: 'ひとつの建物に集中してくる' },
  feint: { icon: '🌀', name: '偽りの退却', tip: '追いすぎると囲まれる。塔のそばで待とう' },
  thief: { icon: '💰', name: '略奪', tip: '奪って逃げる敵を倒せば、取り返せる' },
  howl: { icon: '🐺', name: '群れの狩り', tip: '散らばって、別々の向きから来る' },
  warn: { icon: '📢', name: '最後通告', tip: '数え終わると、いっせいに攻めてくる' },
};
/** 節目の波の隊長の名 */
export const CAPTAIN = { 4: '火喰いのガロ', 8: '岩腕のドルガ', 12: '疾風のジルバ', 16: '赤ひげのバルド', 20: '鉄槌のヴォルク', 24: '黒煙のクロウ', 28: '機動兵器ベヘモト' };
const TALK = ['warmech', 'armored', 'rebel', 'brigand', 'raider_spear', 'horseman', 'raider'];   /* しゃべる順（先にあるものが部隊の頭） */
const HUMAN = new Set(['raider', 'raider_spear', 'horseman', 'brigand', 'rebel']);
/** 時代の組：0 部族 / 1 中世の軍勢 / 2 銃を持つ山賊 / 3 近代からの軍隊 */
const age = (b) => (b < 2 ? 0 : b < 3 ? 1 : b < 5 ? 2 : 3);
const L = {
  parley: [
    [['止まれ。……見ろ、本当に火があるぞ。', 'その火を、よこせ！'], ['光を操るよそ者がいると聞いた。', '出てこい！　その力、われらがもらう！'], ['いい匂いだ。食いものが、たんとある。', '冬を越すのは、おまえたちではない。われらだ！']],
    [['ほう……。これが、噂の知恵者の里か。', '知恵ごと、いただくとしよう！'], ['われらの王は、おまえの頭の中身をお望みだ。', '来ないなら、里ごと灰にする！'], ['畑も蔵も、見事なものだ。', '今日からは、われらのものだがな！']],
    [['よう、先生。何百年も生きてるって話は本当か？', '不死の秘密、吐いてもらうぜ！'], ['いい町じゃねえか。壊すのが惜しいくらいだ。', '野郎ども、遠慮はいらねえ！'], ['金を出しゃあ、見逃してやる。', '……ま、うそだけどな！　やっちまえ！']],
    [['この町の技術は、一人の男には過ぎた力だ。', '全車、前へ！　押しつぶせ！'], ['博士、あなたの研究は、われわれが引きつぐ。', '抵抗するなら、撃て！'], ['時をこえる船だと？　夢を見るのは終わりだ。', '全隊、攻撃開始！']],
  ],
  /* 一騎打ちは、隊長ごとに決まった名乗り（波の番号で引く。0 は名のない隊長） */
  duel: {
    4: ['われは、火喰いのガロ。この里で、いちばん強い者は誰だ！', '前へ出ろ。わしに勝てたら、手下は引かせてやる。'],
    8: ['岩腕のドルガとは、わしのことだ。この腕で、門も塔も砕いてきた。', '一騎打ちだ。わしが倒れたら、こいつらは帰してやる。'],
    12: ['おれは、疾風のジルバ。弱い者いじめは、性に合わねえ。', '一対一だ。腕に覚えのあるやつ、出てきな！'],
    16: ['赤ひげのバルドさまだ！　名前くらい、聞いたことがあるだろう。', 'おれと差しで勝負しろ。勝てたら、野郎どもは帰してやるぜ。'],
    0: ['この隊の頭は、おれだ。いちばん強いやつを出せ！', 'おれに勝てたら、手下は引かせてやる。'],
  },
  duelGo: ['いい度胸だ。参る！', 'その目、気に入った！', '来たな。手加減はせんぞ！'],
  duelNo: ['誰も来ぬか。腰抜けどもめ！　全員、かかれ！', '待つのは飽きた。踏みつぶせ！'],
  duelWin: ['口ほどにもない！　続けえっ！', '次は誰だ！　……いないなら、行くぞ！'],
  duelFoul: ['一騎打ちに、大勢で来るか！　者ども、かかれ！', '手下に手を出したな！　もう容赦はせん！'],
  duelEnd: ['お、おかしらが……やられた！　に、逃げろおっ！'],
  hornWait: ['まだだ。仲間がそろうのを待て。', '合図を待て。いっせいに行く。', 'あせるな。ほかの隊が着くまで待つ。'],
  hornGo: ['時は来た！　全軍、突撃！', 'そろったな。……踏みつぶせえっ！', '角笛を鳴らせ！　全員、進めえっ！'],
  chant: ['オウ！　オウ！', 'ウォーッ！', 'オオオーッ！'],
  pincer: ['二手に分かれろ。挟み撃ちにする！', '半分は横へ回れ。逃げ道をふさぐぞ！', '正面はまかせろ。おまえたちは裏へ回れ！'],
  pincerGo: ['いまだ！　両側から攻めろ！', '回りこんだな。……挟みこめえっ！'],
  mark: ['あの建物がじゃまだ。あれから落とせ！', '目を離すな。ねらいは、あそこだ！', 'まず、あれをつぶす。ほかは後だ！'],   /* 建物の名は、札の「狙い」に出す */
  markOk: ['落としたぞ！　次だ！', 'ざまあみろ！　このまま押せ！'],
  feint: ['だめだ、引け！　引けえっ！', 'つ、強い……！　いったん下がれ！'],
  feintOn: ['……かかったな！　囲め！', 'ばかめ、ついてきたか！　やれ！'],
  feintNo: ['ちっ、乗ってこないか。もう一度だ！', '……冷静なやつらだ。押し直せ！'],
  thief: ['まともにやり合うな。蓄えをねらえ！', '用があるのは、お宝だけだ。つかんだら、逃げろ！'],
  thiefOk: ['いただきだ！　ずらかれ！', 'へへっ、もらっていくぜ！'],
  warn: [['こちらは軍だ。武器を捨て、ただちに投降せよ。', '3つ、数える。'], ['最後の通告だ。研究所を明けわたせ。', '3つ数えるうちに、答えろ。'], ['博士、聞こえるか。もう逃げ場はない。', '3つだけ、待つ。']],
  warnShip: [['その船を、飛ばすわけにはいかない。', '組み立てを止めろ。3つ数える。'], ['時をこえて、過去を書きかえるつもりか。', '許可できない。3つ数える。']],
  count: ['残り、3！', '残り、2！', '残り、1！'],
  fire: ['撃て！', '全隊、攻撃開始！', '時間切れだ。やれ！'],
  cut: ['くっ、話の途中だぞ！　かかれ！', 'しゃべらせてもくれないか！　行くぞ！', '問答無用か！　おもしろい！'],
  cutGun: ['撃ってきたぞ！　応戦しろ！', '交渉は決裂だ。撃て！'],
  bark: [['腹がへった。根こそぎ、いただくぞ！', '火だ！　火があるぞ！', '倉はどこだ！'], ['進め、進めえっ！', '門を破れ！　塔を倒せ！', '手柄を立てろ！'], ['お宝は早い者勝ちだ！', '派手にいこうぜ！', 'ひゃっはあ！　燃やせえっ！'], ['目標を確認。前進する。', '隊列を乱すな。進め。', '散開して進め！']],
  raze: ['ははは！　燃えろ、燃えろ！', 'ひとつ落ちたぞ！　続けえっ！', 'もろいもんだな！'],
  rally: ['この程度か！　もっと本気で来い！', 'まだだ……まだ、終わらんぞ！', '下がるな！　わしに続けえっ！'],
  flee: ['ひ、ひいっ！　もうだめだ！', 'おれだけか！？　か、勝てるわけがない！', 'おぼえてろよーっ！'],
};
/** 声の組：a 部族と中世の軍勢 / b 銃を持つ山賊 / c 近代からの軍隊。録音は voice/foe_組_名前.m4a */
export const castOf = (b) => 'aabc'[age(b)];
/** セリフ → 録音の名前（parley_0_1_0 など）。狼の遠吠えは効果音なので入れない */
export const LINE_ID = new Map(); { const walk = (o, id) => { if (typeof o === 'string') LINE_ID.set(o, id); else for (const k in o) walk(o[k], id ? id + '_' + k : k); }; walk(L, ''); }
const foeVoice = (b, line) => (LINE_ID.has(line) ? `foe_${castOf(b)}_${LINE_ID.get(line)}` : null);
const foeLen = (b, line) => FOE_LEN[foeVoice(b, line)] || 0;
const cue = (ev, q) => { const v = q.sc.filter((c) => c.w === 'L').map((c) => foeVoice(q.b, c.x)).filter(Boolean); if (v.length) ev.push({ t: 'cue', v }); };   /* 話しはじめる前に、声を取りに行く */
/** 航の返事。声の録音がある一言だけを使う（voice.js の hero_attack と番号をそろえる） */
export const REPLY = ['やるしかないか。', null, '守るためだ。'];

const EDGE = 2.2;          /* 領土の縁からこの距離で立ち止まる（見えていて、まだ建物に手が届かない） */
const RUSH = 6, RUSH_K = 1.3;
export const rushK = (f) => (f.rush > 0 ? RUSH_K : 1);
const HALT = new Set(['parley', 'horn', 'duel', 'pincer', 'mark', 'howl', 'warn']);

/** この波の列ごとの作戦を決め、部隊を作る。返り値は 砦 → 部隊の番号 */
export function muster(s, p) {
  const r = s.raid; r.sq ||= {}; r.sqN ||= 0; r.was ||= [];
  const gates = Object.keys(p.cols), out = {}, capt = p.fin ? null : CAPTAIN[p.n];
  const plans = {}, ids = (g) => p.cols[g].map((e) => e.id), ship = (g) => (p.toShip || []).includes(g);
  const can = (k, g) => {
    const a = ids(g), men = a.filter((id) => HUMAN.has(id)).length, talk = a.some((id) => TALK.includes(id));
    if (k === 'howl') return a.filter((id) => id === 'wolf').length * 2 >= a.length;
    if (k === 'warn') return p.b >= 5 && talk;
    if (!talk) return false;
    if (k === 'duel') return !!p.cols[g][0].boss && p.b < 5 && a.length > 1;
    if (ship(g) && (k === 'mark' || k === 'thief')) return false;
    if (k === 'horn') return gates.length > 1;
    if (k === 'pincer') return a.length >= 4;
    if (k === 'feint' || k === 'thief') return men >= 2 && p.b < 6;
    return true;
  };
  const main = gates[0];
  /* はじめの4つは決まった順に見せる（ひとつずつ覚えられるように）。そのあとは、直前と同じものを避けて選ぶ */
  const first = p.fin ? null : { 1: 'parley', 2: 'mark', 3: 'horn' }[p.n];
  if (p.n === 1) { for (const g of gates) plans[g] = can('howl', g) ? 'howl' : 'parley'; }
  else {
    let k = first && can(first, main) ? first : can('duel', main) ? 'duel' : null;
    if (!k) { const pool = ['parley', 'horn', 'pincer', 'pincer', 'mark', 'mark', 'feint', 'thief', 'thief', 'warn', 'warn'].filter((q) => !r.was.includes(q) && can(q, main)); k = pool.length ? pick(pool) : 'parley'; }
    plans[main] = k; r.was = [k, ...r.was].slice(0, 2);
    for (const g of gates.slice(1)) plans[g] = k === 'horn' ? 'horn' : can('howl', g) ? 'howl' : rnd() < 0.45 ? pick(['thief', 'feint', 'pincer', 'mark'].filter((q) => q !== k && can(q, g)).concat('bark')) : 'bark';
  }
  for (const g of gates) { const id = ++r.sqN; out[g] = id; r.sq[id] = { id, g, n: p.n, b: p.b, k: plans[g], ph: 'march', t: 0, size: p.cols[g].length, main: g === main, ship: ship(g) || undefined, capt: g === main && p.cols[g][0].boss ? capt : undefined }; }
  return out;
}
export const planOf = (s, f) => (f.sq != null && s.raid.sq?.[f.sq]) || null;

/** 敵が傷ついた・倒れた（battle.js の hurtFoe から） */
export function struck(s, f, events) {
  const q = planOf(s, f); if (q) { q.hit = true; if (f.uid !== q.lead) q.hitMen = true; if (f.dead) q.fell = (q.fell || 0) + 1; }
  if (f.dead && f.bag) { s.res[f.bag.k] = (s.res[f.bag.k] || 0) + f.bag.n; events.push({ t: 'regain', x: f.x, y: f.y, k: f.bag.k, n: f.bag.n }); log(s, '💰', '奪われた荷を取り返した', 'good'); f.bag = null; }
}
/** 建物が壊された：近くの敵がわめく */
export function crowed(s, x, y, events) {
  if ((s.raid.barkAt || 0) > (s.raid.clock || 0)) return;
  const f = s.foes.find((o) => !o.dead && HUMAN.has(o.type) && Math.hypot(o.x - x - 0.5, o.y - y - 0.5) < 3.2); if (!f || rnd() < 0.4) return;
  s.raid.barkAt = (s.raid.clock || 0) + 9; tell(s, events, f, pick(L.raze), 1.9);
}

function tell(s, events, f, line, sec, o = {}) {
  const d = FOES[f.type], q = planOf(s, f);
  if (!TALK.includes(f.type) && LINE_ID.has(line)) { f = s.foes.find((o) => !o.dead && !o.rout && o.sq === f.sq && TALK.includes(o.type)); if (!f) return; return tell(s, events, f, line, sec, o); }   /* 破城槌や狼は、しゃべらない。同じ隊の者が代わりに言う */
  if (q) sec = Math.max(sec, foeLen(q.b, line) + 0.3);   /* 声が終わるまで、字を残す */
  events.push({ t: 'talk', lead: !!(q && q.main && f.uid === q.lead), uid: f.uid, sq: f.sq, x: f.x, y: f.y, name: f.boss && q?.capt ? q.capt : d.name, icon: d.icon, line, sec, boss: !!f.boss, big: !!o.big, main: !!o.main, plan: o.plan || null, aim: o.aim, say: q ? foeVoice(q.b, line) : null, low: !HUMAN.has(f.type) || undefined });
}
const alive = (s, q) => s.foes.filter((f) => !f.dead && f.sq === q.id && !f.rout);
const setPh = (q, ph) => { q.ph = ph; q.t = 0; q.hit = q.hitMen = false; };
const charge = (q, men, events, buff = RUSH) => { setPh(q, 'free'); for (const f of men) { f.go = null; f.slot = null; f.noaim = false; if (buff) f.rush = buff; } if (buff && men.length) { const f = men[0]; events.push({ t: 'rush', x: f.x, y: f.y, n: men.length }); } };
/** 町に近づいたか：領土の縁・塔の射程・建物の手前 */
function atEdge(s, f, H) {
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; if (inTerr(s, Math.floor(f.x + Math.cos(a) * EDGE), Math.floor(f.y + Math.sin(a) * EDGE))) return true; }
  for (const i of H.towers()) { const b = s.b[i]; if (b && Math.hypot((i % s.w) + 0.5 - f.x, ((i / s.w) | 0) + 0.5 - f.y) <= H.range(i) + 0.8) return true; }
  return false;
}
/** 立ち止まる並び：頭が一歩前、ほかは後ろに横列 */
function line(s, q, men, lead, H) {
  const [x, y] = q.at, dx = s.cx + 1 - x, dy = s.cy + 1 - y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  let k = 0;
  for (const f of men) {
    if (f === lead) { f.slot = [x, y]; continue; }
    const row = 1 + Math.floor(k / 4), col = (k % 4) - 1.5; k++;
    const px = x - ux * 0.62 * row - uy * col * 0.58, py = y - uy * 0.62 * row + ux * col * 0.58;
    f.slot = f.fly || H.open(px, py) ? [px, py] : [x - ux * 0.3 + (rnd() - 0.5) * 0.5, y - uy * 0.3 + (rnd() - 0.5) * 0.5];
    if (!f.fly && !H.open(...f.slot)) f.slot = [x, y];
  }
}
const isStore = (id) => { const d = B[id]; return !!d.store || d.cat === 'food' || d.cat === 'material' || d.cat === 'economy'; };
const goodTarget = (d) => !(d.wall || d.gate || d.bridge || d.canal || d.fixed || d.part || d.site);
/** 狙う建物を選ぶ */
function choose(s, x, y, kind) {
  let best = -1, bv = 1e9;
  for (let i = 0; i < s.b.length; i++) {
    const b = s.b[i]; if (!b) continue; const d = B[b.id]; if (!goodTarget(d) || b.id === 'spacecenter') continue;
    if (kind === 'thief' && !isStore(b.id)) continue;
    const dist = Math.hypot((i % s.w) + 0.5 - x, ((i / s.w) | 0) + 0.5 - y); if (dist > 11) continue;
    const v = dist - (kind === 'thief' ? (d.store ? 2 : 0) : d.tw ? 3.5 : d.claim ? 2.5 : d.gar ? 1.5 : 0) + rnd() * 1.2;
    if (v < bv) { bv = v; best = i; }
  }
  return best;
}
const nameAt = (s, i) => B[s.b[i].id].name;
/** 横へ回りこむ道（なければ null）。a は回る角度 */
function around(s, x, y, a, H) {
  const c = s.cx + 1, e = s.cy + 1, R = Math.max(8, Math.hypot(x - c, y - e)), a0 = Math.atan2(y - e, x - c), out = []; let px = x, py = y, len = 0;
  for (const k of [0.5, 1]) {
    const tx = c + Math.cos(a0 + a * k) * R, ty = e + Math.sin(a0 + a * k) * R; if (!H.open(tx, ty)) { if (k < 1) continue; return null; }
    const p = H.path(px, py, tx, ty); if (!p.length || Math.hypot(p.at(-1)[0] - tx, p.at(-1)[1] - ty) > 1.2) return null;
    for (const w of p) { len += Math.hypot(w[0] - px, w[1] - py); [px, py] = w; if (inTerr(s, Math.floor(px), Math.floor(py))) return null; out.push(w); }
  }
  return len < R * Math.abs(a) * 1.8 + 2 ? out : null;
}
function script(s, q, lead) {
  const set = age(q.b), T = (x, d, o) => ({ w: 'L', x, d, ...o });
  if (q.k === 'parley') { const [a, b] = pick(L.parley[set]), hero = s.units.find((u) => u.type === 'hero' && !u.down), i = pick([0, 2]); return [T(a, 2.7, { p: 1 }), ...(hero ? [{ w: 'H', x: REPLY[i], v: i, d: 1.7 }] : []), T(b, 2, { big: 1 })]; }
  if (q.k === 'duel') { const l = L.duel[q.capt ? q.n : 0] || L.duel[0]; return [T(l[0], 2.8, { p: 1, big: 1 }), T(l[1], 3)]; }
  if (q.k === 'pincer') return [T(pick(L.pincer), 2.2, { p: 1 })];
  if (q.k === 'mark') return [T(pick(L.mark), 2.4, { p: 1, aim: nameAt(s, q.tgt) })];
  if (q.k === 'warn') { const l = pick(q.ship ? L.warnShip : L.warn); return [T(l[0], 2.7, { p: 1 }), T(l[1], 1.8), ...L.count.map((x) => T(x, 0.9, { n: 1 })), T(pick(L.fire), 1, { big: 1 })]; }
  if (q.k === 'howl') return [{ w: 'L', x: 'アオォーーン……', d: 1.9, p: 1, howl: 1 }];
  if (q.k === 'horn') return [T(pick(L.hornWait), 2, { p: 1 })];
  return [];
}

/** 部隊を進める（1刻みに1回、敵の移動の前に呼ぶ）。H は battle.js の道具 */
export function squads(s, dt, H) {
  const r = s.raid, ev = H.events; if (!r.sq) return;
  r.clock = (r.clock || 0) + dt;
  for (const id in r.sq) {
    const q = r.sq[id], men = alive(s, q), more = r.q.some((o) => o.sq === q.id);
    if (!men.length) { if (!more) delete r.sq[id]; continue; }
    q.t += dt;
    let lead = men.find((f) => f.uid === q.lead);
    const lost = q.lead != null && !lead;
    if (!lead) { lead = men.find((f) => f.boss) || men.slice().sort((a, b) => ((TALK.indexOf(a.type) + 1) || 99) - ((TALK.indexOf(b.type) + 1) || 99))[0]; q.lead = lead.uid; }
    const speak = TALK.includes(lead.type), near = (x, y, d) => s.units.filter((u) => !u.down && !u.dead && Math.hypot(u.x - x, u.y - y) <= d);
    const cut = () => { if (speak) tell(s, ev, lead, pick(q.b >= 5 ? L.cutGun : L.cut), 1.8, { main: q.main }); charge(q, men, ev, 0); };   /* 話の途中で攻められた：勢いはつかない */
    if (q.ph === 'march') {
      const halt = HALT.has(q.k);
      if (q.hit) { for (const f of men) f.noaim = false; setPh(q, 'free'); continue; }   /* 着く前に攻められた：作戦どころではない */
      for (const f of men) f.noaim = halt;
      let front = null, bd = 1e9; for (const f of men) { const d = Math.hypot(f.x - s.cx - 1, f.y - s.cy - 1); if (d < bd) { bd = d; front = f; } }
      if (q.t > 45) { charge(q, men, ev, 0); continue; }
      if (!atEdge(s, front, H)) continue;
      if (q.k === 'mark' || q.k === 'thief') { q.tgt = choose(s, front.x, front.y, q.k); if (q.tgt < 0) q.k = q.k === 'mark' ? 'parley' : 'bark'; }
      if (q.k === 'horn' && r.called === q.n) q.k = 'bark';   /* 合図はもう鳴った：遅れて着いた列は、そのまま攻めこむ */
      if (HALT.has(q.k)) { q.at = [front.x, front.y]; line(s, q, men, lead, H); setPh(q, 'gather'); continue; }
      setPh(q, 'free'); if (!speak) continue;
      if (q.k === 'thief') { tell(s, ev, lead, pick(L.thief), 2.4, { main: true, plan: 'thief', aim: nameAt(s, q.tgt) }); let n = 0; for (const f of men) if (HUMAN.has(f.type) && !f.boss && n < 2) { f.mark = q.tgt; f.thief = 1; n++; } if (n) ev.push({ t: 'mark', i: q.tgt }); }
      else tell(s, ev, lead, pick(L.bark[age(q.b)]), 2);
    } else if (q.ph === 'gather') {
      if (men.some((f) => !f.slot)) line(s, q, men, lead, H);   /* 遅れて着いた者の場所を足す */
      if (q.hit) { cut(); continue; }
      const come = men.filter((f) => Math.hypot(f.slot[0] - f.x, f.slot[1] - f.y) < 0.35).length;
      if ((come === men.length && !more) || (q.t > 4.5 && Math.hypot(lead.slot[0] - lead.x, lead.slot[1] - lead.y) < 0.6) || q.t > 9) { if (q.k === 'mark' && !s.b[q.tgt]) { q.tgt = choose(s, q.at[0], q.at[1], 'mark'); if (q.tgt < 0) q.k = 'parley'; } q.sc = script(s, q, lead); for (const c of q.sc) if (c.w === 'L') c.d = Math.max(c.d, foeLen(q.b, c.x) + 0.35);   /* 声が終わるまで、次の言葉へ進まない */
        cue(ev, q); q.i = -1; q.w = 0; setPh(q, 'talk'); }
    } else if (q.ph === 'talk') {
      if (q.hit || (q.k !== 'duel' && near(lead.x, lead.y, 1.3).length)) { cut(); continue; }
      q.w -= dt; if (q.w > 0) continue;
      const c = q.sc[++q.i];
      if (c) {
        q.w = c.d; q.say = c.w;
        if (c.w === 'H') { const h = s.units.find((u) => u.type === 'hero' && !u.down); if (h) ev.push({ t: 'talk', hero: true, uid: h.uid, sq: q.id, x: h.x, y: h.y, name: '航', icon: '🧑‍🔬', line: c.x, sec: c.d, v: c.v, main: true }); else q.w = 0.1; }
        else { tell(s, ev, lead, c.x, c.d + (c.n ? 0 : 0.2), { main: q.main || q.k !== 'howl', plan: c.p ? q.k : null, big: c.big, aim: c.aim }); if (c.howl) ev.push({ t: 'howl', x: lead.x, y: lead.y }); if (c.p && q.k === 'mark') ev.push({ t: 'mark', i: q.tgt }); }
        continue;
      }
      if (q.k === 'mark') { for (const f of men) if (s.b[q.tgt]) f.mark = q.tgt; charge(q, men, ev); }
      else if (q.k === 'horn') setPh(q, 'wait');
      else if (q.k === 'duel') setPh(q, 'duel');
      else if (q.k === 'howl') { men.forEach((f, k) => { const w = k ? around(s, f.x, f.y, (k % 2 ? 1 : -1) * (0.45 + 0.3 * (k >> 1)), H) : null; charge(q, [f], [], RUSH + (w ? 4 : 0)); if (w) f.go = w; }); }
      else if (q.k === 'pincer') {
        const half = men.filter((f) => f !== lead && f.type !== 'ram').filter((f, k) => k % 2 === 0), a = pick([1, -1]) * 0.95, w = around(s, ...q.at, a, H) || around(s, ...q.at, -a, H);
        if (!w || !half.length) { charge(q, men, ev); continue; }
        half.forEach((f, k) => { f.go = w.map(([x, y], j) => (j === w.length - 1 && H.open(x + (k % 3 - 1) * 0.4, y + (k > 2 ? 0.4 : 0)) ? [x + (k % 3 - 1) * 0.4, y + (k > 2 ? 0.4 : 0)] : [x, y])); f.rush = 15; f.side = 1; });
        setPh(q, 'flank');
      } else charge(q, men, ev);
    } else if (q.ph === 'wait') {   /* ほかの列がそろうまで、鬨の声を上げて待つ */
      if (q.hit) { cut(); continue; }
      const all = Object.values(r.sq).filter((o) => o.k === 'horn' && o.n === q.n);
      q.w = (q.w || 0) - dt; if (q.w <= 0) { q.w = 2.4; const m = pick(men.filter((f) => HUMAN.has(f.type)).concat(lead)); if (HUMAN.has(m.type)) tell(s, ev, m, pick(L.chant), 1.2); ev.push({ t: 'chant', x: q.at[0], y: q.at[1] }); }
      if (all.some((o) => o.ph === 'march' || o.ph === 'gather' || o.ph === 'talk') && q.t < 16) continue;
      r.called = q.n;
      ev.push({ t: 'horn' }); tell(s, ev, lead, pick(L.hornGo), 2.2, { main: true, big: true });
      for (const o of all) if (o.ph === 'wait') charge(o, alive(s, o), ev);
    } else if (q.ph === 'flank') {
      if (q.hit) { cut(); continue; }
      if (men.some((f) => f.go) && q.t < 14) continue;
      tell(s, ev, lead, pick(L.pincerGo), 2, { main: true, big: true }); ev.push({ t: 'horn' }); charge(q, men, ev);
    } else if (q.ph === 'duel') {
      const flock = () => { const m = men.find((f) => HUMAN.has(f.type)); if (m) tell(s, ev, m, L.duelEnd[0], 1.4, { main: true }); for (const f of men) { f.slot = null; f.hold = null; if (HUMAN.has(f.type) || f.type === 'wolf') { f.rout = true; f.rt = -1.2; } } setPh(q, 'free'); ev.push({ t: 'duelWon', x: q.at[0], y: q.at[1] }); log(s, '⚔️', `一騎打ちに勝った。${q.capt || '隊長'}の手下が逃げ出した`, 'good'); };
      if (lost) { flock(); continue; }
      if (q.hitMen) { tell(s, ev, lead, L.duelFoul[1], 2, { main: true, big: true }); charge(q, men, ev); continue; }
      const c = near(lead.x, lead.y, 2);
      if (c.length > 2) { tell(s, ev, lead, L.duelFoul[0], 2, { main: true, big: true }); charge(q, men, ev); continue; }
      if (c.length) { if (!q.on) { q.on = 1; tell(s, ev, lead, pick(L.duelGo), 1.8, { main: true, big: true }); ev.push({ t: 'duelGo', x: lead.x, y: lead.y }); } q.gone = 0; }
      else if (q.on) { q.gone = (q.gone || 0) + dt; if (q.gone > 2) { tell(s, ev, lead, pick(L.duelWin), 2, { main: true, big: true }); charge(q, men, ev); } }
      else if (q.t > 14) { tell(s, ev, lead, pick(L.duelNo), 2.2, { main: true, big: true }); charge(q, men, ev); }
    } else if (q.ph === 'back') {   /* 偽りの退却：引いて、追ってきたら囲む */
      if (men.some((f) => f.go) && q.t < 6) continue;
      const bait = men.some((f) => near(f.x, f.y, 3).length);
      tell(s, ev, lead, pick(bait ? L.feintOn : L.feintNo), 2, { main: true, big: bait, plan: 'feint' }); q.done = 1; charge(q, men, ev, bait ? 8 : 3);
    } else {
      /* ふつうに攻めている間の、ひと声 */
      if (q.k === 'feint' && !q.done && speak && q.fell && men.length >= 2 && men.some((f) => inTerr(s, Math.floor(f.x), Math.floor(f.y)))) {
        const g = s.camps.find((c) => c.gate === q.g); let n = 0;
        if (g) for (const f of men) { if (!HUMAN.has(f.type)) continue; const p = H.path(f.x, f.y, g.x + 0.5, g.y + 0.5), w = []; let len = 0, x = f.x, y = f.y; for (const e of p) { const d = Math.hypot(e[0] - x, e[1] - y); if (len + d > 5) { const k = (5 - len) / d; w.push([x + (e[0] - x) * k, y + (e[1] - y) * k]); break; } w.push(e); len += d; [x, y] = e; } if (w.length) { f.go = w; f.rush = 6; f.holder = null; n++; } }
        if (n) { tell(s, ev, lead, pick(L.feint), 1.8, { main: q.main }); setPh(q, 'back'); continue; }
        q.done = 1;
      }
      if (q.tgt != null && q.k === 'mark' && !s.b[q.tgt]) { q.tgt = null; for (const f of men) f.mark = null; if (speak) tell(s, ev, lead, pick(L.markOk), 1.8); }
      if (lead.boss && !lead.roar && lead.hp < lead.max * 0.5) { lead.roar = 1; tell(s, ev, lead, pick(L.rally), 2, { main: true, big: true }); ev.push({ t: 'roar', x: lead.x, y: lead.y }); for (const f of s.foes) if (!f.dead && Math.hypot(f.x - lead.x, f.y - lead.y) < 4) f.rush = 5; }
      if (q.size >= 4 && men.length === 1 && !more && !q.last) { q.last = 1; if (HUMAN.has(lead.type) && !lead.boss && !lead.bag && rnd() < 0.6) { tell(s, ev, lead, pick(L.flee), 1.8); lead.rout = true; lead.rt = 0; } }
    }
  }
}
/** 作戦で動いている敵を、この刻みぶん動かす。true ならふつうの行動はしない */
export function command(s, f, def, dt, H) {
  const q = planOf(s, f);
  if (f.go) {
    const sp = f.bag ? Math.min(def.sp, 1.05) : def.sp;
    if (f.go.length && H.walk(s, f, f.go[0][0], f.go[0][1], sp, dt)) f.go.shift();
    if (!f.go.length) { f.go = null; if (f.bag) { H.events.push({ t: 'gone', uid: f.uid }); log(s, '💰', `${FOES[f.type].name}に荷を持ち去られた`, 'bad'); f.bag = null; f.dead = true; } else f.slot = [f.x, f.y]; }
    return true;
  }
  if (!q || q.ph === 'march' || q.ph === 'free') return false;
  if (!f.slot) return q.ph === 'back';
  const lead = f.uid === q.lead, fight = q.ph === 'duel' && lead;
  if (fight) {   /* 一騎打ちの隊長：寄ってきた相手だけと戦う */
    let u = null, bd = Math.max(1.1, Math.min(def.r, 1.6)); for (const o of s.units) { if (o.down || o.dead) continue; const d = Math.hypot(o.x - f.x, o.y - f.y); if (d < bd) { bd = d; u = o; } }
    if (u) { H.duel(f, def, u); return true; }
  }
  const d = Math.hypot(f.slot[0] - f.x, f.slot[1] - f.y);
  if (d > 2.4 && !def.fly && q.ph !== 'flank') { f.noaim = true; return false; }   /* まだ遠い：道なりに追いつく */
  if (d > 0.06 && !(f.stuck > 2)) { const x = f.x, y = f.y; H.walk(s, f, f.slot[0], f.slot[1], def.sp, dt); f.stuck = Math.hypot(f.x - x, f.y - y) < 0.01 ? (f.stuck || 0) + dt : 0; return true; }
  f.act = 'idle'; f.a = Math.atan2(s.cx + 1 - f.x, s.cy + 1 - f.y);
  const man = HUMAN.has(f.type);
  if (man && lead && q.ph === 'talk' && q.say === 'L') { f.act = 'attack'; f.drill = 1; }              /* しゃべっている頭：得物を振り上げる */
  else if (man && (q.ph === 'wait' || (q.ph === 'duel' && q.on))) { f.hop = 1; if (f.uid % 3 === 0) { f.act = 'attack'; f.drill = 1; } }   /* 鬨の声・やんや */
  return true;
}
/** 略奪：建物に取りついて、しばらくすると資源をつかんで逃げる */
export function snatch(s, f, i, dt, H) {
  f.grab = (f.grab || 0) + dt; if (f.grab < 2.2) return;
  const c = B[s.b[i].id].cat, ks = c === 'food' ? ['food'] : c === 'economy' ? ['gold', 'food'] : c === 'material' ? ['wood', 'stone'] : ['food', 'wood', 'stone', 'gold'];
  const k = ks.reduce((a, b) => ((s.res[b] || 0) > (s.res[a] || 0) ? b : a)), n = Math.round((s.res[k] || 0) * 0.08);
  f.thief = 0; f.mark = null; f.grab = 0; if (n < 1) return;
  s.res[k] -= n; f.bag = { k, n }; f.rush = 0;
  const g = s.camps.find((o) => o.gate === f.gate) || s.camps[0], p = g ? H.path(f.x, f.y, g.x + 0.5, g.y + 0.5) : [];
  f.go = p.length ? p : [[f.x, f.y]];
  const q = planOf(s, f), told = q && q.stole; if (q) q.stole = 1;
  if (!told) tell(s, H.events, f, pick(L.thiefOk), 2, { main: true, plan: 'thief' });
  H.events.push({ t: 'steal', x: f.x, y: f.y, uid: f.uid, k, n });
}
