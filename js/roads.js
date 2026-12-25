// 道：開拓地が建つと、いちばん近い開拓地（か集落）と自動で結ばれる。
// 道は建物ではない（マスをふさがない）。盤面から毎回同じ形に決まるので、保存もしない。
// 建物・山を避けて道筋を探し、なめらかに曲げた線（pts）にする。水の上は木の橋になり、歩いて渡れる。
import { BUILDINGS as B, TERRAIN as T } from './data.js';

/** near 味方が速く歩ける、道からの距離（マス） / speed そのときの速さ / reach 建物に荷が届く距離 / home 集落のまわりで荷が届く距離 */
export const ROAD = { near: 1.5, speed: 1.2, reach: 2, home: 3.6 };
const NETS = new WeakMap();
const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
/** なだらかな濃淡（0〜1）。まっすぐ行けるところでも、道が少し寄り道する */
const soft = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return (h2(X, Y) * (1 - f) + h2(X + 1, Y) * f) * (1 - g) + (h2(X, Y + 1) * (1 - f) + h2(X + 1, Y + 1) * f) * g; };
const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const open = (d) => !!(d.bridge || d.gate || d.fixed || d.canal || d.claim);

/** 道のマスごとの通りにくさ。通れない所は Infinity */
function cost(s, i) {
  const t = s.terrain[i], b = s.b[i], x = i % s.w, y = (i / s.w) | 0;
  if (t === T.MOUNTAIN) return Infinity;
  if (b && !open(B[b.id]) && !(b.of && B[b.of].claim)) return 14;   /* 建物はよけて通る。囲まれて抜けられないときだけ、下をくぐる */
  if (t === T.WATER) return b ? 1.2 : 9;
  let c = 0.75 + soft(x * 0.45 + 7, y * 0.45 + 3) * 1.1 + (t === T.FOREST ? 1 : 0) + (b && B[b.id].canal ? 2 : 0) + (s.feat[i] === 8 /* FEAT.WONDER */ ? 12 : 0);   /* 名所はよけて通る */
  for (const g of s.gates || []) if (Math.hypot(g.x - x, g.y - y) < 3) c += 6;
  return c;
}
/** 道筋（マスの列）を、集落と開拓地を結ぶなめらかな線にする */
function curve(s, path, a, z, seed) {
  const n = path.length, raw = path.map((i) => [(i % s.w) + 0.5, ((i / s.w) | 0) + 0.5]);
  raw[0] = a; raw[n - 1] = z;
  let sm = raw.map((p) => p.slice());
  for (let k = 0; k < 7; k++) sm = sm.map((p, i) => (i && i < n - 1 ? [(sm[i - 1][0] + p[0] * 2 + sm[i + 1][0]) / 4, (sm[i - 1][1] + p[1] * 2 + sm[i + 1][1]) / 4] : p));
  /* くねり：線の左右へ、ゆるく振る。端はまっすぐ入る */
  const ph = h2(seed, 5) * 6.28, wig = sm.map((p, i) => { if (!i || i === n - 1) return p; const q = sm[i - 1], r = sm[i + 1], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1, k = Math.min(1, i / 2, (n - 1 - i) / 2) * 0.42 * Math.sin(ph + i * 1.15 + Math.sin(i * 0.6 + ph) * 0.7); return [p[0] - (dy / l) * k, p[1] + (dx / l) * k]; });
  const w = new Float32Array(n).fill(1), onPath = new Set(path);
  const free = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), i = Y * s.w + X; if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) return false; return onPath.has(i) || (s.terrain[i] !== T.WATER && s.terrain[i] !== T.MOUNTAIN && (!s.b[i] || open(B[s.b[i].id]))); };
  for (let round = 0; ; round++) {
    const c = raw.map((p, i) => [p[0] + (wig[i][0] - p[0]) * w[i], p[1] + (wig[i][1] - p[1]) * w[i]]), out = [];
    let hit = false;
    for (let i = 0; i < n - 1; i++) {
      const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(n - 1, i + 2)], m = 8;
      for (let k = 0; k < m; k++) {
        const t = k / m, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3);
        const x = f(0), y = f(1), dx = p2[0] - p1[0], dy = p2[1] - p1[1], l = Math.hypot(dx, dy) || 1;
        out.push([x, y]);
        /* 道幅の両端が建物や水にかかるなら、その前後だけ元の道筋へ戻す */
        if (round < 5 && (!free(x - (dy / l) * 0.22, y + (dx / l) * 0.22) || !free(x + (dy / l) * 0.22, y - (dx / l) * 0.22))) { hit = true; w[i] *= 0.5; w[i + 1] *= 0.5; }
      }
    }
    out.push(c[n - 1]);
    if (!hit || round >= 5) return out;
  }
}
/** 道の網。extra に [x,y] を渡すと、そこに開拓地を建てたときの網を返す（下見用） */
export function network(s, extra = null) {
  let sig = (s.mapVer || 0) * 31 + s.cx * 7 + s.cy;
  for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b) continue; const d = B[b.id]; sig = (Math.imul(sig, 33) + i * 4 + (d.claim ? 3 : d.bridge ? 2 : open(d) || (b.of && B[b.of].claim) ? 1 : 0)) | 0; }
  for (const c of s.claims || []) sig = (Math.imul(sig, 33) + c[0] * 131 + c[1]) | 0;
  for (const g of s.gates || []) sig = (Math.imul(sig, 33) + g.x * 131 + g.y) | 0;
  const old = NETS.get(s);
  if (!extra && old && old.sig === sig) return old;
  const W = s.w, N = W * s.h, home = [s.cx, s.cy], C = new Float32Array(N);
  for (let i = 0; i < N; i++) C[i] = cost(s, i);
  const at = new Map(), edges = [], want = new Map((s.claims || []).map((c) => [c[1] * W + c[0], c])), src = new Map();
  if (extra) want.set(extra[1] * W + extra[0], extra);
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) src.set((s.cy + dy) * W + s.cx + dx, [0, home]);
  while (want.size) {
    /* いまある網のどこからでも出発して、いちばん近い開拓地へ */
    const d = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [];
    const push = (i, v) => { heap.push([v, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    for (const [i, p] of src) { d[i] = p[0]; push(i, p[0]); }
    let goal = -1;
    while (heap.length) {
      const [v, i] = pop(); if (done[i]) continue; done[i] = 1;
      if (want.has(i)) { goal = i; break; }
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy, k] of D8) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= s.h || done[j] || C[j] === Infinity) continue; if (dx && dy && (C[y * W + nx] > 8 || C[ny * W + x] > 8)) continue; const c = want.has(j) ? 1 : C[j], nd = v + c * k; if (nd < d[j] - 1e-6) { d[j] = nd; prev[j] = i; push(j, nd); } }
    }
    if (goal < 0) break;   /* 山に囲まれて、つながらない */
    const path = [goal]; while (prev[path[0]] >= 0) path.unshift(prev[path[0]]);
    const node = want.get(goal), pts = curve(s, path, src.get(path[0])[1], [node[0] + 0.5, node[1] + 0.5], goal);
    want.delete(goal); src.set(goal, [0, [node[0] + 0.5, node[1] + 0.5]]);
    /* 線の通るマス（上下左右でつながるように拾う）と、そのマスでの線の位置と向き */
    let last = null; const put = (i, p, q) => { const c = [(i % W) + 0.5, ((i / W) | 0) + 0.5], e = Math.hypot(p[0] - c[0], p[1] - c[1]), o = at.get(i); if (!o || e < o.e) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; at.set(i, { x: p[0], y: p[1], dx: (q[0] - p[0]) / l, dy: (q[1] - p[1]) / l, e }); } };
    pts.forEach((p, k) => {
      const X = Math.floor(p[0]), Y = Math.floor(p[1]), i = Y * W + X, q = pts[k + 1] || [p[0] * 2 - pts[k - 1][0], p[1] * 2 - pts[k - 1][1]];
      if (last && last[0] !== X && last[1] !== Y) { const a = last[1] * W + X, b = Y * W + last[0]; put(C[a] <= C[b] ? a : b, p, q); }
      put(i, p, q); last = [X, Y];
    });
    const wet = pts.map((p) => { const i = Math.floor(p[1]) * W + Math.floor(p[0]), b = s.b[i]; return (s.terrain[i] === T.WATER && !(b && B[b.id].bridge)) || !!(b && B[b.id].canal); });
    edges.push({ key: pts.length + ':' + pts.filter((_, k) => k % 6 === 0).map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), pts, wet, to: node });
    for (const i of at.keys()) if (!src.has(i)) { const p = at.get(i); src.set(i, [1.5, [p.x, p.y]]); }
  }
  /* 線までの近さ（マスの真ん中から） */
  const near = new Float32Array(N).fill(99);
  for (const e of edges) for (let k = 0; k < e.pts.length; k += 2) { const [px, py] = e.pts[k], X = Math.floor(px), Y = Math.floor(py); for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = X + dx, y = Y + dy; if (x < 0 || y < 0 || x >= W || y >= s.h) continue; const v = Math.hypot(x + 0.5 - px, y + 0.5 - py), i = y * W + x; if (v < near[i]) near[i] = v; } }
  /* 集落から道づたいの歩数 + 1（0 は道でない）。集落の 4 マスが起点 */
  const step = new Uint16Array(N), q = [];
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const i = (s.cy + dy) * W + s.cx + dx; step[i] = 1; q.push(i); }
  const homeN = new Set(q);
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; for (const [dx, dy] of D4) { const j = (y + dy) * W + x + dx; if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= s.h || step[j] || !at.has(j)) continue; step[j] = step[i] + 1; q.push(j); } }
  const tiles = q.filter((i) => !homeN.has(i));
  const net = { sig, edges, at, near, step, tiles, home: homeN };
  if (!extra) NETS.set(s, net);
  return net;
}
/** 道が通るマスか（集落の 4 マスは含まない） */
export const isRoad = (s, i) => { const n = network0(s); return n.step[i] > 1; };
const network0 = (s) => NETS.get(s) || network(s);
export const roads = network0;
/** 道の橋がかかっている水のマスか */
export const decked = (s, i) => s.terrain[i] === T.WATER && network0(s).step[i] > 1;
/** 道の近く（味方が速く歩ける）か。x,y は小数の位置 */
export const byRoad = (s, x, y) => { const X = Math.floor(x), Y = Math.floor(y); return X >= 0 && Y >= 0 && X < s.w && Y < s.h && network0(s).near[Y * s.w + X] <= ROAD.near; };
