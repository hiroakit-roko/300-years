// 祭りの行列の作り込み：花の山車・楽隊の羽根飾りと楽器・体に沿う帯（1000 = 1マス、+Z が前）。p は face() を持つ部品
import { rope, shade, bevelBox } from './fine.js';
import { orb } from './season.js';
import { skin } from './fauna.js';
import { tint } from './refine.js';

const { sin, cos, PI, abs, max, min, floor, sign } = Math, TAU = PI * 2, sides = [-1, 1];
const hash = (x, y = 0) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); }, lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const two = (p, c, ...q) => { p.face(c, ...q); p.face(shade(c, 0.86), ...q.reverse()); };
const hard = (p, f) => { const h = p.hard; p.hard = true; f(); p.hard = h; };
const GOLD = 0xe8b040, DEEP = 0xb07a28, LEAF = 0x3f8038, IVORY = 0xfbeed2;

/** 角の丸い長方形の、角度 a のところ。w・d は半分の幅 */
const plan = (w, d, a, e = 0.42) => { const s = sin(a), c = cos(a); return [w * sign(s) * abs(s) ** e, d * sign(c) * abs(c) ** e]; };
const ring = (w, d, y, n) => { const P = Array.from({ length: 240 }, (_, i) => plan(w, d, i / 240 * TAU)), L = P.map((q, i) => { const r = P[(i + 1) % 240]; return Math.hypot(r[0] - q[0], r[1] - q[1]); }), T = L.reduce((a, b) => a + b, 0); let k = 0, t = 0; return Array.from({ length: n }, (_, i) => { const at = i / n * T; while (t + L[k] < at) t += L[k++]; const a = P[k], b = P[(k + 1) % 240], u = (at - t) / (L[k] || 1); return [lerp(a[0], b[0], u), y, lerp(a[1], b[1], u)]; }); };
const outward = (R, i) => { const n = R.length, a = R[(i + n - 1) % n], b = R[(i + 1) % n], v = unit([b[2] - a[2], 0, a[0] - b[0]]); return v[0] * R[i][0] + v[2] * R[i][2] < 0 ? v.map((x) => -x) : v; };

/** 重なった花びらの丸い花 */
function bloom(p, c, at, n, r, s = 0) {
  n = unit(n); const u = unit(cross(n, abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(n, u);
  const P = (a, k, h) => add(add(add(at, u, cos(a) * k * r), v, sin(a) * k * r), n, h * r);
  for (const [m, k, h, t, o] of [[7, 1, 0.12, 0.84, 0], [6, 0.7, 0.42, 1.02, 0.5], [4, 0.36, 0.56, 1.16, 0.2]]) for (let i = 0; i < m; i++) {
    const a = (i + o) / m * TAU + s, w = PI / m * 1.12, C = shade(c, t * (0.95 + 0.1 * hash(i, s)));
    two(p, C, P(a, 0.05, 0.05), P(a - w, k * 0.74, h * 0.8), P(a - w * 0.42, k, h), P(a + w * 0.42, k, h), P(a + w, k * 0.74, h * 0.8));
  }
}
const leaf = (p, c, at, d, n, l) => { const w = unit(cross(d, n)), m = add(at, d, l * 0.5), t = add(add(at, d, l), n, -l * 0.18); for (const s of sides) two(p, shade(c, s > 0 ? 1 : 0.8), at, add(add(m, w, s * l * 0.27), n, l * 0.1), t); };

/** 輪に沿った花飾り */
function garland(p, C, w, d, y, r, up = 0.5) { const L = ring(w, d, y, 300), T = L.reduce((s, q, i) => s + Math.hypot(q[0] - L[(i + 1) % 300][0], q[2] - L[(i + 1) % 300][2]), 0), n = Math.round(T / (r * 1.62)); for (let i = 0; i < n; i++) { const k = floor(i / n * 300), o = outward(L, k), N = unit([o[0], up + 0.25 * sin(i * 2.3), o[2]]), at = add(L[k], [0, 2.5 * sin(i * 1.9), 0]), g = [o[2], 0, -o[0]]; bloom(p, C[floor(hash(i, w) * C.length)], at, N, r * (0.86 + 0.24 * hash(i, 7)), i); for (const s of sides) leaf(p, shade(LEAF, 0.85 + 0.4 * hash(i, s)), at, unit(add(add(g.map((v) => v * s), o, 0.5), [0, s * 0.35 - 0.5, 0])), N, r * 1.35); } }

/** ひだのある幕。下のふちは弧を描き、金のふさがつく */
function skirt(p, c, w, d, y0, y1, swags, fringe = 9) {
  const N = swags * 16, T = ring(w, d, y0, N), O = T.map((_, i) => outward(T, i)), rows = 5;
  const at = (i, v) => { i = (i + N) % N; const u = (i % 16) / 16, bow = sin(PI * u), y = lerp(y0, y1 + (1 - bow) * (y0 - y1) * 0.34, v), fold = (1.5 + 3.2 * v) * cos(i / 16 * TAU * 4); return add([T[i][0], y, T[i][2]], O[i], fold + 3 + 5 * v); };
  for (let i = 0; i < N; i++) for (let k = 0; k < rows; k++) { const f = cos((i + 0.5) / 16 * TAU * 4); two(p, shade(c, 0.86 + 0.18 * f), at(i, k / rows), at(i, (k + 1) / rows), at(i + 1, (k + 1) / rows), at(i + 1, k / rows)); }
  rope(p, GOLD, Array.from({ length: N + 1 }, (_, i) => at(i, 1)), 2.1, 5);
  for (let i = 0; i < N; i++) { const a = at(i, 1), b = add(a, [0, -fringe * (0.9 + 0.2 * hash(i)), 0]), g = [O[i][2] * 1.5, 0, -O[i][0] * 1.5]; two(p, i % 2 ? GOLD : DEEP, add(a, g, -1), add(b, g, -0.7), add(b, g, 0.7), add(a, g)); }
  for (let j = 0; j < swags; j++) { const q = at(j * 16, 0.62); orb(p, GOLD, ...add(q, O[j * 16], 3), 5, 6, 5, 9, 6); for (let e = 0; e < 5; e++) rope(p, e % 2 ? DEEP : GOLD, [add(q, [0, -4, 0]), add(add(q, [2.2 * (e - 2), -13, 0]), O[j * 16], 3), add(add(q, [2.8 * (e - 2), -23, 0]), O[j * 16], 2)], 1.3, 4); }
}
const wall = (p, c, w, d, y0, y1, n = 96) => { const A = ring(w, d, y0, n), B = ring(w, d, y1, n); for (let i = 0; i < n; i++) { const e = (i + 1) % n; p.face(typeof c === 'function' ? c(i) : c, A[i], A[e], B[e], B[i]); } };
const lid = (p, c, w, d, y, n = 96) => { const R = ring(w, d, y, n); for (let i = 0; i < n; i++) p.face(c, [0, y, 0], R[i], R[(i + 1) % n]); };
const mould = (p, c, w, d, y, r, n = 96) => { const R = ring(w, d, y, n); rope(p, c, [...R, R[0]], r, 8); };
/** 金の渦巻き。面の上の点を返す at(x, y) に描く */
const scroll = (p, at, x, y, s, k = 1) => { rope(p, GOLD, Array.from({ length: 26 }, (_, i) => { const u = i / 25, a = u * 3.4 * PI, r = k * 11 * (1 - u) + 1; return at(x + s * (k * 14 - r * cos(a) - k * 2), y + r * sin(a)); }), (u) => 1.9 * (1 - 0.5 * u), 6); };

/** 花の山車の車体（段は 119 / 161 / 191 の高さ） */
export function floatBody(p, c, petals) { hard(p, () => {
  const wood = (i) => shade(0x7c4a2c, 0.86 + 0.3 * hash(i));
  wall(p, 0x2a2030, 94, 172, 50, 78); lid(p, 0x2a2030, 94, 172, 78);
  skirt(p, c, 106, 196, 113, 62, 14);
  wall(p, IVORY, 109, 200, 104, 117); mould(p, GOLD, 110, 201, 117, 3.4); mould(p, DEEP, 110, 201, 105, 2.4);
  lid(p, 0x4d7a3c, 109, 200, 119); garland(p, petals, 108, 199, 119, 11.5);
  /* 花のじゅうたん */
  for (let i = 0; i < 190; i++) { const t = i * 2.39996, q = 0.79 + 0.17 * hash(i, 3), [x, z] = plan(109 * q, 200 * q, t); bloom(p, petals[floor(hash(i, 5) * petals.length)], [x, 120, z], [0.2 * sin(i), 1, 0.2 * cos(i * 1.7)], 7.4 + 3 * hash(i, 1), i); if (i % 2) leaf(p, LEAF, [x, 120.5, z], [sin(i), 0, cos(i)], [0, 1, 0], 11); }
  /* 中の段：ひだの幕と、渦巻きの額 */
  wall(p, IVORY, 84, 149, 119, 160); mould(p, GOLD, 86, 151, 159, 3); mould(p, GOLD, 85, 150, 122, 2.4); lid(p, shade(c, 0.8), 84, 149, 161);
  for (const s of sides) { const A = (x, y) => [s * 85.5, y, x]; for (let i = -1; i <= 1; i++) { const z = i * 78; p.face(c, ...(s > 0 ? [[85.2, 128, z + 32], [85.2, 128, z - 32], [85.2, 153, z - 32], [85.2, 153, z + 32]] : [[-85.2, 128, z - 32], [-85.2, 128, z + 32], [-85.2, 153, z + 32], [-85.2, 153, z - 32]])); rope(p, GOLD, [A(z - 32, 128), A(z + 32, 128), A(z + 32, 153), A(z - 32, 153), A(z - 32, 128)], 1.4, 5); for (const e of sides) scroll(p, A, z + e * 4, 140.5, e, 0.86); orb(p, GOLD, s * 86, 140.5, z, 3, 4, 4, 9, 6); } }
  /* 前と後ろの面にも、丸みに沿わせた額と渦巻き */
  { const Z = (x) => 149 * (1 - (abs(x) / 84) ** 4.762) ** 0.21 + 1.4;
    for (const s of sides) { const A = (x, y) => [x, y, s * (Z(x) + 0.5)]; for (let i = -1; i <= 1; i++) { const x = i * 45, L = (y) => Array.from({ length: 9 }, (_, j) => A(x - 19 + j * 4.75, y)), lo = L(128), hi = L(153); for (let j = 0; j < 8; j++) p.face(c, ...(s > 0 ? [lo[j], lo[j + 1], hi[j + 1], hi[j]] : [lo[j + 1], lo[j], hi[j], hi[j + 1]])); rope(p, GOLD, [...lo, ...hi.reverse(), lo[0]], 1.4, 5); for (const e of sides) scroll(p, A, x + e * 2, 140.5, e, 0.56); orb(p, GOLD, x, 140.5, s * (Z(x) + 1), 2.6, 3.4, 2.6, 9, 6); } } }
  garland(p, [petals[0], c, petals[1]], 83, 148, 162, 9.5);
  /* 上の段 */
  wall(p, shade(c, 1.08), 58, 70, 161, 189); for (let i = 0; i < 28; i++) { const R = ring(59, 71, 0, 28)[i]; rope(p, i % 2 ? GOLD : DEEP, [[R[0], 163, R[2]], [R[0], 187, R[2]]], 1.5, 5); }
  mould(p, GOLD, 61, 73, 189, 3); wall(p, IVORY, 61, 73, 186, 191); lid(p, 0xb23a48, 61, 73, 191); mould(p, GOLD, 48, 60, 191.3, 1);
  garland(p, petals, 60, 72, 190, 8);
  /* 花のアーチと、ねじり模様の柱 */
  for (const s of sides) { rope(p, (i) => wood(i), [[s * 82, 119, -131], [s * 82, 220, -131], [s * 82, 318, -131]], 4.6, 12); for (const o of [0, PI]) rope(p, o ? c : IVORY, Array.from({ length: 70 }, (_, i) => { const a = i / 69 * TAU * 6 + o; return [s * 82 + 4.9 * cos(a), 164 + i * 1.9, -131 + 4.9 * sin(a)]; }), 1.7, 5); for (const [y, r] of [[163, 9], [298, 7]]) orb(p, GOLD, s * 82, y, -131, r, r * 0.6, r, 14, 8); orb(p, GOLD, s * 82, 322, -131, 7.5, 8.5, 7.5, 16, 10); rope(p, GOLD, [[s * 82, 328, -131], [s * 82, 342, -131]], (u) => 3 * (1 - u) + 0.3, 8); }
  const arch = (u) => { const a = PI * u; return [82 * cos(a), 250 + 56 * sin(a), -131]; };
  rope(p, LEAF, Array.from({ length: 33 }, (_, i) => arch(i / 32)), 4.5, 8);
  for (let i = 0; i < 46; i++) { const u = (i + 0.5) / 46, q = arch(u), a = i * 2.4, n = unit([sin(a) * 0.8, 0.3 + 0.5 * cos(a), i % 3 ? 0.9 : -0.9]); bloom(p, petals[floor(hash(i, 9) * petals.length)], add(q, n, 5), n, 9 + 3.5 * hash(i, 2), i); leaf(p, shade(LEAF, 0.8 + 0.4 * hash(i)), q, unit([cos(a), sin(a), 0.4 * sin(i)]), n, 17); }
  /* 前の飾り：金の光と大輪の花 */
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, l = i % 2 ? 40 : 31, w = 0.1, f = (k, t, z) => [sin(a + t) * k, 100 + cos(a + t) * k, z]; for (const s of sides) two(p, shade(i % 2 ? GOLD : 0xf6cf6a, s > 0 ? 1 : 0.78), f(13, 0, 222), f(17, s * w, 218), f(l, 0, 217)); }
  bloom(p, petals[1], [0, 100, 215], [0, 0.1, 1], 21, 0.3); bloom(p, IVORY, [0, 100, 221], [0, 0.1, 1], 9, 1);
  for (const s of sides) for (const [x, k] of [[50, 1.4], [76, 0.8]]) scroll(p, (a, b) => [a, b, 206 - abs(a) * 0.06], s * x, 104, s, k);
}); tint(p, [[17, IVORY]]); }

/** 風になびく二つに割れた旗。根元は (0,0,0)、後ろ（-Z）へ */
export function pennant(p, c, trim, s = 1, L = 108, H = 60) { hard(p, () => { const n = 20, m = 6, at = (u, v) => { const cut = abs(v - 0.5) * 2, l = L * (0.74 + 0.26 * cut); return [s * (3 + 11 * u) * sin(u * 7.5 + v * 0.7), 4 - H * v * (1 - 0.2 * u) - 9 * u * u, -u * l]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = j === 0 || j === m - 1 ? trim : i > 5 && i < 9 ? IVORY : c, w = 0.92 + 0.12 * cos(i / n * 7.5); two(p, shade(k, w), at(i / n, j / m), at(i / n, (j + 1) / m), at((i + 1) / n, (j + 1) / m), at((i + 1) / n, j / m)); } for (const v of [0, 1]) rope(p, GOLD, Array.from({ length: n + 1 }, (_, i) => at(i / n, v)), 1.1, 4); for (let i = 0; i < 9; i++) { const q = at(1, i / 8); rope(p, GOLD, [q, add(q, [0, -2, -8])], 0.9, 4); } }); }

/** 軍帽の羽根飾り・組みひも・徽章 */
export function shako(p, trim) { hard(p, () => {
  const stem = (u) => [0, 40 + 40 * u, 11 - 30 * u ** 2.2]; rope(p, shade(trim, 0.7), Array.from({ length: 9 }, (_, i) => stem(i / 8)), (u) => 1.6 * (1 - 0.7 * u), 6);
  for (let i = 0; i < 26; i++) for (let j = 0; j < 7; j++) { const u = 0.1 + 0.9 * (i + hash(i, j) * 0.6) / 26, a = j / 7 * TAU + i * 0.7, q = stem(min(1, u)), l = (9 + 5 * sin(u * PI)) * (0.85 + 0.3 * hash(j, i)), d = unit([sin(a), 0.85 + 0.3 * u, cos(a) - 0.5 * u]), w = unit(cross(d, [sin(a + 1), 0.2, cos(a + 1)])), m = add(q, d, l * 0.6), t = add(add(q, d, l), [0, -3, -2]), C = shade(trim, 0.78 + 0.3 * hash(i, j) + 0.1 * u); two(p, C, add(q, w, 0.5), add(m, w, 1.9), t, add(m, w, -1.9)); }
  orb(p, GOLD, 0, 40, 13, 4.2, 4.2, 4.2, 12, 8);
  for (const [y, w] of [[25, 17.8], [27.6, 18.2]]) rope(p, IVORY, Array.from({ length: 25 }, (_, i) => { const a = -PI / 2 + i / 24 * PI, q = 1 + 0.02; return [w * q * sin(a), y + 9 * abs(sin(a)) ** 1.5, w * 1.09 * q * cos(a)]; }), 0.95, 6);
  for (const s of sides) { orb(p, GOLD, s * 18.8, 35, 0, 2.6, 2.6, 2.6, 10, 6); for (let i = 0; i < 4; i++) rope(p, IVORY, [[s * 19.4, 33.5, 0], [s * (20.5 + 0.4 * i), 27, 1.6 * (i - 1.5)], [s * 20.5, 22, 2 * (i - 1.5)]], 0.8, 4); }
  rope(p, 0x15171d, Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + i / 16 * PI; return [16.6 * sin(a), 13.5 - 23 * cos(a) ** 0.7, 4 + 9 * cos(a)]; }), 0.8, 5);
}); }

/** ラッパの管の輪・指かけ・吹き口・つば */
export function hornwork(p) { hard(p, () => { const B = 0xe2a838, D = 0xb27c26; const L = Array.from({ length: 61 }, (_, i) => { const a = i / 60 * TAU; return [0, -8 + 8.5 * cos(a), 34 + 23 * sin(a) ** 1]; }); rope(p, B, L, 2.6, 9); rope(p, B, Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return [4.5, -6 + 6.5 * cos(a), 32 + 16 * sin(a)]; }), 2, 8);
  for (const [z, r, w] of [[2, 5.2, 1.4], [48, 6.3, 1.2], [70, 9.4, 1.1]]) rope(p, D, Array.from({ length: 25 }, (_, i) => [r * cos(i / 24 * TAU), r * sin(i / 24 * TAU), z]), w, 6); rope(p, B, Array.from({ length: 49 }, (_, i) => [27 * cos(i / 48 * TAU), 27 * sin(i / 48 * TAU), 107.5]), 1.7, 7);
  for (let j = 0; j < 3; j++) { orb(p, IVORY, 0, 11.6, 26 + j * 8, 3.3, 1.5, 3.3, 12, 6); for (const y of [-10, 6.5]) rope(p, D, Array.from({ length: 17 }, (_, i) => [4.4 * cos(i / 16 * TAU), y, 26 + j * 8 + 4.4 * sin(i / 16 * TAU)]), 0.8, 5); }
  rope(p, D, Array.from({ length: 15 }, (_, i) => [0, -16.5 - 5 * sin(i / 14 * PI), 40 + 9 * i / 14]), 1, 5); }); }

/** 太鼓の締めひも（V字）と金具。axis: 'y' は立てた小太鼓、'z' は横向きの大太鼓 */
export function lacing(p, axis, r, a0, a1, n, c, lug = GOLD) { hard(p, () => { const at = (a, k, e = 0) => axis === 'y' ? [(r + e) * sin(a), k, 53 + (r + e) * cos(a)] : [(r + e) * sin(a), 3 + (r + e) * cos(a), k]; const P = []; for (let i = 0; i <= n * 2; i++) P.push(at(i / (n * 2) * TAU, i % 2 ? a1 : a0, 1.4)); for (let i = 0; i < n * 2; i++) rope(p, c, [P[i], at((i + 0.5) / (n * 2) * TAU, (a0 + a1) / 2, 1.8), P[i + 1]], 0.9, 5); for (let i = 0; i < n; i++) { orb(p, 0x5a3524, ...at((i * 2 + 1) / (n * 2) * TAU, a1 + (a0 - a1) * 0.24, 2.2), 2.4, 2.4, 2.4, 8, 5); orb(p, lug, ...at(i / n * TAU, a0, 1.6), 1.9, 1.9, 1.9, 8, 5); } for (const k of [a0, a1]) rope(p, lug, Array.from({ length: 41 }, (_, i) => at(i / 40 * TAU, k, 1)), 1.5, 6); }); }

/** 胴の一部だけを面として取り出す */
export const torso = (p, [a, b]) => skin({ positions: p.positions.slice(a, b), colors: p.colors.slice(a, b) });
/** 体の表面に貼りつく帯。path は [x, y] の列、back なら背中側 */
export function sash(p, S, c, path, w, { back = false, lift = 0.7, edge = null, n = 14 } = {}) { hard(p, () => { const f = back ? -1 : 1, hit = (x, y) => { const h = S.cast([x, y, f * 80], [0, 0, -f]); return h && [x, y, h.p[2] + f * lift]; }, L = []; for (let i = 0; i <= n; i++) { const t = i / n * (path.length - 1), k = min(path.length - 2, floor(t)), u = t - k, a = path[k], b = path[k + 1], d = unit([b[0] - a[0], b[1] - a[1], 0]), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u); L.push([-1, -0.72, 0, 0.72, 1].map((e) => hit(x - d[1] * e * w, y + d[0] * e * w))); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = [L[i][j], L[i + 1][j], L[i + 1][j + 1], L[i][j + 1]]; if (q.some((v) => !v)) continue; const C = edge && (j === 0 || j === 3) ? edge : c; p.face(C, ...q); p.face(C, ...q.slice().reverse()); } }); }
