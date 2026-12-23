// 姿勢の飛びをなくす。場面の動きが 1 コマで大きく変わったとき、直前の姿勢との差を覚えて、少しずつ 0 に戻す。
import * as THREE from 'three';
const I = new THREE.Quaternion(), A = new THREE.Quaternion(), B = new THREE.Quaternion(), FAST = 7.5;   /* 1 秒に 7.5 ラジアンを超えたら「飛び」とみなす */
const tame = (v) => v <= 3.4 ? v : 3.4 + 2 * (1 - Math.exp(-(v - 3.4) / 2));   /* 腕の速さ（ラジアン/秒）。3.4 からゆるやかに頭打ちになり、5.4 を超えない。遅れた分は、あとから柔らかく追いつかせる */
/** 回転 ⇔ 回転の軸×角度 */
const rot = (q, v) => { const g = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), a = 2 * Math.atan2(l, q.w * g); return v.set(q.x, q.y, q.z).multiplyScalar(l < 1e-7 ? 2 * g : g * a / l); }, D = new THREE.Vector3(), spin = (v, q) => { const l = v.length(); return l < 1e-7 ? q.copy(I) : q.setFromAxisAngle(v.divideScalar(l), l); };
/** 腕 1 本を、肩から見たひじ・手の位置と手の向きで表す。関節ごとに見ると、上腕のねじれを前腕が打ち消しているだけの動きを「飛び」と取り違え、手がずれる */
const limbAt = (o, a, f, h, g) => { const [sa, sf, sh] = g; o.el.copy(sf.b.position).applyQuaternion(a); o.q.copy(a).multiply(f); o.ha.copy(sh.b.position).applyQuaternion(o.q).add(o.el); o.q.multiply(h); return o; }, limb = () => ({ el: new THREE.Vector3(), ha: new THREE.Vector3(), q: new THREE.Quaternion() }), apart = (x, y, g) => Math.max(x.el.distanceTo(y.el) / g.l1, x.ha.distanceTo(y.ha) / g.l2, x.q.angleTo(y.q) * 0.85), L0 = limb(), L1 = limb();
const same = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) + Math.abs(a.w - b.w) < 1e-6;
export class Ease {
  /** 場面が変わったら呼ぶ。ひとつ前の姿勢は忘れる */
  reset(scene) { this.scene = scene; this.list = null; }
  #collect() { this.list = []; this.who = []; this.scene?.traverse((b) => { if (b.userData.rig) this.who.push(b); if (b.isBone && !/^tw/.test(b.name)) this.list.push({ b, raw: b.quaternion.clone(), out: b.quaternion.clone(), r0: new THREE.Vector3(), w: new THREE.Vector3(), w0: new THREE.Vector3(), was: 9, age: 9, len: 1 }); else if (b.name === 'root' && b.children.some((c) => c.isBone)) for (const [ax, lim] of [['y', 1.6], ['x', 0.6], ['z', 0.6]]) this.list.push({ b, ax, lim, y: b.position[ax], yo: b.position[ax], d: 0, age: 9, len: 1 }); });
    const by = new Map(this.list.map((s) => [s.b, s])); this.legs = this.list.filter((s) => s.r0 && /^thigh[LR]$/.test(s.b.name)).map((s) => { const g = [s]; s.b.traverse((b) => { if (/^(knee|foot)[LR]$/.test(b.name) && by.has(b)) g.push(by.get(b)); }); return g; });
    this.arms = this.list.filter((s) => s.r0 && /^arm[LR]$/.test(s.b.name)).map((s) => { const n = s.b.name.slice(-1), g = [s]; s.b.traverse((b) => { if ((b.name === 'fore' + n || b.name === 'hand' + n) && by.has(b)) g.push(by.get(b)); }); if (g.length < 3) return null; g.l1 = g[1].b.position.length() || 1; g.l2 = g.l1 + g[2].b.position.length(); g.raw = limb(); g.aim = limb(); g.was = 9; g.new = true; for (const q of g) q.arm = true; return g; }).filter(Boolean); }
  step(dt) {
    if (!this.scene || dt <= 0) return; if (!this.list) return this.#collect();
    const hz = Math.min(3, dt * 60);
    for (const s of this.list) { const { b } = s; s.k = () => { const u = Math.min(1, s.age / s.len); return 1 - u * u * (3 - 2 * u); }; s.age += dt; s.fast = b.userData.fast ? 4 : 1;   /* 跳ぶ・振り上げるなど、力の理屈で作った速い動きは「飛び」とみなさない */
      if (!s.r0) continue; const q = b.quaternion; if ((s.late || s.age - dt < s.len) && same(q, s.out)) q.copy(s.raw); const jump = q.angleTo(s.raw); s.raw.copy(q);
      /* 速すぎる動きのほか、止まっていた関節が 1 コマで急に動いたときも「飛び」とみなす */ s.snap = jump > FAST * s.fast * dt + 0.02 || ((s.fast === 1 || s.fast !== s.pf) && jump > 0.05 * hz && jump - s.was > 0.042 * hz); { const first = s.was < 0.003; s.still = jump > 0.012 && (first || s.two); s.two = s.still && first; } /* 切り替えが 2 コマ続くことがあるので、次の 1 コマまで見る */ s.was = jump; s.pf = s.fast; }
    for (const s of this.list) s.b.userData.fast = false;   /* 腰は 3 軸ぶん並ぶので、全部読んでから消す */
    /* 同じ脚の腿・ひざ・足首は、そろえてならす（ひとつだけ遅れると足先が飛ぶ） */ for (const g of this.legs) if (g.some((s) => s.snap || (s.still && s.fast === 1))) for (const s of g) s.snap = true;
    /* 腕：まとまりで見て、飛んだら 3 つの関節をそろえてならす */ for (const g of this.arms) { const f = g[0].fast, m = apart(limbAt(L0, g[0].raw, g[1].raw, g[2].raw, g), g.raw, g), snap = !g.new && (m > FAST * f * dt + 0.02 || ((f === 1 || f !== g.pf) && m > 0.05 * hz && m - g.was > 0.042 * hz)); g.new = false; g.was = m; g.pf = f; g.raw.el.copy(L0.el); g.raw.ha.copy(L0.ha); g.raw.q.copy(L0.q); for (const s of g) s.snap = snap; }
    for (const s of this.list) { const { b, k, fast } = s;
      if (s.r0) { const q = b.quaternion; if (s.snap) { rot(A.copy(s.out).multiply(B.copy(q).invert()), s.r0); s.w0.copy(s.w).clampLength(0, 6); s.len = 0.28 + 0.16 * s.r0.length(); s.age = dt; }
        /* 差は、それまでの勢いを保ったまま 0 へ戻す */ if (s.age < s.len) { const u = s.age / s.len; q.premultiply(spin(D.copy(s.r0).multiplyScalar(k()).addScaledVector(s.w0, s.age * (1 - u) ** 2), B)); } if (!s.arm) { rot(A.copy(q).multiply(B.copy(s.out).invert()), s.w).divideScalar(dt); s.out.copy(q); } }
      else { let y = b.position[s.ax]; if (s.age - dt < s.len && Math.abs(y - s.yo) < 1e-7) y = s.y; if (Math.abs(y - s.y) > s.lim * fast * dt + 0.004) { s.d = s.yo - y; s.len = 0.3 + 0.5 * Math.abs(s.d); s.age = dt; } s.y = y; b.position[s.ax] = s.yo = s.age < s.len ? y + s.d * k() : y; } }
    /* 腕の速さの上限。目標の速さに、遅れの分を足した速さで追う（上限に触れた瞬間に急ブレーキがかからない） */ for (const g of this.arms) { const f = g[0].fast, d = apart(limbAt(L0, g[0].b.quaternion, g[1].b.quaternion, g[2].b.quaternion, g), limbAt(L1, g[0].out, g[1].out, g[2].out, g), g), lag = g.set ? apart(L1, g.aim, g) : 0, go = (g.set ? apart(L0, g.aim, g) / dt : d / dt) + 12 * f * (lag < 1e-4 ? 0 : lag), m = tame(go / f) * f * dt; g.set = true; g.aim.el.copy(L0.el); g.aim.ha.copy(L0.ha); g.aim.q.copy(L0.q); g.late = d > m + 1e-5; if (g.late) for (const s of g) s.b.quaternion.copy(A.copy(s.out).slerp(s.b.quaternion, m / d)); for (const s of g) { s.late = g.late; rot(A.copy(s.b.quaternion).multiply(B.copy(s.out).invert()), s.w).divideScalar(dt); s.out.copy(s.b.quaternion); } }
    /* 槍などを握る手は、体が落ち着いた位置から合わせ直す（持ち物と手が離れない） */
    let held = false; for (const p of this.who) if (p.visible && p.userData.hold) { p.userData.hold(); held = true; } if (held) for (const s of this.list) if (s.arm) s.out.copy(s.b.quaternion);
  }
}
