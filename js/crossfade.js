// 盤面の人や動物が「歩く⇔止まる⇔戦う」を切り替えるとき、1コマで姿勢が入れ替わらないように、直前の姿勢から短い時間でつなぐ。
// 使い方：動かす前に mark(obj, いまの動きの名前)、動かしたあとに settle(obj, dt)。切り替わりの瞬間以外は何も計算しない。
export function mark(obj, key) {
  const u = obj.userData, s = (u.fade ||= { key, age: 9, n: null });
  if (s.key === key) return;
  s.key = key; s.n = []; s.age = 0;
  for (const c of obj.children) c.traverse((o) => { s.n.push(o, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.position.x, o.position.y, o.position.z); });
}
const lerp = (a, b, k) => a + (b - a) * k;
export function settle(obj, dt, len = 0.26) {
  const s = obj.userData.fade; if (!s || !s.n) return;
  s.age += dt; const u = s.age / len; if (u >= 1) { s.n = null; return; }
  const k = u * u * (3 - 2 * u), n = s.n;
  for (let i = 0; i < n.length; i += 8) {
    const o = n[i], q = o.quaternion, p = o.position, x = n[i + 1], y = n[i + 2], z = n[i + 3], w = n[i + 4], g = x * q.x + y * q.y + z * q.z + w * q.w < 0 ? -1 : 1;
    q.set(lerp(x * g, q.x, k), lerp(y * g, q.y, k), lerp(z * g, q.z, k), lerp(w * g, q.w, k)).normalize();
    p.set(lerp(n[i + 5], p.x, k), lerp(n[i + 6], p.y, k), lerp(n[i + 7], p.z, k));
  }
}
