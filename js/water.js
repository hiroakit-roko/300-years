// 海と湖の水面。岸からの距離を1枚の絵に焼いておき、浅瀬の色・波打ち際の泡・底に揺れる光・さざ波・空の映りこみを画素ごとに描く。
import * as THREE from 'three';
const PX = 8, PAD = 3;   /* 1マスを何画素で持つか、地図の外に足すマス数 */

/** 1次元の距離変換（二乗距離） */
function edt(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = Infinity; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
}
function blur(a, W, H, r) {
  const b = new Float32Array(W * H), c = new Float32Array(W * H), K = []; let S = 0; const R = Math.ceil(r * 2); for (let i = -R; i <= R; i++) { const g = Math.exp(-i * i / (2 * r * r)); K.push([i, g]); S += g; }
  const cl = (x, m) => x < 0 ? 0 : x >= m ? m - 1 : x;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (const [i, g] of K) s += a[y * W + cl(x + i, W)] * g; b[y * W + x] = s / S; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (const [i, g] of K) s += b[cl(y + i, H) * W + x] * g; c[y * W + x] = s / S; }
  return c;
}
/** 岸からの距離（マス単位、水の中が正）。マス目の角は、ぼかしてから距離を測って丸める */
export function shoreMap(w, h, isWater) {
  const W = (w + PAD * 2) * PX, H = (h + PAD * 2) * PX, a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.floor(x / PX) - PAD, Y = Math.floor(y / PX) - PAD; a[y * W + x] = X < 0 || Y < 0 || X >= w || Y >= h || isWater(X, Y) ? 1 : 0; }
  const m = blur(a, W, H, 3.3), N = Math.max(W, H), f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N + 1), z = new Float64Array(N + 2), g = new Float64Array(W * H), FAR = 1e8;
  for (let i = 0; i < W * H; i++) g[i] = m[i] > 0.56 ? FAR : 0;
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt(f, H, d, v, z); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; edt(f, W, d, v, z); for (let x = 0; x < W; x++) g[y * W + x] = d[x]; }
  const o = new Float32Array(W * H); for (let i = 0; i < W * H; i++) o[i] = Math.min(6, Math.sqrt(g[i]) / PX);
  const s = blur(o, W, H, 1.3), u = new Uint16Array(W * H); for (let i = 0; i < W * H; i++) u[i] = THREE.DataUtils.toHalfFloat(s[i]);
  const t = new THREE.DataTexture(u, W, H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { t, box: new THREE.Vector4(PAD, PAD, w + PAD * 2, h + PAD * 2) };
}

const GLSL = `
  uniform float uWT; uniform sampler2D uWD; uniform vec4 uWB; uniform vec2 uWO; uniform vec3 uSky, uSea;
  float wH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.0); }
  /* なめらかな乱数と、その傾き */
  vec3 wN(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    float a = wH(i), b = wH(i + vec2(1.0, 0.0)), c = wH(i + vec2(0.0, 1.0)), d = wH(i + vec2(1.0));
    return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
  /* 底に揺れる光の網 */
  float wLace(vec2 p, float t) { p = mat2(0.83, 0.56, -0.56, 0.83) * p; p += 1.1 * (vec2(wN(p * 0.83 + t * 0.07).x, wN(p.yx * 0.83 + 9.0 - t * 0.06).x) - 0.5); float a = abs(wN(p).x * 2.0 - 1.0), b = abs(wN(mat2(0.6, 0.8, -0.8, 0.6) * p * 2.3 + 4.0).x * 2.0 - 1.0); return (1.0 - smoothstep(0.0, 0.34, a)) * 0.65 + (1.0 - smoothstep(0.0, 0.42, b)) * 0.45; }
  float wCaus(vec2 p, float t) { float k = 0.0; mat2 r = mat2(0.80, 0.60, -0.60, 0.80); for (int i = 0; i < 2; i++) { vec2 q = p + 0.55 * vec2(sin(p.y * 1.7 + t * 0.9), cos(p.x * 1.5 - t * 0.8)); vec3 n = wN(q * 1.9 + float(i) * 7.0 + t * 0.16); k += pow(1.0 - abs(n.x * 2.0 - 1.0), 4.0) * 0.6; p = r * p * 1.35 + 3.1; } return k; }
  float wShore, wFoam; vec3 wNrm;
`;
/** 水の材質に描き方を足す。u は毎コマ更新する値 */
export function waterize(mat, low) {
  const u = { uWT: { value: 0 }, uWD: { value: null }, uWB: { value: new THREE.Vector4(0, 0, 1, 1) }, uWO: { value: new THREE.Vector2() }, uSky: { value: new THREE.Color('#9fc9ea') }, uSea: { value: new THREE.Vector3(1, 1, 1) } };
  mat.userData.water = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += sin(position.x * 1.3 + uWT * 1.1) * 0.018 + sin(position.z * 1.7 + uWT * 0.8) * 0.014 + sin((position.x + position.z) * 0.6 + uWT * 0.5) * 0.014;`);
    sh.fragmentShader = GLSL + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 P = vWPos.xz; float T = uWT;
          float d0 = texture2D(uWD, (P - uWO + uWB.xy) / uWB.zw).r;
          vec3 b = wN(P * 2.3 + 5.0), b2 = wN(P * 6.1 - T * 0.05);
          float d = d0 + (b.x - 0.5) * 0.10 + (b2.x - 0.5) * 0.035;                      /* 岸の線を、まっすぐにしない */
          d -= 0.022 * sin(T * 0.9 + b.x * 5.0 + P.x * 0.7);                             /* 寄せて返す */
          if (d < 0.0) discard;
          wShore = d;
          float px = length(fwidth(P));
          /* さざ波：向きの違う3つを重ねる。遠くでは細かいものから消して、ちらつかせない */
          vec2 g = 0.16 * wN(P * 1.1 + vec2(T * 0.22, T * 0.13)).yz;
          g += 0.17 * (1.0 - smoothstep(0.10, 0.45, px)) * wN(mat2(0.8, 0.6, -0.6, 0.8) * P * 2.7 + vec2(-T * 0.34, T * 0.29)).yz * mat2(0.8, 0.6, -0.6, 0.8);
          ${low ? '' : 'g += 0.13 * (1.0 - smoothstep(0.04, 0.18, px)) * wN(mat2(0.28, 0.96, -0.96, 0.28) * P * 6.8 + vec2(T * 0.7, -T * 0.52)).yz * mat2(0.28, 0.96, -0.96, 0.28);'}
          g *= 0.35 + 0.65 * smoothstep(0.05, 0.9, d);                                   /* 岸の近くは静か */
          wNrm = normalize(vec3(-g.x, 1.0, -g.y));
          /* 深さの色：砂の透ける浅瀬 → 青緑 → 深い青 */
          float k1 = smoothstep(0.0, 0.55, d), k2 = smoothstep(0.35, 2.2, d + (b.x - 0.5) * 0.3);
          vec3 c = mix(mix(vec3(0.24, 0.58, 0.53), vec3(0.045, 0.34, 0.41), k1), vec3(0.012, 0.135, 0.255), k2) * uSea;
          float a = mix(0.18, 0.80, k1) + 0.14 * k2;
          float sh = (1.0 - k1 * 0.75) * (1.0 - k2) * smoothstep(0.02, 0.16, d) * (1.0 - smoothstep(0.08, 0.3, px));
          if (sh > 0.01) { float q = wCaus(P * 2.6 + g * 0.8, T); q = q * q * sh; c += vec3(0.50, 0.62, 0.46) * q * 0.5; a += q * 0.16; }
          /* 泡：岸に寄せる筋が2〜3本。ちぎれて薄くなる */
          float n = mix(wLace(P * 8.0, T), 0.42, smoothstep(0.05, 0.16, px)), w = d + (wN(P * 1.7 + 11.0).x - 0.5) * 0.35;
          float f = fract(w * 2.3 + T * 0.11), band = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.05, 0.42, f)) * (1.0 - smoothstep(0.15, 0.85, d)) * smoothstep(0.25, 0.6, wN(P * 0.9 + T * 0.04).x);
          float e = max(band * n * 1.5, (1.0 - smoothstep(0.0, 0.12, d)) * (0.45 + 0.75 * n));
          wFoam = clamp(e, 0.0, 1.0) * 0.85;
          c = mix(c, vec3(0.86, 0.91, 0.90), wFoam); a = mix(a, 0.92, wFoam);
          diffuseColor = vec4(c, clamp(a, 0.0, 1.0) * smoothstep(0.0, 0.03, d)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.17, 0.9, wFoam);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(wNrm, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(cameraPosition - vWPos), R = reflect(-V, wNrm); float F = 0.02 + 0.98 * pow(1.0 - max(dot(V, wNrm), 0.0), 5.0);
          float cl = wN(R.xz / max(R.y, 0.3) * 0.8 + vWPos.xz * 0.12 + uWT * 0.02).x;     /* 空の明るい所と雲のむら */
          vec3 S = uSky * mix(0.72, 1.28, smoothstep(0.2, 0.85, cl)); F = min(1.0, F * 1.7 + 0.05) * (1.0 - wFoam);
          totalEmissiveRadiance += S * F; diffuseColor.rgb *= 1.0 - F; diffuseColor.a = max(diffuseColor.a, F * smoothstep(0.0, 0.2, wShore)); }`);
  };
  return mat;
}
