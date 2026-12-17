// 効果音と環境音（WebAudio で合成。音声ファイルは使わない）
let ctx = null, out = null, wet = null, noiseBuf = null, on = true;
let amb = null;

function init() {
  if (ctx) return true;
  try {
    ctx = new AudioContext();
    out = ctx.createGain(); out.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp).connect(ctx.destination);
    // 残響（ノイズから作った簡易インパルス）
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.3;
    wet.connect(conv).connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  } catch { return false; }
}
const ok = () => on && init() && (ctx.state !== 'suspended' || (ctx.resume(), true));

/** 音程つきの音。type: 波形, a: 立ち上がり, d: 減衰, slide: 終点の周波数 */
function tone(f, { at = 0, d = 0.25, a = 0.005, vol = 0.2, type = 'sine', slide = 0, rev = 0.3, lp = 0, over = true } = {}) {
  // 低い音は小さなスピーカーでは出ないので、3倍音を重ねて輪郭を聞こえるようにする
  if (over && f < 170 && type === 'sine') { const k = f < 90 ? 6 : 4; tone(f * k, { at, d: d * 0.8, a, vol: vol * 0.5, type: 'triangle', slide: slide ? slide * k : 0, rev, over: false }); tone(f * k * 1.5, { at, d: d * 0.5, a, vol: vol * 0.22, type: 'triangle', slide: slide ? slide * k * 1.5 : 0, rev, over: false }); }
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  let n = o;
  if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
  n.connect(g); g.connect(out);
  if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r).connect(wet); }
  o.start(t); o.stop(t + a + d + 0.05);
}
/** ノイズ（打撃・風・土煙など）。f: フィルタ周波数, q: 鋭さ */
function noise({ at = 0, d = 0.15, vol = 0.2, f = 1200, q = 1, type = 'bandpass', slide = 0, rev = 0.2, a = 0.003, over = true } = {}) {
  // こもった低い雑音にも、中音の成分を少し重ねる
  if (over && type === 'lowpass' && f < 1000) noise({ at, d: d * 0.8, vol: vol * 1.3, f: 620, q: 0.7, slide: slide ? Math.max(260, slide * 4) : 0, rev, a, over: false });
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (slide) fl.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  s.connect(fl).connect(g); g.connect(out);
  if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r).connect(wet); }
  s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
const bell = (f, at = 0, vol = 0.14, d = 0.9) => { tone(f, { at, d, vol, rev: 0.6 }); tone(f * 2.76, { at, d: d * 0.5, vol: vol * 0.35, rev: 0.6 }); tone(f * 5.4, { at, d: d * 0.25, vol: vol * 0.15, rev: 0.5 }); };
const knock = (at, f = 180, vol = 0.3) => { noise({ at, d: 0.06, vol: vol * 1.5, f: f * 6, q: 2 }); tone(f, { at, d: 0.09, vol, type: 'triangle', slide: f * 0.6, rev: 0.15 }); tone(f * 4.2, { at, d: 0.07, vol: vol * 0.7, type: 'triangle', slide: f * 3, rev: 0.2, over: false }); };
const clang = (at, f = 520, vol = 0.16) => { for (const m of [1, 1.51, 2.63, 3.94]) tone(f * m, { at, d: 0.35 / m + 0.1, vol: vol / m, type: 'square', lp: 5000, rev: 0.5 }); noise({ at, d: 0.03, vol: vol, f: 5000, q: 0.7 }); };
const brass = (f, at, d, vol = 0.1) => { tone(f, { at, d, a: 0.04, vol, type: 'sawtooth', lp: 1700, rev: 0.5 }); tone(f * 1.005, { at, d, a: 0.04, vol: vol * 0.7, type: 'sawtooth', lp: 1300, rev: 0.5 }); };

const S = {
  click() { tone(900, { d: 0.035, vol: 0.07, type: 'triangle', rev: 0 }); noise({ d: 0.015, vol: 0.05, f: 4000, rev: 0 }); },
  bad() { tone(150, { d: 0.16, vol: 0.14, type: 'sawtooth', lp: 700, slide: 100, rev: 0.1 }); tone(112, { at: 0.02, d: 0.16, vol: 0.1, type: 'square', lp: 500, rev: 0.1 }); },
  good() { bell(880, 0, 0.1, 0.5); bell(1318, 0.09, 0.1, 0.7); },
  /** 思い出：オルゴールのような、ごく小さな四つの音 */
  memory() { [1047, 1319, 1568, 1319].forEach((f, i) => { tone(f, { at: i * 0.42, d: 0.9, a: 0.004, vol: 0.05, type: 'sine', rev: 0.75 }); tone(f * 2, { at: i * 0.42, d: 0.35, a: 0.004, vol: 0.012, type: 'sine', rev: 0.7 }); }); },
  /** 夜明け：鶏がひと声、鳥が続く */
  dawn() { rooster(); [0.9, 1.25, 1.7, 2.3].forEach((at) => setTimeout(chirp, at * 1000)); },
  /** 日暮れ：時代ごとの刻の合図（太鼓 → 鐘 → 時計台） */
  dusk(era = 0) {
    if (era < 2) { knock(0, 70, 0.15); knock(0.55, 70, 0.12); knock(1.1, 62, 0.1); }
    else if (era < 5) { bell(196, 0, 0.1, 2.6); bell(196, 1.5, 0.075, 2.6); }
    else [[659, 0], [523, 0.45], [587, 0.9], [392, 1.35]].forEach(([f, at]) => bell(f, at, 0.06, 1.3));
  },
  /** 石板への立ち寄り：小さな鈴をふたつ。near（0〜1）で音量 */
  visit(near = 1) { if (near <= 0.05) return; [[2093, 0], [1568, 0.5]].forEach(([f, at]) => { tone(f, { at, d: 1.1, a: 0.003, vol: 0.03 * near, type: 'sine', rev: 0.8 }); tone(f * 2.76, { at, d: 0.25, a: 0.002, vol: 0.008 * near, type: 'sine', rev: 0.7 }); }); },
  /** 復帰：息を吹き返すように、低い音から三つ上がる */
  revive() { [392, 523, 784].forEach((f, i) => tone(f, { at: i * 0.11, d: 0.32, a: 0.03, vol: 0.085, type: 'triangle', rev: 0.5 })); noise({ at: 0.02, d: 0.5, a: 0.2, vol: 0.03, f: 1800, q: 0.8, slide: 900, rev: 0.4, over: false }); },
  coin() { tone(1568, { d: 0.07, vol: 0.09, type: 'square', lp: 6000 }); tone(2093, { at: 0.06, d: 0.3, vol: 0.09, type: 'square', lp: 6000, rev: 0.5 }); },
  /** 建設：分野で材質の音を変える */
  build(cat) {
    noise({ d: 0.35, vol: 0.12, f: 500, q: 0.5, type: 'lowpass', slide: 150 });   // 土煙
    if (cat === 'material' || cat === 'infra') { clang(0, 440); clang(0.13, 587, 0.11); }
    else if (cat === 'wonder') { knock(0, 90, 0.4); bell(523, 0.1); bell(784, 0.22); bell(1047, 0.34); }
    else if (cat === 'culture') { knock(0, 160); bell(659, 0.1, 0.1); bell(988, 0.2, 0.08); }
    else if (cat === 'economy') { knock(0, 200); S.coin(); }
    else { knock(0, 190); knock(0.09, 240, 0.24); knock(0.2, 150, 0.3); }
    // 足場の職人が叩く音がしばらく続く
    for (let t = 0.7; t < 3.8; t += 0.32 + Math.random() * 0.25) cat === 'material' || cat === 'infra' ? clang(t, 500 + Math.random() * 200, 0.035) : knock(t, 170 + Math.random() * 90, 0.07);
  },
  /** 祭りの囃子：太鼓と笛が数小節 */
  /** 見物人の歓声：わっと上がって引く声のかたまりと、掛け声が二つ三つ */
  cheer(near = 1) {
    const v = 0.3 + 0.7 * near;
    // 声のかたまり（母音の帯を2つ、ふくらんで引く）
    noise({ d: 1.1, a: 0.28, vol: 0.2 * v, f: 780, q: 1.1, slide: 260, rev: 0.45, over: false });
    noise({ d: 1.0, a: 0.32, vol: 0.13 * v, f: 1500, q: 1.4, slide: 380, rev: 0.45, over: false });
    // 掛け声：上がって下がる短い声を、高さを変えて重ねる
    for (let i = 0; i < 4; i++) {
      const at = 0.05 + i * 0.16 + Math.random() * 0.08, f = 300 + Math.random() * 260;
      tone(f, { at, d: 0.26, a: 0.04, vol: 0.075 * v, type: 'sawtooth', slide: f * 0.35, lp: 1500, rev: 0.4, over: false });
    }
    // 拍手のぱらぱら
    for (let i = 0; i < 9; i++) noise({ at: 0.25 + Math.random() * 0.9, d: 0.02, vol: 0.1 * v, f: 2400 + Math.random() * 900, q: 1.5, rev: 0.2, over: false });
  },
  /** 行列の囃子を1小節（1.6秒）。near は 0〜1、brass なら楽隊の行進曲 */
  hayashi(near = 1, brass = false) {
    const v = 0.25 + 0.75 * near, b = 0.2;
    // 太鼓：ドン・ドン・カカ・ドン・（休）・ドン・カ・カ
    for (const [i, hit] of [[0, 'd'], [1, 'd'], [2, 'k'], [2.5, 'k'], [3, 'd'], [5, 'd'], [6, 'k'], [7, 'k']]) {
      const at = i * b;
      if (hit === 'd') { tone(brass ? 92 : 118, { at, d: 0.22, vol: 0.17 * v, slide: -30, rev: 0.25 }); noise({ at, d: 0.05, vol: 0.05 * v, f: 420, q: 0.8, rev: 0.2 }); }
      else noise({ at, d: 0.035, vol: 0.075 * v, f: brass ? 2600 : 1900, q: 2.5, rev: 0.15 });
    }
    // 笛（または ラッパ）：五音の短い節を毎回すこし変える
    const sc = brass ? [392, 494, 587, 659, 784] : [1175, 1319, 1568, 1760, 2093];
    let k = 1 + ((Math.random() * 3) | 0);
    for (const i of [0, 2, 3, 4, 6]) {
      k = Math.max(0, Math.min(4, k + ((Math.random() * 3) | 0) - 1));
      tone(sc[k], { at: i * b, d: i === 4 ? 0.34 : 0.17, a: 0.02, vol: (brass ? 0.05 : 0.036) * v, type: brass ? 'sawtooth' : 'triangle', lp: brass ? 2200 : 0, rev: 0.4 });
    }
  },
  festival() {
    const scale = [587, 659, 784, 880, 988, 1175], beat = 0.26;
    for (let i = 0; i < 24; i++) {
      const at = i * beat;
      if (i % 4 === 0) { tone(95, { at, d: 0.22, vol: 0.22, slide: 60, rev: 0.3 }); noise({ at, d: 0.05, vol: 0.08, f: 300, type: 'lowpass' }); }
      else if (i % 2 === 1 || i % 8 === 6) knock(at, 260, 0.1);
      if (i % 2 === 0 || Math.random() < 0.4) tone(scale[Math.floor(Math.random() * scale.length)], { at, d: beat * 0.9, a: 0.02, vol: 0.05, type: 'triangle', rev: 0.5 });
    }
  },
  plant() { noise({ d: 0.12, vol: 0.1, f: 2500, q: 1.5 }); tone(520, { at: 0.04, d: 0.18, vol: 0.08, slide: 880 }); },
  boom() { noise({ d: 0.7, vol: 0.4, f: 900, type: 'lowpass', slide: 60, rev: 0.4 }); tone(70, { d: 0.5, vol: 0.35, slide: 35, rev: 0.2 }); for (let i = 0; i < 4; i++) knock(0.1 + i * 0.09 + Math.random() * 0.04, 120 + Math.random() * 120, 0.16); },
  upgrade() { knock(0, 200); clang(0.08, 660, 0.1); [523, 659, 784].forEach((f, i) => bell(f, 0.15 + i * 0.07, 0.08, 0.5)); },
  tech() { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.075, 0.1, 0.9)); noise({ at: 0.05, d: 0.6, vol: 0.04, f: 6000, q: 3, slide: 9000, rev: 0.6 }); },
  /** 時代が進む：ファンファーレ */
  era() {
    const seq = [[392, 0, 0.22], [523, 0.2, 0.22], [659, 0.4, 0.22], [784, 0.6, 0.9]];
    for (const [f, at, d] of seq) { brass(f, at, d); brass(f / 2, at, d, 0.07); }
    brass(988, 0.6, 0.9, 0.06); brass(523, 0.6, 0.9, 0.07);
    tone(65, { at: 0.6, d: 1.2, vol: 0.3, slide: 50 }); noise({ at: 0.6, d: 1.4, vol: 0.12, f: 7000, type: 'highpass', rev: 0.7 });   // シンバル
    [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.9 + i * 0.1, 0.06, 1.2));
  },
  warn() { for (let i = 0; i < 3; i++) { tone(440, { at: i * 0.32, d: 0.14, vol: 0.12, type: 'square', lp: 2200, rev: 0.4 }); tone(330, { at: i * 0.32 + 0.15, d: 0.14, vol: 0.12, type: 'square', lp: 2200, rev: 0.4 }); } },
  /** 災厄の結果 */
  crisis(win) {
    if (win) { [523, 784, 1047].forEach((f, i) => brass(f, i * 0.14, 0.5, 0.08)); bell(1568, 0.42, 0.08, 1.2); }
    else { noise({ d: 1.6, vol: 0.4, f: 300, type: 'lowpass', slide: 50, rev: 0.6 }); tone(55, { d: 1.4, vol: 0.4, slide: 30 }); brass(196, 0.1, 0.9, 0.1); brass(185, 0.1, 0.9, 0.1); }
  },
  firework() {
    const at = Math.random() * 0.1;
    noise({ at, d: 0.35, vol: 0.05, f: 800, q: 4, slide: 3000, rev: 0.3 });   // 上がる音
    noise({ at: at + 0.4, d: 0.5, vol: 0.22, f: 2500, type: 'lowpass', slide: 300, rev: 0.7 });
    tone(90, { at: at + 0.4, d: 0.3, vol: 0.2, slide: 45 });
    for (let i = 0; i < 6; i++) noise({ at: at + 0.55 + Math.random() * 0.5, d: 0.04, vol: 0.05, f: 6000 + Math.random() * 3000, q: 3, rev: 0.5 });
  },
  launch() { noise({ d: 6, vol: 0.5, f: 150, type: 'lowpass', slide: 900, a: 1.2, rev: 0.5 }); tone(40, { d: 6, vol: 0.4, a: 1, slide: 70 }); noise({ at: 1, d: 5, vol: 0.12, f: 5000, type: 'highpass', a: 1, rev: 0.6 }); },
  /** 戦いの音：弾の種類ごと */
  shot(kind) {
    if (kind === 'melee') { knock(0, 300 + Math.random() * 200, 0.12); noise({ d: 0.04, vol: 0.06, f: 3000 }); }
    else if (kind === 'arrow' || kind === 'bolt') { noise({ d: 0.12, vol: 0.09, f: 2500, q: 3, slide: 900, rev: 0.2 }); tone(kind === 'bolt' ? 180 : 320, { d: 0.06, vol: 0.06, type: 'triangle' }); }
    else if (kind === 'ball' || kind === 'rocket') { noise({ d: 0.35, vol: 0.3, f: 700, type: 'lowpass', slide: 90, rev: 0.4 }); tone(80, { d: 0.25, vol: 0.25, slide: 40 }); }
    else if (kind === 'laser') { tone(1800, { d: 0.18, vol: 0.08, type: 'sawtooth', slide: 300, lp: 5000, rev: 0.4 }); }
    else { noise({ d: 0.05, vol: 0.16, f: 1800, q: 0.8, rev: 0.25 }); tone(140, { d: 0.05, vol: 0.1, slide: 70 }); }
  },
  fall(foe) { tone(foe ? 200 : 330, { d: 0.22, vol: 0.1, type: 'sawtooth', lp: 900, slide: foe ? 70 : 160, rev: 0.2 }); },
  /** 敵襲の角笛 */
  /** 塔が雷を受けた：鋭い「バチッ」と金属の響き */
  zap() { noise({ d: 0.09, vol: 0.2, f: 2600, q: 0.6 }); noise({ at: 0.03, d: 0.25, vol: 0.1, f: 1200, q: 1.2, slide: 500, rev: 0.4 }); clang(0.02, 620, 0.07); tone(1900, { d: 0.12, vol: 0.05, type: 'sawtooth', slide: 300, lp: 4000 }); },
  /** 虹：澄んだ上行の音 */
  rainbow() { [523, 659, 784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.13, 0.045, 1.4)); },
  /** バケツの水をかける音 */
  splash() { noise({ d: 0.22, vol: 0.26, f: 1500 + Math.random() * 500, q: 0.7, slide: 700, rev: 0.25, a: 0.01 }); noise({ at: 0.05, d: 0.3, vol: 0.14, f: 3400, q: 0.8, slide: 1800, rev: 0.3, a: 0.02 }); },
  /** 消火：水をかけて「ジュッ」と消える */
  douse() { noise({ d: 0.12, vol: 0.14, f: 900, q: 0.6 }); noise({ at: 0.06, d: 0.7, vol: 0.2, f: 3200, q: 0.9, slide: 1300, rev: 0.3, a: 0.02 }); tone(520, { at: 0.02, d: 0.18, vol: 0.05, slide: 240 }); },
  /** 半鐘：火事の知らせ。速い連打 */
  firebell() { for (let i = 0; i < 7; i++) { const at = i * 0.17 + (i > 3 ? 0.12 : 0); clang(at, 880, 0.065); tone(1760, { at, d: 0.22, vol: 0.03, rev: 0.5 }); } },
  horn() { brass(147, 0, 0.9, 0.14); brass(147 * 1.5, 0.05, 0.9, 0.06); brass(131, 1.0, 1.3, 0.14); tone(55, { d: 2.2, vol: 0.18, a: 0.2 }); },
  /** 季節の変わり目（0春 鳥 / 1夏 明るい和音 / 2秋 木の葉 / 3冬 風と鈴） */
  season(i) {
    if (i === 0) for (let k = 0; k < 4; k++) tone(2200 + k * 260, { at: k * 0.11, d: 0.09, vol: 0.06, slide: 2900 + k * 200, rev: 0.4 });
    else if (i === 1) [523, 659, 784].forEach((f, k) => tone(f, { at: k * 0.08, d: 0.6, vol: 0.06, rev: 0.5 }));
    else if (i === 2) { noise({ d: 1.1, vol: 0.07, f: 1800, q: 0.8, rev: 0.5 }); [440, 392, 330].forEach((f, k) => tone(f, { at: k * 0.16, d: 0.5, vol: 0.05, rev: 0.5 })); }
    else { noise({ d: 1.6, vol: 0.08, f: 500, q: 1.5, rev: 0.6 }); [1568, 2093].forEach((f, k) => tone(f, { at: 0.3 + k * 0.22, d: 0.8, vol: 0.045, rev: 0.7 })); }
  },
  /** 雷鳴。far=0 は近く（鋭い一撃と長い轟き）、1 は遠く（こもった轟きだけ） */
  thunder(far = 0.5) {
    const v = 0.34 - far * 0.2;
    if (far < 0.5) { noise({ d: 0.22, vol: v * 1.6, f: 3200, q: 0.6, slide: 500, rev: 0.6 }); noise({ at: 0.05, d: 0.3, vol: v * 1.1, f: 1400, q: 0.7, slide: 300, rev: 0.6 }); }
    noise({ d: 2.2, a: 0.08, vol: v * 2.2, f: 560 - far * 160, q: 0.7, slide: 220, rev: 0.7 });
    noise({ d: 2.6, a: 0.05, vol: v * 0.6, f: 240 - far * 90, type: 'lowpass', slide: 55, rev: 0.7 });
    for (let k = 0; k < 4; k++) { const at = 0.35 + k * 0.4 + Math.random() * 0.2; noise({ at, d: 0.5, vol: v * (0.6 - k * 0.12), f: 150, type: 'lowpass', slide: 60, rev: 0.7 }); noise({ at, d: 0.4, vol: v * (1.3 - k * 0.25), f: 460, q: 0.8, slide: 220, rev: 0.7 }); }
    tone(52, { d: 1.8, vol: v * 0.3, slide: 30, rev: 0.5 });
  },
  /** 隊商の到着（鈴とコイン） */
  caravan() {
    for (let k = 0; k < 5; k++) tone(1760 + (k % 2) * 330, { at: k * 0.13, d: 0.18, vol: 0.05, rev: 0.4 });
    for (let k = 0; k < 3; k++) tone(1245 + k * 310, { at: 0.75 + k * 0.07, d: 0.14, vol: 0.07, rev: 0.3 });
  },
  /** 侵攻中の陣太鼓（2秒ぶん） */
  drums() {
    for (const [at, f, v] of [[0, 92, 0.3], [0.5, 92, 0.22], [0.75, 92, 0.16], [1, 104, 0.3], [1.5, 92, 0.22]]) { tone(f, { at, d: 0.3, vol: v * 0.5, slide: f * 0.6, rev: 0.35 }); tone(f * 3.6, { at, d: 0.14, vol: v * 0.8, slide: f * 2.2, type: 'triangle', rev: 0.3 }); noise({ at, d: 0.09, vol: v * 1.5, f: 620, q: 0.8, rev: 0.3 }); }
    brass(98, 0, 1.8, 0.035); brass(147, 1, 0.8, 0.025);
  },
  /** 建物が燃える音 */
  crackle() { for (let i = 0; i < 5; i++) noise({ at: Math.random() * 0.5, d: 0.04, vol: 0.16, f: 2500 + Math.random() * 3000, q: 2, rev: 0.2 }); noise({ d: 0.6, vol: 0.09, f: 400, type: 'lowpass' }); },
  story() { bell(392, 0, 0.07, 1.6); bell(587, 0.12, 0.06, 1.6); },
  quest() { S.coin(); bell(1319, 0.2, 0.07, 0.8); },
};

// ---------- 環境音（鳥・虫・街のざわめき） ----------
function chirp() {
  const f = 2200 + Math.random() * 2200, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tone(f * (1 + Math.random() * 0.15), { at: i * 0.09, d: 0.06, vol: 0.05, slide: f * 1.35, rev: 0.6 });
}
function cricket() { for (let i = 0; i < 5; i++) tone(4300, { at: i * 0.055, d: 0.03, vol: 0.025, type: 'square', lp: 6000, rev: 0.3 }); }
/** 蝉（夏の昼）：細かく震える高い音が数秒つづく */
function cicada() {
  const n = 14 + Math.floor(Math.random() * 10), f = 4200 + Math.random() * 600;
  for (let k = 0; k < n; k++) noise({ at: k * 0.085, d: 0.07, vol: 0.022 * Math.min(1, (k + 1) / 4, (n - k) / 4), f, q: 14, rev: 0.25 });
}
/** 冬の風のひと吹き */
function gust() { noise({ d: 2.2, a: 0.8, vol: 0.06, f: 520, q: 2.2, slide: 900, rev: 0.5 }); }
/** 秋の夜の虫（鈴のような連なり） */
function suzu() { const f = 3100 + Math.random() * 500; for (let k = 0; k < 6; k++) tone(f, { at: k * 0.13, d: 0.1, vol: 0.02, rev: 0.4 }); }
// 寄って見たときに聞こえる生活の音
const bark = () => { for (const at of [0, 0.16]) { tone(520, { at, d: 0.09, vol: 0.05, type: 'sawtooth', slide: 330, lp: 1800, rev: 0.25 }); noise({ at, d: 0.06, vol: 0.03, f: 1100, q: 1.5 }); } };
const hammer = () => { const f = 180 + Math.random() * 60; for (let i = 0; i < 3; i++) knock(i * 0.28, f, 0.06); };
const rooster = () => { [[660, 0, 0.12], [880, 0.13, 0.12], [780, 0.27, 0.1], [990, 0.38, 0.4]].forEach(([f, at, d]) => tone(f, { at, d, vol: 0.045, type: 'sawtooth', slide: f * (at > 0.3 ? 0.7 : 1.05), lp: 2600, rev: 0.3 })); };
const chime = () => { bell(392, 0, 0.05, 1.6); bell(392, 0.9, 0.04, 1.6); };
const honk = () => { for (const at of [0, 0.22]) { tone(392, { at, d: 0.14, vol: 0.035, type: 'square', lp: 1800, rev: 0.3 }); tone(494, { at, d: 0.14, vol: 0.03, type: 'square', lp: 1800, rev: 0.3 }); } };
const bikebell = () => { for (const at of [0, 0.14]) { tone(2350, { at, d: 0.35, vol: 0.03, rev: 0.4 }); tone(3140, { at, d: 0.2, vol: 0.015, rev: 0.4 }); } };
const blip = () => { [880, 1320, 1760].forEach((f, i) => tone(f, { at: i * 0.07, d: 0.09, vol: 0.03, type: 'triangle', rev: 0.35 })); };
const LIFE_SOUNDS = { bark, hammer, rooster, chime, honk, bikebell, blip };
function setAmbient({ era = 0, night = 0, active = true, season = 1, pop = 0, near = 0 } = {}) {
  if (!ok()) return;
  if (!amb) {
    // 風と街のざわめきは鳴らしっぱなしで音量だけ変える
    const mk = (f, q, type) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(); return g; };
    // 人のざわめき：声の帯域を3つに分け、それぞれを話す速さ（毎秒3〜6回）で別々に揺らす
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
    amb = { wind: mk(380, 0.4, 'lowpass'), city: mk(170, 0.8, 'lowpass'), crowd: babble(), next: 0, life: 0, heard: {} };
  }
  const t = ctx.currentTime, urban = Math.max(0, (era - 3) / 4);
  amb.wind.gain.setTargetAtTime(active ? (season === 3 ? 0.11 : 0.07) * (1 - urban * 0.6) : 0, t, 0.8);
  amb.city.gain.setTargetAtTime(active ? 0.16 * urban : 0, t, 0.8);
  // 人のざわめき：人が多いほど、寄るほど大きい。夜は静か。ゆっくり揺らす
  const folk = Math.min(1, pop / 150) * near * (1 - night * 0.75);
  amb.crowd.gain.setTargetAtTime(active ? 0.32 * folk : 0, t, 0.5);
  if (active && near > 0.45 && pop >= 8 && night < 0.3 && t > amb.life) {
    amb.life = t + 5 + Math.random() * 9;
    const r = Math.random();
    const pick = era >= 5 ? (r < 0.3 ? 'honk' : r < 0.55 ? 'bikebell' : r < 0.75 && era >= 6 ? 'blip' : r < 0.9 ? 'bark' : 'hammer') : r < 0.4 ? 'hammer' : r < 0.7 ? 'bark' : era >= 2 ? 'chime' : 'rooster';
    LIFE_SOUNDS[pick](); amb.heard[pick] = (amb.heard[pick] || 0) + 1;
  }
  if (!active || t < amb.next) return;
  amb.next = t + 0.8 + Math.random() * 3.5;
  const wild = Math.random() < 1 - urban * 0.7;
  if (season === 3) { if (Math.random() < 0.45) gust(); }                       // 冬は鳥も虫も静か
  else if (night > 0.5) { if (season === 2) suzu(); else cricket(); }
  else if (season === 1 && wild && Math.random() < 0.5) { cicada(); amb.next += 1.5; }
  else if (wild) { chirp(); if (season === 0 && Math.random() < 0.6) setTimeout(chirp, 350); }  // 春は鳥がにぎやか
}

function guard(fn) { return (...a) => { if (!ok()) return; try { fn(...a); } catch { /* 音が出せない環境 */ } }; }
export const sfx = Object.fromEntries(Object.entries(S).map(([k, f]) => [k, guard(f)]));
sfx.ambient = setAmbient;
// 自然の音を単独で鳴らす（確認用）
sfx.nature = { chirp, cricket, cicada, gust, suzu, bark, hammer, rooster, chime, honk, bikebell, blip };
sfx.ambState = () => (amb ? { crowd: amb.crowd.gain.value, wind: amb.wind.gain.value, heard: { ...amb.heard } } : null);
sfx.setOn = (v) => { on = v; if (out) out.gain.setTargetAtTime(v ? 0.85 : 0, ctx.currentTime, 0.05); };
