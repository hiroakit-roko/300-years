// 建物の裏側の作り込み（1000 = 1マス）。裏の壁の面を原点に置き、u=裏から見て右、y=上、w=外向き。PC だけで使う
import { rope, bevelBox, shade } from './fine.js';
import { orb } from './season.js';
import { blossom } from './relics.js';

const { sin, cos, PI, abs } = Math, TAU = PI * 2, S = [-1, 1];
const OAK = 0x613823, BARK = 0x865031, TIMBER = 0xb4733d, PINE = 0xe2a760, CORD = 0xffd58b, IRON = 0x414958, STEEL = 0x8698a9, SILVER = 0xc2d1db;

/** f の間に描いた面を、種類 k の質感に固定する（14=目地のない石） */
export function kindly(p, k, f) { const a = p.positions.length / 3; f(); (p.kinds ||= []).push([a, p.positions.length / 3, k]); }
/** 裏を向いた部品。x=壁の中央、z=裏の面 */
function behind(p, x, z) {
  const q = { hard: true, face: (c, ...v) => p.face(c, v.map(([u, y, w]) => [x - u, y, z - w])) };
  q.box = (c, u, y, w, a, b, d, rx = 0, ry = 0, rz = 0) => bevelBox(q, c, u, y, w, a, b, d, rx, ry, rz);
  q.bar = (c, a, b, r, n = 10) => rope(q, c, [a, b], r, n);
  /* 立てた筒。R=[[高さ, 半径]…]、top=ふたの色 */
  q.turn = (c, u, w, R, top, n = 28) => { const at = ([y, r], i) => [u + r * sin(i / n * TAU), y, w + r * cos(i / n * TAU)]; for (let k = 1; k < R.length; k++) for (let i = 0; i < n; i++) q.face(Array.isArray(c) ? c[k - 1] : c, at(R[k - 1], i), at(R[k - 1], i + 1), at(R[k], i + 1), at(R[k], i)); if (top != null) q.face(top, ...Array.from({ length: n }, (_, i) => at(R.at(-1), i))); };
  q.hoop = (c, u, y, w, r, t, n = 28) => rope(q, c, Array.from({ length: n + 1 }, (_, i) => [u + r * cos(i / n * TAU), y, w + r * sin(i / n * TAU)]), t, 6);
  q.loop = (c, u, y, w, r, t, n = 24) => rope(q, c, Array.from({ length: n + 1 }, (_, i) => [u + r * cos(i / n * TAU), y + r * sin(i / n * TAU), w]), t, 6);
  return q;
}
/** 枠・桟・窓台のある窓。y は下端 */
function pane(q, u, y, w, h, frame, glass, nx = 2, ny = 2, t = 7, g = 2) {   /* g=ガラスの面。波板の山より手前に出すときに使う */
  q.face(glass, [u - w / 2, y, g], [u + w / 2, y, g], [u + w / 2, y + h, g], [u - w / 2, y + h, g]);
  for (const s of S) q.box(frame, u + s * (w / 2 + t * 0.3), y + h / 2, 5, t, h + t, 11); q.box(frame, u, y + h, 5, w + t * 2, t, 11); q.box(frame, u, y - t * 0.3, 8, w + t * 3.4, t, 17);
  for (let i = 1; i < nx; i++) q.box(frame, u - w / 2 + w * i / nx, y + h / 2, 4, t * 0.5, h, 6 + g); for (let i = 1; i < ny; i++) q.box(frame, u, y + h * i / ny, 4, w, t * 0.5, 6 + g);
}
function gutter(q, c, u, h, y0) { q.box(c, u, h, 11, 27, 22, 21); rope(q, c, [[u, h - 6, 12], [u, y0 + 22, 12], [u, y0 + 9, 16], [u, y0 + 3, 32]], 7.5, 12); for (const k of [0.2, 0.5, 0.8]) q.box(shade(c, 0.8), u, y0 + (h - y0) * k, 8, 22, 6, 16); }
function drum(q, c, u, w, h = 88, r = 29) { q.turn(c, u, w, [[4, r - 2], [6, r], [h - 3, r], [h, r - 1.5], [h, r - 4], [h - 4, r - 4]], shade(c, 0.8)); for (const y of [7, h * 0.35, h * 0.66, h - 2]) q.hoop(shade(c, 0.82), u, y, w, r, 2); q.turn(STEEL, u + r * 0.5, w, [[h - 4, 4.5], [h, 4.5]], STEEL, 12); }
/** たるんだ縄の輪をくぎに掛ける */
function coil(q, u, y, r = 24) { q.bar(IRON, [u, y + r, 2], [u, y + r + 2, 16], 3); for (let i = 0; i < 5; i++) rope(q, i % 2 ? CORD : shade(CORD, 0.88), Array.from({ length: 29 }, (_, k) => { const a = k / 28 * TAU, d = r - i * 1.6; return [u + d * 0.82 * sin(a), y + d * cos(a) - i * 1.2 + (cos(a) < 0 ? -d * 0.18 : 0), 6 + i * 2.2]; }), 2.7, 6); }

export function depotRear(p) {
  const q = behind(p, 0, -417), NAVY = 0x193454, GOLD = 0xffb41e, DARK = 0x272634;
  for (const s of S) gutter(q, 0x657e95, s * 384, 352, 0);
  /* 高い所の横長の窓 */
  for (const u of [-290, -170, -50, 70, 190]) pane(q, u, 272, 96, 46, SILVER, 0x4f86a8, 3, 1, 7, 9);
  /* 通用口：枠・扉・小窓・蹴り板・灯り・鉄の踊り場と手すり */
  { const u = -215; q.box(STEEL, u, 156, 5, 112, 178, 14); q.box(NAVY, u, 153, 11, 94, 166, 10); q.box(shade(NAVY, 1.35), u, 118, 16, 72, 72, 4); q.box(STEEL, u, 82, 17, 88, 18, 3); pane2(q, u, 178, 17); q.bar(SILVER, [u + 30, 150, 17], [u + 30, 150, 28], 3); q.bar(SILVER, [u + 31, 150, 27], [u + 12, 150, 27], 3.4);
    q.box(0x657e95, u, 256, 26, 128, 7, 50, 0.16); q.box(DARK, u + 72, 222, 10, 20, 26, 18); q.box(0xfff0b8, u + 72, 216, 20, 13, 14, 5);
    q.box(IRON, u, 68, 40, 138, 8, 66); for (let i = 0; i < 9; i++) q.box(STEEL, u - 60 + i * 15, 73, 40, 5, 3, 64); for (const s of S) for (const w of [14, 68]) q.box(IRON, u + s * 62, 34, w, 8, 66, 8);
    for (const w of [70]) { for (const x of [-64, 0, 64]) q.bar(GOLD, [u + x, 72, w], [u + x, 142, w], 3.4); for (const y of [108, 142]) q.bar(GOLD, [u - 66, y, w], [u + 66, y, w], 3.4); }
    for (let i = 0; i < 3; i++) q.box(i % 2 ? STEEL : 0x74879a, u + 88 + i * 26, 52 - i * 18, 40, 28, 6, 60); q.bar(GOLD, [u + 66, 142, 70], [u + 146, 82, 70], 3.4); q.bar(GOLD, [u + 144, 6, 70], [u + 144, 84, 70], 3.4); }
  /* 大きな換気口と、壁をはう太い管 */
  { const u = 95; q.box(STEEL, u, 176, 6, 134, 104, 16); q.box(DARK, u, 176, 12, 116, 86, 8); for (let i = 0; i < 8; i++) q.box(0x9db3c3, u, 139 + i * 10.6, 17, 114, 2.6, 14, 0.62); for (const s of S) for (const k of S) orb(q, SILVER, u + s * 60, 176 + k * 45, 15, 3.4, 3.4, 2.6, 10, 6); }
  { const u = 285; q.box(0x74879a, u, 150, 16, 92, 118, 34); q.box(shade(0x74879a, 1.18), u - 22, 150, 34, 40, 104, 4); q.box(shade(0x74879a, 1.18), u + 22, 150, 34, 40, 104, 4); q.box(GOLD, u - 22, 168, 37, 20, 20, 2, 0, 0, PI / 4); q.box(DARK, u - 22, 168, 38.4, 3, 12, 1.4); for (const s of S) q.box(SILVER, u + s * 5, 146, 38, 3, 20, 6);
    for (let i = 0; i < 3; i++) rope(q, [IRON, GOLD, STEEL][i], [[u - 22 + i * 20, 208, 14], [u - 22 + i * 20, 236 + i * 8, 12], [u - 40 + i * 14, 250 + i * 6, 10], [165, 250 + i * 6, 10]], 4, 10); }
  /* ドラム缶と、荷台に積んだ袋 */
  drum(q, 0x216ade, 30, 46); drum(q, 0x216ade, 92, 50); drum(q, 0xff7427, 60, 98 - 0, 84, 27);
  for (let i = 0; i < 5; i++) q.box(PINE, 285, 22, 24 + i * 15, 122, 5, 11); for (const u of [230, 285, 340]) q.box(TIMBER, u, 13, 54, 13, 14, 72); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) orb(q, [0xe8dcc0, 0xd8c8a4][(i + j) % 2], 257 + i * 56, 37 + j * 19, 54, 27, 11, 35, 28, 12, (a, v) => (abs(sin(a)) ** 5 + abs(cos(a)) ** 5) ** -0.2 * (1 + 0.012 * sin(a * 9 + v * 5)));
}
const pane2 = (q, u, y, w) => { q.box(SILVER, u, y + 22, w, 52, 40, 4); q.box(0x244660, u, y + 22, w + 1.6, 42, 30, 3); for (const x of [-10, 10]) q.box(SILVER, u + x, y + 22, w + 3, 2, 30, 2); };

export function masonRear(p) {   // 古代の石工：しっくいの壁、はがれた所の日干しれんが、よろい戸、掛けた道具、立てかけた石板
  const q = behind(p, -150, -398);
  for (const y of [22, 288]) q.box(BARK, 0, y, 4, 424, 17, 16); for (const u of [-72, 72]) q.box(TIMBER, u, 154, 3, 17, 252, 13);
  /* 小窓とよろい戸 */
  pane(q, 0, 176, 62, 66, BARK, 0x2c2622, 1, 1, 8); for (let i = -1; i <= 1; i++) q.bar(TIMBER, [i * 17, 176, 6], [i * 17, 242, 6], 3.4); for (const s of S) { for (let i = 0; i < 3; i++) q.box([TIMBER, 0xa8653a, TIMBER][i], s * (47 + i * 7.6), 209, 12, 7.2, 64, 6, 0, -s * 0.24); for (const y of [188, 230]) q.box(OAK, s * 54.6, y, 16, 23, 6, 4, 0, -s * 0.24); }
  /* はがれたしっくい */
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const u = -186 + i * 26 + (j % 2) * 12, d = Math.hypot((u + 142) / 52, (j - 2) / 2.7); if (d < 1) q.box([0xb98a5c, 0xa87848, 0xc4986a][(i * 2 + j) % 3], u, 60 + j * 14, 1.5, 24, 12, 7); }
  /* 横木に掛けた木づち・のみ・直角定規・縄 */
  q.box(OAK, -142, 238, 8, 112, 9, 14); for (let i = 0; i < 4; i++) q.bar(PINE, [-186 + i * 29, 238, 12], [-186 + i * 29, 241, 25], 2.6);
  q.bar(PINE, [-186, 234, 19], [-186, 176, 17], 4); q.turn([TIMBER, PINE, TIMBER], -186, 17, [[152, 12], [154, 14], [176, 16], [178, 14]], PINE, 20);
  for (const u of [-157, -128]) { q.bar(TIMBER, [u, 234, 19], [u, 212, 18], 4.4); q.box(STEEL, u, 192, 17, u < -140 ? 6 : 11, 42, 4); }
  q.box(PINE, -101, 208, 18, 6, 54, 4); q.box(PINE, -115, 184, 18, 32, 6, 4);
  coil(q, 142, 218, 27);
  /* 立てかけた石板と、割り残しの角石 */
  kindly(p, 14, () => { for (let i = 0; i < 3; i++) q.box([0xd3c3a7, 0xb9a688, 0xe0d2b8][i], 112 + i * 26, 74 - i * 5, 12 + i * 5, 74, 128 - i * 13, 9, -0.09, 0, 0.03 * (i - 1)); q.box(0xc9b795, -20, 27, 17, 56, 36, 30, 0, 0.12); q.box(0xb9a688, 28, 22, 16, 34, 26, 26, 0, -0.2); });
}

export function guildRear(p) {   // 中世の組合：木組みの壁、鉛の格子窓、組合の盾、たると板
  const q = behind(p, -150, -398), LEAD = 0x465062;
  for (const y of [20, 142, 290]) q.box(OAK, 0, y, 4, 424, 19, 16); for (const u of [-118, 0, 118]) q.box(OAK, u, 155, 3.5, 18, 268, 15); for (const s of S) { q.box(OAK, s * 160, 82, 3, 14, 138, 12, 0, 0, s * 0.62); q.box(OAK, s * 160, 217, 3, 14, 150, 12, 0, 0, -s * 0.55); }
  for (const s of S) { const u = s * 59; pane(q, u, 172, 62, 84, BARK, 0x3a6474, 1, 1, 8); for (let i = -3; i <= 3; i++) for (const d of S) { const a = [], lim = (x, y) => abs(x) <= 31 && y >= 172 && y <= 256; for (let t = -60; t <= 60; t += 2) { const x = i * 20 + d * t * 0.62, y = 214 + t; if (lim(x, y)) a.push([u + x, y, 4]); } if (a.length > 1) rope(q, LEAD, [a[0], a.at(-1)], 1.5, 5); }
    /* 窓辺の花 */ q.box(TIMBER, u, 160, 19, 72, 17, 20); for (let i = 0; i < 9; i++) blossom(q, [0xd9423a, 0xffc93c, 0xf4f0e4][i % 3], [u - 30 + i * 7.5, 173 + (i % 2) * 5, 19 + (i % 3) * 4], [0.2 * sin(i), 0.8, 0.6], 6.5); }
  /* 組合の盾：青地に金のコンパス */
  const sh = (k, w) => Array.from({ length: 25 }, (_, i) => { const t = i / 24 * 2 - 1, a = abs(t), x = 25 * k * Math.sign(t) * Math.min(1, (1 - (1 - a)) * 1.9) , y = 78 - 34 * k + 34 * k * a ** 2.6; return [x, y, w]; });
  q.face(0xd9a23a, ...sh(1.18, 14), [29.5, 122, 14], [-29.5, 122, 14]); q.face(0x2f6fb4, ...sh(1, 16), [25, 118, 16], [-25, 118, 16]); rope(q, 0xe8b84a, [...sh(1.18, 14), [29.5, 122, 14], [-29.5, 122, 14], sh(1.18, 14)[0]], 2.6, 6);
  for (const s of S) q.bar(0xf0c75a, [0, 110, 18], [s * 13, 68, 18], 2.3); q.bar(0xf0c75a, [-9, 84, 18], [9, 84, 18], 1.8); orb(q, 0xf0c75a, 0, 111, 18, 4.5, 4.5, 3, 12, 8);
  /* 立てかけた板と、鉄の輪のたる */
  for (let i = 0; i < 4; i++) q.box([PINE, TIMBER, PINE, 0xc98a4b][i], -196 + i * 21, 118 - i * 7, 17, 18, 218 - i * 15, 7, -0.05, 0, 0.02 * (i - 1.5));
  q.turn(TIMBER, 158, 28, [[8, 24], [24, 29], [46, 31], [68, 29], [84, 24], [84, 21], [78, 21]], 0x7a4a2c); for (const [y, r] of [[17, 27.6], [33, 30.8], [60, 30.8], [76, 27.4]]) q.hoop(IRON, 158, y, 28, r, 2);
  coil(q, 74, 98, 21);
}

export function worksRear(p) {   // 産業の工場：れんがの控え柱、アーチ窓、配管と計器、鉄の扉、ドラム缶
  const q = behind(p, -150, -398), RED = 0xa65c36, STONE = 0xc4b8a4;
  for (const u of [-216, -72, 72, 216]) { q.box(RED, u, 146, 5, 30, 276, 22); q.box(STONE, u, 287, 7, 38, 11, 28); q.box(STONE, u, 17, 7, 38, 18, 28); }
  for (const u of [-144, 144]) { pane(q, u, 142, 78, 92, IRON, 0x367c99, 3, 3, 7); const at = (a, r, w) => [u + r * cos(a), 234 + r * 0.62 * sin(a), w]; q.face(0x367c99, ...Array.from({ length: 17 }, (_, i) => at(i / 16 * PI, 39, 2))); for (const a of [PI / 3, PI * 2 / 3]) q.bar(IRON, at(a, 4, 5), at(a, 38, 5), 2, 6); rope(q, IRON, Array.from({ length: 21 }, (_, i) => at(i / 20 * PI, 40, 6)), 4, 8);
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * PI; q.box(i === 4 ? STONE : 0xc97f4d, ...at(a, 53, 4), 14, 17, 12, 0, 0, a - PI / 2); } q.box(STONE, u, 133, 9, 104, 10, 22); }
  /* 鉄の扉 */
  q.box(IRON, 0, 112, 5, 104, 206, 14); for (const s of S) { q.box(0x2e6966, s * 23, 108, 12, 43, 188, 9); for (const y of [54, 108, 162]) q.box(shade(0x2e6966, 1.25), s * 23, y, 17, 32, 42, 4); for (const y of [40, 176]) q.bar(STEEL, [s * 47, y - 8, 16], [s * 47, y + 8, 16], 4); } q.bar(SILVER, [6, 98, 19], [6, 124, 19], 3); q.box(IRON, 0, 226, 28, 124, 6, 52, 0.16); for (const s of S) q.bar(IRON, [s * 52, 202, 4], [s * 52, 222, 44], 3); q.box(STONE, 0, 13, 18, 112, 10, 30);
  /* 配管・圧力計・赤い弁 */
  rope(q, STEEL, [[-192, 268, 14], [-192, 120, 14], [-186, 112, 14], [-100, 110, 14], [-94, 104, 14], [-94, 12, 14]], 7.5, 12); for (const [u, y] of [[-192, 240], [-192, 150], [-94, 40]]) q.hoop(IRON, u, y, 14, 9, 3, 18); q.bar(STEEL, [-150, 111, 14], [-150, 111, 34], 4); q.loop(0xc8352c, -150, 111, 34, 14, 2.8); for (let i = 0; i < 3; i++) { const a = i * PI / 3; q.bar(0xc8352c, [-150 + 14 * cos(a), 111 + 14 * sin(a), 34], [-150 - 14 * cos(a), 111 - 14 * sin(a), 34], 1.8, 6); }
  q.box(IRON, -118, 128, 14, 4, 22, 4); q.loop(0xd9a23a, -118, 148, 19, 13, 3); q.face(0xf4f0e4, ...Array.from({ length: 20 }, (_, i) => [-118 + 12.5 * cos(i / 20 * TAU), 148 + 12.5 * sin(i / 20 * TAU), 18])); q.bar(0xc8352c, [-118, 148, 20], [-111, 156, 20], 1.2, 5);
  drum(q, 0x2e6966, 122, 24, 72, 23); drum(q, 0xf48a18, 172, 24, 72, 23); gutter(q, IRON, 196, 280, 8);
}
