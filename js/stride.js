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
