// 細かい版の小物：おだんご髪、兵の帽子と背のう、日よけ、ちょうちん、うちわ、牛の胴（HI のときだけ使う）
import { rope, shade, bevelBox } from './fine.js';
import { orb } from './season.js';
import { lathe } from './gift.js';
const { sin, cos, PI, max, min, abs, floor, sqrt } = Math, TAU = PI * 2, sides = [-1, 1];
const gold = 0xf4b842, leather = 0x432e28, iron = 0x48566a, silver = 0xd9e6e9;
const hard = (p, f) => { const h = p.hard; p.hard = true; f(); p.hard = h; };
const box = (p, c, ...v) => { bevelBox(p, c, ...v); p.hard = true; };
const both = (p, c, q, k = 0.8) => { p.face(c, ...q); p.face(shade(c, k), ...q.slice().reverse()); };

/** おだんご：毛束を渦に巻き、根もとをひもで結ぶ */
export const bun = (p, hair, tie = 0xb4483b) => hard(p, () => {
  const x = 0, y = 19.5, z = -19.5;
  orb(p, shade(hair, 0.8), x, y, z, 7.4, 7.4, 6.6, 20, 12);
  for (let k = 0; k < 3; k++) rope(p, (i, j) => shade(hair, 0.92 + 0.12 * ((j + k) % 3)), Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = t * TAU * 1.5 + k * TAU / 3, r = 7.2 * cos((t - 0.12) * 1.42), h = -4.2 + 10.6 * t; return [x + r * cos(a), y + r * sin(a) + 0.8 * t, z + 1.5 - h * 0.86]; }), (t) => 2.1 * (1 - 0.55 * t), 6);
  rope(p, tie, Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return [x + 6.4 * cos(a), y + 6.4 * sin(a), z + 5]; }), 1.1, 6);
  for (const s of sides) rope(p, shade(hair, 1.1), [[s * 5, y - 5, z + 3], [s * 7, y - 9, z + 3], [s * 6.4, y - 13, z + 4]], (t) => 0.6 * (1 - t) + 0.08, 4);
});

/** つば広の帽子。w=つば、c=布、band=巻いた帯 */
export const brimmed = (p, c, band, w, droop = 1) => hard(p, () => {
  const wave = (a, k) => (k < 5 ? 1 + 0.025 * sin(a * 3 + 1) + 0.015 * sin(a * 5) : 1), y = 15, under = shade(c, 0.55);
  const at = (k, i, S) => { const a = i / 52 * TAU, r = S[k][1] * wave(a, k), e = max(0, (S[k][1] - 17) / (w - 16)); return [r * sin(a), S[k][0] - e * droop * (1.6 * cos(a * 2) + 1), 1 + r * 1.06 * cos(a)]; };
  const S = [[y - 1, 14.4, under], [y + 0.4, w, shade(c, 1.15)], [y + 1.6, w + 0.4, shade(c, 1.15)], [y + 2, w - 0.8, c], [y + 2.4, w - 3, shade(c, 0.88)], [y + 2.5, w - 3.4, c], [y + 2.8, 17.4, band], [y + 7, 16.7, shade(band, 1.2)], [y + 7.6, 16.5, c], [y + 12, 15.2, c], [y + 14.6, 13, shade(c, 1.08)], [y + 15.2, 10, shade(c, 0.95)], [y + 14, 5, shade(c, 0.9)], [y + 13.7, 0.1, c]];
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < 52; i++) p.face(S[k][2], at(k, i, S), at(k, i + 1, S), at(k + 1, i + 1, S), at(k + 1, i, S));
  rope(p, shade(band, 0.8), [[-16.6, y + 5, 3], [-18.6, y + 5.6, 4], [-17.6, y + 7.4, 5], [-16.6, y + 5, 3], [-18.4, y + 2.6, 2], [-19.4, y + 1.6, 0]], 0.9, 5);
});

/** 鉄かぶと：内張り、縁の折り返し、網、あごひも */
export const steelHat = (p, c, mark) => hard(p, () => {
  lathe(p, 0, -0.6, [[13, 15.8, 0x2a241f], [11.6, 19.4, shade(c, 0.7)], [12, 20.6, shade(c, 1.12)], [13, 20.4, c], [15, 18.6, c], [19, 17.2, c], [23, 14.8, shade(c, 1.04)], [26.4, 11, shade(c, 1.08)], [29, 5.6, shade(c, 1.1)], [30, 0.1, c]], 44, (a, k) => (k > 0 && k < 4 ? 1 + 0.05 * abs(sin(a)) : 1), 1.1);
  const dome = (a, t) => { const e = t * 1.45, r = 17.9 * cos(e); return [r * sin(a), 16.4 + 14.2 * sin(e), -0.6 + r * 1.1 * cos(a)]; };
  for (const d of sides) for (let i = 0; i < 14; i++) rope(p, shade(c, 0.66), Array.from({ length: 9 }, (_, k) => dome(i / 14 * TAU + d * k * 0.11, k / 8)), 0.3, 4);
  rope(p, shade(c, 0.6), Array.from({ length: 37 }, (_, i) => dome(i / 36 * TAU, 0.03)), 0.9, 5);
  rope(p, mark, Array.from({ length: 9 }, (_, i) => dome(-0.5 + i / 8, 0.12)), 1.2, 6);
  for (const s of sides) rope(p, leather, [[s * 16.4, 14, 1], [s * 14.6, 6, 4], [s * 9, -1, 8], [s * 2, -3.6, 10]], 0.75, 5);
});

/** 背のう：ふた、袋、革帯と留め金 */
export const pack = (p, c, trim = leather) => hard(p, () => {
  box(p, c, 0, 28, -25, 40, 37, 19); box(p, shade(c, 1.14), 0, 44, -26, 42, 8, 23); box(p, shade(c, 1.06), 0, 38, -37, 41, 13, 2.4);
  for (const s of sides) {
    box(p, shade(c, 0.9), s * 10, 18, -36, 16.4, 15, 6); box(p, shade(c, 1.16), s * 10, 24, -37, 17.4, 5, 7.4); orb(p, gold, s * 10, 21.6, -40.8, 1.2, 1.2, 0.8, 10, 6);
    box(p, shade(c, 0.86), s * 21.6, 22, -25, 6, 20, 14); box(p, shade(c, 1.1), s * 21.8, 31.4, -25, 7, 4, 15);
    box(p, trim, s * 12, 34, -38.8, 3, 22, 1.4); box(p, silver, s * 12, 27.4, -39.8, 4.6, 4, 1.2); box(p, trim, s * 12, 27.4, -40.4, 2.2, 2.2, 1);
    rope(p, trim, [[s * 12, 48, -16], [s * 15, 54.4, -8], [s * 16.6, 53, 3], [s * 17, 44, 14.6], [s * 18, 30, 15], [s * 20, 16, 6], [s * 19, 12, -14]], 1.7, 7);
  }
});

/** 日よけ：骨のあいだでたわむ布と、半円を連ねた垂れ。x0〜x1、奥 [y,z]、手前 [y,z] */
export const awning = (p, x0, x1, bands, col, B, F, sag = 5) => hard(p, () => {
  const e = 10, N = bands * e, M = 10, hang = (i) => abs(sin(PI * i / e));
  const top = (i, j) => { const v = j / M; return [x0 + (x1 - x0) * i / N, B[0] + (F[0] - B[0]) * v - sag * sin(PI * v) * (0.3 + 0.7 * hang(i)) * 0.8 - 2 * hang(i) * v, B[1] + (F[1] - B[1]) * v]; };
  const drop = (i, j) => { const [x, y, z] = top(i, M); return [x, y - j / 4 * (8 + 14 * hang(i) ** 0.7), z + 1.4 * sin(j * 1.1) + 0.3 * j * hang(i)]; };
  for (const [f, m] of [[top, M], [drop, 4]]) for (let i = 0; i < N; i++) for (let j = 0; j < m; j++) both(p, shade(col(floor(i / e)), 0.97 + 0.05 * sin(PI * (i % e + 0.5) / e)), [f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)], 0.74);
});

/** ちょうちんの紙：竹ひごごとにくびれる */
export const lantern = (p, c, x, y, z, r = 29, h = 29) => hard(p, () => { const n = 26, m = 27, R = (k) => { const v = -1 + 2 * k / m, e = sqrt(max(0, 1 - (v * 0.86) ** 2)); return r * e * (k % 3 ? 1.01 : 0.965); }; const at = (k, i) => { const a = i / n * TAU; return [x + R(k) * sin(a), y - h + 2 * h * k / m, z + R(k) * cos(a)]; }; for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) p.face(shade(c, (k % 3 === 0 ? 0.86 : 1) * (0.9 + 0.12 * sin(PI * k / m))), at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)); });
/** ちょうちんの口金と、つりひも、房 */
export const lanternCap = (p, x, y, z, up, r = 16, h = 29) => hard(p, () => { for (const s of sides) { lathe(p, x, z, s < 0 ? [[y - h - 5, 0.1, 0x1d1a20], [y - h - 5, r, 0x2c262c], [y - h + 1, r + 0.6, gold], [y - h + 2, r - 1, 0x1d1a20]] : [[y + h - 2, r - 1, gold], [y + h - 1, r + 0.6, 0x2c262c], [y + h + 5, r, 0x1d1a20], [y + h + 5.2, 0.1, 0x1d1a20]], 26); } rope(p, leather, Array.from({ length: 11 }, (_, i) => { const a = PI * i / 10; return [x + r * cos(a), y + h + 4 + 9 * sin(a), z]; }), 1, 6); rope(p, leather, [[x, y + h + 12, z], [x, up, z]], 0.9, 6); orb(p, gold, x, y - h - 7, z, 3, 3, 3, 12, 8); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; rope(p, shade(0xc8342c, 0.85 + 0.1 * (i % 3)), [[x + 1.4 * cos(a), y - h - 8, z + 1.4 * sin(a)], [x + 2.6 * cos(a), y - h - 14, z + 2.6 * sin(a)], [x + 3 * cos(a), y - h - 22, z + 3 * sin(a)]], 0.8, 4); } });
/** 風をはらむ三角の小旗と、それをつなぐひも */
export const pennant = (p, c, x, y, z, w, h, s = 1) => hard(p, () => { const n = 8, m = 8, at = (i, j) => { const u = i / n - 0.5, v = j / m, k = 1 - v * 0.98; return [x + u * w * k, y - h * v - 2 * cos(u * PI) * (1 - v), z + s * (3.4 * sin(v * 3 + 0.6) + 2.4 * cos(u * PI * 2) * v * k)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) both(p, shade(c, (j ? 1 : 0.72) * (0.95 + 0.1 * cos(i * 0.9))), [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]); });

/** うちわの骨と縁（紙は別に描く）。r=半径、y=中心、f=厚み */
export const fanRibs = (p, y, r, c = 0xe0b45c) => hard(p, () => { rope(p, shade(c, 0.8), Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return [r * sin(a), y + r * 1.06 * cos(a), 0]; }), 1.5, 6); for (const s of sides) for (let i = -6; i <= 6; i++) { const a = i * 0.2; rope(p, c, [[i * 0.5, y - r * 0.98, s * 2.4], [r * 0.5 * sin(a * 1.4), y - r * 0.25, s * 2.5], [r * 0.93 * sin(a * 1.55), y + r * 0.93 * cos(a * 1.55), s * 2.3]], 0.42, 4); } });

/** 動物の胴：断面 [z, 半幅, 半高, 上下] をなめらかにつなぎ、前後を丸く閉じる。C(角度, z) が毛の色 */
export const hide = (p, x, y, S, C, n = 52, q = 8) => hard(p, () => {
  const a0 = S[0], b0 = S.at(-1), cap = (s, d) => [[s[0] + d * 0.55 * s[1], s[1] * 0.72, s[2] * 0.72, s[3] || 0], [s[0] + d * 0.78 * s[1], 0.1, 0.1, s[3] || 0]], L = [...cap(a0, -1).reverse(), ...S.map((s) => [s[0], s[1], s[2], s[3] || 0]), ...cap(b0, 1)], R = [];
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < q; j++) { const t = j / q, [a, b, c, d] = [L[max(0, i - 1)], L[i], L[i + 1], L[min(L.length - 1, i + 2)]]; R.push(b.map((v, k) => { const w = 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3); return k === 1 || k === 2 ? max(0.1, w) : w; })); }
  R.push(L.at(-1)); const at = (k, i) => { const a = i / n * TAU, [z, w, h, dy] = R[k], e = (v) => Math.sign(v) * abs(v) ** 0.88; return [x + w * e(sin(a)), y + dy + h * e(cos(a)), z]; };
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) p.face(C((i + 0.5) / n * TAU, (R[k][0] + R[k + 1][0]) / 2, i, k), at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1));
});
/** 牛のまだら：なめらかな境のしみと、毛並みの明暗 */
export const cowSpots = (c, patch) => (a, z, i, k) => { const f = sin(z * 0.045 + 1.2) + sin(a * 1.5 + z * 0.02 + 0.6) + 0.55 * sin(a * 3 - z * 0.06) + 0.2 * sin(z * 0.3 + a * 5); const m = max(0, min(1, (f - 0.62) / 0.34)), ch = (b) => Math.round(((c >> b) & 255) * (1 - m) + ((patch >> b) & 255) * m) << b; return shade(ch(16) | ch(8) | ch(0), 0.97 + 0.05 * sin(i * 1.3 + 0.8 * sin(k * 0.7))); };
