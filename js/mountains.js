// 山：マスの格子に縛られない細かい起伏で、5 種の山並みを描き分ける。鉱脈は種類ごとに岩の姿と色が違う
// 山並みの種類は場所だけで決まる（保存しない）。遊びの仕組みには関わらない
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TERRAIN as T, FEAT } from './data.js';
import { landOf } from './lands.js';
import { HI, noiseTable } from './detail.js';
import { rockGeo } from './nature.js';

const { min, max, abs, floor, hypot, sin, cos, sqrt } = Math, N = HI ? 20 : 14 /* 1 マスを何分割するか */;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hs = (x, y, k = 0) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 974711)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, k = 0) => { const X = floor(x), Y = floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hs(X, Y, k), hs(X + 1, Y, k), a), mix(hs(X, Y + 1, k), hs(X + 1, Y + 1, k), a), b); };
const fbm = (x, y, k = 0) => vn(x, y, k) * 0.55 + vn(x * 2.1 + 7, y * 2.1, k + 1) * 0.29 + vn(x * 4.3, y * 4.3 + 5, k + 2) * 0.16;
const ridge = (x, y, k = 0) => { let s = 0, a = 0.6, w = 1; for (let i = 0; i < 4; i++) { let r = 1 - abs(vn(x, y, k + i) * 2 - 1); r *= r * w; s += r * a; w = cl(r * 1.6); a *= 0.5; x = x * 2.05 + 3.1; y = y * 2.05 + 1.7; } return s; };
/** 近い順の核 2 つ：[距離, 2 番目との差, 乱数, 核の x, 核の y] */
const cell = (x, y, k) => { const X = floor(x), Y = floor(y); let a = 9, b = 9, id = 0, cx = 0, cy = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const px = X + i + 0.15 + 0.7 * hs(X + i, Y + j, k), py = Y + j + 0.15 + 0.7 * hs(X + i, Y + j, k + 5), d = hypot(px - x, py - y); if (d < a) { b = a; a = d; id = hs(X + i, Y + j, k + 9); cx = px; cy = py; } else if (d < b) b = d; } return [a, b - a, id, cx, cy]; };

/** 山並みの種類：0 雪の峰 / 1 赤い台地 / 2 緑の丘 / 3 火山 / 4 白い石灰岩の柱 */
export const RANGE = ['雪の峰', '赤い台地', '緑の丘', '火山', '石灰岩の柱'];
const G = 5.2;
let MAP = [0, 1, 2, 3, 4];   /* 風土ごとの、山の種類の出かた */
function ranges(x, y) {
  const w = 0.7 * (fbm(x * 0.7, y * 0.7, 61) - 0.5), [, gap, id, cx, cy] = cell(x / G + w, y / G - w, 71); let id2 = id, best = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = floor(cx) + i, Y = floor(cy) + j; if (!i && !j) continue; const px = X + 0.15 + 0.7 * hs(X, Y, 71), py = Y + 0.15 + 0.7 * hs(X, Y, 76), d = hypot(px - x / G - w, py - y / G + w); if (d < best) { best = d; id2 = hs(X, Y, 80); } }
  /* となりの核どうしが同じ種類に寄らないよう、核の位置からも種類をずらす */
  return [MAP[floor(id * 5) % 5], MAP[floor(id2 * 5) % 5], 0.5 * (1 - ss(0, 0.14, gap))];
}
export const rangeAt = (x, y) => ranges(x + 0.5, y + 0.5)[0];

/** 種類ごとの高さ。d はふもとからの距離（マス） */
const SHAPE = [
  (x, y, d) => { const r = ridge(x * 0.62, y * 0.62, 11); return (0.18 + 0.42 * min(d, 2)) * ss(0, 0.45, d) + r * 1.35 * ss(0.02, 0.85, d) + 0.1 * fbm(x * 3, y * 3, 3) * ss(0, 0.2, d); },
  (x, y, d) => { const e = d + 0.24 * (fbm(x * 2.2, y * 2.2, 21) - 0.5), n = 0.05 * fbm(x * 5, y * 5, 23), c = cell(x * 0.8, y * 0.8, 25)[2]; return 0.3 * ss(0, 0.22, e) + (0.42 + 0.2 * c) * ss(0.2, 0.27, e) + 0.12 * ss(0.3, 0.5, e) + (0.3 + 0.3 * c) * ss(0.56, 0.63, e) + 0.4 * ss(1.02, 1.09, e) + n * ss(0, 0.2, d); },
  (x, y, d) => (0.62 * sqrt(cl(d / 0.8)) + 0.3 * min(d, 2)) * (0.62 + 0.75 * vn(x * 0.95, y * 0.95, 31)) * ss(0, 0.5, d) + 0.09 * fbm(x * 3.2, y * 3.2, 33) * ss(0, 0.3, d),
  (x, y, d) => { const [f, , id] = cell(x * 0.55, y * 0.55, 41), q = f / 0.55, c = max(0, 1 - q / 1.25), h = (0.85 + 0.8 * id), rim = 0.17 + 0.06 * vn(x * 4, y * 4, 43); let v = h * (c ** 1.5) * 1.7; if (q < rim * 1.7) { const top = h * ((1 - rim * 1.7 / 1.25) ** 1.5) * 1.7; v = mix(top - 0.34, top, ss(0.35, 1, q / (rim * 1.7))); } const gully = 0.1 * abs(vn(x * 3.4, y * 3.4, 45) * 2 - 1); return (0.16 + v) * ss(0, 0.6, d) + (0.1 * min(d, 2) - gully * c) * ss(0.1, 0.5, d); },
  (x, y, d) => { const [f, g, id] = cell(x * 1.9 + 0.35 * vn(x * 2, y * 2, 53), y * 1.9, 51), top = 0.35 + 1.25 * id * id + 0.35 * min(d, 1.4); return (0.12 + top * ss(0.02, 0.3, g) * (1 - 0.35 * f * f)) * ss(0.03, 0.3, d) + 0.08 * fbm(x * 5, y * 5, 55) * ss(0, 0.25, d); },
];
const C = (h) => new THREE.Color(h), P = { grass: C('#6f9f4a'), grass2: C('#567f3a'), moss: C('#6f8a4c'), dirt: C('#8a7350'), rock: C('#8b867c'), rock2: C('#5f5d5b'), snow: C('#f3f6fa'), ice: C('#b9cfe0'), red: C('#a9532f'), red2: C('#c9824d'), red3: C('#7a3522'), sand: C('#d8a973'), sage: C('#8c9156'), basalt: C('#3f3b3d'), ash: C('#625a57'), scoria: C('#7d3426'), sulf: C('#b59a4c'), lime: C('#d9d4c4'), lime2: C('#a7a496'), stain: C('#7d7a70') };
/** 種類ごとの色。h 高さ / up 上向きの度合い（1 = 平ら） */
const PAINT = [
  (o, x, y, h, up, n) => { o.copy(P.moss).lerp(P.rock2, ss(0.22, 0.55, h + 0.2 * n)).lerp(P.rock, ss(0.45, 1, n + 0.3 * h)); o.lerp(P.ice, 0.35 * ss(0.95, 1.3, h)); o.lerp(P.snow, ss(0.92, 1.18, h + 0.35 * (n - 0.5)) * ss(0.38, 0.62, up)); },
  (o, x, y, h, up, n) => { const b = (h * 7.5 + 0.7 * n) % 1, k = floor(h * 7.5 + 0.7 * n); o.copy(P.red).lerp(hs(k, 3) > 0.55 ? P.red2 : P.red3, 0.75 * ss(0.05, 0.2, b) * (1 - ss(0.7, 0.95, b))); if (hs(k, 9) > 0.78) o.lerp(P.sand, 0.7); o.lerp(P.sand, 0.55 * ss(0.75, 0.95, up)); o.lerp(P.sage, 0.8 * ss(0.86, 0.97, up) * ss(0.42, 0.62, n)); },
  (o, x, y, h, up, n) => { o.copy(P.grass2).lerp(P.grass, ss(0.3, 0.8, n)).lerp(P.moss, 0.4 * ss(0.5, 1.2, h)); o.lerp(P.rock, ss(0.74, 0.5, up)); o.lerp(P.dirt, 0.4 * ss(0.62, 0.8, n) * ss(0.95, 0.75, up)); },
  (o, x, y, h, up, n) => { const f = cell(x * 0.55, y * 0.55, 41)[0] / 0.55; o.copy(P.basalt).lerp(P.ash, ss(0.35, 0.8, n)); o.lerp(P.scoria, 0.85 * ss(0.62, 0.34, f + 0.15 * n)); o.lerp(P.sulf, 0.6 * ss(0.17, 0.05, f)); o.lerp(P.moss, ss(0.42, 0.12, h + 0.25 * n) * 0.8); },
  (o, x, y, h, up, n) => { o.copy(P.lime2).lerp(P.lime, ss(0.3, 0.7, n)); o.lerp(P.stain, 0.6 * ss(0.6, 0.3, up) * ss(0.45, 0.75, vn(x * 9, y * 9, 57))); o.lerp(P.grass2, 0.95 * ss(0.62, 0.86, up)); },
];
/** 鉱脈のまわりの岩肌の色 */
const SEAM = { [FEAT.ORE]: ['#c9c3b2', '#a19a88'], [FEAT.IRON]: ['#a5441f', '#6b2a18'], [FEAT.GOLD]: ['#cbbd98', '#c98f22'], [FEAT.CRYSTAL]: ['#8f86a8', '#5d5684'], [FEAT.COAL]: ['#2b2a2d', '#4a474a'] };
const SEAMC = Object.fromEntries(Object.entries(SEAM).map(([k, v]) => [k, v.map(C)]));

/** 岩のかけら。kind ごとの形 */
function chunk(kind) {
  let g; if (kind === 1) return rockGeo(9, 1, 0.72).scale(0.17, 0.13, 0.125);
  if ((kind === FEAT.IRON || kind === FEAT.GOLD || kind === FEAT.COAL)) { /* 割れ口の平らな、ごつごつした鉱石 */ g = new THREE.IcosahedronGeometry(0.12, HI ? 4 : 2); const p = g.attributes.position, cut = Array.from({ length: 13 }, (_, k) => { const y = 1 - 2 * (k + 0.5) / 13, r = sqrt(1 - y * y), a = k * 2.4 + kind; return [r * cos(a), y, r * sin(a), 0.066 + 0.036 * hs(k, kind, 7)]; }); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1; for (const [a, b, c, d] of cut) { const e = x * a + y * b + z * c; if (e > d) q = min(q, d / e); } q *= 1 + 0.1 * (vn(x * 45 + y * 21, z * 45 - y * 33, 15) - 0.5); p.setXYZ(i, x * q * 1.2, y * q, z * q); } g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); return g; }
  if (kind === FEAT.ORE) { /* 切り出したような、角の欠けた石のかたまり */ g = new THREE.BoxGeometry(0.2, 0.15, 0.25, ...(HI ? [6, 4, 7] : [3, 2, 4])); const p = g.attributes.position, cut = [[0.62, 0.62, 0.48, 0.135], [-0.7, 0.55, 0.45, 0.14], [0.5, 0.3, -0.81, 0.137], [-0.45, 0.75, -0.48, 0.13], [0.8, -0.45, -0.4, 0.145], [-0.2, 0.86, 0.47, 0.125]]; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, c, d] of cut) { const q = x * a + y * b + z * c - d; if (q > 0) { x -= a * q; y -= b * q; z -= c * q; } } const n = 1 + 0.13 * (vn(x * 22 + y * 9, z * 22 - y * 13, 13) - 0.5) + 0.05 * (vn(x * 60 + y * 31, z * 60 - y * 43, 14) - 0.5); p.setXYZ(i, x * n + 0.012 * sin(y * 17), y * n, z * n); } g.computeVertexNormals(); return g; }
  if (kind === FEAT.CRYSTAL) {
    const parts = [[0, 0, 0.05, 0.34, 0, 0], [0.07, 0.02, 0.035, 0.22, 0.45, 0.2], [-0.06, 0.04, 0.038, 0.25, -0.4, 0.25], [0.01, -0.07, 0.032, 0.18, 0.1, -0.5], [-0.03, 0.09, 0.024, 0.14, -0.15, 0.6]].map(([x, z, r, h, rz, rx]) => { const b = new THREE.CylinderGeometry(r * 0.92, r, h * 0.74, 6).translate(0, h * 0.37, 0).toNonIndexed(), t = new THREE.ConeGeometry(r * 0.92, h * 0.26, 6).translate(0, h * 0.87, 0).toNonIndexed(), m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, r * 40, -rz)).setPosition(x, -0.02, z); return [b.applyMatrix4(m), t.applyMatrix4(m)]; }).flat();
    g = join(parts);
  }
  g.computeVertexNormals(); return g;
}
function join(list) { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3); let o = 0; for (const g of list) { p.set(g.attributes.position.array, o); o += g.attributes.position.array.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }

/** 岩肌：細かい割れと粒を画素ごとに足す（遠くでは消してちらつきを防ぐ） */
function rockMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0, ...o });
  m.onBeforeCompile = (sh) => { sh.uniforms.uNz = { value: noiseTable() };
    sh.vertexShader = 'varying vec3 vRk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = transformed;');
    sh.fragmentShader = `varying vec3 vRk;
      uniform sampler3D uNz; float rkN(vec3 x){ vec3 i = floor(x), f = x - i; return textureLod(uNz, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
      float rkF(vec3 p){ float a = rkN(p * vec3(7.0, 11.0, 7.0)), b = rkN(p * vec3(19.0, 27.0, 19.0) + 4.0); return a * 0.62 + b * 0.38 - 0.1 * smoothstep(0.2, 0.0, abs(a - 0.5)); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat rkw = 1.0 - smoothstep(0.03, 0.09, length(fwidth(vRk))); float rkv = rkF(vRk); diffuseColor.rgb *= 1.0 + (rkv - 0.47) * 0.62 * rkw;
      ${HI ? `{ vec3 gn = normalize(cross(dFdx(vRk), dFdy(vRk)) + 1e-9); float st = 1.0 - smoothstep(0.55, 0.88, abs(gn.y)), px = length(fwidth(vRk)), f1 = 1.0 - smoothstep(0.012, 0.05, px), f2 = 1.0 - smoothstep(0.004, 0.018, px); vec3 w = vRk + 0.05 * (rkN(vRk * 5.0) - 0.5);
        float la = rkN(vec3(w.x * 1.6, w.y * 24.0, w.z * 1.6)), lb = rkN(vec3(w.x * 4.0, w.y * 71.0, w.z * 4.0)), cr = 1.0 - smoothstep(0.0, 0.09, abs(rkN(vec3(w.x * 9.0, w.y * 1.7, w.z * 9.0)) - 0.5)), g1 = rkN(vRk * 58.0), g2 = f2 > 0.0 ? rkN(vRk * 150.0) : 0.5, li = smoothstep(0.62, 0.74, rkN(vRk * 12.0 + 9.0) * 0.7 + g1 * 0.3);
        float ly = (la - 0.5) * 0.55 + (lb - 0.5) * 0.4 * f1; diffuseColor.rgb *= 1.0 + st * ly * f1; diffuseColor.rgb *= 1.0 - 0.42 * cr * st * f1; diffuseColor.rgb *= 1.0 + (g1 - 0.5) * 0.42 * f1 + (g2 - 0.5) * 0.4 * f2;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.86, 0.72) + vec3(0.014, 0.018, 0.006), li * 0.5 * f1);
        rkv += st * f1 * ((la - 0.5) * 0.9 + (lb - 0.5) * 0.35 - cr * 0.7) + (g1 - 0.5) * 0.34 * f1 + (g2 - 0.5) * 0.16 * f2; }` : /* スマホ：地層の段、縦の割れ目、粒を1つ */ `{ vec3 gn = normalize(cross(dFdx(vRk), dFdy(vRk)) + 1e-9); float f1 = 1.0 - smoothstep(0.012, 0.05, length(fwidth(vRk))), st = (1.0 - smoothstep(0.55, 0.88, abs(gn.y))) * f1; if (f1 > 0.0) { vec3 w = vRk + 0.05 * (rkv - 0.5);
        float la = rkN(vec3(w.x * 1.6, w.y * 24.0, w.z * 1.6)), lb = rkN(vec3(w.x * 4.0, w.y * 71.0, w.z * 4.0)), g1 = rkN(vRk * 58.0), cr = 1.0 - smoothstep(0.0, 0.07, abs(rkN(vec3(w.x * 9.0, w.y * 1.7, w.z * 9.0)) - 0.5)); diffuseColor.rgb *= (1.0 + st * ((la - 0.5) * 0.55 + (lb - 0.5) * 0.4)) * (1.0 - 0.36 * cr * st) * (1.0 + (g1 - 0.5) * 0.42 * f1); rkv += st * ((la - 0.5) * 0.9 + (lb - 0.5) * 0.35 - cr * 0.6) + (g1 - 0.5) * 0.34 * f1; } }`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(rkv) * 0.028 * rkw, hy = dFdy(rkv) * 0.028 * rkw; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (hx * r1 + hy * r2); normal = normalize(abs(dt) * normal - clamp(gr, -0.9 * abs(dt), 0.9 * abs(dt))); }`);
  };
  return m;
}
let mats = null;
/** 山と鉱脈を作る。terrify は領土の外を暗くする共通の処理 */
export function buildMountains(s, ox, oz, terrify) {
  { const L = landOf(s); MAP = L.mounts; P.grass.set(L.ground[0]); P.moss.set(L.ground[4]); P.grass2.set(L.ground[0]).lerp(P.moss, 0.5).multiplyScalar(0.72); }
  const { w, h } = s, isM = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s.terrain[y * w + x] === T.MOUNTAIN, group = new THREE.Group();
  mats ||= { rock: terrify(rockMat()), bould: terrify(rockMat({ vertexColors: false, roughness: 0.92 })), [FEAT.ORE]: terrify(rockMat({ vertexColors: false, roughness: 0.8 })), [FEAT.IRON]: terrify(rockMat({ vertexColors: false, roughness: 0.42, metalness: 0.55 })), [FEAT.GOLD]: terrify(rockMat({ vertexColors: false, roughness: 0.3, metalness: 0.7, emissive: '#7a4a00', emissiveIntensity: 0.55 })), [FEAT.CRYSTAL]: terrify(new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.05, emissive: '#3a2a9a', emissiveIntensity: 0.5, flatShading: true })), [FEAT.COAL]: terrify(rockMat({ vertexColors: false, roughness: 0.28, metalness: 0.25 })) };
  /** ふもとからの距離。角を丸め、縁をゆらす（外へははみ出さない） */
  const foot = (x, y) => {
    const X = floor(x), Y = floor(y); let sum = 0, m = 3;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (isM(X + i, Y + j)) continue; const dx = max(X + i - x, 0, x - X - i - 1), dy = max(Y + j - y, 0, y - Y - j - 1), d = hypot(dx, dy); m = min(m, d); sum += Math.exp(-d * 9); }
    if (m >= 3) return 2.6; const soft = -Math.log(sum) / 9; return min(m, soft) - 0.13 * fbm(x * 2.6, y * 2.6, 91);
  };
  const height = (x, y) => { const d = foot(x, y); if (d <= 0) return -0.06; const [a, b, k] = ranges(x, y); let v = SHAPE[a](x, y, d); if (k > 0.001 && a !== b) v = mix(v, SHAPE[b](x, y, d), k); return (v * 1.12 + 0.3 * ss(0.1, 0.42, d)) * ss(0, 0.09, d) - 0.03 * (1 - ss(0, 0.05, d)); };
  const at = new Map(), pos = [], idx = [], W = w * N + 1;
  const vert = (i, j) => { const k = j * W + i; let v = at.get(k); if (v === undefined) { v = pos.length / 3; at.set(k, v); const x = i / N, y = j / N, edge = (i % N === 0 || j % N === 0) && !(isM(floor(x - 1e-4), floor(y - 1e-4)) && isM(floor(x + 1e-4), floor(y - 1e-4)) && isM(floor(x - 1e-4), floor(y + 1e-4)) && isM(floor(x + 1e-4), floor(y + 1e-4))); pos.push(x + ox, edge ? -0.06 : height(x, y), y + oz); } return v; };
  const veins = {}, bould = [], pines = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, f = s.feat[i]; if (SEAMC[f]) (veins[f] ||= []).push([x, y]);
    if (!isM(x, y)) continue;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const p = vert(x * N + a, y * N + b), q = vert(x * N + a + 1, y * N + b), r = vert(x * N + a, y * N + b + 1), t = vert(x * N + a + 1, y * N + b + 1); if (abs(pos[p * 3 + 1] - pos[t * 3 + 1]) < abs(pos[q * 3 + 1] - pos[r * 3 + 1])) idx.push(p, r, t, p, t, q); else idx.push(p, r, q, q, r, t); }
    const rg = rangeAt(x, y);
    for (let k = 0; k < 7; k++) { const px = x + 0.04 + 0.92 * hs(x, y, 100 + k), py = y + 0.04 + 0.92 * hs(x, y, 120 + k), d = foot(px, py); if (d > 0.015 && d < 0.3) bould.push([px, py, rg, hs(x, y, 140 + k)]); }
    if (rg === 2 || rg === 0) for (let k = 0; k < (rg === 2 ? 5 : 3); k++) { const px = x + hs(x, y, 160 + k), py = y + hs(x, y, 170 + k), d = foot(px, py), v = height(px, py), sl = hypot(height(px + 0.06, py) - v, height(px, py + 0.06) - v) / 0.06; if (d > 0.16 && sl < 1.1 && v < (rg === 2 ? 1.3 : 0.62) && !SEAMC[f]) pines.push([px + ox, py + oz, (0.36 + 0.3 * hs(x, y, 180 + k)), hs(x, y, 190 + k), v - 0.02]); }
  }
  if (idx.length) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    { /* 切り立った面を、地層の段と縦の割れ目に沿って出し入れする */
      const nr = geo.attributes.normal.array, P0 = geo.attributes.position.array; for (let v = 0; v < pos.length; v += 3) { const st = 1 - nr[v + 1], H = pos[v + 1]; if (st < 0.12 || H < 0.1) continue; const x = pos[v], z = pos[v + 2], u = x * 5 + z * 5, a = 0.075 * ss(0.12, 0.6, st) * ss(0.1, 0.35, H), d = a * (vn(u * 0.35, H * 13, 95) - 0.5) + a * 1.1 * (vn(x * 6.5 + z * 2, z * 6.5 - x * 2, 96) - 0.55) + a * 0.6 * (vn(u * 1.7, H * 21, 97) - 0.5); P0[v] += nr[v] * d; P0[v + 1] += nr[v + 1] * d * 0.5; P0[v + 2] += nr[v + 2] * d; }
      geo.computeVertexNormals(); }
    const col = new Float32Array(pos.length), nr = geo.attributes.normal.array, A = C(0), B = C(0);
    for (let v = 0; v < pos.length; v += 3) {
      const x = pos[v] - ox, y = pos[v + 2] - oz, H = pos[v + 1], up = nr[v + 1], n = fbm(x * 2.7, y * 2.7, 81), [a, b, k] = ranges(x, y); PAINT[a](A, x, y, H, up, n); if (k > 0.001 && a !== b) A.lerp((PAINT[b](B, x, y, H, up, n), B), k);
      A.lerp(P.grass, 0.85 * ss(0.12, 0, H)); /* ふもとは草に溶け込む */
      /* 鉱脈：マスの中心から広がる色の帯。筋を斜めに通す */
      const X = min(w - 1, floor(x)), Y = min(h - 1, floor(y)); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = X + i, yy = Y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const c = SEAMC[s.feat[yy * w + xx]]; if (!c || s.terrain[yy * w + xx] !== T.MOUNTAIN) continue; const r = hypot(x - xx - 0.5, y - yy - 0.5) + 0.35 * (n - 0.5), q = ss(0.62, 0.3, r) * ss(0.04, 0.16, H); if (q > 0) A.lerp(B.copy(c[0]).lerp(c[1], ss(0.35, 0.65, vn(x * 2 + H * 7, y * 5 - H * 5, 85))), q * 0.88); }
      const sh = 0.86 + 0.26 * vn(x * 7, y * 7, 87); col[v] = A.r * sh; col[v + 1] = A.g * sh; col[v + 2] = A.b * sh;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(geo, mats.rock); m.castShadow = m.receiveShadow = true; group.add(m);
  }
  const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), c = C(0), inst = (geo, mat, list, tint) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((t, k) => { m4.compose(pv.set(t[0] + ox, t[2], t[1] + oz), q.setFromEuler(e.set(t[4], t[5], t[6])), t[7] || sv.setScalar(t[3])); im.setMatrixAt(k, m4); im.setColorAt(k, tint(c, k, t)); }); im.castShadow = im.receiveShadow = true; group.add(im); };
  const BC = ['#7d7a76', '#a9552f', '#838074', '#454144', '#cfcab9'];
  inst(chunk(1), mats.bould, bould.map(([x, y, r, k]) => [x, y, height(x, y) + 0.02, 0.35 + 0.75 * k * k, k * 9, k * 40, k * 5, null, r]), (o, k, t) => o.set(BC[t[8]]).multiplyScalar(0.85 + 0.3 * hs(k, 3)));
  const TINT = { [FEAT.ORE]: ['#ddd7c6', '#b9b2a0', '#cfc7b0'], [FEAT.IRON]: ['#b4502a', '#5a4a48', '#8d3417', '#3d3c42'], [FEAT.GOLD]: ['#ffc83d', '#f0a81e', '#ffe08a'], [FEAT.CRYSTAL]: ['#b7a4ff', '#86d8ff', '#e3b2ff'], [FEAT.COAL]: ['#1c1b1f', '#2b2a30', '#111014'] };
  const spots = [];
  for (const [f, list] of Object.entries(veins)) {
    const out = []; for (const [x, y] of list) { const mt = isM(x, y), cand = []; for (let k = 0; k < 40; k++) { const px = x + 0.08 + 0.84 * hs(x, y, 200 + k), py = y + 0.08 + 0.84 * hs(x, y, 250 + k); if (mt && foot(px, py) < 0.06) continue; cand.push([px, py, mt ? height(px, py) : 0]); } const m = +f === FEAT.CRYSTAL ? 7 : 11, got = []; for (const p of cand) { if (got.length >= m) break; if (got.every((o) => hypot(o[0] - p[0], o[1] - p[1]) > 0.15)) got.push(p); }
      let top = 0; got.forEach(([px, py, v], k) => { const r = hs(x * 9 + k, y, 300), cr = +f === FEAT.CRYSTAL; top = max(top, v); const gx = mt ? height(px + 0.05, py) - height(px - 0.05, py) : 0, gy = mt ? height(px, py + 0.05) - height(px, py - 0.05) : 0; out.push([px, py, v + 0.01, (k < 3 ? 1.15 : 0.55) + 0.55 * r, cr ? cl(gy * 5, -0.6, 0.6) : r * 6, r * 40, cr ? cl(-gx * 5, -0.6, 0.6) : r * 9]); }); spots.push([x, y, +f, top]); }
    const host = +f === FEAT.CRYSTAL ? [] : out.filter((_, k) => k % 3 === 0), gem = +f === FEAT.CRYSTAL ? out : out.flatMap((t, k) => (k % 3 ? [t] : [0, 1, 2].map((j) => { const a = t[5] + j * 2.1, r = 0.1 * t[3]; return [t[0] + cos(a) * r, t[1] + sin(a) * r, t[2] + 0.045 * t[3], 0.42 * t[3], a, a * 3, a * 2]; })));
    if (+f === FEAT.ORE) { inst(chunk(+f), mats[f], out, (o, k) => o.set(TINT[f][k % 3])); continue; }
    inst(chunk(1), mats.bould, host, (o, k) => o.copy(SEAMC[f][k % 2]).multiplyScalar(1.05)); inst(chunk(+f), mats[f], gem, (o, k) => o.set(TINT[f][k % TINT[f].length]));
  }
  return { group, height: (x, y) => (isM(floor(x), floor(y)) ? max(0, height(x, y)) : 0), pines, spots };
}
