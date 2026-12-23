// 盤面の人の歩幅と歩調を、実際に進む速さに合わせる（足が地面を滑らないように）。
const { PI, min, max, sqrt, abs, sin, asin } = Math;
/** 脚の振り。着いた足が一定の速さで後ろへ動く（振り子のような波だと、着いた足が速くなったり遅くなったりして滑る） */
export const tread = (ph) => asin(0.97 * sin(ph)) / 1.3252;
/** S0: ふだんの歩幅（脚の振れ角）、R0: 歩調（ラジアン/秒）、L: 脚の長さ（模型の寸法） */
export function pacer(S0, R0, { S = 0.62, R = 14, L = 0.078 } = {}) {
  const w0 = S0 * R0; let last = null, u = null;
  return {
    S: S0, R: R0, ph: 0,
    /** v: 模型の寸法で見た、進む速さ（画面での速さ ÷ 大きさ）。呼ばれなければ、ふだんの歩き */
    set(v, dt) { u = u === null || abs(u - v) > 3 ? v : u + (v - u) * min(1, dt * 6); const q = max(0.5, PI * u / (2 * L) / w0); this.S = q <= 1 ? S0 : min(S, S0 * sqrt(q)); this.R = q <= 1 ? R0 * q : min(max(R, R0), w0 * q / this.S); },
    step(t) { if (last === null) this.ph = t * R0; else this.ph += max(0, min(0.1, t - last)) * this.R; last = t; return this.ph; },
  };
}
