// 雨具の細かい形（1000 = 1マス、+Z が正面）。しずくの落ちる位置は軽い形と同じ
import { via, fan, orb, rope, shade, hash } from './relics.js';
const { sin, cos, PI, max, abs, sqrt } = Math, TAU = PI * 2, sides = [-1, 1], lerp = (a, b, t) => a + (b - a) * t;
const P = (a, r, y) => [r * sin(a), y, r * cos(a)], grip = 132;
const along = (L, t) => { const n = L.length - 1, f = Math.min(n - 1e-6, max(0, t * n)), i = Math.floor(f), u = f - i, g = (k) => L[max(0, Math.min(n, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); };
function handle(q, leaf, trim, wide) {
  if (leaf) { const L = [[wide ? -34 : 0, wide ? -11 : -1, 0], [wide ? -22 : 0.6, -50, 0], [wide ? -8 : -0.6, -95, 0], [0, -grip, 0], [0, -grip - 12, 0]]; rope(q, 0x6f8c3f, Array.from({ length: 17 }, (_, i) => along(L, i / 16)), 3.4, 10); orb(q, trim, 0, -grip - 12, 0, 4.2, 3, 4.2, 12, 6); return; }
  rope(q, 0x7c8996, [[wide ? -42 : 0, wide ? -11 : 0, 0], [0, -grip, 0]], 1.9, 10);
  orb(q, 0xb9c3cc, 0, -grip + 4, 0, 3.6, 5, 3.6, 12, 7);
  rope(q, 0x9b5934, [[0, -grip, 0], [0, -grip - 7, 0], ...Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI; return [8 * (cos(a) - 1), -grip - 9 - 8 * sin(a), 0]; }), [-16, -grip - 5, 0]], 3.4, 12);
  orb(q, trim, -16, -grip - 4, 0, 3.6, 2.4, 3.6, 12, 6);
}
export function fineLeaf(p, greens, wide) {
  const q = via(fan(p)), mid = [[-13, -8, 0], [0, 0, 0], [42, 3, 0], [72, -11, 0], [90, -27, 0]], edge = [[-13, -8, 0], [-36, -12, 23], [-26, -17, 44], [0, -14, 56], [25, -18, 60], [48, -13, 49], [68, -19, 29], [90, -27, 0]], N = 48, M = 9;
  const S = (i, k, s) => { const t = i / N, m = along(mid, t), e = along(edge, t), u = k / M, w = t * 7, v = abs((w + u * 0.9) % 1 - 0.5) * 2, r = [0, 1, 2].map((d) => lerp(m[d], e[d], u)); return [r[0], r[1] + 3.6 * sin(u * PI) * v + (k === M ? 1.3 * sin(i * 1.7) : 0), max(0, r[2] + (k === M ? 0.8 * sin(i * 2.3) : 0)) * s]; };
  for (const s of sides) { for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) q.face(shade(greens[k > 5 + sin(i * 0.9) ? 1 : 0], 0.9 + 0.1 * hash(i, k + s) + 0.07 * sin(i * 0.31 + k * 0.5 + s)), S(i, k, s), S(i + 1, k, s), S(i + 1, k + 1, s), S(i, k + 1, s));
    for (let j = 1; j < 7; j++) rope(q, 0xb6d96a, Array.from({ length: 7 }, (_, i) => { const u = i / 6 * 0.96, t = max(0, (j + 0.5 - u * 0.9) / 7), v = S(t * N, u * M, s); return [v[0], v[1] + 0.5, v[2]]; }), 0.8, 5); }
  rope(q, 0xc4d967, Array.from({ length: 17 }, (_, i) => { const v = along(mid, i / 16); return [v[0], v[1] + 0.6, 0]; }), 1.7, 7);
  for (let i = 0; i < 16; i++) { const t = 0.12 + 0.76 * hash(i, 1), v = S(t * N, (0.2 + 0.7 * hash(i, 2)) * M, i % 2 ? 1 : -1), r = 1 + 1.2 * hash(i, 3); orb(q, 0xd6f3f5, v[0], v[1] + 0.9, v[2], r, r * 0.6, r, 8, 5); }
  handle(q, true, 0xb2c563, wide);
}
/** すげ笠：放射の骨に、同心円に縫いとめた菅 */
export function fineHat(p, straw) {
  const q = via(fan(p)), N = 72, prof = [[0.6, 35], [9, 28.4], [20, 21], [31, 14], [42, 7], [50, 2], [53.4, -1.4]], H = (r) => { for (let k = 1; k < prof.length; k++) if (r <= prof[k][0]) { const a = prof[k - 1], b = prof[k]; return lerp(a[1], b[1], (r - a[0]) / (b[0] - a[0])); } return prof.at(-1)[1]; };
  for (let k = 1; k < prof.length; k++) for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, [r0, y0] = prof[k - 1], [r1, y1] = prof[k], j = (n) => (k === prof.length - 1 ? 1.4 * hash(n % N, 3) : 0), c = shade(straw[i % 2], 0.86 + 0.22 * hash(i, k)); q.face(c, P(a, r0, y0), P(a, r1 + j(i), y1), P(b, r1 + j(i + 1), y1), P(b, r0, y0)); q.face(0x8a5a2b, P(b, r0, y0 - 1.6), P(b, r1, y1 - 1.6), P(a, r1, y1 - 1.6), P(a, r0, y0 - 1.6)); }
  for (const r of [9, 16, 23, 30, 37, 44]) rope(q, 0xa9702f, Array.from({ length: 49 }, (_, i) => P(i / 48 * TAU, r, H(r) + 0.5 + 0.35 * (i % 2))), 0.62, 5);
  rope(q, 0xb77a34, Array.from({ length: 49 }, (_, i) => P(i / 48 * TAU, 52.4, -0.8)), 1.7, 7); orb(q, 0x98562b, 0, 35, 0, 4, 2.6, 4, 14, 7);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; rope(q, 0x7c4f26, [P(a, 5, 29), P(a, 28, 14), P(a, 51, -0.6)], 0.8, 5); }
  for (const y of [6, 12, 18, 24]) rope(q, y % 12 ? 0xb27a39 : 0xc98f48, Array.from({ length: 25 }, (_, i) => P(i / 24 * TAU, 14.6, y)), 3.1, 7);
}
/** 蓑：何段にも重ねた藁の束。bundle(i) は元の骨組み */
export function fineCape(p, bundle, straw) {
  const q = via(fan(p)), G = Array.from({ length: 11 }, (_, i) => bundle(i)), at = (u, t) => { const col = [0, 1, 2].map((k) => along(G.map((g) => g[k]), u)); const k = t * 2, a = col[k < 1 ? 0 : 1], b = col[k < 1 ? 1 : 2], f = k < 1 ? k : k - 1; return a.map((v, d) => lerp(v, b[d], f) + (d !== 1 && t > 0.3 ? 0 : 0)); };
  for (let i = 0; i < 40; i++) for (let k = 0; k < 8; k++) q.face(shade(0xa97334, 0.9 + 0.16 * hash(i, k)), at(i / 40, k / 8), at(i / 40, (k + 1) / 8), at((i + 1) / 40, (k + 1) / 8), at((i + 1) / 40, k / 8));
  [[0.02, 0.55], [0.3, 0.78], [0.55, 1.1]].forEach(([t0, t1], row) => { const n = 62; for (let i = 0; i < n; i++) { const u = (i + 0.5 * (row % 2)) / n, l = t1 - 0.12 * hash(i, row), O = (t) => { const v = at(Math.min(1, u + 0.012 * (hash(i, row + 7) - 0.5)), Math.min(1, t)), r = sqrt(v[0] ** 2 + v[2] ** 2) || 1, o = 1.6 + 2.6 * (t - t0) / (t1 - t0); return [v[0] * (1 + o / r), v[1] - max(0, t - 1) * 60, v[2] * (1 + o / r)]; }; rope(q, shade(straw[i % 2], 0.8 + 0.34 * hash(i, row + 3)), [O(t0), O((t0 + l) / 2), O(l)], 1.5, 4); } });
  for (const t of [0.05, 0.33, 0.58]) rope(q, 0x8d5a28, Array.from({ length: 31 }, (_, i) => { const v = at(i / 30, t), r = sqrt(v[0] ** 2 + v[2] ** 2) || 1; return [v[0] * (1 + 2.6 / r), v[1] + 0.4, v[2] * (1 + 2.6 / r)]; }), 1.2, 6);
}
/** 傘：張った布のたるみ・骨・受け骨・露先。clear は透明の深い傘 */
export function fineUmbrella(p, skinP, [dark, light, seam], trim, clear, wide) {
  const q = via(fan(p)), s = via(fan(skinP)), R = clear ? [[0, 0], [20, -2], [37, -9], [49, -19], [56, -30], [60, -43], [61, -55]] : [[0, 0], [18, -1.4], [37, -9], [53, -19], [66, -30]], K = clear ? 12 : 10, C = 8;
  const S = (i, k) => { const seg = i / C, f = seg - Math.floor(seg), a = seg * PI / 4, t = k / K, [r, y] = along(R, t), w = sin(f * PI), sag = (clear ? 0.03 : 0.075) * w * t; return P(a, r * (1 - sag - (clear ? 0 : 0.055 * w * t ** 5)), y + (clear ? 0 : (2.2 * t + 4.4 * t ** 6) * w)); };
  for (let i = 0; i < 8 * C; i++) for (let k = 0; k < K; k++) { const g = i / C | 0; s.face(clear ? (g % 2 ? 0xc1ecfa : 0x95d5f4) : shade(k === K - 1 ? seam : g % 2 ? light : dark, 0.95 + 0.08 * hash(i, k)), S(i, k), S(i, k + 1), S(i + 1, k + 1), S(i + 1, k)); }
  rope(q, trim, Array.from({ length: 8 * C + 1 }, (_, i) => S(i, K)), clear ? 1.3 : 0.8, 6);
  for (let i = 0; i < 8; i++) { const L = Array.from({ length: K + 1 }, (_, k) => S(i * C, k)), up = (v, d) => [v[0], v[1] + d, v[2]], e = L[K]; rope(q, clear ? 0xc2e1eb : seam, L.map((v) => up(v, 0.5)), 0.6, 5); rope(q, 0xaeb8c2, L.map((v) => up(v, -1.3)), 0.8, 6); orb(q, 0xd9dfe4, e[0], e[1] - 0.8, e[2], 1.7, 1.7, 1.7, 10, 6); if (!wide) rope(q, 0x9aa5b0, [[0, -36, 0], up(along(L, 0.55), -1.6)], 0.8, 5); }
  if (!wide) { orb(q, 0x59636e, 0, -36, 0, 4, 3.4, 4, 14, 7); rope(q, 0x59636e, [[0, -36, 0], [0, -46, 0]], 3, 10); }
  rope(q, 0xb9c3cc, [[0, -1, 0], [0, 6, 0], [0, 12, 0]], 1.6, 9); orb(q, trim, 0, 1, 0, 5, 1.6, 5, 16, 6); orb(q, 0xd9dfe4, 0, 12, 0, 1.9, 2.4, 1.9, 10, 6);
  if (!clear) { rope(q, seam, [P(0.1, 63, -28), P(0.14, 64, -36), P(0.1, 63, -43)], 1.4, 5); }
  handle(q, false, trim, wide);
}
export function fineDrop(p) { const n = 12, m = 9, c = [0xe1fbff, 0x99dafa, 0x75bbeb], A = (i, k) => { const t = k / m, r = 2.3 * sin(PI * t ** 0.62) * (1 - 0.25 * t); return P(i / n * TAU, k === m ? 0 : r, -2.6 + 8 * t); }; for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) p.face(c[k > 5 ? 0 : k > 2 ? 1 : 2], A(i, k), A(i + 1, k), A(i + 1, k + 1), A(i, k + 1)); }
