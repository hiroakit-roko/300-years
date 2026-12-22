// 効果音と環境音。音は sfx/ の録音・設計音（Lumina SFX で書き出したもの）を鳴らす。
// 風・雨・夜・火・街の「地の音」も録音のループ。人のざわめきだけは録音の素材が無いので WebAudio で作る。
const BASE = new URL('../sfx/', import.meta.url);
let ctx = null, out = null, wet = null, noiseBuf = null, on = true;
let amb = null;
let man = null;                 // manifest.json：{ key: { files, sec, gain } }
const raw = new Map();          // file -> Promise<ArrayBuffer>
const bufs = new Map();         // file -> AudioBuffer
const lastAt = new Map();       // key -> 最後に鳴らした時刻（同じ音の重なりすぎを防ぐ）
const lastPick = new Map();     // key -> 直前に選んだ変種

// 取り込みはページを開いた時点で始め、復号は音が出せるようになってから行う
const ready = fetch(new URL('manifest.json', BASE)).then((r) => r.json()).then((m) => {
  man = m;
  for (const k in m) for (const f of m[k].files) raw.set(f, fetch(new URL(f, BASE)).then((r) => r.arrayBuffer()).catch(() => null));
}).catch(() => { man = {}; });

function decodeAll() {
  ready.then(() => {
    for (const [f, p] of [...raw].sort((a, b) => (b[0] === 'game_start.m4a') - (a[0] === 'game_start.m4a'))) p.then((ab) => { if (ab && !bufs.has(f)) ctx.decodeAudioData(ab.slice(0)).then((b) => bufs.set(f, b)).catch(() => {}); });
  });
}
function init() {
  if (ctx) return true;
  try {
    ctx = new AudioContext();
    out = ctx.createGain(); out.gain.value = on ? (typeof ducked !== 'undefined' && ducked ? 0.28 : 0.9) : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    out.connect(comp).connect(ctx.destination);
    // 残響（遠くの音・大きな出来事にだけ足す）
    const len = ctx.sampleRate * 1.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.25;
    wet.connect(conv).connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    decodeAll();
    return true;
  } catch { return false; }
}
const ok = () => on && init() && (ctx.state !== 'suspended' || (ctx.resume(), true));

/**
 * 音を1つ鳴らす。
 * vol 音量 / rate 速さ（高さ）/ at 何秒後 / rev 残響の量 / pan 左右（-1〜1）/ gap 同じ音を続けて鳴らさない秒数 / jit 高さのゆらぎ / lp こもらせる周波数
 */
function play(key, { vol = 1, rate = 1, at = 0, rev = 0, pan = 0, gap = 0, jit = 0.05, lp = 0 } = {}) {
  const m = man?.[key];
  if (!m || vol <= 0.003) return false;
  const now = ctx.currentTime;
  if (gap && now + at - (lastAt.get(key) ?? -9) < gap) return false;
  let i = (Math.random() * m.files.length) | 0;
  if (m.files.length > 1 && i === lastPick.get(key)) i = (i + 1) % m.files.length;   // 同じ変種を続けない
  const b = bufs.get(m.files[i]);
  if (!b) return false;
  if (globalThis.__sfxlog) globalThis.__sfxlog.push(key);   /* 試験用：鳴らした音の控え */
  lastAt.set(key, now + at); lastPick.set(key, i);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * jit);
  g.gain.value = vol * (m.gain ?? 1);
  let node = src;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  node.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(out); } else g.connect(out);
  if (rev) { const w = ctx.createGain(); w.gain.value = rev; g.connect(w).connect(wet); }
  src.start(now + at);
  return true;
}
const P = (key, o) => () => play(key, o);

const S = {
  // ---- 操作 ----
  click: P('click', { vol: 0.55, gap: 0.03, jit: 0.08 }),
  bad: P('bad', { vol: 0.7, gap: 0.12 }),
  good: P('good', { vol: 0.7 }),
  coin: P('coin', { vol: 0.6, gap: 0.08 }),
  quest: P('quest', { vol: 0.8 }),
  tech: P('tech', { vol: 0.85, rev: 0.25 }),
  upgrade: P('upgrade', { vol: 0.8 }),
  story: P('story', { vol: 0.6, rev: 0.3 }),
  memory: P('memory', { vol: 0.65, rev: 0.45, jit: 0 }),
  warn: P('warn', { vol: 0.75, gap: 0.5 }),
  select: P('unit_select', { vol: 0.6, gap: 0.05 }),
  move: P('unit_move', { vol: 0.6, gap: 0.08 }),
  train: P('train', { vol: 0.8 }),

  // ---- 建てる・壊す ----
  /** 建てた音。分野で素材を変える */
  build(cat) {
    if (cat === 'wonder') { play('build_stone', { vol: 0.8 }); play('build_wonder', { vol: 0.9, at: 0.15, rev: 0.35, jit: 0 }); return; }
    if (cat === 'road') return void play('road', { vol: 0.55, gap: 0.04, jit: 0.1 });
    play(cat === 'material' || cat === 'infra' || cat === 'economy' ? 'build_stone' : 'build_wood', { vol: 0.8, gap: 0.05 });
    if (cat === 'economy') play('coin', { vol: 0.35, at: 0.25 });
    // 建ててしばらくは、槌の音が残る
    play('hammer', { vol: 0.22, at: 0.9, rev: 0.15 }); play('hammer', { vol: 0.14, at: 2.2, rev: 0.2 });
  },
  road: P('road', { vol: 0.55, gap: 0.04, jit: 0.1 }),
  plant: P('plant', { vol: 0.7, gap: 0.05 }),
  boom() { play('demolish', { vol: 0.95, rev: 0.25, gap: 0.15 }); },
  demolish: P('demolish', { vol: 0.8, gap: 0.15 }),

  // ---- 時代・出来事 ----
  era: P('era', { vol: 1, rev: 0.3, jit: 0 }),
  /** 物語の始まり：大鐘と一撃、低弦と遠い声のふくらみ（10秒） */
  begin(vol = 1, wait = 0) { if (!on || !init()) return; if (play('game_start', { vol, jit: 0 }) || wait > 25) return; setTimeout(() => S.begin(vol, wait + 1), 80); },   /* 最初のクリックでは音の準備がまだなので、できるまで（2秒まで）待つ */
  crisis(win) { play(win ? 'crisis_ok' : 'crisis_start', { vol: 0.9, rev: 0.3, jit: 0 }); },
  festival: P('festival', { vol: 0.85, rev: 0.2, jit: 0 }),
  /** 行列の囃子を1小節（1.6秒）。near は 0〜1、brass なら楽隊 */
  hayashi(near = 1, brass = false) { play(brass ? 'hayashi_brass' : 'hayashi', { vol: 0.2 + 0.6 * near, rev: 0.25 * (1 - near), jit: 0, lp: near < 0.3 ? 2500 : 0 }); },
  /* 荷を下ろす音：丸太・石・袋・品物 */
  haul(kind, near = 1, pan = 0) { const k = { wood: 'build_wood', stone: 'haul_stone', food: 'haul_sack', goods: 'coin' }[kind]; if (k) play(k, { vol: (kind === 'goods' ? 0.2 : kind === 'stone' ? 0.55 : 0.32) * near, rev: 0.12, jit: 0.1, pan }); },
  /* 働いている建物に寄ったときの仕事の音（止まっている建物は鳴らない） */
  work(id, near = 1, pan = 0) { const k = { woodcutter: 'build_wood', quarry: 'build_chisel', factory: 'build_steam', coalplant: 'build_steam', lodge: 'hammer', farm: 'work_sickle', well: 'work_well', fisher: 'splash', port: 'build_rope' }[id]; if (k) play(k, { vol: (k === 'build_steam' ? 0.2 : 0.28) * near, rev: 0.12, jit: 0.12, pan }); },
  /* 発射台に花や灯りをそっと置く音 */
  offer(near = 1) { play('offer', { vol: 0.3 * near, rev: 0.25, jit: 0.1 }); },
  /* 雨の中を急ぐ人の、水たまりを踏む音 */
  puddle(near = 1, pan = 0) { play('puddle', { vol: 0.3 * near, rev: 0.1, jit: 0.15, pan }); },
  /* 日暮れに家へ帰った人の、戸を閉める音 */
  door(near = 1, pan = 0) { play('door', { vol: 0.34 * near, rev: 0.15, jit: 0.1, pan }); },
  /* 街の情景に寄ったときの小さな物音（near: 0〜1、pan: 左右） */
  scene(id, near = 1, pan = 0) {
    const k = { smithy: 'scene_anvil', factory_shift: 'build_ratchet', haggling: 'coin', street_cafe: 'scene_cup', open_air_lesson: 'scene_page', seminar: 'scene_page' }[id];
    if (k) play(k, { vol: (k === 'coin' ? 0.28 : 0.4) * near, rev: 0.12, jit: 0.08, pan });
  },
  cheer(near = 1) { play('cheer', { vol: 0.2 + 0.55 * near, rev: 0.3 * (1 - near) + 0.1 }); },
  firework() { play('firework', { vol: 0.7, rev: 0.4, pan: Math.random() * 1.2 - 0.6, jit: 0.1 }); },
  launch: P('launch', { vol: 1, rev: 0.3, jit: 0 }),
  caravan: P('caravan', { vol: 0.6, rev: 0.15 }),
  rainbow: P('rainbow', { vol: 0.6, rev: 0.4 }),
  dawn: P('dawn', { vol: 0.55, rev: 0.2 }),
  /** 日暮れの合図：太鼓 → 鐘 → 時計台 */
  dusk(era = 0) { play(era < 2 ? 'dusk_drum' : era < 5 ? 'dusk_bell' : 'dusk_clock', { vol: 0.6, rev: 0.4, jit: 0 }); },
  /** 石板への立ち寄り：小さな鈴。near（0〜1）で音量 */
  visit(near = 1) { if (near > 0.05) play('visit', { vol: 0.5 * near, rev: 0.4 }); },
  season() { play('season', { vol: 0.6, rev: 0.3 }); },

  // ---- 天気・火 ----
  /** 雷鳴。far=0 は近く、1 は遠く（こもる） */
  thunder(far = 0.5) { play('thunder', { vol: 0.95 - far * 0.55, rev: 0.3 + far * 0.4, lp: far > 0.5 ? 1400 : 0, jit: 0.08 }); },
  zap: P('zap', { vol: 0.9, rev: 0.3 }),
  splash: P('splash', { vol: 0.6, gap: 0.2, jit: 0.1 }),
  douse: P('douse', { vol: 0.7, gap: 0.3 }),
  firebell: P('firebell', { vol: 0.75, rev: 0.25 }),
  crackle: P('crackle', { vol: 0.55, jit: 0.1 }),

  // ---- 戦い ----
  horn: P('horn', { vol: 0.6, rev: 0.45, gap: 6, jit: 0.03 }),
  drums: P('drums', { vol: 0.5, rev: 0.2, jit: 0 }),
  /* 災害 */
  disStart(k) { ({ tornado: () => play('tornado_warn', { vol: 0.95, rev: 0.4 }), quake: () => play('quake_hit', { vol: 0.6, rev: 0.3 }), flood: () => play('flood_surge', { vol: 0.95, rev: 0.3 }), meteor: () => play('meteor_fall', { vol: 1, rev: 0.35 }), plague: () => { play('plague_bell', { vol: 0.9, rev: 0.55 }); play('crows', { vol: 0.6, at: 0.7, rev: 0.4 }); }, drought: () => play('dry_wind', { vol: 0.9, rev: 0.3 }), blizzard: () => play('tornado_warn', { vol: 0.8, rate: 1.25, rev: 0.4 }) })[k]?.(); },
  disHit(k, big) { ({ tornado: () => play('collapse', { vol: 0.8, rev: 0.25, gap: 0.35 }), quake: () => { play('quake_hit', { vol: big ? 1 : 0.6, rev: 0.35 }); play('crack', { vol: 0.9, at: 0.25, rev: 0.3 }); if (big) play('collapse', { vol: 0.7, at: 0.6, rev: 0.3 }); }, meteor: () => play('meteor_hit', { vol: 1, rev: 0.45 }), plague: () => play('crows', { vol: 0.5, rev: 0.4, gap: 2 }) })[k]?.(); },
  disEnd(k) { if (k === 'plague') play('plague_bell', { vol: 0.5, rate: 1.3, rev: 0.5 }); play('disaster_over', { vol: 0.8, rev: 0.3 }); },
  campSpawn: P('camp_spawn', { vol: 0.9, rev: 0.4, jit: 0 }),
  campDown() { play('camp_destroyed', { vol: 1, rev: 0.3, jit: 0 }); play('crow_far', { vol: 0.5, at: 1.6, rev: 0.5 }); },
  wolfPack: P('wolf_pack', { vol: 0.7, rev: 0.6, at: 0.9 }),
  /** 攻撃の音。kind: melee / arrow / bolt / bullet / ball / rocket / laser、bld なら建物を叩く音 */
  shot(kind, bld) {
    if (bld && kind === 'melee') return void play('hit_building', { vol: 0.6, gap: 0.12, jit: 0.1 });
    if (kind === 'melee') play('sword', { vol: 0.5, gap: 0.06, jit: 0.12 });
    else if (kind === 'arrow' || kind === 'bolt') play('arrow', { vol: 0.5, rate: kind === 'bolt' ? 0.85 : 1, gap: 0.06, jit: 0.1 });
    else if (kind === 'ball' || kind === 'rocket') play('cannon', { vol: 0.75, rate: kind === 'rocket' ? 1.15 : 1, rev: 0.25, gap: 0.12 });
    else if (kind === 'laser') play('zap', { vol: 0.35, rate: 1.7, gap: 0.08 });
    else play('gun', { vol: 0.45, gap: 0.07, jit: 0.1 });
  },
  fall(foe) { play('fall', { vol: 0.6, rate: foe ? 0.9 : 1.05, gap: 0.08 }); },
  revive: P('revive', { vol: 0.75, rev: 0.3 }),
};

// ---------- 自然と暮らしの音（ときどき、小さく） ----------
const one = (key, vol, o) => () => play(key, { vol, rev: 0.25, jit: 0.1, pan: Math.random() * 1.4 - 0.7, ...o });
const chirp = one('chirp', 0.3), cricket = one('cricket', 0.22), cicada = one('cicada', 0.2), gust = one('gust', 0.35, { pan: 0 });
const suzu = one('cricket', 0.2, { rate: 1.25 });
const bark = one('bark', 0.25), hammer = one('hammer', 0.25), rooster = one('rooster', 0.3), chime = one('windchime', 0.28);
const honk = one('honk', 0.18), bikebell = one('bikebell', 0.25), blip = one('blip', 0.2);
const moo = one('moo', 0.22, { rev: 0.35 }), goose = one('goose', 0.2, { rev: 0.35 }), owl = one('owl', 0.3, { rev: 0.5 }), howl = one('wolf_howl', 0.3, { rev: 0.6 });
const LIFE_SOUNDS = { bark, hammer, rooster, chime, honk, bikebell, blip, moo, goose };

// 地の音：録音のループを鳴らしっぱなしにして、音量だけを状況に合わせて動かす
function bed(key) {
  const m = man?.[key], b = m && bufs.get(m.files[0]);
  if (!b) return null;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.loop = true;
  if (m.loop) { src.loopStart = m.loop[0]; src.loopEnd = m.loop[1]; }
  g.gain.value = 0;
  src.connect(g).connect(out); src.start(0, m.loop ? m.loop[0] : 0);
  return { g, k: m.gain ?? 1 };
}
const BEDS = ['amb_wind', 'amb_winter', 'amb_rain', 'amb_night', 'amb_fire', 'amb_canal', 'amb_city', 'amb_market', 'amb_tornado', 'amb_quake', 'amb_flood', 'amb_blizzard', 'amb_drought'];
function setAmbient({ era = 0, night = 0, active = true, season = 1, pop = 0, near = 0, canal = 0, rain = false, fire = false, dis = {}, camps = 0 } = {}) {
  if (!ok()) return;
  if (!amb) {
    // 人のざわめき（録音の素材が無いので、声の帯域のノイズを話す速さで揺らして作る）
    const babble = () => {
      const master = ctx.createGain(); master.gain.value = 0; master.connect(out);
      [[430, 3, 3.1, 1], [1050, 3, 4.3, 0.8], [2100, 3.5, 5.7, 0.5]].forEach(([f, q, rate, lv], i) => {
        const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lfo2 = ctx.createOscillator(), lg2 = ctx.createGain();
        s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.9 + i * 0.13; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
        g.gain.value = 0.5 * lv; lfo.frequency.value = rate; lg.gain.value = 0.32 * lv; lfo2.frequency.value = rate * 0.37; lg2.gain.value = 0.18 * lv;
        lfo.connect(lg).connect(g.gain); lfo2.connect(lg2).connect(g.gain);
        s.connect(fl).connect(g).connect(master); s.start(); lfo.start(); lfo2.start();
      });
      return master;
    };
    amb = { crowd: babble(), beds: {}, lv: {}, next: 0, life: 0, heard: {} };
  }
  for (const k of BEDS) if (!amb.beds[k]) amb.beds[k] = bed(k);   // 復号が済んだものから鳴らし始める
  const t = ctx.currentTime, urban = Math.max(0, (era - 3) / 4), winter = season === 3;
  const folk = Math.min(1, pop / 150) * near * (1 - night * 0.75);
  const want = {
    amb_wind: winter ? 0 : 0.5 * (1 - urban * 0.6) * (1 - night * 0.4),
    amb_winter: winter ? 0.55 * (1 - urban * 0.5) : 0,
    amb_rain: rain ? 0.6 : 0,
    amb_night: winter ? 0 : 0.55 * Math.max(0, night - 0.3) / 0.7 * (1 - urban * 0.6),
    amb_fire: fire ? 0.55 * (0.4 + 0.6 * near) : 0,
    amb_canal: 0.5 * canal,   /* きれいな水の流れる水路に寄るほど大きく */
    amb_city: 0.5 * urban,
    amb_market: 0.5 * folk,
    /* 災害：近いほど大きい（0〜1 を受け取る） */
    amb_tornado: 0.85 * (dis.tornado || 0), amb_quake: 0.9 * (dis.quake || 0), amb_flood: 0.7 * (dis.flood || 0), amb_blizzard: 0.75 * (dis.blizzard || 0), amb_drought: 0.5 * (dis.drought || 0),
  };
  for (const k of BEDS) { const b = amb.beds[k], v = active ? want[k] : 0; amb.lv[k] = v; if (b) b.g.gain.setTargetAtTime(v * b.k, t, 0.9); }
  amb.crowd.gain.setTargetAtTime(active ? 0.16 * folk : 0, t, 0.5);
  if (active && near > 0.45 && pop >= 8 && night < 0.3 && t > amb.life) {
    amb.life = t + 5 + Math.random() * 9;
    const r = Math.random();
    const pick = era >= 5 ? (r < 0.3 ? 'honk' : r < 0.55 ? 'bikebell' : r < 0.75 && era >= 6 ? 'blip' : r < 0.9 ? 'bark' : 'hammer') : r < 0.35 ? 'hammer' : r < 0.6 ? 'bark' : r < 0.72 ? 'moo' : r < 0.78 ? 'goose' : era >= 2 ? 'chime' : 'rooster';
    LIFE_SOUNDS[pick](); amb.heard[pick] = (amb.heard[pick] || 0) + 1;
  }
  if (!active || t < amb.next) return;
  amb.next = t + 0.8 + Math.random() * 3.5;
  const wild = Math.random() < 1 - urban * 0.7;
  if (winter) { if (Math.random() < 0.45) gust(); }                             // 冬は鳥も虫も静か
  else if (night > 0.5) { const r = Math.random(); if (camps && r < 0.12) { howl(); amb.next += 3; } else if (r < 0.3 && wild) { owl(); amb.next += 1.5; } else if (r < 0.55) (season === 2 ? suzu : cricket)(); }   // 夜は虫のループが主役。ときどき近くで鳴く
  else if (season === 1 && wild && Math.random() < 0.5) { cicada(); amb.next += 1.5; }
  else if (wild && !rain) { chirp(); if (season === 0 && Math.random() < 0.6) setTimeout(() => ok() && chirp(), 350); }  // 春は鳥がにぎやか
}

function guard(fn) { return (...a) => { if (!ok()) return; try { fn(...a); } catch { /* 音が出せない環境 */ } }; }
export const sfx = Object.fromEntries(Object.entries(S).map(([k, f]) => [k, guard(f)]));
sfx.ambient = setAmbient;
// 自然の音を単独で鳴らす（確認用）
sfx.nature = Object.fromEntries(Object.entries({ chirp, cricket, cicada, gust, suzu, bark, hammer, rooster, chime, honk, bikebell, blip }).map(([k, f]) => [k, guard(f)]));
sfx.ambState = () => (amb ? { crowd: amb.crowd.gain.value, wind: amb.lv.amb_wind ?? 0, beds: { ...amb.lv }, playing: BEDS.filter((k) => amb.beds[k]), heard: { ...amb.heard } } : null);
let ducked = false;
const level = () => (on ? (ducked ? 0.28 : 0.9) : 0);
sfx.setOn = (v) => { on = v; if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05); };
/** 朗読のあいだ、効果音と地の音を小さくする */
sfx.duck = (v) => { ducked = !!v; if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.25); };
// 確認用：読み込めた音の数と、鳴らせなかった鍵
sfx.state = () => ({ keys: man ? Object.keys(man).length : 0, files: raw.size, decoded: bufs.size, ctx: ctx?.state || null });
sfx.play = (key, o) => ok() && play(key, o);
// ---------- 映画の音：地の音のループ・低いうなり・せり上がり・腹に響く一撃（素材の無いものは WebAudio で作る） ----------
const film = {};
/** 地の音を鳴らす／止める。film.bed('amb_wind', 0.5)、音量 0 で止まる */
sfx.filmBed = (key, vol = 0.5, sec = 1.2) => { if (!ok()) return; let b = film[key]; if (!b) { if (!vol) return; b = bed(key); if (!b) return; film[key] = b; } b.g.gain.setTargetAtTime(vol * b.k, ctx.currentTime, sec / 3); };
/** 機械のうなり。k で高さと強さが上がる。null で止める */
sfx.filmDrone = (k) => { if (!ok()) return; const t = ctx.currentTime; let d = film.drone; if (k == null) { if (d) { d.g.gain.setTargetAtTime(0, t, 0.25); d.o.forEach((o) => o.stop(t + 1.6)); film.drone = null; } return; }
  if (!d) { const g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 300; f.connect(g).connect(out); const w = ctx.createGain(); w.gain.value = 0.4; g.connect(w).connect(wet); d = film.drone = { g, f, o: [41, 41.4, 61.7, 82.6].map((h, i) => { const o = ctx.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = h; o.connect(f); o.start(); o.h = h; return o; }) }; }
  d.g.gain.setTargetAtTime(0.05 + 0.13 * k, t, 0.3); d.f.frequency.setTargetAtTime(220 + 2600 * k * k, t, 0.3); d.o.forEach((o) => o.frequency.setTargetAtTime(o.h * (1 + k * 1.5), t, 0.5)); };
sfx.filmRiser = (sec = 3, vol = 0.3) => { if (!ok()) return; const t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(5200, t + sec); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + sec * 0.96); g.gain.linearRampToValueAtTime(0, t + sec + 0.05); n.connect(f).connect(g).connect(out); g.connect(wet); n.start(t); n.stop(t + sec + 0.1); };
sfx.filmBoom = (vol = 0.8) => { if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.1); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.2); o.connect(g).connect(out); g.connect(wet); o.start(t); o.stop(t + 2.3); const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; nf.type = 'lowpass'; nf.frequency.setValueAtTime(2400, t); nf.frequency.exponentialRampToValueAtTime(90, t + 0.9); ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 1.2); n.connect(nf).connect(ng).connect(out); ng.connect(wet); n.start(t); n.stop(t + 1.3); };
/** ピアノのような一音。思い出の場面で */
sfx.filmNote = (hz, vol = 0.12, at = 0) => { if (!ok()) return; const t = ctx.currentTime + at; [1, 2, 3.01].forEach((m, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (1 + i * 2.2), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + 2.8 / (1 + i * 0.6)); o.connect(g).connect(out); g.connect(wet); o.start(t); o.stop(t + 3); }); };
sfx.filmStop = () => { sfx.filmDrone(null); for (const k in film) if (k !== 'drone' && film[k]) film[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); };
