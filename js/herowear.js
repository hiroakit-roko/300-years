// 盤面の主人公の白衣・手・まとう物。hero3.js の Part（腰が原点、首が 54、正面 +Z、1000 = 1マス）に、体の丸みに沿わせて足す。
import { rope, shade, bevelBox } from './fine.js';
import { orb } from './season.js';
import { figHand, figLimb, figShoe, shifted } from './figure.js';
import { muffler, drape } from './garb.js';

const { sin, cos, PI, abs, sqrt, max, min } = Math, TAU = PI * 2, sides = [-1, 1];
const lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hard = (p, f) => { const h = p.hard; p.hard = true; f(); p.hard = h; };
/** f の間に足した面の質感を決める */
export const as = (p, k, f) => { const a = p.positions.length / 3; f(); (p.kinds ||= []).push([a, p.positions.length / 3, k]); };
const band = (p, c, rows, open = false) => { const n = rows[0].length; for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < (open ? n - 1 : n); i++) { const j = (i + 1) % n; p.face(typeof c === 'function' ? c(k, i) : c, rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]); } };
const both = (p, c, d, rows) => { band(p, c, rows, true); band(p, d, rows.map((r) => r.slice().reverse()), true); };

/* 胴の断面 [高さ, 半幅, 半奥行, 前へのずれ] を、高さについてなめらかにつなぐ */
const TORSO = [[1, 25, 19.4, 0], [14, 21.4, 15.6, 0.2], [27, 22.6, 16.2, 0.6], [39, 24.6, 16.8, 1], [46, 25.2, 15.2, 0.6], [51, 20.5, 12.6, 0.2], [55, 12, 9.6, 0]];
const torso = (y) => { let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++; const A = TORSO[max(0, i - 1)], B = TORSO[i], C = TORSO[i + 1], D = TORSO[min(TORSO.length - 1, i + 2)], h = C[0] - B[0], t = max(0, min(1, (y - B[0]) / h)), t2 = t * t, t3 = t2 * t; return [1, 2, 3].map((k) => { const m = (C[k] - A[k]) / (C[0] - A[0]) * h, n = (D[k] - B[k]) / (D[0] - B[0]) * h; return (2 * t3 - 3 * t2 + 1) * B[k] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * C[k] + (t3 - t2) * n; }); };

/** 白衣の面。at(角度, 高さ, 浮かせる量) と on(横位置, 高さ, 浮かせる量) */
function surface(hem, W, D, Z) {
  const sec = (y) => { if (y >= 1) return [...torso(y), 0]; const t = (1 - y) / (1 - hem), a = torso(1); return [lerp(a[0], W, t ** 0.85), lerp(a[1], D, t ** 0.85), Z * t, t]; };
  const at = (a, y, o = 0) => { const [w, d, z, t] = sec(y), g = sm(0.45, 1.1, abs(Math.atan2(sin(a), cos(a)))), f = 1 + t * (0.032 * sin(a * 9 + 0.7) + 0.018 * sin(a * 5 + 2)) + 0.014 * g * sin(y * 0.75 + 5 * cos(a)) * (1 - t);   /* すそのひだと、脇から寄るしわ */
     return [sin(a) * (w * f + o), y, z + cos(a) * (d * f + o)]; };
  const on = (x, y, o = 0) => { const [w] = sec(y); return at(Math.asin(max(-0.98, min(0.98, x / w))), y, o); };
  return { at, on };
}
/** 面に沿う布。横位置 x0(v)〜x1(v)、高さ y0〜y1 */
const cloth = (p, S, c, y0, y1, x0, x1, o, n = 8, m = 6) => { const g = (q, v) => (typeof q === 'function' ? q(v) : q); both(p, c, shade(c, 0.6), Array.from({ length: n + 1 }, (_, i) => { const v = i / n, y = lerp(y0, y1, v); return Array.from({ length: m + 1 }, (_, j) => S.on(lerp(g(x0, v), g(x1, v), j / m), y, o)); })); };
const seam = (p, S, c, P, o = 0.5, r = 0.35, k = 5) => rope(p, c, P.slice(1).flatMap((b, i) => { const a = P[i]; return Array.from({ length: k + (i === P.length - 2) }, (_, j) => S.on(lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), o)); }), r, 5);
const pocket = (p, S, c, x, y, w, h, flap = true) => { const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2, d = shade(c, 0.72); cloth(p, S, shade(c, 0.97), b, t, l, r, 1.1); rope(p, d, [[l, t], [l, b + 2], [l + 2, b], [r - 2, b], [r, b + 2], [r, t]].flatMap((q, i, A) => { const e = A[i + 1]; return e ? [0, 0.34, 0.67].map((k) => S.on(lerp(q[0], e[0], k), lerp(q[1], e[1], k), 1)) : [S.on(q[0], q[1], 1)]; }), 0.45, 5); if (flap) { cloth(p, S, shade(c, 1.04), t - 3.2, t + 0.6, l - 0.6, r + 0.6, 1.9, 3); seam(p, S, d, [[l - 0.6, t - 3.2], [r + 0.6, t - 3.2]], 1.9, 0.4, 6); } };

/** 白衣。robe=長衣、torn=すその破れ、vest=中に着た胴着の色 */
export function coat(p, { c, accent, hem, W, D, Z, torn = false, vest = 0, seed = 0 }) {
  const S = surface(hem, W, D, Z), lt = shade(c, 1.05), dk = shade(c, 0.68), n = 60, V = (y) => 12.5 * max(0, (y - 20) / 32) ** 0.9;
  as(p, 23, () => hard(p, () => {
    const Y = [55, 53, 51, 48.5, 46, 42, 38, 33, 28, 23, 18, 13, 8, 4, 1].reverse();
    band(p, c, Y.map((y) => Array.from({ length: n }, (_, i) => S.at(i / n * TAU, y))));
    /* すそ：前が開き、ひだを打つ。裏地も付ける */
    const m = 12, gap = (t) => 0.02 + 0.2 * sm(0.25, 1, t), rag = (a) => (torn ? 1.6 * abs(sin(a * 13 + seed)) + 5.5 * max(0, 1 - abs(a - 5.55) / 0.1) + 3.5 * max(0, 1 - abs(a - 2.2) / 0.08) : 0);
    const R = (o, l) => Array.from({ length: m + 1 }, (_, k) => { const t = 1 - k / m; return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(gap(t), TAU - gap(t), i / n), y = lerp(1.4, hem, t) + rag(a) * t ** 6; return S.at(a, y, o - l * t); }); }), out = R(0, 0), inn = R(-0.7, 0.5);
    band(p, c, out, true); band(p, shade(c, 0.5), inn.map((r) => r.slice().reverse()), true);
    rope(p, dk, out[0], 0.75, 5); for (const e of [0, n]) rope(p, dk, out.map((r) => r[e]), 0.6, 5);
    rope(p, shade(c, 0.86), Array.from({ length: n + 1 }, (_, i) => { const a = lerp(gap(0.93), TAU - gap(0.93), i / n); return S.at(a, lerp(1.4, hem, 0.9), 0.15); }), 0.3, 4);
    /* 背の中心の縫い目と、腰の留め帯 */
    rope(p, dk, Array.from({ length: 16 }, (_, i) => S.at(PI, lerp(50, hem + 2, i / 15), 0.2)), 0.35, 4);
    both(p, lt, dk, [12.5, 17].map((y) => Array.from({ length: 13 }, (_, i) => S.at(PI - 0.75 + i / 12 * 1.5, y, 1)))); for (const s of sides) orb(p, dk, ...S.at(PI + s * 0.62, 14.8, 1.5), 1.3, 1.3, 0.9, 10, 5);
    rope(p, shade(c, 0.8), Array.from({ length: n + 1 }, (_, i) => S.at(i / n * TAU, 1.2, 0.1)), 0.4, 5);
    /* 前の合わせ目 */
    seam(p, S, dk, [[1.6, 21], [2.4, 10], [2.2, 1]], 0.45, 0.42, 7);
  }));
  hard(p, () => {
    /* 中のシャツとネクタイ。胴着があれば重ねる */
    as(p, 23, () => { cloth(p, S, vest || 0x2d4a7c, 21, 53, (v) => -V(lerp(21, 53, v)), (v) => V(lerp(21, 53, v)), 0.95, 24, 18); if (vest) cloth(p, S, 0x20222c, 36, 53, (v) => -10 * v, (v) => 10 * v, 1.25, 14, 10); });
    as(p, 23, () => { const N = (r, y) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [sin(a) * r, y - 2 * max(0, cos(a)), 0.6 + cos(a) * r * 0.95]; }); band(p, 0xe6eef2, [N(12, 53), N(10, 56), N(8.9, 58.4)]); band(p, 0xaebcc4, [N(8.4, 55), N(8.9, 58.4)].map((q) => q.reverse()));
      for (const s of sides) { const q = [], n0 = 7; for (let i = 0; i <= n0; i++) { const v = i / n0, y = lerp(45.4, 54.6, v), l = lerp(5.4, 0.9, v), h = lerp(5.9, 9.6, v ** 0.7); q.push(Array.from({ length: 6 }, (_, j) => { const x = lerp(l, h, (s > 0 ? j : 5 - j) / 5) * s; return S.on(x, y, 1.9 + 0.5 * (1 - v)); })); } both(p, 0xe9f0f3, 0xb7c6cf, q); rope(p, 0xb3c1ca, [...q].reverse().map((k) => k[s > 0 ? 0 : 5]), 0.28, 4); } });
    cloth(p, S, shade(accent, 1.12), 46.5, 51.5, (v) => -1.5 - 1.3 * v, (v) => 1.5 + 1.3 * v, 2.9, 3, 4); cloth(p, S, accent, 26, 46.8, (v) => (v < 0.22 ? -4 * v / 0.22 : lerp(-4, -1.5, (v - 0.22) / 0.78)), (v) => (v < 0.22 ? 4 * v / 0.22 : lerp(4, 1.5, (v - 0.22) / 0.78)), 1.7, 12, 4);
    /* 襟：下襟に刻みを入れ、首の後ろへ折り返す */
    as(p, 23, () => { for (const s of sides) { const N = 14, row = (i, o) => { const y = lerp(21, 52, i / N), w = y < 42 ? 9.5 * ((y - 21) / 21) ** 0.8 : y < 44.5 ? 6 : 8.5; return Array.from({ length: 6 }, (_, j) => { const e = s > 0 ? j : 5 - j; return S.on(s * (V(y) + (e / 5 - 0.06) * w), y, o + 0.5 * sin(e / 5 * PI)); }); }, r = Array.from({ length: N + 1 }, (_, i) => row(i, 1.5)); both(p, lt, dk, r); rope(p, dk, r.map((q) => q[s > 0 ? 5 : 0]), 0.45, 5); rope(p, dk, r.map((q) => q[s > 0 ? 0 : 5]), 0.35, 5); }
      const K = (w, d, y, z) => Array.from({ length: 29 }, (_, i) => { const a = lerp(0.31 * PI, 1.69 * PI, i / 28); return [sin(a) * w, y - 1.6 * max(0, cos(a)), z + cos(a) * d]; }), q = [K(18, 14, 49.6, -0.4), K(15, 12.4, 53.8, -0.4), K(11.2, 10.4, 57.6, -0.4), K(10, 9.4, 57, -0.4)]; both(p, lt, dk, q); rope(p, dk, q[0], 0.5, 5); });
    /* ボタン */
    for (let y = 16; y > max(hem, -9); y -= 9) { const q = S.on(-1, y, 0.9); orb(p, 0x5a6270, ...q, 1.7, 1.7, 0.9, 14, 6); orb(p, 0x2b313c, q[0], q[1], q[2] + 0.7, 0.8, 0.8, 0.3, 8, 4); }
    as(p, 23, () => { for (const s of sides) pocket(p, S, c, s * 14.5, 2, 11, 12); });
    /* 胸のポケット：家族の写真の角とペン */
    { const q = S.on(12.6, 37, 1.5), g = S.on(16.2, 37.5, 1.6); bevelBox(p, 0xfff0d2, ...q, 7, 9, 0.7, -0.05, 0.5, -0.1); bevelBox(p, 0x80c4d9, q[0] + 0.2, q[1] + 1, q[2] + 0.4, 5, 5, 0.5, -0.05, 0.5, -0.1); rope(p, accent, [[g[0], 32, g[2]], [g[0] + 0.3, 41, g[2] - 0.2]], 0.7, 7); as(p, 9, () => rope(p, 0xd9e6e9, [[g[0] + 0.2, 40.6, g[2] + 0.8], [g[0], 36.4, g[2] + 0.9]], 0.3, 5)); as(p, 23, () => pocket(p, S, c, 13, 31, 9.5, 9, false)); cloth(p, S, accent, 33.6, 35.4, 8.3, 17.7, 1.35, 2); }
  });
  return S;
}

/** 斜めがけの帯。胴を一周する。金具付き */
export function sling(p, S, c) {
  hard(p, () => {
    const P = []; for (let i = 0; i <= 16; i++) { const t = i / 16; P.push(S.at(lerp(-0.9, 1.35, t), lerp(49, 9, t ** 0.9), 2.2)); } for (let i = 1; i <= 16; i++) { const t = i / 16; P.push(S.at(lerp(1.35, PI + 0.9, t), lerp(9, 49, t ** 1.1), 2.2)); } const e0 = P.at(-1), e1 = P[0]; for (let i = 1; i < 8; i++) { const t = i / 8; P.push([lerp(e0[0], e1[0], t) + 1.5 * sin(PI * t), 49 + 6.4 * sin(PI * t), lerp(e0[2], e1[2], (1 - cos(PI * t)) / 2)]); } P.push(e1);
    const n = P.length, U = P.map((q, i) => { const a = i ? P[i - 1] : P[n - 2], b = i < n - 1 ? P[i + 1] : P[1], d = [0, 1, 2].map((k) => b[k] - a[k]), h = max(0, q[1] - 49) / 6.4, o = [q[0] * (1 - 0.8 * h), 26 * h, q[2] * 1.5], x = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]], l = Math.hypot(...x) || 1; return x.map((v) => v / l * 2.9); });
    as(p, 22, () => { const r = P.map((q, i) => [-1, -0.4, 0.4, 1].map((e) => q.map((v, k) => v + U[i][k] * e))); both(p, c, shade(c, 0.7), r); for (const e of [-1, 1]) rope(p, shade(c, 0.66), P.map((q, i) => q.map((v, k) => v + U[i][k] * e)), 0.55, 5); });
    as(p, 9, () => { const i = 8, q = P[i], a = P[i - 1], b = P[i + 1], d = [0, 1, 2].map((k) => (b[k] - a[k]) / 2 * 1.1), f = (x, y) => q.map((v, k) => v + U[i][k] * x + d[k] * y + (k === 2 ? 0.9 : 0)); rope(p, 0xf4b842, [f(-1.3, -1), f(1.3, -1), f(1.3, 1), f(-1.3, 1), f(-1.3, -1)], 0.8, 6); });
  });
}

/* 毛の束。長さ・向き・色をばらつかせ、二重に生やす */
const rnd = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
const tufts = (p, c, M, n) => { const at = (a, t, o) => { const v = min(4.999, max(0, t) * 5), k = Math.floor(v), f = v - k, [y, w, d] = [0, 1, 2].map((e) => lerp(M[k][e], M[k + 1][e], f)); return [sin(a) * (w + o * 0.8), y + o * 0.7 - max(0, t - 1) * 32, cos(a) * (d + o * 0.8)]; };
  for (let i = 0; i < n; i++) { const top = i % 4 > 0, t = 0.03 + 0.93 * ((i + rnd(i, 1)) / n) ** 0.72, a = i * 2.39996 + 0.3 * rnd(i, 2), b = a + 0.2 * (rnd(i, 3) - 0.5), l = 0.2 + 0.15 * rnd(i, 4), k = 0.74 + 0.5 * rnd(i, 5) + 0.1 * sin(a * 5 + t * 9), w = top ? 0.62 + 0.3 * t : 1.35 + 0.7 * t, e = top ? 0.7 : 0;
    rope(p, (u) => shade(c, k * (0.74 + (top ? 0.52 : 0.3) * u)), [at(a, t - 0.05, -1), at(lerp(a, b, 0.2), t + l * 0.3, 1 + e + rnd(i, 6)), at(lerp(a, b, 0.6), t + l * 0.68, 1.7 + e + 1.3 * rnd(i, 7)), at(b, t + l, 1.2 + e + 1.8 * rnd(i, 7))], (u) => w * (1 - u) ** 0.75 + 0.05, top ? 3 : 5); } };

/** 肩にかけるもの。fur=毛皮、それ以外は布のケープ */
export function mantle(p, c, fur) {
  const R = [[58.4, 10.6, 9.8], [57, 15.4, 12.6], [55.4, 26, 17.4], [51, 35.6, 21.2], [43.5, 41.6, 23.2], [35, 43.6, 24.4]], n = fur ? 72 : 136, w = (a, k) => 1 + (fur ? 0.012 : 0.03) * k / 5 * sin(a * (fur ? 11 : 17)), fineR = fur ? R.map((q, k) => [...q, k]) : Array.from({ length: 26 }, (_, i) => { const v = i / 5, k = min(4, Math.floor(v)), t = v - k, P = [k - 1, k, k + 1, k + 2].map((e) => R[max(0, min(5, e))]); return [...[0, 1, 2].map((e) => { const [A, B, C, D] = P.map((q) => q[e]); return B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))); }), v]; }), ring = (o) => fineR.map(([y, x, z, k]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [sin(a) * (x * w(a, k) + o), y + 1.2 * sin(a * 6) * max(0, k - 4) - 2.2 * max(0, cos(a)) * (fur ? (k < 2 ? 1 : 0) : 1 - sm(1, 2, k)), cos(a) * (z * w(a, k) + o)]; })).reverse();
  hard(p, () => {
    as(p, fur ? 7 : 13, () => { band(p, fur ? shade(c, 0.8) : (k, i) => shade(c, 0.94 + 0.1 * sin(i / n * TAU * 17)), ring(0)); band(p, shade(c, 0.45), ring(-1).map((r) => r.slice().reverse())); });
    if (fur) as(p, 16, () => tufts(p, c, R, 2000));
    else { const r = ring(0.3); rope(p, 0xd8a848, [...r[0], r[0][0]], 0.9, 8); rope(p, 0xb98a30, [...r[2], r[2][0]], 0.3, 6); rope(p, shade(c, 0.7), [...r[4], r[4][0]], 0.35, 6); }
    if (fur) { const Z = (x) => 24 * sqrt(1 - (x / 40) ** 2) + 1.8; rope(p, 0x4a2c1c, Array.from({ length: 19 }, (_, i) => { const x = -18 + i * 2; return [x, 46 - 9 * cos(x / 18 * 1.45), Z(x)]; }), 0.8, 6); for (let i = -3; i <= 3; i++) { const x = i * 4.6, y = 38.4 + abs(i) ** 1.6; rope(p, i % 2 ? 0xffe6bd : 0xefcf9a, [[x, y, Z(x) + 0.6], [x * 1.03, y - 5, Z(x) + 1.8], [x * 1.05, y - 9.5, Z(x) + 0.8]], (t) => 1.9 * (1 - t) ** 0.7 + 0.15, 9); orb(p, 0xb4483b, x + 2.3, y + 0.9 + abs(i) * 0.3, Z(x) + 0.9, 1.1, 1.1, 1.1, 10, 6); } }
    else as(p, 9, () => { const q = [0, 48.4, 21.5]; orb(p, 0xf4b842, ...q, 4.2, 4.2, 1.8, 40, 14); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; orb(p, 0xffd98a, sin(a) * 3.5, q[1] + cos(a) * 3.5, q[2] + 1.05, 0.45, 0.45, 0.45, 8, 5); } rope(p, 0xc88a2a, Array.from({ length: 33 }, (_, i) => [sin(i / 32 * TAU) * 2.4, q[1] + cos(i / 32 * TAU) * 2.4, q[2] + 1.5]), 0.35, 7); orb(p, 0x2f8f86, q[0], q[1], q[2] + 1.3, 2.1, 2.1, 1.2, 28, 12); });
  });
}
/** 背のマント。すそは地面と座面をよける */
export function cape(p, c, low) { const n = 34, m = 72, r = Array.from({ length: n + 1 }, (_, i) => { const t = 1 - i / n; return Array.from({ length: m + 1 }, (_, j) => { const e = j / m * 2 - 1, w = lerp(27, 36, t); return [-e * w, lerp(47, low, t) + 1.2 * t * sin(e * 9), lerp(-17.5, -33, t ** 0.8) + 9 * e * e + (0.8 + 2.4 * t) * sin(e * 11 + 0.6)]; }); }); hard(p, () => as(p, 13, () => { band(p, (k, i) => shade(c, 0.94 + 0.1 * sin(i / m * 22)), r, true); band(p, shade(c, 0.6), r.map((q) => q.slice().reverse()), true); rope(p, 0xd8a848, r[0], 0.9, 8); rope(p, 0xb98a30, r[2].map(([x, y, z]) => [x, y, z - 0.3]), 0.3, 6); for (const e of [0, m]) rope(p, shade(c, 0.7), r.map((q) => q[e]), 0.6, 5); })); }
export const scarf = (p, c) => as(p, 21, () => muffler(p, c, true, true));

/** 袖。下を向いた腕（S は [高さ, 半径, 前へのずれ, 横へのずれ]）。肩は丸く、ひじと袖口にしわ */
export function sleeve(p, c, S, cuff = 0xd9e6e9) {
  const q = S.map((s) => ({ y: s[0], r: s[1], z: s[2] || 0, x: s[3] || 0 })), top = q.at(-1), n = 26, rows = [], at = (y) => { let i = 0; while (i < q.length - 2 && q[i + 1].y < y) i++; const a = q[i], b = q[i + 1], t = sm(0, 1, max(0, min(1, (y - a.y) / (b.y - a.y)))); return ['r', 'z', 'x'].map((k) => lerp(a[k], b[k], t)); };
  const y0 = q[0].y, ring = (r, y, z, x, f = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, e = r * (1 + f * (sin(a + y * 0.45) + 0.8 * sin(a * 2 - y * 0.66 + 1))); return [x + sin(a) * e, y, z + cos(a) * e]; });
  for (let i = 0; i <= 34; i++) { const y = lerp(y0, top.y, i / 34), [r, z, x] = at(y); rows.push(ring(r, y, z, x, 0.008 + 0.016 * Math.exp(-(((y - (y0 + top.y) * 0.5) / 8) ** 2)))); } for (const k of [0.35, 0.65, 0.88, 0.97, 1]) rows.push(ring(top.r * sqrt(1.0001 - k * k), top.y + top.r * 0.5 * k, top.z, top.x));
  if (!cuff) { const [r, z, x] = at(y0); for (const k of [0.4, 0.75, 0.95, 1]) rows.unshift(ring(r * sqrt(1.0001 - k * k), y0 - r * k, z, x)); }
  hard(p, () => { as(p, 23, () => { band(p, c, rows); if (!cuff) return; const [r, z, x] = at(y0); band(p, shade(c, 0.45), [ring(r * 0.93, y0, z, x), ring(r * 0.86, y0 + 6, z, x)].map((k) => k.slice().reverse())); band(p, shade(c, 0.8), [ring(r * 0.92, y0, z, x), ring(r * 1.03, y0, z, x)]);
      const s = y0 + 4.5, [R, Z, X] = at(s); rope(p, shade(c, 0.7), [...ring(R * 1.01, s, Z, X), ring(R * 1.01, s, Z, X)[0]], 0.4, 4);
      const k = ring(r * 0.88, y0 - 2.4, z, x); band(p, cuff, [k, ring(r * 0.9, y0 + 1, z, x)]); band(p, shade(cuff, 0.7), [k, ring(r * 0.7, y0 - 2.2, z, x)].map((v) => v.slice().reverse())); }); });
}
const digit = (p, c, P, r0, r1) => { rope(p, c, P, (t) => lerp(r0, r1, t), 9); orb(p, c, ...P[0], r0, r0, r0, 9, 6); orb(p, c, ...P.at(-1), r1, r1 * 1.1, r1, 9, 6); };
/** 力を抜いて下げた手。inn=体のある側の向き、(0,y,z)=手首 */
export function restHand(p, c, inn, y, z) {
  hard(p, () => as(p, 15, () => { const k = shade(c, 0.95); orb(p, c, 0, y + 1, z, 3.8, 5, 4, 14, 8); orb(p, c, inn * 0.3, y - 6, z + 0.6, 3.1, 6.2, 5.4, 16, 10); for (let i = 0; i < 4; i++) { const Z = z + 4.4 - i * 2.6, l = [7.6, 8.8, 8.2, 6.2][i]; digit(p, i % 2 ? k : c, [[-inn * 0.3, y - 9.6, Z], [-inn * 0.1, y - 10 - l * 0.45, Z + 0.4], [inn * 1.4, y - 10 - l * 0.8, Z + 0.3], [inn * 3, y - 10 - l, Z]], 1.65, 1.25); } digit(p, c, [[inn * 0.6, y - 2, z + 4.4], [inn * 1.5, y - 6.4, z + 7.2], [inn * 2.3, y - 10.6, z + 7.6]], 2, 1.45); }));
}
export const fist = (p, c, s, k = 1) => as(p, 15, () => figHand(p, c, s, k));
/** 振る手。指先は +Y、手のひらは +Z */
export function waveHand(p, c, s) { hard(p, () => as(p, 15, () => { orb(p, c, 0, -3, 0, 4.4, 5, 3.6, 14, 8); orb(p, c, 0, 4, 0, 6.2, 7, 3.2, 18, 10); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.1 * -s, l = [8.6, 10.4, 10, 7.8][i]; digit(p, i % 2 ? shade(c, 0.95) : c, [[x, 9, 0], [x * 1.12, 9 + l * 0.55, 0.4], [x * 1.2, 9 + l, 1.3]], 1.75, 1.3); } digit(p, c, [[-s * 4, 1, 1], [-s * 8, 4.4, 2], [-s * 9.8, 8.6, 2.6]], 2.1, 1.45); })); }
/** 革ぞうり。甲と指が見える（甲が原点、底 -10） */
export function sandal(p, c, band0 = 0x432e28) {
  hard(p, () => { const n = 26, P = (k, y) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, C = cos(a); return [sin(a) * 9 * k * (C > 0 ? 1 : 0.86), y, 3.6 + C * (C > 0 ? 16.6 : 12.6) * k]; });
    as(p, 22, () => { const B = P(0.96, -10.2); for (let i = 0; i < n; i++) p.face(0x1c120e, [0, -10.2, 3.6], B[(i + 1) % n], B[i]); band(p, 0x2a1a14, [P(0.96, -10.2), P(1.03, -9.6), P(1.03, -8.2), P(0.02, -8)]); rope(p, 0xc9a06a, [...P(1.02, -8.9), P(1.02, -8.9)[0]], 0.3, 4); });
    as(p, 15, () => { orb(p, c, 0, -4.4, 5.4, 7, 4.2, 10, 20, 10); orb(p, c, 0, -3.4, -3, 6.2, 5.8, 6.6, 18, 10); orb(p, c, 0, 1.6, 0, 6.3, 7, 6.8, 18, 10); for (let i = 0; i < 5; i++) { const x = (i - 2) * 2.9; orb(p, c, x, -6.3, 14.6 - abs(i - 1.6) * 1.1, 1.6, 1.7, 3.2, 10, 6); orb(p, shade(c, 1.15), x, -5, 16.6 - abs(i - 1.6) * 1.1, 0.9, 0.5, 1, 8, 4); } });
    as(p, 22, () => { for (const z of [2.5, 8]) for (const o of [0, 1.8]) rope(p, band0, Array.from({ length: 11 }, (_, i) => { const a = -PI / 2 + i / 10 * PI; return [sin(a) * 8, -8 + cos(a) * (z > 5 ? 5.4 : 7.6), z + o]; }), 0.95, 6); for (const y of [4, 8, 12]) rope(p, band0, Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return [sin(a) * 7.7, y + 1.4 * sin(a), cos(a) * 8]; }), 0.85, 6); }); });
}
/** 杖の握り。先を下へ曲げる */
export function crook(p, c) { hard(p, () => as(p, 0, () => { const P = [[0, 81, -11], [0, 82.4, -6], [0, 82.6, 0], [0, 82.2, 6], [0, 80.6, 11], [0, 77.4, 14.4], [0, 73.4, 15.6]], R = (t) => 4.3 - 0.9 * t; rope(p, c, P, R, 14); orb(p, c, ...P[0], 4.3, 4.3, 3.2, 14, 8); orb(p, c, ...P.at(-1), 3.4, 2.6, 3.4, 14, 8); as(p, 9, () => { for (const y of [73.4, 76]) rope(p, 0xf4b842, Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return [sin(a) * 4.5, y, cos(a) * 4.5]; }), 0.8, 6); }); })); }
/** 懐中時計と鎖 */
export function watch(p, S) { hard(p, () => as(p, 9, () => { const q = S.on(-13, 26, 2.4), P = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return S.on(lerp(-0.6, -13, t), lerp(24, 31, t) - 8 * sin(PI * t), 1.5); }); P.forEach((a, i) => i % 2 || orb(p, 0xf4b842, ...a, 0.85, 0.85, 0.7, 8, 5)); rope(p, 0xc88a2a, P, 0.4, 5); orb(p, 0xf4b842, ...q, 4.6, 4.6, 1.7, 26, 10); orb(p, 0xf4b842, q[0], q[1] + 5.1, q[2], 1.1, 1, 0.9, 10, 6); rope(p, 0xffd98a, Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return [q[0] + 4 * sin(a), q[1] + 4 * cos(a), q[2] + 1.2]; }), 0.6, 6); as(p, 17, () => { orb(p, 0xfff5dd, q[0], q[1], q[2] + 0.9, 3.5, 3.5, 0.9, 22, 8); for (const [x, y] of [[0, 2.6], [1.7, -0.8]]) rope(p, 0x20222c, [[q[0], q[1], q[2] + 1.9], [q[0] + x, q[1] + y, q[2] + 1.75]], 0.24, 5); }); })); }
/** 腰帯。結んだ先が垂れる */
export function girdle(p, S, c, low) { hard(p, () => { const n = 48, r = [[8.4, 1], [10, 1.9], [13, 2], [15.4, 1.1]].map(([y, o]) => Array.from({ length: n }, (_, i) => S.at(i / n * TAU, y + 0.5 * sin(i / n * TAU * 5), o))); band(p, c, r); for (const o of [0, 3]) rope(p, shade(c, 0.7), [...r[o], r[o][0]], 0.4, 5); for (const k of [0, 1]) drape(p, shade(c, k ? 0.9 : 1.05), (t) => S.on(-9 - 5 * t - k * 4, lerp(10, low + k * 5, t), 2.4 + k * 0.7), [2, 3.6], 1); orb(p, shade(c, 1.1), ...S.on(-10, 11.8, 2.8), 3.4, 3, 2.4, 14, 8); }); }
/** 光る線を面に沿わせる */
export const glow = (p, S, c) => hard(p, () => { for (const s of sides) rope(p, c, Array.from({ length: 12 }, (_, i) => { const t = i / 11; return S.at(s * lerp(1.0, 0.62, sm(0, 1, t)), lerp(45, 13, t), 1.3); }), 0.75, 6); });
/** 曲げた脚。腰・ひざ・足首をなめらかにつなぐ。kneel=つま先を立ててひざをつく側 */
export function bentLeg(p, c, hip, knee, ankle, kneel, bare) {
  as(p, 13, () => { figLimb(p, c, hip, knee, [[0, 12], [0.5, 11.2], [1, 9.6]], 20); const low = bare ? knee.map((v, k) => lerp(v, ankle[k], 0.62)) : ankle; figLimb(p, c, knee, low, [[0, 9.6], [0.4, 9.2], [1, bare ? 8.6 : 7.4]], 20); if (bare) as(p, 15, () => figLimb(p, bare, low, ankle, [[0, 6.8], [1, 5.9]], 18)); hard(p, () => { const d = [0, 1, 2].map((k) => ankle[k] - knee[k]), at = (t, a, r) => { const l = Math.hypot(...d), u = d.map((v) => v / l), x = [1, 0, 0], y = [0, u[2], -u[1]]; return knee.map((v, k) => v + d[k] * t + r * (x[k] * sin(a) + y[k] * cos(a))); }; for (const [t, w] of bare ? [[0.64, 8.9], [0.58, 9.1]] : [[0.93, 7.9], [0.86, 8.1]]) rope(p, shade(c, 0.72), Array.from({ length: 23 }, (_, i) => at(t, i / 22 * TAU, w)), 0.5, 5); }); });
  const put = (q) => (bare ? sandal(q, bare) : (as(q, 22, () => { hard(q, () => { orb(q, 0x432e28, 0, -5.4, 4.6, 9, 5.2, 14.6, 26, 12); orb(q, 0x432e28, 0, -2.6, -2.4, 7.6, 7.4, 8, 20, 10); orb(q, 0x432e28, 0, 2.4, 0, 7.4, 6.4, 7.8, 18, 8); }); figShoe(q, 0x432e28); hard(q, () => { const n = 24, B = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, C = cos(a); return [sin(a) * 9 * (C > 0 ? 1 : 0.86), -10.1, 3.6 + C * (C > 0 ? 15.8 : 12.5)]; }); for (let i = 0; i < n; i++) q.face(0x17120f, [0, -10.1, 3.6], B[(i + 1) % n], B[i]); for (const z of [-6, -2, 9, 13]) rope(q, 0x2a211c, [[-6, -10.4, z], [6, -10.4, z]], 0.6, 5); }); })));
  if (!kneel) return shifted(p, ...ankle, put); const old = p.face, own = Object.prototype.hasOwnProperty.call(p, 'face'); p.face = (k, ...v) => old.call(p, k, ...v.map(([x, y, z]) => [x + ankle[0], ankle[1] + 2 - z, ankle[2] + y])); put(p); if (own) p.face = old; else delete p.face;
}
/** 切り株の腰かけ。樹皮と年輪 */
export function stump(p, z, h) { hard(p, () => { const n = 48, R = (y, k) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, e = k * (1 + 0.035 * sin(a * 5 + 1) + 0.022 * sin(a * 13)) + 3.2 * (0.5 + 0.5 * sin(a * 5 + 0.6)) ** 2 * max(0, 1 - y / 9) ** 2; return [sin(a) * e, y, z + cos(a) * e * 0.9]; }), q = [R(0, 24.5), R(2, 23.6), R(4.5, 22.6), R(8, 21.6), R(h * 0.55, 20.6), R(h - 2, 20.8), R(h, 20)]; as(p, 12, () => band(p, 0x6b4630, q)); as(p, 18, () => { const t = q.at(-1); for (let i = 0; i < n; i++) p.face(0xd6a468, t[i], t[(i + 1) % n], [0, h + 0.3, z]); }); for (const k of [5, 9, 13, 16.5]) rope(p, 0xb98448, [...R(h + 0.15, k), R(h + 0.15, k)[0]], 0.22, 4); }); }
/** 娘の髪かざり。輪とたれをやわらかく結ぶ */
export function bow(p) {
  hard(p, () => as(p, 13, () => { const c = 0xe23732, m = 5; for (const s of sides) {
      const L = Array.from({ length: 25 }, (_, i) => { const t = i / 24 * TAU, u = (1 - cos(t)) / 2, w = 2.4 + 5.2 * sin(PI * min(1, u)) ** 0.8 + 1.6 * u; return Array.from({ length: m + 1 }, (_, j) => { const e = j / m * 2 - 1; return [s * (2 + 17 * u), 1.4 + 6 * u * u + e * w + 0.5 * sin(e * 5 + t), 1.5 + 4.2 * sin(t) * u ** 0.4 + 0.5 * cos(e * 4)]; }); });
      both(p, (k) => shade(c, k < 12 ? 1.08 : 0.8), shade(c, 0.6), L); for (const j of [0, m]) rope(p, shade(c, 0.72), L.map((q) => q[j]), 0.4, 5);
      const T = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return Array.from({ length: m + 1 }, (_, j) => { const e = j / m * 2 - 1, v = 1.8 + 2.6 * t; return [s * (1.5 + 9 * t) + e * v, -1.5 - 17 * t + (i === 12 ? 3.6 * (1 - abs(e)) : 0) + s * e * 1.4 * t, 1.5 + 2.4 * sin(t * 4 + s) + 0.7 * sin(e * 3 + t * 3)]; }); });
      both(p, shade(c, 0.96), shade(c, 0.7), T); for (const j of [0, m]) rope(p, shade(c, 0.72), T.map((q) => q[j]), 0.35, 5); }
    orb(p, shade(c, 1.1), 0, 0.6, 3, 3.6, 4.4, 3.4, 18, 10); for (const x of [-1.6, 0, 1.6]) rope(p, shade(c, 0.78), [[x, 4, 5], [x * 1.2, 0.6, 6.5], [x, -2.8, 5.2]], 0.35, 5); }));
}
/** 革の肩かけかばん。ふた・留め金・縫い目・まち */
export function satchel(p, x, y, z) {
  hard(p, () => { const L = 0x7a4527, D = 0x55301c; as(p, 22, () => { bevelBox(p, D, x, y, z, 40, 30, 13); p.hard = true; bevelBox(p, L, x, y - 3, z - 7, 37, 22, 3); p.hard = true;
      const F = Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = t * 1.9; return Array.from({ length: 13 }, (_, j) => { const e = j / 12 * 2 - 1; return t < 0.42 ? [x - e * 21, y + 15.8 + 1.2 * sin(PI * t / 0.42), z + 6.5 - 15.5 * t / 0.42] : [x - e * 21, y + 15.8 - (t - 0.42) / 0.58 * (19 + 3.5 * sqrt(max(0, 1 - e * e))), z - 9 - 0.8 * sin((t - 0.42) / 0.58 * PI) - 0 * a]; }); }); both(p, shade(L, 1.12), D, F); rope(p, D, [...F.map((q) => q[0]), ...F.at(-1), ...F.map((q) => q[12]).reverse()], 0.55, 5);
      for (const s of sides) { rope(p, D, Array.from({ length: 9 }, (_, i) => [x + s * 11, y + 16.6 - i * 3.1, z - 9.9 - 0.5 * sin(i / 8 * PI)]), 1.5, 6); rope(p, 0xc9a06a, Array.from({ length: 12 }, (_, i) => [x + s * 17, y - 12 + i * 0.9, z - 9]), 0.35, 4); } rope(p, 0xc9a06a, [[x - 17, y - 12, z - 9], [x + 17, y - 12, z - 9]], 0.35, 4); });
    as(p, 9, () => { for (const s of sides) { const q = [x + s * 11, y - 7, z - 11]; rope(p, 0xf4b842, [[-2.6, -2.2], [2.6, -2.2], [2.6, 2.2], [-2.6, 2.2], [-2.6, -2.2], [2.6, -2.2]].map(([u, v]) => [q[0] + u, q[1] + v, q[2]]), 0.7, 6); rope(p, 0xc88a2a, [[q[0], q[1] + 2.2, q[2] - 0.4], [q[0], q[1] - 2.4, q[2] - 0.5]], 0.45, 5); } }); });
}
/** 体を支える機械の背当て。肩と脇を包む腕、放熱の溝 */
export function brace(p, S) {
  hard(p, () => as(p, 9, () => { const I = 0x48566a, T = 0x91a8b9; bevelBox(p, I, 0, 27, -19.5, 20, 42, 9); p.hard = true; bevelBox(p, shade(I, 0.75), 0, 27, -24, 11, 36, 3); p.hard = true; bevelBox(p, T, 0, 46.5, -20, 14, 6, 10); p.hard = true; for (const s of sides) for (let i = 0; i < 6; i++) rope(p, shade(I, 0.55), [[s * 7, 13 + i * 4.6, -24.3], [s * 9, 13 + i * 4.6, -24.2]], 0.6, 5);
    for (const s of sides) { const A = Array.from({ length: 21 }, (_, i) => { const t = i / 20, a = PI * (1 - t); return [s * (7 + 10.5 * sin(PI * min(1, t * 1.25) / 2)), 43 + 12.4 * sin(PI * t) ** 0.8 - 2 * t, lerp(-19, 14.6, t) + 0 * a]; }); rope(p, T, A, (t) => 2.9 - 0.7 * t, 12); rope(p, I, A.slice(5, 17).map((q) => [q[0], q[1] + 1.5, q[2]]), 2.2, 10); for (const i of [4, 17]) orb(p, shade(T, 1.15), ...A[i], 3.5, 3.5, 3.5, 14, 8); orb(p, I, A.at(-1)[0], A.at(-1)[1], A.at(-1)[2], 3.6, 3.6, 2.6, 16, 8);
      const W = Array.from({ length: 13 }, (_, i) => S.at(PI - s * (0.4 + 1.75 * i / 12), 10 + 3 * sin(i / 12 * PI), 1.4)); rope(p, T, W, 1.7, 9); orb(p, I, ...W.at(-1), 3, 3, 3, 14, 8); } }));
}
export const spine = (p, c) => hard(p, () => { rope(p, c, Array.from({ length: 9 }, (_, i) => [0, 11 + i * 4, -26.2]), 1.1, 8); orb(p, c, 0, 46.5, -25.6, 2, 2, 1, 14, 7); });
