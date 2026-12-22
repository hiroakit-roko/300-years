// なびく布：曲面に沿って細かく割り、模様も同じ曲面に浮かせずに重ねる
import { rope, shade } from './fine.js';
const { max, min, abs } = Math;
/** f(色, 点の配列) へ、四隅 A→B→C→D（xy）の布を n×m に割って張る。Z(x,y) が布のうねり、off が重ねの厚み。両面 */
export function sheet(f, c, [A, B, C, D], n, m, Z, off = 0) {
  if ((B[0] + C[0] - A[0] - D[0]) * (C[1] + D[1] - A[1] - B[1]) - (B[1] + C[1] - A[1] - D[1]) * (C[0] + D[0] - A[0] - B[0]) < 0) { [A, D] = [D, A]; [B, C] = [C, B]; }
  const at = (i, j, o) => { const u = i / n, v = j / m, q = [0, 1].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v); return [q[0], q[1], Z(q[0], q[1]) + o]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = at(i, j, off), b = at(i + 1, j, off), d = at(i + 1, j + 1, off), e = at(i, j + 1, off), k = max(-0.16, min(0.16, (b[2] - a[2]) / (abs(b[0] - a[0]) + 1e-3) * 0.3)), col = shade(c, 1 - k); f(col, [a, b, d, e]); f(shade(col, 0.9), [at(i, j + 1, -off), at(i + 1, j + 1, -off), at(i + 1, j, -off), at(i, j, -off)]); }
}
/** 布の縁のかがり */
export const hem = (f, c, P, Z, r = 1.6) => { const Q = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 10; j++) { const t = j / 10, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, y = P[i][1] + (P[i + 1][1] - P[i][1]) * t; Q.push([x, y, Z(x, y)]); } const l = P.at(-1); Q.push([l[0], l[1], Z(...l)]); rope({ hard: true, face: (k, ...v) => f(k, v) }, c, Q, r, 5); };
/** 角の丸い盾の輪郭。頂点の間を Catmull-Rom でつなぐ */
export function closed(P, k = 6) { const n = P.length, o = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const t = j / k, [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]; o.push(b.map((_, e) => b[e] + 0.5 * t * (c[e] - a[e] + t * (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e] + t * (3 * (b[e] - c[e]) + d[e] - a[e]))))); } return o; }
/** 中身の重みでつぶれた布袋。口は両端で縛る。hard な face(c,...点) を持つ相手へ描く */
export function bag(q, c, x, y, z, w, d, h) { const e = (u) => Math.sign(u) * abs(u) ** 0.62, n = 26, m = 10, at = (k, j) => { const v = Math.PI * (k / m - 0.5), g = j / n * Math.PI * 2, r = max(0.02, Math.cos(v)) ** 0.5; return [x + w * e(Math.sin(g)) * r, max(y, y + h * (0.46 + 0.54 * Math.sin(v)) + h * 0.04 * Math.sin(g * 3 + x) * Math.cos(v)), z + d * e(Math.cos(g)) * r]; }; for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) q.face(shade(c, 0.95 + 0.07 * Math.sin(j * 0.5 + k * 0.6 + x)), at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)); for (const s of [-1, 1]) rope(q, shade(c, 0.66), [-1, -0.4, 0.4, 1].map((u) => [x + s * (w * 0.985 - 3 * u * u), y + h * 0.5 + 4 * u, z + u * d * 0.5]), h * 0.045, 5); }
const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 丸太。z0→z1 に寝かせる。half は半割（平らな面が下）。樹皮の溝と、年輪・割れの入った木口 */
export function log(q, x, y, z0, z1, r, bark, wood, seed = 0, half = false) {
  const n = 26, R = (z, k) => Array.from({ length: n }, (_, j) => { const a = half ? -Math.PI / 2 + Math.PI * j / (n - 1) : j / n * Math.PI * 2, o = r * k * (1 + 0.045 * Math.sin(a * 3 + seed) + 0.03 * Math.sin(a * 9 + z * 0.03 + seed)); return [x + o * Math.sin(a), y + o * Math.cos(a) * (half ? 1.5 : 1), z]; });
  const Z = [0, 0.012, 0.2, 0.45, 0.7, 0.985, 1].map((t) => z0 + (z1 - z0) * t), S = Z.map((z, k) => R(z, k === 0 || k === 6 ? 0.94 : 1 + 0.03 * Math.sin(k * 2 + seed)));
  for (let k = 0; k < 6; k++) for (let j = 0; j < n; j++) { const i = (j + 1) % n; q.face(half && i === 0 ? shade(wood, 0.86) : shade(bark, 0.8 + 0.38 * rnd(j, seed)), S[k][j], S[k + 1][j], S[k + 1][i], S[k][i]); }
  for (const [z, s] of [[z1, 1], [z0, -1]]) for (let k = 0; k < 7; k++) { const a = R(z + s * 0.4, 0.94 * k / 7), b = R(z + s * 0.4, 0.94 * (k + 1) / 7); for (let j = 0; j < n; j++) { const i = (j + 1) % n, crack = j === Math.floor(rnd(seed, 3) * 20) + 2 && k > 1, v = [a[j], b[j], b[i], a[i]], c = shade(wood, k === 6 ? 0.55 : crack ? 0.45 : k % 2 ? 1.04 : 0.84); q.face(c, ...(s > 0 ? v.reverse() : v)); } }
}
