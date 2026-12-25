// 輪をつないで作る形（loft）を、細かい形に割り直す。角は丸く面取りし、板は割れ目、丸太は木肌と年輪、壺はなめらかな曲線にする。
// 単位は 1000 = 1マス。Part.face(色, [点…]) と、Part.face(色, a,b,c,d) のどちらの部品にも使える。
import { HI, roundRings } from './detail.js';
import { shade } from './fine.js';

const { min, max, hypot, abs, sin, cos, PI, round, floor } = Math, TAU = PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a) => hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mid = (r) => r.reduce((a, p) => add(a, p, 1 / r.length), [0, 0, 0]), lerp = (a, b, t) => add(a, sub(b, a), t);
export const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return s - floor(s); };
const WOOD = new Set([0x613823, 0x865031, 0xb4733d, 0xe2a760, 0xbf7834, 0x9f572b, 0x93502d, 0x7a4a2c, 0x8b5a34, 0x5b3520, 0xa8653a, 0xc98a4b]);
const isWood = (c) => WOOD.has(c), isStone = (c) => { if (METAL.has(c)) return false; const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, a = max(r, g, b), i = min(r, g, b); return a > 90 && a < 236 && a - i < 42; };

/** 四隅を 3 点の丸みにする */
function soften(r, b, seed, worn) { const out = []; for (let i = 0; i < 4; i++) { const p = r[i], k = worn ? b * (0.55 + 0.9 * hash(seed, i)) : b, u = unit(sub(r[(i + 3) % 4], p)), v = unit(sub(r[(i + 1) % 4], p)); out.push(add(p, u, k), add(add(p, u, k * 0.29), v, k * 0.29), add(p, v, k)); } return out; }
const inset4 = (r, b) => r.map((p, i) => add(add(p, unit(sub(r[(i + 3) % 4], p)), b), unit(sub(r[(i + 1) % 4], p)), b));
/** 木口の年輪 */
function grain(put, c, r, flip) { const m = mid(r), S = [1, 0.9, 0.86, 0.68, 0.64, 0.45, 0.41, 0.2]; const at = (k, i) => lerp(m, r[i], k * (1 + 0.02 * sin(i * 2.1 + k * 9))); for (let k = 0; k < S.length; k++) for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, q = k < S.length - 1 ? [at(S[k], i), at(S[k], j), at(S[k + 1], j), at(S[k + 1], i)] : [at(S[k], i), at(S[k], j), m]; put(shade(c, k % 2 ? 0.72 : 0.96 + 0.08 * hash(k, i >> 2)), flip ? q.reverse() : q); } }

const METAL = new Set([0x414958, 0x8698a9, 0xc2d1db, 0x465062, 0x68778a, 0x9fadc1, 0x3c4452, 0x7d8b9c, 0xaebaca]);
export const addMetal = (...c) => c.forEach((v) => METAL.add(v));
/** 面ごとの質感の指定（p.kinds=[始め,終わり,種類]）を、形に書き込む */
/** 木目は、三角形のいちばん長い辺の向きに走らせる（27=横, 28=縦, 29=奥行き） */
const woodAxis = (P, i) => { let m = -1, v = 28; for (let e = 0; e < 3; e++) { const a = (i + e) * 3, b = (i + (e + 1) % 3) * 3, q = [0, 1, 2].map((k) => abs(P[a + k] - P[b + k])), l = q[0] ** 2 + q[1] ** 2 + q[2] ** 2; if (l > m) { m = l; v = 27 + q.indexOf(max(...q)); } } return v; };
/** p.grain=[[頂点, 横, 流れ]…] は、茅の流れる向き */
let METAL_LIN = null;
/** スマホ：鉄の色の面に石の目地を出さない（PCでは部品ごとに fineLoft が決める） */
function plate(p) {
  METAL_LIN ||= [...METAL].map(LIN); const out = [], K = p.colors;
  for (let i = 0, n = p.positions.length / 3; i < n; i += 3) { const r = K[i * 3], g = K[i * 3 + 1], b = K[i * 3 + 2]; if (!METAL_LIN.some((q) => abs(q[0] - r) + abs(q[1] - g) + abs(q[2] - b) < 0.004)) continue; const q = out.at(-1); if (q && q[1] === i) q[1] = i + 3; else out.push([i, i + 3, 9]); }
  if (out.length) p.kinds = [...out, ...(p.kinds || [])];
}
export function kindAttr(p, g) { if (!HI && !p.art && p.colors) plate(p); if (!p.kinds && !p.grain) return; p.kinds ||= []; const n = g.attributes.position.count, d = new Float32Array(n * 4); for (const [a, b, k] of p.kinds) for (let i = a; i < b; i++) d[i * 4 + 3] = k === 1 ? woodAxis(p.positions, i - i % 3) : k; for (const [i, x, y] of p.grain || []) { d[i * 4] = x; d[i * 4 + 1] = y; d[i * 4 + 3] = 4; } g.setAttribute('dl', new g.attributes.position.constructor(d, 4)); }
/** 色ごとに質感を決める（[[種類, 色…]…]）。塗った鉄に石の目地、コンテナに草の目が出るのを防ぐ。p.kinds で個別に決めた面はそのまま */
export function tint(p, table) {
  const L = []; for (const [k, ...cs] of table) for (const c of cs) { const v = LIN(c); L.push([v[0], v[1], v[2], k]); }
  const out = [], K = p.colors; for (let i = 0, n = p.positions.length / 3; i < n; i += 3) { const r = K[i * 3], g = K[i * 3 + 1], b = K[i * 3 + 2], m = L.find((q) => abs(q[0] - r) + abs(q[1] - g) + abs(q[2] - b) < 0.004); if (!m) continue; const q = out.at(-1); if (q && q[1] === i && q[2] === m[3]) q[1] = i + 3; else out.push([i, i + 3, m[3]]); }
  if (out.length) p.kinds = [...out, ...(p.kinds || [])]; return p;
}
const LIN = (c) => [16, 8, 0].map((s) => { const v = ((c >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** 灰色の面を一括で別の質感にする。色だけで決めると、岩・コンクリート・装甲板にも石積みの目地が出てしまうため */
export function dress(p, kind, above = -1e9) {
  const out = [], P = p.positions, K = p.colors; for (let i = 0, n = P.length / 3; i < n; i += 3) { const r = K[i * 3], g = K[i * 3 + 1], b = K[i * 3 + 2], mx = max(r, g, b), mn = min(r, g, b);
    if (g > r * 1.05 && g > b * 1.2 || (mx - mn) / max(mx, 0.001) >= (b > r ? 0.52 : 0.4) || min(P[i * 3 + 1], P[i * 3 + 4], P[i * 3 + 7]) < above) continue; const q = out.at(-1); if (q && q[1] === i) q[1] = i + 3; else out.push([i, i + 3, kind]); }
  p.kinds = [...out, ...(p.kinds || [])]; return p;
}
/** だ円の輪：縦横をそろえてから丸くし、元のつぶれ方に戻す */
function oval(rings, m) { const K = [], S = rings.map((r) => { const c = mid(r); if (max(...r.map((v) => abs(v[1] - c[1]))) > 0.5) return null; const xx = r.reduce((a, v) => a + (v[0] - c[0]) ** 2, 0), zz = r.reduce((a, v) => a + (v[2] - c[2]) ** 2, 0); if (xx < 1e-6 || zz < 1e-6) return null; const k = Math.sqrt(xx / zz); K.push([c[2], k]); return r.map((v) => [v[0], v[1], c[2] + (v[2] - c[2]) * k]); }); if (S.some((r) => !r) || K.some((k) => k[1] < 0.4 || k[1] > 2.5)) return null; const q = roundRings(S, m); return q && q.map((r, i) => r.map((v) => [v[0], v[1], K[i][0] + (v[2] - K[i][0]) / K[i][1]])); }
let deep = 0;
export function fineLoft(p, color, rings, ...rest) { const a = p.positions?.length, ok = loft(p, color, rings, ...rest); if (ok && a != null && !deep) { const c = Array.isArray(color) ? color[0] : color; if (METAL.has(c)) { let w = 1e9; for (const r of rings) { const m = mid(r); w = min(w, len(sub(r[0], m))); } if (w < 75) (p.kinds ||= []).push([a / 3, p.positions.length / 3, 9]); } } return ok; }
/** 描けたら true。false のときは元の作り方のまま */
function loft(p, color, rings, cap = null, base = null, put = (c, q) => p.face(c, q)) {
  if ((!HI && !p.art) || p.plain || typeof color === 'function' || rings.length < 2) return false; const n = rings[0].length; if (n < 4 || rings.some((r) => r.length !== n || r.some((v) => !v || v.length < 3 || v.some((x) => !isFinite(x))))) return false;
  const tone = (k) => (Array.isArray(color) ? color[min(k, color.length - 1)] : color), c0 = tone(0), cs = mid(rings.map(mid)), seed = round(cs[0] * 3.1 + cs[1] * 5.7 + cs[2] * 7.3), edge = min(...rings.flatMap((r) => r.map((q, i) => len(sub(q, r[(i + 1) % n]))))), gap = min(...rings.slice(1).map((r, i) => len(sub(mid(r), mid(rings[i]))))); if (edge < 1.5) return false;
  /* 広い板は、木目の向きに割る */
  if (n === 4 && rings.length === 2 && isWood(c0) && !deep) {
    const [A, B] = rings, at = (s, t, u) => lerp(lerp(lerp(A[0], A[1], s), lerp(A[3], A[2], s), t), lerp(lerp(B[0], B[1], s), lerp(B[3], B[2], s), t), u), L = [len(sub(at(1, 0.5, 0.5), at(0, 0.5, 0.5))), len(sub(at(0.5, 1, 0.5), at(0.5, 0, 0.5))), len(sub(at(0.5, 0.5, 1), at(0.5, 0.5, 0)))], o = [0, 1, 2].sort((a, b) => L[a] - L[b]), m = o[1], cnt = min(9, round(L[m] / 46));
    if (cnt > 1 && L[o[0]] > 4) { deep = 1; for (let i = 0; i < cnt; i++) { const lo = [0, 0, 0], hi = [1, 1, 1], g = 0.8 / L[m]; lo[m] = i / cnt + (i ? g : 0); hi[m] = (i + 1) / cnt - (i < cnt - 1 ? g : 0); const e = min(0.02, 5 / L[o[2]]); if (!(o[2] === 2 && base == null)) lo[o[2]] += e * hash(seed + i, 1); hi[o[2]] -= e * hash(seed + i, 2); const th = min(0.12, 2.5 / L[o[0]]); hi[o[0]] -= th * hash(seed + i, 3); const Q = (u) => [at(lo[0], lo[1], u), at(hi[0], lo[1], u), at(hi[0], hi[1], u), at(lo[0], hi[1], u)], k = 0.86 + 0.26 * hash(seed + i, 4); loft(p, shade(c0, k), [Q(lo[2]), Q(hi[2])], cap == null ? null : shade(cap, k), base == null ? null : shade(base, k), put); } deep = 0; return true; }
  }
  const tint = (isWood(c0) || isStone(c0)) && !deep ? 0.93 + 0.14 * hash(seed, 9) : 1, C = (k) => (tint === 1 ? tone(k) : shade(tone(k), tint)); let R = rings, m = n, cols = rings.slice(1).map((_, k) => C(k)), rnd = false;
  let b = min(edge * 0.2, isStone(c0) ? 9 : 6.5); 
  if (n >= 5) { const q = roundRings(rings, n > 10 ? 2 : 4) || oval(rings, n > 10 ? 2 : 4); if (q) { R = q; m = q[0].length; rnd = true; } else if (n > 6) b = min(b, 3); }
  /* 丸太：太さの揺れと節 */
  if (rnd && rings.length === 2 && isWood(c0)) { const r = len(sub(R[0][0], mid(R[0]))), l = len(sub(mid(R[1]), mid(R[0]))); if (r > 11 && l > r * 2.2) { const S = min(9, max(3, round(l / 40))), a = R[0], z = R[1], out = []; cols = []; for (let k = 0; k <= S; k++) { const t = k / S, M = lerp(mid(a), mid(z), t), kk = 1 + (k && k < S ? 0.05 * (hash(seed + k, 5) - 0.5) * 2 : 0); out.push(a.map((v, i) => { const q = lerp(v, z[i], t), w = kk * (1 + 0.025 * sin(i / m * TAU * 5 + seed + k * 0.7) + 0.02 * sin(i / m * TAU * 9 - k)); return add(M, sub(q, M), w); })); if (k) cols.push(shade(tone(0), 0.88 + 0.22 * hash(seed + k, 6))); } R = out; } }
  /* 壺・樽・柱頭：ゆるい曲がりはなめらかに */
  if (rnd && rings.length > 3) { const M = R.map(mid), rr = R.map((r, i) => len(sub(r[0], M[i]))), dir = R.slice(1).map((_, i) => Math.atan2(rr[i + 1] - rr[i], len(sub(M[i + 1], M[i])))), smooth = (i) => i > 0 && i < R.length - 1 && abs(dir[i] - dir[i - 1]) < 1.0, out = [R[0]], cc = []; for (let i = 0; i < R.length - 1; i++) { const l = len(sub(R[i + 1][0], R[i][0])), S = l > 9 && (smooth(i) || smooth(i + 1)) ? 4 : 1; for (let s = 1; s <= S; s++) { const t = s / S; out.push(S === 1 ? R[i + 1] : R[i].map((v, j) => { const w = R[i + 1][j], d = sub(w, v), m0 = smooth(i) ? sub(w, R[i - 1][j]).map((x) => x * l / (l + len(sub(v, R[i - 1][j])))) : d, m1 = smooth(i + 1) ? sub(R[i + 2][j], v).map((x) => x * l / (l + len(sub(R[i + 2][j], w)))) : d, t2 = t * t, t3 = t2 * t; return [0, 1, 2].map((q) => (2 * t3 - 3 * t2 + 1) * v[q] + (t3 - 2 * t2 + t) * m0[q] + (3 * t2 - 2 * t3) * w[q] + (t3 - t2) * m1[q]); })); cc.push(cols[i]); } } R = out; cols = cc; }
  const worn = isStone(c0), ends = (r, q, k) => { const d = min(k, len(sub(mid(q), mid(r))) * 0.4), side = r.map((v, i) => add(v, unit(sub(q[i], v)), d)), M = mid(r), top = n === 4 ? inset4(r, d) : r.map((v) => lerp(v, M, min(0.3, d / (len(sub(v, M)) || 1)))); return [top, side]; };
  if (b >= 0.8 && gap > 1.5) {
    const k = rnd ? min(4.5, len(sub(R[0][0], mid(R[0]))) * 0.16) : b, z = R.length - 1; let head = null, foot = null; const R0 = R[0], Rz = R[z]; if (base != null) foot = ends(R0, R[1], k); if (cap != null) head = ends(Rz, R[z - 1], k);
    R = [...(foot || [R0]), ...R.slice(1, z), ...(head ? [head[1], head[0]] : [Rz])]; cols = [...(foot ? [cols[0]] : []), ...cols, ...(head ? [cols.at(-1)] : [])];
    if (n === 4) { R = R.map((r, i) => soften(r, i === 0 && foot || i === R.length - 1 && head ? b * 0.55 : b, seed, worn)); m = 12; }
  }
  if (base != null) { const c = tint === 1 ? base : shade(base, tint); if (rnd && isWood(base)) grain(put, c, R[0], true); else put(c, R[0].slice().reverse()); }
  for (let k = 1; k < R.length; k++) for (let j = 0; j < m; j++) { const e = (j + 1) % m, a = R[k - 1], q = R[k]; put(cols[k - 1], [a[j], a[e], q[e], q[j]]); }
  if (cap != null) { const c = tint === 1 ? cap : shade(cap, tint); if (rnd && (isWood(cap) || (isWood(c0) && cap === 0xffd58b))) grain(put, c, R.at(-1), false); else put(c, R.at(-1)); }
  return true;
}

/** 丸い水面。深い中心から明るい縁へ、広がる波紋と、縁のきらめく水ぎわ。put(色, [点×4]) で面を置く。p を渡すと水の質感も付く */
export function pool(put, x, y, z, r, { deep = 0x14608f, light = 0x4aa9d2, foam = 0xc4ecf6, p = null, n = 0, amp = 1 } = {}) {
  n ||= HI ? min(56, max(20, round(r * 0.32))) : 14; const from = p?.positions?.length / 3, K = HI ? min(22, max(8, round(r / 9))) : 4, sd = hash(x, z) * 9, h = r * 0.011 * amp;
  const wave = (a, d) => { const q = (ox, oz, f) => sin(hypot(d * sin(a) - ox, d * cos(a) - oz) * f - sd); return 0.62 * q(0.18, -0.12, 25) * (1 - 0.45 * d) + 0.38 * q(-0.5, 0.42, 31) * max(0, 1 - 0.9 * hypot(d * sin(a) + 0.5, d * cos(a) - 0.42)); };
  const at = (i, k) => { const a = i / n * TAU, d = k / K; return [x + r * d * sin(a), y + (HI && k < K ? h * wave(a, d) : 0), z + r * d * cos(a)]; };
  const mixc = (a, b, t) => { const q = min(1, max(0, t)); return [16, 8, 0].reduce((v, s) => v | (round(((a >> s) & 255) * (1 - q) + ((b >> s) & 255) * q) << s), 0); };
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const d = (k + 0.5) / K, w = HI ? wave((i + 0.5) / n * TAU, d) : 0, c = mixc(mixc(deep, light, d * d * 0.75 + 0.28 * w + 0.12), foam, w > 0.72 ? (w - 0.72) * 2.2 : k === K - 1 && K > 6 ? 0.42 : 0), A = at(i, k), B = at(i + 1, k), D = at(i + 1, k + 1), E = at(i, k + 1); put(c, k ? [E, D, B, A] : [E, D, B, B]); }
  if (p?.positions) (p.kinds ||= []).push([from, p.positions.length / 3, 26]);
}
