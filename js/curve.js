// 曲面の辺だけを、法線に沿って膨らませて割る。角ばりが画面で1画素を超えないようにするための仕上げ。
// 平らな面・はっきりした角は動かさない。辺ごとに決めるので、となりの面とのすき間もできない。
const { sqrt, cos, round, PI } = Math;

/** 同じ場所（0.1刻み）の頂点に同じ番号を振る。番号は出てきた順。戻り値 [番号の列, 種類の数] */
export function weld(P, n) {
  let cap = 64; while (cap < n * 2) cap *= 2; const slot = new Int32Array(cap).fill(-1), id = new Int32Array(n), K = new Int32Array(n * 3), m = cap - 1; let V = 0;
  for (let i = 0; i < n; i++) {
    const x = round(P[i * 3] * 10), y = round(P[i * 3 + 1] * 10), z = round(P[i * 3 + 2] * 10); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ h >>> 15) & m;
    for (;;) { const v = slot[h]; if (v < 0) { slot[h] = id[i] = V; K[V * 3] = x; K[V * 3 + 1] = y; K[V * 3 + 2] = z; V++; break; } if (K[v * 3] === x && K[v * 3 + 1] === y && K[v * 3 + 2] === z) { id[i] = v; break; } h = h + 1 & m; }
  }
  return [id, V];
}
/** g: index なしの形（1マス=1000）。deg までの折れ角を曲面とみなす。tol: 許す角ばり（単位は g と同じ） */
export function curve(...a) { const g = curveSteps(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** curve と同じ計算を、途中で何度か手を離しながら進める（画面を止めないため） */
export function* curveSteps(g, deg = 48, tol = 0.75, passes = 3) {
  const src = g.attributes; if (g.index || g.groups.length || Object.keys(g.morphAttributes).length || src.position.count < 24) return g;
  const names = Object.keys(src), size = names.map((k) => src[k].itemSize), ip = names.indexOf('position'), lim = cos(deg * PI / 180);
  const how = names.map((k) => (k === 'dl' || k.startsWith('skin') ? 0 : k === 'normal' ? 1 : k === 'position' ? 3 : 2));   /* 割った点の値：0=片方の写し 1=向きの平均 2=平均 3=平均＋膨らみ */
  let A = names.map((k) => src[k].array), n = src.position.count, W = null, changed = false;
  for (let pass = 0; pass < passes; pass++) {
    const P = A[ip], [id, V] = weld(P, n); yield; if (!W) { W = weigh(P, n, id, V, lim); yield; }
    /* 膨らませる辺：D に [ずれ3つ, 大きさ]。両端の番号の組で引く */
    let D = new Float64Array(1024), ne = 0, cap = 256, slot = new Int32Array(cap).fill(-1), lo = new Int32Array(256), hi = new Int32Array(256);
    const find = (a, b) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ h >>> 15) & cap - 1; for (;;) { const v = slot[h]; if (v < 0) return -1 - h; if (lo[v] === a && hi[v] === b) return v; h = h + 1 & cap - 1; } };
    for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) {
      const p = t + e, r = e === 2 ? t : p + 1, i = p * 3, j = r * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], L = sqrt(dx * dx + dy * dy + dz * dz); if (L < tol * 8) continue;
      const u = dx * W[i] + dy * W[i + 1] + dz * W[i + 2], v = -(dx * W[j] + dy * W[j + 1] + dz * W[j + 2]); if (u * v < 0) continue; /* S字の辺はそのまま */
      const x = -(u * W[i] + v * W[j]) / 8, y = -(u * W[i + 1] + v * W[j + 1]) / 8, z = -(u * W[i + 2] + v * W[j + 2]) / 8, d = sqrt(x * x + y * y + z * z); if (d < tol || d > L * 0.16) continue;
      let a = id[p], b = id[r]; if (a === b) continue; if (a > b) { const q = a; a = b; b = q; } let k = find(a, b);
      if (k < 0) {
        slot[-1 - k] = ne; k = ne++; lo[k] = a; hi[k] = b;
        if (ne === lo.length) { const q = (o) => { const w = new o.constructor(o.length * 2); w.set(o); return w; }; lo = q(lo); hi = q(hi); D = q(D); }
        if (ne * 2 > cap) { cap *= 2; slot = new Int32Array(cap).fill(-1); for (let q = 0; q < ne; q++) slot[-1 - find(lo[q], hi[q])] = q; }
      } else if (!(D[k * 4 + 3] < d)) continue;
      D[k * 4] = x; D[k * 4 + 1] = y; D[k * 4 + 2] = z; D[k * 4 + 3] = d;
    }
    if (!ne) break; changed = true; yield;
    let m = 0; const cut = new Uint8Array(n / 3), of = new Int32Array(n);
    for (let t = 0; t < n; t += 3) { let c = 0; for (let e = 0; e < 3; e++) { const a = id[t + e], b = id[e === 2 ? t : t + e + 1], k = a === b ? -1 : a < b ? find(a, b) : find(b, a); of[t + e] = k; if (k >= 0) c |= 1 << e; } cut[t / 3] = c; m += 1 + (c & 1) + (c >> 1 & 1) + (c >> 2); }
    /* 先に、できあがりの各点の元（もとの点か、割った辺）を並べ、属性ごとにまとめて書く */
    const from = new Int32Array(m * 3), to = new Int32Array(m * 3); let o = 0; const v = (t, e) => { from[o] = t + e % 3; to[o++] = -1; }, h = (t, e) => { e %= 3; from[o] = t + e; to[o++] = t + (e + 1) % 3; };
    for (let t = 0; t < n; t += 3) {
      const c = cut[t / 3];
      if (!c) { from[o] = t; to[o++] = -1; from[o] = t + 1; to[o++] = -1; from[o] = t + 2; to[o++] = -1; } else if (c === 7) { v(t, 0); h(t, 0); h(t, 2); h(t, 0); v(t, 1); h(t, 1); h(t, 2); h(t, 1); v(t, 2); h(t, 0); h(t, 1); h(t, 2); }
      else if (c === 1 || c === 2 || c === 4) { const e = c >> 1; v(t, e); h(t, e); v(t, e + 2); h(t, e); v(t, e + 1); v(t, e + 2); }
      else { const e = c === 3 ? 0 : c === 6 ? 1 : 2; /* 辺 e と e+1 を割る */ h(t, e); v(t, e + 1); h(t, e + 1); v(t, e); h(t, e); h(t, e + 1); v(t, e); h(t, e + 1); v(t, e + 2); }
    }
    yield; const B = []; for (const [k, a] of A.entries()) { B.push(((a, k) => {
      const s = size[k], b = new a.constructor(o * s), w = how[k]; if (w === 1) { turnMid(a, b, from, to, o); return b; }
      for (let q = 0, z = 0; q < o; q++) { const i = from[q] * s, j = to[q]; if (j < 0 || !w) for (let c = 0; c < s; c++) b[z++] = a[i + c]; else { const J = j * s, d = w === 3 ? of[from[q]] * 4 : 0; for (let c = 0; c < s; c++) b[z++] = (a[i + c] + a[J + c]) / 2 + (w === 3 ? D[d + c] : 0); } }
      return b;
    })(a, k)); yield; } A = B;
    const Q = new Float32Array(o * 3); turnMid(W, Q, from, to, o); W = Q; n = o;
  }
  if (changed) names.forEach((k, q) => g.setAttribute(k, new src[k].constructor(A[q], size[q], src[k].normalized))); return g;
}
/** 向きの列：もとの点は写し、割った点は両端の向きの間（長さは両端の平均） */
function turnMid(a, b, from, to, m) {
  for (let o = 0; o < m; o++) {
    const i = from[o] * 3, z = o * 3; if (to[o] < 0) { b[z] = a[i]; b[z + 1] = a[i + 1]; b[z + 2] = a[i + 2]; continue; }
    const j = to[o] * 3, p = a[i], q = a[i + 1], r = a[i + 2], u = a[j], v = a[j + 1], w = a[j + 2], x = p + u, y = q + v, s = r + w, l = (sqrt(x * x + y * y + s * s) || 1) * 2 / ((sqrt(p * p + q * q + r * r) + sqrt(u * u + v * v + w * w)) || 2); b[z] = x / l; b[z + 1] = y / l; b[z + 2] = s / l;
  }
}
/** 大きな面ほど重く数えた法線。広い板のふちの面取りで、板まで膨らむのを防ぐ */
function weigh(P, n, id, V, lim) {
  const F = new Float32Array(n), S = new Float32Array(n / 3), W = new Float32Array(n * 3), head = new Int32Array(V).fill(-1), next = new Int32Array(n); let G = new Float64Array(256);
  for (let t = 0; t < n; t += 3) { const a = t * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = sqrt(x * x + y * y + z * z); S[t / 3] = l; F[t] = x / (l || 1); F[t + 1] = y / (l || 1); F[t + 2] = z / (l || 1); }
  for (let i = 0; i < n; i++) { next[i] = head[id[i]]; head[id[i]] = i; }
  for (let i = 0; i < n; i++) {
    const t = i - i % 3, a = F[t], b = F[t + 1], c = F[t + 2]; let m = 0;
    for (let j = head[id[i]]; j >= 0; j = next[j]) {
      const u = j - j % 3, s = S[u / 3], p = F[u], q = F[u + 1], r = F[u + 2]; if (!s || p * a + q * b + r * c <= lim) continue; let k = 0; while (k < m && !(G[k] * p + G[k + 1] * q + G[k + 2] * r > 0.9994)) k += 4;
      if (k < m) { if (G[k + 3] < s) G[k + 3] = s; } else { if (m === G.length) { const w = new Float64Array(m * 2); w.set(G); G = w; } G[m] = p; G[m + 1] = q; G[m + 2] = r; G[m + 3] = s; m += 4; }
    }
    let x = 0, y = 0, z = 0, big = 0; for (let k = 3; k < m; k += 4) if (G[k] > big) big = G[k]; for (let k = 0; k < m; k += 4) { const e = G[k + 3] / big, w = e * e; x += G[k] * w; y += G[k + 1] * w; z += G[k + 2] * w; } const l = sqrt(x * x + y * y + z * z); if (l < 1e-6) { W[i * 3] = a; W[i * 3 + 1] = b; W[i * 3 + 2] = c; } else { W[i * 3] = x / l; W[i * 3 + 1] = y / l; W[i * 3 + 2] = z / l; }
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
/** 産業の集会所の丸屋根。[半径, 高さ] の列（1マス=1000）。屋根と、その上の骨が同じ曲線を使う */
export const DOME = (() => { const R = [[245, 1711], [218, 1813], [161, 1891], [64, 1947]], o = []; const at = sweep(R.map(([r, y]) => [r * r, y])); for (let i = 0; i <= 16; i++) { const y = 1711 + 236 * (1 - (1 - i / 16) ** 1.5); o.push([Math.sqrt(at(Math.min(1947, y))[0]), y]); } return o; })();
