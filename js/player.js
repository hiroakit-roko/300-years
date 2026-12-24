// 曲と声を鳴らす部品。使い方は Audio 要素と同じ（play / pause / currentTime / volume / loop / ended / error）。
// Mac の Chrome では、Audio 要素を鳴らすと、描き終えた絵を画面へ渡すところで何度も 0.1 秒ほど待たされる。
// WebAudio で鳴らせば起きない。スマホは、曲をまるごと広げるとメモリを使いすぎるので、これまでどおり Audio 要素を使う。
const phone = matchMedia('(pointer: coarse)').matches || !window.AudioContext;
let ctx = null; const small = new Map();   /* 短い声は、広げたものを少しだけ取っておく */
const denied = () => new DOMException('play() was blocked', 'NotAllowedError');
async function awake() {
  ctx ||= new AudioContext(); if (ctx.state === 'running') return;
  await Promise.race([ctx.resume(), new Promise((q) => setTimeout(q, 400))]); if (ctx.state !== 'running') throw denied();   /* 操作の前は、ブラウザが鳴らすのを断る */
}
async function fetchBuffer(url) {
  if (small.has(url)) return small.get(url);
  const r = await fetch(url); if (!r.ok) throw new DOMException(url, 'NotSupportedError');
  const b = await ctx.decodeAudioData(await r.arrayBuffer());
  if (b.duration < 5) { small.set(url, b); if (small.size > 40) small.delete(small.keys().next().value); }
  return b;
}
class Sound extends EventTarget {
  dataset = {}; loop = false; paused = true; ended = false; preload = 'none'; preservesPitch = false;
  #url; #vol = 1; #rate = 1; #buf = null; #src = null; #gain = null; #at = 0; #from = 0; #turn = 0;
  constructor(url) { super(); this.#url = url; }
  get volume() { return this.#vol; }
  set volume(v) { this.#vol = v; if (this.#gain) this.#gain.gain.setTargetAtTime(v, ctx.currentTime, 0.015); }
  get playbackRate() { return this.#rate; }
  set playbackRate(v) { this.#from = this.currentTime; if (this.#src) { this.#at = ctx.currentTime; this.#src.playbackRate.value = v; } this.#rate = v; }
  get duration() { return this.#buf ? this.#buf.duration : NaN; }
  get currentTime() { if (!this.#src) return this.#from; const t = this.#from + (ctx.currentTime - this.#at) * this.#rate, d = this.#buf.duration; return this.loop ? t % d : Math.min(t, d); }
  set currentTime(v) { const go = !this.paused; this.#halt(); this.#from = v; if (go) { this.paused = true; this.play().catch(() => {}); } }
  async play() {
    if (!this.paused) return; this.paused = false; const turn = ++this.#turn;
    try { await awake(); if (turn !== this.#turn) return; this.#buf ||= await fetchBuffer(this.#url); } catch (e) { if (turn !== this.#turn) return; this.paused = true; if (e.name !== 'NotAllowedError') this.dispatchEvent(new Event('error')); throw e; }
    if (turn !== this.#turn) return;   /* 用意しているあいだに止められた */
    if (this.ended) { this.ended = false; this.#from = 0; }
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = this.#buf; s.loop = this.loop; s.playbackRate.value = this.#rate; g.gain.value = this.#vol; s.connect(g).connect(ctx.destination);
    s.onended = () => { if (this.#src !== s) return; this.#from = this.#buf.duration; this.#src = this.#gain = null; this.#buf = null; this.paused = true; this.ended = true; g.disconnect(); this.dispatchEvent(new Event('ended')); };
    this.#src = s; this.#gain = g; this.#at = ctx.currentTime; s.start(0, this.#from % this.#buf.duration);
  }
  pause() { this.#turn++; this.paused = true; this.#from = this.currentTime; this.#halt(); this.#buf = null; }   /* 広げた曲は手放す。次に鳴らすとき、続きから */
  #halt() { const s = this.#src, g = this.#gain; this.#src = this.#gain = null; if (!s) return; g.gain.setTargetAtTime(0, ctx.currentTime, 0.01); s.stop(ctx.currentTime + 0.06); s.onended = () => g.disconnect(); }
}
/** 鳴らすものを作る */
export const sound = (url) => (phone ? new Audio(url) : new Sound(url));
