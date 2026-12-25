// 喜んで跳ねる動き。沈む → 蹴る → 重力だけの放物線 → つま先から着地して膝で吸収、をつないだ一続きの運動。
import { softLeg } from './stride.js';
// 腕は沈むときに後ろへ引き、蹴りに合わせて振り上げる。長さはメートル、時間は秒。重力は 9.8 のまま変えない。
const { sin, cos, PI, sqrt, max, min, acos, asin, atan2, hypot, floor } = Math, G = 9.8;
const sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const rnd = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7 + 74.7) * 43758.5453; return s - floor(s); };
/** t 秒での状態。h=跳ぶ高さ、d=沈む深さ、e=つま先立ちの高さ、until=この時刻までに着地して立っている
 *  y=腰の高さの変化（負は膝を曲げている）、air=宙にいる割合 0〜1〜0、s=宙での進み、arm=肩の角度（+後ろ / −前から上）、bend=肘の曲げ */
export function leap(t, { h = 0.15, d = 0.17, e = 0.06, seed = 0, start = 0, until = 1e9, rest = 1.1 } = {}) {
  const idle = { y: 0, air: 0, s: 0, arm: 0, bend: 0.25, busy: 0 }; let T = t - start, at = start; if (T < 0) return idle;
  for (let g = 0; g < 400; g++) {
    const n = 2 + floor(rnd(seed, g) * 2.2), hs = Array.from({ length: n }, (_, i) => h * (0.72 + 0.4 * rnd(seed + g * 7, i)) * (i ? 1 : 0.85)), v = hs.map((q) => sqrt(2 * G * q)), push = v.map((q) => 2 * (d + e) / q), fly = v.map((q) => 2 * q / G);
    const dip = 0.34, up = 0.46, wait = rest * (0.6 + 0.9 * rnd(seed + 3, g)); let len = dip + up; for (let i = 0; i < n; i++) len += push[i] * 2 + fly[i];
    if (at + len > until) return idle;
    if (T >= len + wait) { T -= len + wait; at += len + wait; continue; }
    const s0 = dip * 0.45, s1 = dip + push[0] + 0.9 * fly[0], a = T - dip;   /* 腕は沈みきる前から前へ振り出し、最初の跳びの間に上げきる。肘はたたんで振り、上で伸ばす（一気に振ると、投球なみの速さになる） */
    const armUp = -2.62, end = len - up, u = max(0, min(1, (T - s0) / (s1 - s0))), first = 0.25 - 0.05 * sm(0, dip, T) + 0.7 * sin(PI * u) ** 2, arm = T < s1 ? mix(0.55 * sm(0, dip * 0.85, T), armUp, sm(s0, s1, T)) : armUp * (1 - sm(end - 0.05, len + min(0.25, wait), T)), out = (o) => ({ y: 0, air: 0, s: 0, arm, bend: T < s1 ? first : 0.2, busy: 1, lean: 1 - sm(0, push[0] + 0.6 * fly[0], a), ...o });   /* lean：前かがみ。最初に沈むときだけ深く、続けて跳ぶあいだは上体をほぼ立てておく */
    if (T < dip) return out({ y: -d * sm(0, dip, T), lean: sm(0, dip, T) });
    let q = a; for (let i = 0; i < n; i++) {
      const A = v[i] * v[i] / (2 * (d + e));
      if (q < push[i]) return out({ y: -d + A * q * q / 2, bend: i ? 0.2 + 0.75 * (1 - sm(0, push[i], q)) : first, ...(i ? { lean: 0.3 * (1 - sm(0, push[i], q)) } : 0) }); q -= push[i];
      if (q < fly[i]) return out({ y: e + v[i] * q - G * q * q / 2, air: sin(q / fly[i] * PI) ** 2, s: q / fly[i], bend: i ? 0.2 : first }); q -= fly[i];
      if (q < push[i]) { const r = push[i] - q; return out({ y: -d + A * r * r / 2, bend: 0.2 + 0.75 * sm(0, push[i], q), lean: 0.3 * sm(0, push[i], q) }); } q -= push[i];
    }
    return out({ y: -d * (1 - sm(0, up, q)), bend: mix(0.95, 0.25, sm(0, up, q)), lean: 0.3 * (1 - sm(0, up, q)) });
  }
  return idle;
}
/** 骨組みに当てる。L=leap の結果、z=体の大きさ（大人 1）、w=腕に使う強さ、arms=動かす腕 */
const LOW = 1 - softLeg(1, 1);   /* 立っているときも、ひざをわずかにゆるめる割合 */
export function poseLeap(R, L, z = 1, { arms = ['L', 'R'], w = 1 } = {}) {
  const a = -R.kneeL.position.y, b = -R.footL.position.y, full = a + b, y = L.y * z, heel = max(0, min(L.y, 0.06)) / 0.06, c = L.lean ?? sm(0, 1, max(0, -y) / z / 0.17), crouch = c * 0.17 * z;   /* 沈みに合わせた前かがみ。踏み切りと着地で急に始めない */
  R.root.position.y += y - LOW * full; if (L.busy) R.root.userData.fast = true;
  const back = 0.32 * crouch, tuck = L.air * 0.055 * z; if (R.root.position.z !== undefined) R.root.position.z = -back * 0.6;
  for (const n of ['L', 'R']) {
    const D = softLeg(full + min(y, 0.12), full) - tuck * (n === 'L' ? 1 : 0.65)   /* 踏み切りで脚が伸びきるとき、ひざを急に止めない */, Z = back * 0.6 - L.air * 0.07 * z * (n === 'L' ? 1 : 0.6), r = min(full * 0.9995, hypot(D, Z)), al = acos(max(-1, min(1, (a * a + r * r - b * b) / (2 * a * r)))), be = acos(max(-1, min(1, (b * b + r * r - a * a) / (2 * b * r)))), ph = atan2(Z, D);
    R['thigh' + n].rotation.x = -(al + ph); R['knee' + n].rotation.x = al + be; R['foot' + n].rotation.x = ph - be + asin(min(0.9, heel * 0.46));
    for (const j of ['thigh', 'knee', 'foot']) if (L.busy) R[j + n].userData.fast = true;
  }
  R.spine.rotation.x += 0.3 * c - 0.07 * L.air; R.chest.rotation.x += 0.12 * c - 0.05 * L.air; R.neck.rotation.x -= 0.16 * c; R.head.rotation.x -= 0.2 * c + 0.1 * L.air;
  for (const n of arms) { const s = n === 'L' ? 1 : -1, up = max(0, min(1, -L.arm / 2.6)); R['arm' + n].rotation.set(mix(R['arm' + n].rotation.x, L.arm - 0.02, w), 0, s * mix(0.12, 0.34, up) * (0.9 + 0.1 * w)); { const A = R['arm' + n], p0 = A.userData.p0, q = sm(0.3, 1, up) * w; if (p0) A.position.set(p0.x - s * 0.006 * z * q, p0.y + 0.08 * z * q, p0.z - 0.028 * z * q); }   /* 腕を高く上げると、肩が鎖骨ごと持ち上がる */ R['fore' + n].rotation.set(-(L.bend + 0.12), 0, 0); if (L.busy) for (const j of ['arm', 'fore', 'hand']) R[j + n].userData.fast = true; }
}
/** 膝のない小さな盤面の人が、その場で跳ねる高さ（0 以上） */
export const bounce = (t, h, seed) => max(0, leap(t, { h, d: 0.12, e: 0.0001, seed, rest: 0.5 }).y);
