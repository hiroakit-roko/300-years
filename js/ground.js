// 地面の質感：草の葉・小石・土の絵を1枚描いておき、大きさと向きを変えて重ねる。水ぎわは砂利に替え、草との境目をぎざぎざにする。
import * as THREE from 'three';
import { HI } from './detail.js';
const { sin, cos, PI, floor, min, max } = Math, TAU = PI * 2, N = HI ? 1024 : 512, Z = N / 1024;   /* スマホは絵を半分の大きさで描く（同じ模様・同じ密度の範囲） */
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let tex;
/** 赤=草の葉、緑=小石、青=大きなむら。端はつながる */
function groundTexture() {
  if (tex) return tex; const R = rng(7), sheet = (bg) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = bg; g.fillRect(0, 0, N, N); g.lineCap = 'round'; return g; };
  const wrap = (x, y, r, f) => { for (const a of [0, N, -N]) for (const b of [0, N, -N]) if (x + a > -r && x + a < N + r && y + b > -r && y + b < N + r) f(x + a, y + b); };
  /* 草：暗い根元から順に、明るい葉を上へ重ねる */
  const G = sheet('#3a3a3a'), nG = HI ? 15000 : 13000, fat = HI ? 1 : 1.08; for (let i = 0; i < nG; i++) { const q = i / nG, x = R() * N, y = R() * N, a = R() * TAU, L = (15 + R() * 22) * Z, k = (R() - 0.5) * 1.3, v = floor(58 + 105 * q + 66 * (R() - 0.4)); wrap(x, y, 44, (X, Y) => { G.strokeStyle = `rgb(${v},${v},${v})`; G.lineWidth = (2.2 + R() * 1.8) * Z * fat; G.beginPath(); G.moveTo(X, Y); G.quadraticCurveTo(X + cos(a) * L * 0.5, Y + sin(a) * L * 0.5, X + cos(a + k) * L, Y + sin(a + k) * L); G.stroke(); }); }
  /* 小石：丸い石を大きい順に、上を明るく下を暗く */
  const S = sheet('#565656'), nS = HI ? 5200 : 4400; for (let i = 0; i < nS; i++) { const r = (3 + 19 * (1 - i / nS) ** 3 * (0.6 + 0.4 * R()) + 2 * R()) * Z * fat, x = R() * N, y = R() * N, a = R() * PI, e = 0.65 + 0.3 * R(), v = floor(96 + 120 * R()); wrap(x, y, 30, (X, Y) => { S.save(); S.translate(X, Y); S.rotate(a); S.scale(1, e); S.fillStyle = 'rgba(20,20,20,.55)'; S.beginPath(); S.arc(1.5, 2, r + 1, 0, TAU); S.fill(); const d = S.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r); d.addColorStop(0, `rgb(${min(255, v + 34)},${min(255, v + 34)},${min(255, v + 34)})`); d.addColorStop(1, `rgb(${v - 34},${v - 34},${v - 34})`); S.fillStyle = d; S.beginPath(); S.arc(0, 0, r, 0, TAU); S.fill(); S.restore(); }); }
  const lat = {}, vn = (x, y, m) => { const L = (lat[m] ||= Float32Array.from({ length: m * m }, R)), X = floor(x), Y = floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => L[((j % m) + m) % m * m + ((i % m) + m) % m]; return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b; };
  const A = G.getImageData(0, 0, N, N).data, B = S.getImageData(0, 0, N, N).data, o = new Uint8Array(N * N * 4), mean = (D) => { let s = 0; for (let i = 0; i < D.length; i += 4) s += D[i]; return s / (N * N); }, ma = 127 / mean(A), mb = 127 / mean(B);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, u = x / N, v = y / N, n = vn(u * 5, v * 5, 5) * 0.5 + vn(u * 11, v * 11, 11) * 0.28 + vn(u * 29, v * 29, 29) * 0.22; o[i] = min(255, A[i] * ma); o[i + 1] = min(255, B[i] * mb); o[i + 2] = max(0, min(255, 127 + (n - 0.5) * 420)); o[i + 3] = 255; }
  tex = new THREE.DataTexture(o, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
/** 地形の材質に、草・小石・土を描き足す（vWPos は render.js の #terrify が渡す） */
export function groundify(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGT = { value: groundTexture() }; sh.uniforms.uWarm = mat.userData.warm ||= { value: 0 };
    sh.fragmentShader = 'uniform sampler2D uGT; uniform float uWarm; float gdH;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 fn = abs(cross(dFdx(vWPos), dFdy(vWPos))); vec2 P = fn.y > 0.75 * max(fn.x, fn.z) ? vWPos.xz : vec2(fn.x > fn.z ? vWPos.z : vWPos.x, vWPos.y * 1.1);   /* 急な岸は横から貼り、伸びを防ぐ */ vec3 a = texture2D(uGT, P * 0.92).rgb, b = texture2D(uGT, mat2(0.80, 0.60, -0.60, 0.80) * P * 0.41 + 0.3).rgb; vec2 m = vec2(texture2D(uGT, P * 0.071 + 0.17).b, b.b); diffuseColor.rgb *= 0.826;
        float gk = smoothstep(0.98, 1.22, diffuseColor.g / max(diffuseColor.r, 1e-3)); gk = mix(gk, smoothstep(0.38, 0.28, diffuseColor.b / max(diffuseColor.r, 1e-3)), uWarm);   /* 紅葉や枯れ草の土地：緑でなくても草とみなす */
        float bl = a.r * 0.62 + b.r * 0.38, st = a.g * 0.6 + b.g * 0.4;
        vec3 gr = diffuseColor.rgb * mix(0.64, 1.36, bl) * mix(vec3(0.80, 0.90, 0.78), vec3(1.16, 1.07, 0.84), m.x) * mix(0.88, 1.12, m.y);
        float so = smoothstep(0.70, 0.86, m.y * 0.7 + m.x * 0.3 + (0.5 - bl) * 0.35);              /* 草がすり切れて土の見える所 */
        gr = mix(gr, vec3(0.20, 0.135, 0.075) * mix(0.55, 1.5, st), so * 0.6);
        vec3 sd = diffuseColor.rgb * mix(0.5, 1.5, st) * mix(0.86, 1.12, m.y);
        float y = vWPos.y + (b.b - 0.5) * 0.045 + (bl - 0.5) * 0.05, sh = smoothstep(-0.012, -0.034, y);   /* 水ぎわの砂利。草との境は葉の形でぎざぎざに */
        vec3 pb = mix(vec3(0.42, 0.35, 0.235), vec3(0.30, 0.29, 0.26), smoothstep(0.35, 0.65, b.b)) * mix(0.45, 1.6, st);
        pb = mix(pb, sd, smoothstep(-0.12, -0.34, vWPos.y)); pb *= mix(1.0, 0.52, smoothstep(-0.055, -0.085, y));                            /* ぬれた所は暗い */
        diffuseColor.rgb = mix(mix(sd, gr, gk), pb, sh); gdH = mix(bl * 0.0032, st * 0.012, max(sh, 1.0 - gk)); }`)
      .replace('#include <normal_fragment_maps>', !HI ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float fd = 1.0 - smoothstep(0.012, 0.045, length(fwidth(vWPos.xz))); float hx = dFdx(gdH) * fd, hy = dFdy(gdH) * fd; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (hx * r1 + hy * r2); float lm = abs(dt) * 0.8, gl = length(gr); if (gl > lm) gr *= lm / gl; normal = normalize(abs(dt) * normal - gr); }`);
  };
  return mat;
}
/** 舞う花びら・落ち葉・蛍。1粒ずつ向きを変え、くるくる裏返る。kind 0:花びら 1:落ち葉 2:蛍 */
export function driftMat() {
  const u = { uK: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Color('#ffc4dc') }, uH: { value: 900 }, uS: { value: 0.1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uH, uS; varying vec4 vR; varying float vF; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float id = float(gl_VertexID), a = id * 2.399 + uT * (0.5 + 0.9 * fract(id * 0.618)) * (mod(id, 2.0) * 2.0 - 1.0), f = uT * (1.3 + 1.6 * fract(id * 0.381)) + id; gl_PointSize = min(64.0, uS * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -p.z)); vR = vec4(cos(a), sin(a), 0.28 + 0.72 * abs(sin(f)), fract(id * 0.7548)); vF = smoothstep(1.2, 2.6, -p.z); }`,
    fragmentShader: `uniform float uK, uA; uniform vec3 uC; varying vec4 vR; varying float vF; void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float d = length(q); vec3 c = uC; float a;
      if (uK > 1.5) { a = exp(-d * d * 9.0) * 0.8 + smoothstep(0.16, 0.05, d); a *= smoothstep(1.0, 0.7, d); }
      else { q = mat2(vR.x, -vR.y, vR.y, vR.x) * q; q.y /= vR.z; float y = q.x * 0.5 + 0.5, w = uK < 0.5 ? 0.62 * pow(max(0.0, sin(3.1416 * pow(clamp(y, 0.0, 1.0), 1.5))), 0.7) : 0.46 * pow(max(0.0, sin(3.1416 * clamp(y, 0.0, 1.0))), 1.1) * (0.8 + 0.2 * abs(sin(y * 22.0))); float notch = uK < 0.5 ? smoothstep(0.0, 0.12, abs(q.y) + (0.93 - y) * 1.6) : 1.0; float e = w - abs(q.y), aa = fwidth(e) + 1e-4; a = smoothstep(-aa, aa, e) * notch * step(0.0, y) * step(y, 1.0);
        c *= mix(0.78, 1.12, vR.w) * mix(0.72, 1.0, vR.z); c = mix(c, c * (uK < 0.5 ? vec3(0.95, 0.62, 0.74) : vec3(0.6, 0.45, 0.3)), smoothstep(0.35, 0.0, y) * 0.7 + 0.25 * smoothstep(0.05, 0.0, abs(q.y))); }
      if (a < 0.02) discard; gl_FragColor = vec4(c, a * uA * vF);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  m.userData.u = u; return m;
}
/** 夜の灯り。地面に寝かせた光だまりを、下の色に掛けて明るくする（草や石畳の模様がそのまま照らされる）。空中の光の玉だと、地面で水平に切れて見えた */
export function lampPools(max) {
  const g = new THREE.InstancedBufferGeometry(), at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(max * 3), n);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', at(3)); g.setAttribute('color', at(3)); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ uniforms: { uO: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec3 aP, color; varying vec3 vC; varying vec2 vQ; void main(){ vC = color; vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1.45 + aP, 1.0); }',
    fragmentShader: 'uniform float uO; varying vec3 vC; varying vec2 vQ; void main(){ float d = dot(vQ, vQ), f = max(0.0, 1.0 - d); f = f * f / (1.0 + 7.0 * d); gl_FragColor = vec4(mix(vC, vec3(0.9, 0.55, 0.26), 0.45) * f * uO * 5.6, 0.0); }' });
  const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.onBeforeRender = () => { m.uniforms.uO.value = m.opacity; }; return o;
}
/** 虹。7色の帯でなく、切れ目なく移る光。内側はほのかに明るく、外側に色の並びが逆の淡い副虹、足もとは霞に溶ける */
export function bowMat() {
  return new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; varying vec2 vP;
      vec3 spec(float x){ vec3 a = vec3(0.86, 0.50, 0.16), w = vec3(0.30, 0.27, 0.24), c = exp(-pow((vec3(x) - a) / w, vec3(2.0)) * 1.6); c.r += 0.28 * exp(-pow((x - 0.02) / 0.13, 2.0)); return c; }
      void main(){ float r = length(vP), x = (r - 3.74) / 0.72, y = (5.42 - r) / 0.74, e = smoothstep(-0.12, 0.14, x) * smoothstep(1.16, 0.88, x), f = smoothstep(-0.1, 0.2, y) * smoothstep(1.12, 0.8, y), a = vP.y / r;
        vec3 c = spec(x) * e * 0.42 + spec(y) * f * 0.07 + vec3(0.9, 0.95, 1.0) * 0.045 * smoothstep(3.3, 3.8, r) * smoothstep(3.95, 3.75, r);
        gl_FragColor = vec4(c, uK * smoothstep(0.02, 0.4, a) * (0.8 + 0.2 * sin(atan(vP.y, vP.x) * 5.0 + 1.0))); }` });
}
/** 目印の光の柱。ふちと上下をぼかし、平らな板に見えないようにする。r=足もとの半径 h=高さ */
export function beamGlow(color, r, h, opacity) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vBn, vBv; varying float vBy;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vBn = normalMatrix * normal; vBv = -mvPosition.xyz; vBy = uv.y;');
    sh.fragmentShader = 'varying vec3 vBn, vBv; varying float vBy;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float bF = abs(dot(normalize(vBn), normalize(vBv))); diffuseColor.a *= bF * bF * 1.7 * smoothstep(0.08, 0.34, vBy) * (1.0 - smoothstep(0.6, 1.0, vBy));');
  };
  m.customProgramCacheKey = () => 'beamglow'; return new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r, h, 20, 8, true).translate(0, h / 2, 0), m);
}
