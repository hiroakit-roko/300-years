// 遠景用の形を作る裏方（Web Worker）。平らな所の余分な面を、形・色の境目・輪郭を守ったまま畳む。
// 辺を端の頂点へ寄せていく方式（二次誤差）。元の頂点だけを使うので、色や質感の座標はそのまま正しい。

/** A: {名前:{a:配列,w:要素数}}、I: 面の頂点番号、G: [始まり,数,材質]の並び、eps: 許すずれ。戻り値は {src:残す頂点, idx, groups} */
export function simplify(A, I, G, eps) {
  const P = A.position.a, V = P.length / 3, nt0 = I.length / 3 | 0, names = Object.keys(A), pq = 40 / eps;   /* 許すずれの 1/40 より近い点は同じ場所 */
  /* 同じ場所（pos）と、同じ場所かつ同じ見た目（wedge）を1つにまとめる */
  const rest = names.filter((n) => n !== 'position'), weld = (rows, w) => {   /* rows: 頂点ごとに w 個の整数。同じ並びに同じ番号を振る */
    let cap = 1024; while (cap < V * 2) cap *= 2; const tab = new Int32Array(cap).fill(-1), to = new Int32Array(V), first = [];
    for (let i = 0; i < V; i++) { let h = 2166136261; for (let j = 0; j < w; j++) { h = Math.imul(h ^ rows[i * w + j], 16777619); h ^= h >>> 13; } h &= cap - 1; for (;;) { const o = tab[h]; if (o < 0) { tab[h] = first.length; to[i] = first.length; first.push(i); break; } const f = first[o]; let eq = true; for (let j = 0; j < w; j++) if (rows[f * w + j] !== rows[i * w + j]) { eq = false; break; } if (eq) { to[i] = o; break; } h = (h + 1) & (cap - 1); } }
    return [to, first]; };
  const rp = new Int32Array(V * 3); for (let i = 0; i < V * 3; i++) rp[i] = Math.round(P[i] * pq); const [pos, pf] = weld(rp, 3);
  const rw = 1 + rest.reduce((n, k) => n + A[k].w, 0), rr = new Int32Array(V * rw); { let o = 1; for (let i = 0; i < V; i++) rr[i * rw] = pos[i]; for (const n of rest) { const { a, w } = A[n], k = n === 'normal' ? 24 : n === 'color' ? 200 : n === 'dl' ? 2000 : 1000; for (let i = 0; i < V; i++) for (let j = 0; j < w; j++) rr[i * rw + o + j] = Math.round(a[i * w + j] * k); o += w; } } const [wed, wf] = weld(rr, rw);
  const np = pf.length, X = new Float64Array(np * 3), wp = new Int32Array(wf.length); for (let i = 0; i < np; i++) for (let j = 0; j < 3; j++) X[i * 3 + j] = P[pf[i] * 3 + j]; for (let i = 0; i < wf.length; i++) wp[i] = pos[wf[i]];
  const T = new Int32Array(nt0 * 3), tg = new Uint8Array(nt0); let nt = 0;
  G.forEach(([s, n], g) => { for (let t = s, e = Math.min(I.length, s + n); t + 2 < e; t += 3) { const a = wed[I[t]], b = wed[I[t + 1]], c = wed[I[t + 2]]; if (wp[a] === wp[b] || wp[b] === wp[c] || wp[a] === wp[c]) continue; T[nt * 3] = a; T[nt * 3 + 1] = b; T[nt * 3 + 2] = c; tg[nt++] = g; } });
  const start = nt, Q = new Float64Array(np * 11);   /* 対称行列10 + 重み */
  const plane = (p, a, b, c, d, w) => { const o = p * 11; Q[o] += a * a * w; Q[o + 1] += a * b * w; Q[o + 2] += a * c * w; Q[o + 3] += a * d * w; Q[o + 4] += b * b * w; Q[o + 5] += b * c * w; Q[o + 6] += b * d * w; Q[o + 7] += c * c * w; Q[o + 8] += c * d * w; Q[o + 9] += d * d * w; Q[o + 10] += w; };
  const nrm = (a, b, c) => { const ax = X[a * 3], ay = X[a * 3 + 1], az = X[a * 3 + 2], ux = X[b * 3] - ax, uy = X[b * 3 + 1] - ay, uz = X[b * 3 + 2] - az, vx = X[c * 3] - ax, vy = X[c * 3 + 1] - ay, vz = X[c * 3 + 2] - az; N[0] = uy * vz - uz * vy; N[1] = uz * vx - ux * vz; N[2] = ux * vy - uy * vx; return Math.hypot(N[0], N[1], N[2]); }, N = [0, 0, 0];
  /* 辺の表：ea,eb=端（見た目つき）、ec=面の数（1000以上は色や向きの切れ目）、et=面 */
  let ecap = 1024; while (ecap < nt * 3) ecap *= 2; const eh = new Int32Array(ecap), ea = new Int32Array(nt * 3), eb = new Int32Array(nt * 3), ec = new Int32Array(nt * 3), et = new Int32Array(nt * 3); let ne = 0;
  const edges = () => { let cap = 1024; while (cap < nt * 3) cap *= 2; eh.fill(-1, 0, cap); ne = 0; for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { let wa = T[t * 3 + k], wb = T[t * 3 + (k + 1) % 3]; if (wp[wa] > wp[wb]) { const x = wa; wa = wb; wb = x; } const a = wp[wa], b = wp[wb]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ (h >>> 15)) & (cap - 1); for (;;) { const e = eh[h]; if (e < 0) { eh[h] = ne; ea[ne] = wa; eb[ne] = wb; ec[ne] = 1; et[ne++] = t; break; } if (wp[ea[e]] === a && wp[eb[e]] === b) { ec[e]++; if (ea[e] !== wa || eb[e] !== wb) ec[e] += 1000; break; } h = (h + 1) & (cap - 1); } } };
  for (let t = 0; t < nt; t++) { const a = wp[T[t * 3]], b = wp[T[t * 3 + 1]], c = wp[T[t * 3 + 2]], L = nrm(a, b, c); if (L < 1e-14) continue; const x = N[0] / L, y = N[1] / L, z = N[2] / L, d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]); for (const p of [a, b, c]) plane(p, x, y, z, d, L); }
  /* 縁と、色や向きの切れ目は、線からずれないように立てた面でも量る */
  edges(); for (let e = 0; e < ne; e++) { if (ec[e] === 2) continue; const t = et[e], a = wp[ea[e]], b = wp[eb[e]], L = nrm(wp[T[t * 3]], wp[T[t * 3 + 1]], wp[T[t * 3 + 2]]); if (L < 1e-14) continue; const dx = X[b * 3] - X[a * 3], dy = X[b * 3 + 1] - X[a * 3 + 1], dz = X[b * 3 + 2] - X[a * 3 + 2], len = Math.hypot(dx, dy, dz); let x = dy * N[2] - dz * N[1], y = dz * N[0] - dx * N[2], z = dx * N[1] - dy * N[0]; const m = Math.hypot(x, y, z); if (m < 1e-14) continue; x /= m; y /= m; z /= m; const d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]), w = len * len * (ec[e] === 1 ? 4 : 2); plane(a, x, y, z, d, w); plane(b, x, y, z, d, w); }
  const cost = (u, v) => { const o = u * 11, r = v * 11, x = X[v * 3], y = X[v * 3 + 1], z = X[v * 3 + 2], g = (i) => Q[o + i] + Q[r + i], w = g(10); return w <= 0 ? 0 : Math.max(0, (g(0) * x * x + g(4) * y * y + g(7) * z * z + 2 * (g(1) * x * y + g(2) * x * z + g(5) * y * z + g(3) * x + g(6) * y + g(8) * z) + g(9)) / w); };
  const nA = A.normal && A.normal.a, ndot = (a, b) => { if (!nA) return 1; const i = wf[a] * 3, j = wf[b] * 3; return nA[i] * nA[j] + nA[i + 1] * nA[j + 1] + nA[i + 2] * nA[j + 2]; };
  /* 頂点の色（まだら模様など）のずれも、畳むたびに積み上げて量る。目の感じ方に合わせて平方根で比べる */
  const cA = A.color && A.color.a, cw = A.color && A.color.w, cdiff = (a, b) => { if (!cA) return 0; let d = 0; for (let j = 0; j < 3; j++) d = Math.max(d, Math.abs(Math.sqrt(Math.max(0, cA[wf[a] * cw + j])) - Math.sqrt(Math.max(0, cA[wf[b] * cw + j])))); return d; }, cerr = new Float32Array(np), CMAX = 0.07;
  const lim = eps * eps, head = new Int32Array(np + 1), touched = new Uint8Array(np), to = new Int32Array(wf.length);
  for (let pass = 0; pass < 24; pass++) {
    head.fill(0); for (let i = 0; i < nt * 3; i++) head[wp[T[i]] + 1]++; for (let i = 0; i < np; i++) head[i + 1] += head[i]; const fill = head.slice(0, np), adj = new Int32Array(nt * 3); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) adj[fill[wp[T[t * 3 + k]]]++] = t;
    const cand = []; edges(); for (let e = 0; e < ne; e++) { const a = wp[ea[e]], b = wp[eb[e]], ca = cost(a, b), cb = cost(b, a), c = Math.min(ca, cb); if (c <= lim) cand.push([c, ca <= cb ? a : b, ca <= cb ? b : a, Math.max(ca, cb) <= lim]); }
    if (!cand.length) break; cand.sort((a, b) => a[0] - b[0]); touched.fill(0); for (let i = 0; i < to.length; i++) to[i] = i; let done = 0;
    const tryOne = (u, v) => {
      const s = head[u], e = head[u + 1], map = []; for (let i = s; i < e; i++) { const t = adj[i] * 3; let wu = -1, wv = -1; for (let k = 0; k < 3; k++) { const w = T[t + k]; if (wp[w] === u) wu = w; else if (wp[w] === v) wv = w; } if (wv < 0) continue; let f = false; for (const m of map) if (m[0] === wu) { if (m[1] !== wv) return false; f = true; } if (!f) { if (ndot(wu, wv) < 0.7 || cerr[u] + cdiff(wu, wv) > CMAX) return false; map.push([wu, wv]); } }
      if (!map.length) return false;
      for (let i = s; i < e; i++) { const t = adj[i] * 3; let wu = -1, has = false, k0 = 0; for (let k = 0; k < 3; k++) { const w = T[t + k]; if (wp[w] === u) { wu = w; k0 = k; } else if (wp[w] === v) has = true; } if (!map.some((m) => m[0] === wu)) return false; if (has) continue;
        const a = wp[T[t + (k0 + 1) % 3]], b = wp[T[t + (k0 + 2) % 3]], L0 = nrm(u, a, b), x = N[0], y = N[1], z = N[2], L1 = nrm(v, a, b); if (L1 < 1e-14 || (L0 > 1e-14 && x * N[0] + y * N[1] + z * N[2] < 0.5 * L0 * L1)) return false; }
      let ce = cerr[u]; for (const [a, b] of map) { to[a] = b; ce = Math.max(ce, cerr[u] + cdiff(a, b)); } cerr[v] = Math.max(cerr[v], ce); for (let i = s; i < e; i++) { const t = adj[i] * 3; for (let k = 0; k < 3; k++) touched[wp[T[t + k]]] = 1; } touched[u] = touched[v] = 1; for (let i = 0; i < 11; i++) Q[v * 11 + i] += Q[u * 11 + i]; return true;
    };
    for (const [, u, v, both] of cand) { if (touched[u] || touched[v]) continue; if (tryOne(u, v) || (both && tryOne(v, u))) done++; }
    if (!done) break; const was = nt; let n = 0; for (let t = 0; t < nt; t++) { const a = to[T[t * 3]], b = to[T[t * 3 + 1]], c = to[T[t * 3 + 2]]; if (wp[a] === wp[b] || wp[b] === wp[c] || wp[a] === wp[c]) continue; T[n * 3] = a; T[n * 3 + 1] = b; T[n * 3 + 2] = c; tg[n++] = tg[t]; } nt = n; if (was - nt < was * 0.012) break;
  }
  const ids = new Map(), src = [], idx = new Uint32Array(nt * 3), out = []; let o = 0;
  G.forEach(([, , m], g) => { const s = o; for (let t = 0; t < nt; t++) if (tg[t] === g) for (let k = 0; k < 3; k++) { const w = T[t * 3 + k]; let i = ids.get(w); if (i === undefined) { ids.set(w, i = src.length); src.push(wf[w]); } idx[o++] = i; } out.push([s, o - s, m]); });
  return { src: Uint32Array.from(src), idx, groups: out, start, end: nt };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: d }) => { let r = null; try { r = simplify(d.A, d.I, d.G, d.eps); } catch { /* 作れなければ元の形のまま */ } self.postMessage({ id: d.id, r }, r ? [r.src.buffer, r.idx.buffer] : []); };
