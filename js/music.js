// BGM：時代ごとの曲をクロスフェードで切り替える（audio/civ-*.mp3、無ければ無音）
import { sound } from './player.js';
const TRACKS = ['title', 'dawn', 'ancient', 'medieval', 'industry', 'modern', 'space'];
const ERA_TRACK = ['dawn', 'ancient', 'medieval', 'medieval', 'industry', 'modern', 'space', 'space'];
const VOL = 0.38;
const els = {};
let cur = null, on = true, blocked = false, want = 'title';

function el(id) {
  if (els[id]) return els[id];
  const a = sound(`audio/civ-${id}.mp3`);
  a.loop = true; a.preload = 'none'; a.volume = 0;
  a.addEventListener('error', () => { a.dataset.bad = '1'; });
  return (els[id] = a);
}
function fade(a, to, done, sec = 1.1) {   /* sec：いちばん大きい音量まで上がるのにかける秒数 */
  clearInterval(a._iv); const st = VOL * 0.06 / sec;
  a._iv = setInterval(() => {
    const v = a.volume + Math.sign(to - a.volume) * st;
    if (Math.abs(to - v) < st * 1.05) { a.volume = to; clearInterval(a._iv); done && done(); } else a.volume = Math.max(0, Math.min(1, v));
  }, 60);
}
function apply(sec, top) {
  const id = on ? want : null;
  if (id === cur) return;
  if (cur) { const o = els[cur]; fade(o, 0, () => o.pause(), sec); }
  cur = id;
  if (!id) return;
  const a = el(id);
  if (a.dataset.bad) return;
  if (top && a.paused) try { a.currentTime = 0; } catch { /* まだ読み込んでいない */ }
  a.play().then(() => { if (cur === id) fade(a, war && !film ? 0 : music.low?.voice ? VOL * 0.4 : VOL, null, sec); else { clearInterval(a._iv); a.volume = 0; a.pause(); } }).catch((e) => {
    /* ブラウザに自動再生を断られた：次の操作で鳴らし直せるように、鳴っていないことにしておく */
    if (e.name !== 'NotAllowedError' || cur !== id) return;
    cur = null; if (!blocked) { blocked = true; music.onblock?.(); }
  });
}
/* 戦いの曲（audio/civ-battle-*.m4a）。前奏のあと loop の区間を切れ目なく繰り返す。old は産業より前の時代、無ければ new を使う */
const WAR = { old: { from: 0, to: 0 }, new: { from: 18.46, to: 93.0 } }, WVOL = 0.5;
let ctx = null, war = null, warOn = false, warEra = 0, film = false, stopT = 0; const bufs = {};
const load = (k) => (bufs[k] ||= fetch(`audio/civ-battle-${k}.m4a`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => null));
const warGain = () => (film ? 0 : music.low?.voice ? WVOL * 0.35 : WVOL);
function warSet(sec = 0.6) { if (war) { const g = war.g.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(warGain(), t + sec); } const a = cur && els[cur]; if (a && !a.dataset.bad && !a.paused) fade(a, war && !film ? 0 : music.low?.voice ? VOL * 0.4 : VOL); }
async function warStart() {
  clearTimeout(stopT); if (war || !on) return warSet();
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') await ctx.resume(); } catch { return; }
  let k = warEra >= 4 || !WAR.old.to ? 'new' : 'old', b = await load(k); if (!b && k === 'old') b = await load(k = 'new');
  if (!b || war || !warOn || !on) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = WAR[k].from; s.loopEnd = Math.min(WAR[k].to, b.duration); g.gain.value = 0; s.connect(g).connect(ctx.destination); s.start(); war = { s, g }; warSet(1.2);
}
function warStop(sec = 3) { clearTimeout(stopT); const w = war; war = null; if (!w) return; const g = w.g.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); w.s.stop(t + sec + 0.05); warSet(); }
export const music = {
  /** ユーザー操作のタイミングで呼ぶ（自動再生制限の解除） */
  unlock() { if (blocked) { blocked = false; apply(); } },
  /** 自動再生を断られたときに呼ばれる */
  onblock: null,
  setOn(v) { on = v; apply(); if (!v) warStop(0.3); else if (warOn) warStart(); },
  /** 映画の場面で曲を指定する（null で無音）。sec：移り変わりにかける秒数、top：曲の頭から */
  cue(id, sec, top) { film = true; want = id; apply(sec, top); warSet(); },
  title() { film = false; warOn = false; warStop(0.5); want = 'title'; apply(); },
  era(i) { film = false; warEra = i; want = ERA_TRACK[i] || 'dawn'; apply(); warSet(); },
  /** 侵攻中は戦いの曲へ替える。終わっても4秒は続け、すぐ次が来たら途切れさせない。朗読中（why='voice'）は小さくする */
  battle(v, why = 'war') { (this.low ||= {})[why] = !!v; if (why === 'war') { warOn = !!v; if (v) warStart(); else { clearTimeout(stopT); stopT = setTimeout(() => warStop(), 4000); } } else warSet(); },
  /** 確認用 */
  state: () => ({ cur, vol: cur && els[cur] ? +els[cur].volume.toFixed(2) : null, war: !!war, gain: war ? +war.g.gain.value.toFixed(2) : 0, len: war ? +war.s.buffer.duration.toFixed(1) : 0, ctx: ctx?.state || null }),
  TRACKS,
};
document.addEventListener('visibilitychange', () => { const a = cur && els[cur]; if (a) document.hidden ? a.pause() : on && a.play().catch(() => {}); if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
