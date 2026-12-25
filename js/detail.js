// 質感：木目・石積み・煉瓦・茅・瓦・土壁・毛皮・樹皮・布・肌などの細かな凹凸と色むらを、面の上に描き足す。
// 画像は使わず、形の座標から計算する。遠くて潰れる細かさは自動で消えるので、盤面でもちらつかない。
import { curveSteps, weld } from './curve.js';
import * as THREE from 'three';

/** 細かく作るか（スマホでは元の軽い形のまま、質感だけ足す） */
export const HI = typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches;

export const T = { auto: 0, wood: 1, stone: 2, brick: 3, thatch: 4, tile: 5, mud: 6, hide: 7, leaf: 8, metal: 9, dirt: 10, concrete: 11, bark: 12, cloth: 13, rock: 14, skin: 15, hair: 16, plain: 17, ends: 18, marble: 19, lock: 20, knit: 21, leather: 22, cotton: 23, turf: 24, fur: 25, water: 26 };

/** 乱数の表（64×64×64、つなぎ目なし）。画素ごとに乱数を何度も計算する代わりに、1回読むだけで済ませる */
let NZ; export function noiseTable() {
  if (NZ) return NZ; const n = 64, d = new Uint16Array(n * n * n); let q = 20251; for (let i = 0; i < d.length; i++) { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = THREE.DataUtils.toHalfFloat(((t ^ (t >>> 14)) >>> 0) / 4294967296); }
  NZ = new THREE.Data3DTexture(d, n, n, n); NZ.format = THREE.RedFormat; NZ.type = THREE.HalfFloatType; NZ.minFilter = NZ.magFilter = THREE.LinearFilter; NZ.wrapS = NZ.wrapT = NZ.wrapR = THREE.RepeatWrapping; NZ.needsUpdate = true; return NZ;
}

const GLSL = `
varying vec4 vDl; varying vec3 vDo, vDn; uniform float uDs, uDa, uDm; uniform sampler3D uNz;
float dH(vec3 p){ p = fract(p * vec3(0.1031, 0.11369, 0.13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float dN(vec3 x){ vec3 i = floor(x), f = x - i; return textureLod(uNz, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }   /* 角の乱数は表から読む。なめらかなつなぎは GPU の補間に任せる */
float dF(vec3 p){ return dN(p) * 0.55 + dN(p * 2.13 + 7.1) * 0.29 + dN(p * 4.7 + 3.3) * 0.16; }
/* 積み石・煉瓦：x=目地からの距離, y=石ごとの乱数 */
vec2 dB(vec2 u, vec2 s, float wob){ u.y += wob; float r = floor(u.y / s.y); u.x += s.x * (0.5 * mod(r, 2.0) + 0.23 * dH(vec3(r, 3.0, 1.0))); vec2 c = floor(u / s), f = u - c * s; vec2 d = min(f, s - f); return vec2(min(d.x, d.y), dH(vec3(c, 7.0))); }
vec4 gDetail;   /* rgb=色の倍率, a=高さ */ float gRough;
void dDetail(vec3 base){
  float t = floor(vDl.w + 0.5); vec3 L = vDl.xyz, O = vDo, n = normalize(vDn), a = abs(n); float px = max(length(dFdx(O)), length(dFdy(O))) + 1e-6;
  if (uDa < -0.5) { bool L0 = abs(L.x) + abs(L.y) + abs(L.z) < 1e-6; t = L0 && t > 1.5 || t == 4.0 ? t : 0.0; if (t > 26.5) { L = t < 27.5 ? O.yxz : t < 28.5 ? O : O.xzy; t = 1.0; } else if (L0 && (t == 4.0 || t == 12.0)) L = O; }   /* 27〜29＝木目の向き（横・縦・奥行き）を決めた木。わらと樹皮は形の座標で描く */    /* 種類だけ指定された面（dl=0,0,0,種類） */
  bool kd = (uDa > 24.5 && uDa < 25.5 || uDa > 12.5 && uDa < 13.5) && t > 1.5 && dot(abs(L), vec3(1.0)) < 1e-6;   /* 毛や布の材質の中で、目・蹄・くちばし・金具など別の質感の面 */
  if (uDa > 0.5 && !kd) { t = uDa; if (dot(abs(L), vec3(1.0)) < 1e-6) L = O; if (t > 24.5 && t < 25.5) L = O * vec3(1300.0, 700.0, 330.0); }
  if (t < 0.5) { L = O; float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b)), sat = (mx - mn) / max(mx, 0.001);
    if (base.g > base.r * 1.05 && base.g > base.b * 1.2) t = 8.0; else if (sat < (uDa < -0.5 ? (base.b > base.r ? 0.52 : 0.4) : 0.22)) t = mx > (uDa < -0.5 ? 0.62 : 0.72) ? 19.0 : 2.0; else if (base.r > base.b * 1.5 && mx < 0.32) t = 1.0; else if (base.r > base.b * 2.2 && base.r > base.g * 2.4) t = 5.0; else if (base.r > base.b * 1.35) t = 6.0; else t = 17.0; if (uDm > 3.5 && uDm < 4.5) { if (t == 6.0 && mx > 0.45 && base.g > base.r * 0.4 && base.b < base.r * 0.3) t = 4.0; } else if (uDm > 0.5 && (t == 2.0 || t == 19.0 || t == 6.0 && uDm < 13.0)) t = uDm; }
  vec3 m = vec3(1.0); float h = 0.0; gRough = 1.0;
  #define FAD(s) (1.0 - smoothstep(0.25, 0.8, px / (s)))
  vec2 uv = a.y > 0.75 ? O.xz : a.x > a.z ? O.zy : O.xy; float big = dF(O * 9.0 + 3.0);
  if (t < 1.5) { vec3 q = vec3(L.x, L.y * 0.06, L.z); float f = FAD(0.005), g = f > 0.0 ? dF(q * 260.0) : 0.5, k = dN(vec3(q.x * 90.0, L.y * 14.0, q.z * 90.0)); float ring = sin((g * 5.0 + k * 9.0) * 2.4) * 0.5 + 0.5; m *= mix(1.0, 0.68 + 0.5 * g + 0.12 * ring, f) * (0.86 + 0.28 * k); m.b *= 0.94 + 0.1 * k; h = (g * 0.0011 + ring * 0.0004) * f; gRough = 0.94 + 0.1 * g; }
  else if (t < 2.5) { float f = FAD(0.03); vec2 b = dB(uv, vec2(0.066, 0.036), 0.006 * (dN(O * 22.0) - 0.5)); float e = f <= 0.0 ? 0.0 : smoothstep(0.0006, 0.0052, b.x + 0.003 * (dN(O * 120.0) - 0.5)), r = dF(O * 110.0); m *= mix(1.0, (0.5 + 0.5 * e) * (0.78 + 0.4 * b.y), f) * (0.8 + 0.4 * r); m *= mix(vec3(1.0), vec3(0.86, 0.95, 0.78), smoothstep(0.55, 0.8, big) * 0.55); m *= mix(vec3(1.0), vec3(1.05, 1.0, 0.9), b.y * f); h = e * 0.0042 * f + r * 0.0022 * FAD(0.01); }
  else if (t < 3.5) { vec2 b = dB(uv, vec2(0.0235, 0.0088), 0.0); float f = FAD(0.0088), e = smoothstep(0.0002, 0.0011, b.x), r = dF(O * 240.0); m *= mix(vec3(1.0), mix(vec3(1.3, 1.35, 1.35), vec3(0.72 + 0.5 * b.y, 0.72 + 0.42 * b.y, 0.72 + 0.4 * b.y), e), f) * (0.84 + 0.3 * r) * (0.86 + 0.28 * big); h = (e * 0.0012 + r * 0.0004) * f; }
  else if (t < 4.5) { vec3 q = vec3(L.x, L.y, L.z) * vec3(300.0, 26.0, 300.0); float f = FAD(0.0042), g = f > 0.0 ? dN(q) : 0.0, g2 = f > 0.0 ? dN(q * vec3(2.2, 1.4, 2.2) + 9.0) : 0.0; m *= mix(0.9, 0.5 + 0.55 * g + 0.4 * g2, f) * (0.8 + 0.4 * big); m *= mix(vec3(1.0), vec3(0.82, 0.8, 0.78), smoothstep(0.5, 0.75, dN(O * 16.0)) * 0.6); h = (g * 0.0022 + g2 * 0.001) * f; }
  else if (t < 5.5) { float r = dF(O * 150.0), k = dN(floor(O * 34.0)); m *= (0.76 + 0.4 * r) * (0.88 + 0.24 * k); m *= mix(vec3(1.0), vec3(0.72, 0.78, 0.6), smoothstep(0.58, 0.78, big) * 0.6); h = r * 0.0012 * FAD(0.007); }
  else if (t < 6.5) { float f = FAD(0.012), fs = FAD(0.006), r = dF(O * 70.0), c = f > 0.0 ? abs(dN(O * 34.0) - 0.5) + abs(dN(O * 71.0 + 5.0) - 0.5) * 0.5 : 1.0, cr = 1.0 - smoothstep(0.0, 0.035, c), s = dN(vec3(uv.x * 60.0, uv.y * 5.0, 1.0)), st = fs > 0.0 ? dN(vec3(uv * vec2(210.0, 60.0), 4.0)) : 0.0; m *= (0.84 + 0.3 * r) * (0.9 + 0.2 * s) * (1.0 - 0.35 * cr * f) * mix(1.0, 0.88 + 0.22 * st, fs); m *= mix(vec3(1.0), vec3(0.86, 0.8, 0.72), smoothstep(0.55, 0.8, big) * 0.6); h = (r * 0.0028 - cr * 0.0022) * f + st * 0.0006 * FAD(0.005); }
  else if (t < 7.5) { float f = FAD(0.0035), r = dF(O * 26.0), g = f > 0.0 ? dN(vec3(O.x, O.y * 0.3, O.z) * 420.0) : 0.0; m *= (0.7 + 0.55 * r) * mix(1.0, 0.8 + 0.4 * g, f); m = mix(m, m * vec3(0.8, 0.7, 0.6), smoothstep(0.55, 0.75, dN(O * 15.0 + 8.0)) * 0.7); h = r * 0.003 * FAD(0.03) + g * 0.0006 * f; }
  else if (t < 8.5) { float r = dF(O * 60.0), g = px < 0.0048 ? dN(O * 190.0) : 0.0; m *= (0.7 + 0.55 * r) * mix(1.0, 0.8 + 0.4 * g, FAD(0.006)); m.r *= 0.9 + 0.3 * r; h = g * 0.002 * FAD(0.006); }
  else if (t < 9.5) { float g = px < 0.0024 ? dN(vec3(L.x * 500.0, L.y * 20.0, L.z * 500.0)) : 0.0, r = dF(O * 40.0); m *= (0.86 + 0.24 * r) * mix(1.0, 0.92 + 0.16 * g, FAD(0.003)); m = mix(m, m * vec3(0.78, 0.56, 0.42), smoothstep(0.6, 0.82, dF(O * 24.0 + 5.0)) * 0.6); gRough = 0.75 + 0.7 * r; }
  else if (t < 10.5) { float r = dF(O * 30.0), g = dF(O * 190.0), p = smoothstep(0.7, 0.78, dN(O * 95.0)); m *= (0.72 + 0.5 * r) * mix(1.0, 0.8 + 0.4 * g, FAD(0.006)); m *= 1.0 + 0.35 * p * FAD(0.01); h = (g * 0.002 + p * 0.0022) * FAD(0.008); }
  else if (t < 11.5) { float r = dF(O * 26.0), g = px < 0.0024 ? dN(O * 420.0) : 0.0, s = dN(vec3(uv.x * 42.0, uv.y * 2.4, 2.0)); vec2 b = min(fract(uv / 0.17), 1.0 - fract(uv / 0.17)) * 0.17; float j = 1.0 - smoothstep(0.0005, 0.0014, min(b.x, b.y)); m *= (0.88 + 0.22 * r) * (0.9 + 0.18 * s) * mix(1.0, 0.94 + 0.12 * g, FAD(0.003)) * (1.0 - 0.3 * j * FAD(0.004)); h = -j * 0.0012 * FAD(0.004) + g * 0.0002 * FAD(0.003); }
  else if (t < 12.5) { vec3 q = vec3(L.x * 150.0, L.y * 24.0, L.z * 150.0); float g = dN(q), g2 = dN(q * 2.3 + 4.0), v = smoothstep(0.18, 0.62, g * 0.7 + g2 * 0.4), f = FAD(0.008); m *= mix(0.85, 0.42 + 0.78 * v, f) * (0.82 + 0.36 * big); m *= mix(vec3(1.0), vec3(0.8, 0.98, 0.66), smoothstep(0.58, 0.8, big) * 0.5); h = v * 0.0042 * f; }
  else if (t < 13.5) { float fo = dF(vec3(O.x, O.y * 0.45, O.z) * 95.0), w = sin(O.x * 5200.0) * sin(O.y * 5200.0) * 0.5 + 0.5, f = FAD(0.0009); m *= (0.84 + 0.3 * fo) * mix(1.0, 0.9 + 0.18 * w, f); h = fo * 0.0018 * FAD(0.01) + w * 0.00006 * f; }
  else if (t < 14.5) { float r = dF(O * 46.0), g = px < 0.008 ? dF(O * 170.0) : 0.0, v = 1.0 - smoothstep(0.0, 0.05, abs(dN(O * 21.0) - 0.5)); m *= (0.6 + 0.55 * r) * mix(1.0, 0.75 + 0.5 * g, FAD(0.006)) * (1.0 - 0.15 * v); m *= mix(vec3(1.0), vec3(0.84, 0.96, 0.7), smoothstep(0.5, 0.8, n.y) * smoothstep(0.45, 0.7, big) * 0.7); h = (r * 0.005 + g * 0.002 - v * 0.0008) * FAD(0.01); }
#ifndef TOWN
  else if (t < 15.5) { float r = dF(O * 190.0), g = dN(O * 2600.0); m *= vec3(0.95 + 0.1 * r, 0.92 + 0.15 * r, 0.91 + 0.16 * r) * mix(1.0, 0.97 + 0.06 * g, FAD(0.0008)); h = g * 0.00004 * FAD(0.0008); gRough = 0.92 + 0.2 * r; }
#endif
#ifndef TOWN
  else if (t < 16.5) { float g = dN(vec3(O.x * 1500.0, O.y * 90.0, O.z * 1500.0)), g2 = dN(vec3(O.x * 620.0, O.y * 40.0, O.z * 620.0) + 5.0), f = FAD(0.0014); m *= mix(1.0, 0.62 + 0.42 * g + 0.4 * g2, f); h = (g * 0.00022 + g2 * 0.0004) * f; gRough = 0.8 + 0.4 * g; }
#endif
  else if (t < 17.5) { float r = dF(O * 32.0); m *= 0.93 + 0.14 * r; }
  else if (t < 18.5) { float r = length(L.xz), q = r + 0.0022 * dN(O * 120.0); float g = sin(q * 2300.0) * 0.5 + 0.5, f = FAD(0.0022), c = smoothstep(0.05, 0.0, abs(sin(atan(L.z, L.x) * 2.5 + 0.6 * dN(O * 60.0)))) * smoothstep(0.004, 0.02, r); m *= mix(0.92, 0.7 + 0.4 * g, f) * (1.0 - 0.45 * c * f); h = (g * 0.0004 - c * 0.001) * f; }
#ifndef TOWN
  else if (t > 19.5 && t < 20.5) { /* 毛束：L=(横0〜1, 先へ0〜1, 乱数) */ float w = length(vec2(dFdx(L.x), dFdy(L.x))), f = 1.0 - smoothstep(0.02, 0.09, w); vec3 q = vec3(L.x * 13.0, L.y * 1.3, L.z * 57.0); float g = dN(q), g2 = dN(vec3(L.x * 41.0, L.y * 1.6, L.z * 31.0)), s = mix(0.5, g * 0.6 + g2 * 0.4, f), e = min(L.x, 1.0 - L.x) * 2.0;
    /* 1房を細い毛に分け、毛ごとに先の長さを変えて、先へ細らせる。離れて見えない細かさになったら、房の形に戻す */ float hx = L.x * 9.0 + (g - 0.5) * 1.1 * L.y, hi = floor(hx), hl = 0.52 + 0.5 * dH(vec3(hi, L.z * 73.0, 1.0)), hw = abs(fract(hx) - 0.5) * 2.0, hq = L.y / hl, cut = max(hq - 1.0, hw - 1.25 + 0.95 * smoothstep(0.35, 1.0, hq));
    if (f > 0.3 ? cut > 0.0 || e < (0.75 - g) * (0.25 + 0.75 * L.y) * 0.7 : s < smoothstep(0.35, 1.0, L.y) * 0.78 || e < max((0.75 - g) * (0.25 + 0.75 * L.y), smoothstep(0.45, 1.0, L.y) * 0.8)) discard; m *= mix(0.92, (0.56 + 0.72 * s) * (1.08 - 0.3 * hw * hw) * (0.88 + 0.24 * dH(vec3(hi, L.z * 41.0, 6.0))), f) * (0.82 + 0.22 * smoothstep(0.0, 0.6, L.y)) * (0.93 + 0.14 * dH(vec3(L.z * 91.0, 2.0, 5.0))); h = s * 0.0004 * f; gRough = 0.85 + 0.3 * g2; }
#endif
#ifndef TOWN
  else if (t > 20.5 && t < 21.5) { vec2 k = vec2(length(O.xz) * 0.0 + atan(O.x, O.z) * 0.16, O.y) * vec2(230.0, 260.0); float fl = abs(fract(k.x) - 0.5) * 2.0, st = abs(fract(k.y + fl * 0.6) - 0.5) * 2.0, f = FAD(0.0017), r = dF(O * 40.0); m *= mix(0.94, 0.68 + 0.2 * smoothstep(0.1, 0.5, fl) + 0.22 * st, f) * (0.88 + 0.2 * r); h = (fl * 0.0009 + st * 0.0005) * f; }
#endif
  else if (t > 25.5) { float a = dF(vec3(O.x * 26.0, O.z * 26.0, 1.0)), b = dF(vec3(O.x * 70.0 + a * 3.0, O.z * 58.0, 4.0)); m *= mix(vec3(0.55, 0.72, 0.78), vec3(0.95, 1.1, 1.08), a * 0.7 + b * 0.4); if (n.y > 0.5) { float w = dF(vec3(O.x * 15.0 + b * 0.9, O.z * 34.0 + a * 1.6, 7.0)), cr = smoothstep(0.075, 0.0, abs(w - 0.5)) * smoothstep(0.42, 0.62, a); m = mix(m, vec3(0.62, 0.86, 0.92), cr * 0.42 * FAD(0.02)); m *= 0.86 + 0.34 * smoothstep(0.35, 0.65, w); } h = n.y > 0.5 ? (a * 0.006 + b * 0.0022) * FAD(0.012) : 0.0; gRough = 0.16;
    if (uDa > -0.5 && n.y > 0.5) { float s1 = dN(vec3(O.x * 9.0 + a * 0.8, O.z * 20.0, 3.0)), s2 = dN(vec3(O.x * 24.0 - O.z * 9.0, O.z * 47.0 + a * 2.0, 8.0)), cr = smoothstep(0.62, 0.9, s1 * 0.6 + s2 * 0.4); m = mix(vec3(1.1, 1.5, 0.92), vec3(2.1, 2.3, 1.35), s1 * 0.6 + a * 0.4); m = mix(m, vec3(5.5, 3.2, 1.9), cr * 0.55); h = (s1 * 0.012 + s2 * 0.006) * FAD(0.02); gRough = 0.9 + 0.5 * cr; } }   /* 港や漁場の水面：海と同じ青緑に、うねりと波がしらを重ねる */
#ifndef TOWN
  else if (t > 24.5) { /* 毛並みを波打たせ、細かい毛ほど斜めに。軸にそろった升目を見せない */ vec3 q = L; if (px < 0.004) { float w = dN(O * 52.0 + 3.0) - 0.5, w2 = dN(O.zxy * 21.0 + 8.0) - 0.5; q += vec3(9.0, 11.0, 2.0) * w + vec3(-8.0, 9.0, 3.0) * w2; } vec3 q1 = q + vec3(0.55, -0.4, 0.0) * q.z, q2 = q + vec3(-0.4, 0.5, 0.0) * q.z; /* 1画素より細かい層は、つぶれて升目やちらつきになる前に消す */ float fa = FAD(0.0016), fb = FAD(0.0008), fc = FAD(0.0004), f = FAD(0.006), a = fa > 0.0 ? dN(q) - 0.5 : 0.0, b = fb > 0.0 ? dN(q1 * vec3(2.1, 2.3, 1.1) + 5.0) - 0.5 : 0.0, c = fc > 0.0 ? dN(q2 * vec3(4.7, 4.9, 1.6) + 9.0) - 0.5 : 0.0, d = f > 0.0 ? dN(q1 * vec3(0.36, 0.42, 0.4) + 2.0) - 0.5 : 0.0, s = 0.5 + d * 0.42 + a * 0.5 * fa + b * 0.42 * fb + c * 0.3 * fc; m *= mix(0.9, 0.42 + 1.12 * s, f) * (0.8 + 0.35 * big); h = (d * 0.0011 + a * 0.0007 * fa + b * 0.0004 * fb + c * 0.0002 * fc) * f; gRough = 0.95 + 0.3 * b * fb; }
#endif
#ifndef TOWN
  else if (t > 23.5) { float a = dF(O * 1.7), b = big, f = FAD(0.012), c = f > 0.0 ? dN(vec3(O.x * 70.0 + 14.0 * b, 0.0, O.z * 70.0)) : 0.0, d = f > 0.0 ? dF(vec3(O.x * 230.0, 0.0, O.z * 190.0)) : 0.0, f2 = FAD(0.09); m *= (0.78 + 0.42 * a) * mix(1.0, 0.72 + 0.52 * b, f2) * mix(1.0, 0.55 + 0.55 * c + 0.35 * d, f); m *= mix(vec3(1.0), vec3(1.0, 0.8, 0.6) * 0.75, smoothstep(0.56, 0.72, b) * 0.65 * f2); h = (c * 0.012 + d * 0.006) * f + b * 0.03 * f2; }
#endif
  else if (t > 22.5) { float r = dF(O * 16.0), w1 = sin(O.x * 3600.0 + O.z * 2900.0) * 0.5 + 0.5, w2 = sin(O.y * 4300.0) * 0.5 + 0.5, f = FAD(0.0011), c = dN(vec3(O.x * 26.0, O.y * 9.0, O.z * 26.0)); m *= (0.95 + 0.1 * r) * mix(1.0, 0.9 + 0.16 * w1 * w2, f); h = c * 0.0011 + (w1 + w2) * 0.00005 * f; }
#ifndef TOWN
  else if (t > 21.5) { float r = dF(O * 55.0), g = px < 0.0012 ? dN(O * 900.0) : 0.0, c = px < 0.0016 ? 1.0 - smoothstep(0.0, 0.2, abs(dN(O * 430.0 + 6.0 * r) - 0.5)) : 0.0; /* 革のしぼ：細かい粒。大きな線の輪は描かない */ m *= (0.72 + 0.46 * r) * mix(1.0, 0.9 + 0.16 * g, FAD(0.0015)) * (1.0 - 0.12 * c * FAD(0.0022)); h = (g * 0.00008 * FAD(0.0015) - c * 0.00016 * FAD(0.0022) + r * 0.0006); gRough = 0.7 + 0.5 * r; }
#endif
  else { float r = dF(O * 22.0), v = 1.0 - smoothstep(0.0, 0.03, abs(dF(O * 13.0 + 2.0) - 0.5)); vec2 b = dB(uv, vec2(0.15, 0.062), 0.0); float e = smoothstep(0.0003, 0.0016, b.x); m *= (0.9 + 0.16 * r) * mix(vec3(1.0), vec3(0.86, 0.86, 0.9), v * 0.5) * mix(1.0, 0.72 + 0.28 * e, FAD(0.006)); h = e * 0.0011 * FAD(0.006); gRough = 0.7 + 0.35 * r; }
  if (t > 0.5 && t < 7.5 || t > 10.5 && t < 12.5) { float gd = smoothstep(0.0, 0.07 + 0.05 * big, O.y); m *= mix(vec3(0.7, 0.66, 0.6), vec3(1.0), gd); }   /* 地面ぎわの汚れ */
  gDetail = vec4(m, h);
}`;

/** 標準の材質に質感を足す。scale=形の座標を「1マス=1」に直す倍率、type=質感を固定するとき */
export function detail(mat, { scale = 1, type = 0, bump = 1, stone = 0 } = {}) {
  if (mat.userData.detail) return mat; mat.userData.detail = { scale, type, bump, stone };
  /* 画面を広くおおう地面は、質感の種類を定数にして組み立てる。26種ぶんの計算を抱えたままだと、使わなくても遅い。見た目は同じ */
  const only = type === T.turf;   /* 髪・毛皮・肌も同じ理由で、材質の defines.ONLY に種類を書いて専用にする（human.js の solo） */
  const prev = mat.onBeforeCompile, U = { uDs: { value: scale }, uDa: { value: type }, uDm: { value: stone }, uNz: { value: noiseTable() } }; mat.userData.detailU = U;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 dl; varying vec4 vDl; varying float vThin; varying vec3 vDo, vDn; uniform float uDs;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDl = dl; vDo = position * uDs;\n#ifdef USE_INSTANCING\n vDo += instanceMatrix[3].xyz * 0.37;\n#endif').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if (dot(objectNormal, objectNormal) < 1e-4) objectNormal = vec3(0.0, 1.0, 0.0);\n vThin = 1.0 - smoothstep(0.3, 0.9, dot(objectNormal, objectNormal)); objectNormal = normalize(objectNormal); vDn = objectNormal;');
    sh.fragmentShader = (only ? GLSL.replace('uniform float uDs, uDa, uDm;', `uniform float uDs, uDm; const float uDa = ${type.toFixed(1)};`) : GLSL.replace('uniform float uDs, uDa, uDm;', '\n#ifdef ONLY\nuniform float uDs, uDm; const float uDa = float(ONLY);\n#else\nuniform float uDs, uDa, uDm;\n#endif\n')) + '\nvarying float vThin;\n' + sh.fragmentShader
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (vThin > 0.01) { float lit = 0.0;   /* 薄い面は、裏からの光を通す。日なた側には足さない（白い布が飛ぶ） */
        #if NUM_DIR_LIGHTS > 0
          lit = smoothstep(0.0, 0.45, dot(normal, directionalLights[0].direction));
          reflectedLight.directDiffuse += vThin * 0.3 * max(0.0, -dot(normal, directionalLights[0].direction)) * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
        #endif
          reflectedLight.indirectDiffuse *= 1.0 + 0.9 * vThin * (1.0 - lit);
        }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n dDetail(diffuseColor.rgb); diffuseColor.rgb *= gDetail.rgb;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * gRough, 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (abs(vDl.w - 20.0) < 0.5 && !gl_FrontFacing) normal = -normal;   /* 毛は裏表の区別なく、生えた面の明るさで */
        { vec3 sx = dFdx(vDo), sy = dFdy(vDo), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition); float ws = length(vx) / max(length(sx), 1e-7); float hx = dFdx(gDetail.a) * ws * ${bump.toFixed(2)}, hy = dFdy(gDetail.a) * ws * ${bump.toFixed(2)};
          vec3 r1 = cross(vy, normal), r2 = cross(normal, vx); float de = dot(vx, r1); vec3 gr = sign(de) * (hx * r1 + hy * r2); float lim = abs(de) * 1.6; float gl = length(gr); if (gl > lim) gr *= lim / gl; if (abs(de) > 1e-12) normal = normalize(abs(de) * normal - gr); }`);
  };
  mat.customProgramCacheKey = () => 'detail' + bump + (only ? '/' + type : ''); return mat;
}
/** 同じ見た目で、座標が実寸に焼き込まれた面のための材質 */
/** 材質の写し。userData（模様の絵を含む）を文字に直す手間を省き、同じ物を指す */
export const twin = (m) => { const u = m.userData; m.userData = {}; try { const q = m.clone(); q.userData = u; return q; } finally { m.userData = u; } };
export function worldVariant(mat) { const d = mat.userData.detail; if (!d || d.scale === 1) return mat; if (!mat.userData.world) { const q = twin(mat); q.userData = {}; mat.userData.world = detail(q, { ...d, scale: 1 }); } return mat.userData.world; }

// ---------- 炎 ----------
const FT = { value: 0 };
const flameMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: FT, seed: { value: 0 }, life: { value: 1 }, gain: { value: 1 } },
  vertexShader: `varying vec2 u; void main(){ u = uv; vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float s = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
    vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), 0.45)); vec3 p = c + R * position.x * s + U * position.y * sy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `varying vec2 u; uniform float t, seed, life, gain;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
    void main(){ float T = t * 1.0 + seed * 17.0; vec2 p = vec2((u.x - 0.5) * 2.0, u.y); float y = p.y / max(life, 0.05);
      float sway = (n(vec2(T * 1.3, seed * 9.0)) - 0.5) * 0.5 * y * y; vec2 w = vec2(fb(vec2(p.x * 2.2 + seed * 5.0, p.y * 2.0 - T * 1.7)), fb(vec2(p.x * 2.2 + 8.0, p.y * 2.0 - T * 1.9 + seed))) - 0.5;
      float x = p.x + sway + w.x * (0.25 + 0.95 * y); float tongues = 0.72 + 0.5 * n(vec2(p.x * 3.4 + seed * 7.0 + w.y, T * 1.15)); float top = tongues * (1.0 - 0.42 * abs(p.x));
      float wid = 0.62 * pow(max(0.0, 1.0 - y / top), 0.62) * smoothstep(-0.05, 0.16, y + 0.05); float d = wid - abs(x);
      float f = fb(vec2(x * 4.2 + seed, p.y * 3.4 - T * 3.1)); float body = smoothstep(0.0, 0.34, d + (f - 0.52) * (0.35 + 0.75 * y)); float holes = smoothstep(0.24, 0.55, f + 0.5 - 0.42 * y); body *= mix(1.0, holes, smoothstep(0.18, 0.6, y));
      float heat = body * (1.18 - 0.75 * y) * (0.62 + 0.75 * f) ; vec3 c = mix(vec3(0.55, 0.035, 0.005), vec3(1.0, 0.24, 0.025), smoothstep(0.12, 0.45, heat)); c = mix(c, vec3(1.0, 0.58, 0.12), smoothstep(0.42, 0.72, heat)); c = mix(c, vec3(1.0, 0.86, 0.45), smoothstep(0.72, 1.02, heat));
      c = mix(c, vec3(0.16, 0.22, 0.9), smoothstep(0.12, 0.0, y) * smoothstep(0.15, 0.0, d) * 0.5); float a = body * smoothstep(0.02, 0.3, heat) * smoothstep(0.0, 0.1, life);
      float edge = smoothstep(0.0, 0.08, u.x) * smoothstep(1.0, 0.92, u.x) * smoothstep(1.0, 0.9, u.y); a *= edge; gl_FragColor = vec4(c * a * (1.2 + 1.5 * heat) * gain, a * (0.35 + 0.45 * heat));
      #include <colorspace_fragment>
    }` });
/** ゆらめく炎。幅 w・高さ h。layers 枚を重ねて厚みを出す */
let fseed = 0; export function createFlame(w = 1, h = 1.4, layers = 3, gain = 1) {
  const g = new THREE.Group(), q = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0); g.name = 'flame';
  for (let i = 0; i < layers; i++) { const m = new THREE.Mesh(q, flameMat()), a = i * 2.4 + 0.5, k = i ? 0.72 - 0.08 * i : 1; m.scale.set(w * k, h * k, 1); m.position.set(i ? Math.cos(a) * w * 0.17 : 0, 0, i ? Math.sin(a) * w * 0.17 : 0); m.material.uniforms.seed.value = (fseed = (fseed + 0.618) % 1) * 3; m.material.uniforms.gain.value = gain * (layers > 1 ? 0.82 : 1); m.renderOrder = 4; m.castShadow = m.receiveShadow = false; m.onBeforeRender = () => { FT.value = (performance.now() / 1000) % 1000; }; g.add(m); }
  g.userData.life = (v) => g.children.forEach((m) => { m.material.uniforms.life.value = v; }); return g;
}

/** 火事の炎：たき火と同じ炎を、何か所あっても1回の描画でまとめて出す。put(x,y,z,w,h,seed,life) を並べて commit() */
export function createBlaze(max = 160) {
  const m = flameMat(), iv = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2), g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), M = new THREE.Matrix4();
  m.vertexShader = 'attribute vec2 iv; varying vec2 vIv;\n' + m.vertexShader.replaceAll('modelMatrix', 'instanceMatrix').replace('u = uv;', 'u = uv; vIv = iv;');
  m.fragmentShader = 'varying vec2 vIv;\n' + m.fragmentShader.replace('uniform float t, seed, life, gain;', 'uniform float t, gain;').replace('void main(){', 'void main(){ float seed = vIv.x, life = vIv.y;').replace('vec4(c * a', 'vec4(c * vec3(1.0, 0.72, 0.42) * a');
  m.uniforms.gain.value = 0.4; iv.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iv', iv);
  const o = new THREE.InstancedMesh(g, m, max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.visible = false; o.frustumCulled = false; o.renderOrder = 4; o.raycast = () => {};
  o.onBeforeRender = () => { FT.value = (performance.now() / 1000) % 1000; };
  let n = 0;
  o.put = (x, y, z, w, h, seed, life) => { if (n >= max) return; o.setMatrixAt(n, M.makeScale(w, h, 1).setPosition(x, y, z)); iv.setXY(n++, seed, life); };
  o.commit = () => { if (!n && !o.count) return; o.count = n; o.visible = n > 0; n = 0; o.instanceMatrix.needsUpdate = iv.needsUpdate = true; };
  return o;
}

/** 窓ガラス：空と地面の映り込み。clone した材質にも、もう一度かける */
export function glassify(m) {
  if (m.userData.glassy === m.uuid) return m; m.userData.glassy = m.uuid;
  m.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vGp, vGl;\n#ifndef USE_COLOR\nattribute vec3 color;\n#endif\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp = position; vGl = color;'); s.fragmentShader = 'varying vec3 vGp, vGl;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vGl.b - 0.25) < 0.01 && vGl.g < 0.01) { float q = vGl.r; totalEmissiveRadiance *= q < 0.3 ? vec3(0.05, 0.06, 0.09) : mix(vec3(0.42, 0.34, 0.24), vec3(0.95, 0.98, 1.06), fract(q * 7.3)); }   /* 窓ごとに、消えている部屋・薄暗い部屋・明るい部屋（mergeParts が番号を付ける） */`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_HEMI_LIGHTS > 0
      { vec3 v = normalize(vViewPosition), r = inverseTransformDirection(reflect(-v, normal), viewMatrix); r.xz += 0.03 * sin(vGp.zx * 190.0 + vGp.y * 60.0); float fr = 0.2 + 0.8 * pow(1.0 - max(0.0, dot(v, normal)), 4.0); vec3 sky = mix(vec3(0.5, 0.62, 0.74), vec3(0.2, 0.36, 0.62), smoothstep(0.0, 0.7, r.y)); sky += 0.35 * smoothstep(0.5, 0.75, sin(r.x * 7.0 + r.y * 9.0) * 0.5 + 0.5) * smoothstep(0.05, 0.3, r.y); vec3 gd = vec3(0.12, 0.13, 0.09); vec3 rf = mix(gd, sky, smoothstep(-0.05, 0.06, r.y)); reflectedLight.directDiffuse *= 0.35; reflectedLight.indirectDiffuse *= 0.4; reflectedLight.indirectSpecular += rf * hemisphereLights[0].skyColor * fr * 1.1; }
      #endif`); }; m.customProgramCacheKey = () => 'glass'; return m;
}

/** 千分の一の寸法で作った模型（町の中心・見張り台・倉庫など）の面に、色から選んだ質感を付ける */
export const crafted = (m, scale = 0.001, stone = 0) => detail(m, { scale, type: -1, bump: 1, stone });
/** 多面体で作った炎を、揺らぐ炎へ置き換える（動きと大きさは元の部品に従う） */
export function flameify(mesh, k = 1.35, gain = 0.5) {
  mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox, h = b.max.y - b.min.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), f = createFlame(Math.max(w * 1.25, h * 0.62), h * k, HI ? 4 : 2, gain);
  f.position.set((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2); mesh.material = mesh.material.clone(); mesh.material.visible = false; mesh.castShadow = false; mesh.add(f); return mesh;
}

/** 少ない角で作った輪を、丸い輪に細かくする（円に近いものだけ）。戻り値 null ならそのまま */
/** 5〜8 角の手足や胴を 12 角にする（n=4 の大きな箱はそのまま）。[色, 角数, 断面] を返す。断面は [y, 半幅, 半奥行, …] */
export function roundSec(c, n, sec, m = 12, any = HI) {
  if (!any || n < 4 || n >= m || (n === 4 && Math.max(...sec.map((s) => s[1])) > 13)) return [c, n, sec];
  const q = [0.86, 0.96, 0.97, 0.97, 0.95, 0.96, 0.97, 0.98][n - 4] ?? 0.99;
  return [typeof c === 'function' ? (k, i) => c(k, Math.floor(i * n / m)) : c, m, sec.map(([y, w, d = w, ...r]) => [y, w * q, d * q, ...r])];
}

export function roundRings(rings, m = 4, any = HI) {   /* any：スマホでも丸くする */
  if (!any) return null; const n = rings[0].length; if (n < 5 || n > 20) return null;
  for (const r of rings) { if (r.length === 1) continue; if (r.length !== n) return null; const c = [0, 1, 2].map((k) => r.reduce((a, p) => a + p[k], 0) / n), d = r.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])), a = Math.max(...d), b = Math.min(...d); if (a - b > a * 0.07) return null; const e = r.map((p, i) => { const q = r[(i + 1) % n]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }); if (Math.max(...e) - Math.min(...e) > Math.max(...e) * 0.12) return null; }
  return rings.map((r) => { if (r.length === 1) return r; const out = [], c = [0, 1, 2].map((k) => r.reduce((a, p) => a + p[k], 0) / n), sn = Math.sin(TAU_ / n); for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; for (let q = 0; q < m; q++) { const u = q / m, A = Math.sin((1 - u) * TAU_ / n) / sn, B = Math.sin(u * TAU_ / n) / sn; out.push([0, 1, 2].map((k) => c[k] + (a[k] - c[k]) * A + (b[k] - c[k]) * B)); } } return out; });
}
const TAU_ = Math.PI * 2;
/** 開いたままの底をふさぐ。水平な縁が輪になっていて、面がそこから上へ立ち上がっている所だけ（口の開いた壺の上側などは対象外）。o={positions, colors} に面を足す */
export function sole(o, idx = null, from = 0) {   /* idx：骨の番号の列。from：この頂点から先だけを見る */
  if (!HI || (o.soled && !from) || o.target?.length) return o; const P = o.positions, C = o.colors, nv = P.length / 3, w = C ? C.length / nv : 0; if (nv < 9 || (w !== 3 && w !== 4)) return o; if (!o.joints) o.soled = true;
  const [vid, N] = weld(P, nv);
  const E = new Map(); for (let t = from; t < nv; t += 3) for (let q = 0; q < 3; q++) { const a = t + q, b = t + (q + 1) % 3, c = t + (q + 2) % 3; if (vid[a] === vid[b]) continue; E.set(vid[a] * N + vid[b], [a, b, c]); }
  const next = new Map(), bad = new Set(); for (const [k, [a, b, c]] of E) { if (E.has(vid[b] * N + vid[a])) continue; const y = P[a * 3 + 1]; if (Math.abs(y - P[b * 3 + 1]) > 0.35 || P[c * 3 + 1] < y + 0.35) continue; if (next.has(vid[a])) bad.add(vid[a]); next.set(vid[a], [vid[b], a, b]); }
  const seen = new Set(); for (const s of next.keys()) { if (seen.has(s)) continue; const L = []; let v = s; while (next.has(v) && !seen.has(v) && !bad.has(v)) { seen.add(v); const e = next.get(v); L.push(e); v = e[0]; } if (v !== s || L.length < 3) continue;
    const m = [0, 0, 0], col = [0, 0, 0]; for (const [, a] of L) for (let q = 0; q < 3; q++) { m[q] += P[a * 3 + q] / L.length; col[q] += C[a * w + q] / L.length * 0.72; }
    for (const [, a, b] of L) for (const i of [b, a, -1]) { for (let q = 0; q < 3; q++) P.push(i < 0 ? m[q] : P[i * 3 + q]); C.push(...col); if (w === 4) C.push(1); if (idx) for (let q = 0; q < 4; q++) idx.push(idx[(i < 0 ? a : i) * 4 + q]); } }
  return o;
}
/** スマホ：升目に入る同じ色の点を1つにまとめ、つぶれた面を捨てる */
/** 色の仲間（0〜996）。同じ色を濃淡で塗り分けた面は同じ仲間にして、間引いたときに境目の点がずれて穴があくのを防ぐ */
export function hue(C,j) {
  const r=C[j], g=C[j+1], b=C[j+2], m=Math.max(r,g,b,.002), q=v=>Math.round(Math.sqrt(v/m)*6);
  return (q(r)*49+q(g)*7+q(b)+Math.max(0,Math.round(3+Math.log2(m)*.55))*343)%997;
}
export function gather(o,grid,idx=null) {   /* idx：骨の番号の列（4つ組）。関節の違う点はまとめない */
  if(o.gathered) return; o.gathered=true;
  const P=o.positions, C=o.colors, n=P.length/3, M=new Map(), id=new Int32Array(n), kind=new Uint8Array(n), grain=new Map(), J=o.joints?new Uint8Array(n):null, from=o.joints?.map(q=>q.start);
  from?.forEach((s,k)=>J.fill(k,s));
  for(const [a,b,k] of o.kinds||[]) kind.fill(k,a,b);
  const tiny=o.minor && new Uint8Array(n), minor=[]; for(const [a,b] of o.minor||[]) tiny.fill(1,a,b);   /* 遠くで省く小さな飾り（war3.js） */
  for(const [i,x,y] of o.grain||[]) grain.set(i,[x,y]);
  const part=grid, whole=new Uint8Array(n); for(const [a,b] of o.fine||[]) whole.fill(2,a,b); for(const [a,b] of o.whole||[]) whole.fill(1,a,b);   /* fine：顔など、細かい升目でまとめる所 */
  for(let i=0;i<n;i++) {
    if(whole[i]===1) { id[i]=i; continue; }
    const grid=whole[i]===2?1.3:part;
    const k=(Math.round(P[3*i]/grid)+2048)*16777216+(Math.round(P[3*i+1]/grid)+2048)*4096+Math.round(P[3*i+2]/grid)+2048+hue(C,3*i)*68719476736+(idx?idx[4*i]%120:J?J[i]:0)*68719476736*1024;
    let q=M.get(k); if(q===undefined) M.set(k,q=i); id[i]=q;
  }
  const p=[], c=[], kinds=[], g=[], ix=[], cape=o.cape&&[Infinity,0]; let jt=0;
  for(let i=0;i<n;i+=3) {
    if(from) while(jt<from.length && from[jt]<=i) o.joints[jt++].start=p.length/3;
    if(id[i]===id[i+1]||id[i+1]===id[i+2]||id[i]===id[i+2]) continue;
    const at=p.length/3, k=kind[i], last=kinds.at(-1);
    if(cape && i>=o.cape[0] && i<o.cape[1]) { cape[0]=Math.min(cape[0],at); cape[1]=at+3; }   /* マントの揺れる範囲も付け替える */
    if(k) { if(last && last[1]===at && last[2]===k) last[1]=at+3; else kinds.push([at,at+3,k]); }
    if(tiny?.[i]) { const m=minor.at(-1); if(m && m[1]===at) m[1]=at+3; else minor.push([at,at+3]); }
    for(let j=i;j<i+3;j++) { if(grain.has(j)) g.push([p.length/3,...grain.get(j)]); if(idx) ix.push(idx[4*j],idx[4*j+1],idx[4*j+2],idx[4*j+3]); const q=3*id[j]; p.push(P[q],P[q+1],P[q+2]); c.push(C[3*j],C[3*j+1],C[3*j+2]); }
  }
  if(from) while(jt<from.length) o.joints[jt++].start=p.length/3;
  if(idx) { idx.length=0; for(const q of ix) idx.push(q); }
  if(cape) o.cape=[...cape,o.cape[2]];
  o.digits=null;   /* 指1本ずつの動きは PC だけ */
  o.positions=p; o.colors=c; if(o.kinds) o.kinds=kinds; if(tiny) o.minor=minor; if(o.grain) o.grain=g;
}
/** なだらかな角だけ陰影をつなげる（index なしの面） */
export function crease(...a) { const g = creaseSteps(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* creaseSteps(g, deg = 38, round = true) {   /* 途中で何度か手を離す */
  const P = g.attributes.position.array, n = g.attributes.position.count, F = new Float32Array(n); let N = g.attributes.normal; if (!N) { N = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('normal', N); } const O = N.array, lim = Math.cos(deg * Math.PI / 180);
  for (let t = 0; t < n; t += 3) { const a = t * 3, ux = P[a + 6] - P[a + 3], uy = P[a + 7] - P[a + 4], uz = P[a + 8] - P[a + 5], vx = P[a] - P[a + 3], vy = P[a + 1] - P[a + 4], vz = P[a + 2] - P[a + 5], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1; F[t] = x / l; F[t + 1] = y / l; F[t + 2] = z / l; }
  yield; /* 同じ場所の頂点を、もとの順のまま一続きに並べる */
  const [id, V] = weld(P, n), at = new Int32Array(V + 1), L = new Int32Array(n), fill = new Int32Array(V); for (let i = 0; i < n; i++) at[id[i] + 1]++; for (let v = 0; v < V; v++) at[v + 1] += at[v]; for (let i = 0; i < n; i++) { const v = id[i]; L[at[v] + fill[v]++] = i - i % 3; } yield;
  for (let i = 0; i < n; i++) {
    const t = i - i % 3, a = F[t], b = F[t + 1], c = F[t + 2], s = at[id[i]], e = at[id[i] + 1]; let x = 0, y = 0, z = 0, thin = 1;
    for (let k = s; k < e; k++) { const j = L[k], u = F[j], v = F[j + 1], w = F[j + 2], d = a * u + b * v + c * w; if (d < -0.985) thin = 0.5;   /* 裏どうしが重なる一枚の面（花びら・紙・布）。長さ0.5の法線を「薄い」の印にする */ if (d > lim) { x += u; y += v; z += w; } }
    let l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-6) { /* つぶれた三角形：隣の面の向きを借りる。長さ0のままだと、描画の計算が壊れて画面が白く飛ぶ */ x = y = z = 0; for (let k = s; k < e; k++) { const j = L[k]; x += F[j]; y += F[j + 1]; z += F[j + 2]; } l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-6) { x = z = 0; y = l = 1; } } l /= thin; O[i * 3] = x / l; O[i * 3 + 1] = y / l; O[i * 3 + 2] = z / l; if (i % 9000 === 8999) yield;
  }
  N.needsUpdate = true; return HI && round && g.attributes.color ? yield* curveSteps(g, deg) : g;
}

/** 角ばった輪の列を、なめらかな曲面に割り直す。c は輪ごとの色（値・配列・関数）。戻り値 [色, 輪] */
export function organic(c, rings, mu = 3, mv = 3, cap = 2, on = HI) {
  const n = Math.max(...rings.map((r) => r.length)); if (!on || n < 3 || rings.some((r) => r.length !== n && r.length !== 1)) return [c, rings];
  const tint = (k, i) => (typeof c === 'function' ? c(k, i) : Array.isArray(c) ? c[k] : c), cr = (a, b, d, e, t, s) => { const o = [0, 0, 0], t2 = t * t, t3 = t2 * t; for (let q = 0; q < 3; q++) { const m1 = (d[q] - a[q]) * s, m2 = (e[q] - b[q]) * s; o[q] = (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * d[q] + (t3 - t2) * m2; } return o; };
  if (n > 8) mu = Math.min(mu, cap); const N = n * mu, fine = rings.map((r) => { if (r.length === 1) return Array.from({ length: N }, () => r[0]); const o = []; for (let i = 0; i < n; i++) for (let u = 0; u < mu; u++) o.push(cr(r[(i + n - 1) % n], r[i], r[(i + 1) % n], r[(i + 2) % n], u / mu, 0.55)); return o; });
  if (rings.length === 2) mv = 1; const out = []; for (let k = 0; k < fine.length - 1; k++) { const A = fine[Math.max(0, k - 1)], B = fine[k], C = fine[k + 1], D = fine[Math.min(fine.length - 1, k + 2)]; for (let v = 0; v < mv; v++) out.push(B.map((_, i) => cr(A[i], B[i], C[i], D[i], v / mv, 0.42))); } out.push(fine.at(-1));
  if (rings[0].length === 1) out[0] = [rings[0][0]]; if (rings.at(-1).length === 1) out[out.length - 1] = [rings.at(-1)[0]];
  return [(k, i) => tint(Math.floor(k / mv), Math.floor(i / mu)), out];
}

/** organic の色を、帯ごと・辺ごとの配列で返す版 */
export function organicBands(c, rings, mu = 2, mv = 2, on = HI) {
  const [f, out] = organic((k, i) => { const b = Array.isArray(c) ? c[k] : c; return Array.isArray(b) ? b[i % b.length] : b; }, rings, mu, mv, 2, on); if (out === rings) return [c, rings];
  const N = Math.max(...out.map((r) => r.length)); return [out.slice(1).map((_, k) => Array.from({ length: N }, (_, i) => f(k, i))), out];
}

/** 小さすぎて見えない面を、組み立てのときに間引く（スマホ用）。grid=この大きさより細かい形はまとめる */
export function thin(g, GRID = 12) {
  if (g.index || g.morphAttributes.position) return g; const at = g.attributes, P = at.position.array, n = at.position.count, M = new Map(), id = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = (Math.round(P[i*3]/GRID)+2048)*16777216+(Math.round(P[i*3+1]/GRID)+2048)*4096+Math.round(P[i*3+2]/GRID)+2048; let q = M.get(k); if (q === undefined) M.set(k,q = i); id[i] = q; }
  const keep = []; for (let i = 0; i < n; i += 3) if (id[i]!==id[i+1] && id[i+1]!==id[i+2] && id[i]!==id[i+2]) keep.push(i,i+1,i+2);
  for (const [name,a] of Object.entries(at)) { const z = a.itemSize, o = new a.array.constructor(keep.length*z); keep.forEach((i,k) => { const f = name==='position' ? id[i] : i; for (let q=0; q<z; q++) o[k*z+q] = a.array[f*z+q]; }); g.setAttribute(name,new THREE.BufferAttribute(o,z,a.normalized)); }
  return g;
}
