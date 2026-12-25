// 盤面の人物の、顔と手。頭は高さ 0〜26・幅 ±12・正面 +Z（1000 = 1マス）。各ファイルの Part.face(色, a,b,c,d) に面を足す。
import { HI } from './detail.js';
import { rope, bevelBox, shade } from './fine.js';

const { sin, cos, PI, abs, sqrt, max, min } = Math, TAU = PI * 2, sides = [-1, 1];
const lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tint = (c, k, to = 0) => { let o = 0; for (const s of [16, 8, 0]) o |= max(0, min(255, Math.round(lerp((c >> s) & 255, (to >> s) & 255, k)))) << s; return o; };
/* 高さごとの [半幅, 前, 後ろ] */
const SKULL = [[0, 4.2, 9.6, 1], [1.6, 7, 12, 4], [4, 9.2, 12.2, 7.4], [6.4, 10.3, 12.3, 9.4], [8.6, 11.1, 12.1, 11.2], [11.4, 11.6, 11.7, 12.9], [14, 11.9, 12.9, 13.6], [17, 11.8, 12.5, 13.6], [20, 10.8, 11, 12.6], [22.8, 8.6, 8.4, 10], [25, 5, 4.8, 6], [26, 0.4, 0.4, 0.4]];
const prof = (y) => { let i = 0; while (i < SKULL.length - 2 && SKULL[i + 1][0] < y) i++; const a = SKULL[i], b = SKULL[i + 1], t = max(0, min(1, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => lerp(a[k], b[k], t)); };
const ringAt = (y, a, g = 0) => { const [w, f, b] = prof(y), s = sin(a), c = cos(a); return [(w + g) * Math.sign(s) * abs(s) ** 0.92, y, c > 0 ? (f + g) * c ** 0.82 : (b + g) * c]; };
const frontZ = (x, y) => { const [w, f] = prof(y), q = min(0.98, abs(x) / w) ** (1 / 0.92); return f * sqrt(1 - q * q) ** 0.82; };
const band = (p, c, rows) => { const n = rows[0].length; for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; p.face(typeof c === 'function' ? c(k, i) : c, rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]); } };
const blob = (p, c, x, y, z, rx, ry, rz, n = 8, m = 5) => band(p, c, Array.from({ length: m + 1 }, (_, k) => { const v = -PI / 2 + PI * k / m, q = max(0.02, cos(v)); return Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [x + rx * q * sin(a), y + ry * sin(v), z + rz * q * cos(a)]; }); }));
/* 顔の面に貼る、小さな形。pts は [x,y] を反時計回り、off は浮かせる量 */
const decal = (p, c, pts, off) => { const v = pts.map(([x, y]) => [x, y, frontZ(x, y) + off]); for (let i = 2; i < v.length; i++) p.face(c, v[0], v[i - 1], v[i]); };
const oval = (x, y, w, h, n = 10) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [x + w * cos(a), y + h * sin(a)]; });

/** 頭（髪なし）。brow=眉の色 */
export function figHead(p, skin, brow = 0x33241e, { old = false, eye = 0x3a2418, stern = false } = {}) {   /* stern：兵や像の引き締まった顔。ふつうは眉がなだらかで、口角が少し上がる */
  const ys = [0, 1.2, 2.8, 4.4, 5.8, 7.2, 8.6, 10.4, 12.4, 14, 16, 18.4, 20.8, 23, 24.8, 26], n = 32, cheek = tint(skin, 0.24, 0xc83c32), sh = tint(skin, 0.24, 0x3a1410);
  /* 頬の赤みは、点ごとに濃さを変えてぼかす */
  const R = ys.map((y) => Array.from({ length: n }, (_, i) => ringAt(y, i / n * TAU))), lin = (c) => [16, 8, 0].map((s) => { const v = ((c >> s) & 255) / 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), c0 = lin(skin), c1 = lin(cheek);
  const flush = ([x, y, z]) => (z < 0 ? 0 : Math.exp(-(((abs(x) - 6.6) / 3.1) ** 2) - ((y - 7.6) / 2.4) ** 2));
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]], C = p.colors, at = C?.length; p.face(skin, ...q); if (at === undefined || C.length !== at + 18) continue; [0, 1, 2, 0, 2, 3].forEach((e, m) => { const w = flush(q[e]); if (w > 0.02) for (let u = 0; u < 3; u++) C[at + m * 3 + u] = c0[u] + (c1[u] - c0[u]) * w; }); }
  p.face(sh, ...[[-4, 9.4], [4, 9.4], [4, 1], [-4, 1]].map(([x, z]) => [x, 0, z]));
  const own = p.src || p, at0 = !HI && own.art && own.positions ? own.positions.length / 3 : -1;   /* スマホ：目鼻・眉・口は細かいまま残す（detail.js gather） */
  /* 鼻：鼻すじ、鼻先、小鼻 */
  { const r = [[13, 0.8, 12.9], [10.6, 1.05, 14], [8.6, 1.5, 15.7], [7.7, 1.9, 15.2]].map(([y, w, z]) => [[-w - 0.9, y, frontZ(1.8, y) - 0.2], [-w * 0.6, y, z - 0.5], [0, y + 0.1, z], [w * 0.6, y, z - 0.5], [w + 0.9, y, frontZ(1.8, y) - 0.2]]); for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) p.face(skin, r[k + 1][i], r[k + 1][i + 1], r[k][i + 1], r[k][i]); const b = r[3], q = frontZ(0, 6.9); for (let i = 0; i < 4; i++) p.face(sh, [b[i][0] * 0.8, 6.9, q], [b[i + 1][0] * 0.8, 6.9, q], b[i + 1], b[i]); for (const s of sides) blob(p, skin, s * 1.55, 8, 13.4, 0.95, 0.85, 1.1, 6, 4); }
  for (const s of sides) {
    const x = s * 4.7, y = 11.7;
    decal(p, sh, oval(x, y + 0.15, 2.75, 1.75), 0.08); decal(p, 0xf3ece2, oval(x, y, 2.3, 1.25), 0.2); decal(p, eye, oval(x - s * 0.1, y, 1.15, 1.2), 0.3); decal(p, 0x0d0a0a, oval(x - s * 0.1, y, 0.6, 0.65, 8), 0.38); decal(p, 0xffffff, oval(x + 0.35, y + 0.5, 0.28, 0.28, 6), 0.46);
    /* 上まぶたと眉 */
    const L = [], U = []; for (let i = 0; i <= 5; i++) { const u = -1 + i * 0.4; L.push([x + u * 2.5, y + 1.25 * sqrt(max(0, 1 - u * u)) + 0.05]); U.push([x + u * 2.7, y + 1.75 * sqrt(max(0, 1 - u * u * 0.9)) + 0.2]); } for (let i = 0; i < 5; i++) { const f = (q, o) => [q[0], q[1], frontZ(q[0], q[1]) + o]; p.face(0x2a1712, f(L[i], 0.55), f(L[i + 1], 0.55), f(U[i + 1], 0.35), f(U[i], 0.35)); }
    const B = stern ? [[1.9, 14.2, 0.55], [3.4, 14.9, 0.75], [5.4, 15.2, 0.7], [7.6, 14.3, 0.3]] : [[2.1, 15, 0.42], [3.6, 15.5, 0.56], [5.4, 15.35, 0.5], [7.5, 14, 0.24]]; for (let i = 0; i < 3; i++) { const [a, b, h] = B[i], [c, d, g] = B[i + 1], P = [[a, b - h], [c, d - g], [c, d + g], [a, b + h]].map(([X, Y]) => [s * X, Y, frontZ(X, Y) + 0.45]); if (s < 0) P.reverse(); p.face(brow, ...P); }
    /* 耳 */
    blob(p, skin, s * 11.9, 10.6, -0.8, 1.1, 2.9, 1.9, 8, 6); blob(p, sh, s * 12.6, 10.8, -0.5, 0.5, 1.6, 0.9, 6, 4);
    if (old) decal(p, sh, s > 0 ? [[3.1, 8.4], [4.4, 5.4], [4.8, 5.6], [3.5, 8.5]] : [[-3.5, 8.5], [-4.8, 5.6], [-4.4, 5.4], [-3.1, 8.4]], 0.12);
  }
  /* 唇 */
  const lip = tint(skin, 0.42, 0xa03034), e = stern ? 0 : 0.85, w = stern ? 3 : 3.4, T = [[-w, 5 + e], [-1.6, 5.45 + e * 0.12], [0, 5.25 - e * 0.1], [1.6, 5.45 + e * 0.12], [w, 5 + e]], M = [[-w, 5 + e], [-1.6, 4.75 + e * 0.1], [0, 4.7 - e * 0.2], [1.6, 4.75 + e * 0.1], [w, 5 + e]], D = [[-w, 5 + e], [-1.6, 3.95 + e * 0.1], [0, 3.7 - e * 0.1], [1.6, 3.95 + e * 0.1], [w, 5 + e]], z = ([x, y], o) => [x, y, frontZ(x, y) + o]; for (let i = 0; i < 4; i++) { p.face(tint(lip, 0.25, 0x401010), z(M[i], 0.25), z(M[i + 1], 0.25), z(T[i + 1], 0.45), z(T[i], 0.45)); p.face(lip, z(D[i], 0.3), z(D[i + 1], 0.3), z(M[i + 1], 0.6), z(M[i], 0.6)); }
  if (at0 >= 0) (own.fine ||= []).push([at0, own.positions.length / 3]);
}

/** 髪。横の分け目から、束がつむじへ流れる。色は束ごとに少しずつ変え、太い縞にしない。hat のときは帽子の下に出る所だけ */
export function figHair(p, hair, { wild = false, hat = false, seed = 0 } = {}) {
  const own = p.src || p, low = !HI && own.art && own.positions, at0 = low ? own.positions.length / 3 : 0;   /* スマホ：少ない束で作り、間引きから外す（穴をあけない） */
  const n = low ? 26 : 54, m = low ? (hat ? 3 : 7) : hat ? 6 : 11, part = 0.55 * (seed % 2 ? 1 : -1), rnd = (i) => { const v = sin((i + seed * 7.3) * 127.1) * 43758.5; return v - Math.floor(v); };
  const wrap = (a) => Math.atan2(sin(a), cos(a)), line = (a) => { const c = cos(a), u = abs(wrap(a)), d = abs(wrap(a - part)); return (c > 0 ? lerp(18.4 + 1.5 * (1 - sm(0, 0.3, d)), wild ? 8 : 10.5, sm(0.75, 1.45, u)) : lerp(wild ? 4 : 8.5, wild ? -5 : 3, sm(1.75, 2.5, u))) + 0.55 * sin(a * 9 + seed) + 0.45 * sin(a * 14 + 1) + 0.35 * sin(a * 23); };
  const top = hat ? 19.5 : 26, flow = (a, t) => a + (wrap(a - part) > 0 ? 0.62 : -0.62) * t * t * (hat ? 0 : 1), lock = (a, t) => { const u = flow(a, t); return sin(u * 11 + seed) * 0.5 + sin(u * 19 + 2) * 0.35; };
  const rows = Array.from({ length: m + 1 }, (_, k) => Array.from({ length: n }, (_, i) => {
    const a = i / n * TAU, t = k / m, lo = min(top - 0.5, line(a)), y = lerp(lo, top, t ** 0.85), root = sm(0, 0.16, t), rise = hat ? 0 : (wild ? 2.6 : 1.9) * sm(13, 25, y), cut = hat ? 0 : 0.7 * (1 - sm(0, 0.13, abs(wrap(a - part)))) * (cos(a) > 0 ? 1 : 0) * sm(0.1, 0.5, t);
    const g = 0.15 + root * ((hat ? 0.7 : wild ? 2 : 1.35) + (hat ? 0.2 : wild ? 0.7 : 0.42) * lock(a, t) * (1 - t ** 4)) - cut, q = ringAt(max(0, min(25.6, y)), a, max(0.12, g)); q[1] = y + rise - cut * 0.6; return q;
  }));
  const col = Array.from({ length: 9 }, (_, i) => (i < 5 ? tint(hair, 0.2 - i * 0.05) : tint(hair, (i - 5) * 0.035, 0xffe8c8)));
  band(p, (k, i) => { const t = (k + 0.5) / m, u = flow((i + 0.5) / n * TAU, t); return col[max(0, min(8, Math.round(4 + 2 * lock(u, 0) + 1.6 * (rnd(Math.floor(u / TAU * n)) - 0.5) - (k ? 0 : 1.6))))]; }, rows);
  if (!hat) { const r = rows[m], c = [0, r[0][1] + 0.25, 0]; for (let i = 0; i < n; i++) p.face(hair, r[i], r[(i + 1) % n], c); }
  if (low) (own.whole ||= []).push([at0, own.positions.length / 3]);
}
/** 声をあげて笑う口。上の歯と舌 */
export function figSmile(p, wide = 1, tall = 1) {
  if (!HI && !p.art) return false; const h0 = p.hard; p.hard = true; const n = 8, arc = (w, y, b, o) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1, x = u * w * wide, Y = 5.4 + (y + b * (1 - u * u) - 5.4) * tall; return [x, Y, frontZ(x, Y) + o]; });
  const fill = (c, lo, up) => { for (let i = 0; i < n; i++) p.face(c, lo[i], lo[i + 1], up[i + 1], up[i]); };
  fill(0xb4584e, arc(3.9, 5.5, -4.2, 0.66), arc(3.9, 5.5, 0.35, 0.66)); fill(0x4a1416, arc(3.4, 5.4, -3.5, 0.74), arc(3.4, 5.4, -0.15, 0.74)); fill(0xfbf4ea, arc(3, 5.3, -1.2, 0.82), arc(3, 5.3, -0.1, 0.82)); fill(0xd9706a, arc(1.9, 2.95, -0.85, 0.82), arc(1.9, 2.95, 0.55, 0.82));
  p.hard = h0; return true;
}

/** 顔一式。HI でなければ false を返し、呼び出し側の簡単な形を使う */
export function figFace(p, skin, hair, wild = false, hat = false) {
  if (!HI && !p.art) return false; p.hard = true;
  figHead(p, skin, tint(hair, 0.15), {}); figHair(p, hair, { wild, hat, seed: (hair & 15) });
  if (wild) figBeard(p, hair, 1); p.hard = false; return true;
}
/** ひげ。頬からあごへ、毛先をふぞろいに */
export function figBeard(p, hair, k = 1) {
  const n = 18, dark = tint(hair, 0.3), rows = [0, 1, 2, 3, 4].map((j) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1, a = u * 1.5, y0 = lerp(3.3, 9.5, abs(u) ** 1.6), y1 = -4.5 * k * (1 - u * u) - 0.6 + 0.9 * sin(i * 2.6), t = j / 4, y = lerp(y0, y1, t), q = ringAt(max(0, y), a, 0.25 + 1.5 * sin(PI * min(1, t * 1.15) * 0.8) + 0.3 * sin(i * 3)); q[1] = y; if (y < 1) { q[2] = max(q[2], lerp(8, 11.5, 1 - abs(u))); } return q; }));
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { p.face(i % 3 ? hair : dark, rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1], rows[j][i]); } for (let i = 0; i < n; i++) p.face(dark, rows[4][i], [0, 1, 4], rows[4][i + 1]);
  for (const s of sides) { const Q = [[0.2, 6.6], [3.6, 5], [3.4, 4.2], [0.2, 5.6]].map(([x, y]) => [s * x, y, frontZ(x, y) + 1]); if (s > 0) Q.reverse(); p.face(hair, ...Q); }
}

/** 握った手。指4本と親指。中心が握りの位置、+Y が手首側ではなく、にぎった棒の向き */
export function figHand(p, skin, s = 1, k = 1) {
  if (!HI && !p.art) return false; p.hard = true; const sh = tint(skin, 0.14, 0x5a1a10);
  const P = p.positions, mean = (a, b) => { const m = [0, 0, 0]; for (let j = a; j < b; j++) m[j % 3] += P[j] * 3 / (b - a); return m; }, from = P?.length ?? 0;
  /* 握り直し：指ごとに、道具の芯から少しだけ浮く分を覚える（soft.js の digits が形のずれにする） */
  const loosen = (i, at, core) => { if (!P || p.noDigits) return; const m = mean(at, P.length), D = new Float32Array(P.length - at); for (let j = 0; j < D.length; j++) D[j] = (P[at + j] - m[j % 3]) * 0.07 + (m[j % 3] - core[j % 3]) * 0.17; (p.digits ??= []).push({ i, at, D }); };
  blob(p, skin, 0, 0.6 * k, -0.8 * k, 5.6 * k, 7.2 * k, 5.4 * k, 14, 9); const core = P ? mean(from, P.length) : null;
  for (let i = 0; i < 4; i++) { const at = P?.length; const y = (4.6 - i * 2.9) * k, r = (1.75 - (i === 3 ? 0.3 : 0)) * k, w = (4.6 - (i === 3 ? 0.7 : 0)) * k; blob(p, i % 2 ? tint(skin, 0.05, 0x5a1a10) : skin, 0, y, 3.9 * k, w, r, 2.9 * k, 12, 7); loosen(i + 1, at, core); }
  const at = P?.length; blob(p, skin, -s * 4.4 * k, 3 * k, 3 * k, 1.9 * k, 3.6 * k, 2.2 * k, 10, 7); loosen(0, at, core); blob(p, sh, -s * 4.6 * k, 5.6 * k, 4.2 * k, 1.1 * k, 1 * k, 1 * k, 6, 4); p.hard = false; return true;
}

// ---------- 服と靴の細部（胴は腰が原点、首が 54） ----------
const BODY = [[-34, 36, 34], [-13, 27, 21], [9, 20, 16], [15, 19, 15], [39, 24, 18], [48, 26, 15], [54, 12, 10]];
export const bz = (x, y, S = BODY) => { let i = 0; while (i < S.length - 2 && S[i + 1][0] < y) i++; const a = S[i], b = S[i + 1], t = (y - a[0]) / (b[0] - a[0]), w = lerp(a[1], b[1], t), d = lerp(a[2], b[2], t); return d * sqrt(max(0.04, 1 - (x / w) ** 2)) * 0.97; };
/** 上着：前立て・ボタン・えり・ポケット・すそのひだと縫い目・ベルトの金具 */
export function figCoat(p, c, { hem = -13, w = 27, d = 26, z = 0, sit = false, lap = sit, trim = 0x432e28, open = true, seed = 0, suit = false, collar = true } = {}) {   /* suit：ひだもベルトもない背広 */
  if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; const dk = shade(c, 0.74), lt = shade(c, 1.16), S = [[hem, w, d], ...BODY.slice(2)], f = (x, y, o = 0.6) => [x, y, bz(x, y, S) + o + z * max(0, (9 - y) / (9 - hem))];
  /* すそのひだ */
  if (!sit && !suit) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, q = (y, k) => { const t = (y - hem) / (9 - hem), W = lerp(w, 20, t), D = lerp(d, 16, t); return [sin(a) * W * k, y, z * (1 - t) + cos(a) * D * k]; }; rope(p, shade(c, i % 2 ? 0.9 : 1.06), Array.from({ length: 7 }, (_, j) => q(lerp(7, hem + 0.4, j / 6), 0.965 + 0.012 * j / 6)), (t) => 0.5 + 1.5 * t, 5); }
  if (!sit) { const R = (y) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, t = (y - hem) / (9 - hem); return [sin(a) * lerp(w, 20, t) * 0.955, y, z * (1 - t) + cos(a) * lerp(d, 16, t) * 0.955]; }), Q = [hem + 0.6, hem * 0.5 + 1, 4].map(R); for (let k = 0; k < 2; k++) for (let i = 0; i < 28; i++) { const j = (i + 1) % 28; p.face(shade(c, 0.42 - 0.12 * k), Q[k][j], Q[k][i], Q[k + 1][i], Q[k + 1][j]); } }   /* 裏地。すそから中が透けない */
  if (!sit) { const n = 28, r = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [sin(a) * w * 0.98, hem + 1.1, z + cos(a) * d * 0.98]; }); rope(p, dk, r, 1.05, 5); }
  if (lap) for (const s of sides) { blob(p, shade(c, 0.95), s * 10.5, -1, 7, 11.5, 9.5, 15, 14, 8); for (let i = 0; i < 3; i++) rope(p, dk, [[s * (4 + i * 5), 7.4, 11], [s * (6 + i * 5), 5.5, 17], [s * (7 + i * 4.4), 0, 21.4]], (t) => 0.7 * sin(PI * t) + 0.1, 4); }
  /* ベルトの金具と通し */
  if (!suit) { rope(p, 0xf4b842, [f(-5, 9, 0.9), f(5, 9, 0.9), f(5, 15.4, 1.3), f(-5, 15.4, 1.3), f(-5, 9, 0.9)], 0.9, 5); for (const s of sides) for (const x of [9.5, 15.5]) rope(p, shade(trim, 1.5), [f(s * x, 8.4, 0.5), f(s * x, 12, 1.1), f(s * x, 15.8, 0.8)], 0.9, 4); }
  /* 前立てとボタン */
  if (open) { rope(p, dk, [f(3, 17), f(3, 28), f(3, 38), f(3, 47)], 0.42, 4); for (let i = 0; i < 4; i++) blob(p, seed % 2 ? 0xf0dfb8 : 0xd8a848, 0, 20 + i * 7.4, bz(0, 20 + i * 7.4, S) + 1, 1.25, 1.25, 0.7, 8, 4); }
  /* 胸のポケット */
  for (const s of open ? [suit || seed % 3 ? 1 : -1] : []) { const x = s * 11.5, y = 34, a = s * 0.45; bevelBox(p, dk, x, y, bz(x, y, S) + 0.5, 9, 8, 1.3, 0, a); bevelBox(p, lt, x, y + 3.6, bz(x, y + 3.6, S) + 0.9, 9.6, 2.2, 1.7, 0, a); }
  /* 背中：中央の縫い目・肩の切り替え・腰のしわ・ベルト通し */
  { const g = (x, y, o = 0.35) => [x, y, -bz(x, y, S) - o]; rope(p, dk, [g(0, 16.5), g(0, 24), g(0, 33), g(0, 42)], 0.42, 4); rope(p, dk, Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return g(u * 20.5, 42.5 + 2.6 * u * u); }), 0.5, 4); rope(p, lt, Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return g(u * 20.5, 43.7 + 2.6 * u * u, 0.15); }), 0.45, 4);
    if (!suit) for (const s of sides) { rope(p, shade(trim, 1.5), [g(s * 7, 8.6, 0.3), g(s * 7, 12, 0.9), g(s * 7, 15.6, 0.5)], 0.9, 4); } }   /* 背のしわは布の質感にまかせる。別の形で足すと、傷や棒に見える */
  /* えり */
  if (collar) for (const s of sides) { const A = [s * 1.5, 47, bz(1.5, 47, S) + 1.6], B = [s * 10, 44.5, bz(10, 44.5, S) + 1.8], D = [s * 11.4, 55.5, 5], E = [s * 5.5, 55.5, 10.4]; const q = [A, B, D, E]; if (s < 0) q.reverse(); /* 真ん中を持ち上げて、胸の丸みに埋もれないようにする */ const m = [s * 7, 50, max((A[2] + B[2] + D[2] + E[2]) / 4 + 1.6, bz(7, 50, S) + 1.9)]; for (let i = 0; i < 4; i++) { const u = q[i], v = q[(i + 1) % 4]; p.face(lt, u, v, m); p.face(dk, v, u, m); } rope(p, dk, [A, B, D], 0.5, 4); } rope(p, lt, Array.from({ length: 12 }, (_, i) => { const a = PI * 0.42 + i / 11 * PI * 1.16; return [sin(a) * 11.6, 55.2, 0.6 + cos(a) * 9.8]; }), 1.5, 5);
  p.hard = h0;
}
/** 胴に沿う帯（たすき・肩ひも・前掛け）。pts=[[x,y]…]、w=幅。胴の丸みに合わせるので、布にめり込まない */
export function figStrip(p, c, pts, w, off = 2.2, hem = 0xffffff) {
  const own = p.src || p, low = !HI && own.art && own.positions, at0 = low ? own.positions.length / 3 : 0;   /* スマホ：少ない面で作り、間引きから外す（帯が破れない） */
  const h0 = p.hard; p.hard = true; const n = (pts.length - 1) * (low ? 3 : 7), P = (t) => { const q = t * (pts.length - 1), i = min(pts.length - 2, Math.floor(q)), k = q - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };
  const row = (i, o) => { const a = P(max(0, i / n - 0.02)), b = P(min(1, i / n + 0.02)), q = P(i / n), l = Math.hypot(b[0] - a[0], b[1] - a[1]), W = Array.isArray(w) ? lerp(w[0], w[1], i / n) : w; return Array.from({ length: 5 }, (_, j) => { const e = (j / 4 - 0.5) * W, x = q[0] - (b[1] - a[1]) / l * e, y = q[1] + (b[0] - a[0]) / l * e; return [x, y, bz(x, y) + o - (j % 4 ? 0 : 0.5)]; }); };
  const flip = pts.at(-1)[1] > pts[0][1]; for (let i = 0; i < n; i++) { const A = row(i, off), B = row(i + 1, off); for (let j = 0; j < 4; j++) { const q = [A[j], A[j + 1], B[j + 1], B[j]]; p.face(shade(c, j % 3 ? 1 : 0.88), ...(low && !flip ? q.slice().reverse() : q)); if (!low) p.face(shade(c, 0.7), ...q.slice().reverse()); } } void hem;
  if (low) { (own.whole ||= []).push([at0, own.positions.length / 3]); p.hard = h0; return; }
  for (const j of [0, 4]) rope(p, shade(c, 0.72), Array.from({ length: n + 1 }, (_, i) => row(i, off)[j]), 0.55, 4); p.hard = h0;
}
/** 原始の足元：毛皮の巻き靴と革ひも（甲が原点） */
export function figWrap(p, c, top = 14) { if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; for (let k = 0; k < 4; k++) rope(p, shade(0xc9a06a, k % 2 ? 0.8 : 1), Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return [sin(a) * (8.9 - k * 0.1), top - 9 + k * 4.6 + 1.6 * sin(a + k), cos(a) * 9.7 - 1]; }), 0.8, 5); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, x = sin(a), z = cos(a); rope(p, shade(c, i % 3 ? 1.35 : 1.7), [[x * 8.2, top + 6, z * 9 - 1], [x * 10.2, top + 3, z * 10.8 - 1], [x * 10.6, top - 2.6 - (i % 3), z * 11.2 - 1]], (t) => 2.1 * (1 - t) + 0.2, 4); } rope(p, shade(c, 0.6), Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return [sin(a) * 9.8, -8.6, 3.6 + cos(a) * (cos(a) > 0 ? 15.6 : 12)]; }), 1, 5); for (const s of sides) rope(p, 0xc9a06a, [[s * 8, 1, 2], [0, -1, 13], [-s * 7, -5, 13]], 0.8, 5); p.hard = h0; }
/** 毛皮の房。輪に沿って n 本たらす */
export function figFringe(p, c, y, w, d, len, n = 34, z = 0) { if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = 0.6 + 0.4 * abs(sin(i * 12.9)), x = sin(a), v = cos(a); rope(p, shade(c, [0.8, 1.05, 1.25, 0.95][i % 4]), [[x * w * 0.97, y + 2, z + v * d * 0.97], [x * w * 1.05, y - len * q * 0.5, z + v * d * 1.05], [x * w * 1.04, y - len * q, z + v * d * 1.04]], (t) => 2.3 * (1 - t) + 0.25, 4); } p.hard = h0; }
/** 開いた手のひらで、下から物を支える（指先は +Z、親指は外上） */
export function figPalm(p, skin, s = 1, k = 1) {
  if (!HI && !p.art) return false; const h0 = p.hard; p.hard = true; blob(p, skin, 0, 1.5 * k, 1.5 * k, 5.8 * k, 3 * k, 6.6 * k, 14, 8); blob(p, skin, 0, 4 * k, -3 * k, 4.4 * k, 5 * k, 4 * k, 12, 7);
  for (let i = 0; i < 4; i++) { const x = (-4.4 + i * 2.9) * k, l = [9.5, 11.2, 11.6, 10.2][s < 0 ? 3 - i : i] * k; rope(p, i % 2 ? tint(skin, 0.05, 0x5a1a10) : skin, [[x, 1 * k, 4 * k], [x * 1.06, 0.8 * k, 4 * k + l * 0.45], [x * 1.05, 2.6 * k, 4 * k + l * 0.8], [x, 5 * k, 4 * k + l * 0.95]], (t) => (1.65 - 0.5 * t) * k, 8); blob(p, skin, x, 5.2 * k, 4 * k + l * 0.95, 1.2 * k, 1.3 * k, 1.2 * k, 7, 5); }
  rope(p, skin, [[s * 4 * k, 2 * k, 0], [s * 7.4 * k, 4.4 * k, 3 * k], [s * 8 * k, 8 * k, 5 * k]], (t) => (2.1 - 0.7 * t) * k, 8); blob(p, skin, s * 8 * k, 8 * k, 5 * k, 1.45 * k, 1.7 * k, 1.45 * k, 9, 6); p.hard = h0; return true;
}
/** 靴（甲が原点、底 -10） */
export function figShoe(p, c) { if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; const n = 18, P = (k, y) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, C0 = cos(a); return [sin(a) * 9.4 * k * (C0 > 0 ? 1 : 0.97), y, 3.6 + C0 * (C0 > 0 ? 16.4 : 14.8) * k]; }); band(p, 0x17120f, [P(0.96, -10.2), P(1.05, -9), P(1.05, -7.6), P(0.97, -7.1), P(0.8, -7.7)]); rope(p, shade(c, 1.7), [...P(1.0, -6.9), P(1.0, -6.9)[0]], 0.42, 4); rope(p, shade(c, 0.6), [[-6.6, -4.6, 11], [-3.4, -2.2, 12.6], [0, -1.4, 13], [3.4, -2.2, 12.6], [6.6, -4.6, 11]], 0.6, 5); for (let i = 0; i < 3; i++) for (const s of sides) rope(p, 0xe8d8b8, [[s * 3.4, -1 + i * 2.2, 11.4 - i * 2.4], [0, 0.4 + i * 2.3, 11.4 - i * 2.4], [-s * 3.2, 1.2 + i * 2.2, 9.6 - i * 2.4]], 0.5, 4); p.hard = h0; }
/** 腕・もも：a から b へ、両端の丸い筒。S は [割合, 半径]、c は割合ごとの色を返す関数か色 */
export function figLimb(p, c, a, b, S, n = 14) {
  const h0 = p.hard; p.hard = true; const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), u = d.map((v) => v / L), e = abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = (q, r) => [q[1] * r[2] - q[2] * r[1], q[2] * r[0] - q[0] * r[2], q[0] * r[1] - q[1] * r[0]], U0 = x(e, u), l = Math.hypot(...U0), U = U0.map((v) => v / l), W = x(u, U), r0 = S[0][1], r1 = S.at(-1)[1], q = [];
  for (const k of [0.98, 0.8, 0.45]) q.push([-r0 / L * k, r0 * sqrt(1 - k * k)]); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 3; j++) { const t = j / 3; q.push([lerp(S[i][0], S[i + 1][0], t), lerp(S[i][1], S[i + 1][1], sm(0, 1, t))]); } q.push([1, r1]); for (const k of [0.45, 0.8, 0.98]) q.push([1 + r1 / L * k, r1 * sqrt(1 - k * k)]);
  band(p, (k) => (typeof c === 'function' ? c((q[k][0] + q[k + 1][0]) / 2) : c), q.map(([t, r]) => Array.from({ length: n }, (_, i) => { const g = i / n * TAU; return a.map((v, m) => v + d[m] * t + r * (W[m] * sin(g) + U[m] * cos(g))); }))); p.hard = h0;
}
/** 筒（すね・前腕）の口の折り返しと、曲げじわ。y＝口の高さ、r＝半径 */
export function figCuff(p, c, y, r, k = 1, up = 1, folds = 3, cloth = c) { if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; const R = (Y, q) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return [sin(a) * q, Y, cos(a) * q * k]; }), q = [R(y, r * 0.96), R(y, r * 1.12), R(y + 4.2 * up, r * 1.15), R(y + 4.6 * up, r * 1.0)]; if (up < 0) q.reverse(); band(p, shade(c, 1.1), q); { const e = R(y + 1.2 * up, r * 1.02), o = [0, y + 1.2 * up, 0]; for (let i = 0; i < 16; i++) up > 0 ? p.face(0x2a2024, e[(i + 1) % 16], e[i], o) : p.face(0x2a2024, e[i], e[(i + 1) % 16], o); } /* 口の奥の影 */ rope(p, shade(c, 0.7), [...R(y + 3.4 * up, r * 1.16), R(y + 3.4 * up, r * 1.16)[0]], 0.35, 4); for (let i = 0; i < folds; i++) { const a = i * 1.35 + r, Y = y + up * (8 + i * 4.2); rope(p, shade(Array.isArray(cloth) ? cloth[i] : cloth, i % 2 ? 0.8 : 1.12), [-0.55, -0.2, 0.2, 0.55].map((b, j) => [sin(a + b) * r * 1.05, Y + up * (j - 1.5) * 1.1, cos(a + b) * r * k * 1.05]), (t) => 0.85 * sin(PI * t) + 0.1, 4); } p.hard = h0; }
/** p への面を平行移動して描く */
export function shifted(p, x, y, z, f) { const own = Object.prototype.hasOwnProperty.call(p, 'face'), old = p.face; p.face = (c, ...v) => old.call(p, c, ...v.map((q) => [q[0] + x, q[1] + y, q[2] + z])); f(p); if (own) p.face = old; else delete p.face; }
/** 腰から裾へのひだと、裾の縫い目 */
export function figPleats(p, c, [y0, w0, d0], [y1, w1, d1], n = 18) { if (!HI && !p.art) return; const h0 = p.hard; p.hard = true; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, q = (t, k) => [sin(a) * lerp(w0, w1, t) * k, lerp(y0, y1, t), cos(a) * lerp(d0, d1, t) * k]; rope(p, shade(c, i % 2 ? 0.76 : 1.14), [q(0.04, 0.97), q(0.5, 0.985), q(1, 1)], (t) => 0.5 + 1.7 * t, 5); } rope(p, shade(c, 0.7), Array.from({ length: 29 }, (_, i) => { const a = i / 28 * TAU; return [sin(a) * w1, y1 + 1.4, cos(a) * d1]; }), 0.9, 5); p.hard = h0; }
