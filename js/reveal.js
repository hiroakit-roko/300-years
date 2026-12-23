// 初めて映す舞台を、少しずつ現しながら描く。いちどに描くと、材質の準備・頂点の転送・境界球の計算が重なって画面が止まる
/** scene の中身を、材質4つ・頂点25万・8ミリ秒ごとに区切って target へ描く。区切りごとに rest() を待つ */
export async function reveal(r, scene, cam, target, rest = () => new Promise((q) => setTimeout(q)), live = () => true) {
  const L = [], lights = [], seen = new Set(), t = r.getRenderTarget();
  /* シェーダーは先に裏で組み立てさせる（待ちすぎない） */
  { let p; if (target) r.setRenderTarget(target); try { p = r.compileAsync(scene, cam); } finally { r.setRenderTarget(t); } await Promise.race([p, new Promise((q) => setTimeout(q, 6000))]); }
  scene.traverse((m) => { if (m.isLight && m.castShadow && m.shadow && !m.shadow.autoUpdate) lights.push(m); if (m.isMesh || m.isPoints || m.isLine || m.isSprite) { L.push([m, m.layers.mask]); m.layers.mask = 0; } });
  try {
    for (let n = 0; n < L.length && live();) {
      const t0 = performance.now(); let big = 0, fresh = 0;
      while (n < L.length && performance.now() - t0 < 8 && big < 250000 && fresh < 4) {
        const [m, k] = L[n++], g = m.geometry; m.layers.mask = k; if (!m.visible) continue;
        if (g && !g.boundingSphere) g.computeBoundingSphere(); big += g?.attributes.position?.count || 0;
        for (const q of [m.material].flat()) if (!seen.has(q)) { seen.add(q); fresh++; }
      }
      for (const l of lights) l.shadow.needsUpdate = true;   /* 影の絵の準備も、ここで少しずつ済ませる */
      if (target) r.setRenderTarget(target); try { r.render(scene, cam); } finally { r.setRenderTarget(t); }
      await rest();
    }
  } finally { for (const [m, k] of L) m.layers.mask = k; }
}
