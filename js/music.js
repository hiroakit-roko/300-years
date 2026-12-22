// BGM：時代ごとの曲をクロスフェードで切り替える（audio/civ-*.mp3、無ければ無音）
const TRACKS = ['title', 'dawn', 'ancient', 'medieval', 'industry', 'modern', 'space'];
const ERA_TRACK = ['dawn', 'ancient', 'medieval', 'medieval', 'industry', 'modern', 'space', 'space'];
const VOL = 0.38;
const els = {};
let cur = null, on = true, blocked = false, want = 'title';

function el(id) {
  if (els[id]) return els[id];
  const a = new Audio(`audio/civ-${id}.mp3`);
  a.loop = true; a.preload = 'none'; a.volume = 0;
  a.addEventListener('error', () => { a.dataset.bad = '1'; });
  return (els[id] = a);
}
function fade(a, to, done) {
  clearInterval(a._iv);
  a._iv = setInterval(() => {
    const v = a.volume + Math.sign(to - a.volume) * 0.02;
    if (Math.abs(to - v) < 0.021) { a.volume = to; clearInterval(a._iv); done && done(); } else a.volume = Math.max(0, Math.min(1, v));
  }, 60);
}
function apply() {
  const id = on ? want : null;
  if (id === cur) return;
  if (cur) { const o = els[cur]; fade(o, 0, () => o.pause()); }
  cur = id;
  if (!id) return;
  const a = el(id);
  if (a.dataset.bad) return;
  a.play().then(() => { if (cur === id) fade(a, VOL); else { clearInterval(a._iv); a.volume = 0; a.pause(); } }).catch((e) => {
    /* ブラウザに自動再生を断られた：次の操作で鳴らし直せるように、鳴っていないことにしておく */
    if (e.name !== 'NotAllowedError' || cur !== id) return;
    cur = null; if (!blocked) { blocked = true; music.onblock?.(); }
  });
}
export const music = {
  /** ユーザー操作のタイミングで呼ぶ（自動再生制限の解除） */
  unlock() { if (blocked) { blocked = false; apply(); } },
  /** 自動再生を断られたときに呼ばれる */
  onblock: null,
  setOn(v) { on = v; apply(); },
  /** 映画の場面で曲を指定する（null で無音） */
  cue(id) { want = id; apply(); },
  title() { want = 'title'; apply(); },
  era(i) { want = ERA_TRACK[i] || 'dawn'; apply(); },
  /** 侵攻中は音量を落として、太鼓と戦いの音を立たせる */
  /* 侵攻と朗読は別々に覚える：片方が終わっても、もう片方が続いていれば小さいまま */
  battle(v, why = 'war') { (this.low ||= {})[why] = !!v; const lo = this.low.war || this.low.voice; const a = cur && els[cur]; if (a && !a.dataset.bad && !a.paused) fade(a, lo ? VOL * 0.4 : VOL); },
  TRACKS,
};
document.addEventListener('visibilitychange', () => { const a = cur && els[cur]; if (a) document.hidden ? a.pause() : on && a.play().catch(() => {}); });
