// 人のからだ。Blender（MPFB / MakeHuman、CC0）で作った人体の形を読み込み、関節・指・表情を動かせるように組み立てる。
// 全員が同じ面のつながりと重みを使い、形だけが人ごとに違う。座標はメートル、+Z が正面、+X が本人の左。
import * as THREE from 'three';
import { HI, T, detail } from './detail.js';

const { sin, cos, PI, exp, abs, min, max, hypot, sqrt, round, floor, atan2, acos } = Math, TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const rnd = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };

// ---------- 読み込み ----------
let D = null;
const SECT = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array };
export const ready = () => !!D;
export const loadHumans = (() => { let p; return () => (p ||= fetch(new URL('../models/people.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error('people.bin ' + r.status); return r.arrayBuffer(); }).then((b) => {
  const n = new DataView(b).getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), at = 8 + n, get = (k) => { const [o, c, t] = h.sec[k]; return new SECT[t](b, at + o, c); };
  D = { n: h.n, q: h.q, joints: h.joints, people: h.people, get, quads: get('quads'), si: get('si'), sw: get('sw'), mask: get('mask') }; D.jx = Object.fromEntries(D.joints.map((j, i) => [j, i])); return D; })); })();

/** 頂点の番号の範囲：からだ・舌・目・まつ毛・歯・服の下地 */
export const RANGE = { body: [0, 13379], tongue: [13380, 13605], eyeL: [14598, 14669], eyeR: [14670, 14741], lashL: [14742, 14866], lashR: [14867, 14991], teethLo: [14992, 15059], teethUp: [15060, 15127], tights: [15328, 18001], skirt: [18002, 18721], hair: [18722, 19149] };
export const MASK = { lips: 1, nails: 2, toenails: 4, ears: 8, scalp: 16, nipple: 32 };

// ---------- 面をなめらかに割る（Catmull-Clark） ----------
const topo = new Map();
/** 範囲 name の面を lv 回割った、つながりと「元の頂点の混ぜ方」 */
export function topology(name, lv) {
  const key = name + lv; if (topo.has(key)) return topo.get(key); let out;
  if (!lv) {
    const [a, b] = RANGE[name], Q = D.quads, map = new Int32Array(D.n).fill(-1), ids = [], quads = []; for (let i = 0; i < Q.length; i += 4) { if (Q[i] < a || Q[i] > b) continue; for (let k = 0; k < 4; k++) { const v = Q[i + k]; if (map[v] < 0) { map[v] = ids.length; ids.push(v); } quads.push(map[v]); } }
    const n = ids.length, st = new Uint32Array(n + 1); for (let i = 0; i <= n; i++) st[i] = i; out = { n, quads: Uint32Array.from(quads), st, ix: Uint32Array.from(ids), w: new Float32Array(n).fill(1) };
  } else {
    const P = topology(name, lv - 1), { n, quads: Q } = P, nf = Q.length / 4, E = new Map(), ends = [], ef = [], vn = new Uint16Array(n), corner = (f) => { const c = [Q[f * 4], Q[f * 4 + 1], Q[f * 4 + 2]]; if (Q[f * 4 + 3] !== c[2]) c.push(Q[f * 4 + 3]); return c; };
    const vf = Array.from({ length: n }, () => []), ve = Array.from({ length: n }, () => []);
    const edge = (a, b, f) => { const k = a < b ? a * n + b : b * n + a; let e = E.get(k); if (e === undefined) { e = ends.length; E.set(k, e); ends.push([a, b]); ef.push([]); ve[a].push(e); ve[b].push(e); } ef[e].push(f); return e; };
    const fc = [], fe = []; for (let f = 0; f < nf; f++) { const c = corner(f); fc.push(c); fe.push(c.map((v, i) => edge(v, c[(i + 1) % c.length], f))); for (const v of c) vf[v].push(f); }
    const st = [0], ix = [], w = []; let acc = new Map(); const ad = (v, k) => acc.set(v, (acc.get(v) || 0) + k), adF = (f, k) => { for (const v of fc[f]) ad(v, k / fc[f].length); };
    const push = () => { const m = new Map(); for (const [v, k] of acc) for (let i = P.st[v]; i < P.st[v + 1]; i++) m.set(P.ix[i], (m.get(P.ix[i]) || 0) + P.w[i] * k); for (const [v, k] of m) { ix.push(v); w.push(k); } st.push(ix.length); acc = new Map(); };
    for (let v = 0; v < n; v++) { const bd = ve[v].filter((e) => ef[e].length < 2), k = vf[v].length; if (bd.length) { ad(v, 0.75); for (const e of bd.slice(0, 2)) ad(ends[e][0] === v ? ends[e][1] : ends[e][0], 0.25 / min(2, bd.length)); } else { ad(v, (k - 2) / k); for (const e of ve[v]) ad(ends[e][0] === v ? ends[e][1] : ends[e][0], 1 / (k * k)); for (const f of vf[v]) adF(f, 1 / (k * k)); } push(); }
    for (let e = 0; e < ends.length; e++) { if (ef[e].length === 2) { ad(ends[e][0], 0.25); ad(ends[e][1], 0.25); adF(ef[e][0], 0.25); adF(ef[e][1], 0.25); } else { ad(ends[e][0], 0.5); ad(ends[e][1], 0.5); } push(); }
    const q2 = []; for (let f = 0; f < nf; f++) { adF(f, 1); push(); const c = fc[f], m = c.length; for (let i = 0; i < m; i++) q2.push(c[i], n + fe[f][i], n + ends.length + f, n + fe[f][(i + m - 1) % m]); }
    out = { n: st.length - 1, quads: Uint32Array.from(q2), st: Uint32Array.from(st), ix: Uint32Array.from(ix), w: Float32Array.from(w) };
  }
  /* 重み（上位4つ）と目印は全員共通なので、ここで一度だけ求める */
  const { n, st, ix, w } = out, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), mk = new Float32Array(n * 6), W = new Float32Array(D.joints.length); out.org = new Uint32Array(n);
  for (let v = 0; v < n; v++) { W.fill(0); let bk = 0; for (let i = st[v]; i < st[v + 1]; i++) { const o = ix[i], k = w[i]; if (k > bk) { bk = k; out.org[v] = o; } for (let j = 0; j < 4; j++) W[D.si[o * 4 + j]] += D.sw[o * 4 + j] / 255 * k; for (let b = 0; b < 6; b++) if (D.mask[o] & (1 << b)) mk[v * 6 + b] += k; }
    let t = 0; for (let j = 0; j < 4; j++) { let m = 0; for (let q = 1; q < W.length; q++) if (W[q] > W[m]) m = q; si[v * 4 + j] = m; sw[v * 4 + j] = W[m]; t += W[m]; W[m] = 0; } for (let j = 0; j < 4; j++) sw[v * 4 + j] /= t || 1; }
  Object.assign(out, { si, sw, mk }); topo.set(key, out); return out;
}
/** 元の頂点ごとの値（3つ組）を、割ったあとの頂点へ写す */
export const apply = (tp, src) => { const o = new Float32Array(tp.n * 3); for (let v = 0; v < tp.n; v++) { let x = 0, y = 0, z = 0; for (let i = tp.st[v]; i < tp.st[v + 1]; i++) { const k = tp.w[i], q = tp.ix[i] * 3; x += src[q] * k; y += src[q + 1] * k; z += src[q + 2] * k; } o[v * 3] = x; o[v * 3 + 1] = y; o[v * 3 + 2] = z; } return o; };
export function normals(pos, quads) {
  const N = new Float32Array(pos.length); for (let i = 0; i < quads.length; i += 4) { const a = quads[i] * 3, b = quads[i + 1] * 3, c = quads[i + 2] * 3, d = quads[i + 3] * 3, x1 = pos[c] - pos[a], y1 = pos[c + 1] - pos[a + 1], z1 = pos[c + 2] - pos[a + 2]; let q = d === c ? b : d, x2, y2, z2; if (d === c) { x2 = pos[c] - pos[b]; y2 = pos[c + 1] - pos[b + 1]; z2 = pos[c + 2] - pos[b + 2]; const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]; x2 = uy * z1 - uz * y1; y2 = uz * x1 - ux * z1; z2 = ux * y1 - uy * x1; } else { const ux = pos[q] - pos[b], uy = pos[q + 1] - pos[b + 1], uz = pos[q + 2] - pos[b + 2]; x2 = y1 * uz - z1 * uy; y2 = z1 * ux - x1 * uz; z2 = x1 * uy - y1 * ux; }
    for (const k of d === c ? [a, b, c] : [a, b, c, d]) { N[k] += x2; N[k + 1] += y2; N[k + 2] += z2; } }
  for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
}

// ---------- 人ごとの形 ----------
const shapes = new Map(), unitCache = {};
const unit = (k) => (unitCache[k] ||= (() => { const o = new Float32Array(D.n * 3), i = D.get('ui_' + k), d = D.get('ud_' + k), m = i.length; for (let j = 0; j < m; j++) for (let a = 0; a < 3; a++) o[i[j] * 3 + a] = d[a * m + j] * D.q; return o; })());
export const UNITS = ['smile', 'open', 'sad', 'angry', 'brow', 'blink', 'wide', 'pucker'];
/** name の形（別の人 to へ t だけ寄せられる：老い）を、背の高さ H にそろえる */
export function shape(name, H = 0, to = null, t = 0) {
  const key = [name, H, to, t.toFixed(3)].join(); if (shapes.has(key)) return shapes.get(key);
  const b = D.get('base'), read = (k) => { const p = D.get('p_' + k), o = new Float32Array(D.n * 3), n = D.n; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) o[i * 3 + a] = (b[a * n + i] + p[a * n + i]) * D.q; return o; };
  const pos = read(name), A = D.people[name], J = {}, eye = {}; let h = A.h; for (const k in A.J) J[k] = A.J[k].slice(); for (const k in A.eye) eye[k] = A.eye[k].slice(0, 3);
  if (to && t > 0) { const q = read(to), B = D.people[to]; for (let i = 0; i < pos.length; i++) pos[i] += (q[i] - pos[i]) * t; for (const k in J) { const s = J[k].slice(3, 7).reduce((a, v, i) => a + v * B.J[k][i + 3], 0) < 0 ? -1 : 1; for (let i = 0; i < 10; i++) J[k][i] = mix(J[k][i], B.J[k][i] * (i > 2 && i < 7 ? s : 1), t); } for (const k in eye) for (let i = 0; i < 3; i++) eye[k][i] = mix(eye[k][i], B.eye[k][i], t); h = mix(h, B.h, t); }
  const s = H ? H / h : 1; for (let i = 0; i < pos.length; i++) pos[i] *= s; const j = {}; for (const k in J) { const a = J[k], q = new THREE.Quaternion(a[3], a[4], a[5], a[6]).normalize(); j[k] = { p: V(a[0] * s, a[1] * s, a[2] * s), M: new THREE.Matrix4().compose(V(a[7] * s, a[8] * s, a[9] * s), q, V(1, 1, 1)) }; } for (const k in eye) eye[k] = V(...eye[k]).multiplyScalar(s);
  const o = { name, pos, J: j, eye, h: h * s, s }; shapes.set(key, o); return o;
}

// ---------- 関節 ----------
const KIDS = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }; for (const s of ['L', 'R']) { Object.assign(KIDS, { ['arm' + s]: 'chest', ['fore' + s]: 'arm' + s, ['tw' + s]: 'fore' + s, ['hand' + s]: 'fore' + s, ['thigh' + s]: 'hips', ['knee' + s]: 'thigh' + s, ['foot' + s]: 'knee' + s }); for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) KIDS[`f${i}${j}${s}`] = j > 1 ? `f${i}${j - 1}${s}` : 'hand' + s; }
/** 指の曲げ方。f=人さし指〜小指の[付け根, 中, 先]、sp=開き、th=親指の[前から手のひら側へ, 下げ, 中, 先] */
export const GRIPS = {
  relax: { f: [[0.2, 0.34, 0.2], [0.28, 0.42, 0.24], [0.34, 0.48, 0.28], [0.4, 0.5, 0.3]], sp: 0.05, th: [0.25, 0.1, 0.16, 0.12] },
  open: { f: [[0.0, 0.06, 0.03], [0.02, 0.08, 0.04], [0.05, 0.1, 0.05], [0.08, 0.13, 0.06]], sp: 0.5, th: [-0.1, 0.0, 0.0, 0.0] },
  palm: { f: [[0.08, 0.16, 0.1], [0.12, 0.2, 0.12], [0.18, 0.25, 0.14], [0.24, 0.3, 0.16]], sp: 0.3, th: [-0.05, 0.05, 0.08, 0.06] },
  type: { f: [[0.3, 0.5, 0.34], [0.36, 0.54, 0.36], [0.4, 0.56, 0.36], [0.4, 0.52, 0.34]], sp: 0.14, th: [0.42, 0.02, 0.1, 0.12] },
  knee: { f: [[0.3, 0.42, 0.26], [0.36, 0.46, 0.28], [0.42, 0.5, 0.3], [0.46, 0.52, 0.3]], sp: 0.16, th: [0.1, 0.1, 0.14, 0.1] },
  flat: { f: [[0.02, 0.05, 0.03], [0.02, 0.05, 0.03], [0.02, 0.06, 0.03], [0.03, 0.08, 0.04]], sp: 0.0, th: [0.35, 0.0, 0.05, 0.05] },
  fist: { f: [[1.35, 1.6, 0.95], [1.42, 1.62, 0.95], [1.46, 1.62, 0.95], [1.5, 1.58, 0.95]], sp: -0.05, th: [0.75, 0.55, 0.55, 0.8] },
  grip: { f: [[0.95, 1.25, 0.75], [1.02, 1.3, 0.8], [1.08, 1.32, 0.8], [1.14, 1.28, 0.8]], sp: 0.0, th: [0.95, 0.35, 0.3, 0.45] },
  pole: { f: [[1.0, 1.31, 0.79], [1.05, 1.4, 0.84], [0.8, 1.35, 0.81], [0.3, 1.25, 0.75]], sp: 0, th: [0.8, 0.33, 0.3, 0.3] },   /* 太さ 3cm ほどの棒（槍・たいまつ・ろうそく）。指の腹が表面に触れる角度を計算で求めた */
  wand: { f: [[1.0, 1.42, 0.85], [1.08, 1.45, 0.87], [0.84, 1.45, 0.87], [0.35, 1.2, 0.72]], sp: 0.0, th: [0.86, 0.46, 0.3, 0.3] },
  pinch: { f: [[0.85, 0.85, 0.35], [0.98, 0.95, 0.45], [1.08, 1.05, 0.5], [1.15, 1.1, 0.5]], sp: 0.02, th: [0.95, 0.25, 0.2, 0.25] },
card: { f: [[0.44, 0.24, 0.15], [0.37, 0.31, 0.19], [0.3, 0.44, 0.26], [0.33, 0.41, 0.25]], sp: 0.03, th: [1.09, 0.62, -0.3, 0.3] },   /* 写真：指先は裏、親指の腹は表の縁に触れる（holdPhoto の手首の位置と組で計算した） */
  peace: { f: [[0.0, 0.05, 0.03], [0.0, 0.05, 0.03], [1.35, 1.5, 0.9], [1.4, 1.5, 0.9]], sp: 0.16, th: [1.05, 0.5, 0.6, 0.6] },
  point: { f: [[0.02, 0.08, 0.04], [1.3, 1.55, 0.9], [1.36, 1.55, 0.9], [1.4, 1.5, 0.9]], sp: 0.0, th: [0.8, 0.5, 0.5, 0.6] },
};
/** 骨組み。戻り値：{root, rig, grip(左右, 名前, 強さ, もとの形), skeleton(関節名の列)} */
export function skeleton(S) {
  const g = new THREE.Group(), rig = {}, root = new THREE.Group(); root.name = 'root'; rig.root = root; g.add(root);
  for (const k in KIDS) { const o = new THREE.Bone(), p = KIDS[k]; o.name = k; o.position.copy(S.J[k].p); if (p) o.position.sub(S.J[p].p); rig[k] = o; } for (const k in KIDS) (KIDS[k] ? rig[KIDS[k]] : root).add(rig[k]);
  /* 前腕の先の半分は、手のひねりに連れて回る */
  const Y = V(0, 1, 0), q0 = new THREE.Quaternion(), e0 = new THREE.Quaternion(); for (const s of ['L', 'R']) { const t = rig['tw' + s], h = rig['hand' + s]; t.updateMatrix = function () { const q = h.quaternion; let a = 2 * atan2(q.y, q.w); if (a > PI) a -= TAU; if (a < -PI) a += TAU; t.quaternion.setFromAxisAngle(Y, a * 0.72); THREE.Object3D.prototype.updateMatrix.call(t); }; }
  /* 肩：腕の回転を、肩先から上腕へ 0 → 1/3 → 2/3 → 1 と少しずつ伝える（腕を上げたとき、肩の丸みが裏返って垂れない） */
  const SH = {}; for (const s of ['L', 'R']) SH[s] = [1 / 3, 2 / 3].map((f) => { const o = new THREE.Bone(), arm = rig['arm' + s]; arm.userData.p0 ??= arm.position.clone(); o.position.copy(arm.position); rig.chest.add(o); o.updateMatrix = function () { o.position.copy(arm.userData.p0).lerp(arm.position, f); o.quaternion.identity().slerp(arm.quaternion, f); THREE.Object3D.prototype.updateMatrix.call(o); }; return o; });
  const shoulders = (geo, bones, iv) => { const P = geo.attributes.position, I = geo.attributes.skinIndex, W = geo.attributes.skinWeight, p = V(); for (const s of ['L', 'R']) { const ia = bones.indexOf(rig['arm' + s]); if (ia < 0) continue; let ic = bones.indexOf(rig.chest); const m = iv[ia]; if (ic < 0) { ic = bones.length; bones.push(rig.chest); iv.push(new THREE.Matrix4().makeTranslation(S.J['arm' + s].p.x - S.J.chest.p.x, S.J['arm' + s].p.y - S.J.chest.p.y, S.J['arm' + s].p.z - S.J.chest.p.z).multiply(m)); } const lv = [ic, bones.length, bones.length + 1, ia]; bones.push(...SH[s]); iv.push(m, m);
    for (let v = 0; v < P.count; v++) { let q = -1; for (let k = 0; k < 4; k++) if (I.getComponent(v, k) === ia && W.getComponent(v, k) > 0) q = k; if (q < 0) continue; const f = 3 * sm(0.05, -0.11, p.fromBufferAttribute(P, v).applyMatrix4(m).y / S.s); if (f >= 2.999) continue; const a = floor(f), t = f - a, w = W.getComponent(v, q); let e = -1, lo = 9; for (let k = 0; k < 4; k++) if (k !== q && W.getComponent(v, k) < lo) { lo = W.getComponent(v, k); e = k; }
      const full = w + (lo > 0 ? lo : 0); if (lo > 0.12) { I.setComponent(v, q, lv[t > 0.5 ? a + 1 : a]); continue; } I.setComponent(v, q, lv[a]); W.setComponent(v, q, full * (1 - t)); I.setComponent(v, e, lv[a + 1]); W.setComponent(v, e, full * t); } } };
  const thumb = {}; for (const [s, k] of [['L', 1], ['R', -1]]) { const d = (a, b) => S.J[b].p.clone().sub(S.J[a].p).normalize(), aim = V(-k * 0.8, -0.35, -0.5).normalize(), ax = d('f11' + s, 'f12' + s).cross(aim).normalize(), a2 = d('f12' + s, 'f13' + s).cross(aim).normalize(); thumb[s] = { k, ax, a2 }; }
  const q1 = new THREE.Quaternion(), X = V(1, 0, 0), Z = V(0, 0, 1);
  const grip = (s, name = 'relax', k = 1, from = 'relax') => { const A = from.f ? from : GRIPS[from], B = name.f ? name : GRIPS[name], m = (a, b) => mix(a, b, k), t = thumb[s], sg = -t.k; for (let i = 0; i < 4; i++) { const sp = m(A.sp, B.sp) * (1.5 - i) * -0.26; for (let j = 0; j < 3; j++) { const b = rig[`f${i + 2}${j + 1}${s}`]; b.quaternion.setFromAxisAngle(Z, sg * m(A.f[i][j], B.f[i][j])); if (!j) b.quaternion.premultiply(q1.setFromAxisAngle(X, sp)); } }
    rig['f11' + s].quaternion.setFromAxisAngle(Y, -t.k * -m(A.th[0], B.th[0]) * -1).multiply(q1.setFromAxisAngle(t.ax, m(A.th[1], B.th[1]))); rig['f12' + s].quaternion.setFromAxisAngle(t.a2, m(A.th[2], B.th[2])); rig['f13' + s].quaternion.setFromAxisAngle(t.a2, m(A.th[3], B.th[3])); };
  grip('L'); grip('R');
  const inv = D.joints.map((k) => new THREE.Matrix4().makeTranslation(-S.J[k].p.x, -S.J[k].p.y, -S.J[k].p.z).multiply(S.J[k].M));
  /** 面を骨組みに結ぶ。使う関節だけを渡す */
  const mk = (geo, mat, inv) => { const a = geo.attributes.skinIndex, w = geo.attributes.skinWeight, used = new Map(), bones = [], iv = []; for (let i = 0; i < a.array.length; i++) { const j = w.array[i] > 0 ? a.array[i] : a.array[i - i % 4]; if (!used.has(j)) { used.set(j, bones.length); bones.push(rig[D.joints[j]]); iv.push(inv[j]); } a.array[i] = used.get(j); }
    shoulders(geo, bones, iv); const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); m.bind(new THREE.Skeleton(bones, iv), new THREE.Matrix4()); return m; };
  const flat = D.joints.map((k) => new THREE.Matrix4().makeTranslation(-S.J[k].p.x, -S.J[k].p.y, -S.J[k].p.z)), bind = (geo, mat) => mk(geo, mat, inv), bindRest = (geo, mat) => mk(geo, mat, flat);   /* bindRest：腕を下ろした姿勢で作った面 */
  return { g, rig, grip, bind, bindRest };
}

/** 頂点の一部だけを抜き出した面。keep(頂点)→bool。morph を付けられる */
export function cut(tp, pos, nor, keep, color, { morph = null, w = T.skin, any = null } = {}) {
  const map = new Int32Array(tp.n).fill(-1), ids = [], ix = [], q = tp.quads; for (let i = 0; i < q.length; i += 4) { if (!(keep(q[i]) && keep(q[i + 1]) && keep(q[i + 2]) && keep(q[i + 3])) || (any && !(any(q[i]) || any(q[i + 1]) || any(q[i + 2]) || any(q[i + 3])))) continue; const v = [0, 1, 2, 3].map((k) => { const o = q[i + k]; if (map[o] < 0) { map[o] = ids.length; ids.push(o); } return map[o]; }); ix.push(v[0], v[1], v[2]); if (v[3] !== v[2]) ix.push(v[0], v[2], v[3]); }
  const n = ids.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), DL = new Float32Array(n * 4), c = new THREE.Color();
  ids.forEach((o, i) => { for (let a = 0; a < 3; a++) { P[i * 3 + a] = pos[o * 3 + a]; N[i * 3 + a] = nor[o * 3 + a]; } for (let a = 0; a < 4; a++) { I[i * 4 + a] = tp.si[o * 4 + a]; W[i * 4 + a] = tp.sw[o * 4 + a]; } color(o, c); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; DL[i * 4 + 3] = w; });
  const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); A('position', P, 3); A('normal', N, 3); A('color', C, 3); A('skinIndex', I, 4); A('skinWeight', W, 4); A('dl', DL, 4); g.setIndex(ix); g.userData.ids = ids;
  for (const m of morph || []) addMorph(g, m, nor);
  return g;
}
/** 表情の動きを1つ、面に足す */
export function addMorph(g, m, nor) {
  const ids = g.userData.ids, n = ids.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3); g.morphTargetsRelative = true;
  for (let i = 0; i < n; i++) for (let a = 0, o = ids[i] * 3; a < 3; a++) { P[i * 3 + a] = m.d[o + a]; N[i * 3 + a] = m.n[o + a] - nor[o + a]; }
  (g.morphAttributes.position ||= []).push(new THREE.BufferAttribute(P, 3)); (g.morphAttributes.normal ||= []).push(new THREE.BufferAttribute(N, 3));
}
const irisCache = new Map();
/** 目：白目の血管、虹彩の筋と縁取り、瞳孔 */
export function irisMap(col, k = 0.5) {
  const key = col + k; if (irisCache.has(key)) return irisCache.get(key); const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), c = new THREE.Color(col), css = (q, l, a = 1) => { const h = {}; q.getHSL(h); return `hsla(${h.h * 360},${h.s * 100}%,${min(96, h.l * 100 * l)}%,${a})`; }, R = n / 2 * k;
  let g = x.createRadialGradient(n / 2, n / 2, R, n / 2, n / 2, n / 2); g.addColorStop(0, '#f1ece6'); g.addColorStop(0.45, '#ebe2da'); g.addColorStop(1, '#d9b3a4'); x.fillStyle = g; x.fillRect(0, 0, n, n);
  x.lineWidth = 0.9; for (let i = 0; i < 46; i++) { const a = rnd(i) * TAU; x.strokeStyle = `rgba(190,70,60,${0.05 + 0.13 * rnd(i + 5)})`; x.beginPath(); let r = n / 2, b = a; x.moveTo(n / 2 + cos(b) * r, n / 2 + sin(b) * r); for (let j = 0; j < 9; j++) { r -= n * 0.02; b += (rnd(i * 13 + j) - 0.5) * 0.1; if (r > R * 1.25) x.lineTo(n / 2 + cos(b) * r, n / 2 + sin(b) * r); } x.stroke(); }
  g = x.createRadialGradient(n / 2, n / 2, R * 0.3, n / 2, n / 2, R); g.addColorStop(0, css(c, 1.9)); g.addColorStop(0.55, css(c, 1.65)); g.addColorStop(0.86, css(c, 1.0)); g.addColorStop(0.97, css(c, 0.35)); g.addColorStop(1, css(c, 0.3, 0)); x.fillStyle = g; x.beginPath(); x.arc(n / 2, n / 2, R, 0, TAU); x.fill();
  for (let i = 0; i < 420; i++) { const a = i / 420 * TAU + rnd(i) * 0.02, r0 = R * (0.36 + 0.1 * rnd(i + 3)), r1 = R * (0.62 + 0.32 * rnd(i + 7)); x.strokeStyle = css(c, rnd(i + 1) > 0.45 ? 2.7 : 0.8, 0.16 + 0.2 * rnd(i + 2)); x.lineWidth = 0.7 + rnd(i + 4) * 1.3; x.beginPath(); x.moveTo(n / 2 + cos(a) * r0, n / 2 + sin(a) * r0); x.lineTo(n / 2 + cos(a + 0.03) * r1, n / 2 + sin(a + 0.03) * r1); x.stroke(); }
  g = x.createRadialGradient(n / 2, n / 2, R * 0.24, n / 2, n / 2, R * 0.36); g.addColorStop(0, '#050304'); g.addColorStop(0.8, '#0a0605'); g.addColorStop(1, 'rgba(10,6,5,0)'); x.fillStyle = g; x.beginPath(); x.arc(n / 2, n / 2, R * 0.38, 0, TAU); x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; irisCache.set(key, t); return t;
}
/** 肌。口の中（唇の裏と頬の内側。暗い色で塗ってある面）は、つやを出さない。灯りは頭を通り抜けて当たるので、背後の灯りで口の中が光ってしまう */
export const skinMat = (o = {}) => { const m = detail(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9a78'), specularIntensity: 0.55, ...o }), {}), b0 = m.onBeforeCompile, k0 = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (sh, r) => { b0?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { float mk = smoothstep(0.006, 0.016, vColor.g); reflectedLight.directSpecular *= mk; reflectedLight.directDiffuse *= mix(0.3, 1.0, mk);\n#ifdef USE_SHEEN\n sheenSpecularDirect *= mk;\n#endif\n }`); }; m.customProgramCacheKey = () => (k0 ? k0() : '') + 'mouthskin'; return m; };
/** 全部の面が同じ質感の材質を、その質感だけの軽い計算にする。見た目は同じ */
export const solo = (m, type) => { m.defines = { ...m.defines, ONLY: type }; return m; };
export const garb = (o = {}) => detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, ...o }), {});
export const data = () => D;
export { unit };
