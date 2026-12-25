// 画面に映らない木・岩・草を、描く前に省く。複製描き（InstancedMesh）は 1 本でも映れば全部を描いてしまうので、
// 映るものだけを前に詰めて数を減らす。画面の外に立つ物の影が画面へ差し込むことがあるので、影の落ちる先までを含めて判定する。絵は変わらない。
import * as THREE from 'three';

const F = new THREE.Frustum(), PV = new THREE.Matrix4(), M = new THREE.Matrix4(), S = new THREE.Sphere(), D = new THREE.Vector3(), MARGIN = 1;

/** 動かない複製描きの、元の並びと、1つずつの包む球を控える */
function keep(m) {
  const g = m.geometry.userData.lodOf || m.geometry, n = m.count, ball = new Float32Array(n * 4); if (!g.boundingSphere) g.computeBoundingSphere(); m.updateWorldMatrix(true, false);
  for (let i = 0; i < n; i++) { m.getMatrixAt(i, M); S.copy(g.boundingSphere).applyMatrix4(M).applyMatrix4(m.matrixWorld); ball.set([S.center.x, S.center.y, S.center.z, S.radius], i * 4); }
  m.getMatrixAt(0, M); m.userData.instK = Math.cbrt(Math.abs(M.determinant())) || 1;   /* 遠景の形を作るときの大きさ（js/lod.js） */
  m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  return { m, n, ball, mat: m.instanceMatrix.array.slice(), col: m.instanceColor?.array.slice(), on: new Uint8Array(n).fill(1), last: n };
}

export class Cull {
  constructor() { this.list = []; this.key = null; this.was = new Float32Array(20); }
  /** groups: 動かない物の束。key が変わったら（木を切った・町が広がった）控えを作り直す */
  update(groups, camera, sun) {
    if (!this.key || groups.length !== this.key.length || groups.some((g, i) => g !== this.key[i])) { this.key = [...groups]; this.list = []; for (const g of groups) g.traverse((m) => { if (m.isInstancedMesh && (m.count || m.userData.cull) && !m.userData.noCull) this.list.push(this.kept(m)); }); this.was[0] = NaN; }
    camera.updateMatrixWorld(); PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    D.copy(sun.target.position).sub(sun.position); const fall = 1 / Math.max(0.05, -D.y), sx = D.x * fall, sz = D.z * fall, w = this.was, e = PV.elements;
    let same = Math.abs(w[16] - sx) + Math.abs(w[17] - sz) < 0.02; for (let i = 0; same && i < 16; i++) if (w[i] !== Math.fround(e[i])) same = false; if (same) return; w.set(e); w[16] = sx; w[17] = sz;
    F.setFromProjectionMatrix(PV); const P = F.planes, cw = camera.matrixWorld.elements;
    for (const k of this.list) {
      const { m, n, ball, on } = k, cast = m.castShadow; let c = 0, diff = false;
      for (let i = 0; i < n; i++) {
        const o = i * 4, r = ball[o + 3], y = ball[o + 1], t = cast ? Math.max(0, y + r) * 0.5 : 0, X = ball[o] + sx * t, Z = ball[o + 2] + sz * t, Y = y - t, R = r + MARGIN + t * Math.hypot(sx, 1, sz); let v = 1;
        for (let p = 0; p < 6; p++) { const q = P[p], nn = q.normal; if (nn.x * X + nn.y * Y + nn.z * Z + q.constant < -R) { v = 0; break; } }
        if (on[i] !== v) { on[i] = v; diff = true; } c += v;
      }
      /* near=true の束（スマホの木）は、手前から順に並べる。奥の葉は塗る前に省かれる */
      let order = null; if (m.userData.near && c) { const d = k.dist ||= new Float32Array(n), L = k.order ||= new Uint16Array(n); let q = 0; for (let i = 0; i < n; i++) if (on[i]) { const o = i * 4; d[i] = (ball[o] - cw[12]) ** 2 + (ball[o + 1] - cw[13]) ** 2 + (ball[o + 2] - cw[14]) ** 2; L[q++] = i; } order = L.subarray(0, c).sort((a, b) => d[a] - d[b]); }
      if (!diff && !order) continue;
      const A = m.instanceMatrix.array, B = m.instanceColor?.array; let j = 0;
      for (let z = 0; z < (order ? c : n); z++) { const i = order ? order[z] : z; if (!on[i]) continue; for (let a = 0; a < 16; a++) A[j * 16 + a] = k.mat[i * 16 + a]; if (B) for (let a = 0; a < 3; a++) B[j * 3 + a] = k.col[i * 3 + a]; j++; }
      m.count = c; m.visible = c > 0; if (!c) continue;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; if (B) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, c * 3); m.instanceColor.needsUpdate = true; }
    }
  }
  kept(m) { return m.userData.cull ||= keep(m); }
}
