// 戦闘機（航空技術で出る味方の兵）。+Z が機首。1000 = 1マス。組み立ては war3.js の部品（Part）を使う
import * as Fine from './fine.js';
import { kickOf } from './swing.js';
const { sin, cos, PI, max, min, abs, sqrt } = Math, TAU = PI * 2, sides = [-1, 1];
const ink = 0x191d29, iron = 0x48566a, steel = 0x91a8b9, silver = 0xd9e6e9, blue = 0x2465cb, navy = 0x233d6c, white = 0xfff5dd, gold = 0xf4b842, red = 0xe23732, glass = 0x9fd6ee, under = 0xc9dbe6;
const ALT = 390, SPAN = 218;
/** 翼の断面：chord 前後の長さ、thick 厚さ。前縁は丸く、後縁は薄い */
const foil = (x, y, z, chord, thick, n = 18) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, s = sin(a), q = (s + 1) / 2; return [x, y + thick * cos(a) * (0.16 + 0.84 * sqrt(max(0, q))) * (cos(a) > 0 ? 1 : 0.62), z + chord * (s * 0.5)]; });
const hoopAt = (z, w, h, y0, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [w * cos(a), y0 + h * sin(a), z]; });

export function plane(part, { metal, light }) {
  const body = part('body', 0, ALT, 0, 'root', metal), rope = (c, P, r, n = 6) => { const h = body.hard; body.hard = true; Fine.rope(body, c, P, r, n); body.hard = h; };
  /* 胴：機首の環 → 腹 → 細い尾。[z, 幅, 高さ, 上下] */
  const F = [[-172, 3, 7, 13], [-150, 8, 13, 11], [-108, 15, 20, 7], [-62, 23, 28, 3], [-20, 29, 34, 1], [26, 32, 36, 0], [70, 32, 35, 0], [98, 31, 33, 0], [112, 28, 30, 0], [118, 22, 24, 0]];
  body.barrel((k) => [navy, blue, blue, white, blue, blue, blue, gold, iron][k], 0, 0, 20, F);
  const wide = (z) => { let i = 0; while (i < F.length - 2 && F[i + 1][0] < z) i++; const [a, b] = [F[i], F[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * t); };
  /* 主翼：根もとが厚く、先へ細く、少し上へ反る。上は青、先に白い帯 */
  const N = 24, ribs = Array.from({ length: N + 1 }, (_, i) => { const u = -1 + 2 * i / N, q = abs(u), tip = q > 0.9 ? sqrt(max(0.03, 1 - ((q - 0.9) / 0.1) ** 2)) : 1; return foil(u * SPAN, -15 + 15 * q, 26 - 9 * q, (84 - 38 * q) * tip, (10.5 - 6.8 * q) * tip); });
  body.hard = true;
  body.loft((k, i) => { const q = abs(-1 + 2 * (k + 0.5) / N), top = cos((i + 0.5) / 18 * TAU) > 0; return !top ? under : q > 0.78 && q < 0.88 ? white : q >= 0.88 ? navy : blue; }, ribs);
  /* 尾翼と垂直尾翼 */
  body.loft((k, i) => (cos((i + 0.5) / 18 * TAU) > 0 ? (k === 0 || k === 11 ? white : blue) : under), Array.from({ length: 13 }, (_, i) => { const u = -1 + i / 6, q = abs(u), tip = q > 0.95 ? 0.6 : 1; return foil(u * 80, 17, -143 - 6 * q, (42 - 17 * q) * tip, (4.6 - 2.4 * q) * tip); }));
  const fin = [[14, 5, 27, -140], [30, 4.4, 25, -144], [48, 3.6, 21, -149], [64, 2.8, 16, -154], [74, 1.6, 9, -157]].map(([y, w, d, z]) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return [w * sin(a), y, z + d * cos(a)]; }));
  body.loft((k) => (k === 2 ? gold : k === 3 ? white : blue), fin);
  /* 円い印：翼の上と胴の横 */
  const disc = (c, x, y, z, r, tilt = 0) => { const R = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [x + r * cos(a), y + tilt * r * cos(a), z + r * sin(a)]; }); for (let i = 2; i < R.length; i++) body.face(c, R[0], R[i], R[i - 1]); };
  for (const s of sides) { const q = 0.55, y = -15 + 15 * q + 10.5 - 6.8 * q; disc(white, s * SPAN * q, y + 0.7, 20, 21, s * 0.045); disc(navy, s * SPAN * q, y + 1.1, 20, 15.5, s * 0.045); disc(gold, s * SPAN * q, y + 1.5, 20, 6.5, s * 0.045); }
  /* 板の継ぎ目、補助翼の溝、排気管、翼の機銃、空気取り入れ口 */
  for (const z of [-92, -44, 6, 52]) { const [, w, h, y] = wide(z); rope(0x1b4c9d, hoopAt(z, w + 0.4, h + 0.4, y), 0.9, 5); }
  for (const s of sides) {
    for (const [a, b] of [[0.46, 0.76]]) rope(0x173f86, [a, b].map((q) => [s * SPAN * q, -15 + 15 * q + 3.4 - 1.5 * q, 26 - 9 * q - (84 - 38 * q) * 0.24]), 1.2, 5);
    for (let i = 0; i < 5; i++) { const z = 92 - i * 10, [, w] = wide(z); body.beam(ink, [s * (w - 3), 11, z], [s * (w + 6), 9, z - 8], 3.4, 3, 8); }
    for (const x of [66, 80]) { body.beam(iron, [s * x, -9, 52], [s * x, -9, 82], 3.6, 3, 10); body.beam(ink, [s * x, -9, 81], [s * x, -9, 84], 3.4, 3.4, 10); }
    rope(steel, [[s * 20, 26, -58], [s * 12, 24, -96], [s * 3, 62, -152]], 0.8, 5);
  }
  body.barrel([navy, ink], 0, -31, 14, [[-6, 13, 9], [44, 15, 11], [45, 12, 8]]);
  body.beam(steel, [0, 34, -46], [0, 66, -52], 1.5, 0.8, 6);
  body.beam(iron, [0, 2, -158], [0, -14, -164], 2.4, 2, 6); body.barrel(ink, 0, -17, 12, [[-171, 2, 3], [-168, 3, 7], [-161, 3, 7], [-158, 2, 3]]);
  /* 風防：ガラスの玉と、枠 */
  const C = [[-46, 3, 3, 25], [-34, 13, 13, 27], [-14, 17, 20, 29], [10, 17, 21, 29], [28, 14, 14, 29], [40, 4, 3, 28]];
  body.hard = false; body.barrel((k) => (k === 4 ? 0xc4ebf7 : glass), 0, 0, 14, C); body.hard = true;
  for (const [z, w, h, y] of [[-32, 13.6, 14.2, 27], [-10, 17.4, 20.8, 29], [14, 17.2, 20.4, 29], [28, 14.4, 14.6, 29]]) rope(navy, Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI; return [w * cos(a), y + h * sin(a), z]; }), 1.3, 5);
  body.hard = false;
  /* 翼端の灯 */
  const lamps = part('lights', 0, 0, 0, 'body', light); lamps.box(red, -SPAN + 3, 2, 22, 7, 5, 9); lamps.box(0x52f6a0, SPAN - 3, 2, 22, 7, 5, 9); lamps.box(white, 0, 52, -168, 4, 4, 5);
  /* プロペラ：とがった帽子と、ねじれた3枚の羽根 */
  const prop = part('prop', 0, 0, 119, 'body', metal);
  prop.barrel((k) => (k < 2 ? gold : red), 0, 0, 16, [[-2, 15], [6, 14.5], [18, 10], [28, 4], [31, 0]]);
  prop.hard = true;
  for (let b = 0; b < 3; b++) { const A = b / 3 * TAU, M = 10; prop.loft((k) => (k >= M - 2 ? gold : ink), Array.from({ length: M + 1 }, (_, k) => { const t = k / M, r = 8 + 68 * t, w = (k === M ? 0.24 : 1) * (4 + 5 * sin(min(1, t * 1.5) * PI / 2)), tw = 0.95 - 0.6 * t; return Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, u = w * cos(a), v = 1.5 * sin(a), p = u * cos(tw) - v * sin(tw), q = u * sin(tw) + v * cos(tw); return [r * cos(A) - p * sin(A), r * sin(A) + p * cos(A), 7 + q]; }); })); }
  prop.hard = false;
  const flash = part('flash', 0, -9, 86, 'body', light); for (const s of sides) flash.beam(gold, [s * 73, 0, 0], [s * 73, 0, 46], 11, 0, 6);

  return (r, data) => {
    let was = null, k = 0, roll = 0;
    data.animate = (t, state, a) => {
      const dt = was == null ? 0 : max(0, min(0.1, t - was)); was = t;
      const kick = state === 'attack' && a ? kickOf(a) : 0, fly = state === 'walk' ? 1 : 0;
      k += (fly - k) * min(1, dt * 4); roll += ((state === 'attack' ? 0.5 : 1) - roll) * min(1, dt * 3);
      /* 待つあいだは、傾きながら小さな輪を描いて回る（輪は小さく：体力の帯や足もとの印から離れない） */
      const w = t * 1.25, h = (1 - k) * roll;
      r.body.position.set(70 * h * cos(w), ALT + 12 * sin(2.1 * t) + 26 * k, 70 * h * sin(w) - 16 * kick);
      r.body.rotation.set(0.05 + 0.1 * k + (state === 'attack' ? 0.13 : 0) - 0.05 * kick, 0.16 * h * sin(w), 0.2 * h * cos(w) + 0.07 * sin(1.7 * t));
      r.prop.rotation.z = t * 47;
      if (r.flash) { r.flash.visible = kick > 0.45; r.flash.scale.setScalar(0.7 + 0.5 * kick); }
    };
    data.animate(0, 'idle');
  };
}
