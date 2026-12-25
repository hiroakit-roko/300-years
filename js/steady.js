// 同じ質感を「動かない物・骨で動く人・複製描き・形の変わる布」で共有すると、three.js は描く相手が変わるたびに描画の設定を作り直す（1コマ約100回）。
// 用途ごとに質感の分身を持たせて、作り直しをなくす。分身は元の質感をそのまま映す（色や明るさを変えれば分身も変わる）ので、絵は変わらない。
const fam = new WeakMap(); let id = 1e7;
/** 描き方の印。three.js の setProgram が見分ける項目と同じ */
const sign = (g, m, o) => {
  const M = g.morphAttributes, p = M.position || M.normal || M.color, c = g.attributes.color;
  return (o.isSkinnedMesh ? 1 : 0) + (o.isInstancedMesh ? 2 + (o.instanceColor ? 4 : 0) + (o.morphTexture ? 8 : 0) : 0) + (m.vertexColors && c && c.itemSize === 4 ? 16 : 0) + (M.normal ? 32 : 0) + (M.color ? 64 : 0) + (g.attributes.tangent ? 128 : 0) + (p ? 256 * p.length : 0);
};
function pick(g, m, o) {
  const k = sign(g, m, o), f = fam.get(m); if (!f) { fam.set(m, { k, more: null }); return m; } if (f.k === k) return m;
  const L = f.more ||= new Map(); let v = L.get(k); if (!v) { v = Object.create(m); Object.defineProperty(v, 'id', { value: id++ }); L.set(k, v); } return v;
}
/* 点光源の影の質感は、どの灯りの影かを本体に覚えさせて描くので、分けない */
export function steady(R) {
  const draw = R.renderBufferDirect; R.renderBufferDirect = function (cam, scene, g, m, o, group) { return draw.call(this, cam, scene, g, m.isShaderMaterial || m.isMeshDistanceMaterial ? m : pick(g, m, o), o, group); }; R.renderBufferDirect.raw = draw;
}

/* 動いていない物の位置計算を省く。位置・向き・大きさが前と同じなら行列を組み直さず、親も動いていなければ世界での位置も計算しない。
   親の動きは通し番号（wv）で見分けるので、途中で一部だけ計算されても、取り残しは出ない。 */
export function still(THREE) {
  const O = THREE.Object3D.prototype; if (O.steadyOn) return; O.steadyOn = true;
  const make = (o) => (o._st = { a: new Float64Array(10).fill(NaN), wv: 0, pv: -1, pp: null });
  const local = O.updateMatrix; O.updateMatrix = function () {
    const a = (this._st || make(this)).a, p = this.position, q = this.quaternion, s = this.scale;
    if (this.pivot === null && a[0] === p.x && a[1] === p.y && a[2] === p.z && a[3] === q._x && a[4] === q._y && a[5] === q._z && a[6] === q._w && a[7] === s.x && a[8] === s.y && a[9] === s.z) return;
    a[0] = p.x; a[1] = p.y; a[2] = p.z; a[3] = q._x; a[4] = q._y; a[5] = q._z; a[6] = q._w; a[7] = s.x; a[8] = s.y; a[9] = s.z; local.call(this);
  };
  const world = (o, force) => {   /* 世界での位置を、要るときだけ計算する。計算したら true */
    if (o.matrixAutoUpdate) o.updateMatrix(); const st = o._st || make(o), P = o.parent, pv = P === null ? 0 : (P._st || make(P)).wv;
    if (!(o.matrixWorldNeedsUpdate || force || st.pv !== pv || st.pp !== P)) return false;
    if (o.matrixWorldAutoUpdate === true) { if (P === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(P.matrixWorld, o.matrix); }
    o.matrixWorldNeedsUpdate = false; st.pv = pv; st.pp = P; st.wv++; return true;
  };
  O.updateMatrixWorld = function (force) { const f = world(this, force) || force, C = this.children; for (let i = 0, l = C.length; i < l; i++) C[i].updateMatrixWorld(f); };
  O.updateWorldMatrix = function (up, down, force = false) { if (up === true && this.parent !== null) this.parent.updateWorldMatrix(true, false); const f = world(this, force) || force; if (down === true) { const C = this.children; for (let i = 0, l = C.length; i < l; i++) C[i].updateWorldMatrix(false, true, f); } };
}
