// 進んだ距離から足の置き場所を決める歩き。着いた足は地面に止まったままなので、滑らない。
import * as THREE from 'three';
const { sin, cos, PI, max, min, acos, atan2, hypot, sqrt, abs } = Math, W = new THREE.Vector3(), clamp = (x, a, b) => max(a, min(b, x)), sm = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** 脚が伸びきる手前で、伸びをゆるやかに止める。これがないと、ひざが 1 コマで急に折れて見える（L=伸ばした脚の長さ） */
export const softLeg = (D, L) => { const a = 0.972 * L, b = 0.027 * L; return D <= a ? D : a + b * (1 - Math.exp(-(D - a) / b)); };
/** 脚の長さなどを、最初の1度だけ測る */
const legs = (H, r) => (H.userData.legs ||= (() => { const y = (o) => H.worldToLocal(o.getWorldPosition(W)).y; r.root.updateWorldMatrix(true, true); const T = r.kneeL.position.length(), S = r.footL.position.length(), hip = y(r.thighL) - r.root.position.y; return { T, S, hip, ankle: max(0.03, hip - (T + S)), toe: (T + S) * 0.17 }; })());
/**
 * 立ち姿の関節（r）に、歩きを重ねる。u.update の中から呼ぶ。
 * d: 進んだ距離、total: 歩く全体の距離、n: 歩数、run: 0=歩く 1=走る、ground(s): 道のり s の地面の高さ（体の原点から見た値）
 */
export function stride(H, r, d, total, n, { run = 0, ground = null, swing = 1 } = {}) {
  if (d <= 0 || d >= total) return;
  const L = legs(H, r), len = total / n, cyc = 2 * len, B = run ? 0.4 : 0.61, on = sm(0, len * 0.5, d) * sm(0, len * 0.5, total - d), sw = sm(0, len * 1.6, d) * sm(0, len, total - d), foot = {};
  let low = 0;
  for (const [s, o] of [['L', 0], ['R', 0.5]]) {
    const p = (d / cyc + B / 2 + o) % 1, a = B * cyc / 2, mid = d - (p - B / 2) * cyc, g0 = ground ? ground(mid) : 0; let z, y = g0, tilt;
    if (p < B) { z = a * (1 - 2 * p / B); const q = p / B; tilt = -0.22 * (1 - sm(0, 0.18, q)) + (run ? 0.75 : 0.55) * sm(0.62, 1, q); }   /* かかとから着き、つま先で蹴る */
    else { const q = (p - B) / (1 - B), v = -2 * a * (1 - B) / B, h = q * q * (3 - 2 * q); z = -a + 2 * a * h + v * (q * (1 - q) * (1 - q) - (run ? 0.8 : 0.45) * q * q * (1 - q)); y = (ground ? g0 + (ground(mid + cyc) - g0) * sm(0.1, 0.6, q) : 0) + on * (run ? 0.13 : 0.055) * (L.T + L.S) / 0.8 * sin(PI * q); tilt = (run ? 0.75 : 0.55) * (1 - sm(0, 0.5, q)) - 0.22 * sm(0.55, 1, q); }
    tilt *= on; y += L.ankle + max(0, L.toe * sin(tilt)); foot[s] = { z, y, tilt, w: p < B ? cos(PI * p / B) : -cos(PI * (p - B) / (1 - B)) };   /* w：腕と肩の振り。足は着地で急に向きを変えるが、腕は振り子のように端でゆるむ */ const reach = (L.T + L.S) * (1 - 0.012 * on) /* 立ち止まるときは脚を伸ばしきる（余裕を残したまま終えると、最後の 1 コマで体が持ち上がる） */, need = y + sqrt(max(0.01, reach * reach - z * z)) - L.hip; const drop = (sqrt(max(0.01, reach * reach - a * a)) + L.ankle - L.hip) * on; low = min(low, run ? drop : 1.12 * drop * (0.5 - 0.5 * cos((d / cyc) * 4 * PI))); if (p < B && !run) low = min(low, need);   /* 腰は歩みに合わせてなめらかに上下する。宙にある足には引かれない */
  }
  const y = r.root.position.y = low - 0.012 * on * (1 - run) - 0.02 * on * run * (1 + cos((d / cyc) * 4 * PI));
  for (const s of ['L', 'R']) {
    const f = foot[s], dy = L.hip + y - f.y, far = hypot(dy, f.z), D = max(softLeg(far, L.T + L.S) * on + min(far, (L.T + L.S) * 0.9999) * (1 - on), abs(L.T - L.S) + 0.01), k = PI - acos(clamp((L.T * L.T + L.S * L.S - D * D) / (2 * L.T * L.S), -1, 1)), th = -atan2(f.z, dy) - acos(clamp((L.T * L.T + D * D - L.S * L.S) / (2 * L.T * D), -1, 1)), q = f.w;
    r['thigh' + s].rotation.x = th; r['knee' + s].rotation.x = k; r['foot' + s].rotation.x = f.tilt - th - k; for (const b of ['thigh', 'knee', 'foot']) r[b + s].userData.fast = true;
    r['arm' + s].rotation.x += sw * swing * (run ? 0.6 : 0.34) * q; r['fore' + s].rotation.x -= sw * swing * ((run ? 0.9 : 0.08) + 0.14 * max(0, -q)); if (run) for (const b of ['arm', 'fore', 'hand']) r[b + s].userData.fast = true;   /* 走る腕は振り子の動き。速さの上限で遅らせない */
  }
  const tw = foot.L.w; r.spine.rotation.x += on * (run ? 0.12 : 0.03); r.spine.rotation.y -= on * 0.07 * tw;
}

/**
 * 一歩ずつの予定で歩く。stride は歩幅が一定なので、止まる手前で足だけがスローに見え、腰も大きく沈む。こちらは、いつ・どこに足が着くかを先に決める。
 * s(t): その時刻に体がいる場所。plan: { at: [着く時刻…], z: [足首の場所…] }（偶数番が左足、奇数番が右足。最後の2つは、置いたまま）
 * down: [しゃがむ割合, しゃがみきったときの腰の高さ, 後ろ足のかかとの上がり]
 * 着いた足は動かない。かかとから着き、つま先を支点に離れるので、脚を長く使え、腰はほとんど沈まない（本物の歩きと同じ 3〜4cm）
 */
const LAP = 0.16, LAND = -0.24, PUSH = 0.62, lerp = (a, b, k) => a + (b - a) * k;   /* LAP：次の足が着いてから、後ろの足が離れるまで（1歩に対する割合） */
/** 予定を作る：T 秒ごとに、体がちょうど真上を通る所へ足を置く。tail は最後の数歩を手で決めるときの [時刻, 場所] */
export function paces(s, T, from, n, tail = []) { const at = [], z = []; for (let i = 0; i < n; i++) { const t = from + i * T; at.push(t); z.push(s(t + (1 + LAP) / 2 * T)); } for (const [t, p] of tail) { at.push(t); z.push(p); } return { at, z }; }
export function gait(H, r, t, s, plan, { ground = null, swing = 1, down = [0, 0, 0] } = {}) {
  const L = legs(H, r), leg = L.T + L.S, x0 = s(t), ball = leg * 0.155, { at, z: Z } = plan, N = at.length, foot = {}, gap = (n) => at[Math.min(N - 1, n + 1)] - at[Math.min(N - 2, n)], off = (a) => [ball * (1 - cos(a)) + L.ankle * sin(a), L.ankle * cos(a) + ball * sin(a)];   /* off：つま先を支点に、かかとが上がったときの足首の場所 */
  let m = 0; while (m < N - 1 && t >= at[m + 1]) m++;   /* いちばん新しく着いた足 */
  const w0 = clamp((t - at[m]) / (m < N - 1 ? gap(m) : gap(N - 2)), 0, 1), size = (n) => n < 1 || n > N - 1 ? 0 : clamp(abs(Z[n] - Z[n - 1]), 0, 0.75), step = lerp(size(m) || size(m + 1), size(m + 1), w0), on = clamp(step / 0.3, 0, 1);
  for (const [side, o] of [['L', 0], ['R', 1]]) {
    const n = (m & 1) === o ? m : m - 1, has = n >= 0, k = has ? n : o, p = Z[k], fin = k + 2 > N - 1, q = fin ? p : Z[k + 2], go = clamp((q - p) / 0.45, 0, 1), was = clamp((p - (k > 1 ? Z[k - 2] : p - 0.6)) / 0.45, 0, 1), g0 = ground ? ground(p) : 0, g1 = ground ? ground(q) : 0, t1 = fin ? 1e9 : at[k + 1] + LAP * gap(k + 1), t2 = fin ? 2e9 : at[k + 2], u = (t - at[k]) / gap(k); let z, y, tilt;
    if (t < t1) { const a = fin ? (o ? down[2] : 0) : PUSH * go * sm(at[k] + 0.62 * (t1 - at[k]), t1, t) ** 1.3, [dz, dy] = off(a); z = p + dz; y = g0 + dy; tilt = a + LAND * was * (1 - sm(0, 0.24, u)); if (tilt < 0) y -= tilt * leg * 0.06; }
    else { const w = clamp((t - t1) / (t2 - t1), 0, 1), a = PUSH * go, [dz, dy] = off(a), z0 = p + dz; z = z0 + (q - z0) * (w * w * (3 - 2 * w) + 0.34 * w * (1 - w) * (1 - w) - 0.12 * w * w * (1 - w)); y = lerp(g0 + dy, g1 + L.ankle - LAND * go * leg * 0.06, sm(0, 0.9, w)) + go * leg * 0.05 * sin(PI * Math.min(1, w * 1.15)) ** 2; tilt = a * (1 - sm(0, 0.55, w)) + LAND * go * sm(0.5, 1, w); }
    foot[side] = { z: z - x0, y, tilt, hold: t < t1 ? 1 : sm(0.45, 1, (t - t1) / (t2 - t1)) };
  }
  /* 腰：両足が着くときにいちばん低く、片足で立つときに高い。高いときも、ひざは少しゆるめておく */
  const far = (1 + LAP) / 2 * Math.min(step, 0.68), low = leg - sqrt(leg * leg * 0.99 - far * far), mid = 0.03 * on, ph = (w0 - 0.06) * 2 * PI; let y = -(mid + max(0, low - mid) * (0.5 + 0.5 * cos(ph)));
  y = lerp(y, down[1], down[0]); for (const n of ['L', 'R']) if (foot[n].hold) { const f = foot[n], need = f.y + sqrt(max(0.01, leg * leg * 0.996 - f.z * f.z)) - L.hip, d = y - need; y -= f.hold * (d > 0.03 ? d : d > -0.03 ? (d + 0.03) ** 2 / 0.12 : 0); }
  r.root.position.y = y;
  const beat = ((m & 1) + w0) * PI, side = cos(beat - PI * 0.55); r.root.position.x = 0.022 * on * side;   /* 支える足のほうへ、体の重みが移る */
  for (const n of ['L', 'R']) {
    const f = foot[n], dy = L.hip + y - f.y, D = max(softLeg(hypot(dy, f.z), leg), abs(L.T - L.S) + 0.01), k = PI - acos(clamp((L.T * L.T + L.S * L.S - D * D) / (2 * L.T * L.S), -1, 1)), th = -atan2(f.z, dy) - acos(clamp((L.T * L.T + D * D - L.S * L.S) / (2 * L.T * D), -1, 1)), b0 = beat - (n === 'L' ? 0 : PI), a = clamp(step / 0.62, 0, 1.1) * swing;
    r['thigh' + n].rotation.x = th; r['knee' + n].rotation.x = k; r['foot' + n].rotation.x = f.tilt - th - k; for (const b of ['thigh', 'knee', 'foot']) r[b + n].userData.fast = true;
    r['thigh' + n].rotation.z -= (n === 'L' ? 1 : -1) * 0.055 * on; r['foot' + n].rotation.y *= 1 - 0.45 * on;   /* 歩くときは、足が体の真ん中寄りに着く */
    r['arm' + n].rotation.x += a * (0.36 * cos(b0 - 0.1) + 0.13); r['fore' + n].rotation.x -= a * (0.02 + 0.2 * max(0, -cos(b0 - 0.45)));
  }
  const tw = cos(beat); r.spine.rotation.x += 0.035 * on; r.spine.rotation.y -= 0.075 * on * tw; r.spine.rotation.z += 0.018 * on * side; r.head.rotation.y += 0.05 * on * tw; r.head.rotation.x += 0.012 * on * cos(ph);
}
