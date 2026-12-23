// 姿勢の飛びをなくす。場面の動きが 1 コマで大きく変わったとき、直前の姿勢との差を覚えて、少しずつ 0 に戻す。
import * as THREE from 'three';
const I = new THREE.Quaternion(), A = new THREE.Quaternion(), B = new THREE.Quaternion(), FAST = 7.5;   /* 1 秒に 7.5 ラジアンを超えたら「飛び」とみなす */
const ARM = { arm: 4.4, fore: 4.4, hand: 3.2 }, cap = (n) => { const m = /^(\w+?)[LR]$/.exec(n); return m && ARM[m[1]]; };   /* 腕の関節の速さの上限（ラジアン/秒）。これより速い動きは、少し遅れて柔らかく追いつかせる */
const same = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) + Math.abs(a.w - b.w) < 1e-6;
export class Ease {
  /** 場面が変わったら呼ぶ。ひとつ前の姿勢は忘れる */
  reset(scene) { this.scene = scene; this.list = null; }
  #collect() { this.list = []; this.who = []; this.scene?.traverse((b) => { if (b.userData.rig) this.who.push(b); if (b.isBone && !/^tw/.test(b.name)) this.list.push({ b, raw: b.quaternion.clone(), out: b.quaternion.clone(), max: cap(b.name), off: new THREE.Quaternion(), was: 9, age: 9, len: 1 }); else if (b.name === 'root' && b.children.some((c) => c.isBone)) for (const [ax, lim] of [['y', 1.6], ['x', 0.6], ['z', 0.6]]) this.list.push({ b, ax, lim, y: b.position[ax], yo: b.position[ax], d: 0, age: 9, len: 1 }); });
    const by = new Map(this.list.map((s) => [s.b, s])); this.legs = this.list.filter((s) => s.off && /^thigh[LR]$/.test(s.b.name)).map((s) => { const g = [s]; s.b.traverse((b) => { if (/^(knee|foot)[LR]$/.test(b.name) && by.has(b)) g.push(by.get(b)); }); return g; }); }
  step(dt) {
    if (!this.scene || dt <= 0) return; if (!this.list) return this.#collect();
    const hz = Math.min(3, dt * 60);
    for (const s of this.list) { const { b } = s; s.k = () => { const u = Math.min(1, s.age / s.len); return 1 - u * u * (3 - 2 * u); }; s.age += dt; s.fast = b.userData.fast ? 4 : 1;   /* 跳ぶ・振り上げるなど、力の理屈で作った速い動きは「飛び」とみなさない */
      if (!s.off) continue; const q = b.quaternion; if ((s.late || s.age - dt < s.len) && same(q, s.out)) q.copy(s.raw); const jump = q.angleTo(s.raw); s.raw.copy(q);
      /* 速すぎる動きのほか、止まっていた関節が 1 コマで急に動いたときも「飛び」とみなす */ s.snap = jump > FAST * s.fast * dt + 0.02 || ((s.fast === 1 || s.fast !== s.pf) && jump > 0.05 * hz && jump - s.was > 0.042 * hz); { const first = s.was < 0.003; s.still = jump > 0.012 && (first || s.two); s.two = s.still && first; } /* 切り替えが 2 コマ続くことがあるので、次の 1 コマまで見る */ s.was = jump; s.pf = s.fast; }
    for (const s of this.list) s.b.userData.fast = false;   /* 腰は 3 軸ぶん並ぶので、全部読んでから消す */
    /* 同じ脚の腿・ひざ・足首は、そろえてならす（ひとつだけ遅れると足先が飛ぶ） */ for (const g of this.legs) if (g.some((s) => s.snap || (s.still && s.fast === 1))) for (const s of g) s.snap = true;
    for (const s of this.list) { const { b, k, fast } = s;
      if (s.off) { const q = b.quaternion; if (s.snap) { s.off.copy(s.out).multiply(A.copy(q).invert()); if (s.off.w < 0) s.off.set(-s.off.x, -s.off.y, -s.off.z, -s.off.w); s.len = 0.28 + 0.16 * s.off.angleTo(I); s.age = dt; } if (s.age < s.len) { B.copy(I).slerp(s.off, k()); q.premultiply(B); } if (s.max) { const d = s.out.angleTo(q); if (s.late || d > s.max * fast * dt) { const m = Math.min(s.max * fast, 0.8 + d * 12 * fast) * dt; if (s.late = d > m) q.copy(A.copy(s.out).rotateTowards(q, m)); } } s.out.copy(q); }
      else { let y = b.position[s.ax]; if (s.age - dt < s.len && Math.abs(y - s.yo) < 1e-7) y = s.y; if (Math.abs(y - s.y) > s.lim * fast * dt + 0.004) { s.d = s.yo - y; s.len = 0.3 + 0.5 * Math.abs(s.d); s.age = dt; } s.y = y; b.position[s.ax] = s.yo = s.age < s.len ? y + s.d * k() : y; } }
    /* 槍などを握る手は、体が落ち着いた位置から合わせ直す（持ち物と手が離れない） */
    let held = false; for (const p of this.who) if (p.visible && p.userData.hold) { p.userData.hold(); held = true; } if (held) for (const s of this.list) if (s.off && s.max) s.out.copy(s.b.quaternion);
  }
}
