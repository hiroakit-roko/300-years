// 釣り合いを測るための自動プレイ（ブラウザなし）。例：node tools/balance-bot.mjs seeds=1,2,3 v=1（強化も使う：boost=all、難しさ：diff=0〜）
// 単純な方針で 300 年を回し、どの波で崩れるか・研究がいつ終わるかを出す。乱数は固定。
// ブラウザなしの通しプレイ：単純な方針のボットで 300 年を回し、波の圧力と研究の進みを測る
{ let z = 12345; Math.random = () => { z = (z + 0x6D2B79F5) | 0; let r = Math.imul(z ^ (z >>> 15), 1 | z); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const P = new URL('../js/', import.meta.url).href;
const S = await import(P + 'sim.js'), Bt = await import(P + 'battle.js'), D = await import(P + 'data.js');
const B = D.BUILDINGS, T = D.TECHS;
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const seeds = arg('seeds', '1,2,3').split(',').map(Number), diff = +arg('diff', 1), style = arg('style', 'def'), verbose = arg('v', '0') === '1';
const ORDER = {
  def: 'tools fire hunting building writing bronze farming currency castle iron crossbow printing gunpowder navigation artillery banking sanitation steam electricity rifling massprod science machinegun computer medicine aviation armor rocketry lifesupport laser uav internet welfare fusion mecha',
  eco: 'tools fire building writing farming currency printing hunting banking sanitation electricity science medicine bronze steam computer massprod rocketry lifesupport castle iron navigation crossbow gunpowder artillery rifling machinegun internet welfare fusion aviation armor laser uav mecha',
}[style].split(' ');
const BST = arg('boost', ''), BRATE = +arg('brate', 0.35), SPARE = +arg('spare', 0);   // spare=0.6：蔵の6割を超えて余っている資源だけで強化する
if (arg('pts', '')) D.ERA_PTS.splice(0, 8, ...arg('pts', '').split(',').map(Number)); if (arg('tpy', '')) D.LIFE.ticksPerYear = +arg('tpy', 7); if (arg('mil', '')) for (const k in T) if (T[k].war) T[k].cost *= +arg('mil', 1);   /* 試し：時代の点・1年の長さ・軍備の費用 */
if (arg('hp', '')) for (const df of D.DIFFS) df.foeHp *= +arg('hp', 1);
globalThis.LOG = arg('log', '0') === '1';
const count = (s, id) => s.st.counts[id] || 0;
function wants(s) {
  const e = s.era, t = s.techs, w = [], eco = style === 'eco';
  const add = (id, n) => { if (n > 0) w.push([id, n]); };
  add('gatherer', 1); if (!t.tools) return w;   /* 石器までは木を残す */
  add('woodcutter', 1); add('watchtower', 1); add('woodcutter', 2); add('hut_warrior', 1); add('gatherer', 2); add('watchtower', 2); add('quarry', 1); add('campfire', 2); add('storehouse', 1);
  add('hunter', 1); add('fisher', 1); add('hut_archer', 1); add('quarry', 2);
  add('temple', 3); add('farm', Math.min(8, 2 + e * 2)); add('market', 3); add('barracks', 1);
  add('woodcutter', 2 + e); add('quarry', 2 + e); add('storehouse', 1 + (e >= 1) + (e >= 3));
  add('outpost', Math.min(S.outpostCap(s), eco ? 1 : arg('flags', 3) | 0)); add('watchtower', eco ? 2 : 4);
  add('stonetower', eco ? 2 : 4); add('hut_sword', 2); add('castle', 1); add('university', 3); add('bank', 3); add('hut_crossbow', 1);
  add('cannontower', 2); add('hut_musket', 2); add('factory', 3); add('port', 1); add('hut_cannon', 1); add('depot', 1); add('coalplant', 1); add('hut_rifle', 2);
  add('turret', eco ? 2 : 4); add('lab', 2); add('coalplant', 2); add('lab', 3); add('stonetower', 6); add('hut_tank', 1); add('hut_plane', 1); add('hut_drone', 2); add('lasertower', 3);
  add('coalplant', 3); add('spacecenter', 1); add('turret', 6); add('hut_mech', 1); add('factory', 4); add('bank', 4);
  return w;
}
const HOMES = ['tower', 'apartment', 'stonehouse', 'hut', 'tent'];
function spots(s, id) {
  const def = B[id], out = [];
  const front = def.tw || def.gar || def.wall;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!S.inTerr(s, x, y)) continue;
    const c = S.canPlace(s, id, x, y); if (!c.ok) continue;
    const d = Math.hypot(x - s.cx, y - s.cy);
    let score;
    if (def.claim) score = -d;                                             // 開拓地は端へ
    else if (front) { const ax = Math.min(Math.abs(x - s.cx), Math.abs(y - s.cy)); score = Math.abs(d - 3.5) + ax * 0.7 + ((x * 7 + y * 13 + (s.st.counts[id] || 0) * 5) % 4) * 0.3; }   // 砦の軸の近く、集落から3〜4マス
    else score = d - (c.m || 1) * 3;
    out.push([score, x, y]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
function tryBuild(s, id) {
  if (!S.unlocked(s, id)) return false;
  const cost = S.costOf(s, id); if (!S.canAfford(s, cost) || S.workNeed(s, id) > s.st.free) return false;
  if (s._reserve && !B[id].tw && !B[id].gar && !B[id].prod && !B[id].housing) for (const k in s._reserve) if ((s.res[k] - (cost[k] || 0)) < s._reserve[k]) return false;   /* 研究のぶんを残す */
  const sp = spots(s, id); if (!sp.length) return false;
  const ok = S.place(s, id, sp[0][1], sp[0][2]).ok; if (ok && globalThis.LOG && s.tick < 420) console.log(`  t${s.tick} build ${id} @${sp[0][1] - s.cx},${sp[0][2] - s.cy} wood${Math.round(s.res.wood)} food${Math.round(s.res.food)} free${s.st.free}`); return ok;
}
function act(s, stat) {
  while (s.pend.length) S.choose(s, 0);
  // 研究
  let reserve = null;
  for (const id of ORDER) { if (s.techs[id]) continue; if (S.techState(s, id) !== 'ok') continue; if (S.study(s, id) === "run") { stat.tech.push([id, Math.round(s.tick / 60 * 10) / 10]); break; } if (s.res.know >= S.techCost(s, id) * 0.6) { reserve = S.techRes(s, id); s._hold = s.res.know >= S.techCost(s, id); } break; }
  s._reserve = reserve; if (!reserve) s._hold = false;
  if (s._hold && s.foes.length === 0) return;   /* 知識がたまっていたら、副資源がたまるまで建てない */
  if (s.tick % 3) return;
  // 家：働き手が足りない・人口が上限に近いとき
  if (s.st.free < 3 && s.tick > 20) {
    let done = false;
    for (let i = 0; i < s.b.length && !done; i++) { const b = s.b[i]; if (b && B[b.id].housing && !B[b.id].fixed) { const u = S.upgradeInfo(s, i % s.w, (i / s.w) | 0); if (u && u.ok) { S.upgrade(s, i % s.w, (i / s.w) | 0); done = true; } } }
    if (!done && S.homeCount(s) < S.homeCap(s)) for (const h of HOMES) if (tryBuild(s, h)) { done = true; break; }
  }
  // 塔・兵舎の改築
  if (s.tick % 9 === 0) for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (b && (B[b.id].tw || B[b.id].gar || B[b.id].store)) { const u = S.upgradeInfo(s, i % s.w, (i / s.w) | 0); if (u && u.ok) { S.upgrade(s, i % s.w, (i / s.w) | 0); break; } } }
  for (const [id, n] of wants(s)) { if (count(s, id) >= n) continue; if (tryBuild(s, id)) break; }
  // 兵の技：覚えられる小屋から1つずつ
  if (s.tick % 6 === 0 && arg('skill', '1') === '1') for (let i = 0; i < s.b.length; i++) { const q = s.b[i] && S.skillInfo(s, i); if (q && q.ok && Object.keys(q.cost).every((c) => q.cost[c] < s.res[c] * 0.2)) { S.learnSkill(s, i); stat.skill = (stat.skill || 0) + 1; break; } }
  // 強化：boost=all（塔・兵舎・生産）/ war（塔・兵舎だけ）/ out（生産だけ）。資源に余りがあるとき、段の低いものから1つずつ
  if (BST && s.tick % 6 === 0) {
    let best = null;
    for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || b.part || !B[b.id]) continue; for (const k of S.boostKinds(b.id)) { if (BST === 'war' && k === 'out' || BST === 'out' && k !== 'out') continue; const q = S.boostInfo(s, i, k); if (!q || !q.ok) continue; let r = q.lv; for (const c in q.cost) r += 2 * q.cost[c] / Math.max(1, s.res[c]); if (Object.keys(q.cost).every((c) => q.cost[c] < s.res[c] * BRATE && (!SPARE || s.res[c] > s.st.store * SPARE)) && (!best || r < best[0])) best = [r, i, k]; } }
    if (best && S.boost(s, best[1], best[2])) stat.boost++;
  }
  if (S.launchInfo(s)?.ok) { S.launch(s); stat.launch.push(Math.round(s.tick / 60 * 10) / 10); }
}
function run(seed) {
  const s = S.newGame({ seed, diff }); s.tut = null; s.intro = null; Bt.init(s);
  const stat = { boost: 0, tech: [], launch: [], razed: 0, lines: [], per: [], last: 0 };
  const hero = s.units.find((u) => u.type === 'hero');
  for (let t = 0; t < 2200 && !s.over; t++) {
    act(s, stat);
    S.tick(s);
    for (let k = 0; k < 4; k++) { Bt.step(s, 0.25); for (const e of Bt.events.splice(0)) if (e.t === 'raze') { stat.razed++; if (globalThis.LOG && s.tick < 420) console.log('  t' + s.tick + ' RAZED ' + e.id); } }
    /* 主人公は、いちばん近い敵のほうへ（集落から5マスまで） */
    if (s.foes.length && !hero.down && t % 2 === 0) { let f = null, bd = 1e9; for (const o of s.foes) { const d = Math.hypot(o.x - s.cx, o.y - s.cy); if (d < bd) { bd = d; f = o; } } if (f && bd < 7.5) Bt.order(s, [hero.uid], f.x, f.y); }
    if (t % 60 === 59) { stat.per.push(stat.razed - stat.last); stat.last = stat.razed; }
    if (t % 60 === 0 && verbose && s.ship) { const sc = s.b.find((q) => q && q.id === 'spacecenter'); console.log('  SHIP t' + t, JSON.stringify(s.ship), 'eff', sc ? sc.eff : null, 'nowire', sc?.nowire, 'pr', s.st.pr, 'free', s.st.free, 'foes', s.foes.length); }
    if (t === 2000 && verbose) for (const id of ['spacecenter']) { const why = {}; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (S.inTerr(s, x, y)) { const c = S.canPlace(s, id, x, y); why[c.ok ? 'ok' : c.why] = (why[c.ok ? 'ok' : c.why] || 0) + 1; } console.log('  WHY', id, JSON.stringify(why), 'unlocked', S.unlocked(s, id), 'power', s.st.power, s.st.pr); }
    if (t % 300 === 299 || s.over) { const c = s.b[s.cy * s.w + s.cx]; stat.lines.push(`${String(Math.round((t + 1) / 60)).padStart(2)}分 ${D.ERAS[s.era].name.padEnd(5)} 人${String(s.pop).padStart(4)} 💡${String(Math.round(s.res.know)).padStart(6)}(+${s.rate.know.toFixed(1)}) 💰${String(Math.round(s.res.gold)).padStart(6)}(+${s.rate.gold.toFixed(1)}) 🪨${String(Math.round(s.res.stone)).padStart(6)} 🍖${s.rate.food.toFixed(1)} 塔${Object.keys(B).filter((k) => B[k].tw).reduce((a, k) => a + count(s, k), 0)} 兵${Bt.army(s).length} 🚩${count(s, 'outpost')} 集落HP${c.hp == null ? 'full' : Math.round(c.hp)} 壊${stat.razed} 敵${s.foes.length} 波${s.raid.w} 技${Object.keys(s.techs).length} 🪵${Math.round(s.res.wood)}(${s.rate.wood.toFixed(1)}) 蔵${s.st.store} 空${s.st.free} 次:${(() => { const id = ORDER.find((k) => !s.techs[k]); return id ? id + '=' + S.techState(s, id) + JSON.stringify(S.techRes(s, id)) : '-'; })()} 建:${Object.entries(s.st.counts).filter(([k]) => !['road', 'plaza', 'center'].includes(k)).map(([k, v]) => k + v).join(',')}`); }
  }
  return { seed, over: (s.over || "running") + (s.lostBy ? "(" + s.lostBy + ")" : s.over === "lose" ? "(pop" + s.pop + ")" : ""), era: s.era, min: Math.round(s.tick / 6) / 10, techs: Object.keys(s.techs).length, razed: stat.razed, skill: stat.skill, boost: stat.boost, launch: stat.launch, eraAt: (s.eraAt || []).map((y) => Math.round(y * 7 / 6) / 10), lines: stat.lines, tech: stat.tech, per: stat.per };
}
for (const seed of seeds) { const r = run(seed); console.log(`seed ${seed} [${style} diff${diff}] → ${r.over} 時代${r.era} ${r.min}分 技術${r.techs} 技${r.skill || 0} 壊された建物${r.razed} 強化${r.boost} 時代到達(分)=${r.eraAt.join('/')} 発射=${r.launch.join('/')}`); if (verbose) { console.log(r.lines.join('\n')); console.log(r.tech.map((x) => x.join('@')).join(' ')); console.log('波ごとに壊された建物: ' + r.per.join(' ')); } }
