// 騎馬賊：なめらかな断面で作る馬体・馬具・騎手（1000 = 1マス、+Z が前）。部品の名前と関節の位置は war3.js の動きに合わせてある
import { sculpt, skin, via, orb, lock, curve, shade, hash, tube, eye, ear, nostrils, mouth } from './fauna.js';
import { HI } from './detail.js';
import { figHand, figShoe, shifted } from './figure.js';

const { sin, cos, PI, abs, max, min, sqrt } = Math, TAU = PI * 2, sides = [-1, 1];
const COAT = 0x7d3f26, DARK = 0x1d1719, HOOF = 0x2a2422, WINE = 0x892338, RED = 0xe23732, GOLD = 0xf4b842, STRAP = 0x3a261f, SEAT = 0x5b3423, COAL = 0x383540, IRON = 0x55647a, BONE = 0xffdfad, TAN = 0xc68252, FUR = 0x5a4a40;
const lerp = (a, b, t) => a + (b - a) * t, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const mix = (a, b, t) => [16, 8, 0].reduce((o, s) => o | Math.round(lerp((a >> s) & 255, (b >> s) & 255, max(0, min(1, t)))) << s, 0);
const hard = (p, f) => { const o = p.hard; p.hard = true; f(via(p)); p.hard = o; };

/** 背骨にそって楕円の断面をつなぐ。点は [y, z, 横幅, 縦幅, x]。色は (進み, 角度) から */
function sweep(p, c, pts, n = 20, k = 4) {
  const low = !HI && p.art && p.positions, at0 = low ? p.positions.length / 3 : 0; if (low) { n = p.keep ? n : Math.round(n * 0.6); k = max(2, k >> 1); }   // スマホ：初めから少ない面で作り、間引かない（色が少しずつ変わるので、間引くと穴があく）
  const P = curve(pts.map((q) => [q[0], q[1], q[2], q[3], q[4] || 0]), k), L = P.length - 1;
  const rings = P.map((q, i) => { const a = P[max(0, i - 1)], b = P[min(L, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dy = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return Array.from({ length: n }, (_, j) => { const t = j / n * TAU; return [q[4] + q[2] * sin(t), q[0] + q[3] * cos(t) * dz, q[1] - q[3] * cos(t) * dy]; }); });
  const col = typeof c === 'function' ? c : () => c;
  hard(p, (f) => { for (let i = 0; i < L; i++) for (let j = 0; j < n; j++) { const e = (j + 1) % n; f.face(col(i / L, j / n * TAU), rings[i][j], rings[i + 1][j], rings[i + 1][e], rings[i][e]); } f.face(col(0, 0), rings[0]); f.face(col(1, 0), rings[L].slice().reverse()); });
  if (low) (p.whole ||= []).push([at0, p.positions.length / 3]);
}
/** 両面の布・革。at(u, v) */
const sheet = (p, c, at, nu, nv) => hard(p, (f) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i / nu, j / nv), b = at((i + 1) / nu, j / nv), d = at((i + 1) / nu, (j + 1) / nv), e = at(i / nu, (j + 1) / nv), k = c(i / nu, j / nv); f.face(k, a, b, d, e); f.face(shade(k, 0.7), e, d, b, a); } });
const pipe = (p, c, pts, r, n = 7, k = 4) => hard(p, (f) => tube(f, c, pts, r, n, k));
const ball = (p, c, x, y, z, a, b = a, d = a, n = 10, m = 6) => hard(p, (f) => orb(f, c, x, y, z, a, b, d, n, m));

const BODY = [[13, -85, 7, 9], [15, -80, 21, 23], [18, -65, 33, 34], [14, -40, 36, 36], [9, -8, 36, 37], [10, 24, 34, 38], [15, 48, 30, 37], [19, 66, 21, 28], [20, 77, 8, 12]];
const LINE = curve(BODY, 8), belly = (z) => { let i = 0; while (i < LINE.length - 2 && LINE[i + 1][1] < z) i++; const a = LINE[i], b = LINE[i + 1], t = max(0, min(1, (z - a[1]) / (b[1] - a[1]))); return [0, 2, 3].map((k) => lerp(a[k], b[k], t)); };
/** 胴の表面から o だけ浮いた点。a は背中からの角度。真横より下では布が垂れる */
const over = (z, a, o, hang = false) => { const [y, w, h] = belly(z), s = Math.sign(a), q = abs(a); if (hang && q > PI / 2) return [s * (w + o), y - (q - PI / 2) * h, z]; return [sin(a) * (w + o), y + cos(a) * (h + o), z]; };

export function cavalry(part, back, head, tail) {
  // 馬体：腹は少し暗く、背は明るく
  sweep(back, (u, a) => shade(COAT, 0.86 + 0.16 * cos(a)), BODY, 28, 5);
  sweep(back, (u, a) => shade(COAT, 0.9 + 0.12 * cos(a)), [[8, 30, 12, 16], [15, 35, 21.5, 30], [36, 52, 19, 28], [60, 67, 14.5, 22], [82, 80, 12, 18], [95, 90, 11, 15]], 22, 5);
  /* 肩と尻は、塊を足さずに胴の面を彫る（縁の線が出ない） */
  sculpt(back, [[16, 45, 21, 12, 4, 0.3], [20, 28, 22, 4.5, -2.2, 0.35], [2, 62, 11, 8, 2, 0], [22, -34, 14, 8, -2.4, -0.3], [17, -57, 22, 14, 4, -0.2], [2, -42, 9, 4, -1.2, 0.4], [54, 56, 15, 5, 1.6, 0.5], [46, 66, 18, 4, -1.4, 0.4]]);
  // 頭：額から鼻先へ下がる。鼻すじの白、黒い口もと
  head.keep = true;   // 額の白い筋の幅が変わらないように
  sweep(head, (u, a) => (u > 0.8 ? mix(COAT, DARK, (u - 0.76) * 6) : cos(a) > 0.9 && u > 0.26 ? 0xefe4d2 : shade(COAT, 0.92 + 0.1 * cos(a))), [[15, -11, 8, 9], [15, -2, 12, 15], [9, 14, 14.5, 18.5], [-3, 32, 13, 16.5], [-16, 49, 10, 12], [-27, 64, 9.4, 10], [-35, 74, 9, 8.6], [-39, 80, 5.5, 5]], 24, 5);
  const S = skin(head);
  for (const s of sides) { eye(head, S.side(s, 10, 21), 3.1, 0x4a2a16, COAT); ear(head, [s * 7.5, 26, 3], [s * 10, 48, 2], [s * 0.4, 0, 1], 5.4, 4.5, COAT, shade(COAT, 0.5), [0, 0, 2.5]); ball(head, shade(COAT, 0.96), s * 9, 0, 14, 5.6, 9, 9); }
  nostrils(head, S, 4.6, -33, 1.9, 2.7, 0x0b0808, 0x4a3c38); mouth(head, S, 0x120c0b, 60, 76, (u) => -34 - 6 * u, 0.5);
  // たてがみ・前髪・尾
  hard(back, (f) => { for (let i = 0; i < 150; i++) { const u = hash(i), y = lerp(50, 112, u), z = lerp(34, 80, u) - 6, s = hash(i, 1) < 0.78 ? 1 : -1, L = 22 + 16 * hash(i, 2), w = lerp(17, 12, u); tube(f, shade(DARK, 0.9 + 0.9 * hash(i, 3)), [[s * hash(i, 4) * 3, y + 3, z], [s * (w * 0.7), y + 1, z - 3 + 5 * hash(i, 5)], [s * (w + 3), y - L * 0.55, z + 4 * hash(i, 6)], [s * (w + 2 + 4 * hash(i, 7)), y - L, z + 6 * hash(i, 8) - 2]], (t) => 1.9 * (1 - 0.85 * t), 4, 2); } });
  hard(head, (f) => { for (let i = 0; i < 26; i++) { const x = (hash(i) - 0.5) * 9; tube(f, shade(DARK, 0.9 + 0.8 * hash(i, 1)), [[x * 0.5, 29, -1], [x, 31, 9], [x * 1.3, 22, 20], [x * 1.5, 12 - 6 * hash(i, 2), 27 + 4 * hash(i, 3)]], (t) => 1.5 * (1 - 0.8 * t), 4, 2); } });
  hard(tail, (f) => { for (let i = 0; i < 110; i++) { const a = i * 2.4, r = sqrt(i / 110), x = cos(a) * r, z = sin(a) * r, L = 78 + 26 * hash(i); tube(f, shade(DARK, 0.85 + 0.9 * hash(i, 1)), [[x * 4, 2, 4 + z * 3], [x * 7, -8, -15 + z * 6], [x * 11, -40, -25 + z * 10], [x * 8 + 3 * hash(i, 2), -L, -30 + z * 9]], (t) => 2.1 * (1 - 0.85 * t), 4, 3); } });
  // 脚：前は膝、後ろは飛節の曲がり。蹄鉄と、蹄の上の毛
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1, front = i < 2, z = front ? 55 : -55, up = part('leg' + i, s * 21, 0, z, 'back'), low = part('foot' + i, 0, -50, 0, 'leg' + i);
    const sock = (k) => (u, a) => (u > k ? mix(COAT, DARK, (u - k) * 5) : shade(COAT, 0.94 + 0.06 * cos(a)));
    if (front) { sweep(up, sock(0.8), [[16, -2, 3, 5], [11, -2, 9, 14], [0, -2, 12, 17.5], [-16, -1, 10.5, 13.5], [-36, 1, 7.6, 9], [-48, 2, 7.8, 8.6], [-54, 2, 6.8, 7]], 18); sweep(low, DARK, [[7, 1, 6.6, 7], [0, 2, 7.4, 8.2], [-9, 1, 5.6, 6], [-24, 0, 4.9, 5.4], [-33, 0, 6, 6.8], [-39, 3, 5.8, 6.6]], 16); }
    else { const hock = (u) => mix(COAT, DARK, u * 7 - 0.2); sweep(up, sock(0.84), [[18, 3, 3, 7], [12, 4, 10, 18], [0, 4, 14, 23], [-14, 1, 12, 18], [-32, -8, 8, 10.5], [-46, -14, 6.8, 9.4], [-53, -14, 6.4, 8]], 18); sweep(low, hock, [[6, -14, 6.4, 8], [-2, -13, 6.6, 8.4], [-14, -8, 5.4, 6.4], [-27, -3, 5, 5.6], [-34, -1, 6.1, 6.9], [-39, 2, 5.8, 6.6]], 16); }
    low.profile(HOOF, 0, 0, 16, [[-47, 9.6, 12.4, 6], [-44, 9.2, 11.8, 5.4], [-37, 7, 8.4, 3]]);
    pipe(low, 0xaab8c4, Array.from({ length: 13 }, (_, k) => { const a = -2.5 + k / 12 * 5; return [sin(a) * 9.6, -46.4, 6 + cos(a) * 12.4]; }), 1.2, 5, 2);
    hard(low, (f) => { for (let k = 0; k < 46; k++) { const a = k * 2.4, n = [sin(a), 0, cos(a)], L = 8 + 5 * hash(k, i); lock(f, shade(DARK, 0.9 + 0.9 * hash(k, i + 4)), [n[0] * 5.6, -31 - 4 * hash(k, 2), 1 + n[2] * 6.2], [n[0] * 3, -L, n[2] * 3 - 1], n, 1.5); } });
  }
  tack(back, head); rider(part, back);
}

/** 単独で歩く馬・荷車を引く馬の体。関節（肩・尻 94、膝 45）と太さは life2.js の動きと life3.js の馬具に合わせてある */
export function horseBody(b, head, tail, c) {
  const M = 0x1c1614, neck = [[-14, -10, 20, 29], [0, -1, 17.5, 26], [16, 9, 14.5, 21.5], [32, 16.5, 12, 17], [46, 22, 10.5, 13], [52, 25, 7, 8]];
  sweep(b, c, [[5, -75, 7, 9], [7, -69, 20, 21], [7, -56, 29, 29], [4, -36, 31.5, 30.5], [1, -8, 34, 36], [0, 20, 32, 36], [3, 42, 27, 33], [6, 57, 19, 25], [7, 67, 7, 10]], 28, 4);
  sweep(head, c, neck, 22, 3);
  sweep(head, c, [[50, 14, 8, 9], [50, 21, 12.6, 15], [45.5, 34, 15.4, 18.6], [37, 48, 12.6, 15.4], [28.5, 61, 10.4, 12], [21.5, 73, 10, 10.2], [17.5, 82, 9.2, 8.4], [15.6, 87, 6, 5.4], [15.4, 89.6, 3, 2.8]], 24, 4);
  const crest = curve(neck.map((q) => [q[0], q[1], q[2], q[3], 0]), 8), N = crest.length - 1;
  hard(head, (f) => { for (let i = 0; i < 190; i++) { const k = min(N - 2, Math.floor(N * (0.3 + 0.68 * hash(i)))), a = crest[k], e = crest[k + 1], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, ny = (e[1] - a[1]) / l, nz = -(e[0] - a[0]) / l, y = a[0] + ny * a[3] * 0.98, z = a[1] + nz * a[3] * 0.98, w = a[2], s = hash(i, 1) < 0.8 ? 1 : -1, L = 19 + 13 * hash(i, 2); tube(f, shade(M, 0.9 + 0.9 * hash(i, 3)), [[s * hash(i, 4) * 2, y + 1.5, z], [s * w * 0.62, y + 1.5, z + 1 + 3 * hash(i, 5)], [s * (w + 3.5), y - L * 0.5, z + 5 + 4 * hash(i, 6)], [s * (w + 5 + 2 * hash(i, 7)), y - L, z + 6 + 6 * hash(i, 8)]], (t) => 2.3 * (1 - 0.8 * t), 3, 2); } });
  hard(tail, (f) => { for (let i = 0; i < 64; i++) { const a = i * 2.4, r = sqrt(i / 64), x = cos(a) * r, z = sin(a) * r, L = 70 + 14 * hash(i); tube(f, shade(M, 0.85 + 0.9 * hash(i, 1)), [[x * 4, 4, 5 + z * 3], [x * 7, -7, -11 + z * 6], [x * 11, -38, -22 + z * 9], [x * 8 + 3 * hash(i, 2), -L, -28 + z * 8]], (t) => 2.7 * (1 - 0.85 * t), 3, 2); } });
}
/** 上の馬の脚 1 本。前は膝、後ろは飛節の曲がり。蹄は前の作りと同じ寸法（地面の合わせに使う） */
export function horseLeg(up, low, c, front, knee, r) {
  const k = c;
  if (front) { sweep(up, k, [[13, -1, 3, 4], [8, -1, 8, 10.5], [-3, -1, 10.6, 13.5], [-16, 0, 9.8, 12], [-35, 1, 7.6, 9], [-47, 2, 7.8, 8.6], [-53, 2, 6.8, 7]], 16, 2); sweep(low, k, [[7, 1, 6.6, 7], [0, 2, 7.4, 8.2], [-9, 1, 5.7, 6.2], [-23, 0, 5, 5.6], [-30, 1, 6.1, 7], [-34, 3.5, 6.6, 8], [-39, 5, 6, 7.2]], 14, 2); }
  else { sweep(up, k, [[12, 0, 3, 5], [7, 0, 9, 13.5], [-3, 1, 12, 17.5], [-14, 0, 11.2, 15.6], [-31, -8, 8, 10.5], [-45, -14, 6.9, 9.6], [-52, -14, 6.4, 8]], 16, 2); sweep(low, k, [[6, -14, 6.4, 8], [-2, -13, 6.7, 8.6], [-14, -8, 5.5, 6.6], [-25, -3, 5.1, 5.8], [-30, 0, 6.2, 7], [-34, 3.5, 6.6, 8], [-39, 5, 6, 7.2]], 14, 2); }
  low.profile(HOOF, 0, 0, 16, [[-knee, 1.02 * r, 1.42 * r, 0.8 * r], [-knee + 3, 0.96 * r, 1.32 * r, 0.7 * r], [-knee + r * 0.95, 0.74 * r, 0.98 * r, 5]]);
}

function tack(back, head) {
  // 鞍下の布：金の縁取り、菱形の刺繍、房
  const A = 2.0, Z0 = -47, Z1 = 23;
  sheet(back, (u, v) => { const e = min(u, 1 - u) * (Z1 - Z0), d = (1 - abs(v * 2 - 1)) * A * 37, m = abs(((u * 7) % 1) - 0.5) + abs(((d / 10) % 1) - 0.5); return e < 5 || d < 5 ? GOLD : e < 7.5 || d < 8 ? 0x4a1220 : d < 28 && m < 0.24 ? 0xd98a3a : shade(WINE, 0.92 + 0.16 * hash(Math.round(u * 28), Math.round(v * 56))); }, (u, v) => over(lerp(Z0, Z1, u), (v * 2 - 1) * A, 2.6 + 0.8 * sin(u * 19) * abs(v * 2 - 1) ** 3, true), 28, 56);
  for (const s of sides) for (let i = 0; i < 24; i++) { const q = over(lerp(Z0 + 1, Z1 - 1, i / 23), s * A, 2.8, true); pipe(back, i % 2 ? GOLD : 0xc98a2c, [q, add(q, [s * 0.8, -5, 0]), add(q, [s * 0.3, -9 - 2 * hash(i), hash(i, 1) - 0.5])], (t) => 0.7 + 0.5 * t, 5, 1); }
  // 鞍：前橋と後橋がせり上がる革の座、縫い目、鋲
  const seat = (u, v, k = 0) => { const a = (v * 2 - 1) * 1.05, z = lerp(-37, 13, u), c = cos(a / 1.05 * PI / 2), rise = 4.5 + c * (15 * max(0, 1 - u * 4.5) ** 1.6 + 13 * max(0, (u - 0.8) * 5) ** 1.6 + 2); return over(z, a, rise + k); };
  sheet(back, (u, v) => shade(SEAT, abs(v - 0.5) < 0.24 ? 1.25 : 0.95), seat, 20, 20);
  for (const e of [0, 1]) pipe(back, STRAP, Array.from({ length: 13 }, (_, i) => seat(e, i / 12)), 2.1, 6, 2);
  for (const e of [0.03, 0.97]) pipe(back, 0xc9a16a, Array.from({ length: 9 }, (_, i) => seat(0.05 + 0.9 * i / 8, e, 0.5)), 0.5, 4, 2);
  for (const s of sides) for (let i = 0; i < 6; i++) ball(back, GOLD, ...seat(0.1 + i * 0.16, s < 0 ? 0.09 : 0.91, 0.6), 1.2, 1.2, 1.2, 7, 4);
  pipe(back, GOLD, [seat(0.98, 0.5), add(seat(0.98, 0.5), [0, 6, 3]), add(seat(0.98, 0.5), [0, 9, 6])], 2, 7, 2);
  // 腹帯・胸がい・尻がい
  pipe(back, STRAP, Array.from({ length: 25 }, (_, i) => over(6, i / 24 * TAU - PI, 1.6)), 2.6, 6, 1);
  const chest = Array.from({ length: 15 }, (_, i) => { const t = (i / 14 - 0.5) * 2, z = 24 + 47 * sqrt(max(0, 1 - t * t)), [y, w] = belly(z); return [Math.sign(t) * min(37, w + 3) * min(1, abs(t) * 1.6), y + 2 + 9 * t * t - 6 * (1 - t * t), z + 5 * (1 - t * t)]; });
  pipe(back, 0x6a2a24, chest, 2.4, 6, 2); chest.forEach((q, i) => i % 2 && ball(back, GOLD, q[0] * 1.06, q[1], q[2] + 1.6, 1.7, 1.7, 1.7, 7, 4)); ball(back, GOLD, chest[7][0], chest[7][1], chest[7][2] + 2.4, 5, 5, 2, 14, 8); ball(back, RED, chest[7][0], chest[7][1], chest[7][2] + 4, 2.4);
  for (const s of sides) {
    pipe(back, STRAP, [over(-38, s * 0.7, 3), over(-62, s * 0.8, 2), over(-79, s * 0.7, 3)], 1.8, 6, 3);
    // 鞍袋：蓋・縫い目・留め金
    const X = s * 43; back.box(0x7a4a2c, X, 13, -62, 13, 27, 28); back.box(0x5f3822, s * 45, 22, -62, 12, 12, 30.5); pipe(back, 0xc9a16a, [[s * 51.2, 24, -75], [s * 51.4, 17.5, -72], [s * 51.4, 17, -62], [s * 51.4, 17.5, -52], [s * 51.2, 24, -49]], 0.5, 4, 2);
    for (const z of [-69, -55]) { back.box(STRAP, s * 51.4, 14, z, 1.6, 17, 3.4); ball(back, GOLD, s * 52.6, 10, z, 1.7); }
  }
  // 丸めた毛布：渦の見える端と革帯
  const roll = [-34, -17, 0, 17, 34]; pipe(back, (t, j) => shade(0xb8a070, 0.86 + 0.2 * hash(j)), roll.map((x) => [x, 63, -57]), 11, 18, 2);
  for (const s of sides) pipe(back, 0x7d6a45, Array.from({ length: 26 }, (_, i) => { const a = i * 0.62, r = 0.6 + i * 0.36; return [s * 34.6, 63 + sin(a) * r, -57 + cos(a) * r]; }), 0.6, 4, 1);
  for (const x of [-20, 20]) { pipe(back, STRAP, Array.from({ length: 17 }, (_, i) => [x, 63 + 11.6 * cos(i / 16 * TAU), -57 + 11.6 * sin(i / 16 * TAU)]), 1.6, 6, 1); ball(back, GOLD, x, 73, -50, 2); }
  // 面がい：頭の断面にそう革帯、額の飾り、はみの環
  const S = skin(head), loop = (cy, cz, dy, dz, r, c, k = 1.1) => { const P = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, d = [sin(a), cos(a) * dy, cos(a) * dz], h = S.cast([d[0] * 80, cy + d[1] * 80, cz + d[2] * 80], d.map((v) => -v)); if (h) P.push(add(h.p, h.n, k)); } if (P.length > 9) pipe(head, c, P, r, 6, 1); };
  loop(-12, 45, 0.8, 0.6, 1.5, 0x6a2a24); loop(11, 11, 0.9, 0.42, 1.5, 0x6a2a24);
  for (const s of sides) { const a = S.side(s, -24, 57), P = [[-24, 57], [-13, 44], [0, 26], [12, 10]].map(([y, z]) => S.side(s, y, z)).filter(Boolean).map((h) => add(h.p, h.n, 1.2)); if (P.length > 1) pipe(head, 0x6a2a24, P, 1.4, 6, 3); if (a) pipe(head, GOLD, Array.from({ length: 13 }, (_, i) => [a.p[0] + s * 1.6, a.p[1] + 3.6 * sin(i / 12 * TAU), a.p[2] + 3.6 * cos(i / 12 * TAU)]), 0.9, 5, 1); }
  const f = S.cast([0, 90, 70], [0, -0.79, -0.61]); if (f) { ball(head, GOLD, ...add(f.p, f.n, 0.8), 4, 4, 2.4, 12, 7); ball(head, RED, ...add(f.p, f.n, 2.4), 2); }
  for (const s of sides) pipe(back, STRAP, [[s * 11, 60, 149], [s * 21, 62, 112], [s * 24, 72, 66], [s * 6 - 8, 72, 24]], 1.3, 6, 5);
}

function rider(part, back) {
  const p = part('rider', 0, 49, -13, 'back'), rings = [[-8, 19, 15], [3, 21, 16], [12, 18.5, 14.5], [26, 22, 16], [40, 25, 16, 1], [49, 23, 13.5], [55, 11, 10]];
  p.profile(COAL, 0, 0, 14, rings); p.profile(TAN, 0, 1, 14, [[50, 8], [62, 8]], false);
  const S = skin(p), on = (a, y, o) => { const h = S.cast([sin(a) * 90, y, cos(a) * 90], [-sin(a), 0, -cos(a)]); return h ? add(h.p, [sin(a), 0, cos(a)], o) : [sin(a) * 22, y, cos(a) * 16]; };
  // 小札の胴：革ひもで綴じた鉄板を、下から上へ重ねる
  hard(p, (f) => { for (let r = 0; r < 5; r++) { const y = 14 + r * 6.6; for (let i = 0; i < 22; i++) { const a = (i + (r % 2) / 2) / 22 * TAU, w = 0.125, c = shade(r % 2 ? IRON : 0x475264, 0.85 + 0.35 * hash(i, r)), q = (x, h, o) => on(a + x * w, y + h, o); const A = [q(-1, 7.6, 1), q(-1, 1, 2.1), q(-0.45, -0.8, 2.4), q(0.45, -0.8, 2.4), q(1, 1, 2.1), q(1, 7.6, 1)]; f.face(c, ...A); orb(f, GOLD, ...q(0, 1.6, 2.6), 0.7, 0.7, 0.7, 5, 3); } } });
  pipe(p, RED, Array.from({ length: 25 }, (_, i) => on(i / 24 * TAU, 9, 1.6)), 3, 7, 1); ball(p, GOLD, ...on(0, 9, 4), 4.6, 4, 1.8, 14, 7);
  for (let k = 0; k < 2; k++) pipe(p, shade(RED, 0.9 - k * 0.12), [on(-0.9, 9, 4), add(on(-0.95 - k * 0.15, 1, 7), [0, 0, 0]), add(on(-1.05 - k * 0.2, -9, 12), [0, 0, 0])], (t) => 2.2 - 0.8 * t, 6, 3);
  // すその革垂れ
  hard(p, (f) => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = 0.17, q = (x, y, o) => [sin(a + x * w) * (20 + o), y, cos(a + x * w) * (15.5 + o)], c = shade(i % 2 ? 0x4a2f22 : 0x5b3826, 0.9 + 0.3 * hash(i)); const A = [q(-1, 7, 1), q(-1, -9, 6), q(0, -12, 6.6), q(1, -9, 6), q(1, 7, 1)]; f.face(c, ...A); f.face(shade(c, 0.7), ...A.slice().reverse()); orb(f, GOLD, ...q(0, -7, 6.6), 1, 1, 1, 6, 4); } });
  // 毛皮の肩かけ
  hard(p, (f) => { for (let i = 0; i < 260; i++) { const a = hash(i) * TAU, r = hash(i, 1), n = [sin(a) * 0.8, 0.6, cos(a) * 0.8], b = [sin(a) * lerp(12, 27, r), lerp(56, 44, r), cos(a) * lerp(10, 17, r)]; lock(f, shade(r > 0.75 ? 0x9a8570 : FUR, 0.75 + 0.6 * hash(i, 2)), b, [sin(a) * 7, -7 - 5 * hash(i, 3), cos(a) * 6], n, 2.2); } });
  // 風になびく短い外套
  const at1 = p.positions.length / 3; sheet(p, (u, v) => (u > 0.92 ? GOLD : u > 0.88 ? 0x4a1220 : shade(WINE, 0.86 + 0.22 * sin(v * 22) ** 2)), (u, v) => { const x = v * 2 - 1, w = lerp(20, 33, u); return [x * w, 50 - 50 * u - 3 * x * x, -13 - 26 * u ** 1.3 - (1 - x * x) * 5 + 3.2 * u * sin(v * 22)]; }, HI ? 16 : 8, HI ? 30 : 20); if (!HI) (p.whole ||= []).push([at1, p.positions.length / 3]);
  // 馬の胴をはさむ脚：革ずぼん、膝当て、毛皮のついた長靴、あぶみ
  for (const s of sides) {
    pipe(p, (t) => shade(COAL, 1 + 0.2 * t), [[s * 9, 2, 0], [s * 28, 0, 12], [s * 43, -14, 24], [s * 46, -26, 19]], (t) => 11.5 - 3.2 * t, 14, 5);
    pipe(p, SEAT, [[s * 45.5, -18, 23], [s * 47.5, -34, 14], [s * 48, -50, 7], [s * 48, -55, 7]], (t) => 8.6 - 2 * t + 0.8 * sin(t * PI), 14, 4);
    ball(p, IRON, s * 46, -13, 30, 7.4, 8.4, 5, 14, 8); ball(p, GOLD, s * 46.6, -13, 34.6, 1.8);
    hard(p, (f) => { for (let i = 0; i < 40; i++) { const a = i * 2.4, n = [sin(a), 0, cos(a)]; lock(f, shade(i % 3 ? FUR : 0x9a8570, 0.8 + 0.5 * hash(i)), [s * 46 + n[0] * 8, -20 - 3 * hash(i, 1), 21 + n[2] * 8], [n[0] * 3, -8, n[2] * 3], n, 2); } });
    shifted(p, s * 48, -52, 8, (q) => { const h = q.hard; q.hard = true; orb(via(q), STRAP, 0, -4, 6, 8, 6.4, 15, 16, 8); q.hard = h; figShoe(q, STRAP); });
    pipe(p, STRAP, [[s * 40, 0, 10], [s * 53, -26, 14], [s * 55, -44, 16]], 1.3, 5, 3); pipe(p, 0xaab8c4, [[s * 55, -44, 16], [s * 58, -55, 16], [s * 56, -64, 16], [s * 48, -65, 16], [s * 40, -64, 16], [s * 38, -55, 16], [s * 41, -44, 16], [s * 48, -41, 16], [s * 55, -44, 16]], 1.3, 6, 2);
  }
  // 手綱を引く左腕
  sleeve(p, [[-23, 45, 0], [-33, 34, 3], [-35, 22, 10], [-24, 21, 22], [-12, 23, 31]]); shifted(p, -9, 24, 35, (q) => figHand(q, TAN, -1));
  // 刀を持つ右腕
  const up = part('swordArm', 25, 48, 0, 'rider'); sleeve(up, [[-3, -2, 0], [9, -10, 1], [17, -21, 6], [19, -26, 10]]);
  hard(up, (f) => { for (let i = 0; i < 3; i++) orb(f, shade(IRON, 1.1 - i * 0.12), 5 + i * 3, 1 - i * 6, 0, 12 - i, 6, 12.5 - i, 14, 7); }); ball(up, GOLD, 11, 3, 6, 1.6);
  const fore = part('sabre', 19, -26, 10, 'swordArm'); sleeve(fore, [[0, 0, 0], [3, 3, 11], [6, 7, 23], [8, 10, 32]], 0.88); shifted(fore, 9, 12, 36, (q) => figHand(q, TAN, 1));
  const edge = part('edge', 9, 12, 36, 'sabre', back.metal); blade(edge);
}

/** 袖：しわと、鋲を打った籠手 */
function sleeve(p, pts, k = 1) {
  const C = curve(pts, 6), n = C.length - 1; pipe(p, (t, j) => (t > 0.62 ? shade(SEAT, 0.9 + 0.2 * (j % 2)) : shade(COAL, 0.95 + 0.25 * abs(sin(t * 30)))), pts, (t) => k * (t > 0.6 ? 7.4 - 1.8 * (t - 0.6) : 9.4 - 3 * t + 0.5 * sin(t * 42)), 12, 6);
  for (const u of [0.64, 0.95]) { const i = Math.round(u * n), a = C[max(0, i - 1)], b = C[min(n, i + 1)]; hard(p, (f) => tube(f, GOLD, [a, C[i], b].map((q) => add(C[i], add(q, C[i], -1), 0.3)), k * 7.9, 12, 1)); }
}
/** 反りのある片刃の刀：樋、鍔、巻いた柄、房 */
function blade(p) {
  const L = 104, N = 22, at = (u) => { const b = 13 * u * u - 5 * u, w = 5.4 * (u < 0.8 ? 1 + 0.25 * u : 1.2 * sqrt(max(0, 1 - ((u - 0.8) / 0.2) ** 2))); return [9 + L * u, b, w]; };
  hard(p, (f) => { for (let i = 0; i < N; i++) { const [y0, z0, w0] = at(i / N), [y1, z1, w1] = at((i + 1) / N), row = (y, z, w) => [[0, y, z + w], [1.1, y, z + w * 0.45], [1.5, y, z - w * 0.35], [0.9, y, z - w * 0.8], [-0.9, y, z - w * 0.8], [-1.5, y, z - w * 0.35], [-1.1, y, z + w * 0.45]], A = row(y0, z0, w0), B = row(y1, z1, w1); for (let j = 0; j < 7; j++) { const e = (j + 1) % 7, c = j === 0 || j === 6 ? 0xf4f8fa : j === 2 || j === 4 ? 0x8899a8 : 0xc4d1d8; f.face(c, A[j], A[e], B[e], B[j]); f.face(c, B[j], B[e], A[e], A[j]); } } });
  pipe(p, (t, j) => ((Math.round(t * 16) + j) % 2 ? 0x2a1c18 : WINE), [[0, -15, 1.5], [0, -6, 0], [0, 8, 0]], 2.7, 8, 8); pipe(p, GOLD, [[0, 9, -11], [0, 8, -5], [0, 8, 5], [0, 10, 11]], 2, 8, 3); for (const z of [-11.5, 11.5]) ball(p, GOLD, 0, 9.6, z, 2.6); ball(p, GOLD, 0, -17, 2, 4); ball(p, RED, 0, -21, 2, 1.8);
  for (let i = 0; i < 9; i++) pipe(p, i % 2 ? RED : WINE, [[0, -20, 2], [cos(i) * 2, -27, 2 + sin(i) * 2], [cos(i) * 3, -36 - 3 * hash(i), 2 + sin(i) * 3]], 0.7, 4, 2);
}
