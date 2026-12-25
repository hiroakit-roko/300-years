// やわらかい動き：歩みにつられるすそ、1本ずつ動く指、風をはらむ旗。
// 頂点のずれ（モーフ）と骨の重みだけで動かし、遠くでは lod.js が動かない軽い形へ替える。
import * as THREE from 'three';
import { HI } from './detail.js';
import { rope, flagWave } from './fine.js';
const { sin, cos, PI, max, min, abs, atan2, hypot } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// ---------- すそ ----------
/** 帯より下の布が、左右の腿にどれだけ付いていくか [左, 右]（帯で0、すそで最大） */
export const pull = (x, y, hem = -13) => { const k = sm((8 - y) / (8 - hem)), l = sm(0.5 - x / 26); return [k * l, k * (1 - l)]; };
/** 1枚の胴の形に、左足・右足・ふくらみの3つのずれを付ける */
export function skirt(g, hem = -13, [from, len, ox, oy, oz] = [0, g.attributes.position.count, 0, 0, 0]) {   /* 後ろの組は、まとめた形の中で胴が占める範囲と原点 */
  const P = g.attributes.position, n = P.count, D = [0, 1, 2].map(() => new Float32Array(n * 3));
  for (let i = from; i < from + len; i++) { const x = P.getX(i) - ox, y = P.getY(i) - oy, z = P.getZ(i) - oz; if (y > 8 || y < hem - 14 || hypot(x, z) > 46) continue; const [l, r] = pull(x, y, hem), k = l + r; D[0][i * 3 + 1] = -z * l * 0.5; D[0][i * 3 + 2] = y * l; D[1][i * 3 + 1] = -z * r * 0.5; D[1][i * 3 + 2] = y * r; D[2][i * 3] = x * k; D[2][i * 3 + 1] = abs(y) * k * 0.2; D[2][i * 3 + 2] = z * k; }
  return morph(g, D);
}
/** すその動き：腿の角度に、遅れて返す揺れと、立っているときのそよぎを足す */
export function swayHem(m, left, right, t, step, moving, k = 0.62) {
  const w = m?.morphTargetInfluences; if (!w || w.length < 3) return; const idle = moving ? 0 : 0.035;
  w[0] = k * sin(left) + idle * sin(1.3 * t); w[1] = k * sin(right) + idle * sin(1.3 * t + 0.9); w[2] = moving ? 0.03 + 0.1 * step * step : 0.015 * sin(0.9 * t);
}
function morph(g, D) { g.morphTargetsRelative = true; g.morphAttributes.position = (g.morphAttributes.position || []).concat(D.map((d) => new THREE.BufferAttribute(d, 3))); g.userData.soft = true; return g; }

/** 骨で動く人のすそ。胴の子に左右の骨を足し、胴の頂点のうち帯より下を、その骨へなめらかに預ける */
export class Hems {
  list = [];
  add(r, body, thighs, hem) { if (!HI) return; const at = r.bones.indexOf(body), L = r.joint(body, 'hemL'), R = r.joint(body, 'hemR'); this.list.push({ at, L, R, l: r.bones.indexOf(L), r: r.bones.indexOf(R), hem, body, thighs }); }
  /** indices は4つ組の配列。重みの配列を返す */
  weigh(P, indices) {
    const w = new Float32Array(indices.length), by = new Map(this.list.map((h) => [h.at, h]));
    for (let i = 0; i < w.length; i += 4) { w[i] = 1; const h = by.get(indices[i]); if (!h) continue; const v = i / 4 * 3, x = P[v], y = P[v + 1]; if (y > 8 || y < h.hem - 14 || hypot(x, P[v + 2]) > 46) continue; const [l, r] = pull(x, y, h.hem); indices[i + 1] = h.l; indices[i + 2] = h.r; w[i] = 1 - l - r; w[i + 1] = l; w[i + 2] = r; }
    return w;
  }
  move() { for (const h of this.list) for (let j = 0; j < 2; j++) { d.set(0, -1, 0).applyQuaternion(h.thighs[j].quaternion); const a = clamp(atan2(-d.z, -d.y) - h.body.rotation.x, -0.95, 0.95); (j ? h.R : h.L).rotation.x = 0.62 * a; } }
}
const d = new THREE.Vector3(), n = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();

// ---------- 指 ----------
const mix = (c, k) => { let o = 0; for (const [s, t] of [[16, 0x5a], [8, 0x1a], [0, 0x10]]) o |= clamp(Math.round(((c >> s) & 255) * (1 - k) + t * k), 0, 255) << s; return o; };
const F = [[3.7, 8.4, 1.42], [1.25, 9.4, 1.5], [-1.2, 8.7, 1.42], [-3.4, 6.8, 1.22]];   /* 人差し指〜小指の [前後の位置, 長さ, 太さ] */
/** 指1本。c が曲がり具合。形の点の数は曲がりによらず同じ */
function digit(p, skin, s, k, i, c) {
  if (i < 4) { const [z, l, r] = F[i], a = [0.55 * c, 1.45 * c, 2.15 * c], q = [[0, -5.6, z * 0.92]], sg = [0.46, 0.3, 0.24], e = []; let x = 0, y = -5.6; a.forEach((v, j) => { const v0 = j ? a[j - 1] : 0; for (let u = 1; u <= 3; u++) { const f = v0 + (v - v0) * min(1, u / 1.5), L = l * sg[j] / 3; x -= s * sin(f) * L; y -= cos(f) * L; q.push([x, y, z * (1 + 0.05 * (q.length / 9))]); } }); e.push(x, y);
    rope(p, i % 2 ? skin : mix(skin, 0.05), q.map((v) => v.map((o) => o * k)), (t) => t > 0.99 ? r * k * 0.3 : r * k * (1 - 0.24 * t + 0.07 * cos(t * 6 * PI)), 10); /* 先は球の中へすぼめる。指を伸ばしても口が開かない */ const f = a[2], tip = q.at(-1); ball(p, skin, tip, r * 0.88 * k, k, 12); ball(p, mix(skin, -0.12), [tip[0] + s * cos(f) * 0.72, tip[1] - sin(f) * 0.72 + 0.7 * cos(f), tip[2]], 0.72 * k, k, 5); return; }
  const a = 0.75 - 0.5 * c, q = [[0, 0.5, 3.4], [-s * 0.8, -1.6, 5.4], [-s * (1.2 + c), -4, 5.6 + 2.2 * a], [-s * (1.6 + 2.6 * c), -6.6, 5.2 + 2.8 * a]]; rope(p, mix(skin, 0.03), smooth(q).map((v) => v.map((o) => o * k)), (t) => (t > 0.99 ? 0.5 : 2.15 - 0.75 * t) * k, 10); ball(p, skin, q[3], 1.5 * k, k, 12);
}
const smooth = (q) => { const o = []; for (let i = 0; i < q.length - 1; i++) for (let u = 0; u < 3; u++) { const t = u / 3, [a, b, c, e] = [q[max(0, i - 1)], q[i], q[i + 1], q[min(q.length - 1, i + 2)]]; o.push(b.map((_, j) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j] + t * (3 * (b[j] - c[j]) + e[j] - a[j]))))); } o.push(q.at(-1)); return o; };
function ball(p, c, [x, y, z], r, k, n = 8, ry = r, rz = r) { const m = 5, at = (i, j) => { const v = PI * (i / m - 0.5), a = j / n * 2 * PI, q = max(0.02, cos(v)); return [x * k + r * q * sin(a), y * k + ry * sin(v), z * k + rz * q * cos(a)]; }; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) p.face(c, at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
/** 力を抜いた手。手首が上、指先が下、親指が前、手のひらが内。turn で指の順をずらすと、人ごとに違う動きになる */
export function figLoose(p, skin, s = 1, k = 1, turn = 0) {
  if (!HI && !p.art) return false; const h0 = p.hard, own = p; p.hard = true;
  ball(p, skin, [0, 0.2, 0], 3.4 * k, k, 14, 4.6 * k, 4.2 * k); ball(p, skin, [0, -3, 0.1], 3 * k, k, 14, 5 * k, 5.3 * k); ball(p, mix(skin, 0.04), [-s * 1.2, -1.6, 2.7], 2.6 * k, k, 10, 3.9 * k, 2.6 * k);
  ball(p, skin, [0, 5.5, 0], 3.7 * k, k, 14, 5 * k, 4 * k); for (let i = 0; i < 14; i++) { const e = (j) => [5.7 * k * sin(j / 7 * PI), 6.4 * k, 5.7 * k * cos(j / 7 * PI)]; p.face(0x2a2024, e(i + 1), e(i), [0, 6.4 * k, 0]); }   /* 手首と、そで口の奥の影 */
  const list = own.digits ??= [];
  for (let i = 0; i < 5; i++) { const at = p.positions.length, cl = p.colors.length; digit(p, skin, s, k, i, 0.92); const shut = p.positions.slice(at); p.positions.length = at; p.colors.length = cl; digit(p, skin, s, k, i, 0.3); const D = new Float32Array(shut.length); for (let j = 0; j < D.length; j++) D[j] = shut[j] - p.positions[at + j]; list.push({ i: (i + turn) % 5, at, D }); }
  p.hard = h0; return true;
}
/** figLoose で描いた指のずれを、形へ付ける（指ごとに1つ、計5つ） */
export function digits(g, p) { if (!p.digits?.length) return g; const D = Array.from({ length: 5 }, () => new Float32Array(p.positions.length)); for (const q of p.digits) D[q.i].set(q.D, q.at); return morph(g, D); }
/** 指の動き。grip が全体の曲げ、残りは1本ずつの遊び。at はずれの並びの先頭 */
export function flex(m, t, seed = 0, grip = 0.3, at = 0) { const w = m?.morphTargetInfluences; if (!w || w.length < at + 5) return; for (let i = 0; i < 5; i++) w[at + i] = clamp(grip + 0.17 * sin(1.15 * t + seed + i * 0.62) + 0.12 * sin(0.53 * t + seed * 2 + i * 2.1), min(0, grip * 1.4), 1.05); }
/** 骨で動く人の、力を抜いた手の向き。前腕の先へ指を伸ばし、下げた手は内へ、挙げた手は前へ手のひらを向ける */
export function aimPalm(hand, lower, s) {
  d.set(0, -1, 0).applyQuaternion(lower.quaternion); const u = sm(d.y * 1.6 + 0.1); n.set(-s * (1 - u), 0, u + 0.05); n.addScaledVector(d, -n.dot(d)).normalize(); X.copy(n).multiplyScalar(-s); Y.copy(d).negate(); Z.crossVectors(X, Y); hand.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

// ---------- マント ----------
/** 胴の形のうち [from,to) を占めるマントに、横波2つと、後ろへ流れる分の3つのずれを付ける */
/** 旗：いまの波の形を元に、波が端へ流れるための2つのずれ（法線ごと）を付ける */
export function flagMorph(g, W, h) {
  const P = g.attributes.position, V = g.attributes.normal, D = [0, 1].map(() => new Float32Array(P.count * 3)), M = [0, 1].map(() => new Float32Array(P.count * 3));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), f = V.getZ(i) < 0 ? -1 : 1; for (const k of [0, 1]) { const q = (a, b) => flagWave(a, b, W, h, k ? PI / 2 : 0); D[k][i * 3 + 2] = q(x, y); M[k][i * 3] = -f * (q(x + 0.5, y) - q(x - 0.5, y)); M[k][i * 3 + 1] = -f * (q(x, y + 0.5) - q(x, y - 0.5)); } }
  morph(g, D); g.morphAttributes.normal = M.map((d) => new THREE.BufferAttribute(d, 3)); return g;
}
export function waveFlag(m, t) { const w = m?.morphTargetInfluences; if (!w || w.length < 2) return; const k = 0.86 + 0.14 * sin(t * 0.9), a = t * 7; w[0] = k * cos(a) - 1; w[1] = k * sin(a); }
export function capeMorph(g, [from, to], top, length) {
  const P = g.attributes.position, D = [0, 1, 2].map(() => new Float32Array(P.count * 3));
  for (let i = from; i < to; i++) { const x = P.getX(i), v = clamp((top - P.getY(i)) / length), z = P.getZ(i); if (z > 6 || v <= 0) continue; const w = v * v, a = 4.6 * v + x * 0.055; D[0][i * 3 + 2] = -5 * w * cos(a); D[1][i * 3 + 2] = 5 * w * sin(a); D[0][i * 3] = 2.4 * w * sin(a); D[1][i * 3] = 2.4 * w * cos(a); D[2][i * 3 + 1] = 13 * w; D[2][i * 3 + 2] = -34 * w; }
  return morph(g, D);
}
/** マントの動き。at はずれの並びの先頭、go が進む・打ち込む勢い（0〜1） */
export function swayCape(m, at, t, go) { const w = m?.morphTargetInfluences; if (!w || w.length < at + 3) return; const q = m.userData, a = (go ? 6.4 : 1.7) * t, k = 0.3 + 0.8 * go; w[at] = k * sin(a); w[at + 1] = k * cos(a); q.lift = (q.lift ?? 0) + (go - (q.lift ?? 0)) * 0.08; w[at + 2] = q.lift * (0.75 + 0.15 * sin(a * 0.7)); }

// ---------- 旗 ----------
/** 三角形の並びを、辺が e より短くなるまで割る。辺ごとの判断なので、すき間は開かない */
export function split(pos, col, e) {
  const P = [], C = [], go = (a, b, c, ca, cb, cc, n) => { const L = (u, v) => hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]), ab = L(a, b), bc = L(b, c), ac = L(a, c), q = max(ab, bc, ac); if (q <= e || n > 14) { P.push(...a, ...b, ...c); C.push(...ca, ...cb, ...cc); return; } const h = (u, v) => u.map((o, i) => (o + v[i]) / 2); if (q === ab) { const m = h(a, b), k = h(ca, cb); go(a, m, c, ca, k, cc, n + 1); go(m, b, c, k, cb, cc, n + 1); } else if (q === bc) { const m = h(b, c), k = h(cb, cc); go(a, b, m, ca, cb, k, n + 1); go(a, m, c, ca, k, cc, n + 1); } else { const m = h(a, c), k = h(ca, cc); go(a, b, m, ca, cb, k, n + 1); go(m, b, c, k, cb, cc, n + 1); } };
  const T = (A, i) => [A[i], A[i + 1], A[i + 2]]; for (let i = 0; i < pos.length; i += 9) go(T(pos, i), T(pos, i + 3), T(pos, i + 6), T(col, i), T(col, i + 3), T(col, i + 6), 0); return [P, C];
}
/** 旗のうねり。wave(x,y,z) が [根もとからの割合 u, 位相, 振れ幅] を返す。奥行きのずれと、傾きによる明暗を、直交する2つの波で持つ */
export function ripple(P, C, wave, lit = 0.3) {
  const n = P.length / 3, D = [0, 1].map(() => new Float32Array(n * 3)), K = [0, 1].map(() => new Float32Array(n * 3));
  for (let i = 0; i < n; i++) { const [u, a, r, dy = 0] = wave(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), w = [cos(a), -sin(a)], q = [-sin(a), -cos(a)]; for (let j = 0; j < 2; j++) { D[j][i * 3 + 2] = r * w[j]; D[j][i * 3 + 1] = dy * q[j]; for (let c = 0; c < 3; c++) K[j][i * 3 + c] = C[i * 3 + c] * lit * min(1, u * 1.7) * q[j]; } }
  return { position: D, color: K };
}
