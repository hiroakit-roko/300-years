import * as THREE from 'three';
// 盤面の人や動物が「歩く⇔止まる⇔戦う」を切り替えるとき、1コマで姿勢が入れ替わらないように、直前の姿勢から短い時間でつなぐ。
// 使い方：動かす前に mark(obj, いまの動きの名前)、動かしたあとに settle(obj, dt)。切り替わりの瞬間以外は何も計算しない。
/** t を渡すと、切り替わりの1コマだけ「前の動きをもう少し続けた姿勢」を見て勢いを測り、急に止まらず流れるようにつなぐ（切り替わらないコマでは何も計算しない） */
export function mark(obj, key, t) {
  const u = obj.userData, s = (u.fade ||= { key, age: 9, n: null });
  if (s.key === key) return;
  const old = s.key; s.key = key; s.n = []; s.age = 0; s.v = null;
  for (const c of obj.children) c.traverse((o) => { if (o.userData.roll) return; s.n.push(o, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.position.x, o.position.y, o.position.z); });
  if (t === undefined || (old !== true && old !== 'walk') || !obj.userData.animate) return;
  obj.userData.animate(t, old); const n = s.n, v = s.v = new Float32Array(n.length);
  for (let i = 0; i < n.length; i += 8) {
    const q = n[i].quaternion, p = n[i].position, g = n[i + 1] * q.x + n[i + 2] * q.y + n[i + 3] * q.z + n[i + 4] * q.w < 0 ? -1 : 1;
    v[i + 1] = q.x * g - n[i + 1]; v[i + 2] = q.y * g - n[i + 2]; v[i + 3] = q.z * g - n[i + 3]; v[i + 4] = q.w * g - n[i + 4]; v[i + 5] = p.x - n[i + 5]; v[i + 6] = p.y - n[i + 6]; v[i + 7] = p.z - n[i + 7];
  }
}
const lerp = (a, b, k) => a + (b - a) * k;
export function settle(obj, dt, len = 0.26) {
  const s = obj.userData.fade; if (!s || !s.n) return;
  s.age += dt; const u = s.age / len; if (u >= 1) { s.n = null; if (s.legs) s.legs.scale.y = 1; return; }
  if (s.v && s.age === dt) s.dt = dt;
  const k = u * u * (3 - 2 * u), v = s.v, c = v ? Math.min(6, s.age / Math.max(1e-3, s.dt)) * (1 - u) ** 2 : 0, n = s.n, hip = s.body ? s.body.position.y : 0;
  for (let i = 0; i < n.length; i += 8) {
    const o = n[i], q = o.quaternion, p = o.position, x = n[i + 1] + (c && v[i + 1] * c), y = n[i + 2] + (c && v[i + 2] * c), z = n[i + 3] + (c && v[i + 3] * c), w = n[i + 4] + (c && v[i + 4] * c), g = x * q.x + y * q.y + z * q.z + w * q.w < 0 ? -1 : 1;
    q.set(lerp(x * g, q.x, k), lerp(y * g, q.y, k), lerp(z * g, q.z, k), lerp(w * g, q.w, k)).normalize();
    p.set(lerp(n[i + 5] + (c && v[i + 5] * c), p.x, k), lerp(n[i + 6] + (c && v[i + 6] * c), p.y, k), lerp(n[i + 7] + (c && v[i + 7] * c), p.z, k));
  }
  if (s.legs) s.legs.scale.y = s.body.position.y / hip;   /* 立つ⇔座る：一体の脚の模型を、腰の高さまで伸び縮みさせて離れないようにする */
}

const down = new THREE.Vector3(0, -1, 0), D = new THREE.Vector3(), UP = new THREE.Quaternion(), SIDE = new THREE.Vector3(1, 0, 0), names = (o) => { const m = {}; o.traverse((x) => { if (x.name) m[x.name] = x; }); return m; };
/** 別の模型に入れ替わるとき（主人公の歩き姿と立ち姿など）、消える側の体・頭・腕の形を、現れる側へ引き継ぐ。このあと animate → settle と続ける。
 *  腕は、1本の模型（歩き姿）と、肘で分かれた模型（立ち姿：arm + wrist + 手）の間でも、手先の向きが合うように作り直す */
export function handOver(from, to) {
  const A = names(from), B = names(to), n = [], put = (o, q, p) => { n.push(o, q.x, q.y, q.z, q.w, p.x, p.y, p.z); };
  for (const k of ['body', 'head']) if (A[k] && B[k]) put(B[k], A[k].quaternion, A[k].position);
  const low = A.body ? A.body.position.y : 78, crouch = low < 70;   /* 座った・しゃがんだ姿から */
  for (const [s, hand] of [['L', 'off'], ['R', 'grip']]) {
    const a = A['arm' + s], w = A['wrist' + s], b = B['arm' + s], v = B['wrist' + s], h = B[hand]; if (!a || !b) continue;
    if (w && !v) { D.copy(down).multiplyScalar(30).applyQuaternion(w.quaternion).add(w.position).sub(a.position).normalize(); put(b, new THREE.Quaternion().setFromUnitVectors(down, D), b.position); }
    else if (w && v) { put(b, a.quaternion, a.position); put(v, w.quaternion, w.position); if (h && A[hand]) put(h, A[hand].quaternion, A[hand].position); }
    else if (v) { put(b, a.quaternion, b.position); D.copy(down).multiplyScalar(31).applyQuaternion(a.quaternion).add(b.position); put(v, a.quaternion, D); if (h) { D.addScaledVector(new THREE.Vector3(0, -1, 0).applyQuaternion(a.quaternion), 30); put(h, h.quaternion, D); } }
    else put(b, a.quaternion, b.position);
  }
  if (!A.left && B.left) for (const k of ['left', 'right', 'leftKnee', 'rightKnee']) if (B[k]) { const knee = k.endsWith('Knee'), bend = crouch ? Math.acos(Math.max(0, Math.min(1, low / 78))) : 0; put(B[k], bend ? new THREE.Quaternion().setFromAxisAngle(SIDE, knee ? bend * 1.9 : -bend) : UP, knee ? B[k].position : new THREE.Vector3(B[k].position.x, bend ? low : 78, B[k].position.z)); }   /* そろえた足から歩き出す。座っていたら、曲げたひざを伸ばして立つ */
  if (A.legs) A.legs.scale.y = 1; from.userData.fade = null;
  to.userData.fade = { key: 'in', age: 0, n, body: B.body, legs: B.legs && Math.abs(low - B.body.position.y) > 6 ? B.legs : null };
}
/** 主人公の歩き姿と立ち姿の切り替え。h = { walk, now, halt }。止まるときは、歩き姿のまま足をそろえてから立ち姿へ渡す。見せる模型を返す */
export function heroStep(h, moving, show, t, dt) {
  h.halt = moving ? 0 : (h.halt ?? 9) + dt;
  const stopping = !moving && h.halt < 0.2 && h.now === h.walk, next = moving || stopping ? h.walk : show;
  if (h.now && h.now !== next) handOver(h.now, next);
  h.now = next; if (next === h.walk && !(next.userData.fade?.key === 'in' && next.userData.fade.n)) mark(next, !stopping);
  next.userData.animate(t, !stopping); settle(next, dt, stopping ? 0.18 : next.userData.fade?.legs ? 0.6 : 0.3); return next;
}
