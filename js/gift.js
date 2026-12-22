// 節目の年に長老が置いていく品の、細かい版。1000 = 1マス。Part.face(色, a,b,c,d) に面を足す
import { rope, shade, bevelBox } from './fine.js';
import { orb } from './season.js';
const { sin, cos, PI, min, max, abs, sqrt, floor } = Math, TAU = PI * 2, sides = [-1, 1];
const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); }, lerp = (a, b, t) => a + (b - a) * t;
const ink = 0x191d29, oak = 0x613627, honey = 0xd69a55, brass = 0xffcf63, bronze = 0xbb7639, iron = 0x435065, white = 0xfff5dd, gold = 0xf4b842;
/** ろくろ形。S=[[高さ, 半径, 色]…]。m で半径を角度ごとに変える */
export function lathe(p, x, z, S, n = 44, m = null, sq = 1) { const at = (k, i) => { const a = i / n * TAU, r = S[k][1] * (m ? m(a, k) : 1); return [x + r * sin(a), S[k][0], z + r * sq * cos(a)]; }; for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) p.face(S[k][2], at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)); }
/** 粗い断面を、なめらかな曲線に割り直す */
const smooth = (S, q = 5) => { const o = [], g = (i) => S[max(0, min(S.length - 1, i))]; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < q; j++) { const t = j / q, f = (e) => { const [a, b, c, d] = [g(i - 1)[e], g(i)[e], g(i + 1)[e], g(i + 2)[e]]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }; o.push([f(0), max(0, f(1)), g(i)[2]]); } o.push(S.at(-1)); return o; };
const loop = (p, c, x, y, z, r, w, ax = 'y', n = 40, k = 7) => rope(p, c, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU, u = r * cos(a), v = r * sin(a); return ax === 'y' ? [x + v, y, z + u] : ax === 'z' ? [x + v, y + u, z] : [x, y + v, z + u]; }), w, k);

/** 台座 */
export function plinth(p, era) {
  const h = p.hard; p.hard = true;
  if (era < 2) { const c = 0xc8b599, m = (a, k) => 1 + (k < 5 ? 0.03 * sin(a * 5 + 1) + 0.02 * sin(a * 11) : 0); lathe(p, 0, 0, [[0, 90, shade(c, 0.6)], [4, 98, shade(c, 0.7)], [11, 98, shade(c, 0.86)], [15, 94, c], [17, 86, shade(c, 1.04)], [16, 60, shade(c, 1.02)], [16, 30, c], [16, 0.1, c]], 48, m, 0.9); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; rope(p, shade(c, 0.6), [[97 * sin(a), 5, 87 * cos(a)], [97 * sin(a + 0.09), 11, 87 * cos(a + 0.09)]], 0.9, 4); } }
  else { const c = era < 6 ? 0x954437 : 0x427685, e = era < 6 ? oak : iron, t = era < 6 ? brass : 0xcfe3ea; lathe(p, 0, 0, [[0, 97, e], [3, 99, shade(e, 1.25)], [6, 95, e], [8, 95, shade(e, 1.1)], [11, 98, shade(e, 1.3)], [13, 95, t], [14.4, 91, t], [14.4, 88, c], [16.4, 85, c], [16.6, 58, c], [16.4, 56, t], [16.7, 53.5, t], [16.4, 52, shade(c, 0.86)], [16.2, 0.1, shade(c, 0.86)]], 60, null, 0.9); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; orb(p, t, 96 * sin(a), 7, 86.5 * cos(a), 2.1, 2.1, 2.1, 7, 5); } }
  p.hard = h;
}

function owl(p) {
  const c = 0x9c8468, R = (y) => { const v = (y - 62) / 50; return 38 * sqrt(max(0.02, 1 - v * v * 0.93)); };
  orb(p, (i, k) => shade(c, 0.7 + 0.1 * hash(i, k)), 0, 62, -6, 37, 48, 33, 30, 18);
  /* 胸から腹へ重なる羽 */
  for (let k = 0; k < 9; k++) { const y = 98 - k * 9, n = 17; for (let i = 0; i < n; i++) { const a = (i + (k % 2) / 2 - n / 2 + 0.5) / n * TAU * 0.98, r = R(y), f = abs(a) < 1.05; orb(p, shade(f ? 0xdac7a4 : c, 0.82 + 0.26 * hash(i, k)), sin(a) * r * 1.0, y - 4, -6 + cos(a) * r * 0.9, 5.4, 7.6, 3.4, 8, 6); if (f) rope(p, shade(c, 0.55), [[sin(a) * (r + 3.2), y, -6 + cos(a) * (r * 0.9 + 3.2)], [sin(a) * (r + 3.5), y - 8, -6 + cos(a) * (r * 0.9 + 3.5)]], 0.75, 4); } }
  /* 顔盤・目・くちばし */
  orb(p, (i, k) => shade(c, 0.92 + 0.12 * hash(i, k)), 0, 105, -4, 34, 25, 29, 30, 16);
  for (const s of sides) { for (let r = 0; r < 26; r++) { const a = r / 26 * TAU, q = (d, z) => [s * 14.5 + d * sin(a), 106 + d * cos(a), z]; rope(p, shade(r % 2 ? 0xe9d8b6 : 0xcdb68e, 0.95 + 0.08 * hash(r)), [q(7.5, 27.5), q(12, 27), q(16.4, 22.5 - 2 * abs(sin(a)))], (t) => 1.5 - 0.5 * t, 5); } orb(p, ink, s * 14.5, 106, 24.5, 8.6, 8.6, 5, 20, 10); loop(p, 0xf2b63a, s * 14.5, 106, 28, 6.3, 1.3, 'z', 24); orb(p, 0xffffff, s * 14.5 + 2.6, 109, 29, 1.7, 1.7, 1.2, 8, 6);
    /* 耳の羽 */
    for (let i = 0; i < 7; i++) rope(p, shade(c, 0.75 + 0.06 * i), [[s * (17 + i * 1.8), 120, -6 + i], [s * (23 + i * 1.7), 134, -6], [s * (28 + i), 147 - i * 3.4, -9]], (t) => 3.2 * (1 - t) + 0.3, 6);
    /* 翼：三段の風切り羽 */
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const y = 86 - r * 12, z = 13 - i * 7.5, x = s * (36 + 2.5 * sin(i / 5 * PI) - r * 0.4); rope(p, shade(r === 0 ? 0xb39a78 : r === 1 ? 0x86694c : 0x5f4936, 0.85 + 0.25 * hash(i, r)), [[x, y, z], [x + s * 2.4, y - 13, z - 3], [x - s * 3, y - 29 - r * 3, z - 9]], (t) => 4.6 * sin(PI * (0.25 + 0.72 * t)) + 0.2, 6); }
    for (let i = -1; i <= 1; i++) rope(p, 0xd59a35, [[s * 13 + i * 4.5, 20, 16], [s * 13 + i * 5.5, 20.5, 25], [s * 13 + i * 6, 16.5, 30]], (t) => 3 * (1 - 0.6 * t), 6); }
  rope(p, 0xd59a35, [[0, 104, 26], [0, 99, 34], [0, 89, 35]], (t) => 5 * (1 - t) + 0.4, 9); for (const s of sides) rope(p, shade(c, 1.2), [[0, 108, 26], [s * 9, 118, 24], [s * 21, 124, 16]], (t) => 2.6 * (1 - 0.6 * t), 6);
  for (let i = -2; i <= 2; i++) rope(p, shade(0x5f4936, 0.9 + 0.1 * (i % 2)), [[i * 4, 46, -36], [i * 6, 28, -43], [i * 7, 18, -46]], 4, 6);
}
function necklace(p) {
  orb(p, (i, k) => shade(0x5d5468, 0.85 + 0.2 * hash(i >> 2, k >> 1)), 0, 36, -10, 73, 23, 60, 40, 16, (a, v) => 0.97 + 0.03 * sin(a * 3 + v * 2));
  for (let k = 0; k < 3; k++) rope(p, 0x8f879b, Array.from({ length: 15 }, (_, i) => { const x = -52 + i * 7.4, z = -34 + k * 17 + 5 * sin(i * 0.8 + k); return [x, 36 + 23.6 * sqrt(max(0, 1 - (x / 73) ** 2 - ((z + 10) / 60) ** 2)), z]; }), 0.8, 4);
  const P = Array.from({ length: 32 }, (_, i) => { const a = i / 32 * TAU, x = 48 * sin(a), z = -14 + 37 * cos(a); return [x, 35 + 23 * sqrt(max(0, 1 - (x / 73) ** 2 - ((z + 10) / 60) ** 2)), z]; });
  rope(p, oak, [...P, P[0]], 1.1, 5); P.forEach((q, i) => { if (abs(i) < 2 || i > 30) return; const big = i % 4 === 0, r = big ? 7 : i % 2 ? 4 : 5; orb(p, big ? 0x2fbfae : i % 2 ? 0xc8583c : 0xf3e7cb, q[0], q[1] + r * 0.7, q[2], r, r, r, 14, 9); if (big) { rope(p, 0x187b73, [[q[0] - 4, q[1] + r * 1.4, q[2]], [q[0], q[1] + r * 1.75, q[2] + 1], [q[0] + 4, q[1] + r * 1.3, q[2] - 2]], 0.6, 4); } });
  /* 帆立貝：放射の畝と成長線 */
  const H = [0, 60, 24], N = 44, M = 12, S = (i, k) => { const a = PI * (0.06 + 0.88 * i / N) - PI / 2, t = k / M, rb = 1 + 0.03 * cos(i / N * 11 * TAU), r = 38 * t * rb; return [sin(a) * r, 62 + 12 * sin(PI * min(1, t * 0.62 + 0.05)) + 1.6 * cos(i / N * 11 * TAU) * t, H[2] - cos(a) * r]; };
  for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) { const c = shade(k % 4 === 3 ? 0xe59a6c : 0xf9d9b8, 0.92 + 0.12 * cos(i / N * 11 * TAU)); p.face(c, S(i, k), S(i, k + 1), S(i + 1, k + 1), S(i + 1, k)); p.face(shade(c, 0.8), S(i + 1, k), S(i + 1, k + 1), S(i, k + 1), S(i, k)); } orb(p, 0xf3c9a0, 0, 64, 25, 11, 4, 5, 14, 7);
}
function lamp(p) {
  const S = smooth([[15, 27, 0x7a3a26], [19, 30, 0x8f4529], [24, 28, 0xb95530], [38, 50, 0xd56838], [51, 58, 0xe08048], [59, 56, 0xffaa60], [63, 50, 0xffc487], [62, 44, bronze], [55, 40, 0x632f2b], [49, 34, 0x3b2a18]], 4); lathe(p, -10, -9, S, 48, null, 0.84); lathe(p, -10, -9, [[53, 41, 0x4a3414], [53.4, 20, 0x6a4c1a], [53.4, 0.1, 0x7a5a20]], 40, null, 0.84);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; rope(p, 0xffdca0, [[-10 + 57 * sin(a), 43, -9 + 48 * cos(a)], [-10 + 59.4 * sin(a + 0.12), 48, -9 + 49.8 * cos(a + 0.12)], [-10 + 57 * sin(a + 0.24), 43, -9 + 48 * cos(a + 0.24)]], 1.1, 5); }
  rope(p, 0xd56838, [[26, 45, -9], [38, 55, -9], [49, 63, -9]], (t) => 16 - 5 * t, 18); loop(p, 0xffaa60, 48.5, 63, -9, 9.4, 2.4, 'y', 24); rope(p, ink, [[24, 54, -9], [38, 62, -9], [45, 72, -9]], 3.4, 8);
  rope(p, 0xc9612f, Array.from({ length: 15 }, (_, i) => { const a = -0.5 + i / 14 * 4.1; return [-72 - 18 * sin(a), 53 + 17 * cos(a), -9]; }), 5.2, 10); orb(p, 0xffaa60, -88, 66, -9, 7, 4, 8, 12, 7);
}
function bell(p) {
  const z = -8, S = smooth([[17, 57, 0xb87a24], [21, 58.5, brass], [27, 56, 0xd18b36], [40, 45, 0xcb8535], [60, 38, 0xc98434], [78, 34, 0xd18b36], [88, 32, 0xd89440], [96, 24, bronze], [100, 10, bronze], [101, 0.1, bronze]], 4); lathe(p, 0, z, S, 56); lathe(p, 0, z, [[17, 0.1, 0x3b2413], [17, 57, 0x6b4318]], 56);
  for (const [y, r, w] of [[31, 53.6, 1.6], [35, 50.2, 1.1], [73, 36, 1.3], [78, 35, 1.9], [83, 34, 1.1]]) loop(p, brass, 0, y, z, r, w, 'y', 56);
  const on = (a, y, o = 1) => { const r = y < 60 ? lerp(45, 38, (y - 40) / 20) : lerp(38, 34.6, (y - 60) / 18); return [(r + o) * sin(a), y, z + (r + o) * cos(a)]; };
  rope(p, brass, Array.from({ length: 121 }, (_, i) => on(i / 120 * TAU, 56 + 6 * sin(i / 120 * TAU * 8))), 1.2, 5); for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, s = i % 2 ? 1 : -1; orb(p, 0xf0bf58, ...on(a, 56 + s * 1.5, 1), 2.8, 4.6, 1.8, 9, 6); orb(p, brass, ...on(a + 0.14, 56 - s * 6, 0.6), 1.7, 1.7, 1.7, 7, 5); }
  orb(p, 0x1b8f84, ...on(0, 47, 0.5), 7, 9, 3.4, 18, 10); rope(p, brass, Array.from({ length: 25 }, (_, i) => on(8.6 * sin(i / 24 * TAU) / 43, 47 + 10.4 * cos(i / 24 * TAU), 1.6)), 1.3, 6);
  lathe(p, 0, z, smooth([[99, 13, bronze], [103, 11, brass], [106, 8, bronze]], 3), 24); rope(p, brass, Array.from({ length: 19 }, (_, i) => { const a = i / 18 * PI; return [-17 * cos(a), 104 + 20 * sin(a), z]; }), (t) => 4.4 + 1.2 * sin(PI * t), 12); orb(p, bronze, 0, 125, z, 7, 5, 7, 14, 8);
}
function lantern(p) {
  const z = -8, box = (c, ...v) => bevelBox(p, c, ...v), dk = 0x2f3a4b;
  box(dk, 0, 21, z, 100, 10, 100); box(iron, 0, 28, z, 92, 5, 92); box(brass, 0, 31.5, z, 86, 2.4, 86);
  for (const i of sides) for (const k of sides) { rope(p, dk, [[i * 39, 31, z + k * 39], [i * 39, 101, z + k * 39]], 4.4, 12); for (const y of [36, 66, 97]) loop(p, brass, i * 39, y, z + k * 39, 4.8, 1.2, 'y', 16); orb(p, dk, i * 45, 15.5, z + k * 45, 5, 4, 5, 10, 6); }
  for (let f = 0; f < 4; f++) { const T = (u, y, w) => { const [a, b] = [[u, w], [w, -u], [-u, -w], [-w, u]][f]; return [a, y, z + b]; }, L = (c, r, ...q) => rope(p, c, q.map((e) => T(...e)), r, 6); L(iron, 1.7, [-39, 40, 39], [39, 40, 39]); L(iron, 1.7, [-39, 94, 39], [39, 94, 39]); for (const s of sides) { L(iron, 1.3, [s * 20, 40, 39], [s * 20, 94, 39]); L(iron, 1.1, [s * 39, 67, 39], [s * 20, 67, 39]); rope(p, brass, Array.from({ length: 16 }, (_, i) => { const t = i / 15 * 4.6, r = 7 * (1 - 0.13 * i / 2); return T(s * (29.5 + r * cos(t)), 82 + r * sin(t), 39); }), 0.9, 5); } }
  /* 反りのある屋根と、瓦の筋 */
  const E = (u, v, t) => { const r = lerp(61, 13, t), e = max(abs(u), abs(v)), k = min(abs(u), abs(v)) / (e || 1); return [u * r, 104 + 36 * t ** 1.35 + 9 * k * (1 - t) ** 3, z + v * r]; }, F = (f, u, t) => { const [a, b] = [[u, 1], [1, -u], [-u, -1], [-1, u]][f]; return E(a, b, t); };
  for (let f = 0; f < 4; f++) { for (let i = 0; i < 12; i++) for (let k = 0; k < 6; k++) { const u = (j) => -1 + j / 6; p.face(shade(0x9c3a2e, 0.9 + 0.12 * (i % 2)), F(f, u(i), k / 6), F(f, u(i + 1), k / 6), F(f, u(i + 1), (k + 1) / 6), F(f, u(i), (k + 1) / 6)); } for (let i = 0; i < 12; i++) p.face(0x4b2019, F(f, -1 + (i + 1) / 6, 0), F(f, -1 + i / 6, 0), [0, 103, z]); for (let i = 0; i <= 12; i++) rope(p, i % 12 ? 0x7a2a22 : brass, Array.from({ length: 6 }, (_, k) => F(f, -1 + i / 6, k / 5)), i % 12 ? 1.1 : 2.3, 6); rope(p, brass, Array.from({ length: 13 }, (_, i) => F(f, -1 + i / 6, 0)), 2, 7); const q = F(f, 1, 0); orb(p, brass, q[0], q[1] - 7, q[2], 3, 4, 3, 10, 7); }
  lathe(p, 0, z, smooth([[139, 15, bronze], [144, 16, brass], [148, 9, bronze], [153, 10, brass], [157, 4, brass], [158, 0.1, brass]], 3), 28); loop(p, brass, 0, 166, z, 9, 1.9, 'z', 28);
}
function hourglass(p, glass) {
  const z = -9; for (const y of [16, 124]) lathe(p, 0, z, [[y, 48, 0x4a2a1c], [y, 54, oak], [y + 3, 56, 0x7a4630], [y + 5, 53, brass], [y + 7, 53, brass], [y + 9, 56, 0x7a4630], [y + 13, 54, 0x8f5638], [y + 14, 46, 0x8f5638], [y + 14, 20, brass], [y + 14.4, 18, 0x9c6242], [y + 14.4, 0.1, 0x9c6242]], 48);
  for (let k = 0; k < 4; k++) { const a = (k + 0.5) * PI / 2, x = 44 * sin(a), w = z + 44 * cos(a); lathe(p, x, w, smooth([[30, 5, bronze], [34, 5.6, brass], [38, 3, bronze], [52, 5, 0xa8622f], [66, 3.2, bronze], [73, 3, brass], [77, 6, brass], [81, 3, brass], [88, 3.2, bronze], [102, 5, 0xa8622f], [116, 3, bronze], [120, 5.6, brass], [124, 5, bronze]], 3), 16); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; for (const y of [22, 130]) orb(p, white, 54 * sin(a), y, z + 54 * cos(a), 1.5, 1.5, 1.5, 6, 5); }
  lathe(p, 0, z, [[31, 0.1, gold], [31, 32, 0xd99a30], [40, 32.5, gold], [44, 27, 0xffce5c], [52, 12, 0xffd873], [56, 0.1, 0xffe08a]], 40, (a, k) => 1 + 0.012 * sin(a * 9 + k)); rope(p, 0xffd873, [[0, 54, z], [0, 82, z]], 0.9, 6); lathe(p, 0, z, smooth([[79, 2.6, 0xd99a30], [86, 8, gold], [96, 20, gold], [103, 27, gold], [101, 15, 0xffce5c], [97, 0.1, 0xffce5c]], 3), 40); loop(p, brass, 0, 77.5, z, 6, 2, 'y', 24);
  lathe(glass, 0, z, smooth([[31, 33, 0xdff4ff], [38, 36, 0xdff4ff], [50, 33, 0xdff4ff], [64, 17, 0xdff4ff], [77, 4, 0xffffff], [90, 17, 0xdff4ff], [104, 33, 0xdff4ff], [116, 36, 0xdff4ff], [124, 33, 0xdff4ff]], 5), 48);
}
/** 時計と写真は、台に立てかける前の座標（面は +Z 向き） */
export function pocketWatch(p, glass) {
  const ring = (S, c) => { for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < 64; i++) { const q = (m, j) => [S[m][1] * sin(-j / 64 * TAU), S[m][1] * cos(-j / 64 * TAU), S[m][0]]; p.face(S[k][2] ?? c, q(k, i), q(k, i + 1), q(k + 1, i + 1), q(k + 1, i)); } };
  ring([[-13, 0.1, bronze], [-13, 40, bronze], [-10, 52, 0xd9a03e], [-3, 57, brass], [3, 57, brass], [8, 55, 0xe3ad48], [11, 53, brass], [12, 49, brass], [9, 47, 0x9a6b22], [9, 46, white], [9, 0.1, white]]);
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; rope(p, shade(brass, 0.82), [[57 * sin(a), 57 * cos(a), -3], [57.4 * sin(a), 57.4 * cos(a), 3]], 0.9, 4); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, h = i % 5 === 0; rope(p, ink, [[(h ? 40 : 42) * sin(a), (h ? 40 : 42) * cos(a), 9.4], [44 * sin(a), 44 * cos(a), 9.4]], h ? 0.8 : 0.35, 4); }
  /* 文字盤のローマ数字 */
  const G = { I: [[0, -3, 0, 3]], V: [[-1.6, 3, 0, -3], [1.6, 3, 0, -3]], X: [[-1.7, 3, 1.7, -3], [1.7, 3, -1.7, -3]] }, W = { I: 1.9, V: 3.9, X: 4.1 }; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { const a = i / 12 * TAU, w = [...s].reduce((t, c) => t + W[c], 0); let u = -w / 2; for (const c of s) { u += W[c] / 2; for (const [x0, y0, x1, y1] of G[c]) { const q = (x, y) => { const X = x + u, Y = y * 1.15 + 34.5; return [X * cos(a) + Y * sin(a), Y * cos(a) - X * sin(a), 9.5]; }; rope(p, ink, [q(x0, y0), q(x1, y1)], 0.55, 4); } u += W[c] / 2; } });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; rope(p, iron, [[7 * sin(a), -17 + 7 * cos(a), 9.4], [8.4 * sin(a), -17 + 8.4 * cos(a), 9.4]], 0.4, 4); } loop(p, bronze, 0, -17, 9.4, 9.6, 0.5, 'z', 32, 4); rope(p, 0x902f48, [[0, -17, 10], [4.6, -12, 10]], 0.5, 4);
  const hand = (a, l, w, h) => { const q = (r, u) => [r * sin(a) + u * cos(a), r * cos(a) - u * sin(a), h]; const A = [q(-6, 0), q(l * 0.62, -w), q(l, 0)], B = [q(-6, 0), q(l, 0), q(l * 0.62, w)]; p.face(0x23355c, ...A); p.face(0x23355c, ...A.slice().reverse()); p.face(0x3b5690, ...B); p.face(0x3b5690, ...B.slice().reverse()); }; hand(-1.02, 24, 2.4, 11); hand(1.0, 37, 1.8, 11.8); orb(p, brass, 0, 0, 11.6, 2.6, 2.6, 1.8, 12, 7);
  rope(p, bronze, [[0, 55, -1], [0, 63, -1]], 5, 14); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; rope(p, brass, [[7.4 * sin(a), 62, -1 + 7.4 * cos(a)], [7.4 * sin(a), 70, -1 + 7.4 * cos(a)]], 1.2, 5); } orb(p, brass, 0, 66, -1, 7.2, 5.4, 7.2, 18, 9); loop(p, bronze, 0, 74, -1, 13, 1.9, 'z', 32);
  for (let i = 0; i < 15; i++) { const t = i / 14, x = 13 + 48 * t, y = 72 - 118 * t * t * 0.9 - 12 * t, a = i % 2; rope(p, brass, Array.from({ length: 13 }, (_, j) => { const e = j / 12 * TAU, u = 4.6 * cos(e), v = 2.6 * sin(e); return [x + u * 0.5 + (a ? v * 0.8 : 0), y - u * 0.9, 2 - 3 * t + (a ? 0 : v)]; }), 0.9, 5); }
  const S = [[12, 47.6], [15.5, 38], [17.6, 24], [18.4, 10], [18.6, 0.1]]; for (let k = 0; k < 4; k++) for (let i = 0; i < 48; i++) { const q = (m, j) => [S[m][1] * sin(-j / 48 * TAU), S[m][1] * cos(-j / 48 * TAU), S[m][0]]; glass.face(0xe8f6ff, q(k, i), q(k, i + 1), q(k + 1, i + 1), q(k + 1, i)); }
}
export function portrait(p) {
  const box = (c, ...v) => bevelBox(p, c, ...v), flat = (c, w, h, z, y = 0) => p.face(c, [-w, y - h, z], [w, y - h, z], [w, y + h, z], [-w, y + h, z]);
  box(0x2d3a57, 0, 0, -2, 146, 100, 8); for (const s of sides) { box(0x394767, s * 72, 0, 2, 9, 112, 15); box(0x394767, 0, s * 51.5, 2, 153, 9, 15); rope(p, brass, [[s * 67, -46.5, 8], [s * 67, 46.5, 8]], 1.4, 6); rope(p, brass, [[-67, s * 46.5, 8], [67, s * 46.5, 8]], 1.4, 6); for (const k of sides) { orb(p, brass, s * 72, k * 51.5, 9, 5, 5, 3, 14, 7); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; orb(p, 0xe3ad48, s * 72 + 5 * sin(a), k * 51.5 + 5 * cos(a), 9, 3, 3, 1.8, 9, 5); } } }
  flat(white, 66, 45.5, 4); flat(0x9fd0e2, 60, 39, 4.6, 0); p.face(0x86b86a, [-60, -39, 5], [60, -39, 5], [60, -14, 5], [-60, -11, 5]); for (let i = 0; i < 9; i++) orb(p, shade(0x5f9a55, 0.85 + 0.3 * hash(i)), -56 + i * 14, -9 + 3 * hash(i, 1), 5, 10, 7 + 4 * hash(i, 2), 0.8, 14, 6);
  const who = (x, y, z, coat, hair, skin, k, long, glasses) => { const o = (c, u, v, a, b, d = 0.7, dz = 0) => orb(p, c, x + u * k, y + v * k, z + dz, a * k, b * k, d, 18, 8); const q = [[-15, -30], [15, -30], [14, -16], [8, -9], [-8, -9], [-14, -16]].map(([u, v]) => [x + u * k, y + v * k, z]); p.face(coat, q[0], q[1], q[2], q[5]); p.face(coat, q[5], q[2], q[3], q[4]); p.face(shade(coat, 1.25), [x - 4 * k, y - 9 * k, z + 0.4], [x, y - 17 * k, z + 0.4], [x + 4 * k, y - 9 * k, z + 0.4]); if (long) o(hair, 0, -3, 10.4, 12, 0.5, -0.2); o(shade(skin, 0.86), 0, -8, 3.4, 5, 0.6); o(hair, 0, 3.4, 9.6, 9.4, 0.7); o(skin, 0, 0, 7.8, 9.2, 0.9, 0.5); for (const s of sides) { o(skin, s * 7.8, -0.6, 1.5, 2.2, 0.7, 0.4); o(ink, s * 2.9, 0.6, 0.85, 1.15, 0.4, 1.3); if (glasses) loop(p, ink, x + s * 2.9 * k, y + 0.6 * k, z + 1.6, 2.2 * k, 0.3, 'z', 14, 4); rope(p, shade(hair, 0.8), [[x + s * 1.6 * k, y + 3 * k, z + 1.5], [x + s * 4.6 * k, y + 2.8 * k, z + 1.3]], 0.35, 4); } for (let i = -3; i <= 3; i++) o(shade(hair, 0.9 + 0.1 * (i % 2)), i * 2.3, 7.4 - 0.28 * i * i, 2.1, 2.7, 0.5, 1); rope(p, 0xa8483c, [[x - 2.6 * k, y - 4 * k, z + 1.4], [x, y - 5.3 * k, z + 1.5], [x + 2.6 * k, y - 4 * k, z + 1.4]], 0.45, 4); };
  who(-45, 13, 6, 0x168f87, 0xe8e6e0, 0xc0764b, 1, true); who(-22.5, 17, 6, 0x902f48, oak, 0xffd399, 1, true); who(0, 20, 6, white, 0x9a9690, 0xefac79, 1.05, false, true); who(23, 16, 6, 0x233d6c, honey, 0xffd399, 1); who(46, 14, 6, 0xd55943, ink, 0xa45636, 1); who(-31, -13, 9, 0x4a5fa8, ink, 0xffcc91, 0.82); who(-2, -15, 9, 0xff7853, oak, 0xffd399, 0.8, true); who(28, -12, 9, gold, 0x432e28, 0xdb895f, 0.82);
}
/** 灯の炎と、行灯の明かり */
export function flameOf(p, era) { const S = era === 2 ? [[0, 0.1, 0xff7432], [5, 9, 0xff7432], [15, 14, 0xff8d3a], [27, 10.5, 0xffb552], [42, 4.6, 0xffd873], [56, 0.1, 0xffe880]] : [[0, 24, 0xe87a23], [17, 33, 0xf29a3a], [34, 34.5, 0xffda72], [50, 33, 0xffda72], [68, 24, 0xffa12e]]; lathe(p, 0, 0, smooth(S, 6), 28); }
export const GIFTS = [owl, necklace, lamp, bell, lantern, hourglass];
