// 細かい版の小物：おだんご髪、兵の帽子と背のう、日よけ、ちょうちん、うちわ、牛の胴（HI のときだけ使う）
import { rope, shade, bevelBox } from './fine.js';
import { orb, basket as weave } from './season.js';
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
export const hide = (p, x, y, S, C, n = 52, q = 8) => hard(p, () => { const from = p.positions.length;
  const a0 = S[0], b0 = S.at(-1), cap = (s, d) => [[s[0] + d * 0.55 * s[1], s[1] * 0.72, s[2] * 0.72, s[3] || 0], [s[0] + d * 0.78 * s[1], 0.1, 0.1, s[3] || 0]], L = [...cap(a0, -1).reverse(), ...S.map((s) => [s[0], s[1], s[2], s[3] || 0]), ...cap(b0, 1)], R = [];
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < q; j++) { const t = j / q, [a, b, c, d] = [L[max(0, i - 1)], L[i], L[i + 1], L[min(L.length - 1, i + 2)]]; R.push(b.map((v, k) => { const w = 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3); return k === 1 || k === 2 ? max(0.1, w) : w; })); }
  R.push(L.at(-1)); const at = (k, i) => { const a = i / n * TAU, [z, w, h, dy] = R[k], e = (v) => Math.sign(v) * abs(v) ** 0.88; return [x + w * e(sin(a)), y + dy + h * e(cos(a)), z]; };
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) p.face(0xffffff, at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1));
  recolor(p, from, (X, Y, z) => { const a = Math.atan2(X - x, Y - y); return C(a, z, 26 * abs(a / PI), z * 0.3); });   /* 毛の色は頂点ごと：まだらの境がなめらかになる */
});
/** 牛のまだら：なめらかな境のしみと、毛並みの明暗 */
export const cowSpots = (c, patch) => (a, z, i, k) => { const f = sin(z * 0.045 + 1.2) + sin(a * 1.5 + z * 0.02 + 0.6) + 0.55 * sin(a * 3 - z * 0.06) + 0.2 * sin(z * 0.3 + a * 5); const m = max(0, min(1, (f - 0.62) / 0.34)), ch = (b) => Math.round(((c >> b) & 255) * (1 - m) + ((patch >> b) & 255) * m) << b; return shade(ch(16) | ch(8) | ch(0), 0.97 + 0.05 * sin(i * 1.3 + 0.8 * sin(k * 0.7))); };

/** 直前に描いた面（from 番目の座標から）を、頂点ごとの色で塗り直す。境目がなめらかになる */
const recolor = (p, from, f) => { const P = p.positions; for (let i = from; i < P.length; i += 3) { const c = p.color.setHex(f(P[i], P[i + 1], P[i + 2])); p.colors[i] = c.r; p.colors[i + 1] = c.g; p.colors[i + 2] = c.b; } };
const V = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], noise = (x, y = 0) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };

/** 羽根1枚：a=つけ根、d=先へ向かう向きと長さ、u=横幅の向き。軸の両側がわずかに反る */
export const quill = (p, c, a, d, u, w, lift = 0) => { const n = 6, at = (t, m) => { const e = w * (0.55 + 0.75 * t - 1.15 * max(0, t - 0.62) ** 0.9 * (t > 0.62 ? 1.6 : 0)); const q = V(V(a, d, t), u, m * max(0.12 * w, e)); q[1] += lift * t * t + abs(m) * -0.5; return q; };
  for (let i = 0; i < n; i++) for (const m of sides) { const q = [at(i / n, 0), at(i / n, m), at((i + 1) / n, m), at((i + 1) / n, 0)], k = (m > 0 ? 1.05 : 0.9) * (i === n - 1 ? 0.86 : 1); p.face(shade(c, k), ...q); p.face(shade(c, k * 0.86), ...q.slice().reverse()); }
  rope(p, shade(c, 1.25), [0, 0.45, 0.95].map((t) => { const q = at(t, 0); q[1] += 0.2; return q; }), (t) => 0.32 * (1 - 0.7 * t), 4); };
/** 鳥の翼の骨格：前縁の丸みと、羽根の下に入る薄い面、先に開く風切り羽。s=左右 */
export const wingBase = (p, s, c, dark, big) => hard(p, () => {
  const L = big ? 50 : 52, lead = (t) => [s * (1 + L * t), 1.2 + 5 * sin(t * 2.4) * (1 - 0.5 * t), 9 + 5 * sin(t * PI * 0.8) - 13 * t], back = (t) => [s * (1 + L * t), 0.4 + 4.4 * sin(t * 2.4) * (1 - 0.5 * t), -6 - 5 * t * t];
  rope(p, (i, j) => shade(c, 0.94 + 0.1 * noise(i, j)), Array.from({ length: 19 }, (_, i) => { const q = lead(i / 18); q[2] -= 1.6; return q; }), (t) => 3.4 - 2.3 * t, 9);
  const N = 18, M = 4, at = (i, j) => { const t = i / N, a = lead(t), b = back(t), k = j / M; return [a[0], a[1] + (b[1] - a[1]) * k + 1.6 * sin(k * PI) * (1 - 0.6 * t), a[2] - 1.6 + (b[2] - a[2] + 1.6) * k]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (s > 0) q.reverse(); const k = 0.92 + 0.14 * noise(i, j); p.face(shade(c, k), ...q.slice().reverse()); p.face(shade(c, k * 0.8), ...q.map((v) => [v[0], v[1] - 1.5, v[2]])); }
});

/** 鳥の頭：上下に分かれたくちばし、鼻の穴、まぶたのある目。鷲は先が鉤に曲がる */
export const birdHead = (p, big) => hard(p, () => {
  const n = 14, m = 10, L = big ? 13 : 12, beak = (up) => { const at = (i, j) => { const t = i / m, a = (j / n - 0.5) * PI, w = (big ? 4.4 : 3.1) * (1 - t) ** 0.62, h = (up ? (big ? 4.6 : 3) : 1.7) * (1 - t) ** 0.62, y = big ? 16 + 1.2 * sin(t * 2) - (up ? 6.6 * t ** 2.6 : 1.4 * t) : 16 - 0.8 * t; return [w * sin(a), y + (up ? h : -h) * cos(a) + (up ? 0.15 : -0.15), 25 + (up ? L : L * 0.8) * t - (big && up ? 2.6 * max(0, t - 0.8) * 5 : 0)]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) both(p, shade(up ? 0xf2b22e : 0xd98f22, 1.04 - 0.24 * (i / m) ** 2), [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], 1); };
  beak(1); beak(0);
  for (const s of sides) {
    orb(p, 0x3a2a18, s * (big ? 2.7 : 1.9), 18.2, 28.4, 0.5, 0.45, 0.8, 6, 4);
    const e = [s * 6.7, 20, 21.8]; orb(p, big ? 0xf0b429 : 0x2a1c18, ...e, 0.9, 1.45, 1.45, 14, 8); orb(p, 0x0b0b10, e[0] + s * 0.42, e[1], e[2] + 0.2, 0.7, 0.95, 0.95, 12, 7); orb(p, 0xffffff, e[0] + s * 1.02, e[1] + 0.5, e[2] + 0.55, 0.16, 0.28, 0.28, 6, 4);
    rope(p, big ? 0xe8dcc0 : 0x1f2028, Array.from({ length: 9 }, (_, i) => { const a = -0.3 + i / 8 * (PI + 0.6); return [e[0] + s * 0.2, e[1] + 1.6 * sin(a), e[2] + 1.7 * cos(a)]; }), big ? 0.42 : 0.2, 5);
  }
});

/** 野の花の束。r=[x,y,z,半径,色] の並び。茎は曲がり、花びらは二重 */
export const wildflowers = (p, list) => hard(p, () => {
  const u = [1, 0, 0], v = [0, 0.36, -0.93], n = [0, 0.93, 0.36], F = (o, a, k, h) => V(V(V(o, u, k * cos(a)), v, k * sin(a)), n, h);
  for (const [x, y, z, r, c] of list) {
    const o = [x, y, z], a0 = [-x * 0.2, -9.9, -11], b0 = [-x * 0.02, -9.6, 6];
    const Q = Array.from({ length: 13 }, (_, i) => { const t = i / 12, e = 1 - t; return [0, 1, 2].map((k) => e * e * e * a0[k] + 3 * e * e * t * b0[k] + 3 * e * t * t * (o[k] - n[k] * 9) + t * t * t * (o[k] - n[k] * 1.4)); });
    rope(p, (i) => shade(0x5a9a45, 0.86 + 0.02 * i), Q, (t) => 1.25 - 0.45 * t, 7);
    for (const s of sides) { const q = Q[5 + (s > 0 ? 2 : 0)]; for (let i = 0; i < 6; i++) { const at = (t, m) => [q[0] + s * 11 * t, q[1] + 3.6 * sin(t * PI * 0.8), q[2] + 9 * t + m * 2.5 * sin(PI * min(1, t * 1.06 + 0.04))]; for (const m of sides) both(p, shade(0x6fae48, m > 0 ? 1.06 : 0.86), [at(i / 6, 0), at((i + 1) / 6, 0), at((i + 1) / 6, m), at(i / 6, m)]); } }
    for (let g = 0; g < 2; g++) for (let i = 0; i < 13; i++) { const a = (i + g * 0.5) / 13 * TAU + x, R = r * (1 - 0.12 * g) * (0.95 + 0.1 * noise(i, x)), H = (t) => 0.4 + g * 0.5 + r * (0.3 * t - 0.34 * t * t * (0.6 + 0.6 * noise(i + g * 20, y)));
      const at = (t, m) => { const w = r * 0.235 * sin(PI * min(1, 0.16 + 0.78 * t)); return F(o, a + m * w / max(R * (0.18 + 0.82 * t), 0.5), R * (0.18 + 0.82 * t) - (m ? 0 : 0.03 * r * (t > 0.95 ? 1 : 0)), H(t) + (m ? 0.25 : -0.1)); };
      for (let k = 0; k < 5; k++) for (const m of sides) { const q = [at(k / 5, 0), at((k + 1) / 5, 0), at((k + 1) / 5, m), at(k / 5, m)]; both(p, shade(c, (g ? 1 : 0.92) * (0.88 + 0.13 * (k + 1) / 5)), q, 0.9); } }
    for (let i = 0; i < 34; i++) { const a = i * 2.39996, k = sqrt((i + 0.5) / 34), q = F(o, a, r * 0.27 * k, 0.9 + r * 0.17 * (1 - k * k)); orb(p, shade(0xf2a324, 0.82 + 0.3 * noise(i, 3)), ...q, r * 0.055, r * 0.055, r * 0.055, 6, 4); }
  }
  for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22, L = 26 + 8 * noise(i, 7); rope(p, shade(0x7fae52, 0.8 + 0.3 * noise(i)), [0, 0.5, 1].map((t) => [3 * sin(a) + sin(a) * L * 0.5 * t, -9.4 + 5 * t * t, -9 + L * t]), (t) => 0.55 * (1 - t) + 0.06, 4); }
  for (let k = 0; k < 4; k++) rope(p, shade(0xd8654e, 0.9 + 0.08 * (k % 2)), Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return [4 * cos(a), -9.6 + 2.6 * sin(a), -3 + k * 1.5]; }), 0.85, 6);
  for (const s of sides) rope(p, 0xd8654e, [[0, -7, 0], [s * 4, -4, 1], [s * 6.4, -6, 2], [s * 3, -7.4, 1], [0, -7, 0], [s * 3, -9, 5], [s * 5, -11, 9]], 0.7, 5);
});

/** 子どもの寝ぐせ：つむじから立つ、曲がった毛束 */
export const cowlick = (p, hair) => hard(p, () => { for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.42, l = 5.5 + 3 * noise(i, 2); rope(p, shade(hair, 0.9 + 0.22 * noise(i, 5)), [0, 0.33, 0.66, 1].map((t) => [1 + sin(a) * (1.4 + l * t * (0.5 + 0.5 * t)), 23 + l * (1.15 * t - 0.62 * t * t), -4 + cos(a) * 1.6 - 3.5 * t]), (t) => 1.5 * (1 - t) ** 0.7 + 0.1, 6); } });

/** 丸太の切り口：年輪とひび、樹皮の縁。z の向き f（-1 は後ろ向き） */
export const endGrain = (p, x, y, z, r, f = -1, w = 0xd0a067) => hard(p, () => {
  const n = 40, K = 11, at = (k, i, h = 0) => { const a = i / n * TAU, e = r * k / K * (1 + 0.035 * sin(a * 3 + 0.8) + 0.02 * sin(a * 7 + k)); return [x + e * sin(a), y + e * cos(a), z + f * h]; };
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const q = [at(k, i, 0.6), at(k + 1, i, 0.6), at(k + 1, i + 1, 0.6), at(k, i + 1, 0.6)], c = shade(k === K - 1 ? 0x6a452c : k % 2 ? w : shade(w, 0.8), 0.93 + 0.12 * noise(i >> 1, k)); if (k) both(p, c, q, 1); else both(p, c, [q[0], q[1], q[2]], 1); }
  for (let i = 0; i < 5; i++) { const a = i * 1.31 + 0.4, L = 0.45 + 0.4 * noise(i, 9); rope(p, 0x553421, [0.05, 0.4, 0.75, 1].map((t, j) => [x + r * L * t * sin(a + 0.09 * sin(j * 2)), y + r * L * t * cos(a + 0.09 * sin(j * 2)), z + f * 0.8]), (t) => r * 0.016 * (1 - t) + 0.12, 4); }
});

/** 機動兵の背の動力筒：帯と鋲、冷却の溝、排気口、圧力計、胴へつなぐ管 */
export const powerCell = (p, s, paint, glow) => hard(p, () => {
  const X = s * 61, Z = (y) => -80 + 10 * (y - 21) / 126, R = (y) => 29 + 3 * (y - 21) / 126, ring = (y, o, t, c) => rope(p, c, Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU; return [X + (R(y) + o) * sin(a), y, Z(y) + (R(y) + o) * cos(a)]; }), t, 6), on = (a, y, o) => [X + (R(y) + o) * sin(a), y, Z(y) + (R(y) + o) * cos(a)];
  for (const [y, t, c] of [[24, 2.6, silver], [36, 1.2, iron], [58, 1.2, iron], [96, 1.6, silver], [103, 1.6, silver], [130, 1.4, iron], [144, 2.8, silver]]) ring(y, 0.4, t, c);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = [on(a, 37, 0.9), on(a + TAU / 40, 37, 0.9), on(a + TAU / 40, 57, 0.9), on(a, 57, 0.9)]; both(p, i % 4 < 2 ? 0xf2b32c : 0x20232a, q); }
  for (let j = 0; j < 9; j++) rope(p, 0x1a1e26, Array.from({ length: 15 }, (_, i) => on(PI + (i / 14 - 0.5) * 2.2, 64 + j * 3.4, 0.3)), 0.95, 5);
  for (const y of [30, 99.5, 137]) for (let i = 0; i < 16; i++) orb(p, silver, ...on(i / 16 * TAU, y, 0.6), 1.5, 1.5, 1.5, 6, 4);
  for (const a of [PI - 0.5, PI + 0.5]) { const q = [on(a - 0.2, 107, 1), on(a + 0.2, 107, 1), on(a + 0.2, 126, 1), on(a - 0.2, 126, 1)]; both(p, paint, q); rope(p, silver, [...q, q[0]], 0.7, 4); }
  { const c = on(PI, 117, 2); rope(p, gold, Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return [c[0] + 6 * cos(a), c[1] + 6 * sin(a), c[2]]; }), 1.1, 6); orb(p, 0xf4f0e2, ...c, 5.6, 5.6, 0.7, 18, 6); rope(p, 0xc0392b, [[c[0], c[1], c[2] - 1], [c[0] + s * 2.8, c[1] + 3, c[2] - 1]], 0.4, 4); for (let i = 0; i < 9; i++) { const a = -0.6 + i * 0.54; rope(p, ink0, [[c[0] + 4 * cos(a), c[1] + 4 * sin(a), c[2] - 0.9], [c[0] + 5 * cos(a), c[1] + 5 * sin(a), c[2] - 0.8]], 0.25, 3); } }
  lathe(p, X, -70, [[146, 32.6, silver], [152, 32.6, silver], [152, 26, iron], [146.8, 24.5, 0x14171d], [146.8, 0.1, glow]], 32);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI; rope(p, iron, [[X - 25 * cos(a), 150, -70 - 25 * sin(a)], [X + 25 * cos(a), 150, -70 + 25 * sin(a)]], 1.3, 5); } orb(p, silver, X, 151, -70, 5, 3, 5, 14, 6);
  for (const d of [-1, 0, 1]) rope(p, (i) => (i % 2 ? 0x15181e : 0x2c323c), Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [X + d * 7 - s * 22 * t * t, 22 - 26 * sin(t * PI * 0.62), -78 + 26 * t]; }), 3, 7);
});
const ink0 = 0x20232a;

/** 消防ポンプの荷台の仕上げ：板目、金の縁取り、鋲、車輪の輻、圧力室の帯と計器、鐘、巻いたホース */
export const pumpTrim = (p, W) => hard(p, () => {
  const brass = 0xd29238, rust = shade(0xc8323c, 0.7);
  for (const s of sides) {
    for (const y of [46, 60, 74]) rope(p, rust, [[s * 64.6, y, -87], [s * 64.6, y, 87]], 0.6, 4);
    const fr = [[-80, 38], [80, 38], [80, 80], [-80, 80], [-80, 38]].map(([z, y]) => [s * 65, y, z]); rope(p, gold, fr, 1.1, 5);
    for (let i = 0; i < 9; i++) for (const y of [38, 80]) orb(p, 0xffdc7a, s * 65.4, y, -80 + i * 20, 1.7, 1.7, 1.7, 6, 4);
    orb(p, gold, s * 65, 59, 0, 1.4, 14, 14, 26, 8); orb(p, 0xb92f36, s * 66, 59, 0, 1.2, 10.5, 10.5, 22, 8); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; rope(p, gold, [[s * 67.4, 59, 0], [s * 67.2, 59 + 8 * cos(a), 8 * sin(a)]], (t) => 1.6 * (1 - t) + 0.2, 4); }
    for (const z of [-59, 59]) { const x = s * 87.6; for (const [r, t, c] of [[35, 2.2, 0x15171c], [30.5, 1.5, brass], [8, 1.8, gold]]) rope(p, c, Array.from({ length: 37 }, (_, i) => { const a = i / 36 * TAU; return [x, 36 + r * sin(a), z + r * cos(a)]; }), t, 6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; rope(p, gold, [[x + s, 36 + 6 * sin(a), z + 6 * cos(a)], [x, 36 + 30 * sin(a), z + 30 * cos(a)]], (t) => 1.9 - 0.5 * t, 6); } orb(p, brass, x + s * 2, 36, z, 4, 6.5, 6.5, 18, 8); }
    rope(p, brass, [[s * 20, 98, -49], [s * 38, 100, -49], [s * 46, 94, -44], [s * 46, 88, -36]], 3.2, 8);
  }
  for (const [y, r] of [[96, 30.6], [107, 30.6], [121, 28.6], [136, 26.6], [150, 24.6], [161, 26.6]]) rope(p, y > 150 ? 0xffe39a : gold, Array.from({ length: 37 }, (_, i) => { const a = i / 36 * TAU; return [r * sin(a), y, -49 + r * cos(a)]; }), 1.5, 6);
  { const c = [0, 128, -77.6]; rope(p, gold, Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return [8 * cos(a), c[1] + 8 * sin(a), c[2]]; }), 1.4, 6); orb(p, 0xf8f4e4, ...c, 7.4, 7.4, 0.8, 22, 6); for (let i = 0; i < 11; i++) { const a = -0.7 + i * 0.45; rope(p, ink0, [[5.2 * cos(a), c[1] + 5.2 * sin(a), c[2] - 1], [6.6 * cos(a), c[1] + 6.6 * sin(a), c[2] - 0.9]], 0.3, 3); } rope(p, 0xc0392b, [[0, c[1], c[2] - 1.2], [-3.4, c[1] + 4, c[2] - 1.2]], 0.5, 4); }
  lathe(p, 0, -49, [[176, 9.4, brass], [180, 6, brass], [182, 3, gold], [184, 3, gold], [187, 0.1, gold]], 24);
  for (let k = 0; k < 4; k++) rope(p, (i, j) => shade(0x7a5a3c, 0.86 + 0.16 * ((i + j) % 2)), Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return [30 * sin(a), 94 + k * 5, 52 + 24 * cos(a)]; }), 2.9, 8);
  rope(p, 0x7a5a3c, [[30, 98, 52], [48, 95, 58], [58, 88, 74], [57, 66, 91], [40, 52, 94]], 2.9, 8); orb(p, brass, 38, 50, 95, 4.6, 4.6, 5.4, 16, 8);
  { const x = -46, z = 74; rope(p, brass, [[x, 90, z], [x, 116, z], [x + 6, 122, z], [x + 12, 119, z]], 1.6, 6); lathe(p, x + 12, z, [[118, 2, gold], [115, 5, gold], [109, 6.4, brass], [105, 9, gold], [104, 9.4, gold], [104, 7, 0x3a2a18]], 24); orb(p, iron, x + 12, 104, z, 1.8, 1.8, 1.8, 8, 5); }
});

/** 板を立てて箍を締めた釣り桶：水が張ってあり、魚が顔を出す */
export const creel = (p, x, z) => hard(p, () => {
  const n = 18, H = 40, R = (y) => 30 + 6 * y / H, at = (a, y, o = 0) => [x + (R(y) + o) * sin(a), y, z + (R(y) + o) * cos(a)];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 0.93) / n * TAU, c = shade(0x8a5630, 0.84 + 0.3 * noise(i, 3)), m = (a + b) / 2; for (const [q, r] of [[a, m], [m, b]]) both(p, c, [at(q, 1), at(r, 1), at(r, H), at(q, H)]); both(p, shade(c, 1.25), [at(a, H), at(b, H), at(b, H, -4), at(a, H, -4)]); { const e = (i + 1) / n * TAU; both(p, shade(c, 0.6), [at(a, 0, -3.4), at(e, 0, -3.4), at(e, H, -3.4), at(a, H, -3.4)]); } }
  /* 底板：六枚の板を並べ、すき間の奥に暗い下地を入れる */
  for (let i = 0; i < 36; i++) both(p, 0x3a2414, [[x, 3.2, z], at(i / 36 * TAU, 3.2, -1.6), at((i + 1) / 36 * TAU, 3.2, -1.6)]);
  for (let k = 0; k < 6; k++) for (let i = 0; i < 8; i++) { const r = 28.6, x0 = -r + 2 * r * k / 6 + 0.35, x1 = -r + 2 * r * (k + 1) / 6 - 0.35, u = (t) => x0 + (x1 - x0) * t / 8, zz = (t) => Math.sqrt(Math.max(0, r * r - u(t) ** 2)); both(p, shade(0x8a5630, 0.72 + 0.3 * noise(k, 7)), [[x + u(i), 2.2, z - zz(i)], [x + u(i + 1), 2.2, z - zz(i + 1)], [x + u(i + 1), 2.2, z + zz(i + 1)], [x + u(i), 2.2, z + zz(i)]]); }
  for (const y of [8, 30]) for (const d of [-1.4, 1.4]) rope(p, 0x59636c, Array.from({ length: 37 }, (_, i) => at(i / 36 * TAU, y + d, 0.6)), 1.4, 6);
  for (let k = 0; k < 7; k++) for (let i = 0; i < 28; i++) { const w = (j, i0) => { const r = 31 * j / 7, a = i0 / 28 * TAU; return [x + r * sin(a), 32 + 0.5 * sin(r * 0.9), z + r * cos(a)]; }, q = [w(k, i), w(k + 1, i), w(k + 1, i + 1), w(k, i + 1)]; both(p, shade(0x4fa9c4, 0.9 + 0.16 * (k % 2)), k ? q : q.slice(0, 3)); }
  for (const [fx, fz, g, c] of [[-9, 6, 0.6, 0x8fa9b8], [10, -4, 2.4, 0xb7c4c9]]) { const u = [sin(g), 0, cos(g)], w = [cos(g), 0, -sin(g)], O = [x + fx, 34, z + fz], T = (a, b, h) => V(V([O[0], O[1] + h, O[2]], u, a), w, b), N = 14, M = 12, S = (t) => 5.4 * sin(PI * min(1, 0.1 + 0.86 * t)) ** 0.8, B = (t, a) => T(-15 + 30 * t, S(t) * 0.7 * sin(a), 5 * sin(t * 2.6) + S(t) * cos(a));
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = j / M * TAU, b = (j + 1) / M * TAU; both(p, shade(cos(a) > 0.3 ? shade(c, 0.66) : cos(a) < -0.5 ? 0xeef2f0 : c, 0.9 + 0.2 * ((i + j) % 2)), [B(i / N, a), B((i + 1) / N, a), B((i + 1) / N, b), B(i / N, b)]); }
    for (const m of sides) { orb(p, 0xf6f2e0, ...B(0.13, m * 1.1), 1.3, 1.3, 1.3, 8, 5); orb(p, 0x101014, ...V(B(0.13, m * 1.1), w, m * 0.7), 0.8, 0.9, 0.8, 8, 5); both(p, shade(c, 0.7), [T(14, 0, 3), T(23, m * 1, 9), T(20, 0, 4)]); both(p, shade(c, 0.7), [T(14, 0, 3), T(20, 0, 4), T(22, m * 1, -2)]); }
    for (let i = 0; i < 5; i++) both(p, shade(c, 0.6), [T(-4 + i * 2, 0, 8.4), T(-2 + i * 2, 0, 8.4), T(-1 + i * 2, 0, 12 - i)]); }
  const h = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * PI; return [x - 35 * cos(a), H - 3 + 40 * sin(a), z]; }); rope(p, 0x59636c, h, 1.3, 6); rope(p, 0x7a4a2a, h.slice(8, 13), 2.8, 9); for (const s of sides) orb(p, 0x59636c, x + s * 35.6, H - 4, z, 2.4, 3.6, 3.4, 10, 6);
});

/** 編みかごの弁当：内側の布、パン、瓶、りんご */
export const hamper = (p, x, z) => hard(p, () => {
  const h0 = 34; weave(p, x, z, 30, 38, h0);
  for (let i = 0; i < 40; i++) for (let j = 0; j < 7; j++) { const at = (a0, k) => { const a = a0 / 40 * TAU, r = [41.5, 40, 37, 33, 24, 12, 4, 0.2][k], f = k < 2 ? 1.6 * sin(a * 9) : 0; return [x + (r + f) * sin(a), [28 + 2.4 * sin(a * 7), 36, 39, 33, 29, 27.5, 27, 27][k], z + (r + f) * cos(a)]; }; both(p, (i >> 1) % 2 ^ j % 2 ? 0xc8443c : 0xf6efe0, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]); }
  for (const [dx, dz, g] of [[-12, 6, 0.5], [-4, -10, 0.9]]) { const u = [sin(g), 0.28, cos(g)]; for (let i = 0; i < 9; i++) { const t = (i - 4) / 4.6, r = 8 * sqrt(1 - t * t * 0.9), q = V([x + dx, 36, z + dz], u, t * 19); orb(p, shade(0xc98a45, 0.94 + 0.1 * (i % 2)), ...q, r, r * 0.8, r, 12, 7); if (i > 1 && i < 7) rope(p, 0xf0d29a, [V(q, [-6, 0, 3]), V(q, [0, 6.8, 0]), V(q, [6, 0, -3])].map((v, k) => (k === 1 ? v : [v[0], v[1] + 3.2, v[2]])), 0.8, 5); } }
  lathe(p, x + 15, z - 6, [[27, 8, 0x2f6b46], [46, 8, 0x2f6b46], [52, 6, 0x347a50], [57, 3, 0x347a50], [66, 2.9, 0x347a50], [66.2, 3.6, 0xd8b84e], [69, 3.6, 0xd8b84e], [69, 2.4, 0xb58a5a], [72, 2.4, 0xb58a5a], [72, 0.1, 0xb58a5a]], 24); lathe(p, x + 15, z - 6, [[33, 8.2, 0xf4ead0], [44, 8.2, 0xf4ead0]], 24);
  for (const [dx, dz, c] of [[14, 15, 0xd23a33], [2, 20, 0x9cc24a]]) { orb(p, c, x + dx, 35, z + dz, 7.4, 6.8, 7.4, 18, 10); rope(p, 0x5a3a22, [[x + dx, 41, z + dz], [x + dx + 1, 45, z + dz]], 0.6, 5); }
});
