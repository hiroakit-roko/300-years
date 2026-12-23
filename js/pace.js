// 盤面の人の歩幅と歩調を、実際に進む速さに合わせる（足が地面を滑らないように）。
const { PI, min, max, sqrt, abs } = Math;
/** 脚の振り。着いた足が一定の速さで後ろへ動く（振り子のような波だと、着いた足が速くなったり遅くなったりして滑る） */
export function tread(ph) {
  const p = ph - 2 * PI * Math.round(ph / (2 * PI)), a = abs(p);
  if (a >= PI / 2) return (p < 0 ? -1 : 1) * (PI - a) * 2 / PI;   // 着いている間：一定の速さで後ろへ
  const u = p / PI + 0.5; return ((-8 * u + 12) * u - 2) * u - 1;   // 浮いている間：少し行き過ぎてから折り返し、着く時には、もう後ろへ動いている
}
const soles = new WeakMap(), SOLE = 48;
/** 足の形そのものから求めた、関節から足のいちばん低い所までの深さ。th: 足の傾き（ラジアン、±1.5） */
export function soleDepth(geo, th) {
  let t = soles.get(geo);
  if (!t) {
    const p = geo.attributes.position; t = new Float32Array(SOLE + 1).fill(-1e9);
    for (let j = 0; j <= SOLE; j++) { const a = j / SOLE * 3 - 1.5, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < p.count; i++) t[j] = max(t[j], p.getZ(i) * s - p.getY(i) * c); }
    soles.set(geo, t);
  }
  const x = max(0, min(SOLE - 0.001, (th + 1.5) / 3 * SOLE)), i = Math.floor(x); return t[i] + (t[i + 1] - t[i]) * (x - i);
}
/** S0: ふだんの歩幅（脚の振れ角）、R0: 歩調（ラジアン/秒）、L: 脚の長さ（模型の寸法） */
/** 走り：足が着いている時間の割合 d が半分より短いとき、片脚の位相を「長い振り出し・短い着地」へ組み替える。d = 0.5 なら歩き */
export function runPhase(ph, d) {
  if (d >= 0.5) return ph; const p = ph - 2 * PI * Math.round(ph / (2 * PI)), a = abs(p), w = PI * (1 - d);
  return a < w ? p * 0.5 / (1 - d) : (p < 0 ? -1 : 1) * (PI / 2 + (a - w) * 0.5 / d);
}
/** D: 着地している割合の下限（0.5 なら走らない） */
export function pacer(S0, R0, { S = 0.62, R = 14, L = 0.078, D = 0.5 } = {}) {
  const w0 = S0 * R0; let last = null, u = null;
  return {
    S: S0, R: R0, ph: 0, d: 0.5,
    /** 止まっていた体が動き出すとき：前の速さを引きずらず、はじめから今の速さで足を出す */
    fresh() { u = null; },
    /** v: 模型の寸法で見た、進む速さ（画面での速さ ÷ 大きさ）。呼ばれなければ、ふだんの歩き */
    set(v, dt) { u = u === null || abs(u - v) > 3 ? v : u + (v - u) * min(1, dt * 6); const q = max(0.5, PI * u / (2 * L) / w0); this.S = q <= 1 ? S0 : min(S, S0 * sqrt(q)); this.R = q <= 1 ? R0 * q : min(max(R, R0), w0 * q / this.S); this.d = max(D, min(0.5, 0.5 * this.S * this.R / (w0 * q))); },
    step(t) { if (last === null) this.ph = t * R0; else this.ph += max(0, min(0.1, t - last)) * this.R; last = t; return this.ph; },
  };
}
/** 車輪を回す。止まった角度から続けて回り、止まればその角度で止まる。印（roll）を付けた物は、姿勢のつなぎ（crossfade.js）で角度を混ぜない（混ぜると、動き出しに空回りして見える） */
export function roll(o, t, rate, moving) {
  const u = (o.userData.roll ||= { t }), dt = max(0, min(0.1, t - u.t)); u.t = t; if (moving) o.rotation.x = (o.rotation.x + dt * rate) % (2 * PI);
}
