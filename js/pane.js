// 乗り物や建物の窓ガラス。空と地平の映り込みを、面を増やさずに材質だけで見せる。頂点の色が「ガラスの色」の面にだけ効く。
const lin = (c) => { const v = [16, 8, 0].map((s) => { const x = ((c >> s) & 255) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }), l = Math.hypot(...v); return { d: v.map((x) => (x / l).toFixed(4)).join(), l }; };
/** 材質 mat のうち、色合いが hues のどれかと同じ面を、空を映すガラスにする（明るさは limit 倍まで同じ仲間とみなす）。wall=1 は建物の窓：もとの色を沈め、見下ろしても空が映るように少し上を向かせる */
export function glassy(mat, hues = [0x244660], limit = 3.4, wall = 0) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float gPane = 0.0;
        #ifdef USE_COLOR
          { float m = length(vColor.rgb); ${hues.map(lin).map(({ d, l }) => `gPane = max(gPane, smoothstep(0.9965, 0.9988, dot(vColor.rgb / max(m, 1e-4), vec3(${d}))) * (1.0 - smoothstep(${(l * limit * 0.92).toFixed(3)}, ${(l * limit).toFixed(3)}, m)));`).join(' ')} }
        #endif
        roughnessFactor = mix(roughnessFactor, 0.16, gPane);`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'normal = normalize(mix(normal, nonPerturbedNormal, gPane));   /* 布目や木目の凹凸を、ガラスには乗せない */\n #include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (gPane > 0.01) {
          vec3 eye = normalize(vViewPosition), R = inverseTransformDirection(reflect(-eye, normal), viewMatrix); ${wall ? 'if (abs(inverseTransformDirection(normal, viewMatrix).y) < 0.5) R.y += 0.62; reflectedLight.directDiffuse *= 1.0 - 0.72 * gPane; reflectedLight.indirectDiffuse *= 1.0 - 0.55 * gPane;' : ''} float fr = 0.17 + 0.83 * pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 4.0);
          float cl = sin(R.x * 5.0 + R.y * 7.0 + 1.3) * sin(R.z * 4.0 - R.y * 9.0) + 0.45 * sin(R.x * 13.0 - R.z * 11.0);   /* 雲のむら */
          vec3 sky = mix(vec3(0.82, 0.88, 0.92), vec3(0.24, 0.46, 0.80), smoothstep(0.0, 0.7, R.y)); sky = mix(sky, vec3(1.0), 0.55 * smoothstep(0.15, 0.7, cl) * smoothstep(0.02, 0.3, R.y));
          vec3 land = mix(vec3(0.34, 0.38, 0.27), vec3(0.16, 0.19, 0.14), smoothstep(0.0, -0.5, R.y)); float hz = smoothstep(-0.05, 0.05, R.y);
          reflectedLight.indirectSpecular += mix(land, sky, hz) * fr * dot(irradiance, vec3(0.333)) * RECIPROCAL_PI * ${wall ? '2.1' : '1.5'} * gPane;
        }`);
  };
  mat.customProgramCacheKey = () => key + '|pane' + hues.join() + '/' + wall; return mat;
}
/** ガラスの奥に見える人影。at(横, 縦) は窓の面の上の点（どちらも模型の寸法、左右の中心・窓の下端が 0）。色はガラスと同じ色合いなので、上に空が映る。r=頭の半径、y=あごの高さ */
export const DIM = 0x33617f, LIT = 0x427ba6;
export function rider(b, at, { r = 6, y = 20, turn = 0 } = {}) {
  const N = 16, fan = (c, P, o = 0) => { const q = P.map(([u, v]) => at(u, v, o)); for (let i = 2; i < q.length; i++) b.face(c, q[0], q[i - 1], q[i]); }, oval = (x, v, a, d) => Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [x + a * Math.cos(t), v + d * Math.sin(t)]; });
  const S = r * 2.25, top = y - r * 0.35, side = [[0.3, 0.12], [0.45, 0], [0.78, -0.12], [0.95, -0.42], [1, -0.9]].map(([u, v]) => [u * S, top + v * r * 1.5]).filter(([, v]) => v > 0.5);
  fan(DIM, [...side, [S, 0.4], [-S, 0.4], ...side.reverse().map(([u, v]) => [-u, v])]);   /* 肩と胸 */
  fan(DIM, [[-r * 0.36, top - r * 0.2], [r * 0.36, top - r * 0.2], [r * 0.36, y + r * 0.5], [-r * 0.36, y + r * 0.5]], 0.05);
  fan(LIT, oval(turn * r * 0.12, y + r * 1.02, r * 0.88, r * 1.1), 0.12);   /* 顔 */
  fan(DIM, oval(-turn * r * 0.16, y + r * 1.5, r * 0.98, r * 0.78), 0.2);   /* 髪 */
}
