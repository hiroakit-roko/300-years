// 曲面の辺だけを、法線に沿って膨らませて割る。角ばりが画面で1画素を超えないようにするための仕上げ。
// 平らな面・はっきりした角は動かさない。辺ごとに決めるので、となりの面とのすき間もできない。
const { hypot, cos, round, min, max, PI } = Math;

/** g: index なしの形（1マス=1000）。deg までの折れ角を曲面とみなす。tol: 許す角ばり（単位は g と同じ） */
export function curve(g, deg = 48, tol = 0.75, passes = 3) {
  const src = g.attributes; if (g.index || g.groups.length || Object.keys(g.morphAttributes).length || src.position.count < 24) return g;
  const names = Object.keys(src), size = names.map((k) => src[k].itemSize); let A = names.map((k) => src[k].array), n = src.position.count, W = null, changed = false; const ip = names.indexOf('position'), iN = names.indexOf('normal'), lim = cos(deg * PI / 180);
  for (let pass = 0; pass < passes; pass++) {
    const P = A[ip], id = new Uint32Array(n), ids = new Map(); let V = 0;
    for (let i = 0; i < n; i++) { const k = ((round(P[i * 3] * 10) + 65536) * 131072 + round(P[i * 3 + 1] * 10) + 65536) * 131072 + round(P[i * 3 + 2] * 10) + 65536; let v = ids.get(k); if (v === undefined) ids.set(k, v = V++); id[i] = v; }
    if (!W) W = weigh(P, n, id, V, lim);
    const E = new Map(), at = (t, e) => { const i = t + e, j = t + (e + 1) % 3, a = id[i], b = id[j]; return a === b ? -1 : a < b ? a * V + b : b * V + a; };
    for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) {
      const i = (t + e) * 3, j = (t + (e + 1) % 3) * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], L = hypot(dx, dy, dz); if (L < tol * 8) continue;
      const u = dx * W[i] + dy * W[i + 1] + dz * W[i + 2], v = -(dx * W[j] + dy * W[j + 1] + dz * W[j + 2]); if (u * v < 0) continue; /* S字の辺はそのまま */
      const x = -(u * W[i] + v * W[j]) / 8, y = -(u * W[i + 1] + v * W[j + 1]) / 8, z = -(u * W[i + 2] + v * W[j + 2]) / 8, d = hypot(x, y, z); if (d < tol || d > L * 0.16) continue;
      const k = at(t, e); if (k < 0) continue; const o = E.get(k); if (!o || o[3] < d) E.set(k, [x, y, z, d]);
    }
    if (!E.size) break; changed = true;
    let m = 0; const cut = new Uint8Array(n / 3); for (let t = 0; t < n; t += 3) { let c = 0; for (let e = 0; e < 3; e++) if (E.has(at(t, e))) c |= 1 << e; cut[t / 3] = c; m += 1 + (c & 1) + (c >> 1 & 1) + (c >> 2); }
    const B = A.map((a, k) => new a.constructor(m * 3 * size[k])), Q = new Float32Array(m * 9); let o = 0;
    const put = (i, j, D) => { for (let k = 0; k < A.length; k++) { const s = size[k], a = A[k], b = B[k]; if (j < 0) for (let q = 0; q < s; q++) b[o * s + q] = a[i * s + q]; else if (names[k] === 'dl' || names[k].startsWith('skin')) for (let q = 0; q < s; q++) b[o * s + q] = a[i * s + q]; else if (k === iN) mix(a, i, j, b, o); else for (let q = 0; q < s; q++) b[o * s + q] = (a[i * s + q] + a[j * s + q]) / 2 + (k === ip ? D[q] : 0); } if (j < 0) for (let q = 0; q < 3; q++) Q[o * 3 + q] = W[i * 3 + q]; else mix(W, i, j, Q, o); o++; };
    for (let t = 0; t < n; t += 3) {
      const c = cut[t / 3], v = (e) => put(t + e % 3, -1), h = (e) => { e %= 3; const i = t + e, j = t + (e + 1) % 3; put(i, j, E.get(at(t, e))); };
      if (!c) { v(0); v(1); v(2); } else if (c === 7) { v(0); h(0); h(2); h(0); v(1); h(1); h(2); h(1); v(2); h(0); h(1); h(2); }
      else if (c === 1 || c === 2 || c === 4) { const e = c >> 1; v(e); h(e); v(e + 2); h(e); v(e + 1); v(e + 2); }
      else { const e = c === 3 ? 0 : c === 6 ? 1 : 2; /* 辺 e と e+1 を割る */ h(e); v(e + 1); h(e + 1); v(e); h(e); h(e + 1); v(e); h(e + 1); v(e + 2); }
    }
    A = B; W = Q; n = m * 3;
  }
  if (changed) names.forEach((k, q) => g.setAttribute(k, new src[k].constructor(A[q], size[q], src[k].normalized))); return g;
}
function mix(a, i, j, b, o) { const x = a[i * 3] + a[j * 3], y = a[i * 3 + 1] + a[j * 3 + 1], z = a[i * 3 + 2] + a[j * 3 + 2], l = (hypot(x, y, z) || 1) * 2 / ((hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]) + hypot(a[j * 3], a[j * 3 + 1], a[j * 3 + 2])) || 2); b[o * 3] = x / l; b[o * 3 + 1] = y / l; b[o * 3 + 2] = z / l; }
/** 大きな面ほど重く数えた法線。広い板のふちの面取りで、板まで膨らむのを防ぐ */
function weigh(P, n, id, V, lim) {
  const F = new Float32Array(n), S = new Float32Array(n / 3), W = new Float32Array(n * 3), head = new Int32Array(V).fill(-1), next = new Int32Array(n);
  for (let t = 0; t < n; t += 3) { const a = t * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z); S[t / 3] = l; F[t] = x / (l || 1); F[t + 1] = y / (l || 1); F[t + 2] = z / (l || 1); }
  for (let i = 0; i < n; i++) { next[i] = head[id[i]]; head[id[i]] = i; }
  for (let i = 0; i < n; i++) {
    const t = i - i % 3, a = F[t], b = F[t + 1], c = F[t + 2], G = [];
    for (let j = head[id[i]]; j >= 0; j = next[j]) { const u = j - j % 3, s = S[u / 3]; if (!s || F[u] * a + F[u + 1] * b + F[u + 2] * c <= lim) continue; const q = G.find((q) => q[0] * F[u] + q[1] * F[u + 1] + q[2] * F[u + 2] > 0.9994); if (q) q[3] = max(q[3], s); else G.push([F[u], F[u + 1], F[u + 2], s]); }
    let x = 0, y = 0, z = 0, big = 0; for (const q of G) big = max(big, q[3]); for (const q of G) { const w = (q[3] / big) ** 2; x += q[0] * w; y += q[1] * w; z += q[2] * w; } const l = hypot(x, y, z); if (l < 1e-6) { W[i * 3] = a; W[i * 3 + 1] = b; W[i * 3 + 2] = c; } else { W[i * 3] = x / l; W[i * 3 + 1] = y / l; W[i * 3 + 2] = z / l; }
  }
  return W;
}

/** 高さ y（各行の1番目）の順に並んだ断面を、行き過ぎのない曲線でつなぐ。yを渡すと、その高さの断面を返す */
export function sweep(rows) {
  const n = rows.length, w = rows[0].length, h = rows.slice(1).map((r, i) => r[1] - rows[i][1]);
  const m = rows.map((_, i) => Array.from({ length: w }, (_, k) => {
    const d = (j) => (rows[j + 1][k] - rows[j][k]) / h[j];
    if (i === 0) return d(0); if (i === n - 1) return d(n - 2);
    const a = d(i - 1), b = d(i); if (a * b <= 0) return 0;
    const p = 2 * h[i] + h[i - 1], q = h[i] + 2 * h[i - 1]; return (p + q) / (p / a + q / b);
  }));
  return (y) => {
    let i = 0; while (i < n - 2 && y > rows[i + 1][1]) i++;
    const s = h[i], t = Math.min(1, Math.max(0, (y - rows[i][1]) / s)), u = 1 - t;
    return rows[i].map((a, k) => k === 1 ? y : a * (1 + 2 * t) * u * u + m[i][k] * s * t * u * u + rows[i + 1][k] * t * t * (3 - 2 * t) - m[i + 1][k] * s * t * t * u);
  };
}
/** 断面の間を each 等分した高さの列 */
export const heights = (rows, each) => rows.slice(1).flatMap((r, i) => Array.from({ length: each }, (_, j) => rows[i][1] + (r[1] - rows[i][1]) * j / each)).concat(rows.at(-1)[1]);
