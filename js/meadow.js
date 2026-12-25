// 草地に散らす、立体の草株と小さな野の花。建物・道・水・山の上には生やさない。12マス四方ずつにまとめ、遠い区画は描かない。
import * as THREE from 'three';
import { TERRAIN as T, FEAT } from './data.js';
import { landOf } from './lands.js';
import { roads } from './roads.js';
import { grassMat } from './nature.js';
import { HI } from './detail.js';

const PER = HI ? 13 : 7, BL = HI ? 11 : 5, FAT = HI ? 1 : 1.5, RIB = HI ? [[0, 1], [0.4, 0.95], [0.75, 0.6], [1, 0.06]] : [[0, 1], [0.55, 0.85], [1, 0.06]], C = 12, hs = (x, y, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
/** 盤面の大きさで見えるように、葉を太めにした株。高さ 1 */
function tuft() {
  const P = [], K = [], N = [], I = []; for (let b = 0; b < BL; b++) { const a = b * 2.4, r = 0.1 + 0.32 * hs(b, 1, 1), lean = 0.22 + 0.5 * hs(b, 2, 2), H = 0.55 + 0.45 * hs(b, 3, 3), w = (0.05 + 0.03 * hs(b, 4, 4)) * FAT, ca = Math.cos(a), sa = Math.sin(a), v0 = P.length / 3; RIB.forEach(([f, k], i) => { const q = r + lean * f * f, y = H * (f - 0.2 * lean * f * f); for (const s of [-1, 1]) { P.push(ca * q - sa * w * k * s, y, sa * q + ca * w * k * s); const c = 0.42 + 0.85 * f; K.push(c, c, c * 0.9); N.push(ca * 0.3 - sa * s * 0.35, 1, sa * 0.3 + ca * s * 0.35); } if (i < RIB.length - 1) { const v = v0 + i * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}
const TUFT = [0.235, 0.44, 0.27];
export class Meadow {
  constructor(world, wrap) { this.world = world; this.mat = wrap(grassMat()); this.g = new THREE.Group(); this.key = null; this.chunks = []; }
  clear() { for (const c of this.chunks) c.m.dispose(); this.g.clear(); this.g.removeFromParent(); this.chunks = []; this.key = null; }
  /** 建物や道が変わった区画だけ、草の並びを作り直す */
  sync(s, ox, oz) {
    const net = roads(s); if (this.w !== s.w || this.h !== s.h || !this.chunks.length) { this.clear(); this.w = s.w; this.h = s.h; this.geo ||= tuft(); for (let y = 0; y < s.h; y += C) for (let x = 0; x < s.w; x += C) { const m = new THREE.InstancedMesh(this.geo, this.mat, C * C * PER); m.count = 0; m.receiveShadow = true; m.userData.noLod = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(x + C / 2 + ox, 0, y + C / 2 + oz), C * 0.75); this.g.add(m); this.chunks.push({ m, x, y, key: null }); } }
    if (this.g.parent !== this.world) this.world.add(this.g);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), k3 = new THREE.Vector3(), c = new THREE.Color();
    for (const ch of this.chunks) {
      const F = landOf(s).tuft || TUFT; let key = (net.sig + F[0] * 1e6) | 0; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = ch.x + i, y = ch.y + j; if (x >= s.w || y >= s.h) continue; const t = y * s.w + x; key = (Math.imul(key, 31) + (s.b[t] ? 7 : 0) + s.terrain[t]) | 0; } if (key === ch.key) continue; ch.key = key; let n = 0;
      for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = ch.x + i, y = ch.y + j, t = y * s.w + x; if (x >= s.w || y >= s.h || s.b[t] || s.feat[t] === FEAT.WONDER || s.terrain[t] !== T.GRASS && s.terrain[t] !== T.FOREST || Math.abs(x - s.cx) <= 1 && Math.abs(y - s.cy) <= 1) continue;
        const wet = (a, b) => { const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < s.w && Y < s.h && s.terrain[Y * s.w + X] === T.WATER; }, W = [wet(-1, 0), wet(1, 0), wet(0, -1), wet(0, 1)];
        for (let k = 0; k < PER; k++) { const u = hs(x, y, k), v = hs(y, x, k + 20), X = x + u, Y = y + v, thick = 0.5 + 0.5 * Math.sin(X * 1.7 + Math.sin(Y * 1.3) * 2) * Math.sin(Y * 1.9 + 1); if (hs(x, y, k + 40) > 0.3 + 0.7 * thick) continue; if (W[0] && u < 0.3 || W[1] && u > 0.7 || W[2] && v < 0.3 || W[3] && v > 0.7) continue;
          if (net.near[t] < 1.6 && net.edges.some((e) => e.pts.some((a) => Math.abs(a[0] - X) < 0.3 && Math.abs(a[1] - Y) < 0.3))) continue;
          const h = 0.05 + 0.055 * hs(x, y, k + 60) * (0.5 + thick); M.compose(p.set(X + ox, -0.004, Y + oz), q.setFromAxisAngle(up, u * 40), k3.set(h * 0.8, h, h * 0.8)); ch.m.setMatrixAt(n, M); ch.m.setColorAt(n, c.setHSL(F[0] + 0.05 * v, F[1], F[2] + 0.1 * hs(x, y, k + 80))); n++; } }
      ch.m.count = n; ch.m.instanceMatrix.needsUpdate = true; if (ch.m.instanceColor) ch.m.instanceColor.needsUpdate = true;
    }
  }
  /** 遠い区画を消し、風を進める */
  update(t, cam) { this.mat.userData.u.time.value = t % 3000; for (const { m } of this.chunks) m.visible = m.count > 0 && m.boundingSphere.center.distanceTo(cam.position) < (HI ? 18 : 15); }
}
