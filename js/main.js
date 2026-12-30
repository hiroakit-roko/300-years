// UIとゲームループ
import { Group } from 'three';
import * as S from './sim.js';
import { RES, RES_KEYS, ERAS, eraTitle, CATS, TERRAIN as T, BUILDINGS as B, TECHS, GAINS, LANES, PERKS, GOVS, RARITY, LEADERS, DIFFS, TERRAIN_ICON, FEAT, SHIP, LIFE, STORY, UNITS, FOES, ROLE, TIPS, UNIT_CAP, SEASONS, ERA_PTS, GATE, FOE_KIND, FORT, CENTER_GUN, MATCHUP, MATCH_COLS, WILD, VEIN, IRON, BOOST_NAME } from './data.js';
import { network, roads, isRoad } from './roads.js';
import * as Bt from './battle.js';
import * as Fog from './fog.js';
import { LANDS, WONDERS, landOf } from './lands.js';
import { Cinema } from './cinema.js';
import { loadHumans } from './human.js';
import { Prep } from './prep.js';
import { introFilm, eraFilm, inventFilm, winFilm, timeFilm, loseFilm, titleFilm, titleReady, trimRiver } from './films.js';
import { prepareLab, patient } from './sets.js';
import * as Dz from './disaster.js';
/* 置くときの印：🌊 洪水で浸かる／🏜️ 干ばつで枯れる／🤒 井戸がなく病がうつる／🛣️ 道の効き目／📉 恐慌で止まる（道で遠い）／♨️ 火のそばで吹雪でも凍らない */
/* 街ができた・育った瞬間：敷石の色の粉と印、煉瓦と小銭の音 */
const distSeen = new WeakMap();
/* 水路に水が来た瞬間：水音（流れ込む様子は盤面側で順に見せる） */
let fxTick = -1;
const wetSeen = new WeakMap();
const wireSeen = new WeakMap();
const wetSet = new WeakMap();
function canalFx() {
  let n = 0, fresh = -1; const old = wetSet.get(s) || new Set(), now = new Set();
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && b.wet) { n++; now.add(i); if (!old.has(i) && (fresh < 0 || b.wet > s.b[fresh].wet)) fresh = i; } }   /* 新しく水の届いた先（いちばん下流） */
  wetSet.set(s, now);
  const was = wetSeen.get(s); wetSeen.set(s, n);
  if (was != null && n > was) { sfx.play('splash', { vol: 0.6, rev: 0.3, gap: 1 }); tell('canal'); const i = fresh; if (i >= 0) view.direct({ x: (i % s.w) + 0.5, z: ((i / s.w) | 0) + 0.5 }, 6.5, 7, 2); }
  /* 停電・復電：電気が届かなくなった／届いた建物に火花と音 */
  { let cut = wireSeen.get(s); const first = !cut; if (!cut) wireSeen.set(s, cut = new Set());
    const off = [], on = [];
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i], nw = !!(b && b.nowire); if (nw && !cut.has(i)) { cut.add(i); off.push(i); } else if (!nw && cut.has(i)) { cut.delete(i); if (b && B[b.id].power < 0) on.push(i); } }
    if (!first && off.length) { sfx.play('power_off', { vol: 0.9, rev: 0.2, gap: 2 }); tell('nowire'); view.direct({ x: (off[0] % s.w) + 0.5, z: ((off[0] / s.w) | 0) + 0.5 }, 7, 6, 2); for (const i of off.slice(0, 6)) view.burst(i % s.w, (i / s.w) | 0, 8, '#8a8f98'); }
    else if (!first && on.length) { sfx.play('power_on', { vol: 0.9, rev: 0.2, gap: 2 }); for (const i of on.slice(0, 6)) { view.burst(i % s.w, (i / s.w) | 0, 12, '#ffe680'); view.popIcon(i, '⚡'); } } }
}
function districtFx() {
  let seen = distSeen.get(s); const first = !seen; if (!seen) distSeen.set(s, seen = new Map());
  const fresh = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && b.dist) { if ((seen.get(i) || 0) < b.dist.add) fresh.push(i); seen.set(i, b.dist.add); } else if (seen.has(i)) seen.delete(i); }
  if (first || !fresh.length) return;
  sfx.play('district', { vol: 0.9, rev: 0.25, gap: 1.5 }); tell('district');
  view.direct({ x: (fresh[0] % s.w) + 0.5, z: ((fresh[0] / s.w) | 0) + 0.5 }, 6, 7, 2);   /* 眺めるモード：できた街を映す */
  /* 街びらき：街に面した道に、しばらく提灯がともる（祭りの提灯が出ているあいだは出さない） */
  if (!view.lant) { const isRd = (x, y) => isRoad(s, y * s.w + x), rd = new Map();
    for (const i of fresh) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i % s.w) + dx, y = ((i / s.w) | 0) + dy; if (x >= 0 && y >= 0 && x < s.w && y < s.h && isRd(x, y)) rd.set(x + ',' + y, [x, y]); }
    if (rd.size) view.lanterns([...rd.values()], 25); }
  fresh.slice(0, 8).forEach((i, n) => setTimeout(() => { if (!s || !s.b[i] || !s.b[i].dist) return; const k = S.DISTRICT[s.b[i].dist.k]; view.burst(i % s.w, (i / s.w) | 0, 12, k.color); view.popIcon(i, k.icon); }, n * 130));
}
const DIS_TIP = { panic: '集落から道で遠い（10マスより先・道なし）商いの建物が、ほとんど稼げなくなる。市場や貯蔵庫の中継は効かない。', tornado: '領土を横切り、通り道の建物を壊す。森は風よけになり、木をなぎ倒すたびに弱まる。', quake: '震源に近い建物ほど大きく傷む。', flood: '水辺から2マスまでが水に浸かり、建物が止まって傷む。橋・漁場・港は平気。', meteor: '落ちたマスの建物は消え、まわりは傷んで燃える。', plague: '家から隣の家へうつる。井戸や病院のそばにはうつらない。航がそばにいると早く治る。', drought: '水辺から離れた畑と採集場の産出が落ちる。', blizzard: '雪雲の下の建物は産出が落ち、兵は傷む。' };
import { View } from './render.js';
import { Talk } from './talk.js';
import { SKILL, taught } from './skills.js';
import { PLAYS, planOf } from './tactics.js';
import * as Site from './site.js';
import { owing } from './spare.js';
import { reveal } from './reveal.js';
import { music } from './music.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';
import { TECH_LORE } from './lore.js';
import { applyRealism } from './realism.js';

const $ = (q) => document.querySelector(q);
const SAVE = 'y300.save.v3', META = 'civchron.meta';
const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 容量不足などは無視 */ } };

const meta = Object.assign({ lp: 0, unlocked: ['chief'], best: 0, runs: 0, wins: 0, leader: 'chief', diff: 1, sound: true, tut: true }, readJSON(META) || {});
const view = new View($('#view'));
const cin = new Cinema(view), prep = new Prep(view, cin); view.prep = prep;   /* 映画（導入・時代の変わり目・発明・結末・タイトルの空撮） */
/* 名所が建った：粉と音 */
/* 荷を下ろしたとき：カメラの近くなら、その荷の音（間をあける） */
let haulAt = 0;
{ const puff = view.haul.onDrop; view.haul.onDrop = (x, z, kind) => { puff?.(x, z); const now = performance.now(); if (now < haulAt) return; const t = view.controls.target, d = Math.hypot(t.x - view.ox - x, t.z - view.oz - z), zoom = view.camera.position.distanceTo(t), near = Math.max(0, 1 - d / 8) * Math.max(0, Math.min(1, (22 - zoom) / 13)); if (near < 0.1) return; haulAt = now + 900 + Math.random() * 900; sfx.haul(kind, near, Math.max(-0.7, Math.min(0.7, (x - (t.x - view.ox)) / 6))); }; }
/* 家に帰り着いた人：カメラの近くなら戸の音（続けて鳴りすぎないよう間をあける） */
let doorAt = 0;
view.ambient.onHome = (x, z) => { const now = performance.now(); if (now < doorAt || !s || s.era < 1) return;   /* テントの時代に戸はない */ const t = view.controls.target, d = Math.hypot(t.x - view.ox - x, t.z - view.oz - z), zoom = view.camera.position.distanceTo(t), near = Math.max(0, 1 - d / 9) * Math.max(0, Math.min(1, (24 - zoom) / 14)); if (near < 0.1) return; doorAt = now + 700 + Math.random() * 900; sfx.door(near, Math.max(-0.7, Math.min(0.7, (x - (t.x - view.ox)) / 6))); };
/* 発射台に花や灯りがひとつ置かれた：近くで見ていれば、そっと置く音 */
view.stage.onOffer = (x, z, n) => { const t = view.controls.target, d = Math.hypot(t.x - view.ox - x, t.z - view.oz - z), zoom = view.camera.position.distanceTo(t), near = Math.max(0, 1 - d / 8) * Math.max(0, Math.min(1, (24 - zoom) / 14)); if (near > 0.1) sfx.offer?.(near, n); };
view.stage.onElder = () => { sfx.memory?.(); view.war.waveBack = view.war.t + 3.4; };   /* 長老の品を受け取る */
view.stage.onRibbon = () => { sfx.memory?.(); view.war.waveBack = view.war.t + 3.4; };   /* 赤いリボンの子が手を振ったとき：思い出の音をひとつ */
view.onLandmark = (w) => { view.burst(Math.floor(w.x), Math.floor(w.y), 14, S.DISTRICT[w.k].color); sfx.play('build_done', { vol: 0.7, rev: 0.25, gap: 1 }); tell('landmark'); };
view.onFirework = () => sfx.firework();
view.onThunder = (far) => { sfx.thunder?.(far); if (s && !s.over && speed > 0 && far < 0.3 && Math.random() < 0.3) { const hit = Bt.strike(s); if (hit >= 0) { view.bolt((hit % s.w) + 0.5, ((hit / s.w) | 0) + 0.5); view.shake(0.4); } } };
view.onRainbow = () => { if (s && !s.over) { sfx.rainbow?.(); tell('rainbow'); } };
let s = null, speed = 1, tool = null, sel = null, cat = 'house', acc = 0, lastSeq = 0, hoverCard = null, ending = false;
const keys = new Set();

// ---------- 小物 ----------
const fmt = (n) => {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k';
  return String(n);
};
const fmtRate = (r) => (Math.abs(r) >= 10 ? Math.round(r) : Math.round(r * 10) / 10);
const cache = new WeakMap();
function setHTML(el, html) {
  if (cache.get(el) === html) return;
  cache.set(el, html);
  el.innerHTML = html;
}
const costHTML = (cost) => Object.keys(cost).map((k) => `<span class="c${s && s.res[k] < cost[k] ? ' lack' : ''}">${RES[k].icon}<em>${RES[k].name}</em>${fmt(cost[k])}</span>`).join('');
const workHTML = (n) => (n > 0 ? `<span class="c${s && s.st.free < n ? ' lack' : ''}">👷<em>働き手</em>${n}</span>` : '');
/** 上の札：絵の横に、名前（小さく）と数字を2段で */
const capHTML = (name, body) => `<span class="cl"><em>${name}</em><span>${body}</span></span>`;
const TERRAIN_NAME = ['草地', '森', '水辺', '山'];
/** 災厄の判定に使う値の名前 */
const STAT_NAME = { '🍖': '食料', '🛡️': '防御', '😊': '幸福', '💰': '金', '🏥': '病院', '☁️': '汚染', '⚰️': '病死した人', '🏚️': '壊れた建物', '👹': '敵' };
const escA = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** チップの並び。"🏠+8|8 人が住める" のように | の後ろへ説明を書くと、カーソルを合わせたときに出る */
const chipsHTML = (arr, cls = '') => arr.map((c) => { const [a, t] = String(c).split('|'); return `<span class="k ${cls}"${t ? ` data-tip="x:${escA(t)}"` : ''}>${a}</span>`; }).join('');
/** チップを 1 行ずつ、説明つきで並べる（カーソルを合わせられない場所用） */
const chipLines = (arr) => arr.map((c) => { const [a, t] = String(c).split('|'); return `<div class="kl"><span class="k">${a}</span>${t ? `<span>${t}</span>` : ''}</div>`; }).join('');
/** 効果 fx を「チップ|言葉」の並びにする */
/** 相性の札：得意な敵（◎）と、攻撃できない敵（✕）。col は塔の id・'gun'・兵の役割 */
const matchChips = (col) => { const i = MATCH_COLS.indexOf(col); if (i < 0) return []; const g = [], x = []; for (const k in MATCHUP) { if (MATCHUP[k][i] === 3) g.push(k); else if (MATCHUP[k][i] === 0) x.push(k); } const nm = (a) => a.map((k) => FOE_KIND[k].name).join('・'); const out = []; if (g.length) out.push(`◎ 得意：${nm(g)}|得意な敵：${nm(g)}`); if (x.length) out.push(`✕ 撃てない：${nm(x)}|攻撃できない敵：${nm(x)}`); return out; };
/** 敵の種別 k に得意な守りの名前 */
const goodVs = (k) => MATCH_COLS.filter((c, i) => MATCHUP[k][i] === 3).map((c) => (c === 'gun' ? '集落の射撃' : B[c] ? B[c].name : ROLE[c].name + 'の兵')).join('・');
const fxK = (f) => { const c = S.fxChips(f), w = fxWords(f); return c.map((x, i) => (w[i] ? `${x}|${w[i]}` : x)); };

function defChips(def) {
  const out = [], pc = (v) => `${Math.round(v * 100)}%`, home = def.housing && !def.fixed;
  if (def.housing) out.push(`🏠 ${def.housing}人住める|${def.housing} 人が住める（人口の上限が増える）`);
  if (home) out.push(`🏘️ 家 ${S.homeCount(s)}/${S.homeCap(s)}|建っている家の数 / この時代の上限。時代が進むと上限が増える。人口を増やすには「改築」で質を上げる`);
  if (s.st?.counts) for (const cp of S.capsOf(s, def.id)) out.push(`${cp.name}の数 ${cp.n}/${cp.cap}|${cp.name}：建っている数 / この時代の上限（建設中を含む）。時代が進むと上限が増える`);
  if (def.workers) out.push(`👷 働き手 ${def.workers}人|働き手が ${def.workers} 人要る。足りないと効率が落ちる`);
  for (const r in def.prod || {}) out.push(`${RES[r].icon} ${RES[r].name} +${def.prod[r]}|${RES[r].name}を生む（もとの量。置き場所の効率が掛かる）`);
  for (const r in def.cons || {}) out.push(`${RES[r].icon} ${RES[r].name}を使う ${def.cons[r]}|働くのに${RES[r].name}を使う。切れると止まる`);
  if (def.happy) out.push(`😊 幸福 +${def.happy}|幸福が上がる。近くに家が多いほどよく効く`);
  if (def.defense) out.push(`🛡️ 防御 +${def.defense}|防御が上がる（塔や壁の強さに効く）`);
  if (def.power) out.push(`⚡ ${def.power > 0 ? `発電 +${def.power}` : `電力を使う ${-def.power}`}|${def.power > 0 ? '電力を生む。範囲内の建物に届く' : '電力を使う。届かないと働かない'}`);
  if (def.pollution) out.push(`☁️ 汚染 ${def.pollution > 0 ? '+' : ''}${def.pollution}|${def.pollution > 0 ? '汚染を出す。風下の家や畑の効率と幸福が下がる' : '汚染を減らす'}`);
  if (def.store) out.push(`📦 ためる上限 +${fmt(def.store)}|資源をためておける上限が増える`);
  if (def.gun) { const g = Bt.gunOf(s, def.id); out.push(`🎯 射程 ${g.r}|自動で撃つ射程（マス）。飛ぶ敵は撃てない`, `💥 威力 毎秒${Math.round(g.dmg / g.cd)}|近づいた地上の敵に、自分で与える傷（1 秒あたり）${def.id === 'center' ? '。時代が進むと強くなる' : ''}`); if (!def.gar) out.push(...matchChips('gun')); }
  if (def.tw) out.push(`🎯 射程 ${def.tw.r}|射程（マス）。山のとなりで伸び、森で縮む`, `💥 威力 毎秒${Math.round(def.tw.dmg / def.tw.cd)}|敵に与える傷（1 秒あたり）`, ...matchChips(def.id));
  if (def.gar) out.push(`${UNITS[def.gar].icon} ${UNITS[def.gar].name}が1体つく|この小屋から出る兵。倒れても時間がたつと戻る`);
  if (def.gar && def.role) out.push(`${ROLE[def.role].icon} 役目：${ROLE[def.role].name}|${ROLE[def.role].tip}`, ...matchChips(def.role));
  if (def.gar) out.push(`❤️ 兵の体力 ${UNITS[def.gar].hp}|兵の体力`, `⚔️ 兵の攻撃 ${UNITS[def.gar].dmg}${UNITS[def.gar].r > 1 ? `・射程 ${UNITS[def.gar].r}` : ''}|兵が 1 回に与える傷${UNITS[def.gar].r > 1 ? 'と射程（マス）' : ''}`);
  if (def.hp && !def.bridge) out.push(`🧱 耐久 ${fmt(def.hp)}|耐久。敵に攻められて 0 になると壊れる`);
  for (const r in def.keep || {}) out.push(`${RES[r].icon} 維持費 ${RES[r].name}${def.keep[r]}|維持費。建っているあいだ${RES[r].name}が減り続ける`);
  if (def.need != null) out.push(`📍 ${TERRAIN_NAME[def.need]}のとなりだけ|この地形のとなりにしか置けない`);
  if (def.adj) {
    const a = def.adj, nm = a.t != null ? TERRAIN_NAME[a.t] : a.b ? B[a.b].name : CATS[a.cat].name + 'の建物';
    out.push(`となりの${nm} 1つで +${pc(a.per)}|となり（まわり 8 マス）の${nm} 1 つごとに効率 +${pc(a.per)}`);
  }
  if (def.id === 'farm' || def.id === 'gatherer') out.push('🌼 肥えた土地で +20%|肥えた土地（花畑）の上に置くと産出 +20%。肥えた土地は、はじめの領土の外にある');
  { const v = Object.values(VEIN).filter((q) => q.for.includes(def.id)); if (v.length) out.push(`⛰️ ${v.length > 2 ? '鉱脈' : v.map((q) => q.name).join('・')}のとなりで +20%|${v.map((q) => q.name).join('・')}のとなりに置くと +20%（重ならない）。鉱脈は、はじめの領土の外にある${def.id === 'quarry' ? '。鉄の山なら鉄もとれ、金の山なら金も掘る' : ''}`); }
  { const K = def.gar && SKILL[def.gar]; if (K) out.push(`${K.icon} 技：${K.name}${K.ore ? `（${VEIN[K.ore].name}${s.st.mine?.[K.ore] ? 'あり' : 'が要る'}）` : ''}|覚えられる技：${K.tip}。${K.ore ? `${VEIN[K.ore].name}のとなりで石切り場を動かしているあいだに、小屋の画面で覚える` : '建てたあと、小屋の画面で覚える'}`); }
  if (IRON.need.includes(def.id)) { const arm = IRON.arms.includes(def.gar); out.push(S.ironDear(s, def.id) ? '🔩 鉄がなく資材1.5倍|鉄がないので資材が 1.5 倍かかる。鉄の山のとなりに石切り場を置くと元の値段になる' : s.st?.iron > 0 ? `🔩 鉄あり${arm ? '：攻撃 +20%' : ''}|鉄がとれている。資材は元の値段${arm ? 'で、この兵の攻撃は +20%' : ''}` : '🔩 鉄は鉄道で届く|鉄道で鉄を運べるので、資材は元の値段'); }
  out.push(...fxK(def.fx));
  if (!def.bridge && !def.site && def.cost) out.push(`⏳ 建設 ${S.buildTime(s, def.id)}秒|建てるのにかかる秒数（職人が歩く時間は別）`);
  if (def.shelter) out.push(`⛑️ 避難所 ${def.shelter}人|避難所。災害のとき、まわりの家の住民を守る`);
  if (def.lodge) out.push(`🛠️ 職人の組 +${def.lodge}|職人の組が増える。同時に建てられる数が増える`);
  if (def.gar) out.push('🔥 焚き火のそばで早く戻る|焚き火のそばに置くと、倒れた兵が半分の時間で戻る');
  if (def.levee) out.push('🌊 となりの洪水を止める|堤防：となりの水辺があふれるのを止める');
  else if (!def.bridge && !def.wall && !def.canal && def.need !== T.WATER && !def.water) out.push('🌊 青い枠は洪水に注意|水辺から 2 マス以内（青い枠のマス）に置くと、洪水で水につかる');   /* 実際に浸かるものと同じ条件 */
  if (def.id === 'farm' || def.id === 'gatherer') out.push('🏜️ 水から遠いと干ばつ|水辺や水路から遠いと、干ばつのとき枯れる');
  if (S.SUPPLY.to[def.id]) { const n = S.SUPPLY.to[def.id].slice(0, 3).map((k) => B[k].name).join('・'); out.push(`${n}のとなりで +${pc(S.SUPPLY.per)}|仕入れ先（${n}）のとなりに置くと、1 軒ごとに産出 +${pc(S.SUPPLY.per)}（${S.SUPPLY.max} 軒まで）`); }
  if (S.wantsCalm(def)) out.push(`🌿 静かな場所で +${pc(S.CALM.bonus)}|まわり 8 マスに市場や工場がなければ効き目 +${pc(S.CALM.bonus)}。となりにあると付かない`);
  if (S.districtKey(def) === 'gold') out.push(`🌉 橋のとなりで +${pc(S.BRIDGEHEAD)}|橋のとなりに置くと産出 +${pc(S.BRIDGEHEAD)}`);
  if (S.SHADE.low[def.id]) out.push(`🌥️ 日陰だと −${pc(S.SHADE.cut)}|背の高い建物のすぐ北に置くと、日陰で効率 −${pc(S.SHADE.cut)}`); else if (S.SHADE.tall[def.id]) out.push('🌥️ 北側に影を落とす|背が高い。北側の畑や家に影を落とし、近くの家の眺めをふさぐ');
  if (home) out.push(`👁️ 眺めがよいと +${pc(S.VIEW.home)}|水辺か山までまっすぐ見通せる場所に置くと、住める人数 +${pc(S.VIEW.home)}`);
  { const sk = S.streetKind(def); if (sk) out.push(`🛣️ 道ばたで +${pc(S.STREET[sk])}|道ばた（道のとなり）に置くと、人通りで +${pc(S.STREET[sk])}`); }
  if (home) out.push('💧 井戸のそばは疫病なし|井戸のそばに置くと、疫病がうつらない');
  if (def.pollution > 0) out.push('💨 風下の家と畑に害|煙が風下へ流れ、そこの家と畑の効率を下げる');
  if (def.power < 0) out.push('⚡ 発電所から6マス以内|電気が要る。発電所から 6 マス以内か、発電所につながった道のそばに届く');
  if (def.power > 0) out.push('⚡ 6マス以内と道へ送電|電気を 6 マス以内へ届ける。集落か道のそばに建てると、道のそばの建物すべてにも届く');
  { const dk = S.districtKey(def); if (dk) out.push(`${S.DISTRICT[dk].icon} 3軒並べると +10%|同じ種類の建物を 3 軒となり合わせると街区（${S.DISTRICT[dk].name}）になり、効率 +10%（5 軒で +20%）`); }
  if (def.canal) out.push('🌾 畑を干ばつから守る|水辺からつなぐと水が流れ、畑を干ばつから守る', '🏠 となりの家 +15%|水の流れる水路のとなりの家は、住める人数 +15%', '🏭 となりの工場 +15%|工房や工場はとなりの水路で産出 +15%。ただし下流の水が濁り、役に立たなくなる');
  if (def.happy > 0 && !def.fixed && def.cat !== 'wonder') out.push('🏠 家の多い所でよく効く|2 マス以内の家が多いほど、幸福の効き目が上がる');
  if (S.CROWD.ids.includes(def.id)) out.push('同じ建物が近いと −20%|同じ建物を 2 マス以内に並べると、獲物を分け合って、1 軒ごとに効率 −20%');
  if (def.tw) out.push('🧱 壁や橋のとなりで射程増|壁・門・橋のとなりに置くと射程が伸びる', '🗼 射程が重なると敵が遅くなる|2 つの塔の射程を重ねると、同じ敵を続けて撃ったときに敵の足が遅くなる（十字砲火）');
  if (def.gar && Bt.roleOf(def.gar) === 'ranged') out.push('🧱 壁や山のそばで射程 +1|壁や山のとなりでは、物陰や高台から遠くまで撃てる');
  return out;
}

// ---------- HUD ----------
/** 食料があと何秒もつか（減っていなければ Infinity）。増減は数秒ならして見る */
let foodRate = 0, foodAt = -1, foodSnd = 0, foodOn = false;
function foodLeft() {
  if (s.tick !== foodAt) { foodRate = foodAt < 0 || Math.abs(s.tick - foodAt) > 8 ? s.rate.food || 0 : foodRate + ((s.rate.food || 0) - foodRate) * 0.3; foodAt = s.tick; }
  return foodRate >= -0.05 ? Infinity : s.res.food / -foodRate;
}
const HUNGER = '人口の約1%（1人以上）が、3秒に1回ほど去っていく。人も増えず、幸福は30下がって産出も落ちる。人がいなくなると、そこで終わり。';
/** 食料が尽きそう・尽きたときの札：あと何秒か、尽きると何が起こるか、どうすればいいか */
function renderFood() {
  const el = $('#food'), left = s.over ? Infinity : foodLeft(); foodOn = s.starving || left < (foodOn ? 60 : 40);
  if (!foodOn || s.tick < 5) { el.hidden = true; return; }
  if (el.hidden || (s.starving && !el.classList.contains('out'))) { const now = performance.now(); if (now > foodSnd && speed > 0) { foodSnd = now + 20000; sfx.play('warn', { vol: 0.7 }); } }
  el.hidden = false; el.className = s.starving ? 'out' : '';
  const mk = Object.keys(B).filter((id) => B[id].cat === 'food' && S.unlocked(s, id)).slice(-3).map((id) => `${B[id].icon}${B[id].name}`).join('・');
  setHTML(el, `<span class="ic">🍖</span><span class="tx"><span class="h">${s.starving ? `<b>食料が尽きた！</b>${s.starved ? `<em>${s.starved}人が去った</em>` : ''}` : `<b>食料があと ${Math.max(1, Math.ceil(left))}秒で尽きる</b>`}<small>毎秒 ${fmtRate(foodRate)}</small></span><span class="w"><i>${s.starving ? 'いま' : '尽きると'}</i>${HUNGER}</span><span class="c"><i>対策</i>${mk} を建てる（押すと開く）</span></span>`);
}
function renderTop() {
  const e = ERAS[s.era];
  document.documentElement.style.setProperty('--era', e.color);
  // 次の時代の自己最速まであと何年か（過ぎたら赤い▼）。寿命の帯にも印を出す
  const nb = s.era < ERAS.length - 1 ? meta.eraAt?.[s.era + 1] : null, lead = nb == null ? 0 : nb - Math.floor(S.age(s));
  const pace = nb == null ? '' : `<small class="pace ${lead < 0 ? 'dn' : lead <= 5 ? 'soon' : ''}">${ERAS[s.era + 1].icon}${lead >= 0 ? `⏱${lead}` : `▼${-lead}`}</small>`;
  const ghost = nb == null ? '' : `<b class="ghost" style="left:${Math.max(0, 100 - (nb / LIFE.years) * 100)}%"></b>`;
  setHTML($('#eraChip'), `<span class="ic">${e.icon}</span><b>${e.name}</b><small data-tip="season">${SEASONS[S.season(s)].icon}${SEASONS[S.season(s)].name}</small><span class="yl${S.yearsLeft(s) <= 50 ? ' low' : S.yearsLeft(s) <= 120 ? ' mid' : ''}">寿命 あと<b>${S.yearsLeft(s)}</b>年</span>${pace}<i class="life"><i style="width:${Math.max(0, 100 - (S.age(s) / LIFE.years) * 100)}%"></i>${ghost}</i>`);
  let h = '';
  for (const k of RES_KEYS) {
    if (k === 'gold' && s.era < 1 && s.res[k] < 1) continue;
    const r = s.rate[k];
    const cap = k === 'know' ? 0 : s.st.store, near = cap && s.res[k] >= cap * 0.8;
    h += `<span class="chip${s.res[k] < 1 && r <= 0 ? ' zero' : ''}${cap && s.res[k] >= cap - 0.5 ? ' full' : ''}" data-tip="res:${k}">${RES[k].icon}${capHTML(RES[k].name, `<b>${fmt(s.res[k])}</b>${near ? `<small>/${fmt(cap)}</small>` : ''}${Math.abs(r) >= 0.05 ? `<i class="${r > 0 ? 'up' : 'down'}">${r > 0 ? '+' : ''}${fmtRate(r)}</i>` : ''}`)}</span>`;
  }
  setHTML($('#res'), h);
  const st = s.st, face = st.happy >= 65 ? '😊' : st.happy >= 40 ? '😐' : '😠';
  h = `<span class="chip${s.pop >= st.housing ? ' warn' : ''}" data-tip="pop">👥${capHTML('人口', `<b>${fmt(s.pop)}</b><small>/${fmt(st.housing)}</small>`)}</span>`;
  h += `<span class="chip${st.free <= 0 ? ' warn' : ' idle'}" data-tip="work">👷${capHTML('空いた働き手', `<b>${fmt(Math.max(0, st.free))}</b><small>/${fmt(s.pop)}</small>`)}</span>`;
  h += `<span class="chip${st.happy < 40 ? ' warn' : ''}" data-tip="happy">${face}${capHTML('幸福', `<b>${st.happy}</b>`)}</span>`;
  h += `<span class="chip" data-tip="defense">🛡️${capHTML('防御', `<b>${st.defense}</b>`)}</span>`;
  if (st.powerS || st.powerD) h += `<span class="chip${st.pr < 0.99 ? ' warn' : ''}" data-tip="power">⚡${capHTML('電力', `<b>${st.powerS}</b><small>/${st.powerD}</small>`)}</span>`;

  if (st.poll > 0) h += `<span class="chip" data-tip="poll">☁️${capHTML('汚染', `<b>${Math.round(st.poll)}</b>`)}</span>`;
  if (s.starving) h += '<span class="chip warn" data-tip="res:food">🍖 食料切れ</span>';
  for (const m of s.mods) h += `<span class="chip mod">${m.icon || '⏱'}${capHTML(m.k === 'happy' ? `幸福 ${m.add > 0 ? '+' : '−'}${Math.abs(m.add)}` : `${RES[m.k]?.name || '産出'} ×${m.m}`, m.src ? '石板のそば' : `あと${m.until - s.tick}秒`)}</span>`;
  setHTML($('#stats'), h);
  renderFood();
}

// ---------- 侵攻・兵 ----------
let selU = [];
let selE = null;   /* 選んだ敵 { foe: uid } か敵の拠点 { camp: uid } */
/** 波の列を言葉つきで：「🐺狼×2」 */
const colWords = (list, max = 99) => { const n = {}; for (const e of list) { const k = e.boss ? '👑隊長' : FOES[e.id].icon + FOES[e.id].name; n[k] = (n[k] || 0) + 1; } const l = Object.entries(n), rest = l.slice(max).reduce((a, [, c]) => a + c, 0); return l.slice(0, max).map(([w, c]) => w + (c > 1 ? '×' + c : '')).join(' ') + (rest ? ` ほか${rest}体` : ''); };
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return t >= 6000 ? '—' : `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`; };
function renderRaid() {
  const r = Bt.raidInfo(s), el = $('#raid');
  el.hidden = !r;
  if (!r) return;
  el.classList.toggle('live', r.live); el.classList.toggle('soon', r.warn && !r.live);
  el.dataset.tip = 'raid';
  /* どの方角から来るかは出さない（予告で分かると、先にその砦を壊しに行くのが強すぎる）。出すのは、いつ・何が・何体 */
  const all = Object.values(r.cols).flat(), kinds = new Set(all.map((e) => (e.boss ? 'B' : e.id)));
  /* 隅の小さな札：いつ・何が来るかだけ。くわしい説明はカーソルを合わせると出る */
  setHTML(el, s.foes.length
    ? `<span class="ic">⚔️</span><b>敵 ${s.foes.length}体</b><span class="left">次 ${mmss(r.left)}</span>`
    : `<span class="ic">⚔️</span><b>第${r.n}波</b><span class="left">${mmss(r.left)}</span><span class="wg">${colWords(all, innerWidth < 721 ? 1 : 5)}</span>`);
}
let burnArm = null;   /* 寿命で払う確認中の技術 */
/** 残りの年が減ったことを、上の帯で見せる */
let sandLeft = 0, sandAt = 0, sandSnd = 0;   /* 寿命を払ったあと、主人公から昇る粒の残り数 */
function flashLife(y) { const el = $('#eraChip'); el.classList.remove('burnt'); void el.offsetWidth; el.classList.add('burnt'); el.dataset.burn = `-${y}年`; setTimeout(() => el.classList.remove('burnt'), 2600); }
function renderArmy() {
  const hero = s.units.find((u) => u.type === 'hero'), n = Bt.army(s).length;
  setHTML($('#army'), `<button class="ub${selU.includes(hero.uid) ? ' on' : ''}${hero.down ? ' down' : ''}" data-unit="hero" data-tip="hero">🧑‍🔬<small>航</small><i style="width:${Math.round((hero.hp / Bt.unitMaxHp(s, hero)) * 100)}%"></i></button>`
    + (n || garN() ? `<button class="ub${n && Bt.army(s).every((u) => selU.includes(u.uid)) ? ' on' : ''}" data-unit="army" data-tip="army">⚔️<small>兵 ${n}/${garN()}</small></button>` : ''));
  const el = $('#unit'), list = s.units.filter((u) => selU.includes(u.uid));
  selU = list.map((u) => u.uid);
  view.selUnits = selU;
  view.war.selFoe = selE;
  /* 敵や敵の拠点を選んだとき：その相手の情報を同じ帯に出す */
  if (!list.length && selE && selE.wild != null) {
    const o = (s.wild || []).find((q) => q.uid === selE.wild && !q.dead), d = o && WILD[o.type];
    if (!o) selE = null;
    else {
      el.hidden = false; document.body.classList.add('unitOpen');
      setHTML(el, `<div class="pt">${d.icon}</div><div class="bd"><div class="hd"><b>${d.name}</b><small>兵や航を選んで${matchMedia('(pointer: coarse)').matches ? 'タップ' : '右クリック'}すると狩る</small></div><div class="eff"><i style="width:${Math.round((o.hp / o.max) * 100)}%"></i></div><div class="ks">${chipsHTML([`❤️ 体力 ${fmt(o.hp)}/${fmt(o.max)}|体力`, `🍖 食料 +${Math.round(d.meat * (1 + s.era * 0.5))}|倒すと手に入る肉（食料）`, d.dmg ? `⚔️ 攻撃 ${d.dmg}|傷つけると、怒って向かってくる` : '💨 逃げる|' + d.tip])}</div></div><div class="acts"><button class="ibtn sm x" data-unit="none">閉じる</button></div>`);
      return;
    }
  }
  if (!list.length && selE) {
    const f = selE.foe != null ? s.foes.find((q) => q.uid === selE.foe && !q.dead) : null, c = selE.camp != null ? s.camps.find((q) => q.uid === selE.camp && !q.dead) : null;
    if (!f && !c) selE = null;
    else {
      const d = f ? FOES[f.type] : null, hp = Math.max(0, f ? f.hp : c.hp), max = f ? f.max : c.max, k = hp / Math.max(1, max), kd = f ? FOE_KIND[f.boss ? 'boss' : d.kind] : null;
      const pl = f && planOf(s, f), P = pl && PLAYS[pl.k], chips = f ? [`${kd.icon} ${kd.name}|${kd.tip}`, ...(P ? [`${P.icon} ${P.name}|${P.tip}`] : []), `❤️ 体力 ${fmt(hp)}/${fmt(max)}|体力`, `◎ よく効く：${goodVs(f.boss ? 'boss' : d.kind)}|この敵に得意な守り`, `⚔️ 兵へ ${fmt(f.ad ?? d.dmg)}|兵への1回の威力`, d.r > 1 ? `🎯 射程 ${d.r.toFixed(1)}|離れて撃つ。届く距離（マス）` : '🗡️ 近接|となりまで来て殴る', `🏚️ 建物へ ${fmt(f.ab ?? d.bd)}|建物への1回の威力`, `👟 速さ ${d.sp.toFixed(1)}|歩く速さ（マス/秒）`] : [`❤️ 体力 ${fmt(hp)}/${fmt(max)}|砦の体力`, `🏹 矢 ${fmt(FORT.dmg[c.era])}|近づいた兵を撃つ（射程 ${FORT.r} マス）`, c.ruin ? `🏚️ 壊れている：敵は半分${c.cut ? `（第${c.cut[1]}波まで）` : ''}|この方角から出る敵が半分になっている。その波が出おわると、同じ方角の別の場所に建て直される` : `⚔️ 壊すと次の${FORT.sup}波は半分|兵を選んで右クリック（タップ）で攻める。何か所でも同時に壊せる。壊すと、この方角から出る敵が次の${FORT.sup}波のあいだ半分になる。そのあと、同じ方角の別の場所に建て直される`, ...(!c.ruin && Bt.fortNear(s, c) ? ['🚩 領土に近い|領土が近づきすぎたので、次の襲撃が始まるときに、もっと離れた場所へ移る'] : [])];
      el.hidden = false;
      setHTML(el, `<div class="pt foe">${f ? d.icon : '🏴'}</div><div class="bd"><div class="hd"><b>${f ? (f.boss ? pl?.capt || '隊長（' + d.name + '）' : d.name) : GATE[c.gate].name + 'の砦'}</b></div><div class="eff"><i style="width:${Math.round(k * 100)}%" class="low"></i></div><div class="ks">${chipsHTML(chips)}</div></div><div class="acts"><button class="ibtn sm x" data-unit="none">閉じる</button></div>`);
      document.body.classList.add('unitOpen');
      return;
    }
  }
  el.hidden = !list.length;
  if (!list.length) { document.body.classList.remove('unitOpen'); return; }
  const groups = {};
  for (const u of list) (groups[u.type] ||= []).push(u);
  const one = list.length === 1 ? list[0] : null, hpNow = list.reduce((x, u) => x + Math.max(0, u.hp), 0), hpMax = list.reduce((x, u) => x + Bt.unitMaxHp(s, u), 0);
  const chips = [];
  if (one) {
    const hero1 = one.type === 'hero', df = UNITS[one.type], dmg = df.dmg * Bt.drilled(s, one);
    chips.push(`❤️ 体力 ${fmt(Math.max(0, one.hp))}/${fmt(hpMax)}`, `⚔️ 攻撃 ${dmg < 100 && dmg % 1 ? dmg.toFixed(1) : fmt(dmg)}`, df.r > 1 ? `🎯 射程 ${df.r.toFixed(1)}` : '🗡️ 近接', `👟 速さ ${(hero1 ? Math.max(UNITS.hero.sp, df.sp) : df.sp).toFixed(1)}`);
    if (!hero1 && Bt.roleOf(one.type)) { const ro = Bt.roleOf(one.type), R = ROLE[ro]; chips.push(`<span data-tip="role:${ro}">${R.icon} ${R.name}${Bt.covered(s, one) ? '（壁の陰）' : Bt.highGround(s, one) ? '（高台）' : ''}</span>`); }
    if (!hero1 && Bt.vet(s, one.type) > 1) chips.push(`🎖️ 古い兵種の底上げ ×${Bt.vet(s, one.type).toFixed(1)}`);
    if (S.skillOf(s, one)) { const K = SKILL[one.type]; chips.push(`<span data-tip="x:${escA(`<b>${K.name}</b><br>${K.tip}`)}">${K.icon} ${K.name} ${one.skT > 0 ? `あと${Math.ceil(one.skT)}秒` : '使える'}</span>`); }
    if (one.home != null && s.b[one.home]) chips.push(`${B[s.b[one.home].id].icon} ${B[s.b[one.home].id].name}`);
    chips.push(one.down ? '💫 倒れている' : one.explore ? '🧭 探索中' : one.act === 'attack' && !(one.drill > 0) ? '⚔️ 戦闘中' : one.act === 'walk' && one.path ? '🚶 移動中' : one.drill > 0 ? '🎯 稽古' : '⛺ 待機');
  }
  /* 何体も選んだとき：1体ずつの小さな札（押すとその1体だけを選ぶ） */
  const cards = one ? '' : list.slice(0, 18).map((u) => { const k = Math.max(0, u.hp) / Bt.unitMaxHp(s, u); return `<button class="uc${u.down ? ' down' : ''}" data-one="${u.uid}">${u.type === 'hero' ? '🧑‍🔬' : UNITS[u.type].icon}<small>${u.type === 'hero' ? '航' : UNITS[u.type].name}</small><i><b style="width:${Math.round(k * 100)}%" class="${k < 0.35 ? 'low' : ''}"></b></i></button>`; }).join('') + (list.length > 18 ? `<span class="k">+${list.length - 18}</span>` : '');
  const touch = matchMedia('(pointer: coarse)').matches;
  setHTML(el, `<div class="pt">${one ? UNITS[one.type].icon : '⚔️'}</div><div class="bd"><div class="hd"><b>${one ? UNITS[one.type].name : `${list.length} 体`}</b><small>${touch ? '地面をタップで移動・敵や動物をタップで攻撃' : '右クリックで移動・攻撃（敵・動物）'}</small></div>`
    + `<div class="eff"><i style="width:${Math.round((hpNow / Math.max(1, hpMax)) * 100)}%" class="${hpNow < hpMax * 0.35 ? 'low' : ''}"></i></div><div class="ks">${one ? chips.map((c) => `<span class="k">${c}</span>`).join('') : cards}</div></div>`
    + `<div class="acts"><button class="${list.every((u) => u.explore) ? 'on' : ''}" data-unit="explore" data-tip="explore">🧭<em>探索</em></button>${list.some((u) => u.home != null) ? '<button data-unit="home" data-tip="unithome">🏠<em>小屋へ</em></button>' : ''}${one && one.home != null && s.b[one.home] ? `<button data-hut="${one.home}" data-tip="x:この兵の小屋を開いて、体力や攻撃を強化する">⬆<em>強化</em></button>` : ''}<button class="ibtn sm x" data-unit="none">閉じる</button></div>`);
  document.body.classList.toggle('unitOpen', true);
}
function selectUnits(uids, add) {
  selU = add ? [...new Set([...selU, ...uids])] : uids; selE = null;
  if (selU.length) { if (tool) setTool(tool); sel = null; sfx.select(); voice.say(heroSel() ? 'hero_select' : 'army_select'); } else sfx.click();
  renderArmy(); renderInfo(); routeHint();
}
/** 選んだ中に主人公がいるか（声の出し分け） */
const heroSel = () => !!s && s.units.some((u) => u.type === 'hero' && selU.includes(u.uid));
/** 押した位置の敵・砦：まず見た目の体で当て、外れたら地面の点で見る */
const enemyAt = (e, pt) => view.war.pickEnemyAt(s, e.clientX, e.clientY, view) || (pt ? view.war.pickEnemy(s, pt.x, pt.y) : null);
function moveUnits(pt, en = view.war.pickEnemy(s, pt.x, pt.y)) {
  if (en && en.camp && !Bt.fortOpen(s, en.camp)) { flashTip('🏚️ この砦はもう壊れている', Math.floor(pt.x), Math.floor(pt.y)); sfx.deny?.(); return; }
  if (!s.units.some((q) => selU.includes(q.uid) && !q.down)) { S.log(s, '💤', '倒れている。集落で起き上がるまで、命令できない', 'bad'); sfx.bad(); return; }
  if (en) { if (Bt.attack(s, selU, en)) { if (!sfx.play('order_attack', { vol: 0.5, gap: 0.5, rev: 0.15 })) sfx.move(); voice.say(heroSel() ? 'hero_attack' : 'army_attack'); } else if (en.foe != null) { S.log(s, '🏹', '飛んでいる敵は、射手（弓・弩・銃）と塔しか撃てない', 'bad'); sfx.bad(); } return; }
  if (!Bt.order(s, selU, pt.x, pt.y)) { S.log(s, '🚫', 'そこへは行けない（山や水にさえぎられている）', 'bad'); sfx.bad(); return; }
  { const lead = s.units.find((q) => selU.includes(q.uid) && q.path && q.path.length), end = lead ? lead.path[lead.path.length - 1] : [pt.x, pt.y], far = Math.hypot(end[0] - pt.x, end[1] - pt.y) > 1.5;
    view.war.flag(far ? end[0] : pt.x, far ? end[1] : pt.y, view.ox, view.oz); if (far) S.log(s, '🚧', 'そこへは届かない。行けるところまで行く', '');
    else if (lead) { const dx = pt.x - lead.x, dy = pt.y - lead.y, p = lead.path[0]; if (Math.hypot(dx, dy) > 1 && (p[0] - lead.x) * dx + (p[1] - lead.y) * dy < 0) S.log(s, '↩️', 'まっすぐは行けないので、回り道をする', ''); } }
  sfx.move(); voice.say(heroSel() ? 'hero_move' : 'army_move', 0.7);
}
/** ミニマップ：地形・領土・建物・道・兵（緑）・敵（赤）・侵攻の旗・いま見ている場所 */
const MINI_T = ['#4f8f4a', '#2f6b3a', '#2f6fa8', '#8a8478'];
let miniAt = 0;
function drawMini(now) {
  const cv = $('#mini');
  cv.hidden = !s || $('#hud').hidden;
  if (cv.hidden || now < miniAt) return;
  miniAt = now + 250;
  if (getComputedStyle(cv).display === 'none') return;   /* スマホ幅など、画面に出していないときは描かない */
  // 地図の縦横比に合わせる
  const hh = Math.round((cv.width * s.h) / s.w);
  if (cv.height !== hh) { cv.height = hh; cv.style.height = (104 * s.h) / s.w + 'px'; }
  const g = cv.getContext('2d'), k = cv.width / s.w;
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x, b = s.b[i];
    if (!s.seen?.[i]) continue;   /* まだ見ていない場所は黒いまま */
    g.globalAlpha = S.inTerr(s, x, y) ? 1 : Fog.visible(s, x, y) ? 0.6 : 0.32;
    g.fillStyle = MINI_T[s.terrain[i]] || MINI_T[0];
    g.fillRect(x * k, y * k, k + 0.5, k + 0.5);
    if (!b) continue;
    const d = B[b.id];
    g.fillStyle = d.well ? '#4fb3ff' : d.wall ? '#6b7280' : d.tw ? '#7dd3ff' : d.fixed ? '#ffd166' : b.hp != null ? '#ff8a3a' : '#f3ead7';
    g.fillRect(x * k, y * k, k, k);
  }
  /* 開拓地を結ぶ道 */
  g.globalAlpha = 0.95; g.strokeStyle = '#e8d3a2'; g.lineWidth = Math.max(1.5, k * 0.45); g.lineJoin = 'round';
  for (const e of roads(s).edges) { g.beginPath(); e.pts.forEach(([x, y], n) => (n ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke(); }
  g.globalAlpha = 1;
  const dot = (x, y, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x * k, y * k, r, 0, 6.3); g.fill(); };
  for (const o of s.wild || []) if (Fog.visible(s, o.x, o.y)) dot(o.x, o.y, '#e9d3a0', 2);   /* 野の動物 */
  if (s.techs.bronze) for (const q of view.veins.list) if (q.f === FEAT.IRON && s.seen?.[q.y * s.w + q.x]) dot(q.x + 0.5, q.y + 0.5, '#ff8a4a', 3);   /* 鉄の山 */
  for (const q of s.wonders || []) if (!s.seen || s.seen[q.y * s.w + q.x]) { dot(q.x + 0.5, q.y + 0.5, '#fff6d8', 4.4); dot(q.x + 0.5, q.y + 0.5, S.inTerr(s, q.x, q.y) ? '#ffc93c' : '#a06bff', 3.2); }   /* 自然の名所。紫はまだ領土の外 */
  for (const u of s.units || []) if (!u.down) dot(u.x, u.y, u.type === 'hero' ? '#ffd166' : '#5dff8a', u.type === 'hero' ? 4.5 : 3.5);
  for (const f of s.foes || []) if (Fog.visible(s, f.x, f.y)) dot(f.x, f.y, '#ff4040', 3.5);
  if (Math.floor(now / 300) % 2) for (let i = 0; i < s.b.length; i++) if (s.b[i]?.fire) dot((i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, '#ffb020', 4);
  for (let n = pings.length - 1; n >= 0; n--) { const q = pings[n], a = (now - q.at) / 5000; if (a > 1) { pings.splice(n, 1); continue; } g.strokeStyle = q.c; g.lineWidth = 2; g.globalAlpha = 1 - a; g.beginPath(); g.arc(q.x * k, q.y * k, 4 + ((a * 5) % 1) * 12, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
  for (const c of s.caches || []) if (Fog.seen(s, c.x, c.y)) dot(c.x, c.y, '#ffd84a', 2.8);   // 見つけた物資
  for (const m of s.mementos || []) dot(m.x, m.y, '#ffe9c4', 2.5);   // 描き残した石板
  // 祭りの間：行列の通り道（橙の線）と、行列のいる場所
  const pas = view.ambient.list.filter((q) => q.parade && !q.dead);
  if (pas.length && view.ambient.lastRoute?.length) {
    g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.globalAlpha = 0.9; g.beginPath();
    view.ambient.lastRoute.forEach((j, n) => { const px = ((j % s.w) + 0.5) * k, py = (((j / s.w) | 0) + 0.5) * k; if (n) g.lineTo(px, py); else g.moveTo(px, py); });
    g.lineTo((s.cx + 0.5) * k, (s.cy + 0.5) * k); g.stroke(); g.globalAlpha = 1;
    for (const q of pas) if (q.go) dot(q.x, q.z, '#ff5d73', 3);
  }
  const r = Bt.raidInfo(s);
  for (const c of s.camps || []) if (Fog.seen(s, c.x + 0.5, c.y + 0.5)) { dot(c.x + 0.5, c.y + 0.5, '#200808', 7); dot(c.x + 0.5, c.y + 0.5, Math.floor(now / 400) % 2 ? '#ff4040' : '#ff9a6a', 5); }
  for (const f of s.foes || []) if (Fog.visible(s, f.x, f.y)) dot(f.x, f.y, '#ff4040', 2.5);
  /* 災害：点滅する橙の点（竜巻・吹雪は動く。洪水・干ばつ・疫病はマスごと） */
  for (const d of Dz.active(s)) {
    const c = Math.floor(now / 300) % 2 ? '#ffb45a' : '#fff0c8';
    if (d.tiles) { for (const q of d.tiles) dot(q[0] + 0.5, q[1] + 0.5, d.k === 'flood' ? '#58b7ff' : '#d8b878', 2); }
    else if (d.sick) { for (const key in d.sick) dot((+key % s.w) + 0.5, ((+key / s.w) | 0) + 0.5, '#c8e060', 3); }
    else { dot(d.x, d.y, '#3a2410', 7); dot(d.x, d.y, c, 5); }
  }
  // いま見ている場所
  // 画面の四隅が地面に当たる点を結ぶ（ズームや回転に追従。地平線より上は遠くの点で代用）
  const c = view.pickPoint(innerWidth / 2, innerHeight / 2);
  if (c) {
    const pts = [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([px, py]) => {
      const q = view.pickPoint(px, py) || { x: c.x, y: c.y };
      const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy), m = Math.min(1, 30 / (d || 1));
      return [c.x + dx * m, c.y + dy * m];
    });
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)));
    g.closePath(); g.stroke();
  }
}
/** 敵の現れる場所が画面の外なら、その方向を画面の端の矢印で示す */
function raidArrow() {
  const el = $('#raidArrow'), r = s && !$('#hud').hidden && !s.over && Bt.raidInfo(s);
  if (!r || !s.foes.length) { el.hidden = true; return; }
  // 領土に入った敵がいればその敵を、いなければ集落にいちばん近い敵を指す（出てくる前の砦は指さない）
  const f = s.foes.find((q) => S.inTerr(s, Math.floor(q.x), Math.floor(q.y))) || s.foes.reduce((a, q) => (Math.hypot(q.x - s.cx, q.y - s.cy) < Math.hypot(a.x - s.cx, a.y - s.cy) ? q : a));
  edgeAt(el, f ? f.x - 0.5 : r.x, f ? f.y - 0.5 : r.y);
}
/** 画面の外にある地点の方角を、画面の端の印で示す。画面の中なら隠す */
function edgeAt(el, wx, wy, spin = true) {
  const p = view.project(wx, wy, 0.3), m = innerWidth < 720 ? 84 : 46;
  const inside = p.z < 1 && p.x > (spin ? m : 74) && p.y > m + 40 && p.x < innerWidth - m && p.y < innerHeight - m - 60;
  el.hidden = inside;
  if (inside) return;
  const cx = innerWidth / 2, cy = innerHeight / 2;
  let dx = p.x - cx, dy = p.y - cy;
  if (p.z >= 1) { dx = -dx; dy = -dy; }
  // 上は資源の帯の下まで（帯の行数が増えても重ねない）
  const topM = Math.max(m + 50, $('#top').getBoundingClientRect().bottom + 30);
  // 左は左の列（研究・目標・依頼）の右まで、下はミニマップと建設ボタンの上まで
  const leftM = Math.max(m, $('#side').getBoundingClientRect().right + (spin ? 30 : 50)), botM = innerWidth < 720 ? m + 50 : 150;
  const k = Math.min((dx < 0 ? cx - leftM : cx - m) / Math.abs(dx || 1e-6), (dy < 0 ? cy - topM : cy - botM) / Math.abs(dy || 1e-6));
  let ax = cx + dx * k, ay = cy + dy * k;
  for (const q of ['#alerts', '#coach']) { const e = $(q); if (!e || e.hidden) continue; const a = e.getBoundingClientRect(), pad = 30;   /* 知らせの帯と、案内の吹き出しには重ねない */
    if (a.height > 4 && ax > a.left - pad && ax < a.right + pad && ay > a.top - pad && ay < a.bottom + pad) ay = a.top > innerHeight / 2 ? a.top - pad : a.bottom + pad; }
  el.style.left = ax + 'px'; el.style.top = ay + 'px';
  const ang = Math.atan2(dy, dx); el.style.transform = 'translate(-50%, -50%)'; el.style.setProperty('--a', ang + 'rad');
}
/** 航や兵が画面の外にいるとき、その方角を端の札で示す。押すとそこへ動く */
function unitArrows() {
  const off = !s || s.over || $('#hud').hidden, h = !off && s.units.find((u) => u.type === 'hero' && !u.down), el = $('#heroArrow'), e2 = $('#armyArrow');
  if (h) edgeAt(el, h.x - 0.5, h.y - 0.5, false); else el.hidden = true;
  const A = off ? [] : Bt.army(s).filter((u) => !u.down && (!h || Math.hypot(u.x - h.x, u.y - h.y) > 5)); if (!A.length) { e2.hidden = true; return; }
  const on = A.some((u) => { const p = view.project(u.x - 0.5, u.y - 0.5, 0.3); return p.z < 1 && p.x > 0 && p.y > 0 && p.x < innerWidth && p.y < innerHeight; }); if (on) { e2.hidden = true; return; }
  const c = $('#unit') && A.find((u) => selU.includes(u.uid)) || A[0]; e2.dataset.uid = c.uid; edgeAt(e2, c.x - 0.5, c.y - 0.5, false);
  if (!e2.hidden && !el.hidden) { const a = el.getBoundingClientRect(), b = e2.getBoundingClientRect(); if (Math.hypot(a.left - b.left, a.top - b.top) < 50) e2.style.top = parseFloat(el.style.top) + (a.top > innerHeight / 2 ? -56 : 56) + 'px'; }
}
/** 初めての出来事で、主人公の独白を一度だけ出す */
function tell(key) {
  if (!s || !STORY.first[key]) return;
  s.told ||= {};
  if (s.told[key]) return;
  s.told[key] = 1;
  S.log(s, '🧑‍🔬', STORY.first[key], 'story');
}
/** 航の独白は、字と声をひと組にして1つずつ出す。重なると盤面をふさぎ、前の声が途中で切れるため。前の一言は、声が終わるまで（最低4.2秒）待つ */
const storyQ = []; let storyOn = null, storyTick = 0;
const storyVoice = (l) => { const T = l.icon === '💭' ? STORY.years : STORY.first, k = Object.keys(T).find((q) => T[q] === l.msg); return k ? (l.icon === '💭' ? 'story_year_' : 'story_first_') + k : ''; };
function storyNext() {
  clearTimeout(storyTick); if (!storyQ.length) return;
  const now = performance.now(), age = storyOn ? now - storyOn.at : 1e9;
  if (cin.active || !$('#lore').hidden || eraFlow === s || age < 4200 || (voice.line && age < 9000)) { storyTick = setTimeout(storyNext, 300); return; }
  const q = storyQ.shift(), fade = (d, a, b) => { setTimeout(() => d.classList.add('out'), a); setTimeout(() => d.remove(), b); };
  if (storyOn?.d.isConnected) { const o = storyOn.d; o.classList.add('out'); setTimeout(() => o.remove(), 450); }
  storyOn = { d: q.d, at: now }; sfx.story(); if (q.name) voice.tell(q.name); $('#toasts').prepend(q.d); fade(q.d, 7600, 8200);
  if (storyQ.length) storyTick = setTimeout(storyNext, 300);
}
/** battle.js の出来事を、画面と音に反映する */
/* 建設現場の音：時代ごとの道具（音がまだ無い鍵は金づちで代える） */
const BUILD_SND = [['hammer'], ['hammer', 'build_chisel'], ['hammer', 'build_chisel', 'build_rope'], ['hammer', 'build_chisel', 'build_rope'], ['hammer', 'build_steam', 'build_rivet'], ['build_rivet', 'build_ratchet', 'hammer'], ['build_ratchet', 'build_servo', 'build_rivet'], ['build_servo', 'build_servo', 'build_ratchet']];
let buildSndAt = 0, hammerAt = 0, shotAt = 0, drumAt = 0, lastSeason = -1, hoverRange = false, heatOn = false, heatAt = 0;
function warmFade(then) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;opacity:0;transition:opacity 1.1s ease;background:radial-gradient(circle at 50% 55%, #fff1cf 0%, #ffcf8a 45%, #f2a65a 100%)';
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.opacity = '0.92'; });
  setTimeout(async () => { d.style.opacity = '1'; try { await then(); } finally { d.style.transition = 'opacity 1.8s ease'; d.style.opacity = '0'; setTimeout(() => d.remove(), 1900); } }, 1300);
}
const SCENE_SOUND = { smithy: 1, factory_shift: 1, haggling: 1, street_cafe: 1, open_air_lesson: 1, seminar: 1 };
let sceneAt = 0;
/* 夜明け：家ごとに少しずつずれて、朝の炊事の煙が上がる（電気の時代の前まで） */
/** 発電所が動いてから初めての夜：発電所に近い家から順に、💡 がともっていく（一度きり） */
function firstLights() {
  const pi = s.b.findIndex((b) => b && b.id !== 'site' && B[b.id].power > 0 && b.ok !== false); if (pi < 0) return;
  s.firstLight = 1; const px = pi % s.w, py = (pi / s.w) | 0, s0 = s, homes = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && b.id !== 'site' && B[b.id].housing && !b.nowire) homes.push([Math.hypot((i % s.w) - px, ((i / s.w) | 0) - py), i]); }
  homes.sort((a, b) => a[0] - b[0]); if (!homes.length) return;
  sfx.play('power_first', { vol: 0.6, rev: 0.3 }); view.popIcon(pi, '⚡'); view.direct({ x: (homes[0][1] % s.w) + 0.5, z: ((homes[0][1] / s.w) | 0) + 0.5 }, 8, 14, 2);
  homes.slice(0, 40).forEach(([d, i], k) => lightT.push(setTimeout(() => { if (s === s0 && !s.over && s.b[i]) { view.popIcon(i, '💡'); sfx.play('lamp_on', { vol: Math.max(0.15, 0.5 - k * 0.012), jit: 0.12, pan: Math.random() * 1.2 - 0.6 }); } }, 900 + d * 300 + Math.random() * 250)));
}
const smokeT = [];
const clearSmoke = () => { for (const id of smokeT) clearTimeout(id); smokeT.length = 0; };
const lightT = [], clearLights = () => { for (const id of lightT) clearTimeout(id); lightT.length = 0; };
function morningSmoke() {
  clearSmoke();
  if (!s || s.era > 4) return; const homes = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && B[b.id].housing && !B[b.id].fixed && !b.out) homes.push(i); }
  const s0 = s;
  for (const i of homes.sort(() => Math.random() - 0.5).slice(0, 40)) { const x = i % s.w, y = (i / s.w) | 0, at = 500 + Math.random() * 11000;
    for (let k = 0; k < 14; k++) smokeT.push(setTimeout(() => { if (s === s0 && !s.over && s.era <= 4 && s.b[i] && B[s.b[i].id].housing && speed > 0 && $('#modal').hidden) view.chimney(x, y); }, at + k * 420)); }
}
/* カメラの中心が、きれいな水の流れる水路にどれだけ近いか（0〜1。寄っているほど大きい） */
function canalNear() {
  const t = view.controls.target, zoom = view.camera.position.distanceTo(t), zk = Math.max(0, Math.min(1, (16 - zoom) / 9)); if (zk <= 0) return 0;
  const cx = t.x - view.ox, cz = t.z - view.oz; let bd = 4;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.floor(cx) + dx, y = Math.floor(cz) + dy; if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue; const b = s.b[y * s.w + x]; if (b && b.id === 'canal' && b.wet && !b.dirty) bd = Math.min(bd, Math.hypot(x + 0.5 - cx, y + 0.5 - cz)); }
  return zk * Math.max(0, 1 - bd / 4);
}
/* 働いている建物に寄ると、その仕事の音がする。止まっている建物は静か */
const WORK_SOUND = { woodcutter: 1, quarry: 1, factory: 1, coalplant: 1, lodge: 1, farm: 1, well: 1, fisher: 1, port: 1 };
let workAt = 0;
function workSounds() {
  const now = performance.now(); if (now < workAt || !s || s.over || speed <= 0 || !$('#modal').hidden || s.raid?.live || (view.night || 0) > 0.4) return;
  workAt = now + 1400 + Math.random() * 2200;
  const t = view.controls.target, zoom = view.camera.position.distanceTo(t), zk = Math.max(0, Math.min(1, (15 - zoom) / 8)); if (zk < 0.1) return;
  const cx = Math.floor(t.x - view.ox), cz = Math.floor(t.z - view.oz), c = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = cx + dx, y = cz + dy; if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue; const b = s.b[y * s.w + x]; if (!b || !WORK_SOUND[b.id] || (b.eff !== undefined && b.eff < 0.5) || b.out) continue; if (b.id === 'farm' && S.season(s) === 3) continue; if (b.id === 'canal' && (!b.wet || b.dirty)) continue;   /* 水の来ている、きれいな水路だけ */ c.push([b.id, x, Math.hypot(dx, dy)]); }
  if (!c.length) return; const [id, x, d] = c[Math.floor(Math.random() * c.length)];
  sfx.work(id, zk * (1 - d / 5), Math.max(-0.7, Math.min(0.7, (x + 0.5 - (t.x - view.ox)) / 4)));
}
/* 雨の日：寄って見ているとき、近くを歩く人の水たまりの音 */
let puddleAt = 0;
function puddles() {
  const now = performance.now(); if (now < puddleAt || !s || s.over || speed <= 0 || !$('#modal').hidden || !(view.wetK > 0.6) || view.wxKind === 'snow') return;
  puddleAt = now + 900 + Math.random() * 1500;
  const t = view.controls.target, zoom = view.camera.position.distanceTo(t), zk = Math.max(0, Math.min(1, (18 - zoom) / 10)); if (zk < 0.1) return;
  const cx = t.x - view.ox, cz = t.z - view.oz; let best = null, bd = 5;
  for (const a of view.ambient.list) { if (a.slot !== 'person' || a.dead || !a.go) continue; const d = Math.hypot(a.x - cx, a.z - cz); if (d < bd && Math.random() < 0.6) { bd = d; best = a; } }
  if (best) sfx.puddle(zk * (1 - bd / 6), Math.max(-0.7, Math.min(0.7, (best.x - cx) / 5)));
}
let hayashiAt = 0, hayashiN = 0, lastHeroPose = null, keepsakeN = 0, memKey = '';
// 描き終えた石板はその場に残る（最大3つ。建物や道の上には残さない）。年が経つと、住民が花を供え、屋根をかける
const MEM_YEARS = [12, 40];
const memStage = (m) => { const y = (s.tick - m.t) / LIFE.ticksPerYear; return y >= MEM_YEARS[1] ? 2 : y >= MEM_YEARS[0] ? 1 : 0; };
function leaveSlab() {
  const h = s.units.find((u) => u.type === 'hero'); if (!h) return;
  const L = s.mementos ||= [], tx = Math.floor(h.x), ty = Math.floor(h.y);
  if (s.b[ty * s.w + tx] || L.some((m) => Math.hypot(m.x - h.x, m.y - h.y) < 1.5)) return;
  L.push({ x: +(h.x + 0.16).toFixed(2), y: +(h.y + 0.1).toFixed(2), t: s.tick });
  if (L.length > 3) L.shift();
}
// 花や屋根のついた石板には、ときどき住民が立ち寄る
let visitAt = 0, visitN = 0, lastHov = null, wasNight = null, dayCues = 0, cueAt = 0, lastDay = 1;
function slabVisit() {
  const now = performance.now();
  if (!s || s.over || speed <= 0 || now < visitAt) return;
  visitAt = now + 14000 + Math.random() * 12000;
  const L = (s.mementos || []).filter((m) => memStage(m) > 0 && !s.raid?.live);
  if (!L.length) return;
  const m = L[Math.floor(Math.random() * L.length)], dx = s.cx + 0.5 - m.x, dy = s.cy + 0.5 - m.y, d = Math.hypot(dx, dy) || 1;
  if (view.stage.visit(m.x, m.y, dx / d, dy / d)) {
    visitN++;
    // カメラが近いほど聞こえる（遠ければ鳴らさない）
    const far = Math.hypot(view.controls.target.x - view.ox - m.x, view.controls.target.z - view.oz - m.y) + view.camera.position.distanceTo(view.controls.target) * 0.5;
    if ($('#modal').hidden) sfx.visit(Math.max(0, Math.min(1, (16 - far) / 10)));
  }
}
// 石板の近く（2.5マス以内）の家。花のついた石板は、近くの家2軒につき幸福+1（花で最大+2、屋根で最大+4）
const SLAB_R = 2.5;
const nearSlab = (x, y) => (s.mementos || []).some((m) => Math.hypot(m.x - x - 0.5, m.y - y - 0.5) <= SLAB_R);
function slabHomes(m) { let n = 0; for (let i = 0; i < s.b.length; i++) if (s.b[i] && B[s.b[i].id]?.cat === 'house' && Math.hypot(m.x - (i % s.w) - 0.5, m.y - ((i / s.w) | 0) - 0.5) <= SLAB_R) n++; return n; }
const slabJoy = (m) => Math.min(memStage(m) * 2, Math.ceil(slabHomes(m) / 2));
let slabTick = -1;
function syncSlabs() {
  if (!s) return;
  const L = s.mementos ||= [];
  if (s.tick !== slabTick) {
    slabTick = s.tick;
    const add = L.reduce((a, m) => a + slabJoy(m), 0), cur = s.mods.find((q) => q.src === 'slab');
    if (cur) { cur.add = add; cur.until = add ? s.tick + 4 : 0; } else if (add) s.mods.push({ k: 'happy', add, until: s.tick + 4, src: 'slab', icon: '🖼️' });
  }
  for (let i = L.length - 1; i >= 0; i--) if (s.b[Math.floor(L[i].y) * s.w + Math.floor(L[i].x)]) L.splice(i, 1);
  const st = L.map(memStage), key = L.map((m, i) => m.x + ',' + m.y + ':' + st[i]).join('|');
  if (key === memKey) return;
  memKey = key;
  view.mementos(L.map((m, i) => ({ x: m.x, y: m.y, st: st[i] })));
  // 手が入った瞬間（花が供えられた、屋根がかかった）は小さく知らせる
  L.forEach((m, i) => { if (st[i] > (m.seen || 0)) { m.seen = st[i]; S.log(s, '🖼️', `${st[i] === 2 ? '🛖' : '🌼'} 🏠${slabHomes(m)} 😊+${slabJoy(m)}`, 'good'); sfx.memory(); view.burst(m.x, m.y, 10, '#ffd9a0'); view.direct({ x: m.x, z: m.y }, 4.6, 12, 2); tell(st[i] === 2 ? 'slabRoof' : 'slab'); } });
}
/** 住みやすさ：領土内の空き地に、家を建てたときの住環境の倍率を色で出す（1秒ごとに更新） */
function drawHeat(now) {
  if (!heatOn || !s || now < heatAt) return;
  heatAt = now + 1000;
  // 建物を選んでいるときはその建物の向き不向き、選んでいないときは住宅の住みやすさ
  const def = B[tool] && !B[tool].bridge && !B[tool].wall ? B[tool] : B[Object.keys(B).find((k) => B[k].housing && !B[k].fixed)], list = [];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x, t = s.terrain[i];
    if (s.b[i] || (def.water ? t !== 2 : t === 2) || t === 3 || s.feat[i] === FEAT.RUINS || !S.inTerr(s, x, y)) continue;
    if (def.tw) { list.push({ x, y, v: (Bt.towerRange(s, def, x, y).r - def.tw.r) / 3 }); continue; }
    const si = S.siteInfo(s, def, x, y);
    // 季節による増減は場所の良し悪しではないので除く
    const k = def.id === 'farm' || def.id === 'gatherer' ? SEASONS[S.season(s)].food : 1;
    list.push({ x, y, v: si.ok ? si.m / k - 1 : -0.45 });
  }
  view.showHeat(list);
}
/** 災害の地の音の大きさ：カメラが見ている場所に近いほど大きい */
function disNear() {
  const o = {}, tg = view.controls.target;
  for (const d of s.dis || []) {
    if (d.k === 'meteor' || d.over) continue;
    const far = Math.hypot(d.x + view.ox - tg.x, d.y + view.oz - tg.z), k = d.k === 'drought' ? 0.6 : Math.max(0.25, 1 - far / 22);
    o[d.k] = Math.max(o[d.k] || 0, k * (d.k === 'quake' ? Math.max(0, 1 - d.t / d.life) : Math.min(1, d.t / 2, (d.life - d.t) / 2)));
  }
  return o;
}
/** 建ち上がった建物：音と土ぼこり、遺産なら花火 */
let builtAt = 0;
/* 建ったときのボーナス：建物の上に BONUS! の札を数秒だけ浮かべる */
let bonusTags = [];
function bonusAt(i, id, wait) {
  const x = i % s.w, y = (i / s.w) | 0, d = B[id], list = S.siteBonuses(s, id, x, y).map((q) => ({ icon: q.icon, name: q.name, v: `+${Math.round(q.add * 100)}%` }));
  if (d.tw) { const tr = Bt.towerRange(s, d, x, y); if (tr.mt) list.push({ icon: '⛰️', name: '高い所・射程', v: `+${(tr.mt * 0.8).toFixed(1)}` }); if (tr.wl) list.push({ icon: '🧱', name: '壁の上・射程', v: `+${(tr.wl * Bt.WALL_REACH).toFixed(1)}` }); }
  if (!list.length) return;
  setTimeout(() => {
    if (!s || s.b[i]?.id !== id || cin.active || !$('#modal').hidden || !$('#lore').hidden || !$('#tech').hidden) return;
    while (bonusTags.length >= 4) bonusTags.shift().el.remove();
    const el = document.createElement('div'); el.className = 'bonus';
    el.innerHTML = `<div class="bi"><b class="bt">BONUS!</b>${list.slice(0, 3).map((q, k) => `<span style="animation-delay:${0.18 + k * 0.12}s">${q.icon} ${q.name}<em>${q.v}</em></span>`).join('')}${list.length > 3 ? `<small>ほか ${list.length - 3}</small>` : ''}</div>`;
    $('#hud').append(el); bonusTags.push({ el, x, y, i, id, t: performance.now(), life: 2800 + Math.min(3, list.length) * 500 }); bonusStep();
    view.burst(x, y, 12, '#ffe08a'); sfx.play('district', { vol: 0.45, rev: 0.2, gap: 0.4 });
  }, 350 + wait * 260);
}
function bonusStep() {
  if (!bonusTags.length) return; const now = performance.now();
  bonusTags = bonusTags.filter((q) => {
    const a = now - q.t; if (!s || a > q.life || s.b[q.i]?.id !== q.id) { q.el.remove(); return false; }
    const p = view.project(q.x, q.y, 1.25); q.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; q.el.style.visibility = p.z < 1 ? '' : 'hidden'; q.el.classList.toggle('out', a > q.life - 450); return true;
  });
}
/** 土地や名所の名を、画面の上のほうに静かに掲げる */
let bannerT = 0;
function banner(icon, name, tip, small = '') {
  const el = $('#land'); clearTimeout(bannerT); el.hidden = false; el.classList.remove('on'); el.innerHTML = `<small>${small}</small><b>${name}</b><i></i><span>${icon} ${tip}</span>`; void el.offsetWidth; el.classList.add('on'); bannerT = setTimeout(() => { el.classList.remove('on'); el.hidden = true; }, 5600);
}
function landCard(wait) { const st = s; if (!s.land) return; const L = landOf(s); setTimeout(() => { if (s === st && !cin.active) banner(L.icon, L.name, [L.tip, S.fxChips(L.fx).join('　')].join('　'), 'この土地は'); }, wait); }
/** 自然の名所を領土に取り込んだ */
function claimEvents() {
  if (!s.claimed?.length || cin.active) return;
  for (const q of s.claimed.splice(0)) { const W = WONDERS[q.k]; banner(W.icon, W.name, W.tip, '名所を手に入れた'); view.burst(q.x, q.y, 34, '#ffe08a'); setTimeout(() => view.burst(q.x, q.y, 20, '#c9a2ff'), 320); view.direct({ x: q.x + 0.5, z: q.y + 0.5 }, 5.5, 6, 2); view.stage.celebrate(12); if (!sfx.play('discover', { vol: 0.8, rev: 0.35 })) sfx.good(); pings.push({ x: q.x + 0.5, y: q.y + 0.5, at: performance.now(), c: '#ffe08a' }); }
  renderAll(); save();
}
function builtEvents() {
  /* 順番待ちだった敷地に職人が向かい始めた：小さな土ぼこりと音で知らせる */
  if (s.begun && s.begun.length) { let n = 0; for (const i of s.begun.splice(0)) { if (i < 0) continue; view.burst(i % s.w, (i / s.w) | 0, 8, '#ffd166'); n++; } if (n) { sfx.play('ui_tick') || sfx.move(); view.sync(s); renderAll(); } }
  if (!s.built || !s.built.length) return;
  let nth = 0;
  for (const [i, id] of s.built.splice(0)) {
    bonusAt(i, id, nth++);
    const x = i % s.w, y = (i / s.w) | 0, d = B[id];
    view.burst(x, y, d.cat === 'wonder' ? 30 : 14);
    tell(d.shelter ? 'shelter' : d.lodge ? 'lodge' : 'built');
    if (!d.wall && !d.levee) setTimeout(() => view.ambient.cheerAt(x + 0.5, y + 0.5, d.cat === 'wonder' ? 6 : 3.5, d.cat === 'wonder' ? 7 : 3.5), 500);   /* 画面の作り直しのあとで */
    view.build.leave(s, x, y, d.cat === 'wonder' ? 3 : S.buildTime(s, id) > 12 ? 2 : 1);
    if (performance.now() - builtAt > 250) { builtAt = performance.now(); sfx.build(d.cat); sfx.play('build_done', { vol: 0.5, rev: 0.2 }); }
    if (d.cat === 'wonder') { view.fireworks(6); view.direct({ x: x + 0.5, z: y + 0.5 }, 6, 8, 2); }
  }
  view.sync(s); renderAll(); if (tool) refreshSites();
}
/** 未踏の場所で初めて見つけたもの：音・通知・光・ミニマップの輪 */
const pings = [];
function foundEvents() {
  for (const e of Fog.found.splice(0)) {
    const camp = e.t === 'camp';
    if (e.t === 'sight') { const w = s.wonders?.find((q) => q.x === e.x && q.y === e.y); if (!w || S.inTerr(s, w.x, w.y)) continue; const W = WONDERS[w.k]; S.log(s, W.icon, `${W.name}を見つけた。開拓地を伸ばして領土に入れると ${W.tip}`, 'good'); if (!sfx.play('discover', { vol: 0.6, rev: 0.3 })) sfx.quest(); view.burst(e.x, e.y, 18, '#c9a2ff'); pings.push({ x: e.x + 0.5, y: e.y + 0.5, at: performance.now(), c: '#c9a2ff' }); continue; }
    if (e.t === 'cache') { pings.push({ x: e.x, y: e.y, at: performance.now(), c: '#ffe08a' }); continue; }
    S.log(s, camp ? '☠️' : '🏛️', camp ? '敵の拠点を見つけた' : '遺跡を見つけた', camp ? 'bad' : 'good');
    if (camp) sfx.bad(); else if (!sfx.play('discover', { vol: 0.7, rev: 0.3 })) sfx.quest();
    view.burst(e.x, e.y, 22, camp ? '#ff6a5a' : '#ffe9a8');
    pings.push({ x: e.x + 0.5, y: e.y + 0.5, at: performance.now(), c: camp ? '#ff5a4a' : '#ffe08a' });
    tell(camp ? 'found_camp' : 'found_ruin');
    renderSide();
  }
}
function disEvents() {
  for (const e of Dz.events.splice(0)) {
    if (e.t === 'start') { sfx.disStart(e.k); renderDis(); tell('dis_' + e.k);
      /* 眺めるモードのカメラは災害を追う（竜巻と吹雪は動くので追いかける） */
      { const d = e.d, mv = e.k === 'tornado' || e.k === 'blizzard', off = mv ? 0 : 0.5;
        view.direct({ get x() { return d.x + off; }, get z() { return d.y + off; } }, e.k === 'tornado' ? 14 : e.k === 'meteor' ? 10 : 8.5, e.k === 'tornado' ? Math.min(40, d.life) : e.k === 'meteor' ? 9 : e.k === 'quake' ? 9 : 14, 4); } if (e.d.x != null && e.k !== 'drought') view.war.flag?.(e.d.x, e.d.y, view.ox, view.oz); }
    else if (e.t === 'end') { if (e.k !== 'meteor') sfx.disEnd(e.k); renderDis(); }
    else if (e.t === 'scar') { tell('scar'); view.direct({ x: e.tiles[0][0] + 0.5, z: e.tiles[0][1] + 0.5 }, 6.5, 7, 2); e.tiles.forEach(([tx, ty], n) => setTimeout(() => { view.burst(tx, ty, 14, e.k === 'flood' ? '#8fe07a' : '#ffd27a'); }, 500 + n * 180)); setTimeout(() => sfx.play(e.k === 'flood' ? 'silt' : 'ore_find', { vol: 0.8, rev: 0.3 }), 500); }
    else if (e.t === 'hit') {
      sfx.disHit(e.k, e.big);
      if (e.k === 'quake') { view.shake(e.big ? 1.6 : 0.8); view.burst(e.x, e.y, e.big ? 40 : 16, '#a89878'); }
      else if (e.k === 'meteor') { view.shake(2); view.flash = 1; view.burst(e.x, e.y, 60, '#ffb060'); view.burst(e.x, e.y, 40, '#5a4a40'); renderDis(); }
      else if (e.k === 'tornado') view.burst(e.x - 0.5, e.y - 0.5, 10, '#b9a88a');
    } else if (e.t === 'fell') { view.sync(s); view.burst(e.x, e.y, 14, '#5c8a4a'); sfx.disHit('tornado'); }
    else if (e.t === 'curing') view.burst(e.x, e.y, 5, '#9be28a');   /* 主人公が手当てをしている */
    else if (e.t === 'cured') { view.burst(e.x, e.y, 14, '#9be28a'); sfx.play('good', { vol: 0.35 }); }
  }
}
/** 続いている災害の札（押すとその場所へ） */
function renderDis() {
  const el = $('#dis'), list = Dz.active(s);
  el.hidden = !list.length;
  el.innerHTML = list.map((d) => `<button data-dis="${d.uid}" data-tip="dis:${d.k}"><span class="ic">${Dz.DIS[d.k].icon}</span>${Dz.DIS[d.k].name}</button>`).join('');
}
/** 敵の口上と作戦（tactics.js の知らせ）を、吹き出し・音・印にする */
const talk = new Talk($('#hud'), $('#talk'));
function warTalk(e) {
  if (e.t === 'talk') { talk.say(e); if (e.hero) voice.tell('hero_attack_' + e.v); else voice.foe(e, e.main ? 0.95 : Fog.visible(s, e.x, e.y) ? 0.6 : 0.3, speed);
    if (e.hero) return true; if (e.big) { sfx.play('drums', { vol: 0.5, rev: 0.25, gap: 1, jit: 0 }); if (e.boss) view.shake(0.25); } else if (e.plan && !e.hero && e.plan !== 'howl') sfx.play('unit_select', { vol: 0.35, rate: 0.6, rev: 0.4, gap: 1 }); }
  else if (e.t === 'cue') voice.cue(e.v);
  else if (e.t === 'howl') { sfx.play('wolf_howl', { vol: 0.75, rev: 0.6, gap: 1 }); setTimeout(() => sfx.play('wolf_howl', { vol: 0.4, rate: 0.9, rev: 0.8 }), 1300); }
  else if (e.t === 'horn') sfx.play('horn', { vol: 0.85, rev: 0.5, gap: 2, jit: 0 });
  else if (e.t === 'chant') sfx.play('drums', { vol: Fog.visible(s, e.x, e.y) ? 0.5 : 0.25, rev: 0.35, gap: 1.4, jit: 0 });
  else if (e.t === 'rush') { sfx.play('raid_start', { vol: 0.5, rate: 1.12, rev: 0.2, gap: 7, jit: 0 }); view.shake(Math.min(0.35, 0.08 * e.n)); for (let k = 0; k < 3; k++) setTimeout(() => view.burst(e.x - 0.5, e.y - 0.5, 8, '#e2d5b8'), k * 140); }
  else if (e.t === 'mark') { for (const w of [0, 900, 1800, 2700]) setTimeout(() => { if (s && s.b[e.i]) view.popIcon(e.i, '🎯'); }, w); sfx.play('warn', { vol: 0.4, gap: 2 }); }
  else if (e.t === 'duelGo') { sfx.play('sword', { vol: 0.8, rate: 0.8, rev: 0.4 }); view.shake(0.2); }
  else if (e.t === 'duelWon') { sfx.cheer(1); sfx.raid('win'); view.fireworks(3); view.war.cheerUntil = view.war.t + 5; }
  else if (e.t === 'roar') { sfx.play('raid_horde', { vol: 0.6, rate: 1.15, rev: 0.3, gap: 6, jit: 0 }); view.shake(0.4); view.burst(e.x - 0.5, e.y - 0.5, 18, '#ff5a4a'); }
  else if (e.t === 'steal') { sfx.play('haul_sack', { vol: 0.7 }); view.burst(e.x - 0.5, e.y - 0.5, 8, '#ffe08a'); renderTop(); }
  else if (e.t === 'regain') { view.war.event(e, s, view.ox, view.oz); sfx.coin(); view.burst(e.x - 0.5, e.y - 0.5, 14, '#ffe08a'); renderTop(); }
  else return false;
  return true;
}
/** 技の音と火花の色：[音, 速さ, 色] */
const SKILL_SFX = { warrior: ['hit_building', 1.2, '#ffe27a'], archer: ['arrow', 0.8, '#9fd8ff'], spearman: ['sword', 0.7, '#cfe3ff'], swordsman: ['sword', 1.15, '#ffffff'], crossbow: ['arrow', 0.65, '#ffe9a8'], knight: ['hit_building', 0.85, '#e2d5b8'], musketeer: ['gun', 1.1, '#ffe0a0'], cannon: ['ignite', 1, '#ff9a3a'], rifleman: ['gun', 1.25, '#9fd8ff'], tank: ['cannon', 0.85, '#ffb060'], fighter: ['cannon', 1.15, '#ffb060'], missile: ['cannon', 1, '#ffb060'], skydrone: ['zap', 1.1, '#a8c8ff'], mech: ['zap', 0.75, '#8fe0ff'] };
function warEvents() {
  let razed = false;
  for (const e of Bt.events.splice(0)) {
    if (e.t === 'cross') { view.burst(e.x - 0.5, e.y - 0.5, e.first ? 16 : 7, '#ffe27a'); if (e.first) { tell('cross'); for (const i of e.tw) view.popIcon(i, '✖️');   /* 重ねて撃った 2 つの塔に印 */ sfx.play(e.kind === 'arrow' ? 'crossfire_arrow' : 'crossfire', { vol: 0.5, gap: 0.9 });   /* 矢の塔は矢の音、石・砲・銃は跳弾 */ } continue; }
    if (warTalk(e)) continue;
    if (e.t === 'ember') { tell('ember'); view.direct({ x: e.tx + 0.5, z: e.ty + 0.5 }, 6, 6, 2); view.burst(e.x, e.y, 6, '#ff9a3a'); setTimeout(() => view.burst((e.x + e.tx) / 2, (e.y + e.ty) / 2, 5, '#ffc266'), 170); setTimeout(() => view.burst(e.tx, e.ty, 10, '#ffb14a'), 350); sfx.play('crackle', { vol: 0.5, gap: 1.5 }); continue; }
    view.war.onCrit ||= () => sfx.crit(); view.war.event(e, s, view.ox, view.oz);
    if (e.t === 'skill') { sfx.play(SKILL_SFX[e.k][0], { vol: 0.6, rate: SKILL_SFX[e.k][1], gap: 0.25 }); if (Fog.visible(s, e.tx, e.ty)) view.burst(e.tx - 0.5, e.ty - 0.5, 9, SKILL_SFX[e.k][2]); }
    if (e.t === 'shot') { const now = performance.now(); if (now - shotAt > 70) { shotAt = now; sfx.shot(e.kind, e.bld); } }
    else if (e.t === 'die') { sfx.fall(e.foe); if (!e.foe) voice.cry('army_die'); else if (FOE_HUMAN.has(e.type)) voice.cry('foe_die', 0.5); }
    else if (e.t === 'hunt') { sfx.fall(true); setTimeout(() => sfx.play('haul_sack', { vol: 0.5 }), 220); S.log(s, WILD[e.type].icon, `${WILD[e.type].name}をしとめた 🍖+${e.n}`, 'good'); renderTop(); }
    else if (e.t === 'blast') view.burst(Math.floor(e.x), Math.floor(e.y), 10, '#ffb060');
    else if (e.t === 'raze') { razed = true; addLost(e); if (!B[e.id]?.bridge && !B[e.id]?.wall && !B[e.id]?.levee) view.dis.rubble(e.x, e.y, s.era, view.ox, view.oz); sfx.boom(); view.shake(0.5); }
    else if (e.t === 'camp') { sfx.campSpawn(); if (!s.camps.at(-1)?.tier) sfx.wolfPack(); view.shake(0.25); }
    else if (e.t === 'alarm') { view.popIcon(e.i, '🚨'); sfx.bad(); voice.say('army_alarm'); }
    else if (e.t === 'wave') { sfx.raid(e.boss ? 'horde' : 'start'); setTimeout(() => voice.say('army_raid'), 1500); for (const g of e.gates) view.burst(g.x, g.y, 14, '#ff5a4a'); }
    else if (e.t === 'fortMove') { sfx.campSpawn(); view.burst(e.fx, e.fy, 18, '#b9a88a'); view.burst(e.x, e.y, 14, '#ff6a5a'); }
    else if (e.t === 'fortUp') { sfx.campSpawn(); view.burst(e.x, e.y, 14, '#ff6a5a'); }
    else if (e.t === 'gates') { tell('horde'); sfx.raid('far'); for (const g of e.gates) view.burst(g.x, g.y, 14, '#ff5a4a'); view.direct({ x: e.gates[0].x + 0.5, z: e.gates[0].y + 0.5 }, 7, 5, 2); }
    else if (e.t === 'horde') { if (e.ship) tell('shipraid'); sfx.raid('horde'); setTimeout(() => view.shake?.(0.5), 1620); for (const g of e.gates) view.burst(g.x, g.y, 30, '#ff3b3b'); view.direct({ x: e.gates[0].x + 0.5, z: e.gates[0].y + 0.5 }, 7, 6, 3); }
    else if (e.t === 'exploreEnd') { S.log(s, '🧭', e.why === 'hurt' ? '傷ついたので探索をやめて戻る' : '歩いて行ける場所はすべて見た', e.why === 'hurt' ? 'bad' : 'good'); renderArmy(); }
    else if (e.t === 'muster') { view.burst(e.x, e.y, 10, '#9fd0ff'); if (e.first) { tell('garrison'); sfx.play('train') || sfx.select(); } else { sfx.play('train', { vol: 0.5 }) || sfx.select(); S.log(s, UNITS[e.type].icon, `${UNITS[e.type].name}が小屋から戻った`, 'good'); } renderArmy(); if (sel) renderInfo(); }
    else if (e.t === 'ruin') { if (!sfx.play('discover', { vol: 0.6, rev: 0.25 })) sfx.good(); view.burst(e.x, e.y, 16, '#ffe9a8'); view.sync(s); renderAll(); showPending(); }
    else if (e.t === 'cache') { if (!sfx.play('discover', { vol: 0.6, rev: 0.25 })) sfx.good(); view.burst(Math.floor(e.x), Math.floor(e.y), 20, '#ffe08a'); pings.push({ x: e.x, y: e.y, at: performance.now(), c: '#ffe08a' }); tell('cache'); renderTop(); }
    else if (e.t === 'campDown') { sfx.campDown(); view.shake(0.7); view.fireworks(4); view.stage.celebrate(20); tell('raid'); for (const w of [0, 200, 420]) setTimeout(() => view.burst(e.x, e.y, 16, '#ffb14a'), w); }
    else if (e.t === 'start') music.battle?.(true);
    else if (e.t === 'end') { music.battle?.(false); if (!s.over) sfx.raid('win'); }
    else if (e.t === 'down') { sfx.bad(); tell('down'); voice.say('hero_down'); }
    else if (e.t === 'up') { sfx.revive(); for (const w of [0, 250]) setTimeout(() => view.burst(e.x - 0.5, e.y - 0.5, 10, '#9dffb0'), w); }
    // 眺めるモード：予告は旗へ、開戦したら先頭の敵を追う
    if (e.t === 'camp') tell('tribe');
    if (e.t === 'camp' || e.t === 'campDown') routeHint();
    if ((e.t === 'camp' || e.t === 'campDown') && Fog.visible(s, e.x, e.y)) view.direct({ x: e.x + 0.5, z: e.y + 0.5 }, 7, 7, 3);   /* 霧の中は映さない */
    else if (e.t === 'wave' && !e.guard) view.direct({ get x() { return !s ? 0 : (s.foes.find((f) => Fog.visible(s, f.x, f.y)) || s.units[0] || { x: s.cx + 0.5 }).x; }, get z() { return !s ? 0 : (s.foes.find((f) => Fog.visible(s, f.x, f.y)) || s.units[0] || { y: s.cy + 0.5 }).y; } }, 6.5, 30, 3);
    else if (e.t === 'loot') sfx.coin();
    else if (e.t === 'siege') { view.popIcon(s.cy * s.w + s.cx, '⚔️'); sfx.bad(); view.direct({ x: s.cx + 0.5, z: s.cy + 0.5 }, 8, 10, 2); }
    else if (e.t === 'breach') { view.popIcon(s.cy * s.w + s.cx, '💥'); view.shake(0.5); sfx.bad(); }
    else if (e.t === 'fire') { const now = performance.now(); if (now - (warEvents.fireAt || 0) > 1500) { warEvents.fireAt = now; sfx.firebell(); sfx.crackle(); } tell('fire'); view.stage.fire(s, e.x, e.y); view.direct({ x: e.x + 0.5, z: e.y + 0.5 }, 6, 12, 2); }
    else if (e.t === 'rod') { view.bolt(e.x + 0.5, e.y + 0.5); view.shake(0.3); sfx.zap?.(); }
    else if (e.t === 'splash') sfx.splash?.();
    else if (e.t === 'doused') { sfx.douse(); view.steam(e.x + 0.5, e.y + 0.5); }
  }
  if (razed) { view.sync(s); renderAll(); if (tool) refreshSites(); }
}

function renderCrisis() {
  const c = S.crisisInfo(s), el = $('#crisis');
  el.hidden = !c;
  if (!c) return;
  const p = Math.round((1 - c.left / c.total) * 100);
  /* 隅の小さな札：何が・いつ。乗り切る条件と備えは、カーソルを合わせると出る */
  const stat = c.horde ? (c.live ? `<span class="ng">👹 敵 ${c.val}/${c.need}</span>` : '') : c.hint ? '' : `<span class="${c.ok ? 'ok' : 'ng'}">${c.icon} ${STAT_NAME[c.icon] || ''} ${fmt(c.val)}${c.live && !c.less ? '' : ` ${c.less ? '（上限' : '（必要'} ${fmt(c.need)}）`}</span>`;
  setHTML(el, `<span class="ic">${c.def.icon}</span><b>${c.def.name}</b><span class="left">${c.live ? '終わりまで ' : ''}${mmss(c.left)}</span>${stat}<div class="bar"><i style="width:${p}%"></i></div>`);
  el.classList.toggle('live', !!c.live); el.classList.toggle('soon', c.horde ? c.live || c.left < 40 : c.left < 40 && !c.ok);
  el.dataset.gate = c.horde && c.gates[0] ? `${c.gates[0].x},${c.gates[0].y}` : '';
}
/** 災厄の帯の下段：どうなれば勝ちか（🏁）と、備えになるもの */
const crisisHow = (def) => (def.win ? `<div class="how"><span class="win">🏁 乗り切る条件：${def.win}</span>${(def.prep || []).length ? '<span class="pre">備え</span>' : ''}${(def.prep || []).map((t) => `<span>${t}</span>`).join('')}</div>` : '');

/** 組み立てが遅れている理由：敵がそば（遅くなる）／電気が届かない・足りない／人手が足りない */
function shipWhy() {
  if (!s.ship || !s.ship.building) return '';
  const sc = s.b.find((q) => q && q.id === 'spacecenter');
  const w = s.ship.halt ? ['⚔️ 敵がそばにいて遅い', '宇宙センターのそばに敵がいる。組み立てが 3 分の 1 の速さになっている'] : !sc ? null : sc.nowire || s.st.pr < 1 ? ['⚡ 電気が足りず停止', '宇宙センターに電気が届いていない（発電所が壊された・足りない）。組み立てが止まっている'] : (sc.eff ?? 1) < 0.9 ? ['👷 働き手が足りず遅い', '宇宙センターの働き手が足りない。組み立てが遅れている'] : null;
  return w ? `<div class="halt" data-tip="x:${w[1]}">${w[0]}</div>` : '';
}
/* 技術の札の上に、短い知らせを出す */
function flashHint(el, txt) {
  const h = $('#hint'), r = el.getBoundingClientRect();
  h.innerHTML = `<p>${txt}</p>`; h.hidden = false;
  h.style.left = Math.max(8, Math.min(innerWidth - 268, r.left)) + 'px'; h.style.top = Math.min(innerHeight - 80, r.bottom + 6) + 'px';
  clearTimeout(flashHint.t); flashHint.t = setTimeout(() => { h.hidden = true; }, 2200);
}
/* 研究が終わった：音、発明の窓、時代が進んでいればお祝い */
let labEra = -1, labHold = 0;
function labDone() {
  if (!s.labDone || !s.labDone.length) { labEra = s.era; return; }
  { const id = s.labDone.at(-1); if (prep.waiting(id) && labHold < 3) { labHold += 1 / 60; return; } } labHold = 0;   /* 場面の用意があと少しなら、できるまで待つ（盤面は動いたまま） */
  const ids = s.labDone.splice(0), up = labEra >= 0 && s.era > labEra; labEra = s.era;
  sfx.tech(); view.sync(s); renderAll(); save();
  showLore(ids[ids.length - 1], up ? () => { $('#tech').hidden = true; celebrateEra(); } : null);
}
/* 左下の研究ボタン：研究中の技術か、いま研究できる技術（何秒かごとに入れ替わる）か、次の目標の絵を映す */
const labUI = { art: '', face: 0, turn: 0, n: 0, s: null, at: 0, had: null };
function labArt(id) { if (labUI.art === id) return; labUI.art = id; const L = $('#btnTech').querySelectorAll('.art'), nx = L[(labUI.face ^= 1)], im = new Image(); im.onload = () => { if (labUI.art !== id) return; nx.style.backgroundImage = `url(img/tech/${id}.jpg)`; L[labUI.face].classList.add('on'); L[labUI.face ^ 1].classList.remove('on'); }; im.src = `img/tech/${id}.jpg`; }
function renderLab() {
  const b = $('#btnTech'), ready = Object.keys(TECHS).filter((id) => S.techState(s, id) === 'ok' && s.res.know >= S.techCost(s, id) && S.canAfford(s, S.techRes(s, id))), open = Object.keys(TECHS).filter((id) => S.techState(s, id) === 'ok').sort((x, y) => S.techCost(s, x) - S.techCost(s, y)), run = s.lab, all = Object.keys(TECHS).every((id) => s.techs[id]);
  const st = run ? 'run' : ready.length ? 'ready' : all ? 'full' : 'wait';
  if (performance.now() - labUI.turn > 4500) { labUI.turn = performance.now(); labUI.n++; }
  const id = run ? run.id : ready.length ? ready[labUI.n % ready.length] : open[0], t = TECHS[id], left = run ? Math.max(1, Math.ceil(run.dur - run.t)) : 0;
  b.className = st; b.dataset.tip = id ? 'tech:' + id : ''; labArt(id || 'fusion');
  const k = run ? run.t / run.dur : st === 'wait' && t ? Math.min(1, s.res.know / S.techCost(s, id)) : 1; b.style.setProperty('--k', k.toFixed(3));
  const short = st === 'wait' && t && s.res.know >= S.techCost(s, id) ? costHTML(S.techRes(s, id)) : t ? `💡 知識 ${fmt(Math.min(s.res.know, S.techCost(s, id)))} / ${fmt(S.techCost(s, id))}` : '';
  setHTML(b.querySelector('.st'), st === 'run' ? `研究中<em>あと ${left}秒</em>${s.labQ?.length ? `<em>予約 ${s.labQ.length}</em>` : ''}` : st === 'ready' ? '新しい技術が研究できる' : all ? 'すべて研究した' : '次の技術まで');
  setHTML(b.querySelector('.nx'), t ? `<span>${t.icon} ${t.name}</span>${st === 'wait' ? `<small>${short}</small>` : ''}` : '');
  $('#techBadge').hidden = !ready.length || !!run; $('#techBadge').textContent = ready.length;
  /* 研究できるようになった瞬間：音と、ボタンの上に名前つきの知らせ */
  if (labUI.s !== s) { labUI.s = s; labUI.had = new Set(ready); }
  const fresh = ready.filter((x) => !labUI.had.has(x)); for (const x of ready) labUI.had.add(x); for (const x of [...labUI.had]) if (s.techs[x]) labUI.had.delete(x);
  if (fresh.length && !run && $('#tech').hidden) { const el = $('#labNews'); setHTML(el, `<b>研究できる</b>${fresh.slice(0, 3).map((x) => `<span>${TECHS[x].icon} ${TECHS[x].name}</span>`).join('')}`); el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); b.classList.add('pop'); clearTimeout(labUI.at); labUI.at = setTimeout(() => { el.hidden = true; }, 6500); sfx.play('discover', { vol: 0.5, rev: 0.25, gap: 4 }); }
  if (run || !$('#tech').hidden) $('#labNews').hidden = true;
}
function renderSide() {
  renderLab();
  const a = S.advanceInfo(s) || S.launchInfo(s), btn = $('#btnEra');
  btn.classList.toggle('ready', a.ok); btn.dataset.tip = 'eraBtn';
  if (s.era < ERAS.length - 1) { const c = a.checks[0]; setHTML(btn, `<span class="ln"><i style="width:${Math.min(100, (c.have / c.need) * 100)}%"></i></span><span class="lb">次の時代まで</span><span class="er">${ERAS[s.era + 1].icon} ${ERAS[s.era + 1].name}</span><b>${c.have}<small>/${c.need}</small></b>`); btn.classList.remove('ship'); }
  else {
    btn.classList.add('ship');
    const ship = a.stage == null ? '' : `${shipWhy()}<div class="pips"><small>工程 ${Math.min(a.stage + 1, SHIP.stages.length)}/${SHIP.stages.length}</small>${SHIP.stages.map((ic, i) => `<i class="${i < a.stage || (i === a.stage && a.prog >= 1) ? 'done' : i === a.stage && a.building ? 'now' : ''}">${ic}</i>`).join('')}</div>${a.building ? `<div class="eff"><i style="width:${Math.round(a.prog * 100)}%"></i></div>` : ''}`;
    setHTML(btn, `<div class="st"><span>${SHIP.icon}</span><b>${SHIP.name}</b><small>${a.building ? `あと${Math.ceil(a.secs * (1 - S.shipFrac(s)))}秒` : a.ok ? '組み立て開始' : a.stage >= SHIP.stages.length ? '完成' : `${a.checks.filter((c) => c.ok).length}/${a.checks.length}`}</small></div>${ship}<div class="checks"${a.building || a.stage >= SHIP.stages.length ? ' hidden' : ''}>${a.checks.map((c) => `<em class="${c.ok ? 'ok' : ''}"><i>${c.icon}</i><span>${c.name || ''}</span><u>${c.need === 1 && c.have <= 1 ? (c.ok ? '✔' : c.icon === B.spacecenter.icon ? '未稼働' : '未研究') : `${fmt(c.have)}/${fmt(c.need)}`}</u></em>`).join('')}</div>`);
  }
  const q = S.questInfo(s), qe = $('#quest');
  qe.hidden = !q;
  if (q) { qe.dataset.tool = q.tool || ''; setHTML(qe, `<span class="qi">📜</span><span class="qn">依頼：${q.name}</span><span class="qt">${q.icon} ${fmt(Math.min(q.have, q.need))}/${fmt(q.need)}</span><span class="qr">報酬 ${q.reward.join(' ')}</span>`); }
  setHTML($('#perks'), (s.gov && GOVS[s.gov] ? `<span class="perk gov" data-perk="gov:${s.gov}">${GOVS[s.gov].icon}<em>${GOVS[s.gov].name}</em></span>` : '') + s.perks.map((id) => `<span class="perk r${PERKS[id].r}" data-perk="${id}">${PERKS[id].icon}<em>${PERKS[id].name}</em></span>`).join(''));
}

function renderBar() {
  const cats = Object.keys(CATS).filter((c) => Object.values(B).some((d) => d.cat === c && S.unlocked(s, d.id)));
  if (!cats.includes(cat)) cat = cats[0];
  setHTML($('#cats'), cats.map((c) => { const m = s.work?.[c] ?? 1; return `<button data-cat="${c}" class="${c === cat ? 'on' : ''}" data-tip="cat:${c}"><span class="ic">${CATS[c].icon}</span><span class="nm">${CATS[c].name}</span>${m !== 1 ? `<i>${m ? '残業' : '停止'}</i>` : ''}</button>`; }).join(''));
  const list = Object.values(B).filter((d) => d.cat === cat && S.unlocked(s, d.id));
  const mode = s.work?.[cat] ?? 1, need = s.st.need[cat] || 0;
  const work = need ? `<div id="work" data-tip="workmode">${[['0', '停止'], ['1', '通常'], ['2', '残業']].map(([m, ic]) => `<button data-work="${m}" class="${+m === mode ? 'on' : ''}">${ic}</button>`).join('')}<small class="${s.st.wrc[cat] < 0.99 ? 'lack' : ''}">働き手 ${fmt(Math.round(need * mode * Math.min(1, s.st.wrc[cat])))}/${fmt(need * mode)}</small></div>` : '';
  const homes = cat === 'house' ? `<div id="homes" class="${S.homeCount(s) >= S.homeCap(s) ? 'full' : ''}" data-tip="x:建っている家の数 / この時代の上限。時代が進むと上限が増える。人口を増やすには、家を選んで「改築」で質を上げる">🏘️ 家<br>${S.homeCount(s)}/${S.homeCap(s)}</div>` : '';
  setHTML($('#builds'), work + homes + list.map((d) => {
    const cost = S.costOf(s, d.id), built = d.unique && s.st.counts[d.id];
    return `<button class="b${tool === d.id ? ' on' : ''}${built ? ' built' : !S.canAfford(s, cost) || S.workNeed(s, d.id) > Math.max(0, s.st.free) || (d.housing && !d.fixed && S.homeCount(s) >= S.homeCap(s)) ? ' na' : ''}" data-b="${d.id}"><span class="ic">${d.icon}</span><span class="nm">${d.name}</span><span class="cost">${built ? '建設ずみ' : costHTML(cost) + workHTML(S.workNeed(s, d.id))}</span></button>`;
  }).join(''));
  for (const t of document.querySelectorAll('#tools .tool')) t.classList.toggle('on', tool === t.dataset.tool);
  renderCard();
}

function renderCard() {
  const id = hoverCard || (B[tool] ? tool : null), el = $('#card');
  el.hidden = !id;
  if (!id) return;
  const d = B[id];
  /* ボタンの上にいるあいだだけ、要点（最初の一文と数字）を出す。盤面で場所を選んでいるときは、名前と費用だけの細い札にする */
  const mini = !hoverCard; el.classList.toggle('mini', mini);
  setHTML(el, `<div class="hd"><span class="ic">${d.icon}</span><b>${d.name}</b><span class="cost">${costHTML(S.costOf(s, id))}${workHTML(S.workNeed(s, id))}</span></div>${mini ? '' : `${d.tip ? `<p class="tipline">${d.tip.split('。')[0]}。</p>` : ''}<div class="ks">${defChips(d).map((c) => `<span class="k">${c.split('|')[0]}</span>`).join('')}</div>`}`);
  const btn = document.querySelector(`#builds [data-b="${id}"]`);
  if (btn) {
    const r = btn.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left + r.width / 2 - el.offsetWidth / 2)) + 'px';
    el.style.bottom = innerHeight - r.top + 10 + 'px';
  }
}

/** 雇うと食料が底をつく（残りが住民の30秒ぶんに満たない）か */
/** 兵の小屋の数（＝そろえられる兵の数） */
const garN = () => { let n = 0; for (const k in s.st.counts) if (B[k] && B[k].gar) n += s.st.counts[k]; return n; };
/** 右の一覧：🏘️ 建物の数 ／ 📦 資源の出どころ。上の切り替えで替える。押すと、その建物へ画面が動く */
const TALLY = '300y-tally'; let tally = { tab: 'bld', open: innerWidth > 720, ...(readJSON(TALLY) || {}) }, tallyAt = {};
function renderTally() {
  const el = $('#tally'); if (!el) return;
  el.classList.toggle('shut', !tally.open); document.body.classList.toggle('tallyOpen', tally.open);
  for (const b of el.querySelectorAll('[data-tally]')) { const on = tally.open && b.dataset.tally === tally.tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('#tallyShut').textContent = tally.open ? '閉じる' : '開く'; $('#tallyShut').setAttribute('aria-label', tally.open ? '一覧をたたむ' : '一覧をひらく');
  if (!tally.open) return;
  const row = (id, n, v, cls = '') => { const d = B[id]; return `<button class="tr ${cls}" data-goto="${id}"><span class="ic">${d.icon}</span><span class="nm">${d.name}</span>${n > 1 || v == null ? `<span class="n">×${n}</span>` : ''}${v == null ? '' : `<b class="${v < 0 ? 'down' : 'up'}">${sgn(v)}</b>`}</button>`; }, sgn = (v) => (v < 0 ? '−' : '+') + fmtRate(Math.abs(v));
  let h = '';
  if (tally.tab === 'bld') {
    const n = {}, wip = {}; for (const b of s.b) { if (!b || b.part || B[b.id].part) continue; if (b.id === 'site') wip[b.of] = (wip[b.of] || 0) + 1; else n[b.id] = (n[b.id] || 0) + 1; }
    for (const c in CATS) { const ids = Object.keys(B).filter((k) => B[k].cat === c && n[k]); if (!ids.length) continue; h += `<div class="th"><span>${CATS[c].icon} ${CATS[c].name}</span><b>${ids.reduce((a, k) => a + n[k], 0)}</b></div>` + ids.sort((a, b) => n[b] - n[a]).map((k) => row(k, n[k])).join(''); }
    const w = Object.keys(wip); if (w.length) h += `<div class="th"><span>🔨 建設中</span><b>${w.reduce((a, k) => a + wip[k], 0)}</b></div>` + w.map((k) => row(k, wip[k], null, 'wip')).join('');
  } else {
    if (s.techs.bronze || s.st.iron) h += `<div class="th iron"><span>🔩 鉄</span><b class="${s.st.iron ? 'up' : 'down'}">${s.st.iron ? `産地 ${s.st.iron}` : 'とれない'}</b></div>`;
    const o = S.incomeOf(s), etc = { tax: ['👥', '住民の税'], eat: ['👥', '住民の食事'], keep: ['🛠️', '維持費'] };
    for (const r in RES) { const e = o[r]; if (!e) continue;
      h += `<div class="th res" data-res="${r}"><span>${RES[r].icon} ${RES[r].name}</span>${s.full?.[r] ? '<em>満杯</em>' : ''}<b class="${e.net < -0.005 ? 'down' : 'up'}">${sgn(e.net)}/秒</b></div>` + e.src.map(([k, n, v]) => (etc[k] ? `<div class="tr" data-etc="${k}"><span class="ic">${etc[k][0]}</span><span class="nm">${etc[k][1]}</span><b class="${v < 0 ? 'down' : 'up'}">${sgn(v)}</b></div>` : k.startsWith('use:') ? row(k.slice(4), n, v) : row(k, n, v, v < 0.005 ? 'idle' : ''))).join(''); }
  }
  setHTML($('#tallyList'), h || '<p class="none">まだ何もない</p>');
  tallyTip();
}
/** 一覧にマウスを重ねると出る内訳。建物＝何を生み、何を使うか ／ 資源＝どの建物から入り、何に出ていくか */
let tipOn = null;
function tallyTip() {
  const el = $('#tallyTip'), row = tipOn && tally.open && $('#tallyList').querySelector(tipOn);
  if (!row || !s) { el.hidden = true; return; }
  const d = row.dataset, sg = (v) => (v < 0 ? '−' : '+') + fmtRate(Math.abs(v)), amt = (v, u = '/秒') => `<b class="${v < 0 ? 'down' : 'up'}">${sg(v)}${u}</b>`;
  const line = (ic, nm, val, sub = '', w = null) => `<div class="tl"><span class="ic">${ic}</span><span class="nm">${nm}${sub ? `<small>${sub}</small>` : ''}</span>${val}${w == null ? '' : `<i style="width:${Math.max(2, Math.round(w * 100))}%"></i>`}</div>`;
  let h = '';
  if (d.res) {
    const r = d.res, e = S.incomeOf(s)[r]; if (!e) { el.hidden = true; return; }
    const name = { tax: ['👥', '住民の税'], eat: ['👥', '住民の食事'], keep: ['🛠️', '塔・倉庫・兵の維持費'] }, inn = e.src.filter((q) => q[2] > 0.0005), out = e.src.filter((q) => q[2] < -0.0005).reverse(), idle = e.src.filter((q) => Math.abs(q[2]) <= 0.0005 && !name[q[0]]), sum = (a) => a.reduce((x, q) => x + q[2], 0);
    const list = (a) => { const T = sum(a) || 1; return a.map(([k, n, v]) => { const id = k.replace('use:', ''), q = name[k] || [B[id].icon, B[id].name + (n > 1 ? ` ×${n}` : '')]; return line(q[0], q[1], amt(v), `${Math.round(v / T * 100)}%${n > 1 ? `・1軒 ${sg(v / n)}` : ''}`, v / T); }).join(''); };
    h = `<div class="tt">${RES[r].icon} ${RES[r].name}<em>${fmt(s.res[r])}${r === 'know' ? '' : ` / ${fmt(s.st.store)}`}</em></div>`;
    h += `<div class="ts"><span>入ってくる</span>${amt(sum(inn))}</div>${inn.length ? list(inn) : '<p>いま生んでいる建物はない</p>'}`;
    if (out.length) h += `<div class="ts"><span>出ていく</span>${amt(sum(out))}</div>${list(out)}`;
    h += `<div class="ts net"><span>差し引き</span>${amt(e.net)}</div>`;
    if (s.full?.[r]) h += '<p class="warn">倉庫が満杯。上限を超えた分は捨てられている</p>';
    if (idle.length) h += `<p class="warn">止まっている：${idle.map(([k]) => B[k.replace('use:', '')].icon + B[k.replace('use:', '')].name).join('、')}</p>`;
  } else if (d.etc) {
    const T = { tax: ['👥 住民の税', `人口 ${Math.floor(s.pop)} 人から集まる。人が増えるほど増える`], eat: ['👥 住民の食事', `人口 ${Math.floor(s.pop)} 人が食べる。1人あたり毎秒 0.15`], keep: ['🛠️ 維持費', '塔・倉庫・兵を保つための支払い'] }[d.etc]; h = `<div class="tt">${T[0]}</div><p>${T[1]}</p>`;
  } else {
    const id = d.goto, def = B[id], wip = row.classList.contains('wip');
    if (wip) { const L = s.b.filter((b) => b && b.id === 'site' && b.of === id).map((b) => S.siteInfoOf(b)); h = `<div class="tt">${def.icon} ${def.name}<em>建設中 ×${L.length}</em></div>` + L.slice(0, 6).map((q) => line('🔨', q.wait ? '順番待ち' : q.walking ? '職人が向かっている' : `${Math.round(q.p * 100)}%`, `<b>⏳${q.left}秒</b>`)).join(''); }
    else {
      const L = s.b.filter((b) => b && !b.part && b.id === id), n = L.length || 1, make = {}, use = {}; let eff = 0, happy = 0, defs = 0, home = 0;
      for (const b of L) { const o = S.outputOf(s, b); for (const r in o) make[r] = (make[r] || 0) + o[r]; for (const r in def.cons || {}) use[r] = (use[r] || 0) - def.cons[r] * (b.eff || 0); eff += b.eff ?? 1; if (def.happy) happy += def.happy * b.eff * (b.aud ? b.aud.mult : 1); if (def.defense) defs += def.defense * b.eff; if (def.housing) home += def.housing * (def.fixed ? 1 : b.m); }
      const each = (v) => (n > 1 ? `1軒 ${sg(v / n)}` : ''), works = def.workers || def.need != null || def.power < 0 || def.cons;
      h = `<div class="tt">${def.icon} ${def.name}<em>×${L.length}</em></div>`;
      const a = Object.keys(make).map((r) => line(RES[r].icon, RES[r].name, amt(make[r]), each(make[r]))).join(''), c = Object.keys(use).map((r) => line(RES[r].icon, RES[r].name, amt(use[r]), each(use[r]))).join('');
      if (a) h += `<div class="ts"><span>生んでいる</span></div>${a}`;
      if (c) h += `<div class="ts"><span>使っている</span></div>${c}`;
      let x = ''; const one = (v) => String(Math.round(v * 10) / 10);
      if (home) x += line('🏠', '住める人数', `<b>${Math.round(home)}人</b>`); if (happy) x += line('😊', '幸福', `<b class="${happy < 0 ? 'down' : 'up'}">${happy < 0 ? '−' : '+'}${one(Math.abs(happy))}</b>`); if (defs) x += line('🛡️', '防御', `<b class="up">+${one(defs)}</b>`);
      if (def.power) x += line('⚡', '電力', `<b class="${def.power < 0 ? 'down' : 'up'}">${def.power < 0 ? '−' : '+'}${Math.abs(def.power) * n}</b>`); if (def.store) x += line('📦', '倉庫の上限', `<b class="up">+${fmt(def.store * n)}</b>`); if (def.workers) x += line('👷', '働き手の枠', `<b>${def.workers * n}人</b>`); if (def.tw) x += line('🎯', '敵を撃つ', '');
      if (x) h += `<div class="ts"><span>${a || c ? 'ほかの効き目' : '効き目'}</span></div>${x}`;
      if (!a && !c && !x) h += '<p>資源は生まない</p>';
      if (works) h += `<div class="ts net"><span>稼働</span><b class="${eff / n < 0.5 ? 'down' : 'up'}">${Math.round(eff / n * 100)}%</b></div>`;
    }
  }
  setHTML(el, h); el.hidden = false;
  const p = $('#tally').getBoundingClientRect(), q = row.getBoundingClientRect(), w = el.offsetWidth, t = el.offsetHeight;
  el.style.left = Math.max(6, p.left - w - 8) + 'px'; el.style.top = Math.max(6, Math.min(innerHeight - t - 6, innerWidth <= 720 ? p.top - t - 6 : q.top - 8)) + 'px';
}
{ const L = $('#tallyList'), key = (e) => { const t = e.target.closest?.('[data-goto],[data-res],[data-etc]'); if (!t) return null; const d = t.dataset; return d.res ? `[data-res="${d.res}"]` : d.etc ? `[data-etc="${d.etc}"]` : `[data-goto="${d.goto}"]${t.classList.contains('wip') ? '.wip' : ':not(.wip)'}`; }, set = (k) => { if (k !== tipOn) { tipOn = k; tallyTip(); } };
  L.addEventListener('pointerover', (e) => set(key(e))); L.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') set(null); }); L.addEventListener('scroll', () => tallyTip(), { passive: true });
  L.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) set(key(e)); }); L.addEventListener('focusout', () => set(null));
  addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#tallyList')) set(null); }); }
$('#tally').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t || !s) return; const d = t.dataset;
  if (d.tally) { tally.open = !(tally.open && tally.tab === d.tally && innerWidth <= 720); tally.tab = d.tally; $('#tallyList').scrollTop = 0; }
  else if (t.id === 'tallyShut') tally.open = !tally.open;
  else if (d.goto) { const at = []; s.b.forEach((b, i) => { if (b && (t.classList.contains('wip') ? b.of : b.id) === d.goto) at.push(i); }); if (!at.length) return; const k = (tallyAt[d.goto] = ((tallyAt[d.goto] ?? -1) + 1) % at.length); sfx.click(); view.focus((at[k] % s.w) + 0.5, ((at[k] / s.w) | 0) + 0.5); view.popIcon(at[k], B[d.goto].icon); return; }
  sfx.click(); writeJSON(TALLY, tally); renderTally();
});
function renderInfo() {
  const el = $('#info');
  const b = sel && s.b[sel.y * s.w + sel.x];
  el.hidden = !b;
  document.body.classList.toggle('infoOpen', !!b);
  // 選んだ塔の射程を地面に出す（建設中のプレビューが優先）
  if (!hoverRange) { if (b && B[b.id].gun) view.showRange(sel.x, sel.y, Bt.gunOf(s, b.id).r, true);   /* 集落・城・開拓地：その建物の場所と、その建物の射程 */ else if (b && B[b.id].well) view.showRange(sel.x, sel.y, Bt.WELL_R + 0.5, true); else if (b && b.id === 'campfire') view.showRange(sel.x, sel.y, Dz.WARM_R + 0.5, true); else if (b && B[b.id].power > 0) view.showRange(sel.x, sel.y, S.GRID_R, true); else if (b && B[b.id].tw) { const tr = Bt.towerRange(s, B[b.id], sel.x, sel.y); view.showRange(sel.x, sel.y, tr.r, tr.r >= B[b.id].tw.r); } else view.showRange(0, 0, null); }
  if (!b) { sel = null; return; }
  const d = B[b.id], out = S.outputOf(s, b), up = S.upgradeInfo(s, sel.x, sel.y);
  const chips = [];
  if (B[b.id].tw) { const k = Bt.defBoost(s); if (k > 1.001) chips.push(`💥 威力 +${Math.round((k - 1) * 100)}%|防御の値のぶん、塔の与える傷が増えている`); }
  { const g = Bt.garrisonOf(s, sel.y * s.w + sel.x); if (g) chips.push(g.unit ? `${UNITS[g.type].icon} ${UNITS[g.type].name} 体力 ${Math.ceil(g.unit.hp)}/${Bt.unitMaxHp(s, g.unit)}|この小屋の兵と、その体力` : `${UNITS[g.type].icon} ${UNITS[g.type].name}は あと${g.wait || 1}秒で戻る|兵は倒れている。この秒数で戻る`); if (g && Bt.restNear(s, sel.x, sel.y)) chips.push('🔥 早く戻る|焚き火のそば。倒れた兵が半分の時間で戻る'); }
  { const si = S.siteInfoOf(b); if (si) chips.push(`${B[si.of].icon} ${B[si.of].name}|建てている建物`, si.wait ? '💤 順番待ち|職人の手がふさがっている。空きしだい始まる' : si.walking ? '🚶 向かっている|職人が集落からここへ歩いている' : `🔨 工事 ${Math.round(si.p * 100)}%|工事の進み`, `⏳ あと${si.left}秒|建つまでの残り秒数`, `👷 職人の組 ${S.crewBusy(s)}/${S.crewCap(s)}|働いている職人の組 / 職人の組の数。組の数だけ同時に建てられる`); }
  for (const r in out) chips.push(`${RES[r].icon} ${RES[r].name} +${fmtRate(out[r])}/秒|いま 1 秒あたりに生む${RES[r].name}（効率を掛けたあと）`);
  if (d.happy) chips.push(`😊 幸福 +${Math.round(d.happy * b.eff * (b.aud ? b.aud.mult : 1))}${b.aud && b.aud.n ? `（家${b.aud.n}軒）` : ''}|いま上げている幸福。家の数は効き目の届く家の数で、多いほどよく効く`);
  if (d.defense) chips.push(`🛡️ 防御 +${Math.round(d.defense * b.eff)}|いま上げている防御`);
  if (d.power > 0) chips.push(`⚡ 発電 +${d.power}|生んでいる電力。丸い範囲の建物に届く`);
  chips.push(...fxK(d.fx));
  const pm = b.m / (1 + S.boostBy(b, 'out'));   /* 場所の効率は、強化のぶんを除いて見せる */
  /* 下の帯：左に絵、中に名前と数字、右に操作 */
  let h = `<div class="pt">${d.icon}</div><div class="bd"><div class="hd"><b>${d.name}</b><small>${ERAS[d.era].name}${CATS[d.cat] ? '・' + CATS[d.cat].name : ''}</small></div>`;
  if (d.workers || d.need != null || d.power < 0 || d.cons) h += `<div class="eff"><i style="width:${Math.round(b.eff * 100)}%" class="${b.eff < 0.5 ? 'low' : ''}"></i></div>`;
  h += `<div class="ks">${chipsHTML(chips)}${Math.abs(pm - 1) > 0.001 ? `<span class="k ${pm > 1 ? 'plus' : 'minus'}" data-tip="x:この場所での効率。地形・となりの建物・道などを掛け合わせた倍率">📍 場所の効率 ×${pm.toFixed(2)}</span>` : ''}${b.calm === 'calm' ? `<span class="k plus" data-tip="x:まわり 8 マスに市場や工場がなく静か。効き目が上がっている">🌿 静かな場所 +${Math.round(S.CALM.bonus * 100)}%</span>` : b.calm === 'noisy' ? '<span class="k minus" data-tip="x:となりに市場や工場があってさわがしい。静けさの効き目がつかない">🔊 さわがしい</span>' : ''}${b.supply ? `<span class="k plus" data-tip="x:となりの仕入れ先から直に届いている。1 軒ごとに産出が増える（2 軒まで）">📦 仕入れ先がとなり +${Math.round(S.SUPPLY.per * b.supply * 100)}%</span>` : ''}${b.head ? `<span class="k plus" data-tip="x:橋のたもと。人の行き来が集まり、商いの産出が増えている">🌉 橋のたもと +${Math.round(S.BRIDGEHEAD * 100)}%</span>` : ''}${b.view ? `<span class="k plus" data-tip="x:水辺か山まで見通せる眺めのよい家。住める人数が増えている。あいだに背の高い建物が建つと失う">👁️ ${b.view === 'water' ? '水辺' : '山'}の眺め +${Math.round(S.VIEW.home * 100)}%</span>` : ''}${b.shade ? `<span class="k minus" data-tip="x:南側の背の高い建物の日陰に入っている。効率が下がっている">🌥️ 日陰 −${Math.round(S.SHADE.cut * 100)}%</span>` : ''}${b.street ? `<span class="k plus" data-tip="x:道のとなり。人通りが多く、効き目が上がっている">🛣️ 道ばた +${Math.round(S.STREET[b.street.kind] * 100)}%</span>` : ''}${b.dist ? `<span class="k plus" data-tip="district">${S.DISTRICT[b.dist.k].icon} ${S.DISTRICT[b.dist.k].name} ×${b.dist.n} +${Math.round(b.dist.add * 100)}%</span>` : ''}${b.rd && b.rdd >= 0 ? `<span class="k" data-tip="road">🛣️ 道 +${Math.round(S.roadBonus(b.rdd) * 100)}%</span>` : ''}${d.housing && !d.fixed ? `<span class="k" data-tip="x:いま住める人数（置き場所の効率を掛けたあと）">🏠 ${Math.round(d.housing * b.m)}人住める</span>` : ''}${(d.cat === 'house' || festive(d)) && onRoute(sel.x, sel.y) ? `<span class="k plus" data-tip="parade">🏮 行列の沿道</span>` : ''}${d.cat === 'house' && nearSlab(sel.x, sel.y) ? '<span class="k plus" data-tip="slab">🖼️ 石板のそば</span>' : ''}${Bt.fireRisk(s, d, sel.x, sel.y) ? `<span class="k minus" data-tip="fire">🔥 火事の危険 ${Bt.fireRisk(s, d, sel.x, sel.y)}</span>` : ''}${d.tw ? (() => { const tr = Bt.towerRange(s, d, sel.x, sel.y); return `<span class="k ${tr.r > d.tw.r ? 'plus' : tr.r < d.tw.r ? 'minus' : ''}" data-tip="range">🎯 射程 ${tr.r.toFixed(1)}${((w) => (w.length ? `（${w.join('・')}）` : ''))([tr.mt && '山', tr.fo && '森', tr.wl && '壁', tr.add && '強化'].filter(Boolean))}</span>`; })() : ''}${b.led ? '<span class="k plus" data-tip="led">🧑‍🔬 航の指導</span>' : ''}${b.hp != null ? `<span class="k minus" data-tip="x:残りの耐久。0 になると壊れる。敵がいなくなると少しずつ直る">🧱 残りの耐久 ${fmt(Math.max(0, b.hp))}</span>` : ''}</div></div><div class="acts">`;
  if (up) {
    h += `<button data-act="up" class="${up.ok ? '' : 'na'}">⬆ ${B[up.to].icon}<em>${B[up.to].name}へ改築</em><span class="cost">${costHTML(up.cost)}${workHTML(up.work)}</span></button>`;
  }
  if (d.gar && Bt.garrisonOf(s, sel.y * s.w + sel.x)?.unit) h += `<button data-act="gounit" data-tip="gounit">${UNITS[d.gar].icon}<em>兵を選ぶ</em></button>`;
  if (b.id === 'site' && b.wait) h += '<button data-act="rush" data-tip="rush">⏫<em>先に建てる</em></button>';
  if (!d.fixed) h += '<button data-act="demolish" class="danger">🧨<em>撤去</em></button>';
  setHTML(el, h + '<button class="ibtn sm x" data-act="close">閉じる</button></div>' + boostHTML(b, sel.y * s.w + sel.x));
}
/* 建物の強化：題名（矢の先鋭化など）・効き目・ランク（いま／いちばん上）・次の費用か足りない条件 */
const boostAmt = (k, n) => { const q = S.BOOST.kinds[k]; return q.unit ? `+${(q.per * n).toFixed(1)}${q.unit}` : `+${Math.round(q.per * n * 100)}%`; };
const boostWhy = (q) => ({ era: `${ERAS[q.era]?.icon} ${eraTitle(q.era)}から`, iron: '🔩 鉄の産地が要る', print: '📖 印刷の技術が要る', cost: '資源が足りない' })[q.why];
function boostHTML(b, i) {
  const ks = S.boostKinds(b.id), top = S.BOOST.max; if (!ks.length) return '';
  return `<div class="bst">${ks.map((k) => {
    const q = S.boostInfo(s, i, k), d = S.BOOST.kinds[k], [icon, name] = BOOST_NAME[b.id]?.[k] || [d.icon, d.name], lack = q.why && q.why !== 'cost';
    const tip = `<b>${name}</b>（${d.eff}）<br>${d.tip}。この建物だけに効く。<br>${Array.from({ length: top }, (_, n) => `ランク${n + 1}：${boostAmt(k, n + 1)}${n + 1 === q.lv ? '（いま）' : ''}`).join('<br>')}${lack ? `<br>次のランクは、${boostWhy(q)}` : ''}`;
    return `<button data-boost="${k}" class="${q.max ? 'full' : q.ok ? '' : 'na'}" data-tip="x:${escA(tip)}"><span class="bi">${icon}</span><span class="bt"><b>${name}</b><small>${d.eff} ${q.max ? `<em>${boostAmt(k, q.lv)}</em>` : `${q.lv ? `${boostAmt(k, q.lv)} → ` : ''}<em>${boostAmt(k, q.lv + 1)}</em>`}</small></span><span class="br"><span class="rk">ランク <b>${q.lv}</b> / ${top}</span><span class="pp">${Array.from({ length: top }, (_, n) => `<i class="${n < q.lv ? 'on' : ''}"></i>`).join('')}</span></span><span class="bc">${q.max ? '✔ 最大ランク' : lack ? boostWhy(q) : `<span class="cost">${costHTML(q.cost)}</span>`}</span></button>`;
  }).join('')}${skillHTML(i)}</div>`;
}
/** 兵の技の札：名前・効き目・覚えるのに要る鉱脈と費用。鉱脈の印は、選んでいるあいだ地図にも出る */
function skillHTML(i) {
  const q = S.skillInfo(s, i); if (!q) return ''; const K = SKILL[q.k], v = q.ore && VEIN[q.ore];
  const tip = `<b>${K.icon} ${K.name}</b><br>${K.tip}。<br>戦いのとき、${K.cd} 秒ごとに自分で使う。${v ? `<br>覚えるには、${v.icon} ${v.name}のとなりで ⛏️ 石切り場を動かしていること。覚えたあとは、掘れなくなっても忘れない` : '<br>鉱脈がなくても覚えられる'}。<br>兵の種類が変わる改築をすると、覚えなおしになる`;
  return `<button data-skill="1" class="sk ${q.done ? 'full' : q.ok ? '' : 'na'}" data-tip="x:${escA(tip)}"><span class="bi">${K.icon}</span><span class="bt"><b>技：${K.name}</b><small>${K.tip}</small></span><span class="br"><span class="rk">⏱️ ${K.cd}秒ごと</span></span><span class="bc">${q.done ? '✔ 覚えた' : q.why === 'ore' ? `🔒 ${v.name}を石切り場で掘る` : `${v ? `<span class="ore">${v.icon}${v.name}あり</span> ` : ''}<span class="cost">${costHTML(q.cost)}</span>`}</span></button>`;
}

function renderAll() {
  renderTop(); renderCrisis(); renderRaid(); renderDis(); renderArmy(); renderSide(); renderBar(); renderInfo(); renderTally();
  if (!$('#tech').hidden) renderTree();
  renderCoach();
}

/* 壊された建物の一覧：右上の通知のいちばん上に、長めに残す。同じ名前はまとめ、押すとその場所へ動く */
const LOST_KEEP = 60, LOST_ROWS = 6; let lost = [];
function addLost(e) {
  const def = B[e.id]; if (!def) return;
  lost = lost.filter((q) => q.i !== e.y * s.w + e.x); lost.push({ i: e.y * s.w + e.x, x: e.x, y: e.y, id: e.id, name: def.name, burn: e.burn, age: 0 }); renderLost();
}
function lostStep(dt) {   /* 時計は、遊んでいるあいだだけ進む。建て直した場所は、一覧から外す */
  if (!lost.length) return;
  const sec = Math.floor(lost[0].age), n = lost.length; for (const q of lost) q.age += dt;
  lost = lost.filter((q) => q.age < LOST_KEEP && !s.b[q.i]);
  if (lost.length !== n || Math.floor(lost[0].age) !== sec) renderLost();
}
function renderLost() {
  const el = $('#lost'); el.hidden = !lost.length; if (!lost.length) { el.innerHTML = ''; return; }
  const by = new Map(); for (const q of lost.slice().reverse()) { const k = q.id + (q.burn ? '*' : ''), g = by.get(k); if (g) g.n++; else by.set(k, { q, n: 1 }); }
  const rows = [...by.values()], ago = (t) => (t < 5 ? 'いま' : `${Math.floor(t / 5) * 5}秒前`);
  const html = `<div class="lh"><span>🔥 壊された建物</span><b>${lost.length}</b><button data-lostx aria-label="一覧を閉じる">閉じる</button></div>` + rows.slice(0, LOST_ROWS).map(({ q, n }) => `<button class="lr" data-lost="${q.i}" style="opacity:${q.age > LOST_KEEP - 10 ? 0.65 : 1}"><span class="ic">${B[q.id].icon}</span><span class="nm">${q.name}${n > 1 ? `<b> ×${n}</b>` : ''}</span><small>${q.burn ? '焼失・' : ''}${ago(q.age)}</small></button>`).join('') + (rows.length > LOST_ROWS ? `<div class="lm">ほか ${rows.length - LOST_ROWS} 種類</div>` : '');
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
}

function toasts() {
  if (cin.active || !$('#lore').hidden || eraFlow === s) return;   /* 発明・時代の進化のあいだは、知らせをためておき、終わってから出す */
  for (const l of s.log) {
    if (l.n <= lastSeq) continue;
    lastSeq = l.n;
    if (l.icon === '🔥' && /(壊された|焼け落ちた)$/.test(l.msg)) continue;   /* 壊された建物は、一覧（#lost）のほうに残す */
    /* 同じ知らせが続いたら、1枚にまとめて ×n と数える */
    const same = $('#toasts').firstElementChild;
    if (same && !same.classList.contains('out') && same.dataset.key === l.icon + l.msg && l.kind !== 'story') { same.dataset.n = +(same.dataset.n || 1) + 1; same.querySelector('.cnt')?.remove(); same.insertAdjacentHTML('beforeend', `<b class="cnt"> ×${same.dataset.n}</b>`); continue; }
    const d = document.createElement('div');
    d.className = 'toast ' + l.kind; d.dataset.key = l.icon + l.msg;
    d.innerHTML = `<span class="ic">${l.icon}</span>${l.msg}`;
    if (l.icon === '📜') sfx.quest();
    if (l.icon === '🌾' && s.feast === l.t) { if (!parade()) { view.direct({ x: s.cx + 0.5, z: s.cy + 0.5 }, 8, 12, 1); setTimeout(() => sfx.festival(), 600); } view.stage.celebrate(30); view.fireworks(3); }
    if (l.icon === '🌾' && s.feast === l.t) tell('feast');
    if (l.icon === '🐫' && s.caravan) { tell('caravan'); sfx.caravan?.(); view.ambient.caravan(s); view.direct(view.ambient.lastCaravan, 5.5, 14, 1); s.caravan.at.forEach((i, k) => setTimeout(() => view.burst(i % s.w, (i / s.w) | 0, 5, '#ffd166'), k * 140)); }
    if (l.kind === 'story') { storyQ.push({ d, name: storyVoice(l) }); if (storyQ.length > 4) storyQ.shift(); storyNext(); continue; }
    $('#toasts').prepend(d);
    setTimeout(() => d.classList.add('out'), l.kind === 'era' ? 4200 : 3600);
    setTimeout(() => d.remove(), 4800);
  }
}

// ---------- 技術ツリー ----------
const NW = 244, NH = 124, CG = 50, RG = 12, PADX = 58, PADY = 50;
const nodePos = (t) => ({ x: PADX + t.col * (NW + CG), y: PADY + t.row * (NH + RG) });   /* 列は前提の深さ。時代とは対応しない */
function renderTree() {
  /* 見出し：研究に使うものだけ（知識、いま研究できる技術が求める資源、寿命）。いちばん安い技術にも足りないものは赤 */
  { const need = {}; let kMin = Infinity;
    for (const id in TECHS) { if (S.techState(s, id) !== 'ok') continue; kMin = Math.min(kMin, S.techCost(s, id)); const rc = S.techRes(s, id); for (const k in rc) need[k] = Math.min(need[k] ?? Infinity, rc[k]); }
    const chip = (k, min) => { const r = s.rate[k], cap = k === 'know' ? 0 : s.st.store; return `<span class="chip${s.res[k] < min ? ' zero' : ''}${cap && s.res[k] >= cap - 0.5 ? ' full' : ''}" data-tip="res:${k}">${RES[k].icon}<em>${RES[k].name}</em><b>${fmt(s.res[k])}</b>${cap ? `<small>/${fmt(cap)}</small>` : ''}${Math.abs(r) >= 0.05 ? `<i class="${r > 0 ? 'up' : 'down'}">${r > 0 ? '+' : ''}${fmtRate(r)}</i>` : ''}</span>`; };
    const lab = s.lab ? `<span class="chip lab" style="--lab:${Math.round((s.lab.t / s.lab.dur) * 100)}%" data-tip="x:研究中の技術と、終わるまでの時間。研究中でも、費用が足りていれば Shift+クリックで次を予約できる。">${TECHS[s.lab.id].icon}<b>${TECHS[s.lab.id].name}を研究中</b><small>あと${s.lab.dur - s.lab.t}秒</small>${(s.labQ || []).length ? `<i>予約 ${s.labQ.map((q) => TECHS[q.id].name).join('・')}</i>` : ''}</span>` : '';
    setHTML($('#techRes'), lab + '<small class="lb">手持ち</small>' + chip('know', kMin === Infinity ? 0 : kMin) + Object.keys(need).map((k) => chip(k, need[k])).join('') + `<span class="chip" data-tip="x:残りの寿命。知識が足りない技術は、⏳ の年数だけ寿命を払って研究できる。">⏳<em>寿命 あと</em><b>${S.yearsLeft(s)}</b><small>年</small></span>`); }
  const W = PADX * 2 + 8 * (NW + CG) - CG, H = PADY + 8 * (NH + RG) + 10;
  let svg = '', nodes = '', heads = '';
  /* 上の帯：時代ポイントの進み。どの技術でも点が入り、合計が次の数に届くと時代が進む */
  { const pts = S.eraPts(s), nx = s.era < ERAS.length - 1 ? ERA_PTS[s.era + 1] : null;
    heads = `<div class="eb" data-tip="x:時代ポイント。技術を研究するたびに、その技術の時代ポイントが入る。合計が次の時代の数に届くと、時代が進む。軍備は 2 点、経済と生産は 3 点、学問と医療は 4 点。">` + ERAS.map((e, i) => `<span class="es${i === s.era ? ' cur' : i > s.era ? ' fut' : ''}">${e.icon}<em>${e.name}</em><small>${ERA_PTS[i]}点</small></span>`).join('<i>›</i>') + `<b>時代ポイント ${pts}${nx != null ? ` / ${nx}　${ERAS[s.era + 1].name}まで あと ${Math.max(0, nx - pts)}` : ''}</b></div>`; }
  /* 上の3段が軍備、下の5段が内政。左の見出しは、横へ動かしても画面に残る */
  { const RH = NH + RG, zone = (k, r, n, box, title, txt, sub) => `<div class="wz ${k}" style="top:${PADY + r * RH - 6}px;height:${n * RH - (r ? 0 : 6)}px"></div><div class="wl ${k}" style="left:${PADX}px;top:${PADY + box * RH}px;width:${NW}px;height:${3 * RH - RG}px"><b>${title}</b><span>${txt}</span><small>${sub}</small></div>`;
    heads += zone('', 0, 3, 0, '⚔️ 軍備', 'この段を研究すると、<br>強い兵と塔が手に入る', '赤い札に、手に入る物の<br>名前が書いてある') + zone('civ', 3, 5, 5, '🏛️ 内政', '産出を増やし、<br>人を増やし、暮らしを守る', '札の右上の印が、<br>その研究で伸びるもの');
    heads = `<div class="lanes" style="height:${H}px;margin-bottom:${-H}px">${LANES.map(([ic, n], r) => `<div class="${r < 3 ? '' : 'civ'}" style="top:${PADY + r * RH}px;height:${NH}px"><i>${ic}</i><b>${n}</b></div>`).join('')}</div>` + heads; }
  const at = new Set(Object.values(TECHS).map((t) => `${t.col},${t.row}`));
  for (const t of Object.values(TECHS)) {
    const p = nodePos(t), st = S.techState(s, t.id), cost = S.techCost(s, t.id);
    for (const r of t.req || []) {
      const q = nodePos(TECHS[r]), x1 = q.x + NW, y1 = q.y + NH / 2, x2 = p.x, y2 = p.y + NH / 2, mx = (x1 + x2) / 2;
      /* 同じ段で、あいだに別の札があるときは、札のすき間を回る（裏を通すと、あいだの札から伸びた線に見える） */
      const a = TECHS[r], hop = a.row === t.row && Array.from({ length: t.col - a.col - 1 }, (_, n) => a.col + 1 + n).some((c) => at.has(`${c},${t.row}`)), yg = p.y - RG / 2, d = hop ? `M${x1},${y1} C${x1 + 28},${y1} ${x1 + 18},${yg} ${x1 + CG},${yg} L${x2 - CG},${yg} C${x2 - 18},${yg} ${x2 - 28},${y2} ${x2},${y2}` : `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      svg += `<path d="${d}" class="${s.techs[r] ? (st === 'done' ? 'done' : 'on') : ''}"/>`;
    }
    const got = Object.values(B).filter((d) => d.tech === t.id), arm = (d) => !!(d.gar || d.tw), ico = (d) => `<span class="u${d.cat === 'wonder' ? ' w' : ''}" title="${d.name}">${d.icon}${d.name}</span>`;
    const unl = got.map((d) => (t.war && arm(d) ? `<span class="arm" title="${d.name}">${d.icon} ${d.gar ? UNITS[d.gar].name : d.name}</span>` : ico(d))).join('');
    const gn = t.gain.map((k) => GAINS[k]), gain = `<span class="gn" data-tip="x:この研究で伸びるもの：${gn.map((g) => g.icon + g.name).join('、')}"><b>${gn[0].icon}${gn[0].name}</b>${gn.slice(1).map((g) => `<i>${g.name}</i>`).join('')}</span>`;
    const rc = S.techRes(s, t.id), can = st === 'ok' && s.res.know >= cost && S.canAfford(s, rc);
    const burn = st === 'done' ? '' : burnArm === t.id && S.canBurn(s, t.id) ? `<em class="burn go">⏳-${S.burnYears(s, t.id)}年 ?</em>` : S.canBurn(s, t.id) ? `<em class="burn">⏳${S.burnYears(s, t.id)}年でも可</em>` : '';
    nodes += `<button class="tn ${st}${can ? ' can' : ''}${t.war ? ' war' : ''}" data-tech="${t.id}" data-tip="tech:${t.id}" style="left:${p.x}px;top:${p.y}px;width:${NW}px;height:${NH}px;--fc:${gn[0].color}"><span class="hd"><span class="ic">${t.icon}</span><span class="nm">${t.name}</span>${gain}${st === 'done' ? '<span class="ck">✔</span>' : ''}</span>${st === 'done' ? '' : `${st === 'run' ? `<span class="row cost prog" style="--lab:${Math.round((s.lab.t / s.lab.dur) * 100)}%"><small>研究中</small><span class="c">⏱あと${s.lab.dur - s.lab.t}秒</span></span>` : st === 'wait' ? `<span class="row cost"><small>予約 ${s.labQ.findIndex((q) => q.id === t.id) + 1}</small><span class="c">⏱${S.techTime(s, t.id)}秒</span><em class="burn">押すと取り消し</em></span>` : `<span class="row cost"><small>コスト</small><span class="c${s.res.know < cost ? ' lack' : ''}">💡<em>知識</em>${fmt(cost)}</span>${costHTML(rc)}<span class="c tm">⏱${S.techTime(s, t.id)}秒</span>${burn}</span>`}`}<span class="row fx"><small>効果</small><span class="k pt" data-tip="x:時代ポイント。合計が次の時代の数に届くと、時代が進む。">時代 +${S.techPts(t.id)}点</span>${unl}${chipsHTML(S.fxChips(t.fx))}</span></button>`;
  }
  setHTML($('#tree'), `<div class="tw" style="width:${W}px;height:${H}px">${heads}<svg width="${W}" height="${H}">${svg}</svg>${nodes}</div>`);
}
function openTech() {
  $('#tech').hidden = false;
  renderTree();
  const cur = $('#tree .tn.can') || $('#tree .tn.ok');   /* いま研究できるいちばん左へ */
  if (cur) $('#tree').scrollLeft = cur.offsetLeft - 80;
}

/** 時代が進んだときの祝い（行列・花火・時代の絵・曲の切り替え・特性の選択） */
function celebrateEra() {
  /* 到達した年と、自己最速との差 */
  const e = s.era, ey = s.eraAt?.[e], eb = meta.eraAt?.[e], st = s, when = ey == null ? '' : `${ey}年目${eb != null && ey < eb ? `　自己最速 ▲${eb - ey}年` : ''}`;
  eraFlow = s; holdModal = Infinity; voice.stop(); hushWorld();   /* 発明の朗読はここで終える（映画の語りと重ねない） */
  /* 時の大河を次の時代へ渡る映画。終わったら、盤面でお祝い */
  const film = eraFilm(e, when), go = () => cin.play(film, { done: () => {
    if (s !== st) return;
    cin.lift(); voice.hush(); tidyRiver(); music.era(s.era); Bt.onEra(s); view.sync(s); renderAll(); save();
    /* 盤面が落ち着いてから体制を選ぶ。選ぶものが無ければ、そのままお祝いへ */
    holdModal = performance.now() + 1500; const best = ey != null && eb != null && ey < eb;
    if (s.pend[0]?.type === 'gov') eraBest = best; else setTimeout(() => s === st && eraParty(best), 1500);
  } });
  /* 舞台の用意が済んでいれば、すぐ映す。間に合っていなければ、盤面を止めて幕を下ろし、暗い間に仕上げる */
  if (prep.eraReady(e)) go(); else { curtain = true; closing(film, false, go); }
}
/** 時代の進化の順番：発明の窓 → 時代の映画 → 体制を選ぶ → お祝い。前の段が閉じるまで、次を出さない。eraFlow はその途中の盤面 */
let eraFlow = null, eraBest = false;
function eraParty(best = eraBest) {
  const st = s; eraFlow = null; eraBest = false; holdModal = performance.now() + 7000;   /* ほかの選択が残っていれば、お祝いを見たあとで */
  toasts(); view.fireworks(10); view.stage.celebrate(60); setTimeout(() => sfx.festival(), 900);
  if (best) setTimeout(() => { sfx.quest?.(); view.burst?.(s.cx, s.cy, 30, '#ffd166'); }, 700);
  setTimeout(() => { if (s === st && !s.over) parade(); }, 2600); hayashiAt = performance.now() + 7600;
}

// ---------- 技術の発明：主人公が、その技術の歴史（前半）と、この集落で何ができるようになるか（後半）を語る ----------
let loreAfter = null;
function showLore(id, after) {
  const t = TECHS[id], L = TECH_LORE[id];
  if (!L) { after && after(); return; }
  loreAfter = after || null;
  const unl = Object.values(B).filter((d) => d.tech === id), fx = fxWords(t.fx);
  const got = [...unl.map((d) => `<span class="chip">🔓 ${d.icon} ${d.name}</span>`), ...fx.map((w) => `<span class="chip">${w}</span>`)].join('');
  /* 後ろに 3D の場面（新しい建物が立ち上がる）。窓は下に寄せて、場面を隠さない */
  setHTML($('#loreBox'), `<div class="lcap"><div class="lring"><span>${t.icon}</span></div><div class="lttl"><div class="lera"><b>発明</b>${ERAS[t.era].icon} ${ERAS[t.era].name}</div><h2>${t.name}</h2></div><div class="lwhen">${L.when}</div></div><div class="lbody"><p class="ltext">${L.text}</p>${L.use ? `<p class="ltext luse">${L.use}</p>` : ''}${got ? `<div class="lgot">${got}</div>` : ''}<div class="lrow"><button class="cta" data-lore="ok">戻る</button></div></div>`);
  hushWorld(); cin.play(inventFilm(id, prep.take(id)), { quiet: true, bars: 0 });
  $('#lore').hidden = false;
  /* 発明の音と絵の出るところを先に聞かせてから、朗読を始める（朗読が始まるとほかの音は小さくなる） */
  if (voice.narrating) voice.narrate(id); else setTimeout(() => voice.narrate(id), 1400);
}
/** 窓を閉じる。朗読は止めない（続きは 🎙️ で飛ばせる） */
function closeLore() {
  if ($('#lore').hidden) return;
  $('#lore').hidden = true; cin.stop(); cin.lift();
  const f = loreAfter; loreAfter = null; if (f) f(); else if (s) toasts();
}
voice.onstate = () => { const b = $('#btnNarr'); b.hidden = !voice.nowId; /* いま読んでいる技術の印を添える */ b.innerHTML = voice.nowId && TECHS[voice.nowId] ? `🎙️<small>朗読 停止</small>` : '🎙️'; b.classList.toggle('on', !!voice.nowId); b.dataset.n = voice.queue.length || ''; music.battle(!!voice.nowId, 'voice'); sfx.duck(!!voice.nowId); };

// ---------- モーダル ----------
let holdModal = 0;
/** 導入の映画。見終えるか、飛ばすと始まる */
function showIntro() {
  if (cin.active && !cin.quiet) return;
  const st = s; hushWorld();
  const film = film0 || introFilm(view.renderer); film0 = null;
  cin.play(film, { firm: true, done: () => { if (s !== st) return; delete s.intro; cin.lift(1.6, settle(st)); landCard(2600); music.era(s.era); setTimeout(() => { if (s === st && s.era === 0) voice.tell('story_era_0'); }, 1600); renderAll(); save(); showPending(); } });
}
function showPending() {
  if (s.intro != null) return showIntro();
  if (performance.now() < holdModal || cin.active || !$('#lore').hidden) return;   /* 映画と発明の窓が閉じるまで待つ */
  const v = S.pendingView(s);
  $('#modal').hidden = !v;
  if (!v) return;
  let h = '';
  if (v.type === 'perk') {
    h = `<div class="mh"><span class="big">${v.icon}</span>${v.gov ? `<b>${v.title}</b><small class="sub">${ERAS[GOVS[s.pend[0].opts[0]].era].icon} ${ERAS[GOVS[s.pend[0].opts[0]].era].name}の国のかたちを、1つ選ぶ</small>` : '<b>特性を1つ選ぶ</b><small class="sub">この回のあいだ、ずっと効く</small>'}</div><div class="opts">` + v.options.map((o, i) => `<button class="perkcard r${o.r}" data-opt="${i}"><span class="big">${o.icon}</span><b>${o.label}</b>${v.gov ? '' : `<span class="rar">${RARITY[o.r].name}</span>`}${o.fx && fxWords(o.fx).length && !o.fx.rule ? '' : `<div class="ks">${chipsHTML(o.chips)}</div>`}${o.fx && fxWords(o.fx).length ? `<small class="fxw">${fxWords(o.fx).join('<br>')}</small>` : ''}</button>`).join('') + '</div>';
  } else {
    h = `<div class="mh ${v.ok ? 'good' : 'bad'}"><span class="big">${v.icon}</span><b>${v.title}</b></div><p class="mdesc">${v.desc || ''} ${v.ok ? '乗り切った。' : '足りなかった。下の分を失う。'}</p><div class="res ${v.ok ? 'ok' : 'ng'}"><span class="big">${v.ok ? '✔' : '✖'}</span><span>${v.stat} ${STAT_NAME[v.stat] || ''} ${fmt(v.val)}（必要 ${fmt(v.need)}）</span></div><div class="ks ctr">${chipsHTML(v.loss, v.ok ? 'plus' : 'minus')}</div><div class="opts"><button class="opt" data-opt="0">ゲームに戻る</button></div>`;
  }
  const key = JSON.stringify(s.pend[0]) + s.pend.length;
  if ($('#modalBox').dataset.key !== key) {
    $('#modalBox').dataset.key = key;
    $('#modalBox').innerHTML = h;
    if (v.type === 'crisis') { sfx.crisis(v.ok); if (v.ok) { view.fireworks(4); view.stage.celebrate(30); setTimeout(() => sfx.festival(), 1800); } else view.shake(0.7); }
    else if (v.type === 'perk') sfx.good();
    else sfx.click();
  }
}

/** 結末の幕：暗くなった画面の裏で最初の舞台を用意し、できてから映す（映ってから止まらないように）。lit：もう光で覆ってある */
let curtain = false, closed = null;   /* closed：幕を下ろしている世界（二度は始めない） */
async function closing(film, lit, go, line = '') {   /* line：支度に数秒かかるとき、暗がりに静かに出す一文 */
  const st = s, wait = (ms) => new Promise((q) => setTimeout(q, ms)), set = film[0].set, ch = new MessageChannel(), next = () => new Promise((q) => { ch.port1.onmessage = q; ch.port2.postMessage(0); }); let d = null, w = null, since = 0;
  if (!lit) { d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000;opacity:0;transition:opacity .8s ease'; document.body.appendChild(d); d.offsetWidth; d.style.opacity = '1'; }
  const dark = performance.now() + (lit ? 500 : 850), left = () => dark - performance.now();   /* 暗く（光が濃く）なりきる時刻 */
  try {
    /* 暗くなっていく間は短く、なりきったら長めに区切って作る */
    patient.on = true; if (set.step) for (let t = performance.now(); !set.step();) { if (set.hold) { await set.hold; t = performance.now(); } const fading = left() > 0; if (performance.now() - t > (fading ? 7 : 40)) { await (fading ? new Promise(requestAnimationFrame) : next()); if (!fading) { curtain = true; if (line && !w) { w = document.createElement('p'); w.className = 'veilsay'; w.textContent = line; document.body.appendChild(w); since = performance.now(); } } t = performance.now(); } }
    if (left() > 0) await wait(left()); curtain = true;
    await cin.warm(film); if (w) await wait(Math.max(0, 2600 - (performance.now() - since)));   /* 読み終わる前に消さない */
  } catch (e) { console.warn('closing', e); }
  patient.on = false; if (left() > 0) await wait(left()); ch.port1.close(); curtain = false; closed = null; if (s === st) go();   /* 待つ間にタイトルへ戻っていたら、映さない */
  if (d) { d.style.pointerEvents = 'none'; d.style.transition = 'opacity .3s ease'; d.style.opacity = '0'; setTimeout(() => d.remove(), 350); }
  if (w) { w.classList.add('off'); setTimeout(() => w.remove(), 1100); }   /* 明けていく絵に溶けて消える */
}
function showEnd() {
  if (closed === s) return; closed = s;
  const sc = S.score(s), win = s.over === 'win';
s.endSaid = 1;
  // 時代ごとの自己最速（到達した年）と比べる。記録の更新は一度だけ
  const prevBest = (s.recBase ||= [...(meta.eraAt || [])]);
  const end = win ? { ...STORY.win, text: (STORY.winBy.find(([y]) => S.age(s) < y) || [0, STORY.win.text])[1] } : { text: s.over === 'time' ? STORY.time[s.era] : STORY.lose };
  // 寿命が尽きた結末：花のついた石板が残っていれば、一文そえる
  if (s.over === 'time' && (s.mementos || []).some((m) => memStage(m) > 0)) end.text += ' ' + STORY.timeSlab;
  /* この世界に残したもの：いちばん目立つもの1つを一文で（負けた結末にはそえない） */
  if (s.over !== 'lose') { const c = { canal: 0, district: 0, wonder: 0, grid: 0, wall: 0 };
    for (const b of s.b) { if (!b) continue; const d = B[b.id]; if (b.wet) c.canal += 0.5; if (b.dist) c.district += 0.6; if (d.cat === 'wonder') c.wonder += 3; if (d.power < 0 && !b.nowire && s.st.powerS > 0) c.grid += 1; if (d.wall) c.wall += 0.25; }
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (top[1] >= 2) end.text += ' ' + STORY.legacy[top[0]]; }
  if (!s.scored) {
    s.scored = true;
    meta.lp += sc.lp; meta.runs++; meta.best = Math.max(meta.best, sc.total);
    meta.eraBest = Math.max(meta.eraBest || 0, s.era);
    if (win) meta.fast = Math.min(meta.fast || 999, Math.ceil(S.age(s)));
    if (win) meta.wins++;
    meta.eraAt = ERAS.map((_, i) => { const a = s.eraAt?.[i], b = prevBest[i]; return a == null ? b ?? null : b == null ? a : Math.min(a, b); });
    writeJSON(META, meta);
    localStorage.removeItem(SAVE);
  }
  /* 結末の映画。最後のカットの上に、結果の札を出す */
  const said = win ? (STORY.winBy.find(([y]) => S.age(s) < y) || [0, STORY.win.text])[1] : s.over === 'time' ? STORY.time[s.era] : STORY.lose, wi = STORY.winBy.findIndex(([y]) => S.age(s) < y);
  hushWorld(); $('#modal').hidden = true;
  const film = win ? winFilm(view.renderer, wi < 0 ? 1 : wi, s.era, said, S.age(s)) : s.over === 'time' ? timeFilm(s.era, said) : loseFilm(view.renderer, s.era, said);
  if (s.over === 'time') music.cue('title');   /* 支度のあいだの暗い画面を、無音にしない */
  return closing(film, win, () => cin.play(film, { onHold: () => showResult(end, win, sc, prevBest) }), s.over === 'time' ? STORY.timeVeil : '');
}
function showResult(end, win, sc, prevBest) {
  $('#modal').hidden = false;
  $('#modalBox').dataset.key = 'end';
  $('#modalBox').innerHTML = `<div class="story end"><p>${end.text}</p></div><div class="mh ${win ? 'good' : 'bad'}"><b>${ERAS[s.era].icon} ${ERAS[s.era].name} · ${Math.floor(S.age(s))}年目</b></div>
    <div class="tl">${(s.eraAt || [0]).map((y, i) => (y == null ? '' : `<span${i > 0 && prevBest[i] != null && y < prevBest[i] ? ' class="rec"' : ''}><i>${ERAS[i].icon}</i>${ERAS[i].name} ${y}年${i > 0 && prevBest[i] != null && y !== prevBest[i] ? `<small class="${y < prevBest[i] ? 'up' : 'dn'}">${y < prevBest[i] ? '▲' : '▼'}${Math.abs(y - prevBest[i])}</small>` : i > 0 && prevBest[i] == null ? '<small class="up">初</small>' : ''}</span>`)).join('')}</div>
    <div class="ks ctr">${sc.parts.map((p) => `<span class="k">${p.icon} ${p.name} ${fmt(p.v)}</span>`).join('')}</div>
    <div class="score"><em>得点</em>${fmt(sc.total)}<small>🏆 これまでの最高 ${fmt(meta.best)}</small></div>
    <div class="lp">⭐ 星 +${sc.lp}<small>　新しい指導者を選べるようになる</small></div>
    <div class="opts"><button class="opt" data-end="1">タイトルへ戻る</button></div>`;
  if (win) sfx.victory();
}

function showMenu() {
  $('#modal').hidden = false;
  $('#modalBox').dataset.key = 'menu';
  $('#modalBox').innerHTML = `<div class="mh"><b>メニュー</b></div>
    <div class="mstat"><span>指導者 <b>${LEADERS[s.leader].icon} ${LEADERS[s.leader].name}</b></span><span>難しさ <b>${DIFFS[s.diff].icon} ${DIFFS[s.diff].name}</b></span><span>地図の番号 <b>${s.seed}</b></span></div>
    ${matchMedia('(pointer: coarse)').matches ? '<div class="keys"><span><b>1本指でなぞる</b>地図を動かす</span><span><b>2本指でつまむ</b>近づく・離れる</span><span><b>2本指でひねる</b>向きを回す</span><span><b>「兵」を押して地面や敵をタップ</b>移動・攻撃</span></div>' : '<div class="keys"><span><b>画面の端・WASD キー</b>地図を動かす</span><span><b>ホイール</b>近づく・離れる</span><span><b>右ドラッグ</b>向きを回す</span><span><b>左ドラッグ</b>兵を囲んで選ぶ</span><span><b>右クリック</b>兵の移動・攻撃</span><span><b>右下の地図を右クリック</b>兵の移動</span><span><b>スペース</b>一時停止</span></div>'}
    <div class="opts"><button class="opt go" data-menu="resume">ゲームに戻る</button><button class="opt" data-menu="title">タイトルへ戻る<small>「つづきから」で再開できる</small></button><button class="opt danger" data-menu="quit">ゲームをやめる<small>ここで終わりにして結果を見る</small></button></div>
    <div class="gfx"><span>画質</span>${[['auto', '自動'], ['hi', '高画質'], ['lite', '軽い']].map(([k, n]) => `<button class="${(meta.gfx || 'auto') === k ? 'on' : ''}" data-gfx="${k}">${n}</button>`).join('')}<small>${{ auto: '重いときだけ少し粗くし、軽くなれば戻す', hi: 'いつも画面と同じ細かさで描く', lite: '粗くして、動きを優先する' }[meta.gfx || 'auto']}</small></div>`;
}

// ---------- タイトル ----------
function renderTitle() {
  music.title();
  setHTML($('#meta'), `<span class="chip">⭐星 <b>${meta.lp}</b></span><span class="chip">🏆最高点 <b>${fmt(meta.best)}</b></span><span class="chip">🚀帰還 <b>${meta.wins}回</b></span>${meta.runs ? `<span class="chip">${ERAS[meta.eraBest || 0].icon}到達 <b>${ERAS[meta.eraBest || 0].name}</b></span>` : ''}${meta.fast ? `<span class="chip">⏱最速 <b>${meta.fast}年</b></span>` : ''}${(meta.eraAt || []).some((y, i) => i > 0 && y != null) ? `<div class="tl rec">${meta.eraAt.map((y, i) => (i > 0 && y != null ? `<span><i>${ERAS[i].icon}</i>${ERAS[i].name} ${y}年</span>` : '')).join('')}</div>` : ''}`);
  setHTML($('#leaders'), Object.values(LEADERS).map((l) => {
    const own = meta.unlocked.includes(l.id);
    const chips = [...S.fxChips(l.fx), ...Object.keys(l.start).map((k) => `${RES[k].icon}${RES[k].name}+${l.start[k]}`), ...(l.perk ? ['🎁特性を1つ'] : [])];
    return `<button class="leader${meta.leader === l.id ? ' on' : ''}${own ? '' : ' locked' + (meta.lp >= l.cost ? ' buy' : '')}" data-leader="${l.id}"><span class="big">${l.icon}</span><b>${l.name}</b><div class="ks">${chipsHTML(chips)}</div>${own ? '' : `<span class="lock">🔒 星 ${l.cost} で選べる</span>`}</button>`;
  }).join(''));
  setHTML($('#diffs'), DIFFS.map((d, i) => `<button data-diff="${i}" class="${meta.diff === i ? 'on' : ''}">${d.icon} ${d.name}<small>得点×${d.score}</small></button>`).join(''));
  setHTML($('#tuts'), [[1, '🎓 チュートリアルあり'], [0, 'なし']].map(([v, n]) => `<button data-tut="${v}" class="${+meta.tut === v ? 'on' : ''}">${n}</button>`).join(''));
  const sv = readJSON(SAVE), bc = $('#btnContinue');
  bc.hidden = !(sv && sv.v === S.SAVE_V && !sv.over);
  if (!bc.hidden) bc.querySelector('span').textContent = `${ERAS[sv.era].icon} ${ERAS[sv.era].name}・寿命 あと${S.yearsLeft(sv)}年`;
}
/** 映画のあいだ、盤面の地の音を止める */
function hushWorld() { sfx.ambient({ active: false }); if (s) setHoverOff(); }
const setHoverOff = () => { view.setHover(null); $('#tip').hidden = true; $('#hint').hidden = true; };
/** タイトルの後ろで、八つの時代を空から渡っていく */
const titleFilmNow = () => titleFilm((e, y) => { const t = $('#titleYear'), h = `<b>${ERAS[e].name}</b>${y}`; if (t.dataset.h !== h) { t.dataset.h = h; t.innerHTML = h; } });
function playTitle() { if (!titleReady(0.01)) { airing = 1; document.body.classList.remove('air'); return; } airing = 0; cin.play(titleFilmNow(), { quiet: true, bars: 0, done: () => { if (!s) playTitle(); } }); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('air'))); }
/** 最初の街ができるまで、1コマに少しずつ組み立てる。題字とボタンは、そのあいだも動く */
let airing = 3;   /* 3 = 人の形を読み込み中。幕の裏の盤面は、誰にも見えないので描かない */
function airStep() {
  if (s) { airing = 0; return; } if (airing !== 1 || !titleReady(8)) return; airing = 2;
  cin.warm(titleFilmNow()).catch(() => {}).then(() => { if (airing === 2 && !s && !loading) playTitle(); });
}
function toTitle() {
  clearSmoke(); clearLights(); wasNight = null; view.auraExtra = []; view.showAura([], null); view.haul.reset(); view.stage.reset();
  setCine(false);   /* 眺めるモードのまま戻ると、カメラが消えた盤面を追い続ける */
  s = null; ending = false;
  $('#hud').hidden = true; $('#modal').hidden = true; $('#tech').hidden = true;
  $('#title').hidden = false;
  renderTitle(); playTitle();
}
// ---------- チュートリアル ----------
// go: 押してほしい場所（CSSセレクタ）を返す / done: 達成判定（無ければ「次へ」ボタン）
const buildStep = (c, id) => () => (cat !== c ? `#cats [data-cat="${c}"]` : tool !== id ? `#builds [data-b="${id}"]` : null);
const TUT = [
  { text: '下の「住居」から「テント」を選び、光っているマスをクリックして建てよう。職人が集落から歩いて来て建てるので、遠いほど時間がかかる。住居の数が人口の上限になる。', go: buildStep('house', 'tent'), count: 'tent' },
  { text: '次は食料。「食料」から「採集場」を建てよう。食料が尽きると人が去っていく。金色の大きなマスほど産出が多く、「おすすめ」の札が出た場所が一番よい。', go: buildStep('food', 'gatherer'), count: 'gatherer' },
  { text: '時間の進む速さはここで変えられる。「3倍」を押してみよう（Space キーで一時停止）。', go: () => '#speed [data-sp="3"]', done: () => speed >= 3 },
  { text: '💡知識が貯まったら、左下の「研究」を押して技術を研究しよう。まずは「石器」。研究には少し時間がかかる（開いているあいだは時間が止まるので、「閉じる」を押して待つ）。終わると新しい建物が解放される。', go: () => ($('#tech').hidden ? '#btnTech' : S.techState(s, 'tools') === 'run' ? '#tech [data-close]' : '#tree [data-tech="tools"]'), done: () => !!s.techs.tools },
  { text: '解放された「伐採所」を建てよう。森の隣にしか置けない。木材はほとんどの建設に使う。', go: () => (!$('#tech').hidden ? '#tech [data-close]' : buildStep('material', 'woodcutter')()), count: 'woodcutter' },
  { text: '左上の札は迫っている災厄。札の時間が 0:00 になると集落じゅうが吹雪に覆われ、建物がほとんど働かなくなる。食料を蓄え、🔥 焚き火を建物のそばに置いて備えよう。', go: () => '#crisis' },
  { text: 'ここが次の時代までの進み具合。技術を研究すると、その技術の時代ポイント（2〜4点）がたまり、そろうと自動で次の時代へ進む。どの技術から取るかで、進む速さと守りの固さが変わる。進むたびに国家の体制を選ぶ。', go: () => '#btnEra' },
  { text: 'これは依頼。達成すると報酬がもらえる。何を建てるか迷ったときの目安にもなる。', go: () => '#quest' },
  { text: '働き手が足りないときは、分野ごとに「停止・通常・残業」を切り替えて人手を回せる。', go: () => (cat !== 'food' ? '#cats [data-cat="food"]' : '#work') },
  { text: '住居は、周り2マスに焚き火・神殿・市場などがあると住める人数が増え、石切り場や工場があると減る。水辺や森の隣も好まれる。建てる前に、マスの色と「おすすめ」の札で確認できる。', go: () => null },
  { text: 'これが主人公の航（わたる）。押して選び、地面をクリック（右クリックでも可）で歩かせよう。' + (matchMedia('(pointer: coarse)').matches ? '左の「兵」を押すと兵をまとめて選べる。' : '兵は左ドラッグで囲んでまとめて選べる。') + '航はいつも部族の護衛を連れていて、一緒に戦う。見えるのは領土と部隊のまわりだけで、歩かせると黒い場所が晴れていく。', go: () => '#army [data-unit="hero"]', done: () => s.units.some((u) => u.type === 'hero' && u.path && u.path.length) },
  { text: '東西南北それぞれの遠くに 🏴 敵の砦があり、1分ごとに2か所以上から同時に敵が出る。左上の「第◯波」の札に、次の波の番号・残り秒・来る敵の種類が出る（どの方角から来るかは、出てくるまで分からない）。「防衛・電力」の見張り台や柵で守り、「兵」から兵の小屋を建てよう。小屋1つに兵が1体つき、倒れても小屋から戻る。兵を選んで砦を' + (matchMedia('(pointer: coarse)').matches ? 'タップ' : '右クリック') + 'すると攻め、壊すとその方角の次の2波は敵が半分になり、そのあと別の場所に建て直される。', go: () => (cat !== 'army' ? '#cats [data-cat="army"]' : null) },
  { text: '🚩 開拓地を建てると、いちばん近い開拓地（最初は集落）と 🛣️ 道が自動で結ばれる。道の近くでは味方が速く歩け、集落のまわりと道のそばの建物は産出・収容が増える（最大+20%）。資源には上限があり、あふれた分は捨てられるので、使い切るか貯蔵庫を建てよう。数字にカーソルを合わせると説明が出る。', go: () => (cat !== 'logi' ? '#cats [data-cat="logi"]' : null) },
  { text: '災害は置き場所で被害が変わる。青い枠のマスは洪水で浸かる（🧱 堤防のとなりは浸からない）。井戸の届かない家は疫病がうつる。森は竜巻を弱める。🚩 開拓地を端に建てると領土が広がる。領土は時代が進んでも広がらない。外には肥えた土地と、🔩鉄・🟡金・🔮水晶・⚫石炭の山がある。とくに鉄は中世の兵舎と塔に欠かせないので、早めに押さえたい。ただし敵は開拓地と外の建物を先に襲う。', go: () => (cat !== 'logi' ? '#cats [data-cat="logi"]' : null) },
  { text: '建物をクリックすると改築や撤去、少しずつの強化ができる。塔・兵の小屋・壁には時代ごとの数の上限があるので、どの方角を厚くするかを選ぶ。集落の耐久が 0 になると終わり。300年のうちに 🚀 時空ロケットを組み立てれば帰れる。', go: () => null, last: true },
];
function tutNext() {
  if (!s.tut) return;
  s.tut = s.tut.i + 1 < TUT.length ? { i: s.tut.i + 1 } : null;
}
// 上の帯（資源・人口）の下端を CSS に渡す：行が増えても、左の列や通知が下に重ならないようにする
// （左の列は上の帯に押されて位置だけ変わることもあるので、両方をまとめて測り直す）
const layoutVars = () => { const st = document.body.style, mb = $('#menu').getBoundingClientRect(), bb = $('#builds').getBoundingClientRect(); if (mb.height) { st.setProperty('--menuB', Math.round(innerHeight - mb.top) + 'px'); st.setProperty('--barB', Math.round(innerHeight - (bb.height ? bb.top : mb.top)) + 'px'); } st.setProperty('--labT', Math.round(innerHeight - $('#lab').getBoundingClientRect().top + 8) + 'px'); st.setProperty('--topB', Math.round($('#top').getBoundingClientRect().bottom + 8) + 'px'); { const a = $('#alerts').getBoundingClientRect(); st.setProperty('--alertB', Math.round(a.height ? a.bottom + 6 : $('#top').getBoundingClientRect().bottom + 8) + 'px'); st.setProperty('--labH', Math.round($('#lab').getBoundingClientRect().height + 8) + 'px'); } requestAnimationFrame(() => st.setProperty('--sideB', Math.round($('#side').getBoundingClientRect().bottom + 8) + 'px')); };
{ const ro = new ResizeObserver(layoutVars); ro.observe($('#top')); ro.observe($('#side')); ro.observe($('#builds')); ro.observe($('#alerts')); ro.observe($('#lab')); ro.observe($('#menu')); addEventListener('resize', layoutVars); }
// 物語や選択の画面が開閉したら、チュートリアルの吹き出しをすぐ出し直す（画面の上に重ねない）
new MutationObserver(() => { if (s) renderCoach(); }).observe($('#modal'), { attributes: true, attributeFilter: ['hidden'] });
function renderCoach() {
  const el = $('#coach'), ring = $('#ring');
  if (!s || !s.tut || s.over || s.intro != null || !TUT[s.tut.i] || !$('#modal').hidden || !$('#title').hidden) { el.hidden = ring.hidden = true; document.body.classList.remove('coaching'); return; }
  let st = TUT[s.tut.i];
  if (st.count) { s.tut.base ??= s.st.counts[st.count] || 0; st = { ...st, done: () => (s.st.counts[st.count] || 0) > s.tut.base }; }
  if (st.done && st.done()) { tutNext(); sfx.good(); return renderCoach(); }
  const html = `<div class="ct">${st.text}</div><div class="cb"><span>${s.tut.i + 1}/${TUT.length}</span><button data-coach="skip">スキップ</button>${st.done ? '' : `<button data-coach="next" class="go">${st.last ? 'OK' : '次へ ▶'}</button>`}</div>`;
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  el.hidden = false;
  // スマホ幅では災厄と襲撃の表示が下にあるので、吹き出しの高さぶん上へよける
  document.body.classList.add('coaching'); document.body.style.setProperty('--coachH', el.offsetHeight + 'px');
  const sel = st.go(), tg = sel && document.querySelector(sel), r = tg && !tg.hidden && tg.getBoundingClientRect();
  if (!r || !r.width) { ring.hidden = true; return; }
  ring.hidden = false;
  Object.assign(ring.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' });
}

/** 映像から盤面へ移るとき：黒い幕の裏で、盤面を少しずつ描き、人や情景がそろうのを待つ（待ちすぎない） */
let settling = false;
/** 盤面を幕の裏で少しずつ描く。先に作った主人公の姿も一緒に映して、最初の1コマに転送が集まらないようにする */
async function unveil(live) {
  const q = view.war.kit, g = new Group(); if (q) g.add(q.walk, q.pose, ...Object.values(q.keep)); g.position.copy(view.controls.target); view.scene.add(g);
  try { await reveal(view.renderer, view.scene, view.camera, view.post?.a, undefined, live); } finally { view.scene.remove(g); }
}
async function settle(st) {
  settling = true; const end = performance.now() + 1200;
  try { await painted(); for (const _ of view.war.heroSteps(st.era || 0)) await breathe(); await unveil(() => s === st && performance.now() < end); } catch (e) { console.warn('settle', e); } finally { settling = false; }
  await painted(); while (s === st && owing() && performance.now() < end) await painted();
}
/** 押してから始まるまで：すぐにロード中の画面を出し、準備を小分けに進めて、最初の絵が描けてから消す。
    回る輪は CSS の transform だけで動かすので、準備で処理が詰まっても止まらない */
let loading = false, film0 = null;
const air = new MessageChannel(), airQ = []; air.port1.onmessage = () => airQ.shift()?.();
const breathe = () => new Promise((r) => { airQ.push(r); air.port2.postMessage(0); });   /* 画面に一息つかせる（描かれるのは待たない）。setTimeout は続けて使うと毎回 4ms 以上待たされる */
const painted = () => new Promise((r) => { let n = 0; const go = () => { if (!n++) r(); }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 200); });   /* 裏のタブでは描画が止まるので、時間でも進む */
async function launch(make) {
  if (loading) return; loading = true;
  const L = $('#loading'), bar = L.querySelector('.ldbar b'), on = (k) => { bar.style.transform = `scaleX(${k})`; return painted(); };
  L.classList.remove('off'); L.hidden = false; bar.style.transform = 'scaleX(0)';
  try {
    await on(0.06); await humans; cin.stop(); await on(0.15);
    const st = make();
    if (st.intro != null) try { let n = 0; await prepareLab(view.renderer, () => { bar.style.transform = `scaleX(${0.15 + 0.2 * (1 - Math.exp(-++n / 20))})`; return breathe(); }); film0 = introFilm(view.renderer); await cin.warm(film0, (k) => on(0.35 + k * 0.5)); } catch (e) { console.warn('warm', e); film0 = null; }
    S.migrate(st); S.recalc(st); Bt.init(st); for (const _ of view.setSteps(st)) await breathe(); if (st.intro == null) for (const _ of view.war.heroSteps(st.era || 0)) await breathe();   /* 盤面も小分けに作る */
    startGame(st, true); await on(0.88);
    if (st.intro == null) await unveil(() => s === st).catch((e) => console.warn('reveal', e)); await on(0.95);   /* 盤面も、幕の裏で少しずつ描いておく */
  } finally { loading = false; }
  await painted(); if (!cin.active) for (let i = 0; i < 40 && owing(); i++) await painted();   /* 人や情景がそろってから、幕を上げる */
  await on(1); L.classList.add('off'); setTimeout(() => { if (!loading) L.hidden = true; }, 500);
}
/** 映画の街のうち、しばらく映さないものを手放す（1つの時代で数百 MB） */
const tidyRiver = () => { if (trimRiver(s.era || 0)) prep.eraN = null; };
function startGame(state, built) {
  cin.stop();
  s = state; tidyRiver(); sandLeft = 0; burnArm = null; clearSmoke(); clearLights(); wasNight = null; view.auraExtra = [];
  S.migrate(s);
  S.recalc(s);
  Bt.init(s); Bt.events.length = 0; selU = []; selE = null;
  storyQ.length = 0; storyOn = null; lost = []; renderLost(); lastSeq = s.seq; tool = null; sel = null; acc = 0; speed = 1; ending = false;
  if (!built) view.setState(s);
  view.setGhost(null); view.showSites([]); view.setHover(null); view.setShip(S.shipFrac(s));
  $('#title').hidden = true; $('#hud').hidden = false;
  music.era(s.era); music.battle(!!s.raid?.live);
  if (STORY.era[s.era] && s.intro == null) { const er = s.era; setTimeout(() => { if (s && s.era === er && !cin.active) voice.tell('story_era_' + er); }, 1600); }
  if (s.intro == null) { cin.lift(); landCard(1500); }
  setSpeed(1);
  renderAll();
  showPending();
}

// ---------- 操作 ----------
/** 音のボタン：絵と、いまの状態 */
function soundBtn() { for (const q of ['#btnSound', '#btnSoundT']) { $(q).innerHTML = `${meta.sound ? '🔊' : '🔇'}<small>音 ${meta.sound ? 'あり' : 'なし'}</small>`; $(q).setAttribute('aria-pressed', meta.sound); } }
function setSpeed(v) {
  speed = v;
  for (const b of document.querySelectorAll('#speed button')) b.classList.toggle('on', +b.dataset.sp === v);
}
function setTool(t) {
  heatAt = 0; view.auraExtra = []; view.showAura([], null);   /* 直前の置き場所の印を残さない */
  tool = tool === t ? null : t;
  sel = null;
  if (tool && selU.length) { selU = []; renderArmy(); }
  view.setGhost(B[tool] ? tool : null, s.era);
  view.setHover(null);
  routeHint();
  if (hoverRange) { hoverRange = false; view.showRange(0, 0, null); } view.showCrewLine(null);
  $('#tip').hidden = true;
  document.body.dataset.tool = tool || '';
  refreshSites();
  renderBar(); renderInfo();
}
function refreshSites() {
  const list = [];
  survey = Site.kindOf(B[tool]) ? Site.survey(s, tool) : null;
  if (survey) list.push(...survey.list);   /* 建てられるマスを、向き不向きの色で光らせる（site.js） */
  else if (tool === 'plant') {
    // 候補は多すぎるので光らせない
  } else if (B[tool] && B[tool].need != null && !Site.kindOf(B[tool])) {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = S.canPlace(s, tool, x, y); if (c.ok || c.why === 'cost') list.push({ x, y, m: c.m }); }
  }
  view.showSites(list);
  /* 建物を持っている間、洪水で浸かる空きマスに青い枠を出す */
  const risk = [];
  if (B[tool] && !B[tool].wall) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { if (!s.b[y * s.w + x] && S.inTerr(s, x, y) && Dz.floodRisk(s, B[tool], x, y) && S.canPlace(s, tool, x, y).why !== 'tile') risk.push([x, y]); }
  view.showRisk(risk);
  siteGuide(risk.length);
}
/** 建物を持っているあいだの案内：色の意味・何で良くなるか・おすすめの札 */
let survey = null, bestTags = [];
function siteGuide(risk) {
  const el = $('#siteKey'), d = B[tool], q = survey;
  for (const b of bestTags) b.el.remove(); bestTags = [];
  el.hidden = !d || !q; if (el.hidden) return;
  const circ = d.tw ? '◯ 円は矢や弾の届く範囲' : q.kind === 'cover' ? '◯ 円は守れる範囲' : d.power > 0 ? '◯ 円は電気の届く範囲' : d.id === 'campfire' ? '◯ 円は吹雪でも凍らない範囲' : '';
  const ring = S.auraOf(d) || d.cat === 'wonder' ? `<span class="rg"><i class="g"></i>の建物は良くなり、<i class="r"></i>は悪くなる</span>` : '';
  setHTML(el, `<div class="r1"><b>${d.icon} ${d.name}</b>${!q.list.length ? `<span class="no">${q.why ? whyText(q.why, tool) : 'いま建てられる場所がない'}</span>` : q.flat ? '<span>どこに建てても効き目は同じ</span>' : `<span class="lv l3">とてもよい</span><span class="lv l2">よい</span><span class="lv l1">ふつう</span>${q.list.some((o) => o.lv === 0) ? '<span class="lv l0">よくない</span>' : ''}`}</div>`
    + (q.list.length ? `<div class="r2">${q.flat && q.kind !== 'any' ? '' : `<b>良い場所</b>${Site.wants(d).map((w) => `<span>${w}</span>`).join('')}`}</div>` : '')
    + (circ || ring || risk ? `<div class="r3">${[circ && `<span>${circ}</span>`, ring, risk && '<span class="rg"><i class="b"></i>は洪水で水につかる</span>'].filter(Boolean).join('')}</div>` : '')
    + (q.short ? `<div class="r3 no">いまは${whyText(q.short, tool)}</div>` : ''));
  q.best.forEach((o, k) => { const e = document.createElement('div'); e.className = 'best' + (k ? '' : ' top'); e.innerHTML = `<div><b>${k ? '' : '👍 おすすめ '}</b>${o.tag || 'よい'}</div>`; $('#hud').append(e); bestTags.push({ el: e, x: o.x, y: o.y }); });
  bestStep();
}
function bestStep() {
  if (!bestTags.length) return; const off = !tool || !$('#tech').hidden || !$('#modal').hidden || !$('#lore').hidden;
  for (const q of bestTags) { const p = view.project(q.x, q.y, 0.12); q.el.style.visibility = p.z < 1 && !off && p.y > 90 ? '' : 'hidden'; q.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; q.el.classList.toggle('dim', !!lastHov && Math.abs(lastHov[0] - q.x) <= 1 && Math.abs(lastHov[1] - q.y) <= 1); }
}
/** 一時停止中の札と枠。画面が開いているあいだ（研究・選択など）は出さない */
function pauseStep() {
  const on = !!s && !s.over && speed === 0 && !cin.active && $('#title').hidden && !$('#hud').hidden && $('#tech').hidden && $('#modal').hidden && $('#lore').hidden, el = $('#paused');
  if (el.hidden === !on) return;
  if (on) el.innerHTML = `<b>⏸ 一時停止中</b><small>${matchMedia('(pointer: coarse)').matches ? '右上の「1倍」を押すと再開' : '<kbd>スペース</kbd> で再開'}　止めたまま建設や命令もできる</small>`;
  el.hidden = $('#pauseFrame').hidden = !on;
}
/** マスにカーソルを合わせたときの、場所の良し悪し（見出しと内訳） */
function siteCard(d, x, y) {
  const q = survey?.list.find((o) => o.x === x && o.y === y), f = Site.facts(s, tool, x, y); if (!f.kind) return '';
  const pc = (v) => `${v < 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)}%`, lv = q ? q.lv : 1;
  const what = f.kind === 'gain' && Math.abs(f.gain) > 0.004 ? `${d.housing ? '住める人数' : d.store && !d.prod ? '効き目' : '産出'} <b>${pc(f.gain)}</b>` : f.kind === 'tower' ? `射程 <b>${f.r.toFixed(1)}</b>` : '';
  const row = (o, c) => `<div class="sr ${c}"><i>${o.icon}</i><span>${o.name}</span><b>${o.v}</b></div>`;
  return `<div class="sh l${lv}"><span>${survey?.flat ? 'どこでも同じ' : (lv === 3 ? '👍 ' : lv === 0 ? '👎 ' : '') + Site.LV[lv] + '場所'}</span>${what}</div>${f.good.map((o) => row(o, 'up')).join('')}${f.bad.map((o) => row(o, 'dn')).join('')}`;
}
function after(ok, snd = 'build', arg) {
  (ok ? sfx[snd] : sfx.bad)(arg);
  view.sync(s);
  renderAll(); toasts(); showPending();
  if (tool) refreshSites();
  routeHint();
  save();
}
function setCine(on) {
  document.body.classList.toggle('cine', on);
  if (on && tool) setTool(tool);
  view.cinema(on);
}
function save() { if (s && !s.over) writeJSON(SAVE, s); }

function onTile(x, y) {
  const i = y * s.w + x;
  if (B[tool]) {
    const c = S.place(s, tool, x, y);
    if (c.ok && S.crowdOf(s, B[tool], x, y).n) tell('crowd');
    const inst = c.ok && s.b[i]?.id !== 'site';   /* 橋はその場で。ほかは職人が来てから建つ */
    if (c.ok && !inst) { sfx.move(); view.sync(s); renderAll(); save(); if (s.b[i].wait) tell('queue'); } else after(c.ok, 'build', B[tool].bridge ? 'road' : B[tool].cat);
    if (c.ok) { const pd = B[tool]; if (pd?.bridge) tell('bridge'); else if (pd?.claim) tell('outpost'); else if (pd?.tw) tell('tower'); else if (pd?.cat === 'wonder') tell('wonder'); view.direct({ x: x + 0.5, z: y + 0.5 }, 5, 6, 1); if (inst) view.burst(x, y, 12); }
    if (!c.ok) flashTip(whyText(c, tool), x, y);
    if (c.ok && B[tool].unique) setTool(tool);
    return;
  }
  if (tool === 'plant') return after(S.plant(s, x, y), 'plant');
  if (tool === 'demolish') { const ok = S.demolish(s, x, y); if (ok) { sfx.boom(); view.burst(x, y, 20, '#8a8478'); } else if (s.b[i]) { sfx.bad(); flashTip(s.ship && s.b[i].id === 'spacecenter' ? '🚀 組み立てを始めた宇宙センターは取り壊せない' : '🚫 取り壊せない', x, y); } view.sync(s); renderAll(); save(); return; }
  if (s.feat[i] === FEAT.RUINS && S.inTerr(s, x, y)) { S.explore(s, x, y); view.burst(x, y, 16, '#ffe9a8'); return after(true, 'quest'); }
  sel = s.b[i] ? (B[s.b[i].id].part ? { x: s.cx, y: s.cy } : { x, y }) : null;   /* 集落の端をクリックしても集落を選ぶ */
  if (sel) sfx.click();
  renderInfo();
}

const whyText = (c, id) => ({ cap: c.cap ? `🔢 ${c.cap.name} ${c.cap.n}/${c.cap.cap} この時代の上限。時代が進むと増える` : '', homecap: `🏠 ${S.homeCount(s)}/${S.homeCap(s)} 家はこの時代の上限。「改築」で住める人数を増やす`, terr: '🚩 領土の外', tile: '🚫 ここには建てられない', gate: '🏴 敵の砦のまわりには建てられない', unique: '✔ もう建っている（数の上限）', lock: '🔒 まだ研究していない', need: `📍${TERRAIN_ICON[B[id].need]} この地形のとなりにしか置けない`, work: '👷✖ 働き手が足りない', cost: Object.keys(S.costOf(s, id)).filter((k) => s.res[k] < S.costOf(s, id)[k]).map((k) => `${RES[k].icon}✖`).join(' ') + ' 資源が足りない' }[c.why]);
let tipTimer = 0, tipHold = 0;   /* tipHold: この時刻までは、ホバーの説明で上書きしない */
function flashTip(txt, x, y) {
  const tip = $('#tip'), p = view.project(x, y, 0.5);
  tip.className = 'bad shake'; tip.hidden = false; tip.textContent = txt; tipHold = performance.now() + 1100;
  tip.style.left = p.x + 14 + 'px'; tip.style.top = p.y - 10 + 'px';
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => { tip.hidden = true; }, 1100);
}
// 行列の先頭が集落に着いたら、花火と大きな歓声、集落の上に紙吹雪
function paradeArrive(a) {
  if (!s || s.over || a !== view.ambient.lastParade) return;
  view.fireworks(6);
  sfx.cheer(1); setTimeout(() => sfx.cheer(1), 700);
  for (const w of [0, 500, 1000, 1500]) setTimeout(() => s && view.cheer(s.cx, s.cy, 22), w);
  view.stage.celebrate(20);
  paradeArrived++;
}
let paradeArrived = 0;
// 祝いの行列。沿道の家が多いほど、しばらく幸福が上がる
function parade() {
  const n = view.ambient.parade(s);
  if (!n) return 0;
  view.ambient.onArrive = paradeArrive;
  view.direct(view.ambient.lastParade, 5.5, 22, 1);
  // 通り道に提灯。行列が歩き終えるころまで（道が長いほど長く）
  const rt = view.ambient.lastRoute || [];
  const rxy = rt.map((i) => [i % s.w, (i / s.w) | 0]), rsec = Math.min(240, 20 + rt.length * 5.5);
  const isRd = (x, y) => roads(s).step[y * s.w + x] > 0;
  view.lanterns(rxy, rsec);
  view.stage.watchers(rxy, isRd, rsec);
  setTimeout(() => { if (s && !s.over) tell('parade'); }, 9000);   // 収穫祭の独白と重ならないよう、少しあとで
  const seen = new Set(), fun = new Set();   // 沿道の家と、祭りの場（幸福を生む文化の建物）
  for (const i of view.ambient.lastRoute || []) {
    const x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = (y + dy) * s.w + x + dx;
      if (s.b[j] && B[s.b[j].id].cat === 'house') seen.add(j);
      else if (s.b[j] && festive(B[s.b[j].id])) fun.add(j);
    }
  }
  const add = Math.min(15, Math.ceil(seen.size / 2) + fun.size * 2);
  if (add) {
    s.mods.push({ k: 'happy', add, until: s.tick + 60 });
    S.log(s, '🏮', `🏠${seen.size}${fun.size ? ` 🎭${fun.size}` : ''} 😊+${add}`, 'good');
    let k = 0;
    for (const j of [...seen, ...fun]) { const at = 300 + 250 * k++; for (const w of [0, 900, 1800]) setTimeout(() => view.cheer(j % s.w, (j / s.w) | 0), at + w); }
  }
  return n;
}
// 道・家・祭りの場を建てるあいだ、行列の通り道を地面に示す
function routeHint() {
  const d = B[tool];
  view.showRoute(s && d && (d.cat === 'house' || festive(d)) ? view.ambient.route(s).map((i) => [i % s.w, (i / s.w) | 0]) : null);
  view.showSlabRange(s && d && d.cat === 'house' ? s.mementos || [] : null, SLAB_R);
  view.showFoeRoute(null);   /* 敵の通り道は見せない */
}
let hovEv = null, hovAt = null, hovCam = '';   /* hovEv: まだ処理していないマウスの位置／hovAt: 最後の位置（カメラが動いたら当て直す） */
/* 兵を選んでいるとき、いまの場所を押すと「攻撃」「狩り」になるなら、カーソルと札で先に知らせる（移動のつもりで砦へ向かわせない） */
function aimHint(h) {
  const en = !tool && selU.length ? enemyAt({ clientX: h.x, clientY: h.y }, view.pickPoint(h.x, h.y)) : null, k = en ? (en.wild != null ? 'hunt' : 'atk') : '';
  if (document.body.dataset.aim !== k) document.body.dataset.aim = k;
  if (!en) return;
  const tip = $('#tip'), f = en.foe != null ? s.foes.find((o) => o.uid === en.foe) : null, w = en.wild != null ? s.wild.find((o) => o.uid === en.wild) : null;
  tip.textContent = w ? `🏹 ${WILD[w.type].name}を狩る` : f ? `⚔️ ${FOES[f.type].name}を攻撃` : en.camp.ruin ? '⚔️ 壊れた砦' : '⚔️ 敵の砦を攻撃'; tip.className = w ? 'ok' : 'bad'; tip.hidden = false;
  tip.style.left = Math.min(h.x + 16, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, Math.min(h.y + 14, innerHeight - tip.offsetHeight - 8)) + 'px';
}
/* 建物に触れたときの札：名前、何をする建物か、いまの様子 */
function bldTip(b, i) {
  const d = B[b.id], q = S.siteInfoOf(b), g = Bt.garrisonOf(s, i), st = [], row = (a, c = '') => `<div class="tpl ${c}">${a}</div>`; let what;
  if (q) { what = `建設中：${bldWhat(B[q.of])}`; st.push(q.wait ? '💤 職人の手が空くのを待っている' : q.walking ? '🚶 職人が向かっている' : `🔨 ${Math.floor(q.p * 100)}%`, `⏳ あと ${q.left} 秒`); }
  else {
    what = bldWhat(d); const out = S.outputOf(s, b), res = Object.keys(out).filter((r) => out[r] > 0.004);
    if (res.length) st.push(`毎秒 ${res.map((r) => `${RES[r].icon}${RES[r].name}+${fmtRate(out[r])}`).join(' ')}`);
    if (g) st.push(g.unit ? `${UNITS[g.type].icon} ${UNITS[g.type].name} 体力 ${Math.ceil(g.unit.hp)}/${Bt.unitMaxHp(s, g.unit)}` : `${UNITS[g.type].icon} ${UNITS[g.type].name}は、あと ${g.wait || 1} 秒で戻る`);
    if (b.nowire) st.push('⚡ 電気が届いていない'); else if (d.workers && b.eff < 0.6) st.push('👷 働き手が足りない');
  }
  const n = q ? B[q.of] : d; return `<div class="tph">${n.icon} ${n.name}</div>${row(`<span>${what}</span>`)}${st.length ? row(`<span>${st.join('　')}</span>`, 'st') : ''}`;
}
function onHover(x, y, px, py) {
  lastHov = x == null ? null : [x, y];
  routeHint();
  const tip = $('#tip'); if (x == null && document.body.dataset.aim) document.body.dataset.aim = '';
  if (x == null || !B[tool]) { view.auraExtra = []; view.showAura([], null); }
  if (hoverRange && !(x != null && (B[tool]?.tw || B[tool]?.well || B[tool]?.shelter || tool === 'campfire' || B[tool]?.power > 0))) { hoverRange = false; view.showRange(0, 0, null); }
  view.showCrewLine(null); view.showNewRoad(null);
  if (x == null) { view.setHover(null); tip.hidden = true; return; }
  const i = y * s.w + x;
  let txt = '', card = '', sheet = ''; const tips = [], T = (c, t) => { txt += ' ' + c; tips.push([c, t]); };
  if (B[tool]) {
    const c = S.canPlace(s, tool, x, y), d = B[tool];
    view.setHover(x, y, c.ok ? 'ok' : 'bad');
    const au = c.ok || c.why === 'cost' ? S.auraPreview(s, tool, x, y) : [];
    view.auraExtra = c.ok || c.why === 'cost' ? S.siteTiles(s, tool, x, y) : [];   /* 眺めの見通し・日陰に入るマス */
    if (d.tw) { const tr = Bt.towerRange(s, d, x, y); view.showAura([], null); view.showRange(x, y, tr.r, tr.r >= d.tw.r); hoverRange = true; }
    else if (d.shelter) { view.showAura([], null); view.showRange(x, y, Dz.SHELTER_R + 0.5, true); hoverRange = true; }
    else if (d.well) { view.showAura([], null); view.showRange(x, y, Bt.WELL_R + 0.5, true); hoverRange = true; }
    else if (d.id === 'campfire') { view.showRange(x, y, Dz.WARM_R + 0.5, true); hoverRange = true; }
    else if (d.power > 0) { view.showAura(d.pollution > 0 && (c.ok || c.why === 'cost') ? [...au, ...S.windTiles(s, x, y).filter(([wx, wy]) => !au.some((q) => q.x === wx && q.y === wy)).map(([wx, wy]) => ({ x: wx, y: wy, d: -0.01 }))] : au, null); view.showRange(x, y, S.GRID_R, true); hoverRange = true; }   /* 発電所：電気が届く範囲 */   /* 火のそば：吹雪でも凍らない範囲 */
    else view.showAura(d.pollution > 0 && (c.ok || c.why === 'cost') ? [...au, ...S.windTiles(s, x, y).filter(([wx, wy]) => !au.some((q) => q.x === wx && q.y === wy)).map(([wx, wy]) => ({ x: wx, y: wy, d: -0.01 }))] : au, S.auraOf(d) || d.cat === 'wonder' || (d.housing && !d.fixed) ? { x, y, r: S.AURA_R, good: S.auraOf(d) >= 0 } : null);
    if (!c.ok) T('✖', whyText(c, tool));
    if (d.claim && (c.ok || c.why === 'cost')) { const e = network(s, [x, y]).edges.find((q) => q.to[0] === x && q.to[1] === y); if (e) { view.showNewRoad(e.pts); T('🛣️', 'ここに建てると、点線のように道が自動で通る。道の近くでは味方が 1.2 倍速く歩ける'); } }
    if (c.ok && d.claim) { let land = 0, fert = 0; const ore = {}; for (let yy = y - d.claim; yy <= y + d.claim; yy++) for (let xx = x - d.claim; xx <= x + d.claim; xx++) { if (xx < 0 || yy < 0 || xx >= s.w || yy >= s.h || Math.hypot(xx - x, yy - y) > d.claim + 0.01 || S.inTerr(s, xx, yy)) continue; land++; const ft = s.feat[yy * s.w + xx]; if (ft === FEAT.FERTILE) fert++; else if (VEIN[ft]) ore[ft] = (ore[ft] || 0) + 1; } T(`🚩+${land}`, '新しく領土になるマスの数'); if (fert) T(`🌼${fert}`, '広がる領土にある、肥えた土地の数（畑・採集場 +20%）'); for (const q of s.wonders || []) if (!S.inTerr(s, q.x, q.y) && Fog.seen(s, q.x, q.y) && Math.hypot(q.x - x, q.y - y) <= d.claim + 0.01) T(`${WONDERS[q.k].icon} 名所`, `${WONDERS[q.k].name}が領土に入る。${WONDERS[q.k].tip}`); for (const f in ore) T(`${VEIN[f].icon}${ore[f]}`, `${VEIN[f].name}が領土に入る。${VEIN[f].tip}`); T('⚠️', '敵は開拓地と外の建物を先に襲う。壊されると、その先の領土と建物が止まる'); }
    if (c.ok) { const fr = Bt.fireRisk(s, d, x, y); if (fr) T(`🔥${fr}`, '火事の危うさ。となり合う建物の数で、多いほど火が燃え移りやすい'); else if (!d.well && !d.bridge && !d.wall && !d.tw && Bt.watered(s, x, y)) T('💧', '井戸のそば。火が燃え移らず、疫病もうつらない'); }
    /* 災害に弱い場所：水辺から2マスは洪水、水辺から遠い畑は干ばつ、井戸のない家は疫病 */
    if (c.ok && !d.bridge) { const dp = S.dispatch(s, tool, x, y); view.showCrewLine(dp.from, x, y); T(`⏳${Math.ceil(dp.walk + S.buildTime(s, tool))}${dp.road ? '🛣️' : ''}${S.crewBusy(s) >= S.crewCap(s) ? '💤' : ''}`, '建つまでの秒数（職人が集落から歩く時間を含む）' + (dp.road ? '。🛣️ 集落か道のそばなので職人が速い' : '') + (S.crewBusy(s) >= S.crewCap(s) ? '。💤 職人の手がふさがっていて順番待ちになる' : '')); }   /* 建つまでの秒数。道でつながっていれば職人が速い */
    if (c.ok && d.housing && !d.fixed && Dz.sheltered(s, x, y)) T('⛑️', '避難所の範囲内。災害のとき、この家の住民は守られる');
    if (c.ok) { if (S.usesCanal(d) && S.canalNear(s, x, y, 1)) { T('🟤⬇', '水路の水を使うので、ここより下流の水が濁る（濁った水は家や畑の役に立たない）'); } if (!Dz.floodRisk(s, d, x, y) && (d.id === 'farm' || d.id === 'gatherer') && !S.canalNear(s, x, y, 2) && !Dz.waterNear(s, x, y, 2)) T('🏜️', '水辺や水路から遠い。干ばつ・大飢饉のとき枯れる'); if (d.housing && !d.fixed && s.era >= 1 && !Bt.watered(s, x, y) && !s.b.some((q, j) => q && q.id === 'hospital' && q.ok && Math.hypot((j % s.w) - x, ((j / s.w) | 0) - y) <= 4)) T('🤒', '井戸も病院も近くにない。疫病がうつる家になる');   /* 井戸か、動いている病院のそばならうつらない */ if (d.prod && d.prod.gold && !d.fixed && s.era >= 3 && S.panicHit(s, x, y)) T('📉', '集落から道で 10 マスより遠い（か、道がない）。大恐慌のとき、ほとんど働かなくなる'); if ((d.prod || d.housing) && Dz.warm(s, x, y)) T('♨️', '焚き火のそば。吹雪・大寒波でも凍らずに働く'); if (c.ok && d.pollution > 0) T('💨', '汚れを出す。風下のマス（赤い輪）の家や畑の効率が下がる'); }
    // 行列の通り道に面した家
    if (c.ok && (d.cat === 'house' || festive(d)) && onRoute(x, y)) T(festive(d) ? '🏮+2' : '🏮', '祝いの行列の通り道に面している。収穫祭や時代が進んだとき、幸福が上がる');
    const onSlab = (s.mementos || []).some((m) => Math.floor(m.x) === x && Math.floor(m.y) === y);
    if (c.ok && onSlab) T('🖼️✖', 'ここには航の石板がある。建てると石板が失われる');   // ここに建てると石板が失われる
    else if (c.ok && d.cat === 'house' && nearSlab(x, y)) T('🖼️', '航の石板のそば。近くの家が多いほど幸福が上がる');
    if (c.ok || c.why === 'cost' || c.why === 'work') sheet = siteCard(d, x, y);
    tip.className = c.ok && !onSlab ? 'ok' : 'bad';
  } else if (tool === 'plant') {
    view.setHover(x, y, S.canPlant(s, x, y) ? 'ok' : 'bad');
  } else if (tool === 'demolish') {
    const b = s.b[i];
    view.setHover(x, y, b && !B[b.id].fixed ? 'bad' : 'sel');
  } else if (s.b[i] || (s.feat[i] === FEAT.RUINS && S.inTerr(s, x, y))) {
    view.setHover(x, y, 'sel');
    if (s.b[i]) txt = card = bldTip(s.b[i], i); else T('🏺', '遺跡。航や兵がここまで歩くと調べて、資源や遺物が見つかる（領土の中なら、押すだけで調べる）');
    tip.className = 'ok';
  } else if (s.feat[i] === FEAT.WONDER && Fog.seen(s, x, y)) { const w = s.wonders?.find((q) => q.x === x && q.y === y), W = w && WONDERS[w.k]; if (W) { view.setHover(x, y, 'sel'); T(`${W.icon} ${W.name}`, S.inTerr(s, x, y) ? `領土の名所。${W.tip}（領土から外れると止まる）` : `開拓地を伸ばして領土に入れると、ずっと ${W.tip}`); tip.className = 'ok'; }
  } else if (VEIN[s.feat[i]] && Fog.seen(s, x, y)) { const v = VEIN[s.feat[i]]; view.setHover(x, y, 'sel'); T(`${v.icon} ${v.name}`, v.tip); { const q = taught(s.feat[i]); if (q.length) T('⚔️', `掘ると覚えられる技：${q.join('・')}`); } tip.className = 'ok'; }
  else view.setHover(null);
  txt = (txt || sheet).trim(); tip.hidden = !txt;
  if (txt) { if (card) { if (tip._h !== card || !tip.querySelector('.tph')) { tip.innerHTML = card; tip._h = card; } } else if (tips.length || sheet) tip.innerHTML = sheet + tips.map(([c, t]) => `<div class="tpl"><b>${c}</b><span>${t}</span></div>`).join(''); else tip.textContent = txt; tip.classList.toggle('list', !!card || tips.length > 0 || !!sheet); tip.classList.toggle('site', !!sheet); tip.classList.toggle('bld', !!card); tip.style.left = Math.min(px + 16, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, Math.min(py + 14, innerHeight - tip.offsetHeight - 8)) + 'px'; }
}

{
  const cv = $('#view');
  let down = null;
  const onB = (e) => { const k = view.pickB(e.clientX, e.clientY), t = k && s.b[k.y * s.w + k.x]; return !!t && !B[t.id].bridge; };
  const BOX_AT = 12;   /* 左ボタンで、これより引いたら範囲選択。これ以下の手ぶれはクリック */
  const box = document.createElement('div'); box.id = 'selbox'; box.hidden = true; document.body.append(box);
  /* 指が2本以上のあいだ（つまんで拡大・回転）は、タップとして扱わない */
  const fingers = new Set();
  const lift = (e) => { fingers.delete(e.pointerId); };
  cv.addEventListener('pointercancel', (e) => { lift(e); down = null; box.hidden = true; });
  cv.addEventListener('pointerdown', (e) => {
    fingers.add(e.pointerId);
    if (fingers.size > 1) { down = null; box.hidden = true; return; }
    down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button, m: e.pointerType === 'mouse' };
    /* 右の命令は、押した瞬間の場所で決める（右ボタンを引くとカメラが回り、離した時には別の地面を指してしまう） */
    if (s && e.button === 2 && !tool && selU.length) { down.pt = view.pickPoint(e.clientX, e.clientY); down.en = enemyAt(e, down.pt); } if (down.m && e.button === 0) cv.setPointerCapture?.(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    /* 左ボタンを押したまま引くと、囲んだ兵をまとめて選ぶ */
    if (s && down && down.m && down.b === 0 && (e.buttons & 1) && !tool && Math.hypot(e.clientX - down.x, e.clientY - down.y) > BOX_AT) {
      box.hidden = false; onHover(null);
      Object.assign(box.style, { left: Math.min(down.x, e.clientX) + 'px', top: Math.min(down.y, e.clientY) + 'px', width: Math.abs(e.clientX - down.x) + 'px', height: Math.abs(e.clientY - down.y) + 'px' });
      return;
    }
    if (!s || e.pointerType !== 'mouse' || e.buttons) return;
    hovEv = { x: e.clientX, y: e.clientY }; hovAt = hovEv;
  });
  cv.addEventListener('pointerleave', () => { hovEv = null; hovAt = null; if (s) onHover(null); });
  cv.addEventListener('pointerup', (e) => {
    lift(e);
    if (!s || !down || s.over) { down = null; box.hidden = true; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), b = down.b, quick = performance.now() - down.t < 400, aim = down;
    if (!box.hidden && Math.max(Math.abs(e.clientX - down.x), Math.abs(e.clientY - down.y)) <= BOX_AT) box.hidden = true;   /* 引いて戻した：クリック扱い */
    if (!box.hidden) {
      box.hidden = true;
      const x0 = Math.min(down.x, e.clientX), x1 = Math.max(down.x, e.clientX), y0 = Math.min(down.y, e.clientY), y1 = Math.max(down.y, e.clientY);
      down = null;
      const got = s.units.filter((u) => { if (u.down) return false; const q = view.project(u.x - 0.5, u.y - 0.5, 0.3); return q.z < 1 && q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1; }).map((u) => u.uid);
      if (got.length || !e.shiftKey) selectUnits(got, e.shiftKey);
      return;
    }
    down = null;
    /* 右クリックの命令は、押す間に手が少し動いても通す（すばやく押すと 8px くらいはすぐ動く） */
    /* 建設も同じ：道具を持っているあいだの左クリックは、引いても何も起きないので広く許す */
    /* 指（タッチ）は、引くと地図が動くので狭いまま。マウスの右ボタンは引くとカメラが回るので、すばやく押したときだけ広げる */
    const mouse = e.pointerType === 'mouse';
    if (moved > (!mouse ? 10 : b === 2 && selU.length && !tool ? (quick ? 30 : 10) : b === 0 && tool ? (quick ? 40 : 20) : BOX_AT)) return;
    const pt = view.pickPoint(e.clientX, e.clientY);
    if (b === 2) {
      if (!tool && selU.length && (aim.pt || pt)) return moveUnits(aim.pt || pt, aim.pt ? aim.en : enemyAt(e, pt));
      if (tool) setTool(tool); sel = null; if (selU.length || selE) { selU = []; selE = null; renderArmy(); } renderInfo(); return;
    }
    if (b !== 0) return;
    if (!tool && pt) {
      const u = selU.length && enemyAt(e, pt) ? null : view.war.pickUnitAt(s, e.clientX, e.clientY, view) || (onB(e) ? null : view.war.pickUnit(s, pt.x, pt.y));   /* 建物を押したときは、その足もとの兵を拾わない */
      if (u) return selectUnits(selU.length === 1 && selU[0] === u.uid ? [] : [u.uid], e.shiftKey);
      const pk = view.pickB(e.clientX, e.clientY), ti = pk ? pk.y * s.w + pk.x : Math.floor(pt.y) * s.w + Math.floor(pt.x), tb = s.b[ti];
      const hitE = enemyAt(e, pt);
      if (selU.length && (hitE || ((!tb || B[tb.id].bridge) && (s.feat[ti] !== FEAT.RUINS || !S.inTerr(s, ti % s.w, (ti / s.w) | 0))))) return moveUnits(pt, hitE);
      if (selU.length) { selU = []; renderArmy(); }
      const en = hitE;
      if (en) { selE = en.camp ? { camp: en.camp.uid } : en; sel = null; sfx.click(); renderInfo(); renderArmy(); return; }
      if (selE) { selE = null; renderArmy(); }
    }
    const p = tool ? view.pick(e.clientX, e.clientY) : view.pickB(e.clientX, e.clientY);
    if (p) { onTile(p.x, p.y); if (e.pointerType === 'mouse') { if (performance.now() >= tipHold) onHover(p.x, p.y, e.clientX, e.clientY); else hovEv = { x: e.clientX, y: e.clientY }; } }
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
}

$('#mini').addEventListener('contextmenu', (e) => e.preventDefault());
$('#mini').addEventListener('pointerdown', (e) => {
  if (!s) return;
  const r = e.currentTarget.getBoundingClientRect();
  const go = (ev) => view.focus(((ev.clientX - r.left) / r.width) * s.w, ((ev.clientY - r.top) / r.height) * s.h);
  /* 右クリック：選んでいる兵をそこへ動かす（敵や拠点の上なら攻撃） */
  if (e.button === 2) { e.stopPropagation(); e.preventDefault(); if (selU.length) moveUnits({ x: ((e.clientX - r.left) / r.width) * s.w, y: ((e.clientY - r.top) / r.height) * s.h }); return; }
  go(e); e.stopPropagation();
  const mv = (ev) => { if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) return up(); go(ev); }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('blur', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
});
/* 上の帯（危機）を押すと、敵の来る入り口を順に映す */
let gateIx = 0;
$('#crisis').addEventListener('click', () => { const c = s && S.crisisInfo(s); const gs = (s && s.horde && s.horde.gates) || (c && c.gates) || []; if (!gs.length) return; const g = gs[gateIx++ % gs.length]; view.focus(g.x + 0.5, g.y + 0.5); sfx.click(); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, [data-perk]');
  if (!t) return;
  const d = t.dataset;
  if (d.leader) {
    const l = LEADERS[d.leader];
    if (!meta.unlocked.includes(l.id)) {
      if (meta.lp < l.cost) return sfx.bad();
      meta.lp -= l.cost; meta.unlocked.push(l.id); sfx.tech();
    } else sfx.click();
    meta.leader = l.id;
    writeJSON(META, meta);
    return renderTitle();
  }
  if (d.diff) { meta.diff = +d.diff; writeJSON(META, meta); sfx.click(); return renderTitle(); }
  if (d.tut) { meta.tut = d.tut === '1'; writeJSON(META, meta); sfx.click(); return renderTitle(); }
  if (t.id === 'btnStart') { sfx.begin(); /* タイトルでは何も選ばせない：指導者は最初の1人、難しさは普通。チュートリアルは初回だけ（スキップできる） */
    const lands = Object.keys(LANDS), past = meta.lands || [];   /* 風土は毎回変わる。最近の土地は続けて出さない。はじめての人は、いちばん広げやすい平原から */
    const land = meta.tut && !past.length ? 'plain' : ((L) => L[Math.floor(Math.random() * L.length)])(lands.filter((k) => !past.includes(k))); meta.lands = [land, ...past].slice(0, 4);
    const ns = S.newGame({ leader: 'chief', diff: 1, land }); if (meta.tut) ns.tut = { i: 0 }; meta.tut = false; writeJSON(META, meta); ns.intro = 0; return launch(() => ns); }
  if (d.coach) { sfx.click(); if (d.coach === 'skip') s.tut = null; else tutNext(); renderCoach(); return save(); }
  if (t.id === 'btnContinue') { const sv = readJSON(SAVE); if (sv) { sfx.begin(0.55); launch(() => sv); } return; }
  if (t.id === 'btnFull' || t.id === 'btnFullT') { sfx.click(); return toggleFull(); }
  if (t.id === 'btnSound' || t.id === 'btnSoundT') { meta.sound = !meta.sound; writeJSON(META, meta); music.setOn(meta.sound); sfx.setOn(meta.sound); voice.setOn(meta.sound); soundBtn(); return; }
  if (!s) return;
  if (d.sp) { sfx.click(); return setSpeed(+d.sp); }
  if (d.cat) { cat = d.cat; sfx.click(); if (tool) setTool(tool); if (sel || selU.length || selE) { sel = null; selU = []; selE = null; renderArmy(); renderInfo(); } return renderBar(); }
  if (d.work) { S.setWork(s, cat, +d.work); sfx.click(); view.sync(s); renderAll(); return save(); }
  if (d.b) { sfx.click(); return setTool(d.b); }
  if (t.id === 'quest') { if (d.tool && B[d.tool] && tool !== d.tool) { cat = B[d.tool].cat; sfx.click(); setTool(d.tool); renderBar(); } return; }
  if (d.tool) { sfx.click(); return setTool(d.tool); }
  if (t.id === 'btnTech') { sfx.click(); return openTech(); }
  if ('close' in d) { if (t.closest('.overlay').id === 'tech') closeTech(); else t.closest('.overlay').hidden = true; return; }
  if (d.lore) { sfx.click(); return closeLore(); }
  if (t.id === 'btnNarr') { sfx.click(); voice.skip(); return; }
  if (d.tech) {
    if (touchTap && armedTech !== d.tech) { armedTech = d.tech; sfx.click(); for (const n of document.querySelectorAll('#tree .tn.armed')) n.classList.toggle('armed', false); t.classList.add('armed'); return showHint(t); }
    armedTech = null; $('#hint').hidden = true;
    const st0 = S.techState(s, d.tech);
    if (st0 === 'wait') { S.unqueue(s, d.tech); sfx.click(); renderAll(); return; }
    if (st0 === 'run' || st0 === 'done') return;
    if (s.lab) {   /* 研究中：予約する */
      burnArm = null;
      if (!e.shiftKey && !touchTap) { sfx.click(); return flashHint(t, `${TECHS[s.lab.id].icon} を研究中。Shift を押しながらクリックで予約`); }
      const r = S.study(s, d.tech, false, true);
      if (r) { sfx.click(); renderAll(); save(); } else { sfx.bad(); flashHint(t, S.canQueue(s, d.tech) ? '予約には、いま費用が足りていること' : '先に要る技術を、研究するか予約する'); }
      return;
    }
    /* 知識が足りないとき：もう一度押すと、寿命で払って研究する */
    let burned = 0;
    if (S.canBurn(s, d.tech) && burnArm !== d.tech) { burnArm = d.tech; armedTech = d.tech; sfx.click(); return renderTree(); }
    if (S.canBurn(s, d.tech) && burnArm === d.tech) burned = S.burnYears(s, d.tech);
    burnArm = null;
    if (burned) { tell('burn'); sfx.play('dusk_clock', { vol: 0.9, rev: 0.5 }) || sfx.bad(); sfx.play('plague_bell', { vol: 0.35, rate: 0.7, rev: 0.6 }); flashLife(burned); sandLeft = 70 + Math.min(60, burned * 6); }
    if (S.study(s, d.tech, !!burned)) { sfx.click(); renderAll(); toasts(); save(); }
    else sfx.bad();
    return;
  }
  if (t.dataset.dis) { const dd = (s.dis || []).find((q) => q.uid === +t.dataset.dis); if (dd) { sfx.click(); view.focus(dd.x, dd.y); } return; }
  if (t.id === 'btnEra') {
    if (s.era < ERAS.length - 1) {
      sfx.click(); openTech();   /* 時代は技術のポイントで自動的に進む。押すと技術ツリーを開く */
    } else if (S.launch(s)) { sfx.era(7); after(true); } else sfx.bad();
    return;
  }
  if (d.opt) { if (S.choose(s, +d.opt)) { sfx.click(); view.sync(s); renderAll(); if (eraFlow === s && s.pend[0]?.type !== 'gov') { $('#modal').hidden = true; eraParty(); } toasts(); showPending(); save(); } else sfx.bad(); return; }
  if (d.end) return toTitle();
  if (t.id === 'btnMenu') return showMenu();
  if ('lostx' in t.dataset) { lost = []; renderLost(); return sfx.click(); }
  if (t.dataset.lost) { const i = +t.dataset.lost; view.focus(i % s.w + 0.5, ((i / s.w) | 0) + 0.5); view.popIcon(i, '🔥'); return sfx.click(); }
  if (t.id === 'heroArrow' || t.id === 'armyArrow') { const u = t.id === 'heroArrow' ? s.units.find((q) => q.type === 'hero') : s.units.find((q) => q.uid == t.dataset.uid); if (u) view.focus(u.x, u.y); return sfx.click(); }
  if (t.id === 'talk') { const w = talk.where(s); if (w) view.focus(w.x, w.y); return sfx.click(); }
  if (t.id === 'food') { sfx.click(); if (cat !== 'food') { cat = 'food'; renderBar(); } return; }
  if (t.id === 'raidArrow') { const f = s.foes.find((q) => S.inTerr(s, Math.floor(q.x), Math.floor(q.y))) || s.foes.reduce((a, q) => (!a || Math.hypot(q.x - s.cx, q.y - s.cy) < Math.hypot(a.x - s.cx, a.y - s.cy) ? q : a), null); if (f) view.focus(f.x, f.y); return sfx.click(); }   /* 出ている敵へ。出る前の砦は映さない */
  if (t.id === 'raid') { const f = s.foes.find((q) => S.inTerr(s, Math.floor(q.x), Math.floor(q.y))) || s.foes.reduce((a, q) => (!a || Math.hypot(q.x - s.cx, q.y - s.cy) < Math.hypot(a.x - s.cx, a.y - s.cy) ? q : a), null); if (f) view.focus(f.x, f.y); return sfx.click(); }
  if (d.one) return selectUnits([+d.one]);
  if (d.unit) {
    if (d.unit === 'none') return selectUnits([]);
    if (d.unit === 'home') { for (const u of s.units.filter((q) => selU.includes(q.uid) && q.home != null)) Bt.order(s, [u.uid], ...Bt.musterAt(s, u.home)); sfx.move(); return renderArmy(); }
    if (d.unit === 'explore') { const on = !s.units.filter((u) => selU.includes(u.uid)).every((u) => u.explore); Bt.explore(s, selU, on); sfx.move(); if (on) { tell('explore'); if (heroSel()) voice.say('hero_explore'); } return renderArmy(); }
    const ids = d.unit === 'hero' ? [s.units.find((u) => u.type === 'hero').uid] : Bt.army(s).map((u) => u.uid);
    const all = ids.length && ids.every((i) => selU.includes(i));
    if (!all && d.unit === 'hero') { const h = s.units.find((u) => u.type === 'hero'); view.focus(h.x, h.y); }
    return selectUnits(all ? [] : ids, e.shiftKey);
  }
  if (t.id === 'btnHeat') { sfx.click(); heatOn = !heatOn; t.classList.toggle('on', heatOn); heatAt = 0; if (!heatOn) view.showHeat(null); return; }
  if (t.id === 'btnCine') { sfx.click(); return setCine(!document.body.classList.contains('cine')); }
  if (d.gfx) { meta.gfx = d.gfx; writeJSON(META, meta); view.setGfx(d.gfx); sfx.click(); return showMenu(); }
  if (d.menu === 'resume') { $('#modal').hidden = true; return; }
  if (d.menu === 'title') { save(); sfx.click(); return toTitle(); }
  if (d.menu === 'quit' && !d.sure) { t.dataset.sure = 1; t.classList.add('sure'); t.innerHTML = '本当にやめる<small>この回の続きは遊べなくなる</small>'; return sfx.click(); }   /* 取り返しがつかないので、2回押して確かめる */
  if (d.menu === 'quit') { s.over = s.over || 'lose'; return showEnd(); }
  if (d.skill && sel) {
    const i = sel.y * s.w + sel.x, q = S.skillInfo(s, i); if (!q || q.done) return; const K = SKILL[q.k], ok = S.learnSkill(s, i);
    if (ok) { view.burst(sel.x, sel.y, 22, '#8fd0ff'); view.popIcon(i, K.icon); S.log(s, K.icon, `${UNITS[q.k].name}が「${K.name}」を覚えた。${K.tip}`, 'good'); }
    else flashTip(q.why === 'ore' ? `🔒 ${VEIN[q.ore].icon} ${VEIN[q.ore].name}のとなりに ⛏️ 石切り場が要る` : '🚫 資源が足りない', sel.x, sel.y);
    return after(ok, 'upgrade');
  }
  if (d.boost && sel) {
    const i = sel.y * s.w + sel.x, k = d.boost, id = s.b[i].id, q = S.boostInfo(s, i, k);
    const ok = S.boost(s, i, k);
    if (ok) { view.burst(sel.x, sel.y, 14, '#ffd95a'); view.popIcon(i, BOOST_NAME[id]?.[k]?.[0] || S.BOOST.kinds[k].icon); }
    else if (q) flashTip(q.max ? '⬆ もう最大ランク' : `🚫 ${boostWhy(q)}`, sel.x, sel.y);
    return after(ok, 'upgrade');
  }
  if (d.hut) { const i = +d.hut; if (!s.b[i]) return; selectUnits([]); sel = { x: i % s.w, y: (i / s.w) | 0 }; return renderInfo(); }
  if (d.act && sel) {
    if (d.act === 'close') sel = null;
    else if (d.act === 'up') { const ok = S.upgrade(s, sel.x, sel.y); if (ok) view.burst(sel.x, sel.y, 12); return after(ok, 'upgrade'); }
    else if (d.act === 'gounit') { const g = Bt.garrisonOf(s, sel.y * s.w + sel.x); if (g && g.unit) selectUnits([g.unit.uid]); }
    else if (d.act === 'rush') { if (S.rushSite(s, sel.x, sel.y)) { sfx.move(); view.sync(s); renderAll(); save(); } }
    else if (d.act === 'demolish') { if (S.demolish(s, sel.x, sel.y)) { sfx.boom(); view.burst(sel.x, sel.y, 20, '#8a8478'); sel = null; } else { sfx.bad(); flashTip(s.ship && s.b[sel.y * s.w + sel.x]?.id === 'spacecenter' ? '🚀 組み立てを始めた宇宙センターは取り壊せない' : '🚫 取り壊せない', sel.x, sel.y); } view.sync(s); renderAll(); save(); }
    renderInfo();
  }
});

// 建物カード（ホバー）と特性のチップ表示
$('#builds').addEventListener('pointerover', (e) => { const b = e.target.closest('[data-b]'); if (b && hoverCard !== b.dataset.b) { hoverCard = b.dataset.b; renderCard(); } });
$('#builds').addEventListener('pointerleave', () => { hoverCard = null; renderCard(); });
$('#perks').addEventListener('pointerover', (e) => {
  const p = e.target.closest('[data-perk]'), tip = $('#tip');
  if (!p) return;
  const r = p.getBoundingClientRect();
  tip.className = 'ok'; tip.hidden = false;
  { const k = p.dataset.perk, d = k.startsWith('gov:') ? GOVS[k.slice(4)] : PERKS[k]; tip.textContent = `${d.name}：${fxWords(d.fx).join('、') || S.fxChips(d.fx).join(' ')}`; }
  tip.style.left = r.right + 8 + 'px'; tip.style.top = r.top + 'px';
});
$('#perks').addEventListener('pointerleave', () => { $('#tip').hidden = true; });

const keyOf = (e) => { const c = e.code || ''; return c.startsWith('Key') ? c.slice(3).toLowerCase() : c.startsWith('Digit') ? c.slice(5) : c === 'Space' ? ' ' : c === 'Escape' ? 'escape' : c === 'Enter' || c === 'NumpadEnter' ? 'enter' : c.startsWith('Arrow') ? c.toLowerCase() : (e.key || '').toLowerCase(); };
const FOE_HUMAN = new Set(['raider', 'raider_spear', 'horseman', 'brigand', 'rebel']);   /* 声を上げて倒れる敵（獣や機械は声なし） */
let prevSpeed = 1;   /* 一時停止の前の速さ（Space で戻す） */
const closeTech = () => { $('#tech').hidden = true; burnArm = null; armedTech = null; };
addEventListener('keydown', (e) => {
  if (keyOf(e) === 'f' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); return toggleFull(); }   /* 全画面：いつでも F */
  if (cin.active && !cin.quiet) { const k = keyOf(e); if (!cin.S.hold && (k === 'escape' || k === ' ' || k === 'enter')) { e.preventDefault(); if (!e.repeat) k === 'escape' ? cin.skip() : cin.next(); } return; }   /* 映画：Esc で飛ばす、Space・Enter で次の場面へ */
  if (!s) return;
  const k = keyOf(e);
  /* いちばん手前の窓だけがキーを受ける */
  if (document.body.classList.contains('cine')) { if (k === 'escape') setCine(false); return; }   /* 眺めるモード：Esc で戻るだけ */
  /* 発明の窓：Esc・Enter・Space は窓を閉じるだけ（後ろの技術ツリーを閉じたり、見えないところで一時停止にしたりしない） */
  if (!$('#lore').hidden) { if ((k === 'escape' || k === 'enter' || k === ' ') && !e.repeat) { e.preventDefault(); closeLore(); } return; }
  if (!$('#modal').hidden) { if (k === ' ') e.preventDefault(); if (k === 'escape' && $('#modalBox').dataset.key === 'menu') $('#modal').hidden = true; return; }   /* 物語・選択の窓：キーでは何も起こさない */
  if (!$('#tech').hidden) { if (k === ' ') e.preventDefault(); if ((k === 'escape' || k === 't') && !e.repeat) closeTech(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;   /* ブラウザの操作（Ctrl+R など）を、ゲームの操作として受けない */
  if (k === ' ') { e.preventDefault(); if (e.repeat) return; if (speed) { prevSpeed = speed; setSpeed(0); } else setSpeed(prevSpeed || 1); }   /* 押しっぱなしで止まる・動くを繰り返さない。再開は止める前の速さ */
  else if (k === '1') setSpeed(1);
  else if (k === '2') setSpeed(3);
  else if (k === '3') setSpeed(8);
  else if (k === 'escape') {   /* 手前から1つずつ：道具 → 兵の選択 → 敵の情報 → 建物の情報 */
    if (e.repeat) return;
    if (tool) setTool(tool); else if (selU.length) selectUnits([]); else if (selE) { selE = null; renderArmy(); renderInfo(); } else { sel = null; renderInfo(); }
  }
  else if (k === 't') { if (!e.repeat) openTech(); }
  else if ((k === 'h' || k === 'g') && !s.over && !$('#hud').hidden) { if (!e.repeat) $(`#army [data-unit="${k === 'h' ? 'hero' : 'army'}"]`)?.click(); }
  else keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
addEventListener('beforeunload', save);

function popIcons(n) {
  const cand = [];
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && b.eff > 0.5 && B[b.id].prod) cand.push(i); }
  for (let k = 0; k < Math.min(3, n + 1, cand.length); k++) {
    const i = cand[Math.floor(Math.random() * cand.length)], pr = Object.keys(B[s.b[i].id].prod);
    view.popIcon(i, RES[pr[Math.floor(Math.random() * pr.length)]].icon);
  }
}

// ---------- 説明（カーソルを合わせると出る） ----------
// 祭りの場になる建物：幸福を生む文化の建物と遺産（焚き火・神殿・公園・大聖堂など。病院は除く）
const festive = (d) => (d.cat === 'culture' || d.cat === 'wonder') && d.happy > 0 && !d.noFest;
// 行列の通り道（いちばん遠い道の端から集落まで）に面しているか
const onRoute = (x, y) => view.ambient.route(s).some((r) => Math.abs((r % s.w) - x) + Math.abs(((r / s.w) | 0) - y) === 1);
// 技術の効果を短い言葉にする（技術ツリーの説明用）
const pctW = (m) => (m >= 1 ? '+' : '−') + Math.round(Math.abs(m - 1) * 100) + '%';
function fxWords(f) {
  const out = [];
  if (!f) return out;
  for (const k in f.mult || {}) out.push(`${k.startsWith('cat:') ? CATS[k.slice(4)].name + 'の建物' : B[k].name}の働き ${pctW(f.mult[k])}`);
  for (const k in f.res || {}) out.push(`${RES[k].name}の産出 ${pctW(f.res[k])}`);
  if (f.all) out.push(`すべての産出 ${pctW(f.all)}`);
  if (f.happy) out.push(`幸福 ${f.happy > 0 ? '+' : ''}${f.happy}`);
  if (f.housing) out.push(`家に住める人数 ${pctW(f.housing)}`);
  if (f.defense) out.push(`防御 ${pctW(f.defense)}`);
  if (f.defAdd) out.push(`防御 +${f.defAdd}`);
  if (f.growth) out.push(`人口の増える速さ ${pctW(f.growth)}`);
  if (f.cost) out.push(`建設費 ${pctW(f.cost)}`);
  if (f.tech) out.push(`研究費 ${pctW(f.tech)}`);
  for (const k in f.techOff || {}) out.push(`${TECHS[k].name}の研究費 ${pctW(f.techOff[k])}`);
  if (f.wonder) out.push(`遺産の建設費 ${pctW(f.wonder)}`);
  if (f.terr) out.push(`領土が ${f.terr} マス広がる`);
  if (f.poll) out.push(`汚染 ${pctW(f.poll)}`);
  if (f.pollAdd) out.push(`汚染 +${f.pollAdd}`);
  if (f.power) out.push(`発電 ${pctW(f.power)}`);
  if (f.adj) out.push(`となり合わせの効果 ${pctW(f.adj)}`);
  if (f.guard) out.push(`災厄の被害 ${pctW(f.guard)}`);
  if (f.tax) out.push('人口に応じて金が入る');
  return out;
}
const bldDoes = (d) => {
  const a = [];
  if (d.housing) a.push(`${d.housing}人住める`);
  for (const r in d.prod || {}) a.push(`${RES[r].name}を生む`);
  if (d.tw) a.push('敵を撃つ'); if (d.wall) a.push('敵を止める');
  if (d.happy > 0) a.push('幸福が上がる'); if (d.power > 0) a.push('電力を生む'); if (d.store) a.push('資源の上限が増える');
  if (d.cat === 'wonder') a.push('遺産');
  return a;
};
const bldLine = (d) => { const a = bldDoes(d); return `${d.icon} <b>${d.name}</b>${a.length ? '：' + a.slice(0, 2).join('、') : ''}`; };
/** その建物が何をするかを一言で。説明のある建物は最初の一文、ほかは働きから */
const BLD_WHAT = { center: '文明の中心。耐久が 0 になると、そこで終わり', campfire: '知識を生み、まわりを寒さから守る', storehouse: 'ためられる資源の上限を増やす', depot: 'ためられる資源の上限を大きく増やす', outpost: '領土を広げ、道を通す', castle: '騎士が1体つき、近づく敵を弩で撃つ', spacecenter: '宇宙船を組み立てる', levee: 'となりの 8 マスを洪水から守る', well: 'まわりを火事と病から守る', canal: '畑へ水を引く', hospital: '病を防ぎ、幸福を上げる', stonehenge: '知識の産出が増える', greatlibrary: '知識の産出が増える', pyramid: '建設費が安くなる', cathedral: '幸福が上がり、人口が早く増える' };
const bldWhat = (d) => { if (BLD_WHAT[d.id]) return BLD_WHAT[d.id]; if (d.gar) return `${UNITS[d.gar].name}が1体つく`; const a = bldDoes(d); return a.length && !d.tw && !d.wall ? a.join('、') : d.tip ? d.tip.split('。')[0] : a.join('、') || CATS[d.cat]?.tip.split('。')[0] || ''; };
function techHint(id) {
  const t = TECHS[id], st = S.techState(s, id), cost = S.techCost(s, id);
  const unl = Object.values(B).filter((d) => d.tech === id), fx = fxWords(t.fx);
  let h = `<b>${t.icon} ${t.name}</b><p>費用：💡知識${fmt(cost)} ${costHTML(S.techRes(s, id))}　研究の時間 ${S.techTime(s, id)}秒　時代ポイント +${S.techPts(id)}</p>`;
  if (st === 'run') h += '<p>研究中。終わると効果が出る。</p>';
  if (st === 'wait') h += '<p>予約ずみ（費用は払ってある）。押すと取り消して、費用が戻る。</p>';
  if (s.lab && (st === 'ok' || st === 'req') && S.canQueue(s, id)) h += '<p>Shift を押しながらクリックで予約（費用を先に払う）。</p>';
  if (unl.length) h += `<p>建てられるようになる</p><p>${unl.map(bldLine).join('<br>')}</p>`;
  if (fx.length) h += `<p>効果：${fx.join('、')}</p>`;
  if (!unl.length && !fx.length) h += '<p>次の技術へ進むための土台。</p>';
  if (S.focusOff(s, id) < 1) h += `<p>${S.FOCUS[s.focus].icon} ${S.FOCUS[s.focus].name}：研究費 −15%</p>`;
  if (t.req?.length) h += `<p>${t.req.every((r) => s.techs[r]) ? '' : '<span class="ng">先に要る：</span>'}${t.req.filter((r) => !s.techs[r]).map((r) => TECHS[r].icon + TECHS[r].name).join('、')}</p>`;
  if (st === 'done') h += '<p>✔ 研究済み</p>';
  else if (st === 'ok' && s.res.know < cost) h += `<p class="ng">知識が あと ${fmt(cost - s.res.know)} 足りない</p>`;
  return h;
}
function hintText(key) {
  if (key.startsWith('x:')) return `<p>${key.slice(2)}</p>`;
  if (key === 'crisis') { const c = S.crisisInfo(s); return c ? `<b>${c.def.icon} ${c.def.name}</b><p>${c.live ? `いま起きている。あと ${Math.ceil(c.left)} 秒で終わる。` : `あと ${Math.ceil(c.left)} 秒で来る。`}</p><p>${c.def.desc}</p>${c.def.win ? `<p><b>🏁 乗り切る条件</b>：${c.def.win}</p>` : ''}${(c.def.prep || []).length ? `<p><b>備え</b>：${c.def.prep.join('／')}</p>` : ''}` : ''; }
  if (key.startsWith('tech:')) return techHint(key.slice(5)) + (S.canBurn(s, key.slice(5)) ? `<p class="ng">⏳ 知識が足りない。2回押すと、寿命 ${S.burnYears(s, key.slice(5))} 年で払って研究する。</p>` : '');
  if (key.startsWith('cat:')) { const c = key.slice(4), m = s.work?.[c] ?? 1; return `<b>${CATS[c].icon} ${CATS[c].name}</b><p>${CATS[c].tip.split('。')[0]}。</p>${m !== 1 ? `<p class="ng">${m ? '残業中（働き手2倍・産出1.5倍）' : '停止している'}</p>` : ''}`; }
  if (key === 'workmode') return '<b>👷 働き方</b><p>この分野の建物の働き方。停止（働き手を使わない）／通常／残業（働き手2倍で産出1.5倍）。働き手が足りないときは、止める分野を選ぶ。</p>';
  if (key === 'narr') return `<b>🎙️ 朗読中：${voice.nowId ? TECHS[voice.nowId].name : ''}</b><p>${voice.queue.length ? `このあと ${voice.queue.map((q) => TECHS[q].name).join('、')}。` : ''}押すと、いまの朗読をやめて次へ進む。</p>`;
  if (key === 'unithome') return '<b>小屋へ戻る</b><p>選んだ兵を、それぞれの小屋の前へ戻す。</p>';
  if (key === 'gounit') return '<b>この小屋の兵を選ぶ</b><p>選んだあと、地面を右クリックで移動、敵を右クリックで攻撃。</p>';
  if (key === 'rush') return '<b>⏫ 先に建てる</b><p>この敷地を順番の先頭にする。職人の組がふさがっていれば、いちばん後に始めた敷地と入れ替わる（そちらは進みを残して待つ）。</p>';
  if (key === 'explore') return '<b>🧭 自動探索</b><p>いちばん近いまだ見ていない場所へ、自分で歩き続ける。敵に会うと戦う。体力が半分を切るか、行ける場所がなくなると集落へ戻る。地面を右クリックすると止まる。</p>';
  if (key === 'tool:plant') return `<b>🌱 植林</b><p>空いた草地を森にする（🍖${S.PLANT_COST.food}）。森は木材の採れる場所になり、竜巻を弱める。塔のまわりの森は射程を縮める。</p>`;
  if (key === 'tool:demolish') return '<b>🧨 撤去</b><p>建物を壊して空き地に戻す。費用の3割が戻る（建設中なら8割）。</p>';
  if (key.startsWith('dis:')) return `<b>${Dz.DIS[key.slice(4)].icon} ${Dz.DIS[key.slice(4)].name}</b><p>${DIS_TIP[key.slice(4)]}</p>`;
  if (key.startsWith('res:')) {
    const k = key.slice(4), r = RES[k];
    return `<b>${r.icon} ${r.name}</b>${k === 'know' ? '' : `<small>上限 ${fmt(s.st.store)}</small>`}<p>${r.tip}</p>${k === 'food' ? `<p>住民は1人あたり毎秒0.15を食べる（いま ${fmtRate(s.pop * 0.15)}）。${foodLeft() < 600 ? `<b class="ng">このままだと、あと約${Math.ceil(foodLeft())}秒で尽きる。</b>` : ''}</p><p><b>尽きると</b>：${HUNGER}</p>` : ''}${k !== 'know' && s.res[k] >= s.st.store - 0.5 ? '<p class="ng">上限に達している。使うか、📦 貯蔵庫を建てよう。</p>' : ''}${s.st.keep[k] ? `<p>維持費 -${fmtRate(s.st.keep[k])}/秒</p>` : ''}`;
  }
  if (key.startsWith('role:')) { const R = ROLE[key.slice(5)]; return `<b>${R.icon} ${R.name}</b><p>${R.tip}</p>`; }
  if (key === 'hero') return `<b>🧑‍🔬 航（わたる）</b><p>${UNITS.hero.tip}</p><p>押すと選択（H キー）。</p>`;
  if (key === 'army') return `<b>⚔️ 兵</b><p>${TIPS.army}</p><p>押すと全員を選択（G キー）。</p>`;
if (key === 'raid') { const r = Bt.raidInfo(s); if (!r) return ''; const word = (list) => { const n = {}; for (const e of list) { const k = e.boss ? '隊長' : FOES[e.id].name; n[k] = (n[k] || 0) + 1; } return Object.entries(n).map(([k, c]) => `${k}${c}`).join('、'); }; const kinds = new Set(); for (const g in r.cols) for (const e of r.cols[g]) kinds.add(e.boss ? 'boss' : FOES[e.id].kind);
    return `<b>⚔️ 第${r.n}波　あと${r.left}秒</b><p>1分ごとに、東西南北の敵の砦のうち2〜4か所から同時に敵が出る。4波ごとに敵は強くなる。</p>` + `<p>次に来る敵：${word(Object.values(r.cols).flat())}。${Object.keys(r.cols).length} つの方角から同時に来る。どの方角かは、出てくるまで分からない。</p>` + [...kinds].map((k) => `<p>${FOE_KIND[k].icon} <b>${FOE_KIND[k].name}</b>：${FOE_KIND[k].tip} 得意な守り：${goodVs(k)}。</p>`).join('') + (r.fin ? '<p><b>🚀 最終防衛</b>：敵の半分は宇宙センターへ、残りは集落へ向かう。センターのそばに敵がいるあいだ、組み立てが 3 分の 1 の速さになる。</p>' : '') + '<p>兵を選んで砦を右クリック（タップ）すると攻める。壊すと、その方角から来る敵は、次の2波のあいだ半分になり、そのあと別の場所に建て直される。何か所でも同時に壊せる。領土に近づきすぎた砦は、襲撃の始まりに離れた場所へ移る。</p>'; }
  if (key === 'road') return '<b>🛣️ 道</b><p>集落のまわりか、道のそば（2マス以内）にあり、荷が早く届く。集落から近いほど効く：道のり 6 マスまでは産出・収容 +20%、遠くなるほど減って 20 マスより先は +5%。</p><p>道のそばの 🏪 市場・貯蔵庫は中継点になり、そこから数え直す。道は開拓地を建てると自動で通る。</p>';
  if (key === 'fire') return '<b>🔥 火事</b><p>となりの建物の数。火はとなりへ移る。雷が落ちて出ることもある（塔が近くにあれば塔が受ける）。雨の日は早く消える。道・壁・水辺で止まり、航や兵が近くにいれば消える。⛲ 井戸のまわりは燃え移らない。二方以上が空き地か道なら、住民の消火が間に合う。</p>';
  if (key === 'slab') return '<b>🖼️ 石板のそば</b><p>航が描き残した石板。12年で花、40年で屋根がつく。近くの家2軒につき幸福+1（花で最大+2、屋根で最大+4）。建物を上に建てると失われる。</p>';
  if (key === 'parade') return '<b>🏮 沿道</b><p>祝いの行列が前を通る。収穫祭と時代が進んだとき、沿道の家2軒につき幸福+1、焚き火・神殿・公園・大聖堂は1軒で+2（合わせて最大+15）。行列は集落からいちばん遠い道の端から来る。</p>';
  if (key === 'led') return '<b>🧑‍🔬 指導</b><p>航がそばにいる。産出+10%。</p>';
  if (key === 'eraBtn') {
    const a = S.advanceInfo(s);
    if (a) return `<b>${ERAS[a.next].icon} 次の時代：${ERAS[a.next].name}</b><p>🔬 時代ポイント ${a.checks[0].have}/${a.checks[0].need}。技術を研究すると 2〜4 点ずつたまり、そろうと自動で進む。</p><p>時代が進むと、塔・兵の小屋・壁・家などの数の上限が増え、国家の体制を選び直す。敵の波は時代に関係なく、4 波ごとに強くなる。</p>`;
    const l = S.launchInfo(s); if (!l) return '';
    if (s.ship) return `<b>${SHIP.icon} ${SHIP.name}　組み立て ${l.stage + 1}/${SHIP.stages.length}</b><p>3 工程で ${l.secs} 秒。宇宙センターのそば（${SHIP.haltR} マス以内）に敵がいるあいだは、作業が 3 分の 1 の速さになる。電気か人手が足りないと、そのぶん遅くなる。</p><p>組み立てのあいだ、敵の半分は宇宙センターを、残りは集落を狙う。300 年が尽きる前に組み上げれば帰れる。</p>`;
    return `<b>${SHIP.icon} ${SHIP.name}の組み立て</b><p>要るもの：🛰️ 宇宙センター（稼働中）、🚀 ロケット、🫧 生命維持の技術、そして 3 工程ぶんの 💰${fmt(SHIP.stage.gold * 3)} 🪨${fmt(SHIP.stage.stone * 3)} 💡${fmt(SHIP.stage.know * 3)}。払うのは 1 回。</p><p>押すと ${l.secs} 秒の組み立てが始まる。そのあいだ敵の波は宇宙センターと集落の両方を狙い、センターのそばに敵がいると作業が 3 分の 1 の速さになる。寿命の残りが ${Math.ceil(l.secs / LIFE.ticksPerYear)} 年より少ないと間に合わない。</p>`;
  }
  if (key === 'season') { const q = SEASONS[S.season(s)]; return `<b>${q.icon} ${q.name}</b><p>${TIPS.season}</p>`; }
  if (key === 'district') return `<b>🏘️ 街区</b><p>${TIPS.district}</p>`;
  if (key === 'range') return `<b>🎯 射程</b><p>${TIPS.range}</p>`;
  if (key === 'heat') return '<b>🏘️ 住みやすさ</b><p>空き地を色分けする。建物を選んでいるときはその建物の向き不向き（緑ほど効率が高く、赤は低いか建てられない）、選んでいないときは家の住みやすさ。</p>';
  if (key === 'life') return `<b>⏳ 寿命</b><p>${TIPS.life}</p>`;
  return TIPS[key] ? `<p>${TIPS[key]}</p>` : '';
}
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest?.('[data-tip]'), hint = $('#hint');
  if (!el || !s || e.pointerType === 'touch') { hint.hidden = true; return; }
  showHint(el);
});
function showHint(el) {
  const hint = $('#hint'), h = hintText(el.dataset.tip);
  hint.hidden = !h;
  if (!h) return;
  hint.innerHTML = h;
  /* 出しっぱなしにしない：読み終わるころに消える（長い説明ほど長く） */
  clearTimeout(flashHint.t); clearTimeout(showHint.t); showHint.t = setTimeout(() => { hint.hidden = true; }, 3500 + hint.textContent.length * 70);
  const r = el.getBoundingClientRect();
  hint.style.left = Math.max(8, Math.min(innerWidth - hint.offsetWidth - 8, r.left + r.width / 2 - hint.offsetWidth / 2)) + 'px';
  if (r.top > innerHeight / 2) { hint.style.top = ''; hint.style.bottom = innerHeight - r.top + 8 + 'px'; } else { hint.style.bottom = ''; hint.style.top = r.bottom + 8 + 'px'; }
}
// 指で触ったかどうか（技術ツリーは、指なら1回目で説明・2回目で研究）
let touchTap = false, armedTech = null;
addEventListener('pointerdown', (e) => { touchTap = e.pointerType === 'touch'; if (!e.target.closest?.('[data-tech]')) { armedTech = null; if (touchTap) $('#hint').hidden = true; } if (!touchTap) $('#hint').hidden = true; }, true);
// ---------- ループ ----------
let last = performance.now();
let edge = null, eraLook = 0;
addEventListener('pointermove', (e) => { edge = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, map: e.target === $('#view') && !(e.buttons & 1), held: e.buttons !== 0 } : null; });
/* カーソルが窓の外へ出ても、出た向きへ動かし続ける（戻ってくるか、6秒たつまで） */
document.documentElement.addEventListener('pointerleave', (e) => { edge = e.pointerType === 'mouse' ? { x: Math.max(0, Math.min(innerWidth, e.clientX)), y: Math.max(0, Math.min(innerHeight, e.clientY)), map: true, out: performance.now() } : null; });
addEventListener('blur', () => { edge = null; });
function frame(now) {
  requestAnimationFrame(frame);   // 先に次の予約を入れ、途中で例外が出ても進行が止まらないようにする
  /* 120Hz などの画面でも、描くのは毎秒およそ60回まで。窓を開いて止まっているあいだは、後ろの盤面を30回に落とす */
  if (now - last < (!cin.active && (!$('#modal').hidden || !$('#tech').hidden) ? 30 : 12.5)) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; if (loading || settling || curtain) return;   /* 始まる前の準備中は、何も描かない */
  if (airing) return airStep();
  if (s && !s.over) { const id = s.labDone?.at(-1) || s.lab?.id; if (id) prep.want(id); prep.step(!$('#tech').hidden || !$('#modal').hidden, !!s.labDone?.length); if (!$('#tech').hidden || !$('#modal').hidden) { if (!(eraLook++ % 30)) { const c = S.advanceInfo(s)?.checks[0], y = S.yearsLeft(s); if (y > 15 && c && c.have >= c.need * 0.5) prep.era(s.era + 1); else if (y <= 40) prep.era(s.era, true); /* 寿命が近い：結末の舞台 */ } prep.eraStep(); } } else prep.drop();   /* 次の時代が近づいたら、渡る映画の舞台も用意する。盤面を引っかけないよう、窓が開いて止まっている間だけ */
  if (cin.active) return cin.update(dt);   /* 映画のあいだは、盤面を描かず、時間も進めない */
  if (s) {
    /* 選択待ちが残っているのに窓が出ていなければ、出す */
    if (s.pend.length && $('#modal').hidden && !s.over && $('#lore').hidden && performance.now() >= holdModal) showPending();
    /* ホバー：1フレームに1回。カメラが動いたら、止まっているカーソルの下も当て直す */
    { const c = view.camera.position, t = view.controls.target, key = `${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)},${t.x.toFixed(2)},${t.z.toFixed(2)}`;
      const hb = lastHov && s.b[lastHov[1] * s.w + lastHov[0]], hk = hb && !tool ? `${hb.id},${hb.id === 'site' ? Math.ceil(hb.need - hb.t + (hb.walk || 0)) : 0}` : '';   /* 工事が進んだら、札の数字も進める */
      if (key + hk !== hovCam) { hovCam = key + hk; if (hovAt && !hovEv) hovEv = hovAt; }
      if (hovEv && !s.over && performance.now() >= tipHold) { const h = hovEv; hovEv = null; const p = tool ? view.pick(h.x, h.y) : view.pickB(h.x, h.y); onHover(p?.x, p?.y, h.x, h.y); aimHint(h); } }
    const paused = !$('#modal').hidden || !$('#tech').hidden || !$('#lore').hidden || ending;
    if (!s.over && !paused && speed > 0 && s.intro == null) {
      acc += dt * speed;
      let n = 0;
      while (acc >= 1 && n < 10) {
        S.tick(s); acc -= 1; n++;
        if (s.pend.length || s.over) { acc = 0; break; }
      }
      /* 戦いと災害は、選択待ち（時代の進化など）のあいだは進めない。進める量は 0.25 秒ずつに分ける（遅い機械の8倍速でも、経済と同じ速さで進む） */
      if (!s.pend.length) for (let rem = dt * speed; rem > 1e-6 && !s.over; rem -= 0.25) { const h = Math.min(0.25, rem); Bt.step(s, h); Dz.step(s, h); }
      disEvents(); if (fxTick !== s.tick) { fxTick = s.tick; districtFx(); canalFx(); }
      builtEvents();
      foundEvents(); claimEvents();
      warEvents(); lostStep(dt);
      labDone();
      if (!n && (s.foes.length || selU.length)) { renderRaid(); if (performance.now() % 300 < 20) renderArmy(); } else if (!n && selE && performance.now() % 300 < 20) renderArmy();
      if (n || s.over) {   /* 勝ち負けは、ティックの合間（戦いの処理）で決まることもある */
        view.sync(s);
        view.setShip(S.shipFrac(s));
        renderAll(); toasts(); showPending();
        if (n) popIcons(n);
        if (tool && s.tick % 3 === 0) refreshSites();
        if (s.tick % 10 < n) save();
        if (s.over === 'lose' || s.over === 'time') showEnd();
        if (s.over === 'win' && !ending) { ending = true; if (tool) setTool(tool); sfx.launch();
          /* 見送り：発射台のまわりに人が集まって手を振り、歓声が上がる。昇りきったら、画面が玄関の灯りの色に包まれてから結末へ */
          { const ci = s.b.findIndex((b) => b && b.id === 'spacecenter'), px = ci >= 0 ? (ci % s.w) + 0.5 : s.cx + 0.5, py = ci >= 0 ? ((ci / s.w) | 0) + 0.5 : s.cy + 0.5; view.stage.sendoff(s, px, py); if (view.cine) view.direct({ x: px, z: py }, 9, 9, 3); else view.focus(px, py);   /* カメラも発射台へ */ for (const w of [900, 2400, 4200]) setTimeout(() => sfx.cheer(0.8), w); }
          view.launchRocket(() => { view.fireworks(14); warmFade(showEnd); }); }
      }
    }
    const px = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const pz = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if ((px || pz) && $('#modal').hidden && $('#tech').hidden && $('#lore').hidden) view.pan(px * dt * 60, pz * dt * 60);
    /* 技術ツリーを開いているあいだは、地図と同じく、マウスを端へ寄せるとツリーがその向きへ流れる */
    else if (edge && !$('#tech').hidden && $('#lore').hidden && document.hasFocus()) {
      const t = $('#tree'), q = t.getBoundingClientRect(), E = edge.out ? 4 : 56, k = (d) => (d < E ? (edge.out ? 1 : Math.min(1, 0.3 + 0.7 * (1 - Math.max(0, d) / E))) : 0);
      if (edge.out && performance.now() - edge.out > 6000) edge = null;
      else { t.scrollLeft += (k(q.right - edge.x) - k(edge.x - q.left)) * dt * 1100; t.scrollTop += (k(q.bottom - edge.y) - k(edge.y - q.top)) * dt * 1100; }
    }
    /* マウスを画面の端へ寄せると、その向きへ動く */
    else if (edge && !edge.held && $('#modal').hidden && $('#tech').hidden && document.hasFocus()) {
      /* 端から60pxで動き始め、端に近いほど速い。ボタンなどの上では、端ぎりぎり（6px）のときだけ動く */
      if (edge.out && performance.now() - edge.out > 6000) edge = null;
      else {
        /* 端から80pxで動き始め、端に近いほど速い。ボタンなどの上では18px。窓の外へ出たら、出た辺の向きへ全速 */
        const E = edge.out ? 4 : edge.map ? 80 : 18, k = (d) => (d < E ? (edge.out ? 1 : Math.min(1, 0.3 + 0.7 * (1 - d / E))) : 0);
        const ex = k(innerWidth - edge.x) - k(edge.x), ez = k(innerHeight - edge.y) - k(edge.y);
        if (ex || ez) view.pan(ex * dt * 38, ez * dt * 38);
      }
    }
  }
  view.update(dt, s && !s.over && $('#modal').hidden ? speed : 0.3);
  raidArrow(); unitArrows(); bonusStep(); if (s) talk.step(dt, speed, s, view, (x, y) => Fog.visible(s, x, y)); bestStep(); pauseStep();
  drawMini(performance.now());
  drawHeat(performance.now());
  if (s && s.raid?.live && !s.over && speed > 0 && $('#modal').hidden) {
    const now = performance.now();
    if (now > drumAt) { drumAt = now + 2000; if (s.b.some((b) => b && b.hp != null)) sfx.crackle(); }
  }
  syncSlabs(); slabVisit();
  // 夕焼けのうちに、鳥の群れがねぐらへ帰る（暗くなる前に渡りきる）
  if (s && !s.over && $('#title').hidden) { const dn = view.day || 0; if (lastDay < 0.72 && dn >= 0.72 && dn < 0.8 && speed > 0 && view.ambient.flock(s)) { setTimeout(() => { const f = view.ambient.lastFlock; if (f && !f.dead) view.direct(f, 14, 12, 1); }, 5000); [0, 600, 1500].forEach((ms) => setTimeout(() => sfx.nature.chirp(), 5000 + ms)); } lastDay = dn; }
  // 夜明けと日暮れの合図
  /* 時空船の最後の工程が始まった：街の人が発射台のまわりに見に集まり、リボンの子が主人公のもとへ来る（1回だけ） */
  if (s && !s.over && s.ship?.building && s.ship.stage >= SHIP.stages.length - 1 && !view.stage.offer) { const ci = s.b.findIndex((b) => b && b.id === 'spacecenter'); if (ci >= 0) view.stage.offerAt(s, (ci % s.w) + 0.5, ((ci / s.w) | 0) + 1.12); }   /* 再開したあとも置き直す */
  if (s && !s.over && s.ship?.building && s.ship.stage >= SHIP.stages.length - 1 && !s.shipFarewell) { s.shipFarewell = 1;
    const ci = s.b.findIndex((b) => b && b.id === 'spacecenter'); if (ci >= 0) { view.stage.sendoff(s, (ci % s.w) + 0.5, ((ci / s.w) | 0) + 0.5, 45, 7); view.popIcon(ci, '💐'); }
    view.stage.ribIn = 3; sfx.memory?.(); }
  if (sandLeft > 0 && s && !s.over && $('#tech').hidden && $('#lore').hidden && $('#modal').hidden && performance.now() > sandAt) { const hu = s.units?.find((u) => u.type === 'hero' && !u.down); sandAt = performance.now() + 90; sandLeft--; if (hu) { view.sand(hu.x, hu.y); if (performance.now() > sandSnd && sandLeft > 12) { sandSnd = performance.now() + 2700; sfx.play('life_sand', { vol: 0.7, rev: 0.25 }); } } else sandLeft = 0; }   /* 砂のこぼれる音（Lumina SFX） */
  if (s && !s.over && $('#title').hidden) { const nt = (view.night || 0) > (wasNight ? 0.1 : 0.2);   /* 夕焼けの始まりで日暮れ、明けきって夜明け */ if (wasNight != null && nt !== wasNight && speed > 0 && $('#modal').hidden && performance.now() > cueAt) { cueAt = performance.now() + 45000; if (nt) sfx.dusk(s.era); else sfx.dawn(); dayCues++; } if (wasNight != null && nt !== wasNight && !nt && speed > 0 && $('#modal').hidden) morningSmoke(); if (wasNight != null && nt && !wasNight && !s.firstLight && speed > 0 && $('#modal').hidden) firstLights();   /* 早送り中でも 45 秒に 1 回まで */ wasNight = nt; }
  // 主人公が家族を思う姿になった瞬間：眺めるモードなら寄って映し、小さな音を鳴らす
  if (s && view.war.heroPose !== lastHeroPose) {
    const hp = view.war.heroPose, was = lastHeroPose; lastHeroPose = hp;
    if (was === 'sketch' && !s.over) leaveSlab();
    if ((hp === 'photo' || hp === 'sketch' || hp === 'wave') && !s.over && $('#modal').hidden) {
      const h = s.units.find((u) => u.type === 'hero');
      if (h) view.direct({ x: h.x, z: h.y }, 4.2, 12, 1);
      sfx.memory(); keepsakeN++;
      tell(hp);
    }
  }
  // 行列が歩いている間は囃子。カメラが近いほど大きい
  if (s && !s.over && speed > 0 && $('#modal').hidden && performance.now() > (hayashiAt || 0)) {
    const pa = view.ambient.list.find((a) => a.parade && !a.dead && a.go);
    if (pa) {
      hayashiAt = performance.now() + 1600;
      const t = view.controls.target, far = Math.hypot(t.x - view.ox - pa.x, t.z - view.oz - pa.z) + view.camera.position.distanceTo(t) * 0.6;
      const near = Math.max(0, Math.min(1, (26 - far) / 20));
      sfx.hayashi(near, pa.parade === 'band' || pa.parade === 'float');
      hayashiN++;
      // 見物人がいれば、3〜4小節に一度の歓声
      if (hayashiN % 3 === 2 && Math.random() < 0.8 && view.stage.list.some((a) => a.key === 'parade' && !a.dead)) setTimeout(() => sfx.cheer(near), 300 + Math.random() * 500);
    } else hayashiAt = performance.now() + 400;
  }
  // 街の情景：カメラを寄せると、いちばん近い場面の物音が聞こえる（金床・小銭・茶碗・本）
  puddles(); workSounds();
  if (s && !s.raid?.live && !s.over && speed > 0 && $('#modal').hidden && performance.now() > sceneAt) {
    sceneAt = performance.now() + 2200 + Math.random() * 2600;
    const t = view.controls.target, zoom = view.camera.position.distanceTo(t); let best = null, bd = 6;
    if (zoom < 16) for (const a of view.stage.list) { if (a.dead || !SCENE_SOUND[a.id]) continue; const d = Math.hypot(t.x - view.ox - a.x, t.z - view.oz - a.z); if (d < bd) { bd = d; best = a; } }
    if (best) { const near = Math.max(0, Math.min(1, (16 - zoom) / 9)) * (1 - bd / 6); if (near > 0.08) sfx.scene(best.id, near, Math.max(-0.7, Math.min(0.7, (best.x - (t.x - view.ox)) / 5))); }
  }
  if (s && !s.raid?.live && !s.over && speed > 0 && $('#modal').hidden && performance.now() > drumAt && s.b.some((b) => b && b.fire)) { drumAt = performance.now() + 1100; sfx.crackle(); }
  if (s && !$('#hud').hidden) {
    /* 直している建物があれば、金づちの音（多いほど頻繁に） */
    { const nb = s.b.reduce((n, q) => n + (q && q.id === 'site' && !(q.walk > 0) ? 1 : 0), 0);   /* 建設中の敷地からも金づちの音 */
      if (nb && speed > 0 && !s.over && $('#modal').hidden && performance.now() > buildSndAt) { buildSndAt = performance.now() + (700 + Math.random() * 1300) / Math.min(3, nb); const kinds = BUILD_SND[Math.min(BUILD_SND.length - 1, s.era)], key = kinds[(Math.random() * kinds.length) | 0], o = { vol: 0.26, rev: 0.25, jit: 0.15, pan: Math.random() * 1.2 - 0.6 }; if (!sfx.play(key, o)) sfx.play('hammer', o); } }
    if (view.war.scaf.size && speed > 0 && !s.over && $('#modal').hidden && performance.now() > hammerAt) { hammerAt = performance.now() + (900 + Math.random() * 1600) / Math.min(3, view.war.scaf.size); sfx.play('hammer', { vol: 0.3, rev: 0.25, jit: 0.12, pan: Math.random() * 1.2 - 0.6 }); if (Math.random() < 0.35) sfx.play('hammer', { vol: 0.24, at: 0.18, rev: 0.25, jit: 0.12 }); }
    sfx.ambient({ canal: canalNear(), camps: (s.camps || []).length, dis: disNear(), rain: !!s.rainy, fire: s.b.some((b) => b && b.fire), era: s.era, night: view.night || 0, active: !s.over && $('#title').hidden, season: S.season(s), pop: s.pop, near: Math.max(0, Math.min(1, (30 - view.camera.position.distanceTo(view.controls.target)) / 22)) });
    const cr = s.crises[0] && s.crises[0].at - s.tick < 60 ? s.crises[0].i : -1;
    /* 災害は空模様も変える：竜巻・洪水は嵐、吹雪は雪、干ばつの間は降らない。竜巻と吹雪は空が暗くなる */
    const dk = new Set((s.dis || []).map((d) => d.k));
    view.gloomTo = dk.has('tornado') ? 0.45 : dk.has('blizzard') ? 0.35 : dk.has('flood') ? 0.25 : 0;
    view.blizzard = dk.has('blizzard') || cr === 0;
    view.setWeather(dk.has('blizzard') ? 'snow' : dk.has('tornado') || dk.has('flood') ? 'rain' : dk.has('drought') ? null : cr === 0 ? 'snow' : cr === 6 ? 'rain' : view.winter ? 'snow' : view.autoWeather);
    s.rainy = view.weather === 'rain' && view.wetK > 0.5;
    if (S.season(s) !== lastSeason) { if (lastSeason >= 0) { S.log(s, SEASONS[S.season(s)].icon, SEASONS[S.season(s)].name); sfx.season?.(S.season(s)); } lastSeason = S.season(s); if (lastSeason === 3) tell('winter'); else if (lastSeason === 0 && s.tick > 100) tell('spring'); }
  }
}

// タイトル背景用のデモ地形
/* 題名を先に見せ、そのあとで小分けに作る。途中で遊び始めても、ここが済むのを待ってから始まる（launch の humans） */
const demo = (async () => { for (const _ of view.setSteps(S.newGame({ seed: 20261216 }))) await painted(); if (!location.search.includes('plain')) applyRealism(view); await painted(); })().catch((e) => console.warn('demo', e));
   /* 見た目の仕上げ（Astra 作 js/realism.js）。?plain を付けると掛けない（見比べ用） */
soundBtn();
if (meta.gfx) view.setGfx(meta.gfx);
music.setOn(meta.sound); sfx.setOn(meta.sound); voice.setOn(meta.sound); voice.init();
/* 自動再生を断られたら、タイトルは「押すと開く」姿で待つ。最初の一押しで曲が始まり、題字とボタンが現れる */
music.onblock = () => { if (!s) document.body.classList.add('gate'); };
const openGate = () => { music.unlock(); if (!document.body.classList.contains('gate')) return; document.body.classList.remove('gate'); };
for (const k of ['pointerup', 'click', 'keydown']) addEventListener(k, openGate);
renderTitle();
/* 人体の形を読み終えてからタイトルの空撮を始める。遅い回線では先に始める */
const humans = Promise.all([demo, Promise.race([loadHumans().catch((e) => console.warn('people.bin', e)), new Promise((r) => setTimeout(r, 6000))])]);
humans.then(() => { if (!s && !loading) playTitle(); });
requestAnimationFrame(frame);
setTimeout(() => { if (!s) view.renderer.compileAsync(view.scene, view.camera).catch(() => {}); }, 2500);   /* 盤面の絵の準備を、タイトルのあいだに済ませる */

// ---------- 全画面 ----------
/* 画面いっぱいで遊ぶ。ボタン（右上とタイトル）か F キーで入り、もう一度押すと戻る。Esc は道具の取り消しにも使うので、使えるブラウザではゲーム側で受け、長押しで戻る */
const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement, canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const appMode = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
async function toggleFull() {
  if (!canFull) return fullNote('この端末では、ブラウザの共有メニューから「ホーム画面に追加」すると、全画面で遊べます');
  try { const r = document.documentElement;
    if (fullEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { await (r.requestFullscreen || r.webkitRequestFullscreen).call(r, { navigationUI: 'hide' }); try { await navigator.keyboard?.lock?.(['Escape']); fullEsc = !!navigator.keyboard?.lock; } catch { fullEsc = false; } fullNote(fullHow()); }
  } catch { fullNote('全画面にできませんでした'); }
}
let fullEsc = false;
const fullHow = () => (matchMedia('(pointer: coarse)').matches ? '全画面にしました。右上の「もどす」でもとに戻ります' : `全画面にしました。<kbd>F</kbd> か ${fullEsc ? '<kbd>Esc</kbd> 長押し' : '<kbd>Esc</kbd>'}でもとに戻ります`);
function fullNote(html) { let n = $('#fullNote'); if (!n) { n = document.createElement('div'); n.id = 'fullNote'; n.setAttribute('role', 'status'); document.body.appendChild(n); } n.innerHTML = html; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); }
function fullSync() {
  const on = !!fullEl(); document.body.classList.toggle('full', on); $('#hint').hidden = true;
  for (const q of ['#btnFull', '#btnFullT']) { const b = $(q); b.hidden = appMode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? '全画面をやめる' : '全画面にする'); }
  $('#btnFullT').innerHTML = on ? '<i class="fs out"></i>もとに戻す <kbd>F</kbd>' : '<i class="fs"></i>全画面で遊ぶ <kbd>F</kbd>'; $('#btnFull').innerHTML = `<i class="fs${on ? ' out' : ''}"></i><small>${on ? 'もどす' : '全画面'}</small>`;
  $('#btnFull').dataset.tip = on ? 'x:<b>もとの大きさに戻す</b>（F キー）' : 'x:<b>全画面にする</b>（F キー）。もう一度押すと戻る';
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, fullSync);
fullSync();
document.body.classList.add('ready');   /* ここまで済んでから、題字とボタンを見せる */

// デバッグ用フック
/* 鉱脈の印：置こうとしている建物に効くもの、開拓地を選んだときは全部、青銅のあとは鉄がとれるまで鉄の山 */
view.veins.want = (f) => { if (!s) return false; const d = B[tool]; if (d) return !!d.claim || VEIN[f].for.includes(d.id); { const q = sel && S.skillInfo(s, sel.y * s.w + sel.x); if (q && q.why === 'ore') return +f === q.ore; }   /* 技を覚えられない小屋を選んでいるとき：要る鉱脈 */ return f === FEAT.IRON && !!s.techs.bronze && !(s.st?.iron > 0); };
window.__game = { get hayashiN() { return hayashiN; }, get keepsakeN() { return keepsakeN; }, nearSlab: (x, y) => nearSlab(x, y), get hover() { return lastHov; }, get visitN() { return visitN; }, get dayCues() { return dayCues; }, set cueAt(v) { cueAt = v; }, set visitAt(v) { visitAt = v; }, get paradeArrived() { return paradeArrived; }, get s() { return s; }, S, view, startGame, cin, showEnd, showLore, celebrateEra, music };

/* 下のカード（建物の説明・選んだ建物）の上端を CSS へ渡す：スマホ幅で危機の帯が重ならないように */
{ const els = [$('#card'), $('#info')].filter(Boolean);
  const put = () => { let top = innerHeight; for (const e of els) { if (e.hidden || !e.offsetHeight) continue; top = Math.min(top, e.getBoundingClientRect().top); } document.body.style.setProperty('--lowB', (top < innerHeight ? Math.round(innerHeight - top + 8) : 0) + 'px'); };
  const ro = new ResizeObserver(put), mo = new MutationObserver(put);
  for (const e of els) { ro.observe(e); mo.observe(e, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); }
  addEventListener('resize', put); put(); }
/* 右上のボタンの幅を CSS へ渡す：上の札が、その下へもぐらないように */
new ResizeObserver(() => requestAnimationFrame(() => { const w = $('#ctl').offsetWidth; if (w) document.body.style.setProperty('--ctlW', w + 18 + 'px'); })).observe($('#ctl'));
